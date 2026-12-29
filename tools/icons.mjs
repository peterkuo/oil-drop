// Procedural Acrylic Liquid Drop Timer studio icon generator (180, 192, 512 PNG, zero external deps).
import { deflateSync, crc32 } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

function u32(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n >>> 0);
  return b;
}

function chunk(type, data) {
  const input = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([u32(data.length), input, u32(crc32(input))]);
}

const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
const smoothstep = (e0, e1, x) => {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};
const mix = (a, b, t) => a + (b - a) * t;

function segDist(px, py, ax, ay, bx, by) {
  const vx = bx - ax, vy = by - ay;
  const wx = px - ax, wy = py - ay;
  const len2 = vx * vx + vy * vy || 1e-9;
  const t = clamp01((wx * vx + wy * vy) / len2);
  return Math.hypot(px - (ax + t * vx), py - (ay + t * vy));
}

function roundBoxDist(px, py, cx, cy, hx, hy, r) {
  const dx = Math.abs(px - cx) - hx + r;
  const dy = Math.abs(py - cy) - hy + r;
  return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - r;
}

function smin(a, b, k) {
  const h = clamp01(0.5 + 0.5 * (b - a) / k);
  return mix(b, a, h) - k * h * (1 - h);
}

// Amber droplets (stretching at top nozzle + mid ramp + bottom pool)
const AMBER_BLOBS = [
  [0.44, 0.21, 0.056],
  [0.55, 0.21, 0.054],
  [0.50, 0.245, 0.048],
  [0.50, 0.325, 0.036], // stretching pendant drop!
  [0.57, 0.545, 0.046], // rolling down mid ramp
  [0.42, 0.785, 0.054],
  [0.51, 0.795, 0.056]
];

// Deep-sea sapphire droplets (upper ramp + lower ramp + bottom pool)
const BLUE_BLOBS = [
  [0.41, 0.435, 0.045], // rolling down upper ramp
  [0.45, 0.665, 0.047], // rolling down lower ramp
  [0.59, 0.788, 0.052],
  [0.36, 0.792, 0.046]
];

function evalMetaball(u, v, blobs, k) {
  let d = 9.0;
  for (let i = 0; i < blobs.length; i++) {
    const [bx, by, br] = blobs[i];
    const di = Math.hypot(u - bx, v - by, br * 0.58) - br * 1.15;
    d = i === 0 ? di : smin(d, di, k);
  }
  return d;
}

function renderPixel(u, v) {
  // Warm studio limestone background
  const rg = Math.hypot(u - 0.5, (v - 0.46) * 0.96);
  let r = mix(228, 184, clamp01(rg * 1.15));
  let g = mix(224, 179, clamp01(rg * 1.15));
  let b = mix(216, 170, clamp01(rg * 1.15));

  // Soft cast shadow + amber/blue caustic tint under acrylic block
  const shD = roundBoxDist(u, v, 0.515, 0.865, 0.27, 0.042, 0.025);
  const shA = smoothstep(0.065, -0.015, shD);
  r = mix(r, r * 0.68 + 18, shA * 0.48);
  g = mix(g, g * 0.68 + 10, shA * 0.48);
  b = mix(b, b * 0.70 + 8, shA * 0.48);

  // Outer polished PMMA acrylic block
  const outerD = roundBoxDist(u, v, 0.50, 0.50, 0.255, 0.375, 0.042);
  const outerA = smoothstep(0.006, -0.003, outerD);
  if (outerA > 0) {
    // Acrylic body clear refraction + studio vertical gradient
    let ar = mix(244, 224, clamp01((v - 0.12) / 0.76));
    let ag = mix(247, 229, clamp01((v - 0.12) / 0.76));
    let ab = mix(249, 234, clamp01((v - 0.12) / 0.76));

    // Thick PMMA wall total internal reflection dark/bright rim bands
    const wallBand = smoothstep(-0.048, -0.008, outerD);
    const darkEdge = smoothstep(-0.032, -0.012, outerD) * (1 - smoothstep(-0.011, -0.002, outerD));
    ar = mix(ar, 255, wallBand * 0.55) - darkEdge * 54;
    ag = mix(ag, 255, wallBand * 0.55) - darkEdge * 48;
    ab = mix(ab, 255, wallBand * 0.58) - darkEdge * 40;

    // Inner sealed liquid chamber
    const innerD = roundBoxDist(u, v, 0.50, 0.50, 0.205, 0.322, 0.028);
    const innerA = smoothstep(0.005, -0.004, innerD);
    if (innerA > 0) {
      // Crystal clear carrier fluid with soft studio backlight
      const cr = mix(236, 248, 1 - Math.abs(u - 0.48) * 2.2);
      const cg = mix(241, 251, 1 - Math.abs(u - 0.48) * 2.2);
      const cb = mix(245, 253, 1 - Math.abs(u - 0.48) * 2.2);
      ar = mix(ar, cr, innerA * 0.85);
      ag = mix(ag, cg, innerA * 0.85);
      ab = mix(ab, cb, innerA * 0.85);

      // Inner chamber meniscus rim
      const rim = smoothstep(0.009, 0.0, Math.abs(innerD));
      ar = mix(ar, 168, rim * 0.42);
      ag = mix(ag, 178, rim * 0.42);
      ab = mix(ab, 188, rim * 0.42);

      // Symmetric top & bottom acrylic funnels + 3 stepped ramps
      const f1 = segDist(u, v, 0.295, 0.245, 0.458, 0.305);
      const f2 = segDist(u, v, 0.705, 0.245, 0.542, 0.305);
      const f3 = segDist(u, v, 0.295, 0.755, 0.458, 0.695);
      const f4 = segDist(u, v, 0.705, 0.755, 0.542, 0.695);
      const r1 = segDist(u, v, 0.61, 0.40, 0.38, 0.46);
      const r2 = segDist(u, v, 0.38, 0.515, 0.62, 0.575);
      const r3 = segDist(u, v, 0.62, 0.63, 0.39, 0.685);
      const rampD = Math.min(f1, f2, f3, f4, r1, r2, r3);
      const rampA = smoothstep(0.011, 0.004, rampD);
      if (rampA > 0) {
        ar = mix(ar, 255, rampA * 0.75);
        ag = mix(ag, 255, rampA * 0.78);
        ab = mix(ab, 255, rampA * 0.82);
      }
      const rampEdge = smoothstep(0.015, 0.009, rampD) * (1 - rampA);
      ar -= rampEdge * 32;
      ag -= rampEdge * 28;
      ab -= rampEdge * 22;

      // Translucent Beer-Lambert Deep-Sea Sapphire oil droplets
      const dBlue = evalMetaball(u, v, BLUE_BLOBS, 0.028);
      const aBlue = smoothstep(0.004, -0.003, dBlue);
      if (aBlue > 0) {
        const thick = clamp01(-dBlue / 0.032);
        // Beer-Lambert transmission: thin cyan-sapphire rim, rich deep cobalt core
        const trR = Math.exp(-3.4 * thick);
        const trG = Math.exp(-1.55 * thick);
        const trB = Math.exp(-0.32 * thick);
        const eps = 0.003;
        const nx = evalMetaball(u + eps, v, BLUE_BLOBS, 0.028) - evalMetaball(u - eps, v, BLUE_BLOBS, 0.028);
        const ny = evalMetaball(u, v + eps, BLUE_BLOBS, 0.028) - evalMetaball(u, v - eps, BLUE_BLOBS, 0.028);
        const nz = Math.sqrt(Math.max(0.02, thick * (2 - thick)));
        const nl = Math.hypot(nx, ny, eps * 2.4 * nz) || 1;
        const spec = Math.pow(Math.max(0, (-nx * 0.42 - ny * 0.54 + eps * 2.1 * nz) / nl), 16);
        const fres = Math.pow(1 - nz, 2.6) * 0.32;
        const br = clamp01(0.95 * trR * 0.42 + spec * 0.92 + fres * 0.5);
        const bg = clamp01(0.96 * trG * 0.78 + spec * 0.95 + fres * 0.7);
        const bb = clamp01(0.99 * trB * 0.98 + spec * 1.0 + fres * 0.9);
        ar = mix(ar, br * 255, aBlue * 0.94);
        ag = mix(ag, bg * 255, aBlue * 0.94);
        ab = mix(ab, bb * 255, aBlue * 0.94);
      }

      // Translucent Beer-Lambert Amber-Honey oil droplets
      const dAmb = evalMetaball(u, v, AMBER_BLOBS, 0.032);
      const aAmb = smoothstep(0.004, -0.003, dAmb);
      if (aAmb > 0) {
        const thick = clamp01(-dAmb / 0.034);
        const trR = Math.exp(-0.14 * thick);
        const trG = Math.exp(-0.92 * thick);
        const trB = Math.exp(-3.60 * thick);
        const eps = 0.003;
        const nx = evalMetaball(u + eps, v, AMBER_BLOBS, 0.032) - evalMetaball(u - eps, v, AMBER_BLOBS, 0.032);
        const ny = evalMetaball(u, v + eps, AMBER_BLOBS, 0.032) - evalMetaball(u, v - eps, AMBER_BLOBS, 0.032);
        const nz = Math.sqrt(Math.max(0.02, thick * (2 - thick)));
        const nl = Math.hypot(nx, ny, eps * 2.4 * nz) || 1;
        const spec = Math.pow(Math.max(0, (-nx * 0.42 - ny * 0.54 + eps * 2.1 * nz) / nl), 16);
        const bellyGlow = thick * (1 - thick) * 0.55;
        const mr = clamp01(0.98 * trR + spec * 0.95 + bellyGlow * 0.35);
        const mg = clamp01(0.88 * trG + spec * 0.90 + bellyGlow * 0.22);
        const mb = clamp01(0.65 * trB + spec * 0.78);
        ar = mix(ar, mr * 255, aAmb * 0.94);
        ag = mix(ag, mg * 255, aAmb * 0.94);
        ab = mix(ab, mb * 255, aAmb * 0.94);
      }
    }

    // Diagonal studio softbox reflection sheen across front polished acrylic face
    const glassSheen = smoothstep(0.09, 0.0, Math.abs((u - 0.36) * 0.82 + (v - 0.34) * 0.45)) *
      smoothstep(0.84, 0.16, v) * smoothstep(0.24, 0.31, u);
    ar = mix(ar, 255, glassSheen * 0.22);
    ag = mix(ag, 255, glassSheen * 0.22);
    ab = mix(ab, 255, glassSheen * 0.24);

    r = mix(r, clamp01(ar / 255) * 255, outerA);
    g = mix(g, clamp01(ag / 255) * 255, outerA);
    b = mix(b, clamp01(ab / 255) * 255, outerA);
  }

  return [
    Math.round(clamp01(r / 255) * 255),
    Math.round(clamp01(g / 255) * 255),
    Math.round(clamp01(b / 255) * 255)
  ];
}

mkdirSync('icons', { recursive: true });
for (const n of [180, 192, 512]) {
  const data = Buffer.alloc((n * 3 + 1) * n);
  for (let y = 0; y < n; y++) {
    const rowOff = y * (n * 3 + 1);
    data[rowOff] = 0;
    const v = (y + 0.5) / n;
    for (let x = 0; x < n; x++) {
      const u = (x + 0.5) / n;
      const [r, g, b] = renderPixel(u, v);
      const off = rowOff + 1 + x * 3;
      data[off] = r;
      data[off + 1] = g;
      data[off + 2] = b;
    }
  }
  const png = Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([u32(n), u32(n), Buffer.from([8, 2, 0, 0, 0])])),
    chunk('IDAT', deflateSync(data)),
    chunk('IEND', Buffer.alloc(0))
  ]);
  writeFileSync('icons/app-' + n + '.png', png);
}
