import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { JoinView } from "@/components/customer/join-view";
import { getSalonBySlug } from "@/lib/data/public";
import { fetchSnapshot } from "@/lib/live/snapshot";
import { publicClient } from "@/lib/supabase/public";

export async function generateMetadata({ params }: PageProps<"/s/[slug]">): Promise<Metadata> {
  const salon = await getSalonBySlug((await params).slug);
  return { title: salon ? `${salon.name}: join the queue` : "Join the queue" };
}

export default async function JoinPage({ params }: PageProps<"/s/[slug]">) {
  const salon = await getSalonBySlug((await params).slug);
  if (!salon) notFound();
  const snapshot = await fetchSnapshot(publicClient(), salon.id);
  return <JoinView initial={snapshot} />;
}
