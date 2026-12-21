// Render all transactional templates with invented data, without sending email.
// Run: node scripts/preview-emails.mjs
import { mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { renderTemplate, templates, escapeHtml } from "../src/server/email-templates.ts";
import { samples } from "../src/server/email-samples.ts";
import { brand as identity } from "../src/config/brand.ts";

const origin = "https://preview.invalid";
const logo = "data:image/png;base64," + readFileSync(new URL("../public" + identity.assets.emailLogo, import.meta.url)).toString("base64");
const platformIds = new Set(["demoRequestReceived", "demoRequestInternal", "companyWelcome", "companySuspended", "companyReinstated", "ownerInvitation", "supportAccess"]);
mkdirSync("emails-preview", { recursive: true });
const cards = Object.keys(templates).map((id) => {
  const mail = renderTemplate(id, samples[id], { organizationName: "Acme Security", origin, platform: platformIds.has(id) });
  const html = mail.html.replaceAll(origin + identity.assets.emailLogo, logo);
  writeFileSync(`emails-preview/${id}.html`, html);
  return `<section><div class="caption"><div><h2>${escapeHtml(mail.subject)}</h2><small>${escapeHtml(id)}</small></div><a href="./${id}.html" target="_blank" rel="noopener">Open email</a></div><iframe title="${escapeHtml(mail.subject)}" loading="lazy" src="./${id}.html"></iframe></section>`;
});
writeFileSync("emails-preview/index.html", `<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Vardren email templates</title>
<style>
*{box-sizing:border-box}body{font:14px Arial,Helvetica,sans-serif;margin:0;background:#F3F3F3;color:#000;padding:24px}header{display:flex;align-items:center;gap:16px;flex-wrap:wrap;padding:16px 0 22px;border-bottom:4px solid ${identity.colours.yellow};margin-bottom:24px}header img{width:165px;height:40px}h1,h2{margin:0}h1{font-size:24px}h2{font-size:16px;line-height:1.4}small{display:block;color:#525252;margin-top:4px}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,620px),1fr));gap:20px}section{min-width:0;background:white;border:1px solid ${identity.colours.grey};border-radius:16px;padding:14px}.caption{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:0 0 12px}.caption a{font-weight:700;color:#000;white-space:nowrap}iframe{display:block;width:100%;height:900px;border:1px solid ${identity.colours.grey};border-radius:10px}@media(max-width:480px){body{padding:12px}.caption{align-items:flex-start;flex-direction:column}}
</style></head><body><header><img src="${logo}" alt="Vardren"><div><h1>Transactional emails</h1><small>${cards.length} templates · fictional sample data only</small></div></header><main>${cards.join("")}</main></body></html>`);
console.log("Wrote emails-preview/index.html and", cards.length, "individual templates");
