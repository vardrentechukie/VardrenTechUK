/** Development only. Signs a synthetic account in through Better Auth's real endpoints (password, then TOTP) and returns browser cookies. */
import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
const base32 = (t) => { const m = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"; let b = 0, v = 0; const o = []; for (const c of t) { v = (v << 5) | m.indexOf(c); b += 5; if (b >= 8) { o.push((v >>> (b - 8)) & 255); b -= 8; } } return Buffer.from(o); };
const totp = (secret) => { const c = Buffer.alloc(8); c.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000))); const h = createHmac("sha1", base32(secret)).update(c).digest(); const o = h[19] & 15; return String((h.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, "0"); };
export const accounts = () => JSON.parse(readFileSync(".dev/accounts.json", "utf8"));
export async function login(key, org = "northgate-security") {
  const { baseUrl, accounts: list } = accounts();
  const email = key.includes("@") ? key : `${key}@${org}.example.test`;
  const a = list.find((x) => x.email === email); if (!a) throw new Error("No such synthetic account " + email);
  const jar = new Map();
  const call = async (path, body) => { const r = await fetch(baseUrl + "/api/auth" + path, { method: "POST", headers: { "content-type": "application/json", origin: baseUrl, cookie: [...jar].map(([k, v]) => `${k}=${v}`).join("; ") }, body: JSON.stringify(body) }); for (const l of r.headers.getSetCookie()) { const [p] = l.split(";"); const [k, ...v] = p.split("="); jar.set(k, v.join("=")); } if (!r.ok) throw new Error(path + " " + r.status + " " + (await r.text()).slice(0, 160)); return r.json(); };
  const first = await call("/sign-in/email", { email, password: a.password });
  if (first.twoFactorRedirect) await call("/two-factor/verify-totp", { code: totp(a.secret) });
  return [...jar].map(([name, value]) => ({ name: decodeURIComponent(name) === name ? name : name, value, url: baseUrl }));
}
