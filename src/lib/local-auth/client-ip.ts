import { isIP } from "node:net";

export function trustedClientIpHeaders(): string[] {
  return process.env.VARDREN_TRUST_RAILWAY_PROXY === "1" ? ["x-real-ip"] : [];
}

export function clientIpForRateLimit(headers: Headers): string {
  const [header] = trustedClientIpHeaders();
  const ip = header ? headers.get(header)?.trim() : undefined;
  return ip && isIP(ip) ? ip : "unknown";
}
