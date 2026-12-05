import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AdminDashboard } from "@/components/admin/admin-dashboard";
import { PinLogin } from "@/components/admin/pin-login";
import { getSalonBySlug } from "@/lib/data/public";
import { publicEnv } from "@/lib/env";
import { loadAdminSnapshot, requireStaff } from "@/lib/server/staff";

export const metadata: Metadata = {
  title: "Staff dashboard",
  robots: { index: false, follow: false },
};

export default async function AdminPage({ params }: PageProps<"/s/[slug]/admin">) {
  const { slug } = await params;
  const salon = await getSalonBySlug(slug);
  if (!salon) notFound();

  if (!(await requireStaff(slug))) return <PinLogin salon={salon} />;

  const snapshot = await loadAdminSnapshot(salon.id);
  return <AdminDashboard initial={snapshot} appUrl={publicEnv.appUrl} />;
}
