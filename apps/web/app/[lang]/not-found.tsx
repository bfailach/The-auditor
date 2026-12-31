"use client"; // not-found pages get no params, so the language comes from the address
import Link from "next/link";
import { usePathname } from "next/navigation";
import { dict, localPath, splitPath } from "@/lib/i18n";

export default function NotFound() {
  const { lang } = splitPath(usePathname());
  const t = dict(lang).notFound;
  return (
    <main id="main" className="page">
      <h1 className="page-title">{t.title}</h1>
      <p style={{ margin: 0, fontSize: 18 }}>{t.before}<Link href={localPath(lang, "/")}>{t.link}</Link>{t.after}</p>
    </main>
  );
}
