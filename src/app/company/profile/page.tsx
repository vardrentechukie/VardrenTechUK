import type { Metadata } from "next";
import { LegacyHost } from "@/components/company/legacy-host";

export const metadata: Metadata = { title: "Profile", robots: { index: false, follow: false } };
export default function Page() { return <LegacyHost screen="profile" title="Profile" />; }
