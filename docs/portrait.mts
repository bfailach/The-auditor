// Prints the web app's pixel portrait, at rest, as SVG markup, for readme_art.py:
//   npx tsx --tsconfig apps/web/tsconfig.json docs/portrait.mts A
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Portrait, type Mood } from "../apps/web/components/Portrait";

const mood = (process.argv[2] ?? "neutral") as Mood;
process.stdout.write(renderToStaticMarkup(createElement(Portrait, { mood, width: 32 })));
