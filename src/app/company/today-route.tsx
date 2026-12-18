"use client";
import { useCompany } from "@/components/company/context";
import { TodayView } from "@/prototype/suite/today-page";

export function TodayRoute() {
  const { data, go } = useCompany();
  return <TodayView data={data} go={go} />;
}
