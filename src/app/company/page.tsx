import type { Metadata } from "next";
import { TodayRoute } from "./today-route";

export const metadata: Metadata = { title: "Today", robots: { index: false, follow: false } };
export default function Page() { return <TodayRoute />; }
