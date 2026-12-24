import { mkdirSync, rmSync, writeFileSync } from "node:fs";

import { camera } from "./camera.ts";
import { globe } from "./globe.ts";
import { heist } from "./heist.ts";
import { hole } from "./hole.ts";
import { mint, paragraph, randomFrom, round, text, textWidth, wrap } from "./svg.ts";

type Art = { css?: string; defs?: string; body: string };
type Corner = "top" | "left" | "right";
type Span = [from: number, to: number];
type Size = "large" | "small";

const out = new URL("../assets/", import.meta.url);
rmSync(out, { recursive: true, force: true });
mkdirSync(out);

/** The site's drifting stars. They only move up, so keeping them out of a column keeps
 * them off its words. On a phone the words fill the width, so the stars dim instead. */
function sky(width: number, height: number, seed: number, words?: Span) {
  const clear = (x: number) => !words || x < words[0] || x > words[1];
  const dim = words ? 1 : 0.5;
  const layer = (tile: number, seconds: number, opacity: number, name: string, seedling: number) => {
    const random = randomFrom(seedling);
    const count = Math.round((width * tile) / 11000);
    const widths = [1.2, 1.9, 2.7].map((size, i) => {
      const stars = Array.from({ length: Math.ceil(count / 2 ** i) }, () => [random() * width, random() * tile]).filter(([x]) => clear(x));
      const drawn = [];
      for (const [x, y] of stars) for (let at = y; at < height + tile; at += tile) drawn.push(`M${round(x, 0)} ${round(at, 0)}h0`);
      return `<path stroke-width="${size}" d="${drawn.join("")}"/>`;
    });
    return {
      css: `.${name}{animation:${name} ${seconds}s linear infinite}@keyframes ${name}{to{transform:translateY(-${tile}px)}}`,
      body: `<g class="${name}" opacity="${opacity}">${widths.join("")}</g>`,
    };
  };
  const [far, near] = [layer(530, 76, 0.3 * dim, "far", seed), layer(760, 48, 0.55 * dim, "near", seed + 1)];
  return { css: far.css + near.css, body: `<g stroke="#fff" stroke-linecap="round" fill="none">${far.body}${near.body}</g>` };
}

function save(name: string, title: string, width: number, height: number, words: Span | undefined, arts: Art[], corners: Corner[] = []) {
  const seed = [...name].reduce((sum, char) => sum * 31 + char.charCodeAt(0), 7) | 0;
  const all = [sky(width, height, seed, words), ...arts];
  const join = (part: "css" | "defs" | "body") => all.map((art: Art) => art[part] ?? "").join("");
  const r = 14;
  const [top, left, right] = (["top", "left", "right"] as const).map((corner) => (corners.includes(corner) ? r : 0));
  const edge = `M0 ${top}Q0 0 ${top} 0H${width - top}Q${width} 0 ${width} ${top}V${height - right}Q${width} ${height} ${width - right} ${height}H${left}Q0 ${height} 0 ${height - left}Z`;
  const [clip, attribute] = corners.length ? [`<clipPath id="edge"><path d="${edge}"/></clipPath>`, ' clip-path="url(#edge)"'] : ["", ""];
  const still = "@media(prefers-reduced-motion:reduce){*{animation:none!important}.still{opacity:1;visibility:visible}}";
  writeFileSync(
    new URL(`${name}.svg`, out),
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}"><title>${title}</title><style>${join("css")}${still}</style><defs>${clip}${join("defs")}</defs><g${attribute}><path d="M-9-9H${width + 9}V${height + 9}H-9z"/>${join("body")}</g></svg>\n`,
  );
}

const fill = (color: string, d: string, more = "") => `<path fill="${color}" d="${d}"${more}/>`;
const nudge = { css: ".go{animation:go 2.4s ease-in-out infinite}@keyframes go{0%,55%,to{transform:none}75%{transform:translateX(5px)}}" };

function hero(size: Size) {
  const large = size === "large";
  const [width, height] = large ? [846, 416] : [380, 630];
  const left = large ? 44 : 24;
  const name = { size: large ? 58 : 46, tracking: -0.025 };
  const baseline = large ? 132 : 104;
  const nameEnd = left + textWidth("mihir belose", name) + name.size * 0.025;
  const home = { x: nameEnd + name.size * 0.19, y: baseline - name.size * 0.075 };
  const center = large ? { x: 648, y: 236, r: 158 } : { x: 190, y: 510, r: 112 };
  const noteSize = large ? 12.5 : 11.5;
  const robbery = heist({
    width,
    home,
    dot: name.size * 0.075,
    note: { x: home.x - 27 * noteSize * 0.612 + 4, y: baseline - name.size * 1.12, size: noteSize },
    robot: large ? 1 : 0.86,
    orbit: { x: center.x, y: center.y, rx: center.r * (large ? 1.04 : 1.25), ry: center.r * (large ? 1.02 : 0.95) },
  });
  const lines = wrap("Most of my best projects started with “Why am I still doing this by hand?” The rest started because I was too curious to leave something alone.", large ? 40 : 35);
  const body = large ? { size: 16, leading: 26, y: 216 } : { size: 15, leading: 24.5, y: 180 };
  const pill = { x: left, y: body.y + (lines.length - 1) * body.leading + 28, width: large ? 192 : 184, height: 46 };
  const label = { size: 15.5, weight: "bold" as const };
  const words =
    fill("#fff", text("mihir belose", left, baseline, name)) +
    fill("#999", text("native apps & ai systems · uw–madison", left + 1, baseline + (large ? 34 : 30), { size: large ? 14 : 13, tracking: large ? 0 : -0.02 })) +
    fill("#cdcdcd", paragraph(lines, left + 1, body.y, body.leading, { size: body.size })) +
    `<rect x="${pill.x}" y="${pill.y}" width="${pill.width}" height="${pill.height}" rx="23" fill="${mint}"/>` +
    fill("#000", text("Ask Me Anything", pill.x + (pill.width - textWidth("Ask Me Anything", label)) / 2, pill.y + 28.5, label));
  save(`hero-${size}`, "Mihir Belose", width, height, large ? [left - 8, 452] : undefined, [hole(center.x, center.y, center.r * 0.93, large ? 2400 : 1800), { body: words }, robbery], ["top"]);
  return robbery.seconds;
}

function project(file: string, title: string, about: string, link: string, shape: typeof camera | typeof globe, side: "left" | "right", size: Size) {
  const large = size === "large";
  const [width, height] = large ? [846, 330] : [380, 480];
  const radius = shape === camera ? (large ? 126 : 96) : large ? 134 : 118;
  const drop = shape === camera ? radius * 0.08 : 0;
  const center = large ? { x: side === "left" ? 204 : 646, y: height / 2 } : { x: 190, y: shape === camera ? 142 : 150 };
  const left = large ? (side === "left" ? 412 : 44) : 24;
  const lines = wrap(about, large ? 39 : 35);
  const top = large ? height / 2 - (lines.length * 26 + 40) / 2 : 316;
  const style = { size: large ? 16 : 15 };
  const last = top + 42 + lines.length * 26 + 12;
  const words =
    fill("#fff", text(title, left, top, { size: large ? 36 : 32, tracking: -0.025 })) +
    fill("#cdcdcd", paragraph(lines, left + 1, top + 42, large ? 26 : 24.5, style)) +
    fill(mint, text(link, left + 1, last, style)) +
    fill(mint, text("→", left + 1 + textWidth(`${link} `, style), last, style), ' class="go"');
  save(`${file}-${size}`, title, width, height, large ? [left - 8, left + 390] : undefined, [shape(center.x, center.y + drop, radius), nudge, { body: words }]);
}

function video(size: Size) {
  const large = size === "large";
  const [width, left] = large ? [846, 44] : [380, 24];
  const title = large ? ["My AI deleted the one rule I gave it"] : ["My AI deleted the", "one rule I gave it"];
  const style = { size: large ? 26 : 23, tracking: -0.02 };
  const height = large ? 138 : 160;
  const last = 94 + (title.length - 1) * 32;
  const arrow = left + textWidth(`${title.at(-1)} `, style);
  save(`video-${size}`, "My AI deleted the one rule I gave it", width, height, large ? [left - 8, left + 640] : undefined, [nudge, {
    body:
      `<path d="M${left} .5H${width - left}" stroke="#fff" stroke-opacity=".2"/>` +
      fill(mint, text("WATCH THE VIDEO", left + 1, 52, { size: 13, tracking: 0.16 })) +
      fill("#fff", paragraph(title, left, last - (title.length - 1) * 32, 32, style)) +
      fill(mint, text("→", arrow, last, style), ' class="go"'),
  }]);
}

function social(name: string, size: Size, corners: Corner[]) {
  const [width, height, letters] = size === "large" ? [212, 74, 16] : [95, 60, 12];
  const [from, to] = [corners.includes("left") ? (size === "large" ? 44 : 24) : 0, corners.includes("right") ? width - (size === "large" ? 44 : 24) : width];
  save(`${name}-${size}`, name, width, height, [width * 0.15, width * 0.85], [{
    body: `<path d="M${from} .5H${to}" stroke="#fff" stroke-opacity=".2"/>` + fill("#cdcdcd", text(name, (width - textWidth(name, { size: letters })) / 2, height / 2 + 5, { size: letters })),
  }], corners);
}

for (const size of ["large", "small"] as const) {
  console.log(`${size} heist lasts ${round(hero(size))}s`);
  project("mirage-capture", "Mirage Capture", "Use an iPhone as a wireless camera, an iPad as a monitor and a Mac as your video studio.", "miragecapture.app", camera, "left", size);
  project("heyday-news", "HeyDay News", "An AI newsroom that turns sources into cited reports, narrated broadcasts and short videos.", "heyday.news", globe, "right", size);
  video(size);
  social("youtube", size, ["left"]);
  social("x", size, []);
  social("linkedin", size, []);
  social("instagram", size, ["right"]);
}
