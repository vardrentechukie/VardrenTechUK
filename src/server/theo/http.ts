import { ZodError } from "zod";
import { HttpError } from "../auth-session";

/** The same error shape as the suite API, so the browser handles Theo errors like any other. */
export function theoError(error: unknown) {
  const headers = { "Cache-Control": "no-store" };
  if (error instanceof ZodError || error instanceof SyntaxError) return Response.json({ error: "Invalid request. Check the supplied values." }, { status: 400, headers });
  if (error instanceof HttpError) return Response.json({ error: error.message, details: error.details }, { status: error.status, headers });
  console.error("Theo request failed", error instanceof Error ? error.message : "Unknown server error");
  return Response.json({ error: "Theo could not complete that. Please retry." }, { status: 500, headers });
}
