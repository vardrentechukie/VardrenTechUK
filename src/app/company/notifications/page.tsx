import type { Metadata } from "next";
import { LegacyHost } from "@/components/company/legacy-host";

export const metadata: Metadata = { title: "Notifications", robots: { index: false, follow: false } };
export default function Page() { return <LegacyHost screen="activity" title="Notifications" />; }
