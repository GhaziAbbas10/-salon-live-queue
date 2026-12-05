import { notFound } from "next/navigation";
import { I18nProvider } from "@/components/i18n";
import { ThemeScope } from "@/components/theme-scope";
import { getSalonBySlug } from "@/lib/data/public";

export default async function SalonLayout({ children, params }: LayoutProps<"/s/[slug]">) {
  const { slug } = await params;
  const salon = await getSalonBySlug(slug);
  if (!salon) notFound();

  return (
    <ThemeScope theme={salon.theme} slug={salon.slug} logoUrl={salon.logo_url} className="min-h-dvh">
      <I18nProvider lang={salon.default_language}>{children}</I18nProvider>
    </ThemeScope>
  );
}
