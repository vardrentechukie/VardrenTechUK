# Vardren brand

Vardren is one product with one identity. Every organisation, application, manifest, email, notification and generated report uses it.

- **Source of truth in code:** `src/config/brand.ts` (name, tagline, artwork paths, colours, browser and installed-app chrome). Colours mirror `src/styles/tokens.css`; `tests/brand.test.mjs` fails if they drift.
- **Organisations** appear by legal name in documents, selectors, emails and recruitment listings. They cannot change the application name, logo, colours, fonts, wording, sign-in page, manifest or domain.
- **Removed (December 2026):** white-label settings, brand versions and assets, custom logos, colours, fonts and terminology, custom sign-in text, custom domains, branded emails, PDFs and client portal, "Powered by Vardren", the legacy logo and accent setting, and the entitlements for them. White labelling may be reconsidered later; no placeholder remains.
- **Database:** migration `20261218060000_white_label_archive.sql` copies legacy configuration into `white_label_archive` and deprecates the `tenant_brand_*` tables. Nothing was dropped. Dropping the tables and the stored logo files needs explicit approval.
- **Kept on purpose:** `tenant_entitlements` (plan and module entitlements) and `tenant_reference_formats` (record numbering, used by `allocate_reference_v2`).
