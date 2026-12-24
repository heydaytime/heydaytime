import { dots, mint, randomFrom, round } from "./svg.ts";

type Distance = (x: number, y: number, z: number) => number;
type Part = { distance: Distance; glow?: number; tint?: number };
type Star = { x: number; y: number; z: number; glow: number; nx: number; ny: number; nz: number; tint: number };

const { abs, cos, hypot, max, min, PI, sin, sqrt } = Math;

const box = (cx: number, cy: number, cz: number, hx: number, hy: number, hz: number, r: number): Distance => (x, y, z) => {
  const [dx, dy, dz] = [abs(x - cx) - hx + r, abs(y - cy) - hy + r, abs(z - cz) - hz + r];
  return hypot(max(dx, 0), max(dy, 0), max(dz, 0)) + min(max(dx, dy, dz), 0) - r;
};

const leg = (bx: number, bz: number): Distance => (x, y, z) => {
  const [ax, ay, by] = [0.12, -0.48, -1.14];
  const [ex, ey] = [bx - ax, by - ay];
  const t = min(1, max(0, ((x - ax) * ex + (y - ay) * ey + z * bz) / (ex * ex + ey * ey + bz * bz)));
  return hypot(x - ax - ex * t, y - ay - ey * t, z - bz * t) - 0.03;
};

const sphere = (cx: number, cy: number, cz: number, r: number): Distance => (x, y, z) => hypot(x - cx, y - cy, z - cz) - r;

const disc = (axis: "x" | "y" | "z", cx: number, cy: number, cz: number, radius: number, half: number): Distance => (x, y, z) => {
  const [px, py, pz] = [x - cx, y - cy, z - cz];
  const [along, across] = axis === "x" ? [px, hypot(py, pz)] : axis === "y" ? [py, hypot(px, pz)] : [pz, hypot(px, py)];
  const [dr, da] = [across - radius + 0.02, abs(along) - half + 0.02];
  return hypot(max(dr, 0), max(da, 0)) + min(max(dr, da), 0) - 0.02;
};

const cut = (from: Distance, ...tools: Distance[]): Distance => (x, y, z) =>
  tools.reduce((d, tool) => max(d, -tool(x, y, z)), from(x, y, z));

function reel(cx: number, cy: number, radius: number): Part[] {
  const windows = Array.from({ length: 5 }, (_, i) => {
    const angle = (i / 5) * PI * 2 + 0.3;
    return disc("z", cx + cos(angle) * radius * 0.56, cy + sin(angle) * radius * 0.56, 0, radius * 0.23, 0.3);
  });
  return [
    { distance: cut(disc("z", cx, cy, 0, radius, 0.085), ...windows) },
    { distance: disc("z", cx, cy, 0, radius * 0.16, 0.12), glow: 1.6, tint: 1 },
  ];
}

const parts: Part[] = [
  { distance: box(0.12, -0.08, 0, 0.56, 0.32, 0.23, 0.06) },
  ...reel(0.42, 0.58, 0.36),
  ...reel(-0.27, 0.53, 0.3),
  { distance: disc("x", -0.56, -0.06, 0, 0.17, 0.16) },
  { distance: disc("x", -0.66, -0.06, 0, 0.205, 0.035), glow: 1.4, tint: 1 },
  { distance: cut(box(-0.9, -0.06, 0, 0.17, 0.25, 0.25, 0.02), box(-1.0, -0.06, 0, 0.2, 0.21, 0.21, 0.01)) },
  { distance: sphere(-0.68, -0.06, 0, 0.16), glow: 2.2, tint: 1 },
  { distance: box(0.72, 0.05, 0.1, 0.13, 0.07, 0.07, 0.02) },
  { distance: disc("x", 0.88, 0.05, 0.1, 0.1, 0.045) },
  { distance: disc("z", 0.38, -0.08, 0.23, 0.1, 0.035) },
  { distance: sphere(-0.3, 0.1, 0.235, 0.038), glow: 5, tint: 1 },
  { distance: disc("y", 0.12, -0.45, 0, 0.13, 0.06) },
  { distance: leg(-0.42, 0.3) },
  { distance: leg(0.66, 0.3) },
  { distance: leg(0.12, -0.5) },
];

const surface: Distance = (x, y, z) => parts.reduce((d, part) => min(d, part.distance(x, y, z)), Infinity);

function sculpt(count: number): Star[] {
  const random = randomFrom(7);
  const stars: Star[] = [];
  const cells = new Map<string, Star[]>();
  const cell = 0.08;
  const at = (v: number) => Math.floor(v / cell);
  const nearest = (x: number, y: number, z: number) => {
    let found = cell;
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++)
        for (let k = -1; k <= 1; k++)
          for (const o of cells.get(`${at(x) + i},${at(y) + j},${at(z) + k}`) ?? []) found = min(found, hypot(o.x - x, o.y - y, o.z - z));
    return found;
  };

  let gap = 2.5 / sqrt(count);
  let misses = 0;
  const detailTries = 90_000;
  for (let tries = 1; stars.length < count; tries++) {
    let [x, y, z] = [random() * 2.5 - 1.25, random() * 2.5 - 1.25, random() * 1.3 - 0.65];
    const d = surface(x, y, z);
    if (abs(d) > 0.06) continue;
    const e = 0.003;
    let [nx, ny, nz] = [surface(x + e, y, z) - d, surface(x, y + e, z) - d, surface(x, y, z + e) - d];
    const steep = hypot(nx, ny, nz) || 1;
    [nx, ny, nz] = [nx / steep, ny / steep, nz / steep];
    [x, y, z] = [x - nx * d, y - ny * d, z - nz * d];
    if (abs(surface(x, y, z)) > 0.003) continue;

    const { glow = 1, tint = 0 } = parts.reduce((best, next) => (next.distance(x, y, z) < best.distance(x, y, z) ? next : best));
    const detail = glow > 2;
    if (!detail && tries < detailTries) continue;
    const h = 0.028;
    const flat = hypot(
      surface(x + h, y, z) - surface(x - h, y, z),
      surface(x, y + h, z) - surface(x, y - h, z),
      surface(x, y, z + h) - surface(x, y, z - h),
    ) / (2 * h);
    const edge = min(1, max(0, (1 - flat) * 4));
    if (nearest(x, y, z) >= gap * (detail ? 0.5 : 1) * (1 - edge * 0.65)) {
      const star = { x, y, z, glow: glow * (0.55 + edge * 1.5), nx, ny, nz, tint };
      stars.push(star);
      const key = `${at(x)},${at(y)},${at(z)}`;
      cells.set(key, [...(cells.get(key) ?? []), star]);
      misses = 0;
    } else if (tries > detailTries && ++misses > 14) {
      gap *= 0.95;
      misses = 0;
    }
  }
  return stars;
}

const smoothstep = (from: number, to: number, value: number) => {
  const t = min(1, max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

const levels = [0.3, 0.52, 0.78, 1];
const pitch = 0.16;
const swing = { frames: 66, seconds: 11 };

/** The camera hides its own far side, so each step of its turn is a separate drawing. */
export function camera(cx: number, cy: number, radius: number) {
  const stars = sculpt(4200);
  const solid = sculpt(9000);
  const { frames, seconds } = swing;
  let css = `.c{animation:${seconds}s step-end infinite;visibility:hidden}`;
  let body = "";

  for (let frame = 0; frame < frames; frame++) {
    const yaw = 0.42 - 0.35 * cos((frame / (frames - 1)) * PI);
    const [cp, sp, cyaw, syaw] = [cos(pitch), sin(pitch), cos(yaw), sin(yaw)];
    const turn = (x: number, y: number, z: number) => {
      const deep = z * cyaw - x * syaw;
      return [x * cyaw + z * syaw, y * cp - deep * sp, y * sp + deep * cp];
    };

    const step = 0.01;
    const span = 300;
    const depth = new Float32Array(span * span).fill(-Infinity);
    const cellOf = (x: number, y: number) => Math.round(x / step + span / 2) + span * Math.round(y / step + span / 2);
    for (const star of solid) {
      if (turn(star.nx, star.ny, star.nz)[2] < 0.02) continue;
      const [x, y, z] = turn(star.x, star.y, star.z);
      for (let i = -3; i <= 3; i++)
        for (let j = -3; j <= 3; j++) {
          if (i * i + j * j > 10) continue;
          const at = cellOf(x + i * step, y + j * step);
          depth[at] = max(depth[at], z - 0.035);
        }
    }

    const groups = new Map<string, [number, number][]>();
    for (const star of stars) {
      const [nx, ny, nz] = turn(star.nx, star.ny, star.nz);
      const [x, y, z] = turn(star.x, star.y, star.z);
      if (z < depth[cellOf(x, y)]) continue;
      const light = 0.14 + 0.6 * max(0, nx * -0.53 + ny * 0.67 + nz * 0.53) + 0.4 * (1 - min(1, max(0, nz))) ** 3;
      const bright = star.glow * light * 1.7 * smoothstep(-0.05, 0.2, nz);
      if (bright < 0.1) continue;
      const level = levels.findIndex((value) => bright <= value * 1.25);
      const key = `${star.tint ? "t" : "w"}${level < 0 ? levels.length - 1 : level}`;
      const near = 5 / (5 - z);
      groups.set(key, [...(groups.get(key) ?? []), [x * near * radius * 2, -y * near * radius * 2]]);
    }

    const shown = (from: number) => `${round((from / (frames * 2)) * 100, 3)}%{visibility:visible}${round(((from + 1) / (frames * 2)) * 100, 3)}%{visibility:hidden}`;
    css += `@keyframes c${frame}{${frame ? "0%{visibility:hidden}" : ""}${shown(frame)}${shown(frames * 2 - 1 - frame)}}#c${frame}{animation-name:c${frame}}`;
    body += `<g id="c${frame}" class="c${frame === Math.floor(frames / 2) ? " still" : ""}">${[...groups].map(([key, points]) => `<path class="${key}" d="${dots(points)}"/>`).join("")}</g>`;
  }
  css += levels.map((value, i) => `.w${i}{opacity:${value}}.t${i}{opacity:${value};stroke:${mint}}`).join("");
  return { css, body: `<g transform="translate(${cx} ${cy})scale(.5)" fill="none" stroke="#edf7ff" stroke-width="3.3" stroke-linecap="round">${body}</g>` };
}
