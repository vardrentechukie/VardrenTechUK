import "server-only";
import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { getLocalAuth } from "@/lib/local-auth/server";
import { HttpError, requireLocalUser } from "./auth-session";

/**
 * Vardren Secure Access: a six-digit PIN that re-opens a locked session on a
 * device that has already completed password and MFA sign-in. The PIN is
 * never a substitute for sign-in: it cannot start a session, only release one.
 * It is stored as a salted scrypt hash, and the lock is enforced on the server
 * for every request, not just hidden in the interface.
 */
const MAX_FAILURES = 5;
const COOLDOWN_AFTER = 3;
const COOLDOWN_MS = 30_000;
const FRESH_SIGN_IN_MS = 15 * 60_000;
const STEP_UP_MS = 5 * 60_000;

const derive = (pin: string, salt: Buffer) => new Promise<Buffer>((resolve, reject) => scrypt(pin, salt, 32, { N: 16384, r: 8, p: 1 }, (error, key) => error ? reject(error) : resolve(key)));
const pinSchema = z.string().regex(/^\d{6}$/, "Use exactly six digits.");
const weak = (pin: string) => /^(\d)\1{5}$/.test(pin) || "012345678901234567890".includes(pin) || "987654321098765432109".includes(pin);

type PinRow = { hash: string; salt: string; failed: number | string; locked_until: number | string | null };

type Db = Awaited<ReturnType<typeof getLocalAuth>>["database"];

/** Ends the session so that only password and authenticator can start a new one. */
async function endSession(database: Db, userId: string, sessionId: string) {
  await database.run("UPDATE vardren_pins SET failed=0,locked_until=NULL WHERE user_id=?", [userId]);
  await database.run('DELETE FROM "session" WHERE id::text=?', [sessionId]);
  await database.run("DELETE FROM vardren_session_locks WHERE session_id=?", [sessionId]);
  await database.run("DELETE FROM vardren_stepups WHERE session_id=?", [sessionId]);
}

/**
 * Shared PIN check. The attempt is counted in one atomic statement BEFORE the PIN is compared, so parallel requests
 * cannot all read the same failure count and get unlimited guesses: each request receives its own attempt number, and
 * any attempt beyond MAX_FAILURES is refused without being checked. A correct PIN resets the counter. Throws unless the PIN is right.
 */
async function verifyPin(database: Db, userId: string, sessionId: string, pin: string) {
  const reserved = await database.get<{ failed: number | string }>(
    "UPDATE vardren_pins SET failed=failed+1 WHERE user_id=? AND (locked_until IS NULL OR locked_until<=?) RETURNING failed", [userId, Date.now()]);
  if (!reserved) {
    const row = await database.get<{ locked_until: number | string | null }>("SELECT locked_until FROM vardren_pins WHERE user_id=?", [userId]);
    if (!row) throw new HttpError(409, "No PIN is set. Set a PIN from the account menu first.", { code: "STEP_UP_NO_PIN" });
    throw new HttpError(429, "Too many attempts. Wait a moment and try again.", { code: "PIN_COOLDOWN", until: Number(row.locked_until) });
  }
  const attempt = Number(reserved.failed);
  if (attempt > MAX_FAILURES) { await endSession(database, userId, sessionId); throw new HttpError(401, "Too many incorrect PINs. Sign in again."); }
  const row = await database.get<{ hash: string; salt: string }>("SELECT hash,salt FROM vardren_pins WHERE user_id=?", [userId]);
  if (!row) throw new HttpError(409, "No PIN is set. Set a PIN from the account menu first.", { code: "STEP_UP_NO_PIN" });
  const expected = Buffer.from(row.hash, "hex");
  const actual = await derive(pin, Buffer.from(row.salt, "hex"));
  if (expected.length === actual.length && timingSafeEqual(expected, actual)) {
    await database.run("UPDATE vardren_pins SET failed=0,locked_until=NULL WHERE user_id=?", [userId]);
    return;
  }
  if (attempt >= MAX_FAILURES) { await endSession(database, userId, sessionId); throw new HttpError(401, "Too many incorrect PINs. Sign in again."); }
  if (attempt >= COOLDOWN_AFTER) await database.run("UPDATE vardren_pins SET locked_until=? WHERE user_id=?", [Date.now() + COOLDOWN_MS, userId]);
  throw new HttpError(403, `Incorrect PIN. ${MAX_FAILURES - attempt} ${MAX_FAILURES - attempt === 1 ? "attempt" : "attempts"} left.`, { code: "PIN_INCORRECT", remaining: MAX_FAILURES - attempt });
}

/** Sensitive administrative actions call this. It is enforced on the server, so no client can skip the confirmation. */
export async function requireStepUp(userId: string, sessionId: string) {
  const { database } = await getLocalAuth();
  const grant = await database.get<{ expires_at: number | string }>("SELECT expires_at FROM vardren_stepups WHERE session_id=? AND user_id=?", [sessionId, userId]);
  if (grant && Number(grant.expires_at) > Date.now()) return;
  const pin = await database.get("SELECT 1 AS x FROM vardren_pins WHERE user_id=?", [userId]);
  if (!pin) throw new HttpError(403, "Set a PIN from the account menu to approve sensitive administration.", { code: "STEP_UP_NO_PIN" });
  throw new HttpError(403, "Confirm your PIN to continue.", { code: "STEP_UP_REQUIRED" });
}

export async function isSessionLocked(sessionId: string) {
  const { database } = await getLocalAuth();
  return Boolean(await database.get("SELECT 1 AS x FROM vardren_session_locks WHERE session_id=?", [sessionId]));
}

export async function accessAction(headers: Headers, action: string, input: unknown): Promise<unknown> {
  const { user, session } = await requireLocalUser(headers, { allowTemporaryPassword: true });
  const { database } = await getLocalAuth();
  const row = await database.get<PinRow>("SELECT hash,salt,failed,locked_until FROM vardren_pins WHERE user_id=?", [user.id]);
  const sessionId = String(session.id);
  const locked = Boolean(await database.get("SELECT 1 AS x FROM vardren_session_locks WHERE session_id=?", [sessionId]));
  switch (action) {
    case "access.status":
      return { hasPin: Boolean(row), locked, cooldownUntil: row?.locked_until ? Number(row.locked_until) : 0 };
    case "access.setPin": {
      const body = z.object({ pin: pinSchema }).parse(input);
      if (locked) throw new HttpError(423, "Unlock this device first.", { code: "DEVICE_LOCKED" });
      if (Date.now() - new Date(session.createdAt).getTime() > FRESH_SIGN_IN_MS) throw new HttpError(403, "Sign in again before changing your PIN.", { code: "FRESH_SIGN_IN" });
      if (weak(body.pin)) throw new HttpError(400, "Choose a PIN that is not a repeated or sequential run of digits.");
      const salt = randomBytes(16);
      const hash = (await derive(body.pin, salt)).toString("hex");
      await database.run("INSERT INTO vardren_pins(user_id,hash,salt,failed,locked_until,updated_at) VALUES(?,?,?,0,NULL,?) ON CONFLICT(user_id) DO UPDATE SET hash=EXCLUDED.hash,salt=EXCLUDED.salt,failed=0,locked_until=NULL,updated_at=EXCLUDED.updated_at", [user.id, hash, salt.toString("hex"), Date.now()]);
      return { hasPin: true };
    }
    case "access.removePin": {
      if (locked) throw new HttpError(423, "Unlock this device first.", { code: "DEVICE_LOCKED" });
      await database.run("DELETE FROM vardren_pins WHERE user_id=?", [user.id]);
      return { hasPin: false };
    }
    case "access.lock": {
      if (!row) throw new HttpError(409, "Set a PIN before locking this device.");
      await database.run("INSERT INTO vardren_session_locks(session_id,user_id,locked_at) VALUES(?,?,?) ON CONFLICT(session_id) DO NOTHING", [sessionId, user.id, Date.now()]);
      return { locked: true };
    }
    case "access.unlock": {
      const body = z.object({ pin: pinSchema }).parse(input);
      await verifyPin(database, user.id, sessionId, body.pin);
      await database.run("DELETE FROM vardren_session_locks WHERE session_id=?", [sessionId]);
      return { locked: false };
    }
    case "access.stepUp": {
      // Re-confirms the person at the device before a sensitive administrative action. Valid for a few minutes on this session only.
      const body = z.object({ pin: pinSchema }).parse(input);
      if (locked) throw new HttpError(423, "Unlock this device first.", { code: "DEVICE_LOCKED" });
      await verifyPin(database, user.id, sessionId, body.pin);
      const until = Date.now() + STEP_UP_MS;
      await database.run("INSERT INTO vardren_stepups(session_id,user_id,expires_at) VALUES(?,?,?) ON CONFLICT(session_id) DO UPDATE SET expires_at=EXCLUDED.expires_at", [sessionId, user.id, until]);
      return { until };
    }
    default:
      throw new HttpError(400, "Unknown action.");
  }
}
