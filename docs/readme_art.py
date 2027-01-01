"""Draws the README images in docs/images/ in the auditor's "terminal windows" style.

Text is turned into outlines, because GitHub shows README SVGs as images and an image
can't load web fonts. The fonts come from the web app's own packages, so run
`npm install` first, then:

    pip install fonttools brotli
    python docs/readme_art.py

The banner's pixel portrait is the web app's own (apps/web/components/Portrait.tsx),
printed by docs/portrait.mts. auditor-demo.gif and screens.png are screenshots of the
app, not drawn here.
"""

from __future__ import annotations

import re
import subprocess
from pathlib import Path

from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "docs" / "images"
FONTS = ROOT / "node_modules" / "@fontsource"

# Colours from apps/web/app/globals.css
DESK = "#0b0b0d"
INK = "#ededed"
INK2 = "#c9c9cf"
MUTED = "#9a9aa2"
LINE = "#3a3a42"
BLUE = "#1f25c9"
BLUE_LINE = "#b9bcff"
VIOLET = "#45198a"
VIOLET_LINE = "#d9d0f2"
RED = "#c2122e"
YELLOW = "#ffe14d"
CYAN = "#6ff0f0"
GREEN = "#5be38a"
CORAL = "#ff9c9c"
PURPLE = "#b48cff"
LAVENDER = "#8e92e6"
PAPER = "#bdbdb4"
NAVY = "#14145a"

_fonts: dict[str, TTFont] = {}


def font(name: str) -> TTFont:
    if name not in _fonts:
        family, weight = name.rsplit("-", 1)
        path = FONTS / family / "files" / f"{family}-latin-{weight}-normal.woff2"
        _fonts[name] = TTFont(str(path))
    return _fonts[name]


SANS = "space-grotesk-700"
SANS_MED = "space-grotesk-500"
SANS_REG = "space-grotesk-400"
MONO = "ibm-plex-mono-400"
MONO_MED = "ibm-plex-mono-500"
MONO_BOLD = "ibm-plex-mono-600"


def _rect(x: float, y: float, w: float, h: float) -> str:
    return f"M{x:.2f} {y:.2f}h{w:.2f}v{h:.2f}h{-w:.2f}Z"


# Symbols the web fonts don't have (the page falls back to a system font for them),
# drawn as shapes one character cell wide. Each takes (x, baseline, size, cell width).
SHAPES = {
    "■": lambda x, y, s, a: _rect(x + (a - .56 * s) / 2, y - .64 * s, .56 * s, .56 * s),
    "▪": lambda x, y, s, a: _rect(x + (a - .34 * s) / 2, y - .5 * s, .34 * s, .34 * s),
    "▸": lambda x, y, s, a: f"M{x + .14 * a:.2f} {y - .62 * s:.2f}L{x + .86 * a:.2f} {y - .35 * s:.2f}L{x + .14 * a:.2f} {y - .08 * s:.2f}Z",
    "┌": lambda x, y, s, a: _rect(x + a / 2 - .04 * s, y - .38 * s, a / 2 + .04 * s, .08 * s) + _rect(x + a / 2 - .04 * s, y - .38 * s, .08 * s, .62 * s),
}


def _advance(f: TTFont, ch: str, k: float) -> float:
    cmap = f.getBestCmap()
    g = cmap.get(ord(ch)) or cmap.get(ord("0"))
    return f["hmtx"][g][0] * k


def measure(s: str, size: float, face: str, spacing: float = 0) -> float:
    f = font(face)
    k = size / f["head"].unitsPerEm
    w = sum(_advance(f, ch, k) + spacing for ch in s)
    return w - (spacing if s else 0)


def text(s: str, x: float, y: float, size: float, face: str = MONO, fill: str = INK,
         spacing: float = 0, anchor: str = "start", upper: bool = False) -> str:
    """One line of text as a single <path>. y is the baseline."""
    if upper:
        s = s.upper()
    f = font(face)
    cmap = f.getBestCmap()
    gs = f.getGlyphSet()
    upm = f["head"].unitsPerEm
    k = size / upm
    width = measure(s, size, face, spacing)
    if anchor == "middle":
        x -= width / 2
    elif anchor == "end":
        x -= width
    pen = SVGPathPen(gs)
    cx = x
    extra = []
    for ch in s:
        adv = _advance(f, ch, k)
        if ch in SHAPES and ord(ch) not in cmap:
            extra.append(SHAPES[ch](cx, y, size, adv))
        elif ch != " ":
            gs[cmap.get(ord(ch)) or cmap[ord("?")]].draw(TransformPen(pen, (k, 0, 0, -k, cx, y)))
        cx += adv + spacing
    d = pen.getCommands() + "".join(extra)
    return f'<path d="{d}" fill="{fill}"/>' if d else ""


def esc(s: str) -> str:
    return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace('"', "&quot;")


DOTS = (
    '<pattern id="dots" width="3" height="3" patternUnits="userSpaceOnUse">'
    '<circle cx="1" cy="1" r="0.75" fill="#7a7a84"/></pattern>'
)

TONES = {
    "desk": (DESK, MUTED, INK),
    "blue": (BLUE, BLUE_LINE, "#ffffff"),
    "violet": (VIOLET, VIOLET_LINE, "#ffffff"),
    "paper": (PAPER, INK, NAVY),
    "lavender": (LAVENDER, INK, NAVY),
    "yellow": (YELLOW, YELLOW, DESK),
}


def win(x: float, y: float, w: float, h: float, title: str, tone: str = "desk",
        aside: str | None = None, shadow: bool = True) -> str:
    """A bordered window with a dotted drop shadow and a double-rule title bar."""
    bg, border, fg = TONES[tone]
    out = []
    if shadow:
        out.append(f'<rect x="{x + 12}" y="{y + 12}" width="{w}" height="{h}" fill="url(#dots)"/>')
    out.append(f'<rect x="{x + .5}" y="{y + .5}" width="{w - 1}" height="{h - 1}" fill="{bg}" stroke="{border}"/>')
    by = y + 26
    out.append(text("[■]", x + 18, by, 13, MONO_MED, fg))
    left = x + 18 + measure("[■]", 13, MONO_MED) + 10
    right = x + w - 18
    if aside:
        aw = measure(aside, 13, MONO_MED)
        out.append(text(aside, right, by, 13, MONO_MED, fg, anchor="end"))
        right -= aw + 10
    tw = measure(title, 13, MONO_MED, 0.4)
    mid = (left + right) / 2
    out.append(text(title, mid, by, 13, MONO_MED, fg, 0.4, anchor="middle"))
    for a, b in ((left, mid - tw / 2 - 10), (mid + tw / 2 + 10, right)):
        if b > a:
            for dy in (-6.5, -2.5):
                out.append(f'<line x1="{a}" y1="{by + dy}" x2="{b}" y2="{by + dy}" stroke="{fg}" stroke-opacity=".8"/>')
    return "\n".join(out)


def chip(x: float, y: float, label: str, bg: str, fg: str = DESK, size: float = 13) -> tuple[str, float]:
    w = measure(label, size, MONO_BOLD, 0.65) + 20
    h = size + 17
    return (
        f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{bg}"/>'
        + text(label, x + 10, y + h / 2 + size * 0.36, size, MONO_BOLD, fg, 0.65),
        w,
    )


def meter(x: float, y: float, w: float, frac: float, color: str, h: float = 14) -> str:
    out = [f'<rect x="{x + .5}" y="{y + .5}" width="{w + 3}" height="{h + 3}" fill="none" stroke="{MUTED}"/>']
    inner = w - 2
    n = int(inner * frac / 8)
    for i in range(n):
        out.append(f'<rect x="{x + 2 + i * 8}" y="{y + 2}" width="6" height="{h}" fill="{color}"/>')
    return "".join(out)


def svg(w: int, h: int, title: str, body: str, desc: str = "") -> str:
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}" '
        f'role="img" aria-label="{esc(title)}"><title>{esc(title)}</title>'
        + (f"<desc>{esc(desc)}</desc>" if desc else "")
        + f"<defs>{DOTS}</defs>"
        f'<rect width="{w}" height="{h}" rx="20" fill="{DESK}"/>'
        f"{body}</svg>\n"
    )


def blink_cursor(x: float, y: float, w: float, h: float) -> str:
    return (
        f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{YELLOW}">'
        '<animate attributeName="opacity" values="1;1;0;0" keyTimes="0;0.5;0.5;1" dur="1s" repeatCount="indefinite"/>'
        "</rect>"
    )


def portrait(mood: str, x: float, y: float, width: float) -> str:
    """The web app's pixel portrait (apps/web/components/Portrait.tsx) with the grade's face,
    blinking like it does on the site."""
    markup = subprocess.run(
        ["npx", "tsx", "--tsconfig", "apps/web/tsconfig.json", "docs/portrait.mts", mood],
        cwd=ROOT, check=True, capture_output=True, text=True,
    ).stdout
    # Keep only the final expression, and draw the blink with SMIL instead of CSS
    markup = re.sub(r'<g class="portrait-before"[^>]*>.*?</g>', "", markup, flags=re.S)
    times = 'keyTimes="0;0.57;0.6;0.63;0.66;1" dur="5s" calcMode="discrete" repeatCount="indefinite"'
    markup = re.sub(r'<path class="portrait-open" ([^>]*)></path>',
                    rf'<path \1><animate attributeName="opacity" values="1;0;1;0;1;1" {times}/></path>', markup)
    markup = re.sub(r'<path class="portrait-shut" ([^>]*)></path>',
                    rf'<path opacity="0" \1><animate attributeName="opacity" values="0;1;0;1;0;0" {times}/></path>', markup)
    markup = re.sub(r'\s(class|aria-hidden)="[^"]*"', "", markup)
    h = width / 32 * 29
    return markup.replace('width="32" height="29"', f'x="{x}" y="{y}" width="{width}" height="{h}"', 1)


# ---------------------------------------------------------------- banner

def banner() -> str:
    W, H = 1500, 520
    b = []
    # wordmark
    b.append(text("THE_AUDITOR", 72, 112, 64, MONO_BOLD, INK, 4))
    cw = measure("THE_AUDITOR", 64, MONO_BOLD, 4)
    b.append(blink_cursor(72 + cw + 10, 62, 34, 58))
    b.append(text("Accessibility · performance · security · SEO", 74, 156, 20, MONO, MUTED, 0.6))

    # the blue "audit a site" window
    x, y, w, h = 72, 200, 700, 260
    b.append(win(x, y, w, h, "Audit a site", "blue", "1"))
    b.append(text("PASTE A URL.", x + 28, y + 96, 50, SANS, "#ffffff"))
    b.append(text("GET ONE SCORED REPORT.", x + 28, y + 150, 50, SANS, "#ffffff"))
    cx = x + 28
    for label, col in (("ACCESSIBILITY", CYAN), ("PERFORMANCE", YELLOW), ("SECURITY", CORAL), ("SEO", PURPLE)):
        c, cw2 = chip(cx, y + 190, label, col)
        b.append(c)
        cx += cw2 + 8

    # the audit log window
    x2, y2, w2, h2 = 840, 60, 588, 260
    b.append(win(x2, y2, w2, h2, "Audit log", "desk", "LIVE"))
    lines = [
        ("[ OK ]", GREEN, "Address resolves to a public server"),
        ("[ OK ]", GREEN, "Opened the home page in Chromium"),
        ("[ OK ]", GREEN, "Found 3 linked pages to check"),
        ("[ OK ]", GREEN, "Security: headers, cookies, files"),
        ("[ OK ]", GREEN, "Accessibility and SEO on 4 pages"),
    ]
    ly = y2 + 66
    for tag, col, msg in lines:
        b.append(text(tag, x2 + 24, ly, 15, MONO, col))
        b.append(text(msg, x2 + 104, ly, 15, MONO, INK))
        ly += 30
    b.append(f'<rect x="{x2 + 14}" y="{ly - 21}" width="{w2 - 28}" height="30" fill="{BLUE}"/>')
    b.append(text("[ ▸▸ ]", x2 + 24, ly, 15, MONO, "#ffffff"))
    b.append(text("Performance: Lighthouse", x2 + 104, ly, 15, MONO, "#ffffff"))

    # the grade window, with the portrait reacting to an A
    x3, y3, w3, h3 = 990, 356, 360, 124
    b.append(win(x3, y3, w3, h3, "Overall", "yellow"))
    b.append(text("A", x3 + 22, y3 + 104, 72, SANS, DESK))
    b.append(text("94 / 100", x3 + 84, y3 + 80, 24, MONO_MED, DESK))
    b.append(text("3 minor problems", x3 + 84, y3 + 102, 13, MONO, DESK))
    b.append(f'<rect x="{x3 + w3 - 110}" y="{y3 + 38}" width="92" height="76" fill="{DESK}"/>')
    b.append(portrait("A", x3 + w3 - 100, y3 + 44, 72))
    return svg(W, H, "The auditor: paste a URL, get one scored report on accessibility, performance, security and SEO", "\n".join(b))


# ---------------------------------------------------------------- what it checks

def checks() -> str:
    W, H = 1500, 400
    cols = [
        ("ACCESSIBILITY", CYAN, "axe-core 4.14", ["WCAG 2.2 AA on every page", "contrast, labels, alt text", "headings, landmarks, ARIA", "keyboard focus"]),
        ("PERFORMANCE", YELLOW, "Lighthouse 13", ["LCP, CLS, blocking time", "render-blocking files", "heavy images, unused code", "caching, compression"]),
        ("SECURITY", CORAL, "passive only", ["HTTPS, HSTS, CSP, framing", "cookie flags, mixed content", "exposed /.git and /.env", "libraries with known CVEs"]),
        ("SEO", PURPLE, "+ best practice", ["titles, descriptions", "canonical, viewport, noindex", "robots.txt and sitemap", "broken links, console errors"]),
    ]
    b = [win(40, 40, W - 92, H - 92, "What it checks", "desk", "4 modules")]
    cw = (W - 92 - 48 - 3 * 32) / 4
    for i, (name, col, sub, items) in enumerate(cols):
        x = 64 + i * (cw + 32)
        y = 120
        b.append(text("┌ " + name, x, y, 18, MONO_BOLD, col, 0.6))
        b.append(text(sub, x, y + 30, 15, MONO, MUTED))
        yy = y + 80
        for it in items:
            b.append(text("▪", x, yy, 15, MONO, col))
            b.append(text(it, x + 20, yy, 17, SANS_REG, INK2))
            yy += 40
    return svg(W, H, "What it checks: accessibility with axe-core, performance with Lighthouse, passive security checks, and SEO", "\n".join(b))


# ---------------------------------------------------------------- how it runs

def arrow(x1: float, y1: float, x2: float, y2: float, color: str = INK, label: str = "", lx: float = 0, ly: float = 0,
          anchor: str = "middle") -> str:
    out = [f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" stroke="{color}" stroke-width="2" stroke-dasharray="6 4"/>']
    import math
    a = math.atan2(y2 - y1, x2 - x1)
    s = 10
    p1 = (x2 - s * math.cos(a - 0.45), y2 - s * math.sin(a - 0.45))
    p2 = (x2 - s * math.cos(a + 0.45), y2 - s * math.sin(a + 0.45))
    out.append(f'<path d="M{x2} {y2}L{p1[0]:.1f} {p1[1]:.1f}L{p2[0]:.1f} {p2[1]:.1f}Z" fill="{color}"/>')
    if label:
        out.append(text(label, lx, ly, 13, MONO, MUTED, anchor=anchor))
    return "".join(out)


def pipeline() -> str:
    W, H = 1500, 640
    b = []

    def box(x, y, w, h, title, tone, aside, head, lines, head_col=None):
        bg, border, fg = TONES[tone]
        out = [win(x, y, w, h, title, tone, aside)]
        out.append(text(head, x + 22, y + 74, 24, SANS, head_col or fg))
        yy = y + 106
        for ln in lines:
            out.append(text(ln, x + 22, yy, 14, MONO, fg if tone != "desk" else INK2))
            yy += 24
        return "\n".join(out)

    # visitor
    b.append(box(40, 60, 250, 190, "Visitor", "desk", None, "Browser", ["pastes a URL", "watches the live log", "gets a share link"]))
    # web service
    b.append(box(460, 60, 340, 190, "Cloud Run service", "blue", "web", "Next.js app", ["form, progress, report", "rate limits, 3 per hour", "starts one job per audit"]))
    # db
    b.append(box(910, 60, 310, 190, "Neon", "paper", None, "Postgres", ["audits (the queue)", "pages, scores, findings", "history for re-audits"]))
    # worker
    b.append(box(460, 360, 760, 230, "Cloud Run job", "violet", "1 per audit", "Audit worker", [
        "Playwright + headless Chromium, 2 vCPU, 2 GiB",
        "axe-core · Lighthouse · passive security · SEO",
        "home page + up to 10 linked pages, ~1 GB peak",
    ]))
    # guard proxy inside worker
    gx, gy, gw, gh = 900, 420, 290, 140
    b.append(f'<rect x="{gx}" y="{gy}" width="{gw}" height="{gh}" fill="{DESK}" stroke="{YELLOW}" stroke-width="2"/>')
    b.append(text("GUARD PROXY", gx + 18, gy + 34, 15, MONO_BOLD, YELLOW, 0.8))
    for i, ln in enumerate(["every connection, checked", "private IPs refused", "metadata server refused", "ports 80 and 443 only"]):
        b.append(text("▪ " + ln, gx + 18, gy + 62 + i * 21, 13, MONO, INK))
    # internet
    b.append(box(1290, 360, 170, 230, "Web", "desk", None, "The site", ["public", "addresses", "only"]))

    # arrows
    b.append(arrow(290, 140, 456, 140, INK, "POST /api/audits", 375, 126))
    b.append(arrow(456, 190, 294, 190, INK, "poll every 2 s", 375, 214))
    b.append(arrow(800, 155, 906, 155, INK, "queue", 853, 141))
    b.append(arrow(630, 250, 630, 356, INK, "start execution", 642, 308, "start"))
    b.append(arrow(1050, 356, 1050, 254, INK, "progress, results", 1062, 308, "start"))
    b.append(arrow(1190, 490, 1286, 490, YELLOW))

    return svg(W, H, "How it runs: a Next.js app on Cloud Run starts one Cloud Run job per audit; the worker writes to Neon Postgres and reaches the web only through a guard proxy", "\n".join(b))


# ---------------------------------------------------------------- results

def results() -> str:
    W, H = 1500, 520
    b = []
    # benchmark
    x, y, w, h = 40, 40, 680, 428
    b.append(win(x, y, w, h, "Benchmark", "yellow", "npm run bench"))
    b.append(text("30/30", x + 26, y + 136, 96, SANS, DESK))
    b.append(text("planted problems caught", x + 30, y + 196, 18, MONO_MED, DESK))
    rows = [("2/2", "internal requests blocked mid-audit"), ("6/6", "internal URLs refused up front")]
    yy = y + 270
    for big, lab in rows:
        b.append(text(big, x + 26, yy, 44, SANS, DESK))
        b.append(text(lab, x + 150, yy - 12, 16, MONO, DESK))
        yy += 72
    b.append(text("Fixture site with planted problems: bench/site", x + 28, y + h - 28, 13, MONO, DESK))

    # memory
    x, y, w, h = 790, 40, 666, 428
    b.append(win(x, y, w, h, "Peak memory per audit", "desk", "2 GiB job"))
    sites = [("nodejs.org", 10, 1.4), ("pub.dev", 11, 1.34), ("rubygems.org", 11, 0.87), ("bench fixture", 4, 0.78)]
    yy = y + 84
    bw = w - 48
    for name, pages, gb in sites:
        b.append(text(name, x + 24, yy, 17, SANS_MED, INK))
        b.append(text(f"{pages} pages · {gb:.2f} GB", x + w - 24, yy, 14, MONO, INK2, anchor="end"))
        b.append(meter(x + 24, yy + 12, bw - 3, gb / 2.0, CYAN if gb < 1 else YELLOW))
        yy += 74
    b.append(text("Bars show the share of the 2 GiB Cloud Run job.", x + 24, y + h - 28, 13, MONO, MUTED))
    return svg(W, H, "Results: the benchmark caught 30 of 30 planted problems and blocked every internal address; audits peak at 0.8 to 1.4 GB of the 2 GiB job", "\n".join(b))


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    for name, fn in (("banner", banner), ("checks", checks), ("pipeline", pipeline), ("results", results)):
        (OUT / f"{name}.svg").write_text(fn(), encoding="utf-8")
        print("wrote", OUT / f"{name}.svg")


if __name__ == "__main__":
    main()
