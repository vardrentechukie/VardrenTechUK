import { timingSafeEqual } from "node:crypto";
import { database } from "@/server/database";
import { sweepLoneWorkers } from "@/server/field-ops";
import { sweepDuty } from "@/server/duty";

function authorised(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 32) return false;
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const wanted = Buffer.from(`Bearer ${secret}`);
  return given.length === wanted.length && timingSafeEqual(given, wanted);
}

async function handle(request: Request) {
  if (!authorised(request)) return Response.json({ error: "Not authorised." }, { status: 401 });
  // Message acknowledgements were retired; this endpoint now escalates overdue lone-worker timers and missed book-ons and check calls.
  // The app server also runs this sweep every minute (see instrumentation.ts); an external scheduler is an optional backup.
  try { return Response.json({ loneWorkerAlerts: await sweepLoneWorkers(database()), dutyAlerts: await sweepDuty(database()) }); }
  catch (error) { console.error("Lone-worker sweep failed", error instanceof Error ? error.message : "Unknown error"); return Response.json({ error: "The sweep could not run." }, { status: 500 }); }
}
export const GET = handle;
export const POST = handle;
