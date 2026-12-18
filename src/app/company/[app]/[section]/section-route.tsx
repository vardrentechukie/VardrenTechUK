"use client";
import { useCompany } from "@/components/company/context";
import { SectionView } from "@/components/company/section-view";

/** Finds the section in the data the server already validated, and shows it. */
export function SectionRoute({ app, section }: { app: string; section: string }) {
  const { data, newKey } = useCompany();
  const found = data.apps.find((entry) => entry.id === app);
  const item = found?.nav.find((entry) => entry.id === section);
  if (!found || !item) return null;
  return <SectionView key={`${app}/${section}/${newKey}`} app={found} item={item} />;
}
