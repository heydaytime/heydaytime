import opentype from "opentype.js";

export const mint = "#63efb0";

const load = (weight: string) => opentype.loadSync(new URL(`./fonts/SpaceMono-${weight}.ttf`, import.meta.url).pathname);
const fonts = { regular: load("Regular"), bold: load("Bold") };

export const advance = 0.612;

type Style = { size: number; weight?: keyof typeof fonts; tracking?: number };

/** GitHub blocks fonts inside SVG images, so every letter is drawn as a shape. */
export function text(words: string, x: number, y: number, { size, weight = "regular", tracking = 0 }: Style) {
  return [...words]
    .map((char, i) => (char === " " ? "" : fonts[weight].getPath(char, x + i * size * (advance + tracking), y, size).toPathData(2)))
    .join("");
}

export const textWidth = (words: string, { size, tracking = 0 }: Style) => words.length * size * (advance + tracking);

export function wrap(words: string, columns: number) {
  const lines = [""];
  for (const word of words.split(" ")) {
    const line = lines.at(-1)!;
    if (line && line.length + 1 + word.length > columns) lines.push(word);
    else lines[lines.length - 1] = line ? `${line} ${word}` : word;
  }
  return lines;
}

export const paragraph = (lines: string[], x: number, y: number, leading: number, style: Style) =>
  lines.map((line, i) => text(line, x, y + i * leading, style)).join("");

/** Zero-length strokes with round caps: the smallest way to write a field of dots. */
export function dots(points: [number, number][]) {
  let [px, py] = [0, 0];
  return [...points]
    .sort((a, b) => a[1] - b[1] || a[0] - b[0])
    .map(([x, y], i) => {
      const [dx, dy] = [Math.round(x) - px, Math.round(y) - py];
      [px, py] = [px + dx, py + dy];
      return `${i ? "m" : "M"}${dx}${dy < 0 ? "" : " "}${dy}h0`;
    })
    .join("");
}

export const round = (value: number, digits = 2) => String(Number(value.toFixed(digits)));

export function randomFrom(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
