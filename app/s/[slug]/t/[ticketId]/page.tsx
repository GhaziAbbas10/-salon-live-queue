import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TicketView } from "@/components/customer/ticket-view";
import { getSalonBySlug } from "@/lib/data/public";
import { fetchSnapshot } from "@/lib/live/snapshot";
import { publicClient } from "@/lib/supabase/public";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function generateMetadata({ params }: PageProps<"/s/[slug]/t/[ticketId]">): Promise<Metadata> {
  const salon = await getSalonBySlug((await params).slug);
  return {
    title: salon ? `${salon.name}: your place in the queue` : "Your place in the queue",
    // Ticket links are personal; keep them out of search engines and referrers.
    robots: { index: false, follow: false },
    referrer: "no-referrer",
  };
}

export default async function TicketPage({ params, searchParams }: PageProps<"/s/[slug]/t/[ticketId]">) {
  const { slug, ticketId } = await params;
  const { k } = await searchParams;
  if (!UUID.test(ticketId)) notFound();
  const salon = await getSalonBySlug(slug);
  if (!salon) notFound();

  const snapshot = await fetchSnapshot(publicClient(), salon.id);
  return <TicketView initial={snapshot} ticketId={ticketId} urlKey={typeof k === "string" ? k : null} />;
}
