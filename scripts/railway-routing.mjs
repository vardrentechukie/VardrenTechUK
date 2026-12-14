import { timingSafeEqual } from "node:crypto";

const marketingPages = new Set(["/", "/platform", "/security", "/contact", "/robots.txt", "/sitemap.xml"]);
const marketingApis = new Set(["/api/contact"]);
const sharedFiles = new Set(["/favicon.ico", "/offline.html", "/manifest.webmanifest", "/sw.js"]);
const sharedDirectories = ["/_next/static/", "/brand/", "/fonts/", "/icons/"];

export const isMarketingPage = (path) => marketingPages.has(path);
const isApi = (path) => path === "/api" || path.startsWith("/api/");

export function classifyRequest(role, method, path) {
  if (path === "/api/health" && (method === "GET" || method === "HEAD")) return "health";

  if (role === "backend") return isApi(path) ? "protected-api" : "missing";

  if (isApi(path)) {
    if (role === "marketing") {
      return marketingApis.has(path) && method === "POST" ? "relay" : "missing";
    }
    return marketingApis.has(path) ? "missing" : "relay";
  }

  if (sharedFiles.has(path) || path === "/_next/image" || sharedDirectories.some((prefix) => path.startsWith(prefix))) {
    return "render";
  }
  if (role === "marketing") {
    if (path === "/app" || path === "/prototype") return "frontend-link";
    return isMarketingPage(path) ? "render" : "missing";
  }
  if (path === "/") return "app-home";
  if (path === "/robots.txt") return "private-robots";
  return isMarketingPage(path) ? "missing" : "render";
}

export function hasProxySecret(actual, expected) {
  if (typeof actual !== "string") return false;
  const provided = Buffer.from(actual);
  const required = Buffer.from(expected);
  return provided.length === required.length && timingSafeEqual(provided, required);
}
