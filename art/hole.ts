import { mint, randomFrom, round } from "./svg.ts";

const { cos, hypot, max, min, PI, sin, sqrt } = Math;
const shadow = 0.34;
const pitch = 0.24;
const roll = -0.28;
/** The disc repeats four times around, so a quarter turn already loops. */
const sectors = 4;
const steps = 16;
const seconds = 2.6;

type Speck = { radius: number; angle: number; height: number; laps: number };

function place({ radius, angle, height, laps }: Speck, progress: number): [number, number] {
  const a = angle + (progress * laps * 2 * PI) / sectors;
  const [x, y, z] = [cos(a) * radius * shadow, height * shadow, sin(a) * radius * shadow];
  const [cp, sp, cr, sr] = [cos(pitch), sin(pitch), cos(roll), sin(roll)];
  const turned = [cr * x - sr * cp * y + sr * sp * z, sr * x + cr * cp * y - cr * sp * z, sp * y + cp * z];
  const near = 5 / (5 - turned[2]);
  const seen = [turned[0] * near, turned[1] * near];
  if (turned[2] < 0) {
    const bend = shadow * min(-turned[2], shadow * 3.2) * 0.5;
    const b = hypot(seen[0], seen[1]);
    const across = (b + sqrt(b * b + 4 * bend)) / 2 / max(b, 0.0001);
    return [seen[0] * across, -seen[1] * across];
  }
  return [seen[0], -seen[1]];
}

export function hole(cx: number, cy: number, radius: number, count: number) {
  const random = randomFrom(11);
  const bands: Speck[][] = [[], [], [], []];
  for (let i = 0; i < count / sectors; i++) {
    let r = 1;
    do r = 1.5 + 2 * random() ** 1.4;
    while (random() > 0.55 + 0.45 * sin(r * 11) * sin(r * 23 + 1));
    const angle = random() * PI * 2;
    const height = (random() + random() - 1) * 0.05 * r;
    const band = min(3, Math.floor(((r - 1.5) / 2) * 4.4));
    for (let k = 0; k < sectors; k++) bands[band].push({ radius: r, angle: angle + (k * 2 * PI) / sectors, height, laps: r < 2 ? 2 : 1 });
  }

  const draw = (specks: Speck[], progress: number) =>
    specks.map((speck) => { const [x, y] = place(speck, progress); return `M${round(x * radius * 2, 0)} ${round(y * radius * 2, 0)}h0`; }).join("");
  const looks = [["#e9fff5", 1], ["#b9f8da", 0.9], [mint, 0.72], [mint, 0.45]] as const;
  const gradients = looks.map(([color, opacity], i) =>
    `<linearGradient id="h${i}" gradientUnits="userSpaceOnUse" x1="${-radius * 2.4}" x2="${radius * 2.4}" y1="0" y2="0"><stop stop-color="${color}" stop-opacity="${opacity}"/><stop offset=".5" stop-color="${color}" stop-opacity="${opacity * 0.8}"/><stop offset="1" stop-color="${color}" stop-opacity="${opacity * 0.3}"/></linearGradient>`).join("");
  const moving = bands.map((specks, i) =>
    `<path stroke="url(#h${i})" d="${draw(specks, 0)}"><animate attributeName="d" dur="${seconds}s" repeatCount="indefinite" values="${Array.from({ length: steps + 1 }, (_, k) => draw(specks, k / steps)).join(";")}"/></path>`).join("");
  const still = bands.map((specks, i) => `<path stroke="url(#h${i})" d="${draw(specks, 0)}"/>`).join("");

  const ring = radius * shadow * 1.03;
  const glow = Array.from({ length: 260 }, () => {
    const [angle, out] = [random() * PI * 2, ring * (1.03 + 0.24 * random() ** 1.8)];
    return `M${round(cos(angle) * out, 1)} ${round(sin(angle) * out, 1)}h0`;
  }).join("");
  return {
    defs: `${gradients}<linearGradient id="ring"><stop stop-color="#e9fff5"/><stop offset="1" stop-color="${mint}" stop-opacity=".3"/></linearGradient><clipPath id="under"><path d="M${round(-radius)} 0H${round(radius)}V${round(radius)}H${round(-radius)}z"/></clipPath><radialGradient id="dark"><stop offset=".45"/><stop offset="1" stop-opacity="0"/></radialGradient>`,
    css: ".under{animation:under 9s linear infinite}@keyframes under{to{transform:rotate(-360deg)}}.calm{display:none}@media(prefers-reduced-motion:reduce){.lively{display:none}.calm{display:inline}}",
    body:
      `<g transform="translate(${cx} ${cy})"><circle r="${round(radius * 1.5)}" fill="url(#dark)"/>` +
      `<circle r="${round(ring)}" stroke="url(#ring)" stroke-width="1.1" opacity=".8"/>` +
      `<g clip-path="url(#under)" transform="rotate(${round((-roll * 180) / PI, 1)})"><path class="under" d="${glow}" fill="none" stroke="#b9f8da" stroke-width="1.5" stroke-linecap="round" opacity=".75"/></g>` +
      `<g transform="scale(.5)" fill="none" stroke-width="3.2" stroke-linecap="round"><g class="lively">${moving}</g><g class="calm">${still}</g></g></g>`,
  };
}
