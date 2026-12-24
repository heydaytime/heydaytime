import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";

import { hole } from "./hole.ts";
import { mint, paragraph, randomFrom, round, text, textWidth, wrap } from "./svg.ts";

type Link = { name: string; href: string };
type Site = {
  name: string;
  tagline: string;
  motivation: string;
  projects: (Link & { description: string })[];
  pinned: { label: string; title: string; href: string };
  socials: Link[];
};
type Art = { css?: string; defs?: string; body: string };
type Corner = "top" | "left" | "right";
type Span = [from: number, to: number];
type Size = "large" | "small";

const escape = (words: string) => words.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll('"', "&quot;");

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
  const still = "@media(prefers-reduced-motion:reduce){*{animation:none!important}}";
  writeFileSync(
    new URL(`${name}.svg`, out),
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}"><title>${escape(title)}</title><style>${join("css")}${still}</style><defs>${clip}${join("defs")}</defs><g${attribute}><path d="M-9-9H${width + 9}V${height + 9}H-9z"/>${join("body")}</g></svg>\n`,
  );
}

const fill = (color: string, d: string, more = "") => `<path fill="${color}" d="${d}"${more}/>`;
const nudge = { css: ".go{animation:go 2.4s ease-in-out infinite}@keyframes go{0%,55%,to{transform:none}75%{transform:translateX(5px)}}" };

function hero({ name: fullName, tagline, motivation }: Site, size: Size) {
  const large = size === "large";
  const [width, height] = large ? [846, 296] : [380, 512];
  const left = large ? 44 : 24;
  const baseline = large ? 112 : 82;
  const center = large ? { x: 648, y: 196, r: 158 } : { x: 190, y: 404, r: 112 };
  const lines = wrap(motivation, large ? 40 : 35);
  const words =
    fill("#fff", text(fullName.toLowerCase(), left, baseline, { size: large ? 58 : 46, tracking: -0.025 })) +
    fill("#999", text(tagline, left + 1, baseline + (large ? 34 : 30), { size: large ? 14 : 13, tracking: large ? 0 : -0.02 })) +
    fill("#cdcdcd", large ? paragraph(lines, left + 1, 196, 26, { size: 16 }) : paragraph(lines, left + 1, 158, 24.5, { size: 15 }));
  save(`hero-${size}`, fullName, width, height, large ? [left - 8, 452] : undefined, [hole(center.x, center.y, center.r * 0.93, large ? 2400 : 1800), { body: words }], ["top"]);
}

function ask(size: Size) {
  const large = size === "large";
  const [width, height] = large ? [846, 96] : [380, 88];
  const pill = { x: large ? 44 : 24, y: 6, width: large ? 192 : 184, height: 46 };
  const label = { size: 15.5, weight: "bold" as const };
  save(`ask-${size}`, "Ask Me Anything", width, height, large ? [pill.x, pill.x + pill.width] : undefined, [{
    body:
      `<rect x="${pill.x}" y="${pill.y}" width="${pill.width}" height="${pill.height}" rx="23" fill="${mint}"/>` +
      fill("#000", text("Ask Me Anything", pill.x + (pill.width - textWidth("Ask Me Anything", label)) / 2, pill.y + 28.5, label)),
  }]);
}

function logo(file: string, x: number, y: number, size: number): Art {
  const image = readFileSync(new URL(`./logos/${file}.webp`, import.meta.url)).toString("base64");
  const square = `x="${x}" y="${y}" width="${size}" height="${size}"`;
  const rx = round(size * 0.22);
  return {
    defs: `<clipPath id="tile"><rect ${square} rx="${rx}"/></clipPath>`,
    body: `<image ${square} clip-path="url(#tile)" href="data:image/webp;base64,${image}"/><rect ${square} rx="${rx}" fill="none" stroke="#fff" stroke-opacity=".16"/>`,
  };
}

function project(file: string, title: string, about: string, link: string, side: "left" | "right", size: Size) {
  const large = size === "large";
  const [width, height] = large ? [846, 290] : [380, 374];
  const left = large ? (side === "left" ? 306 : 44) : 24;
  const style = { size: large ? 16 : 15 };
  const leading = large ? 26 : 24.5;
  const lines = wrap(about, large ? 39 : 35);
  const top = large ? 92 : 196;
  const last = top + 42 + lines.length * leading + 12;
  const words =
    fill("#fff", text(title, left, top, { size: large ? 36 : 32, tracking: -0.025 })) +
    fill("#cdcdcd", paragraph(lines, left + 1, top + 42, leading, style)) +
    fill(mint, text(link, left + 1, last, style)) +
    fill(mint, text("→", left + 1 + textWidth(`${link} `, style), last, style), ' class="go"');
  const tile = large ? logo(file, side === "left" ? 44 : 592, 40, 210) : logo(file, 24, 28, 112);
  save(`${file}-${size}`, title, width, height, large ? [left - 8, left + 450] : undefined, [tile, nudge, { body: words }]);
}

function pinned({ label, title }: Site["pinned"], size: Size) {
  const large = size === "large";
  const [width, left] = large ? [846, 44] : [380, 24];
  const style = { size: large ? 26 : 23, tracking: -0.02 };
  const lines = wrap(title, large ? 45 : 22);
  const last = 94 + (lines.length - 1) * 32;
  save(`pinned-${size}`, title, width, last + (large ? 44 : 34), large ? [left - 8, left + 720] : undefined, [nudge, {
    body:
      `<path d="M${left} .5H${width - left}" stroke="#fff" stroke-opacity=".2"/>` +
      fill(mint, text(label.toUpperCase(), left + 1, 52, { size: 13, tracking: 0.16 })) +
      fill("#fff", paragraph(lines, left, 94, 32, style)) +
      fill(mint, text("→", left + textWidth(`${lines.at(-1)} `, style), last, style), ' class="go"'),
  }]);
}

function social(name: string, count: number, corners: Corner[], size: Size) {
  const [page, height, letters, margin] = size === "large" ? [846, 74, 16, 44] : [380, 60, 12, 24];
  const width = page / count;
  const [from, to] = [corners.includes("left") ? margin : 0, corners.includes("right") ? width - margin : width];
  save(`${name}-${size}`, name, width, height, [width * 0.15, width * 0.85], [{
    body: `<path d="M${from} .5H${to}" stroke="#fff" stroke-opacity=".2"/>` + fill("#cdcdcd", text(name, (width - textWidth(name, { size: letters })) / 2, height / 2 + 5, { size: letters })),
  }], corners);
}

const response = await fetch("https://mihirbelose.com/profile.json");
if (!response.ok) throw new Error(`${response.url} answered ${response.status}`);
const site = (await response.json()) as Site;
const socials = site.socials.filter(({ name }) => name !== "github");
const fileOf = (name: string) => name.toLowerCase().replaceAll(" ", "-");

for (const size of ["large", "small"] as const) {
  hero(site, size);
  ask(size);
  site.projects.forEach(({ name, description, href }, i) => project(fileOf(name), name, description, new URL(href).host, i % 2 ? "right" : "left", size));
  pinned(site.pinned, size);
  socials.forEach(({ name }, i) => {
    const corners: Corner[] = [...(i === 0 ? ["left" as const] : []), ...(i === socials.length - 1 ? ["right" as const] : [])];
    social(name, socials.length, corners, size);
  });
}

/** The slices touch only when nothing separates their tags, so the README is one line. */
const slice = (href: string, file: string, alt: string, width = 100) =>
  `<a href="${escape(href)}"><picture><source media="(max-width: 900px)" srcset="assets/${file}-small.svg"><img src="assets/${file}-large.svg" width="${width}%" align="top" alt="${escape(alt)}"></picture></a>`;
const slices = [
  slice("https://mihirbelose.com", "hero", `${site.name}. ${site.tagline}. ${site.motivation}`),
  slice("https://mihirbelose.com/#ask", "ask", "Ask Me Anything"),
  ...site.projects.map(({ name, description, href }) => slice(href, fileOf(name), `${name}: ${description}`)),
  slice(site.pinned.href, "pinned", `${site.pinned.label}: ${site.pinned.title}`),
  ...socials.map(({ name, href }) => slice(href, name, name, 100 / socials.length)),
];
writeFileSync(new URL("../README.md", import.meta.url), `<p>${slices.join("")}</p>\n`);
