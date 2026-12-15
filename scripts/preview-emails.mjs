// Writes a gallery of every email template to emails-preview/index.html. Run: node scripts/preview-emails.mjs
import { mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { renderTemplate, templates } from "../src/server/email-templates.ts";
import { samples } from "../src/server/email-samples.ts";

const logo = "data:image/png;base64," + readFileSync(new URL("../public/brand/vardren-email-logo.png", import.meta.url)).toString("base64");
const company = "data:image/png;base64," + readFileSync(process.env.PREVIEW_LOGO ?? new URL("../public/brand/vardren-email-logo.png", import.meta.url)).toString("base64");
const brand = { organizationName: "Acme Security", origin: "https://preview.invalid", logoUrl: "/company-logo.png", primary: "#0F766E" };
const cards = Object.keys(templates).map((id) => {
  const mail = renderTemplate(id, samples[id], brand);
  const html = mail.html.replaceAll("https://preview.invalid/brand/vardren-email-logo.png", logo).replaceAll("https://preview.invalid/company-logo.png", company);
  return `<section><h2>${id}<small>${mail.subject.replace(/</g, "&lt;")}</small></h2><iframe loading="lazy" srcdoc="${html.replace(/&/g, "&amp;").replace(/"/g, "&quot;")}"></iframe></section>`;
});
mkdirSync("emails-preview", { recursive: true });
writeFileSync("emails-preview/index.html", `<!doctype html><meta charset="utf-8"><title>Vardren email templates</title><style>body{font:14px Arial;margin:0;background:#dfe3ec;padding:24px}h1{margin:0 0 18px}main{display:grid;grid-template-columns:repeat(auto-fill,minmax(640px,1fr));gap:22px}section{background:#fff;border-radius:16px;padding:14px}h2{margin:0 0 10px;font-size:15px}small{display:block;font-weight:400;color:#6b7280;margin-top:2px}iframe{width:100%;height:760px;border:1px solid #e3e6ee;border-radius:12px}</style><h1>Email templates, shown with a sample company (Acme Security) (${cards.length})</h1><main>${cards.join("")}</main>`);
console.log("Wrote emails-preview/index.html with", cards.length, "templates");
