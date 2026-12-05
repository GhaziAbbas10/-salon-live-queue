import Link from "next/link";
import { notFound } from "next/navigation";
import { ThemeScope } from "@/components/theme-scope";
import { Pill, QueueRow, StatChip, TokenCard } from "@/components/ui";
import { getChairs, getSalonBySlug } from "@/lib/data/public";
import { PRESET_IDS, PRESET_LABELS, type PresetId } from "@/lib/theme/presets";

// Milestone 1 placeholder: a theme preview wired to the real salon and chairs.
// Replaced by the customer join page in Milestone 2.
export default async function SalonPreviewPage({ params, searchParams }: PageProps<"/s/[slug]">) {
  const { slug } = await params;
  const { preset } = await searchParams;
  const salon = await getSalonBySlug(slug);
  if (!salon) notFound();
  const chairs = await getChairs(salon.id);

  const previewPreset = PRESET_IDS.includes(preset as PresetId) ? (preset as PresetId) : null;
  const content = (
    <main className="mx-auto flex max-w-md flex-col gap-5 px-4 py-8">
      <header className="flex items-center justify-between gap-3">
        <h1 className="font-heading text-2xl font-bold">{salon.name}</h1>
        <Pill tone="success" live>
          Live queue
        </Pill>
      </header>

      <div className="flex flex-wrap gap-2">
        <Pill tone="warning">Rush hour</Pill>
        <Pill tone="danger">Full</Pill>
        <Pill tone="accent">{salon.is_demo ? "Demo salon" : "Salon"}</Pill>
      </div>

      <TokenCard token={`${salon.token_prefix}-27`} caption="Your token">
        <span className="text-sm opacity-85">Waiting</span>
      </TokenCard>

      <div className="grid grid-cols-3 gap-3">
        <StatChip label="Ahead of you" value={3} />
        <StatChip label="Wait time" value="~25m" tone="warning" />
        <StatChip label={`Chairs ${chairs.length}/${chairs.length}`} value="Full" tone="danger" />
      </div>

      <ol className="flex flex-col gap-2">
        <QueueRow token={`${salon.token_prefix}-24`} status="In chair" variant="in-chair" progress={0.6} />
        <QueueRow token={`${salon.token_prefix}-25`} status="Waiting" />
        <QueueRow token={`${salon.token_prefix}-26`} status="Waiting" />
        <QueueRow
          token={`${salon.token_prefix}-27`}
          status="Waiting"
          variant="you"
          badge={<Pill tone="primary">You</Pill>}
        />
      </ol>

      <section className="card flex flex-col gap-2 p-4">
        <h2 className="stat-label">Chairs from the database</h2>
        <ul className="flex flex-col gap-1">
          {chairs.map((c) => (
            <li key={c.id} className="flex justify-between">
              <span>{c.label}</span>
              <span className={c.is_active ? "text-success" : "text-muted"}>{c.is_active ? "Active" : "Disabled"}</span>
            </li>
          ))}
        </ul>
      </section>

      <button type="button" className="btn btn-primary w-full">
        Join queue
      </button>

      <nav className="flex flex-wrap justify-center gap-3 text-sm text-muted">
        <span>Preview:</span>
        <Link className="underline" href={`/s/${salon.slug}`}>
          Salon theme
        </Link>
        {PRESET_IDS.map((id) => (
          <Link key={id} className="underline" href={`/s/${salon.slug}?preset=${id}`}>
            {PRESET_LABELS[id]}
          </Link>
        ))}
      </nav>
    </main>
  );

  return previewPreset ? (
    <ThemeScope theme={{ preset: previewPreset }} className="min-h-dvh">
      {content}
    </ThemeScope>
  ) : (
    content
  );
}
