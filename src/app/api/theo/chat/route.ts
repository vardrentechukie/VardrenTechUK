import { z } from "zod";
import { verifySameOrigin } from "@/server/auth-session";
import { context } from "@/server/context";
import { readLimitedBody } from "@/server/http";
import { runTurn, type TheoEvent } from "@/server/theo/engine";
import { theoError } from "@/server/theo/http";

const body = z.object({ organizationId: z.uuid().optional(), conversationId: z.uuid().optional(), message: z.string().max(20_000) }).strict();

/** One Theo turn, streamed as newline-delimited JSON events. Errors that happen before anything is streamed return a normal JSON error. */
export async function POST(request: Request) {
  try {
    verifySameOrigin(request);
    const raw = await readLimitedBody(request, 64 * 1024);
    const input = body.parse(JSON.parse(new TextDecoder().decode(raw)));
    const ctx = await context(request.headers, input.organizationId);
    const encoder = new TextEncoder();
    const abort = new AbortController();
    let controller!: ReadableStreamDefaultController<Uint8Array>;
    let closed = false;
    let begin!: () => void;
    const began = new Promise<void>((resolve) => { begin = resolve; });
    const stream = new ReadableStream<Uint8Array>({ start(c) { controller = c; }, cancel() { closed = true; abort.abort(); } });
    const send = (event: TheoEvent) => { if (closed) return; controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`)); begin(); };
    const finish = () => { if (!closed) { closed = true; controller.close(); } };
    const turn = runTurn(ctx, { conversationId: input.conversationId, message: input.message }, send, { signal: abort.signal });
    const first = await Promise.race([turn.then(() => ({ failed: false as const }), (error: unknown) => ({ failed: true as const, error })), began.then(() => ({ streaming: true as const }))]);
    if ("failed" in first && first.failed) throw first.error;
    turn.then(finish, (error: unknown) => {
      send({ type: "error", message: error instanceof Error && "status" in error ? error.message : "Theo could not complete that. Nothing was changed." });
      finish();
    });
    return new Response(stream, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store, no-transform", "X-Accel-Buffering": "no" } });
  } catch (error) {
    return theoError(error);
  }
}
