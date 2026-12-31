import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLang, LANGS, toLang } from "@auditor/core";
import "@fontsource/space-grotesk/400.css";
import "@fontsource/space-grotesk/500.css";
import "@fontsource/space-grotesk/700.css";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";
import "@fontsource/ibm-plex-mono/600.css";
import "../globals.css";
import { SiteHeader } from "@/components/SiteHeader";
import { dict } from "@/lib/i18n";

type Params = Promise<{ lang: string }>;

export const generateStaticParams = () => LANGS.map((lang) => ({ lang }));

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const t = dict(toLang((await params).lang)).meta;
  return {
    // The language links in <head> must be full addresses.
    metadataBase: new URL(process.env.SITE_URL ?? "https://auditor-web-520930338841.us-central1.run.app"),
    title: { default: t.title, template: `%s | ${t.title}` },
    description: t.description,
  };
}

export default async function RootLayout({ children, params }: { children: React.ReactNode; params: Params }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  return (
    <html lang={lang}>
      <body>
        <a href="#main" className="skip-link">
          {dict(lang).nav.skip}
        </a>
        <SiteHeader />
        {children}
      </body>
    </html>
  );
}
