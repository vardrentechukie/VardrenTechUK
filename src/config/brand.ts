/**
 * The one Vardren brand. Every application, manifest, email, notification and generated report reads its identity from here.
 * There is no per-organisation branding: organisations appear by legal name inside business documents, selectors and listings,
 * but never change the application name, logo, colours, fonts or wording.
 *
 * Colour values are copied from src/styles/tokens.css, which remains the source of truth for styling.
 * Keep this file in step with that one; tests/brand.test.mjs fails if they drift.
 */
export const brand = {
  name: "Vardren",
  company: "Vardren Technologies",
  tagline: "Your workforce. Your operations. One platform.",
  assistant: "Theo",
  domain: "vardren.co.uk",
  locale: "en-GB",
  /** Static artwork shipped with the application. Never redrawn, never replaced per organisation. */
  assets: {
    wordmark: "/brand/vardren-wordmark.png",
    wordmarkReverse: "/brand/vardren-wordmark-reverse.png",
    emailLogo: "/brand/vardren-email-logo.png",
    icon192: "/icons/icon-192.png",
    icon512: "/icons/icon-512.png",
    iconMaskable: "/icons/icon-maskable-512.png",
    appleTouchIcon: "/icons/apple-touch-icon.png",
  },
  colours: {
    ink: "#19191D",
    deepInk: "#0F0F12",
    signal: "#635BDF",
    signalSoft: "#ECEBFD",
    signalStrong: "#4A42C0",
    electric: "#7F78E8",
    light: "#A5A0F0",
    cloud: "#E8EBF2",
    canvas: "#F5F4F9",
    border: "#E2E8F0",
    white: "#FFFFFF",
    pastel: { lavender: "#E7E4FB", blush: "#F9E6E8", mint: "#DFF1EC", sky: "#E0EBF7", butter: "#F6EDC9", peach: "#F6E4D8" },
    /** The three stops of the violet to blue gradient, sampled from the approved application icon. */
    gradient: { violet: "#6B3CD9", indigo: "#3E30EE", blue: "#0F5AD6" },
    status: { success: "#16A34A", warning: "#D97706", critical: "#DC2626" },
  },
  /** Browser, installed-app and email chrome. */
  chrome: { themeColour: "#F5F4F9", themeColourDark: "#0F0F12", manifestThemeColour: "#080F1F", backgroundColour: "#E8EBF2" },
  pwa: { startUrl: "/officer/", scope: "/officer/", display: "standalone" },
} as const;

export type Brand = typeof brand;
/** Headline used for the browser title and the OpenGraph card. */
export const brandTitle = `${brand.name} · ${brand.tagline}`;
