/**
 * Vardren design tokens for use in TypeScript (charts, canvas, docs).
 * CSS custom properties in src/styles/tokens.css are the source of truth
 * for styling; keep these values in step with that file.
 */
import { brand } from "@/config/brand";

/** The Vardren brand palette. Values come from the single brand configuration (src/config/brand.ts), which mirrors tokens.css. */
export const brandPalette = {
  ink: { hex: brand.colours.ink, use: "Primary text, navigation and primary buttons" },
  deepInk: { hex: brand.colours.deepInk, use: "Deepest surfaces" },
  signal: { hex: brand.colours.signal, use: "Brand accent, focus and active states" },
  electric: { hex: brand.colours.electric, use: "Brand accent, secondary" },
  light: { hex: brand.colours.light, use: "Brand accent, light" },
  cloud: { hex: brand.colours.cloud, use: "Application backgrounds" },
  border: { hex: brand.colours.border, use: "Borders and dividers" },
  white: { hex: brand.colours.white, use: "Surfaces" },
  lavender: { hex: brand.colours.pastel.lavender, use: "Pastel wash" },
  blush: { hex: brand.colours.pastel.blush, use: "Pastel wash" },
  mint: { hex: brand.colours.pastel.mint, use: "Pastel wash" },
  sky: { hex: brand.colours.pastel.sky, use: "Pastel wash" },
  butter: { hex: brand.colours.pastel.butter, use: "Pastel wash" },
  success: { hex: brand.colours.status.success, use: "Completed and positive states" },
  warning: { hex: brand.colours.status.warning, use: "Attention required" },
  critical: { hex: brand.colours.status.critical, use: "Emergencies and critical alerts only" },
} as const;

export const semanticTokens = [
  { token: "--background", light: "#F1F5F9", dark: "#080F1F", use: "App canvas" },
  { token: "--surface", light: "#FFFFFF", dark: "#101D32", use: "Cards, panels, sheets" },
  { token: "--surface-sunken", light: "#F8FAFC", dark: "#0B1527", use: "Wells, table headers" },
  { token: "--text-primary", light: "#101D32", dark: "#F1F5F9", use: "Body and headings" },
  { token: "--text-secondary", light: "#475569", dark: "#CBD5E1", use: "Supporting text" },
  { token: "--text-muted", light: "#64748B", dark: "#94A3B8", use: "Meta, captions" },
  { token: "--border", light: "#E2E8F0", dark: "#243856", use: "Dividers, outlines" },
  { token: "--primary", light: "#635BDF", dark: "#635BDF", use: "Primary actions, active state" },
  { token: "--primary-subtle", light: "#EFF6FF", dark: "rgb(37 99 235 / .18)", use: "Selected rows, info" },
  { token: "--success", light: "#16A34A", dark: "#16A34A", use: "Synced, complete, verified" },
  { token: "--warning", light: "#D97706", dark: "#D97706", use: "Attention, urgent, pending" },
  { token: "--critical", light: "#DC2626", dark: "#DC2626", use: "Emergency, critical, destructive" },
  { token: "--nav", light: "#101D32", dark: "#0B1527", use: "Navigation chrome" },
] as const;

export const radii = { sm: 6, md: 8, lg: 10, xl: 12 } as const;
export const spacingBase = 4;
export const touchTarget = { min: 44, comfortable: 48 } as const;

/** Chart series colours, read from CSS variables at runtime. */
export const chartSeries = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)"] as const;
