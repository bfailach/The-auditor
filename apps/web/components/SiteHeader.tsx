"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { dict, localPath, splitPath } from "@/lib/i18n";

export function SiteHeader() {
  const { lang, path } = splitPath(usePathname());
  const t = dict(lang).nav;
  const other = lang === "en" ? "es" : "en";
  return (
    <header className="site-header">
      <Link href={localPath(lang, "/")} className="brand">
        THE_AUDITOR<span className="blink" aria-hidden="true">█</span>
      </Link>
      <nav aria-label={t.main} className="site-nav">
        <ul>
          <li><Link href={localPath(lang, "/")}>{t.newAudit}</Link></li>
          <li><Link href={localPath(lang, "/how")}>{t.how}</Link></li>
          <li>
            {/* The same page in the other language. A plain link, so the whole document is loaded again in it. */}
            <a href={localPath(other, path)} hrefLang={other} lang={other} title={t.otherLong}>
              {t.otherShort}<span className="sr-only"> ({t.otherLong})</span>
            </a>
          </li>
        </ul>
      </nav>
    </header>
  );
}
