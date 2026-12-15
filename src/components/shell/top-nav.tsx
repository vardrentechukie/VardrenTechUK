"use client";
export const portalNav = ["Overview", "Incidents", "Daily occurrence", "Intelligence", "Communications", "Control", "Records", "Insights", "Codes", "Administration"] as const;
export type PortalSection = (typeof portalNav)[number];
