import type { Metadata } from "next";
import Link from "next/link";
import { Pill, QueueRow, StatChip, TokenCard } from "@/components/ui";
import { publicEnv } from "@/lib/env";

export const metadata: Metadata = {
  title: "Live Queue for Salons: no more walk-outs at rush hour",
  description:
    "Customers join your salon's queue from their phone, watch it move live, and get a WhatsApp alert when it's their turn.",
};

function salesLink(): string | null {
  const digits = publicEnv.salesWhatsapp.replace(/\D/g, "");
  if (!digits) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent("Hi! I'd like the live queue for my salon.")}`;
}

export default function LandingPage() {
  const sales = salesLink();

  return (
    <div className="flex flex-col">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 py-5">
        <span className="font-heading text-xl font-extrabold">Live Queue</span>
        <Link href="/demo" className="btn btn-ghost btn-sm">
          See live demo
        </Link>
      </header>

      <main>
        {/* 1. Rush hour */}
        <section className="mx-auto grid w-full max-w-6xl items-center gap-10 px-4 pt-8 pb-16 lg:grid-cols-[1.15fr_1fr] lg:pt-16">
          <div className="flex flex-col gap-6">
            <div className="flex flex-wrap gap-2">
              <Pill tone="warning" live>
                Rush hour
              </Pill>
              <Pill tone="danger">Chairs 3/3 full</Pill>
            </div>
            <h1 className="font-heading text-4xl leading-[1.05] font-extrabold sm:text-6xl">
              Every chair is full. 7 people waiting. Over 2 hours.
            </h1>
            <p className="max-w-xl text-lg text-muted">
              At rush hour your salon is packed, the wait keeps climbing, and customers give up and walk out. Every
              one of them is a lost booking.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link href="/demo" className="btn btn-primary text-lg">
                See live demo
              </Link>
              {sales && (
                <a href={sales} target="_blank" rel="noopener noreferrer" className="btn btn-success text-lg">
                  Get this for your salon
                </a>
              )}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3" aria-hidden>
            <StatChip label="Waiting" value={7} tone="warning" />
            <StatChip label="Wait time" value={<span className="text-2xl">2 h+</span>} tone="danger" />
            <StatChip label="Chairs 3/3" value="Full" tone="danger" />
            <div className="card col-span-3 flex flex-col gap-2 p-4">
              <span className="stat-label">Walked out today</span>
              <div className="flex flex-wrap gap-2">
                {["Ali", "Sara", "Usman", "Hira"].map((name) => (
                  <span key={name} className="rounded-full border border-line px-3 py-1 text-sm text-muted line-through">
                    {name}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* 2. Paper tokens */}
        <section className="border-y border-line bg-surface/60">
          <div className="mx-auto grid w-full max-w-6xl items-center gap-10 px-4 py-16 lg:grid-cols-2">
            <div className="flex flex-col gap-4">
              <Pill tone="danger">The paper token problem</Pill>
              <h2 className="font-heading text-3xl font-extrabold sm:text-4xl">
                &ldquo;Number 27? Which number are they on now?&rdquo;
              </h2>
              <p className="text-lg text-muted">
                Paper tokens don&apos;t help. Nobody knows which number is being served, so people crowd the counter,
                keep asking, or leave because they can&apos;t tell how long it will be.
              </p>
            </div>
            <div className="flex justify-center" aria-hidden>
              <div className="flex rotate-[-4deg] flex-col items-center gap-1 rounded-md border-2 border-dashed border-line bg-surface-2 px-12 py-8">
                <span className="stat-label">Token</span>
                <span className="font-heading text-7xl font-extrabold text-muted">27</span>
                <span className="text-sm text-muted">Please wait…</span>
              </div>
            </div>
          </div>
        </section>

        {/* 3. The live queue */}
        <section className="mx-auto grid w-full max-w-6xl items-center gap-10 px-4 py-16 lg:grid-cols-[1fr_380px]">
          <div className="flex flex-col gap-6">
            <Pill tone="success" live>
              Live queue
            </Pill>
            <h2 className="font-heading text-3xl font-extrabold sm:text-5xl">A live queue on every customer&apos;s phone.</h2>
            <ol className="flex flex-col gap-4">
              {[
                ["Scan & join", "Customers scan the QR code in the salon, or open your link from home. Name, WhatsApp number, tap Join: they get a token like A-27."],
                ["Watch it move", "Their phone shows their number, how many are ahead, the estimated wait and the live queue. It moves forward by itself, with no refresh."],
                ["No more crowding", "They can run an errand or wait at home. The queue keeps going even when they're not at the counter."],
              ].map(([title, body], i) => (
                <li key={title} className="flex gap-4">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary font-heading font-bold text-on-primary">
                    {i + 1}
                  </span>
                  <div>
                    <h3 className="font-heading text-lg font-bold">{title}</h3>
                    <p className="text-muted">{body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>

          <div className="card flex flex-col gap-3 p-4" aria-hidden>
            <TokenCard token="A-27" caption="Your token">
              <span className="text-sm font-semibold">You&apos;re in the queue</span>
            </TokenCard>
            <div className="grid grid-cols-2 gap-2">
              <StatChip label="Ahead of you" value={3} />
              <StatChip label="Wait time" value="~25 min" tone="warning" />
            </div>
            <ol className="flex flex-col gap-2">
              <QueueRow token="A-24" status={<span className="text-success">In chair</span>} variant="in-chair" progress={0.65} />
              <QueueRow token="A-25" status="Waiting" />
              <QueueRow token="A-26" status="Waiting" />
              <QueueRow token="A-27" status="Waiting" variant="you" badge={<Pill tone="primary">You</Pill>} />
            </ol>
          </div>
        </section>

        {/* 4. WhatsApp alert */}
        <section className="border-y border-line bg-surface/60">
          <div className="mx-auto grid w-full max-w-6xl items-center gap-10 px-4 py-16 lg:grid-cols-2">
            <div className="flex flex-col gap-4">
              <Pill tone="success">WhatsApp alert</Pill>
              <h2 className="font-heading text-3xl font-extrabold sm:text-4xl">&ldquo;Your turn is next.&rdquo;</h2>
              <p className="text-lg text-muted">
                When their turn is close, customers get a WhatsApp message and an alert on screen with a chime. No
                missed turns, no shouting names across the salon.
              </p>
            </div>
            <div className="card flex flex-col gap-3 p-5" aria-hidden>
              <span className="stat-label">WhatsApp</span>
              <div className="max-w-sm self-start rounded-2xl rounded-tl-sm border border-success bg-surface-2 p-4">
                <p className="font-semibold">A-27 — your turn is next. Please come to the salon.</p>
                <p className="mt-1 text-right text-xs text-muted">Now</p>
              </div>
              <div className="max-w-sm self-start rounded-2xl rounded-tl-sm border border-line bg-surface-2 p-4">
                <p>Live status: your-salon.com/s/…</p>
              </div>
            </div>
          </div>
        </section>

        {/* 5. Straight to the chair */}
        <section className="mx-auto flex w-full max-w-6xl flex-col gap-10 px-4 py-16">
          <div className="flex max-w-3xl flex-col gap-4">
            <Pill tone="accent">Straight to the chair</Pill>
            <h2 className="font-heading text-3xl font-extrabold sm:text-5xl">They walk in and sit down.</h2>
            <p className="text-lg text-muted">
              Your staff run everything from one simple dashboard: call the next customer, add walk-ins, and send
              WhatsApp alerts in one tap. A TV in the salon shows who&apos;s being served now.
            </p>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {[
              ["Staff dashboard", "Chairs, timers, Done / Next, walk-ins and today's stats, on any phone or tablet."],
              ["TV display", "“Now serving” for every chair, who's next, and a big QR code to join."],
              ["Your brand", "Your logo and colours on every screen, plus a printable QR poster."],
            ].map(([title, body]) => (
              <div key={title} className="card flex flex-col gap-2 p-5">
                <h3 className="font-heading text-lg font-bold">{title}</h3>
                <p className="text-muted">{body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* CTA */}
        <section className="mx-auto w-full max-w-6xl px-4 pb-20">
          <div className="token-card flex flex-col items-center gap-5 px-6 py-12 text-center">
            <h2 className="font-heading text-3xl font-extrabold sm:text-4xl">No more walk-outs at rush hour.</h2>
            <p className="max-w-xl text-lg opacity-90">See the whole thing working: customer phone, staff dashboard and TV, live.</p>
            <div className="flex flex-wrap justify-center gap-3">
              <Link href="/demo" className="btn border-2 border-current bg-transparent text-lg text-on-token">
                See live demo
              </Link>
              {sales && (
                <a
                  href={sales}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn border-2 border-current bg-transparent text-lg text-on-token"
                >
                  Get this for your salon
                </a>
              )}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line py-6 text-center text-sm text-muted">Live Queue for salons</footer>
    </div>
  );
}
