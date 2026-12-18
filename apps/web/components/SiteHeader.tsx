import Link from "next/link";

export function SiteHeader() {
  return (
    <header className="site-header">
      <Link href="/" className="brand">
        THE_AUDITOR<span className="blink" aria-hidden="true">█</span>
      </Link>
      <nav aria-label="Main" className="site-nav">
        <ul>
          <li><Link href="/">NEW AUDIT</Link></li>
          <li><Link href="/how">HOW IT SCORES</Link></li>
        </ul>
      </nav>
    </header>
  );
}
