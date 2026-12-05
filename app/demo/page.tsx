import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DemoScreen } from "@/components/demo/demo-screen";
import { getSalonBySlug } from "@/lib/data/public";
import { DEMO_SLUG } from "@/lib/demo";

// Checked on every request: the demo salon's is_demo flag can change after a build.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Live demo",
  description: "Watch a salon's live queue: the customer's phone, the staff dashboard and the TV, side by side.",
};

export default async function DemoPage() {
  const salon = await getSalonBySlug(DEMO_SLUG);
  if (!salon?.is_demo) notFound();
  return <DemoScreen slug={salon.slug} />;
}
