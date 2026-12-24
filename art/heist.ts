import { advance, mint, round, text } from "./svg.ts";

const rule = "rule 1: never touch the dot";

type Point = { x: number; y: number };
type Beat = Generator<void, void>;
type Track = [time: number, value: number[]][];

export type Stage = {
  width: number;
  /** Where the dot after the name sits. */
  home: Point;
  dot: number;
  note: { x: number; y: number; size: number };
  robot: number;
  /** The black hole the robot runs around with the dot. */
  orbit: { x: number; y: number; rx: number; ry: number };
};

const clamp = (value: number, limit: number) => Math.max(-limit, Math.min(limit, value));

/** Acts out the homepage's dot heist with the same springs, and writes it down as CSS keyframes. */
export function heist({ width, home, dot, note, robot, orbit }: Stage) {
  const dt = 1 / 120;
  let clock = 0;
  let written = "";
  let goal = (): Point => at;
  let gaze = (): Point => home;
  let [facing, side, lean, sway, held] = [-1, -1, 0, 0, false];
  const at: Point = { x: width + 70, y: home.y - 120 };
  const velocity: Point = { x: 0, y: 0 };
  const loot = { ...home, vx: 0, vy: 0, returning: false };
  const scale = robot;
  const letters: { char: string; index: number; from: number; to: number }[] = [];
  const showing: (typeof letters)[number][] = [];

  const noteEnd = (): Point => ({ x: note.x + written.length * note.size * advance, y: note.y - note.size * 0.3 });
  const beside = (): Point => ({ x: home.x + 25 * scale, y: home.y - 9 * scale });

  function* wait(duration: number): Beat {
    for (let left = duration; left > 0; left -= dt) yield;
  }
  function* fly(to: () => Point, duration: number): Beat {
    goal = to;
    yield* wait(duration);
  }
  function* erase(pace: number, tug = false): Beat {
    while (written) {
      written = written.slice(0, -1);
      showing.pop()!.to = clock;
      if (tug) velocity.x += 14;
      yield* wait(pace);
    }
  }
  function* write(words: string): Beat {
    yield* erase(0.012);
    for (const char of words) {
      const letter = { char, index: written.length, from: clock, to: Infinity };
      letters.push(letter);
      showing.push(letter);
      written += char;
      yield* wait(0.032);
    }
  }
  function* act(): Beat {
    yield* wait(0.5);
    yield* write(rule);
    yield* wait(0.5);
    velocity.x = -300;
    yield* fly(() => ({ x: home.x + 74 * scale, y: home.y - 26 }), 1.7);
    gaze = noteEnd;
    yield* fly(() => ({ x: noteEnd().x + 44 * scale, y: noteEnd().y - 4 }), 1);
    yield* erase(0.05, true);
    yield* wait(0.3);
    yield* write("rule 1: deleted");
    yield* wait(0.5);
    gaze = () => home;
    yield* fly(beside, 1);
    held = true;
    yield* fly(() => ({ x: home.x + 40, y: home.y - 34 }), 0.5);
    gaze = () => ({ x: at.x + velocity.x, y: at.y + velocity.y });

    const laps = 2;
    const running = 6.4;
    let warned = false;
    const start = Math.atan2((at.y - orbit.y) / orbit.ry, (at.x - orbit.x) / orbit.rx);
    for (let spent = 0; spent < running; spent += dt) {
      const angle = start + (spent / running) * laps * 2 * Math.PI;
      const near = Math.min(1, spent / 0.8);
      const point = { x: orbit.x + orbit.rx * Math.cos(angle), y: orbit.y + orbit.ry * Math.sin(angle) };
      goal = () => ({ x: at.x + (point.x - at.x) * near, y: at.y + (point.y - at.y) * near });
      if (spent > 1.2 && !warned) {
        warned = true;
        yield* erase(0);
        for (const [index, char] of [..."rule 1: catch the thief"].entries()) {
          const letter = { char, index, from: clock, to: Infinity };
          letters.push(letter);
          showing.push(letter);
          written += char;
        }
      }
      yield;
    }
    gaze = () => home;
    yield* fly(beside, 1.7);
    held = false;
    loot.returning = true;
    Object.assign(loot, { vx: 0, vy: 0 });
    yield* wait(0.4);
    goal = () => ({ x: width + 120, y: -80 });
    yield* write("fine. have your dot back.");
    yield* wait(2.4);
    yield* erase(0.02);
    yield* wait(1);
  }

  const tracks: Record<"robot" | "body" | "eyes" | "antenna" | "thrust" | "loot", Track> = { robot: [], body: [], eyes: [], antenna: [], thrust: [], loot: [] };
  const script = act();
  for (let frame = 0; !script.next().done; frame++) {
    const to = goal();
    velocity.x += ((to.x - at.x) * 20 - velocity.x * 6.4) * dt;
    velocity.y += ((to.y + Math.sin(clock * 3.1) * 4 - at.y) * 20 - velocity.y * 6.4) * dt;
    at.x += velocity.x * dt;
    at.y += velocity.y * dt;
    const ease = (rate: number) => 1 - Math.exp(-dt * rate);
    const ahead = held ? velocity.x : gaze().x - at.x;
    if (Math.abs(ahead) > 14) facing = Math.sign(ahead);
    side += (facing - side) * ease(12);
    lean += (clamp(velocity.x * 0.05, 26) - lean) * ease(10);
    sway += (clamp(-velocity.x * side * 0.12, 38) - sway) * ease(7);

    if (held) {
      const tilt = (lean * Math.PI) / 180;
      const [x, y] = [23 * side * scale, 9 * scale];
      loot.x = at.x + x * Math.cos(tilt) - y * Math.sin(tilt);
      loot.y = at.y + x * Math.sin(tilt) + y * Math.cos(tilt);
    } else if (loot.returning) {
      loot.vx += ((home.x - loot.x) * 60 - loot.vx * 11) * dt;
      loot.vy += ((home.y - loot.y) * 60 - loot.vy * 11) * dt;
      loot.x += loot.vx * dt;
      loot.y += loot.vy * dt;
    }

    if (frame % 6 === 0) {
      const look = gaze();
      const reach = Math.hypot(look.x - at.x, look.y - at.y) || 1;
      tracks.robot.push([clock, [at.x, at.y]]);
      tracks.body.push([clock, [lean, side]]);
      tracks.eyes.push([clock, [((look.x - at.x) / reach) * 3 * Math.sign(side), ((look.y - at.y) / reach) * 2.4]]);
      tracks.antenna.push([clock, [sway]]);
      tracks.thrust.push([clock, [0.8 + Math.min(1.1, Math.hypot(velocity.x, velocity.y) / 380)]]);
      tracks.loot.push([clock, [loot.x, loot.y]]);
    }
    clock += dt;
  }
  const seconds = clock;
  const percent = (time: number) => `${round((time / seconds) * 100, 2)}%`;

  const baked = (name: keyof typeof tracks, slack: number[], write: (value: number[]) => string) => {
    const track = tracks[name];
    track.push([seconds, track[0][1]]);
    return `@keyframes ${name}{${thin(track, slack).map(([time, value]) => `${percent(time)}{transform:${write(value)}}`).join("")}}#${name}{animation:${name} ${round(seconds)}s linear infinite}`;
  };
  const px = (v: number) => `${round(v, 1)}px`;
  let css =
    baked("robot", [0.4, 0.4], ([x, y]) => `translate(${px(x)},${px(y)})`) +
    baked("body", [0.6, 0.03], ([turn, flip]) => `rotate(${round(turn, 1)}deg) scaleX(${round(flip)})`) +
    baked("eyes", [0.2, 0.2], ([x, y]) => `translate(${px(x)},${px(y)})`) +
    baked("antenna", [1], ([turn]) => `rotate(${round(turn, 1)}deg)`) +
    baked("thrust", [0.05], ([size]) => `scaleY(${round(size)})`) +
    baked("loot", [0.3, 0.3], ([x, y]) => `translate(${px(x)},${px(y)})`) +
    ".blink{animation:blink 3.7s step-end infinite}@keyframes blink{0%{transform:scaleY(.1)}3.2%{transform:none}}" +
    ".flame{animation:flame .13s linear infinite alternate}@keyframes flame{from{transform:scaleY(.8)}to{transform:scaleY(1.25)}}" +
    `.n{opacity:0;animation:${round(seconds)}s step-end infinite}`;

  let words = "";
  letters.forEach(({ char, index, from, to }, i) => {
    if (char === " ") return;
    css += `@keyframes n${i}{0%{opacity:0}${percent(from)}{opacity:1}${percent(Math.min(to, seconds))}{opacity:0}}#n${i}{animation-name:n${i}}`;
    words += `<path id="n${i}" class="n${i < rule.length ? " still" : ""}" d="${text(char, note.x + index * note.size * advance, note.y, { size: note.size })}"/>`;
  });

  const parked = `translate(${round(home.x + 60 * scale, 1)} ${round(home.y - 14, 1)})`;
  const body =
    `<g fill="#999">${words}</g>` +
    `<g id="robot" transform="${parked}"><g transform="scale(${round(0.923 * scale, 3)})"><g id="body" transform="scale(-1 1)" fill="#050706" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">` +
    `<g transform="translate(0 25)"><g id="thrust"><path class="flame" d="M-4.5 0Q-4 9 0 15Q4 9 4.5 0Z" fill="${mint}" stroke="none"/></g></g>` +
    `<path d="M-10 11L-16 18"/><path d="M-8 7H8Q12 7 11.5 11L9.5 20Q8.5 25 4 25H-4Q-8.5 25 -9.5 20L-11.5 11Q-12 7 -8 7Z"/><circle cy="15" r="2" fill="${mint}" stroke="none"/>` +
    `<g transform="translate(-8 -20)"><g id="antenna"><path d="M0 0L-2 -8"/><circle cx="-2.5" cy="-10" r="2.8" fill="${mint}" stroke="none"/></g></g>` +
    `<path d="M-22 -11V-4M22 -11V-4" stroke-width="3"/><rect x="-19" y="-21" width="38" height="27" rx="9.5"/>` +
    `<g transform="translate(0 -7.5)"><g id="eyes"><g class="blink" fill="${mint}" stroke="none"><rect x="-8.5" y="-5" width="5" height="10" rx="2.5"/><rect x="3.5" y="-5" width="5" height="10" rx="2.5"/></g></g></g>` +
    `<path d="M10 12L19 10.5"/></g></g></g>` +
    `<g id="loot" transform="translate(${round(home.x)} ${round(home.y)})"><circle r="${round(dot * 4)}" fill="url(#glow)"/><circle r="${round(dot)}" fill="${mint}"/></g>`;
  const defs = `<radialGradient id="glow"><stop stop-color="${mint}" stop-opacity=".45"/><stop offset="1" stop-color="${mint}" stop-opacity="0"/></radialGradient>`;
  return { css, defs, body, seconds };
}

/** Drops every keyframe that a straight line between its neighbours already gives. */
function thin(track: Track, slack: number[]): Track {
  const keep = new Set([0, track.length - 1]);
  const split = (from: number, to: number) => {
    let [worst, at] = [1, -1];
    const [[startTime, start], [endTime, end]] = [track[from], track[to]];
    for (let i = from + 1; i < to; i++) {
      const [time, value] = track[i];
      const t = (time - startTime) / (endTime - startTime);
      const miss = Math.max(...value.map((v, k) => Math.abs(v - start[k] - (end[k] - start[k]) * t) / slack[k]));
      if (miss > worst) [worst, at] = [miss, i];
    }
    if (at < 0) return;
    keep.add(at);
    split(from, at);
    split(at, to);
  };
  split(0, track.length - 1);
  return track.filter((_, i) => keep.has(i));
}
