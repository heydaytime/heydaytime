import { landMask } from "./land.ts";
import { dots, mint, randomFrom, round } from "./svg.ts";

const { cos, PI, round: nearest, sin, sqrt } = Math;
const pitch = 0.32;
const roll = -0.36;
const seconds = 40;
const surface = 0.92;

const pins = [
  [43.07, -89.4], [40.7, -74], [37.8, -122.4], [19.4, -99.1], [-23.5, -46.6], [51.5, -0.1], [30, 31.2],
  [-1.3, 36.8], [19.1, 72.9], [1.35, 103.8], [35.7, 139.7], [-33.9, 151.2], [55.7, 37.6], [6.5, 3.4],
];

/**
 * A line of latitude only ever turns within its own plane. Drawing each one flat, spinning it, and
 * tilting the result gives a real 3D turn from CSS alone, with the far half clipped away.
 */
export function globe(cx: number, cy: number, radius: number) {
  const random = randomFrom(3);
  const isLand = landMask();
  const fine = 10;
  const rings = new Map<string, Record<string, [number, number][]>>();
  const add = (kind: string, latitude: number, longitude: number, r: number) => {
    const height = round(r * sin(latitude), 4);
    const key = `${height} ${round(r, 3)}`;
    const ring = rings.get(key) ?? rings.set(key, {}).get(key)!;
    const across = r * cos(latitude) * radius * fine;
    (ring[kind] ??= []).push([across * sin(longitude), across * cos(longitude)]);
  };

  const gap = 2.35;
  for (let latitude = -88; latitude < 89; latitude += gap) {
    const count = nearest((360 * cos((latitude * PI) / 180)) / gap);
    const start = random() * 360;
    for (let i = 0; i < count; i++) {
      const longitude = ((start + (i * 360) / count) % 360) - 180;
      const land = isLand(latitude, longitude);
      if (!land && random() > 0.13) continue;
      const coast = land && [[2, 0], [-2, 0], [0, 2], [0, -2]].some(([a, b]) => !isLand(latitude + a, ((longitude + b + 540) % 360) - 180));
      add(land ? (coast ? "coast" : "land") : "sea", (latitude * PI) / 180, (longitude * PI) / 180, surface);
    }
  }
  for (const [latitude, longitude] of pins) {
    const height = 0.1 + random() * 0.14;
    for (let i = 0; i < 6; i++) add("stem", (latitude * PI) / 180, (longitude * PI) / 180, surface + (height * i) / 6);
    add("pin", (latitude * PI) / 180, (longitude * PI) / 180, surface + height);
  }

  const [cp, sp, cr, sr] = [cos(pitch), sin(pitch), cos(roll), sin(roll)];
  let clips = "";
  let body = "";
  let id = 0;
  for (const [key, kinds] of rings) {
    const [height, r] = key.split(" ").map(Number);
    const reach = radius * fine * 1.3;
    const horizon = (-sqrt(r * r - surface * surface) - sp * height) / cp;
    const matrix = [cr / fine, -sr / fine, (sr * sp) / fine, (cr * sp) / fine, -sr * cp * height * radius, -cr * cp * height * radius];
    const top = nearest(horizon * radius * fine);
    clips += `<clipPath id="g${id}"><path d="M${-nearest(reach)} ${top}H${nearest(reach)}V${nearest(reach)}H${-nearest(reach)}z"/></clipPath>`;
    body += `<g clip-path="url(#g${id++})" transform="matrix(${matrix.map((v) => round(v, 4)).join(" ")})"><g class="spin">${Object.entries(kinds).map(([kind, points]) => `<path class="${kind}" d="${dots(points)}"/>`).join("")}</g></g>`;
  }

  const css =
    `.spin{transform-origin:0 0;transform:rotate(80deg);animation:spin ${seconds}s linear infinite}@keyframes spin{from{transform:rotate(80deg)}to{transform:rotate(-280deg)}}` +
    `.spin path{vector-effect:non-scaling-stroke}.land{opacity:.5}.sea{opacity:.3;stroke:${mint}}.stem{stroke:${mint};opacity:.75;stroke-width:1.4px}.pin{stroke:${mint};stroke-width:4.6px}`;
  const shade = `<radialGradient id="shade" cx=".3" cy=".22" r=".85"><stop offset=".25" stop-opacity="0"/><stop offset=".95" stop-opacity=".78"/></radialGradient>`;
  return {
    css,
    defs: clips + shade,
    body: `<g transform="translate(${cx} ${cy})"><g fill="none" stroke="#edf7ff" stroke-width="1.75" stroke-linecap="round">${body}</g><circle r="${radius * surface + 1}" fill="url(#shade)"/></g>`,
  };
}
