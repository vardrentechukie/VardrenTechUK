import { createServer, request as httpRequest } from "node:http";
import { request as httpsRequest } from "node:https";
import { isIP } from "node:net";
import next from "next";
import { classifyRequest, hasProxySecret } from "./railway-routing.mjs";

const role = process.argv[2];
if (!["backend", "frontend", "marketing"].includes(role)) throw new Error("Select backend, frontend, or marketing.");
const port = Number(process.env.PORT ?? 3000);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("PORT must be a valid TCP port.");
const hostname = "::";
const proxyHeader = "x-vardren-proxy-secret";
const secret = process.env.VARDREN_INTERNAL_PROXY_SECRET ?? "";
if (secret.length < 32 || /[\r\n]/.test(secret)) throw new Error("Set VARDREN_INTERNAL_PROXY_SECRET to the same 32+ character value on all three services.");

function readOrigin(variable) {
  const value = process.env[variable];
  const url = value ? URL.parse(value) : null;
  if (!url || !["http:", "https:"].includes(url.protocol) || url.username || url.password || url.pathname !== "/" || url.search || url.hash) {
    throw new Error(`Set ${variable} to an HTTP or HTTPS origin.`);
  }
  return url;
}

const upstream = role === "backend" ? null : readOrigin("VARDREN_BACKEND_URL");
const frontend = role === "marketing" ? readOrigin("VARDREN_FRONTEND_URL") : null;
if (role === "backend") {
  readOrigin("BETTER_AUTH_URL");
  readOrigin("VARDREN_MARKETING_URL");
}
const nextApp = next({ dev: false, hostname, port });
await nextApp.prepare();
const handle = nextApp.getRequestHandler();

function respond(response, status, body, type = "text/plain; charset=utf-8") {
  response.writeHead(status, { "content-type": type, "cache-control": "no-store" });
  response.end(body);
}

const hopHeaders = ["connection", "keep-alive", "proxy-authenticate", "proxy-authorization", "te", "trailer", "transfer-encoding", "upgrade", "proxy-connection"];
function relayHeaders(headers) {
  const forwarded = { ...headers };
  const nominated = String(headers.connection ?? "").toLowerCase().split(",").map((header) => header.trim());
  for (const header of [...hopHeaders, ...nominated]) delete forwarded[header];
  return forwarded;
}

function relay(request, response, url) {
  const headers = relayHeaders(request.headers);
  delete headers[proxyHeader];
  const originalIp = headers["x-real-ip"];
  delete headers["x-real-ip"];
  if (process.env.VARDREN_TRUST_RAILWAY_PROXY === "1" && typeof originalIp === "string" && isIP(originalIp)) {
    headers["x-real-ip"] = originalIp;
  }
  headers[proxyHeader] = secret;

  const send = upstream.protocol === "https:" ? httpsRequest : httpRequest;
  const remote = send(upstream, { method: request.method, path: url.pathname + url.search, headers }, (reply) => {
    response.writeHead(reply.statusCode ?? 502, relayHeaders(reply.headers));
    reply.on("error", () => response.destroy());
    reply.pipe(response);
  });
  remote.setTimeout(120_000, () => remote.destroy(new Error("API request timed out.")));
  remote.on("error", () => {
    if (!response.headersSent) respond(response, 502, '{"error":"The backend is unavailable."}', "application/json");
    else response.destroy();
  });
  request.on("error", () => remote.destroy());
  response.on("close", () => { if (!response.writableFinished) remote.destroy(); });
  request.pipe(remote);
}

async function serve(request, response) {
  const incoming = request.url ?? "";
  if (!incoming.startsWith("/") || incoming.startsWith("//") || incoming.split("?")[0].includes("\\")) {
    return respond(response, 400, "Invalid request path.");
  }
  const url = new URL(incoming, "http://vardren.invalid");
  let path;
  try { path = decodeURIComponent(url.pathname).replace(/\/+$/, "") || "/"; }
  catch { return respond(response, 400, "Invalid request path."); }
  if (path.includes("\\") || path.includes("//") || /%2f|%5c/i.test(url.pathname)) {
    return respond(response, 400, "Invalid request path.");
  }

  request.url = url.pathname + url.search;
  const action = classifyRequest(role, request.method, path);
  switch (action) {
    case "health": return respond(response, 200, JSON.stringify({ status: "ok", service: role }), "application/json");
    case "relay": return relay(request, response, url);
    case "protected-api":
      if (!hasProxySecret(request.headers[proxyHeader], secret)) return respond(response, 404, "Not found.");
      delete request.headers[proxyHeader];
      return handle(request, response);
    case "render": return handle(request, response);
    case "frontend-link": {
      const destination = new URL(path === "/prototype" ? "/app" : path, frontend);
      destination.search = url.search;
      response.writeHead(307, { location: destination.toString(), "cache-control": "no-store" });
      return response.end();
    }
    case "app-home":
      response.writeHead(307, { location: "/app" });
      return response.end();
    case "private-robots": return respond(response, 200, "User-agent: *\nDisallow: /\n");
    default: return respond(response, 404, "Not found.");
  }
}

const server = createServer((request, response) => {
  void serve(request, response).catch(() => {
    if (!response.headersSent) respond(response, 500, "The request could not be completed.");
    else response.destroy();
  });
});
server.listen(port, hostname, () => console.log(`Vardren ${role} listening on port ${port}`));
