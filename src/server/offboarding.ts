import "server-only";
import { getLocalAuth } from "@/lib/local-auth/server";
import { audit, type Context } from "./context";
import { HttpError } from "./auth-session";
import { dbOf } from "./chat";

/**
 * Removes a leaver's access to this company: disables their membership and ends their signed-in devices here.
 * Their records, and any membership they hold in another company, are untouched. Refuses to remove the last administrator
 * or the person doing it, so a company can never be locked out by completing a leaver.
 */
export async function revokeLeaverAccess(ctx: Context, employeeId: string): Promise<{ memberDisabled: boolean }> {
  const db = dbOf(ctx);
  const { data: person } = await db.from("employees").select("user_id").eq("organization_id", ctx.organization.id).eq("id", employeeId).maybeSingle();
  const userId = (person as { user_id: string | null } | null)?.user_id ?? null;
  if (!userId) return { memberDisabled: false };
  if (userId === ctx.user.id) throw new HttpError(409, "You cannot complete your own leaving record. Ask another administrator.");
  const { data: member } = await db.from("organization_members").select("role, disabled").eq("organization_id", ctx.organization.id).eq("user_id", userId).maybeSingle();
  const row = member as { role: string; disabled: boolean } | null;
  if (row && !row.disabled && row.role === "admin") {
    const { count } = await db.from("organization_members").select("user_id", { count: "exact", head: true }).eq("organization_id", ctx.organization.id).eq("role", "admin").eq("disabled", false).neq("user_id", userId);
    if (!count) throw new HttpError(409, "This person is the company's last administrator. Make another administrator before completing their leaving record.");
  }
  if (row && !row.disabled) {
    const { error } = await db.from("organization_members").update({ disabled: true }).eq("organization_id", ctx.organization.id).eq("user_id", userId);
    if (error) throw new HttpError(500, "Their access could not be removed, so the leaver was not completed. Try again.");
  }
  const { database } = await getLocalAuth();
  const now = Date.now();
  await database.run('DELETE FROM "session" WHERE id::text IN (SELECT id FROM vardren_devices WHERE organization_id=? AND user_id=?)', [ctx.organization.id, userId]);
  await database.run("UPDATE vardren_devices SET revoked_at=? WHERE organization_id=? AND user_id=? AND revoked_at IS NULL", [now, ctx.organization.id, userId]);
  await audit(ctx, "Leaver access removed", "employees", employeeId);
  return { memberDisabled: !!row };
}
