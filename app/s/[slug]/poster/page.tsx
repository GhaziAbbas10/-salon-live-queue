import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PrintButton } from "@/components/print-button";
import { SalonLogo } from "@/components/salon-header";
import { getSalonBySlug } from "@/lib/data/public";
import { publicEnv } from "@/lib/env";
import { qrSvg } from "@/lib/server/qr";
import en from "@/messages/en";

// The poster is always bilingual, whatever the salon's default language.
const UR = {
  headline: "انتظار سے بچیں",
  sub: "قطار میں شامل ہونے کے لیے اسکین کریں",
  steps: ["فون کیمرے سے کوڈ اسکین کریں", "اپنا نام اور واٹس ایپ نمبر درج کریں", "باری آنے پر ہم آپ کو بتائیں گے"],
};

export async function generateMetadata({ params }: PageProps<"/s/[slug]/poster">): Promise<Metadata> {
  const salon = await getSalonBySlug((await params).slug);
  return { title: salon ? `${salon.name}: QR poster` : "QR poster", robots: { index: false } };
}

export default async function PosterPage({ params }: PageProps<"/s/[slug]/poster">) {
  const salon = await getSalonBySlug((await params).slug);
  if (!salon) notFound();

  const joinUrl = `${publicEnv.appUrl}/s/${salon.slug}`;
  const qr = await qrSvg(joinUrl);
  const steps = [en.posterStep1, en.posterStep2, en.posterStep3];

  return (
    <main dir="ltr" lang="en" className="flex flex-col items-center gap-4 px-4 py-6 print:p-0">
      <div className="no-print flex w-full max-w-[210mm] items-center justify-between gap-3">
        <p className="text-sm text-muted">A4 portrait. Turn on &quot;Background graphics&quot; in the print dialog.</p>
        <PrintButton label={en.printPoster} />
      </div>

      <article className="poster-sheet flex flex-col items-center bg-qr-bg text-qr-fg">
        <div className="h-[10mm] w-full bg-primary" aria-hidden />

        <div className="flex flex-1 flex-col items-center justify-between gap-[6mm] px-[16mm] py-[12mm] text-center">
          <header className="flex flex-col items-center gap-[3mm]">
            <SalonLogo salon={salon} size={96} />
            <p className="font-heading text-[22pt] font-bold">{salon.name}</p>
          </header>

          <div className="flex flex-col items-center gap-[2mm]">
            <h1 className="font-heading text-[44pt] font-extrabold leading-none text-primary">{en.posterHeadline}</h1>
            <p className="font-heading text-[22pt] font-bold">{en.posterSub}</p>
            <p lang="ur" dir="rtl" className="font-urdu text-[24pt] leading-[2.1]">
              {UR.headline} — {UR.sub}
            </p>
          </div>

          <div
            className="aspect-square w-[105mm] rounded-[4mm] border-[1.5mm] border-primary p-[3mm]"
            dangerouslySetInnerHTML={{ __html: qr }}
          />

          <p dir="ltr" className="text-[13pt] font-semibold">
            {joinUrl.replace(/^https?:\/\//, "")}
          </p>

          <div className="grid w-full grid-cols-3 gap-[4mm]">
            {steps.map((step, i) => (
              <div key={step} className="flex flex-col items-center gap-[1.5mm]">
                <span className="flex h-[10mm] w-[10mm] items-center justify-center rounded-full bg-primary font-heading text-[14pt] font-bold text-on-primary">
                  {i + 1}
                </span>
                <span className="text-[10.5pt] leading-snug font-semibold">{step}</span>
                <span lang="ur" dir="rtl" className="font-urdu text-[10.5pt] leading-[2]">
                  {UR.steps[i]}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="h-[6mm] w-full bg-primary" aria-hidden />
      </article>
    </main>
  );
}
