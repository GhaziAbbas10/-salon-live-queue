import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DisplayView } from "@/components/display/display-view";
import { getSalonBySlug } from "@/lib/data/public";
import { publicEnv } from "@/lib/env";
import { fetchSnapshot } from "@/lib/live/snapshot";
import { qrSvg } from "@/lib/server/qr";
import { publicClient } from "@/lib/supabase/public";

export async function generateMetadata({ params }: PageProps<"/s/[slug]/display">): Promise<Metadata> {
  const salon = await getSalonBySlug((await params).slug);
  return { title: salon ? `${salon.name}: now serving` : "Now serving", robots: { index: false } };
}

export default async function DisplayPage({ params }: PageProps<"/s/[slug]/display">) {
  const salon = await getSalonBySlug((await params).slug);
  if (!salon) notFound();

  const joinUrl = `${publicEnv.appUrl}/s/${salon.slug}`;
  const [snapshot, qr] = await Promise.all([fetchSnapshot(publicClient(), salon.id), qrSvg(joinUrl)]);
  return <DisplayView initial={snapshot} qr={qr} joinUrl={joinUrl} />;
}
