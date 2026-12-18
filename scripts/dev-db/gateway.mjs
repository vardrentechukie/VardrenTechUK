#!/usr/bin/env node
/** Development only. Stands in for the Supabase API gateway: maps /rest/v1/* to a local PostgREST so supabase-js works unchanged. */
import http from "node:http";
const target = Number(process.env.POSTGREST_PORT ?? 3040), port = Number(process.env.GATEWAY_PORT ?? 3041);
http.createServer((req, res) => {
  if (!req.url.startsWith("/rest/v1/")) { res.writeHead(404, { "content-type": "application/json" }); res.end('{"message":"Only /rest/v1 is provided by the development gateway."}'); return; }
  const upstream = http.request({ host: "127.0.0.1", port: target, method: req.method, path: req.url.slice("/rest/v1".length), headers: req.headers }, (r) => { res.writeHead(r.statusCode ?? 502, r.headers); r.pipe(res); });
  upstream.on("error", () => { res.writeHead(502); res.end(); });
  req.pipe(upstream);
}).listen(port, "127.0.0.1", () => console.log(`dev gateway on ${port} -> postgrest ${target}`));
