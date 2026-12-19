import { notFound } from "next/navigation";
import { EntitlementsPage } from "@/components/admin/entitlements";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  return <EntitlementsPage id={id} />;
}
