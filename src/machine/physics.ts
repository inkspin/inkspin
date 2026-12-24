/**
 * Bounded 2D rigid-body simulation for the decorative hopper: circles inside a circular
 * glass globe with a flat floor. Gravity, friction, angular motion and collisions.
 * Purely visual. It never influences, and is never influenced by, outcome selection.
 */

export interface Body {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Rotation in radians. */
  a: number;
  va: number;
  r: number;
  color: number;
}

export interface Bounds {
  cx: number;
  cy: number;
  R: number;
  floorY: number;
}

export const HOPPER: Bounds = { cx: 285, cy: 158, R: 130, floorY: 277 };
export const CAPSULE_R = 19;

const GRAVITY = 1500;
const RESTITUTION = 0.28;

/** Small deterministic PRNG for decorative placement (mulberry32). */
export function prng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function stepBodies(bodies: Body[], dt: number, b: Bounds = HOPPER): number {
  for (const p of bodies) {
    p.vy += GRAVITY * dt;
    p.vx *= 0.998;
    p.vy *= 0.998;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.a += p.va * dt;
    p.va *= 0.97;
  }

  for (let iter = 0; iter < 4; iter++) {
    for (let i = 0; i < bodies.length; i++) {
      const p = bodies[i];
      for (let j = i + 1; j < bodies.length; j++) {
        const q = bodies[j];
        const dx = q.x - p.x;
        const dy = q.y - p.y;
        const min = p.r + q.r;
        const d2 = dx * dx + dy * dy;
        if (d2 >= min * min || d2 === 0) continue;
        const d = Math.sqrt(d2);
        const nx = dx / d;
        const ny = dy / d;
        const push = (min - d) / 2;
        p.x -= nx * push;
        p.y -= ny * push;
        q.x += nx * push;
        q.y += ny * push;
        const rvx = q.vx - p.vx;
        const rvy = q.vy - p.vy;
        const vn = rvx * nx + rvy * ny;
        if (vn < 0) {
          const jn = (-(1 + RESTITUTION) * vn) / 2;
          p.vx -= jn * nx;
          p.vy -= jn * ny;
          q.vx += jn * nx;
          q.vy += jn * ny;
          // tangential friction feeds spin
          const tx = -ny;
          const ty = nx;
          const vt = rvx * tx + rvy * ty;
          const f = vt * 0.08;
          p.vx += f * tx;
          p.vy += f * ty;
          q.vx -= f * tx;
          q.vy -= f * ty;
          p.va += (vt / p.r) * 0.12;
          q.va += (vt / q.r) * 0.12;
        }
      }
    }

    for (const p of bodies) {
      // curved glass
      const dx = p.x - b.cx;
      const dy = p.y - b.cy;
      const d = Math.hypot(dx, dy);
      const lim = b.R - p.r;
      if (d > lim && d > 0) {
        const nx = dx / d;
        const ny = dy / d;
        p.x = b.cx + nx * lim;
        p.y = b.cy + ny * lim;
        const vn = p.vx * nx + p.vy * ny;
        if (vn > 0) {
          p.vx -= (1 + RESTITUTION) * vn * nx;
          p.vy -= (1 + RESTITUTION) * vn * ny;
        }
        const tx = -ny;
        const ty = nx;
        const vt = p.vx * tx + p.vy * ty;
        p.vx -= vt * 0.03 * tx;
        p.vy -= vt * 0.03 * ty;
        p.va += (vt / p.r - p.va) * 0.35;
      }
      // flat floor above the collar
      if (p.y + p.r > b.floorY) {
        p.y = b.floorY - p.r;
        if (p.vy > 0) p.vy = p.vy > 40 ? -p.vy * RESTITUTION : 0;
        p.vx *= 0.94;
        p.va += (p.vx / p.r - p.va) * 0.35;
      }
    }
  }

  let energy = 0;
  for (const p of bodies) energy += p.vx * p.vx + p.vy * p.vy + p.va * p.va * 100;
  return bodies.length ? energy / bodies.length : 0;
}

const cache = new Map<number, Body[]>();

/** Deterministic, pre-settled pile of `n` capsules (same on server and client). */
export function settledBodies(n: number, b: Bounds = HOPPER): Body[] {
  const hit = cache.get(n);
  if (hit) return hit.map((p) => ({ ...p }));
  const rand = prng(0x1a1033 + n * 7919);
  const bodies: Body[] = [];
  for (let i = 0; i < n; i++) {
    const row = Math.floor(i / 5);
    const col = i % 5;
    bodies.push({
      id: i,
      x: b.cx - 88 + col * 44 + (rand() - 0.5) * 16 + (row % 2) * 14,
      y: b.floorY - 24 - row * 42 - rand() * 6,
      vx: (rand() - 0.5) * 60,
      vy: 0,
      a: rand() * Math.PI * 2,
      va: (rand() - 0.5) * 4,
      r: CAPSULE_R,
      color: i,
    });
  }
  for (let s = 0; s < 700; s++) stepBodies(bodies, 1 / 120, b);
  for (const p of bodies) {
    p.vx = p.vy = p.va = 0;
    p.x = Math.round(p.x * 10) / 10;
    p.y = Math.round(p.y * 10) / 10;
    p.a = Math.round(p.a * 100) / 100;
  }
  cache.set(n, bodies);
  return bodies.map((p) => ({ ...p }));
}

/** The paddle: swirl the pile and kick capsules near the floor upward. */
export function agitate(bodies: Body[], strength: number, rand: () => number, b: Bounds = HOPPER) {
  for (const p of bodies) {
    const dx = p.x - b.cx;
    const dy = p.y - (b.floorY - 60);
    p.vx += (-dy * 2.2 + (rand() - 0.5) * 220) * strength;
    p.vy += (dx * 2.2 - 260 - rand() * 240) * strength * (p.y > b.floorY - 90 ? 1 : 0.5);
    p.va += (rand() - 0.5) * 10 * strength;
  }
}

export function bodyTransform(p: Body): string {
  return `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${((p.a * 180) / Math.PI).toFixed(1)})`;
}
