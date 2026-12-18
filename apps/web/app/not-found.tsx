import Link from "next/link";

export default function NotFound() {
  return (
    <main id="main" className="page">
      <h1 className="page-title">Report not found</h1>
      <p style={{ margin: 0, fontSize: 18 }}>Check the link, or <Link href="/">audit a site</Link>.</p>
    </main>
  );
}
