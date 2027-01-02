'use strict';

(() => {
  // --- Physical & Geometric Constants (100% Symmetric under 180° Z-Rotation) ---
  const DROP_COUNT = 28;
  const PHASE_A_COUNT = 15;

  // Outer polished PMMA acrylic block half-extents (1 : 2 architectural monolith)
  const BX = 0.47;
  const BY = 0.94;
  const BZ = 0.21;
  const B_RAD = 0.044;
  const Y_DESK = -0.948;

  // Inner sealed liquid chamber half-extents
  const CX = 0.36;
  const CY = 0.83;
  const CZ = 0.13;
  const C_RAD = 0.036;

  // Symmetric top & bottom hourglass funnel wedges (4 rounded triangular prisms)
  const WAIST_Y = 0.49;
  const WAIST_TIP_X = 0.072;
  const WAIST_WALL_X = 0.39;
  const WAIST_HALF_H = 0.115;
  const R_WEDGE = 0.014;

  // 3 symmetric floating clear acrylic stepped ramps: R1, R2 (= -R2), R3 (= -R1)
  const R_RAMP = 0.014;
  const RAMPS = [
    [0.120, 0.325, -0.152, 0.225],   // Upper ramp (slopes down-left, drops squarely onto Ramp 2!)
    [-0.232, 0.070, 0.232, -0.070],  // Middle ramp (slopes down-right across full width, self-symmetric!)
    [-0.120, -0.325, 0.152, -0.225]  // Lower ramp (exact -Ramp 1 for 180° inverted symmetry!)
  ];

  const OIL_THEMES = {
    amberBlue: {
      index: 0,
      absA: [0.65, 11.5, 48.0],
      glowA: [0.96, 0.52, 0.05],
      absB: [44.0, 17.5, 1.15],
      glowB: [0.06, 0.38, 0.95],
      c2dA: ['#fff0b8', '#e68a08', '#8c3b00'],
      c2dB: ['#cceeff', '#1264c4', '#07265c']
    },
    emerald: {
      index: 1,
      absA: [42.0, 2.60, 22.0],
      glowA: [0.05, 0.72, 0.32],
      absB: [24.0, 1.85, 34.0],
      glowB: [0.24, 0.80, 0.20],
      c2dA: ['#d2fae3', '#0e8750', '#063d23'],
      c2dB: ['#e5fcd0', '#3ca652', '#135224']
    },
    ruby: {
      index: 2,
      absA: [1.10, 44.0, 31.0],
      glowA: [0.90, 0.08, 0.20],
      absB: [2.10, 30.0, 15.5],
      glowB: [0.94, 0.20, 0.42],
      c2dA: ['#ffd4df', '#c8193c', '#5e0619'],
      c2dB: ['#ffdde9', '#db3b66', '#731130']
    }
  };
  const THEME_KEYS = ['amberBlue', 'emerald', 'ruby'];

  // --- Signed Distance Helpers for 100% Watertight Physics & Rendering ---
  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function pointSegDist2D(px, py, ax, ay, bx, by) {
    const vx = bx - ax;
    const vy = by - ay;
    const wx = px - ax;
    const wy = py - ay;
    const len2 = vx * vx + vy * vy || 1e-9;
    const t = clamp((wx * vx + wy * vy) / len2, 0, 1);
    const cx = ax + t * vx;
    const cy = ay + t * vy;
    const dx = px - cx;
    const dy = py - cy;
    const d = Math.hypot(dx, dy);
    return { d, nx: d > 1e-7 ? dx / d : 0, ny: d > 1e-7 ? dy / d : 1, t };
  }

  // Exact 2D signed distance + outward normal to triangle (ax,ay)-(bx,by)-(cx,cy)
  function sdTriangle2D(px, py, ax, ay, bx, by, cx, cy) {
    const e0x = bx - ax, e0y = by - ay;
    const e1x = cx - bx, e1y = cy - by;
    const e2x = ax - cx, e2y = ay - cy;

    const v0x = px - ax, v0y = py - ay;
    const v1x = px - bx, v1y = py - by;
    const v2x = px - cx, v2y = py - cy;

    const t0 = clamp((v0x * e0x + v0y * e0y) / (e0x * e0x + e0y * e0y), 0, 1);
    const t1 = clamp((v1x * e1x + v1y * e1y) / (e1x * e1x + e1y * e1y), 0, 1);
    const t2 = clamp((v2x * e2x + v2y * e2y) / (e2x * e2x + e2y * e2y), 0, 1);

    const q0x = v0x - e0x * t0, q0y = v0y - e0y * t0;
    const q1x = v1x - e1x * t1, q1y = v1y - e1y * t1;
    const q2x = v2x - e2x * t2, q2y = v2y - e2y * t2;

    const d0 = q0x * q0x + q0y * q0y;
    const d1 = q1x * q1x + q1y * q1y;
    const d2 = q2x * q2x + q2y * q2y;

    let minD2 = d0, qx = q0x, qy = q0y;
    if (d1 < minD2) { minD2 = d1; qx = q1x; qy = q1y; }
    if (d2 < minD2) { minD2 = d2; qx = q2x; qy = q2y; }

    // Winding check (works for both CW and CCW)
    const crossTri = e0x * (cy - ay) - e0y * (cx - ax);
    const wSign = crossTri >= 0 ? 1 : -1;
    const c0 = wSign * (e0x * v0y - e0y * v0x);
    const c1 = wSign * (e1x * v1y - e1y * v1x);
    const c2 = wSign * (e2x * v2y - e2y * v2x);
    const inside = c0 >= 0 && c1 >= 0 && c2 >= 0;

    const dist = Math.sqrt(minD2);
    if (dist > 1e-8) {
      const s = inside ? -1 : 1;
      return { sd: s * dist, nx: (s * qx) / dist, ny: (s * qy) / dist };
    }
    return { sd: inside ? -1e-4 : 0, nx: 0, ny: 1 };
  }

  // --- Deterministic Viscous Dual-Phase Oil Droplet Physics Engine ---
  function createLiquidSim(options = {}) {
    const onDropEvent = typeof options.onDropEvent === 'function' ? options.onDropEvent : null;

    const px = new Float64Array(DROP_COUNT);
    const py = new Float64Array(DROP_COUNT);
    const pz = new Float64Array(DROP_COUNT);
    const vx = new Float64Array(DROP_COUNT);
    const vy = new Float64Array(DROP_COUNT);
    const vz = new Float64Array(DROP_COUNT);
    const rad = new Float64Array(DROP_COUNT);
    const mass = new Float64Array(DROP_COUNT);
    const phase = new Uint8Array(DROP_COUNT);

    // Volume-preserving squash & stretch state (det = 1 ellipsoid)
    const squash = new Float64Array(DROP_COUNT);
    const squashVel = new Float64Array(DROP_COUNT);
    const axisX = new Float64Array(DROP_COUNT);
    const axisY = new Float64Array(DROP_COUNT).fill(1);

    // Track pinch-off & coalescence transitions for gentle water-drop audio
    const throatPassed = new Int8Array(DROP_COUNT);
    const inPool = new Uint8Array(DROP_COUNT);

    // Deterministic radii & exact conserved volume
    let initialVolume = 0;
    for (let i = 0; i < DROP_COUNT; i++) {
      // Interleave Phase A & Phase B so drips naturally alternate colors!
      const isB = (i % 2 === 1) && (Math.floor(i / 2) < (DROP_COUNT - PHASE_A_COUNT));
      phase[i] = isB ? 1 : 0;
      const r = 0.0435 + ((i * 7 + 3) % 5) * 0.0011; // 0.0435 .. 0.0479
      rad[i] = r;
      mass[i] = r * r * r;
      initialVolume += (4 / 3) * Math.PI * mass[i];
    }

    // Rotational & 3D block inertia state
    let flipTurns = 0;
    let flipAngle = 0;
    let flipOmega = 0;
    let dragAngleOffset = 0;
    let isDraggingFlip = false;

    // Gentle slosh impulse when user taps/pokes the acrylic block
    let sloshX = 0;
    let sloshY = 0;
    let sloshZ = 0;

    let settledFrames = 0;
    let isSettled = false;
    let simTime = 0;

    function resetReservoirAtTop() {
      // Place all 28 droplets neatly inside the upper reservoir [0.54, 0.78] x [-0.30, 0.30]
      const cols = 6;
      for (let i = 0; i < DROP_COUNT; i++) {
        const col = i % cols;
        const row = Math.floor(i / cols);
        const jitterX = (((i * 19 + 5) % 11) - 5) * 0.0028;
        const jitterZ = (((i * 13 + 7) % 9) - 4) * 0.0035;
        px[i] = ((col - (cols - 1) * 0.5) * 0.094) + (row % 2 === 1 ? 0.018 : -0.018) + jitterX;
        py[i] = 0.555 + row * 0.052;
        pz[i] = jitterZ;
        vx[i] = 0;
        vy[i] = 0;
        vz[i] = 0;
        squash[i] = 0;
        squashVel[i] = 0;
        axisX[i] = 0;
        axisY[i] = 1;
        throatPassed[i] = 0;
        inPool[i] = 0;
      }
      enforceChamberBounds();
      settledFrames = 0;
      isSettled = false;
    }

    function computeBlockPose() {
      const a = flipAngle;
      const sinHalf = Math.abs(Math.sin(a));
      // Smoothly lift block while turning so corners never clip the studio tabletop
      const liftY = 0.215 * Math.pow(sinHalf, 0.82);
      const yawY = 0.26 * Math.sin(a);
      const pitchX = -0.085 * Math.sin(2 * a);

      const cz = Math.cos(a), sz = Math.sin(a);
      const cy = Math.cos(yawY), sy = Math.sin(yawY);
      const cx = Math.cos(pitchX), sx = Math.sin(pitchX);

      // R = Ry(yawY) * Rx(pitchX) * Rz(a) (column-major 3x3 for local -> world)
      // First Rx * Rz:
      const m00 = cz, m01 = -sz, m02 = 0;
      const m10 = cx * sz, m11 = cx * cz, m12 = -sx;
      const m20 = sx * sz, m21 = sx * cz, m22 = cx;

      // Multiply by Ry(yawY):
      const r00 = cy * m00 + sy * m20;
      const r01 = cy * m01 + sy * m21;
      const r02 = cy * m02 + sy * m22;
      const r10 = m10;
      const r11 = m11;
      const r12 = m12;
      const r20 = -sy * m00 + cy * m20;
      const r21 = -sy * m01 + cy * m21;
      const r22 = -sy * m02 + cy * m22;

      return {
        liftY,
        // Local -> World rows
        r00, r01, r02,
        r10, r11, r12,
        r20, r21, r22
      };
    }

    function enforceChamberBounds() {
      for (let i = 0; i < DROP_COUNT; i++) {
        const r = rad[i];
        const maxX = CX - r;
        const maxY = CY - r;
        const maxZ = CZ - r;

        if (px[i] < -maxX) { px[i] = -maxX; if (vx[i] < 0) vx[i] *= -0.25; }
        else if (px[i] > maxX) { px[i] = maxX; if (vx[i] > 0) vx[i] *= -0.25; }

        if (py[i] < -maxY) { py[i] = -maxY; if (vy[i] < 0) vy[i] *= -0.18; }
        else if (py[i] > maxY) { py[i] = maxY; if (vy[i] > 0) vy[i] *= -0.18; }

        if (pz[i] < -maxZ) { pz[i] = -maxZ; if (vz[i] < 0) vz[i] *= -0.2; }
        else if (pz[i] > maxZ) { pz[i] = maxZ; if (vz[i] > 0) vz[i] *= -0.2; }

        // Rounded inner chamber corners (C_RAD)
        const cr = Math.max(0.004, C_RAD - r);
        const ix = CX - C_RAD;
        const iy = CY - C_RAD;
        const ax = Math.abs(px[i]) - ix;
        const ay = Math.abs(py[i]) - iy;
        if (ax > 0 && ay > 0) {
          const cd = Math.hypot(ax, ay);
          if (cd > cr && cd > 1e-8) {
            const pen = cd - cr;
            const nx = (px[i] >= 0 ? 1 : -1) * (ax / cd);
            const ny = (py[i] >= 0 ? 1 : -1) * (ay / cd);
            px[i] -= nx * pen;
            py[i] -= ny * pen;
            const vn = vx[i] * nx + vy[i] * ny;
            if (vn > 0) {
              vx[i] -= 1.2 * vn * nx;
              vy[i] -= 1.2 * vn * ny;
            }
          }
        }
      }
    }

    function collideInternalAcrylic(i, emitEvents) {
      const r = rad[i];
      let x = px[i];
      let y = py[i];

      // 1. 4 Symmetric Hourglass Funnel Wedges
      for (let sy = -1; sy <= 1; sy += 2) {
        if (Math.abs(y - sy * WAIST_Y) > WAIST_HALF_H + R_WEDGE + r + 0.04) continue;
        for (let sx = -1; sx <= 1; sx += 2) {
          if (sx * x < -r - 0.02) continue;
          const tri = sdTriangle2D(
            x, y,
            sx * WAIST_TIP_X, sy * WAIST_Y,
            sx * WAIST_WALL_X, sy * WAIST_Y + WAIST_HALF_H,
            sx * WAIST_WALL_X, sy * WAIST_Y - WAIST_HALF_H
          );
          const dist = tri.sd - R_WEDGE;
          if (dist < r) {
            const pen = r - dist;
            x += tri.nx * pen;
            y += tri.ny * pen;
            const vn = vx[i] * tri.nx + vy[i] * tri.ny;
            if (vn < 0) {
              // Zero static friction slip along smooth polished funnel slope
              vx[i] -= 1.08 * vn * tri.nx;
              vy[i] -= 1.08 * vn * tri.ny;
            }
          }
        }
      }

      // 2. 3 Symmetric Stepped Ramps
      for (let k = 0; k < RAMPS.length; k++) {
        const [ax, ay, bx, by] = RAMPS[k];
        if (y > Math.max(ay, by) + R_RAMP + r + 0.03 || y < Math.min(ay, by) - R_RAMP - r - 0.03) continue;
        const seg = pointSegDist2D(x, y, ax, ay, bx, by);
        const minSep = R_RAMP + r;
        if (seg.d < minSep) {
          const pen = minSep - seg.d;
          x += seg.nx * pen;
          y += seg.ny * pen;
          const vn = vx[i] * seg.nx + vy[i] * seg.ny;
          if (vn < 0) {
            const impact = -vn;
            // Viscous oil cushion rebound + gentle tangential boundary-layer drag on ramp
            vx[i] -= 1.18 * vn * seg.nx;
            vy[i] -= 1.18 * vn * seg.ny;
            const tx = -seg.ny;
            const ty = seg.nx;
            const vt = vx[i] * tx + vy[i] * ty;
            vx[i] -= vt * 0.045 * tx;
            vy[i] -= vt * 0.045 * ty;

            if (impact > 0.12) {
              // Oblate squash perpendicular to ramp normal (stretch along ramp tangent!)
              axisX[i] = tx;
              axisY[i] = ty;
              squashVel[i] += Math.min(3.4, impact * 5.0);
              if (emitEvents && onDropEvent && impact > 0.24) {
                onDropEvent('ramp', rad[i], impact);
              }
            }
          }
        }
      }

      px[i] = x;
      py[i] = y;
    }

    const fx = new Float64Array(DROP_COUNT);
    const fy = new Float64Array(DROP_COUNT);
    const fz = new Float64Array(DROP_COUNT);

    function substep(h, gx, gy, gz, emitEvents) {
      fx.fill(0);
      fy.fill(0);
      fz.fill(0);

      // Determine active "up" direction along current local gravity (for gentle throat pacing)
      const gMag = Math.hypot(gx, gy);
      const upSign = gy <= -0.25 ? 1 : (gy >= 0.25 ? -1 : 0);

      // Find the single leading droplet at the active upper funnel throat so droplets queue 1-by-1 without arch-jamming
      let leaderIdx = -1;
      let bestScore = 1e9;
      if (upSign !== 0) {
        for (let i = 0; i < DROP_COUNT; i++) {
          const yUp = upSign * py[i];
          if (yUp > 0.43 && yUp < 0.68 && Math.abs(px[i]) < 0.24) {
            const score = (yUp - 0.43) + Math.abs(px[i]) * 0.55;
            if (score < bestScore) {
              bestScore = score;
              leaderIdx = i;
            }
          }
        }
      }

      for (let i = 0; i < DROP_COUNT; i++) {
        // Buoyancy-effective gravity + gentle depth centering toward focal plane z = 0
        fx[i] += gx;
        fy[i] += gy;
        fz[i] += gz - 9.5 * pz[i] - 5.2 * vz[i];

        // Stokes / quadratic viscous carrier-fluid drag
        const spd = Math.hypot(vx[i], vy[i]);
        const drag = 2.15 + 1.85 * spd;
        fx[i] -= drag * vx[i];
        fy[i] -= drag * vy[i];

        // Capillary throat escapement: leader centers smoothly & forms a slow stretching pendant drop,
        // while neighbors right behind wait politely above the throat without forming a 2-ball arch!
        if (upSign !== 0) {
          const yUp = upSign * py[i];
          if (i === leaderIdx) {
            // Center smoothly into nozzle throat & drive steady viscous pendant extrusion
            fx[i] += -22.0 * px[i] - 4.0 * vx[i];
            if (yUp > 0.45 && yUp < 0.53) {
              // Target steady slow squeeze velocity through throat (~0.24 u/s) so neck visibly stretches!
              const targetVy = -upSign * 0.24;
              fy[i] += (targetVy - vy[i]) * 11.0;
              axisX[i] = 0;
              axisY[i] = 1;
              squash[i] = Math.max(squash[i], 0.18);
            } else if (yUp >= 0.53) {
              // Hydrostatic funnel feed toward throat
              fy[i] += gy * 0.35;
            }
          } else if (leaderIdx !== -1 && yUp > 0.46 && yUp < 0.61 && Math.abs(px[i]) < 0.14) {
            // Hold waiting droplets slightly above throat lip (yUp ~ 0.545) while leader pinches off!
            const leaderYUp = upSign * py[leaderIdx];
            if (leaderYUp < 0.535) {
              fy[i] -= gy * 1.06;
              if (yUp < 0.535) {
                fy[i] += upSign * (0.535 - yUp) * 28.0;
              }
            }
          }

          // Smooth guidance through the bottom drain orifice so droplets never linger on the bottom collar
          if (yUp < -0.42 && yUp > -0.53 && Math.abs(px[i]) < 0.12) {
            fx[i] += -12.0 * px[i];
            fy[i] += gy * 0.35;
          }

          // Detect clean pinch-off transition exiting the active upper throat
          if (yUp > 0.505) {
            throatPassed[i] = 1;
          } else if (throatPassed[i] === 1 && yUp < 0.415) {
            throatPassed[i] = 0;
            axisX[i] = 0;
            axisY[i] = 1;
            squashVel[i] += 1.9; // Surface-tension snap recoil after pinch-off!
            if (emitEvents && onDropEvent) {
              onDropEvent('pinch', rad[i], 0.85);
            }
          }

          // Detect tranquil entry into bottom reservoir pool
          if (yUp < -0.535) {
            if (inPool[i] === 0) {
              inPool[i] = 1;
              if (emitEvents && onDropEvent && spd > 0.14) {
                onDropEvent('pool', rad[i], Math.min(1.0, spd * 1.4));
              }
            }
          } else if (yUp > -0.45) {
            inPool[i] = 0;
          }
        }
      }

      // Pairwise incompressible core repulsion + same-phase surface-tension cohesion (pinch-off neck & ramp coalescence)
      for (let i = 0; i < DROP_COUNT - 1; i++) {
        for (let j = i + 1; j < DROP_COUNT; j++) {
          const dx = px[j] - px[i];
          const dy = py[j] - py[i];
          const dz = pz[j] - pz[i];
          const rSum = rad[i] + rad[j];
          const same = phase[i] === phase[j];
          const cutoff = same ? rSum * 1.34 : rSum * 1.05;
          if (Math.abs(dx) > cutoff || Math.abs(dy) > cutoff) continue;

          const d2 = dx * dx + dy * dy + dz * dz;
          if (d2 >= cutoff * cutoff || d2 < 1e-12) continue;
          const d = Math.sqrt(d2);
          const nx = dx / d;
          const ny = dy / d;
          const nz = dz / d;

          const relVx = vx[j] - vx[i];
          const relVy = vy[j] - vy[i];
          const relVz = vz[j] - vz[i];
          const relVn = relVx * nx + relVy * ny + relVz * nz;

          if (same) {
            // Smooth liquid fusion: in pools eq = 0.72 * rSum fuses neighbors into a seamless pillowy oil layer;
            // on ramps eq = 0.78 * rSum fuses touching pairs into a single plump oval macro-droplet!
            const inMidZone = Math.abs(py[i]) < 0.44 && Math.abs(py[j]) < 0.44;
            const eq = inMidZone ? rSum * 0.78 : rSum * 0.72;
            const cohStrength = inMidZone ? 0.95 : 0.42;
            let force = 0;
            if (d < eq) {
              const pen = eq - d;
              force = -195.0 * pen + 6.2 * relVn;
            } else {
              const u = (d - eq) / (cutoff - eq);
              const bridge = 4.0 * u * (1.0 - u);
              force = cohStrength * bridge + 1.4 * (1.0 - u) * relVn;
            }
            fx[i] += force * nx;
            fy[i] += force * ny;
            fz[i] += force * nz * 0.5;
            fx[j] -= force * nx;
            fy[j] -= force * ny;
            fz[j] -= force * nz * 0.5;
          } else {
            // Immiscible cross-phase soft interfacial cushion (Amber vs Sapphire never mix!)
            const eq = rSum * 1.03;
            const pen = eq - d;
            if (pen > 0) {
              const force = -230.0 * pen + 4.5 * Math.min(0, relVn);
              fx[i] += force * nx;
              fy[i] += force * ny;
              fz[i] += force * nz * 0.5;
              fx[j] -= force * nx;
              fy[j] -= force * ny;
              fz[j] -= force * nz * 0.5;
            }
          }
        }
      }

      // Semi-implicit Euler integration + obstacle & boundary resolution + squash/stretch oscillator
      for (let i = 0; i < DROP_COUNT; i++) {
        vx[i] += fx[i] * h;
        vy[i] += fy[i] * h;
        vz[i] += fz[i] * h;

        // Clamp max speed for unconditional numerical stability across chaotic flips
        const v2 = vx[i] * vx[i] + vy[i] * vy[i] + vz[i] * vz[i];
        if (v2 > 9.0) {
          const inv = 3.0 / Math.sqrt(v2);
          vx[i] *= inv;
          vy[i] *= inv;
          vz[i] *= inv;
        }

        px[i] += vx[i] * h;
        py[i] += vy[i] * h;
        pz[i] += vz[i] * h;

        collideInternalAcrylic(i, emitEvents);

        // Update volume-preserving squash & stretch oscillator + free-fall teardrop elongation
        const spd = Math.hypot(vx[i], vy[i]);
        let targetSq = 0;
        if (spd > 0.22 && Math.abs(squash[i]) < 0.08) {
          // Gently align stretch axis with free-fall velocity vector
          const invS = 1 / spd;
          axisX[i] = axisX[i] * 0.85 + (vx[i] * invS) * 0.15;
          axisY[i] = axisY[i] * 0.85 + (vy[i] * invS) * 0.15;
          const al = Math.hypot(axisX[i], axisY[i]) || 1;
          axisX[i] /= al;
          axisY[i] /= al;
          targetSq = Math.min(0.20, (spd - 0.20) * 0.34);
        }
        const sqAcc = -340.0 * (squash[i] - targetSq) - 16.5 * squashVel[i];
        squashVel[i] += sqAcc * h;
        squash[i] = clamp(squash[i] + squashVel[i] * h, -0.28, 0.32);
      }

      enforceChamberBounds();
      void gMag;
    }

    function step(rawDt, emitEvents = true) {
      if (!Number.isFinite(rawDt) || rawDt <= 0) return;
      // Clamp large background tab jumps safely (R020/KNOWLEDGE-TIMER-RHYTHM)
      const dt = Math.min(rawDt, 0.05);
      simTime += dt;

      // 1. Rotational inertia of the heavy PMMA acrylic block
      const targetAngle = flipTurns * Math.PI + (isDraggingFlip ? dragAngleOffset : 0);
      if (isDraggingFlip) {
        const diff = targetAngle - flipAngle;
        flipOmega = diff / Math.max(dt, 1 / 120);
        flipAngle += diff * Math.min(1, dt * 24.0);
      } else {
        const rotK = 74.0;
        const rotC = 14.8;
        const subR = 4;
        const hr = dt / subR;
        for (let r = 0; r < subR; r++) {
          const alpha = -rotK * (flipAngle - targetAngle) - rotC * flipOmega;
          flipOmega += alpha * hr;
          flipAngle += flipOmega * hr;
        }
        if (Math.abs(flipAngle - targetAngle) < 0.0004 && Math.abs(flipOmega) < 0.001) {
          flipAngle = targetAngle;
          flipOmega = 0;
        }
      }

      // Decay tactile tap/poke slosh impulse
      const sloshDecay = Math.exp(-dt * 9.0);
      sloshX *= sloshDecay;
      sloshY *= sloshDecay;
      sloshZ *= sloshDecay;

      // 2. Compute continuous 3D gravity vector in Block Local Space: g_local = R^T * g_world
      const pose = computeBlockPose();
      const G_MAG = 2.45;
      const gwx = sloshX;
      const gwy = -G_MAG + sloshY;
      const gwz = sloshZ;

      const gx = pose.r00 * gwx + pose.r10 * gwy + pose.r20 * gwz;
      const gy = pose.r01 * gwx + pose.r11 * gwy + pose.r21 * gwz;
      const gz = pose.r02 * gwx + pose.r12 * gwy + pose.r22 * gwz;

      // 3. Fluid substeps (~240 Hz)
      const substeps = Math.max(3, Math.ceil(dt / 0.0042));
      const h = dt / substeps;
      for (let s = 0; s < substeps; s++) {
        substep(h, gx, gy, gz, emitEvents);
      }

      // 4. Evaluate tranquil sleep condition (all 28 droplets pooled in bottom basin & block upright at rest)
      const blockAtRest = !isDraggingFlip &&
        Math.abs(flipAngle - flipTurns * Math.PI) < 0.001 &&
        Math.abs(flipOmega) < 0.002 &&
        Math.hypot(sloshX, sloshY) < 0.01;
      if (blockAtRest) {
        const downSign = (flipTurns % 2 === 0) ? -1 : 1; // local Y direction of bottom basin
        let allInBottom = true;
        let maxSpeed2 = 0;
        for (let i = 0; i < DROP_COUNT; i++) {
          if (downSign * py[i] < 0.50) { // must have passed below bottom waist (downSign * y > 0.50)
            allInBottom = false;
            break;
          }
          const s2 = vx[i] * vx[i] + vy[i] * vy[i] + vz[i] * vz[i];
          if (s2 > maxSpeed2) maxSpeed2 = s2;
        }
        if (allInBottom && maxSpeed2 < 0.00025) {
          settledFrames++;
          if (settledFrames > 45) {
            isSettled = true;
            vx.fill(0);
            vy.fill(0);
            vz.fill(0);
            squash.fill(0);
            squashVel.fill(0);
          }
        } else {
          settledFrames = 0;
          isSettled = false;
        }
      } else {
        settledFrames = 0;
        isSettled = false;
      }
    }

    function triggerFlip(direction = 1) {
      const dir = direction >= 0 ? 1 : -1;
      flipTurns += dir;
      isDraggingFlip = false;
      dragAngleOffset = 0;
      settledFrames = 0;
      isSettled = false;
    }

    function beginFlipDrag() {
      isDraggingFlip = true;
      dragAngleOffset = 0;
      settledFrames = 0;
      isSettled = false;
    }

    function updateFlipDrag(angleDelta) {
      if (!isDraggingFlip) return;
      dragAngleOffset = clamp(angleDelta, -Math.PI * 1.05, Math.PI * 1.05);
      settledFrames = 0;
      isSettled = false;
    }

    function endFlipDrag(velocityHint = 0) {
      if (!isDraggingFlip) return false;
      const effective = dragAngleOffset + velocityHint * 0.14;
      isDraggingFlip = false;
      let flipped = false;
      if (effective > Math.PI * 0.24) {
        flipTurns += 1;
        flipped = true;
      } else if (effective < -Math.PI * 0.24) {
        flipTurns -= 1;
        flipped = true;
      }
      dragAngleOffset = 0;
      settledFrames = 0;
      isSettled = false;
      return flipped;
    }

    function pokeSlosh(impulseX, impulseY) {
      sloshX = clamp(sloshX + impulseX, -2.4, 2.4);
      sloshY = clamp(sloshY + impulseY, -2.0, 2.0);
      settledFrames = 0;
      isSettled = false;
    }

    function totalVolume() {
      let v = 0;
      for (let i = 0; i < DROP_COUNT; i++) {
        // Account for ellipsoid determinant (1+s) * (1/sqrt(1+s))^2 === 1
        const s = squash[i];
        const scalePar = 1 + s;
        const scalePerp = 1 / Math.sqrt(scalePar);
        const det = scalePar * scalePerp * scalePerp;
        v += (4 / 3) * Math.PI * rad[i] * rad[i] * rad[i] * det;
      }
      return v;
    }

    // Initialize reservoir & pre-warm ~7.0s so opening first frame shows rich top pool + droplets across all 3 ramps!
    resetReservoirAtTop();
    if (options.prewarm !== false) {
      for (let k = 0; k < 420; k++) {
        step(1 / 60, false);
      }
    }

    return {
      DROP_COUNT,
      BX, BY, BZ, CX, CY, CZ,
      px, py, pz, vx, vy, vz, rad, mass, phase,
      squash, axisX, axisY,
      initialVolume,
      totalVolume,
      step,
      resetReservoirAtTop,
      computeBlockPose,
      triggerFlip,
      beginFlipDrag,
      updateFlipDrag,
      endFlipDrag,
      pokeSlosh,
      get flipTurns() { return flipTurns; },
      get flipAngle() { return flipAngle; },
      get flipOmega() { return flipOmega; },
      get isDraggingFlip() { return isDraggingFlip; },
      get isSettled() { return isSettled; },
      get simTime() { return simTime; }
    };
  }

  // Export cleanly for Node deterministic state-test.mjs without touching DOM
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { createLiquidSim, RAMPS, OIL_THEMES };
  }
  if (typeof document === 'undefined') return;

  // =========================================================================
  // Browser UI, Audio, WakeLock, Pointer Gestures & WebGL 2 Studio Raymarcher
  // =========================================================================
  const el = id => document.getElementById(id);
  const langStorageKey = 'oil-drop.language';
  const soundStorageKey = 'oil-drop.sound';
  const themeStorageKey = 'oil-drop.theme';

  const stage = el('stage');
  let __swGLCache = null;
  let __swPaceId = 0;
  function __isSwGL() {
    if (__swGLCache !== null) return __swGLCache;
    try {
      const c = document.createElement('canvas');
      const g = c.getContext('webgl2') || c.getContext('webgl');
      if (!g) { __swGLCache = true; return true; }
      const dbg = g.getExtension('WEBGL_debug_renderer_info');
      const r = String((dbg && g.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) || g.getParameter(g.RENDERER) || '');
      const lose = g.getExtension('WEBGL_lose_context');
      if (lose) lose.loseContext();
      __swGLCache = /swiftshader|subzero|llvmpipe|software|basic render|warp/i.test(r);
    } catch { __swGLCache = false; }
    return __swGLCache;
  }
  function __scheduleNextTick(fn) {
    if (__isSwGL()) {
      if (!__swPaceId) {
        __swPaceId = setTimeout(() => {
          __swPaceId = 0;
          if (!document.hidden && document.visibilityState !== 'hidden' && !rafId) rafId = requestAnimationFrame(fn);
        }, 28);
      }
      return 0;
    }
    return requestAnimationFrame(fn);
  }
  const chrome = el('chrome');
  const language = el('language');
  const dialog = el('helpDialog');
  const toast = el('toast');
  const flipBtn = el('flipBtn');
  const themeAmberBlueBtn = el('themeAmberBlue');
  const themeEmeraldBtn = el('themeEmerald');
  const themeRubyBtn = el('themeRuby');
  const soundBtn = el('soundBtn');
  const soundState = el('soundState');
  const soundWave1 = el('soundWave1');
  const soundWave2 = el('soundWave2');
  const soundSlash = el('soundSlash');
  const fullscreenBtn = el('fullscreenBtn');
  const fullscreenLabel = el('fullscreenLabel');
  const shareBtn = el('share');

  const activePointers = new Map();

  // --- Top-Layer Toast (R098 / R193) ---
  let toastTimer = 0;
  function showToast(message, durationMs = 1800) {
    if (!toast) return;
    clearTimeout(toastTimer);
    toast.textContent = String(message ?? '');
    if (typeof toast.showPopover === 'function') {
      try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
      try { toast.showPopover(); } catch {}
    }
    toast.classList.add('show');
    toastTimer = setTimeout(() => {
      toast.classList.remove('show');
      if (typeof toast.hidePopover === 'function') {
        try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
      }
    }, durationMs);
  }

  // --- Preferences & Language (R233 / R042 / R100) ---
  let choice = matchLanguage(new URLSearchParams(location.search).get('lang'));
  if (!choice) {
    try { choice = matchLanguage(localStorage.getItem(langStorageKey)); } catch {}
  }

  let soundEnabled = true;
  try {
    const savedSound = localStorage.getItem(soundStorageKey);
    if (savedSound === '0') soundEnabled = false;
    else if (savedSound === '1') soundEnabled = true;
  } catch {}

  let currentThemeKey = 'amberBlue';
  try {
    const savedTheme = localStorage.getItem(themeStorageKey);
    if (savedTheme && Object.hasOwn(OIL_THEMES, savedTheme)) {
      currentThemeKey = savedTheme;
    }
  } catch {}

  const verText = typeof RELEASE === 'string' ? RELEASE : 'v001';
  el('version').textContent = verText;
  const dialogVersion = el('dialogVersion');
  if (dialogVersion) dialogVersion.textContent = verText;

  language.add(new Option('', 'auto'));
  for (const [code, text] of Object.entries(messages)) {
    language.add(new Option(text.name, code));
  }

  function currentLang() {
    return choice || detectLanguage(navigator.languages, navigator.language);
  }

  function isFullscreenActive() {
    return Boolean(document.fullscreenElement || document.webkitFullscreenElement);
  }

  function syncThemeUI() {
    const mapping = [
      ['amberBlue', themeAmberBlueBtn],
      ['emerald', themeEmeraldBtn],
      ['ruby', themeRubyBtn]
    ];
    for (const [key, btn] of mapping) {
      if (btn) btn.setAttribute('aria-pressed', currentThemeKey === key ? 'true' : 'false');
    }
  }

  function syncSoundUI() {
    const t = messages[currentLang()] || messages.en;
    soundBtn.setAttribute('aria-pressed', soundEnabled ? 'true' : 'false');
    soundState.dataset.text = soundEnabled ? 'soundOn' : 'soundOff';
    soundState.textContent = soundEnabled ? t.soundOn : t.soundOff;
    if (soundWave1) soundWave1.toggleAttribute('hidden', !soundEnabled);
    if (soundWave2) soundWave2.toggleAttribute('hidden', !soundEnabled);
    if (soundSlash) soundSlash.toggleAttribute('hidden', soundEnabled);
  }

  function syncFullscreenUI() {
    if (!fullscreenBtn) return;
    const supported = Boolean(document.fullscreenEnabled || document.webkitFullscreenEnabled);
    fullscreenBtn.hidden = !supported;
    if (!supported) return;
    const t = messages[currentLang()] || messages.en;
    const active = isFullscreenActive();
    fullscreenLabel.dataset.text = active ? 'fullscreenExit' : 'fullscreenEnter';
    fullscreenLabel.textContent = active ? t.fullscreenExit : t.fullscreenEnter;
  }

  let backdrop = null;

  function translate() {
    const code = currentLang();
    const t = messages[code] || messages.en;
    document.documentElement.lang = code;
    document.documentElement.dir = code === 'ar' ? 'rtl' : 'ltr';
    document.title = t.title;
    language.options[0].textContent = t.auto;
    language.value = choice || 'auto';
    for (const id of ['language', 'help', 'close']) {
      const node = el(id);
      if (node && t[id]) node.setAttribute('aria-label', t[id]);
    }
    if (stage && t.stageAria) stage.setAttribute('aria-label', t.stageAria);
    for (const node of document.querySelectorAll('[data-text]')) {
      const key = node.dataset.text;
      if (t[key]) node.textContent = t[key];
    }
    syncThemeUI();
    syncSoundUI();
    syncFullscreenUI();
    if (backdrop && typeof backdrop.translate === 'function') backdrop.translate();
    const moreApps = el('moreApps');
    if (moreApps) moreApps.setAttribute('aria-label', t.moreAppsAria);
    const fb = el('feedback');
    if (fb) {
      const params = new URLSearchParams({ app: 'oil-drop', v: verText, lang: code });
      fb.setAttribute('href', 'https://peterkuo.github.io/webApps/feedback/?' + params.toString());
    }
  }

  language.onchange = () => {
    choice = matchLanguage(language.value);
    try {
      if (choice) localStorage.setItem(langStorageKey, choice);
      else localStorage.removeItem(langStorageKey);
    } catch {}
    if (location.protocol !== 'file:') {
      const url = new URL(location.href);
      url.searchParams.delete('lang');
      history.replaceState(null, '', url);
    }
    translate();
  };
  window.addEventListener('languagechange', () => { if (!choice) translate(); });

  // --- Immersive Auto-Fade Chrome (Creator Approved + R243/R244 Accessible) ---
  let chromeTimer = 0;
  function canAutoHideChrome() {
    if (dialog && dialog.open) return false;
    if (chrome && chrome.contains(document.activeElement)) return false;
    return true;
  }
  function hideChrome() {
    clearTimeout(chromeTimer);
    if (backdrop && backdrop.isFraming()) {
      if (chrome && chrome.contains(document.activeElement) && typeof document.activeElement.blur === 'function') {
        document.activeElement.blur();
      }
      chrome.classList.add('is-immersive');
      return;
    }
    if (!canAutoHideChrome()) return;
    chrome.classList.add('is-immersive');
  }
  function scheduleChromeHide(delayMs = 3000) {
    clearTimeout(chromeTimer);
    chromeTimer = setTimeout(() => {
      if (canAutoHideChrome()) chrome.classList.add('is-immersive');
    }, delayMs);
  }
  let stageWakeSuppressUntil = 0;
  function wakeChrome(delayMs = 3200) {
    if (backdrop && backdrop.isFraming()) return;
    if (chrome.classList.contains('is-immersive')) stageWakeSuppressUntil = performance.now() + 140;
    chrome.classList.remove('is-immersive');
    scheduleChromeHide(delayMs);
  }

  chrome.addEventListener('focusin', () => {
    chrome.classList.remove('is-immersive');
    clearTimeout(chromeTimer);
  });
  chrome.addEventListener('focusout', () => {
    scheduleChromeHide(3000);
  });

  let helpOpenedByPointer = false;
  const helpBtn = el('help');
  helpBtn.addEventListener('pointerdown', () => {
    helpOpenedByPointer = true;
    helpBtn.dataset.pointerOpen = '1';
    clearTimeout(chromeTimer);
    chrome.classList.remove('is-immersive');
  });
  helpBtn.addEventListener('keydown', event => {
    if (event.key === 'Enter' || event.key === ' ') {
      helpOpenedByPointer = false;
    }
  });
  helpBtn.onclick = e => {
    if (e && e.detail > 0 && helpBtn.dataset.pointerOpen !== '1' && performance.now() < stageWakeSuppressUntil) {
      return;
    }
    delete helpBtn.dataset.pointerOpen;
    clearTimeout(chromeTimer);
    chrome.classList.remove('is-immersive');
    dialog.showModal();
  };

  dialog.addEventListener('close', () => {
    const blurInvoker = helpOpenedByPointer;
    helpOpenedByPointer = false;
    if (blurInvoker) {
      if (document.activeElement === helpBtn) helpBtn.blur();
      queueMicrotask(() => {
        if (document.activeElement === helpBtn) helpBtn.blur();
        if (!(backdrop && backdrop.isFraming())) scheduleChromeHide(2600);
      });
    }
    if (!(backdrop && backdrop.isFraming())) {
      scheduleChromeHide(2600);
    }
    requestFrame();
  });

  backdrop = typeof createRealBackdrop === 'function' ? createRealBackdrop({
    slug: 'oil-drop',
    mode: 'webgl',
    dialog,
    stageEl: stage,
    showToast,
    onChange: () => requestFrame(),
    onEnterFraming: () => hideChrome(),
    onExitFraming: () => scheduleChromeHide(2600)
  }) : null;

  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    const inside = event.clientX >= r.left && event.clientX <= r.right &&
      event.clientY >= r.top && event.clientY <= r.bottom;
    if (!inside) dialog.close();
  });

  // --- Screen WakeLock with Honest One-Time Degradation Notice (R020 / R188 / R194) ---
  let wakeLockSentinel = null;
  let wakeLockDegradedNotified = false;
  let userHasInteracted = false;

  function notifyWakeLockFallbackOnce() {
    if (wakeLockDegradedNotified || !userHasInteracted) return;
    wakeLockDegradedNotified = true;
    const t = messages[currentLang()] || messages.en;
    showToast(t.wakeLockFallback, 2400);
  }

  async function syncWakeLock(shouldHold) {
    if (!shouldHold || document.visibilityState !== 'visible') {
      releaseWakeLock();
      return;
    }
    if (wakeLockSentinel && !wakeLockSentinel.released) return;
    if (!('wakeLock' in navigator) || !navigator.wakeLock) {
      notifyWakeLockFallbackOnce();
      return;
    }
    try {
      const sentinel = await navigator.wakeLock.request('screen');
      wakeLockSentinel = sentinel;
      sentinel.addEventListener('release', () => {
        if (wakeLockSentinel === sentinel) wakeLockSentinel = null;
      });
    } catch (err) {
      void err;
      wakeLockSentinel = null;
      notifyWakeLockFallbackOnce();
    }
  }

  function releaseWakeLock() {
    if (!wakeLockSentinel) return;
    const s = wakeLockSentinel;
    wakeLockSentinel = null;
    try { s.release().catch(() => {}); } catch {}
  }

  // --- Procedural Web Audio Healing Water-Droplet Resonance (R192 / R194) ---
  let audioCtx = null;
  let audioUnlocked = false;
  let audioSuspendTimer = 0;
  let lastDropSoundMs = -200;

  function ensureAudioUnlocked() {
    audioUnlocked = true;
    if (!soundEnabled) return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!audioCtx) {
      try { audioCtx = new AudioCtx(); } catch { return null; }
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    scheduleAudioIdleSuspend();
    return audioCtx;
  }

  function scheduleAudioIdleSuspend() {
    clearTimeout(audioSuspendTimer);
    audioSuspendTimer = setTimeout(() => {
      if (!audioCtx || audioCtx.state !== 'running') return;
      if (activePointers.size === 0 && sim.isSettled) {
        audioCtx.suspend().catch(() => {});
      } else {
        scheduleAudioIdleSuspend();
      }
    }, 1800);
  }

  // Synthesize gentle upward-sweeping Minnaert micro-bubble / droplet chime (f0 -> 1.45 * f0)
  function playDropletResonance(kind, dropRadius, intensity = 0.7) {
    if (!soundEnabled || !audioUnlocked) return;
    const nowPerf = performance.now();
    const minGap = kind === 'ramp' ? 130 : 85;
    if (nowPerf - lastDropSoundMs < minGap) return;

    const ctx = ensureAudioUnlocked();
    if (!ctx || ctx.state !== 'running') return;
    lastDropSoundMs = nowPerf;

    const sizeNorm = clamp((dropRadius - 0.043) / 0.006, 0, 1);
    const baseF0 = (kind === 'pinch' ? 540 : kind === 'pool' ? 455 : 620) - sizeNorm * 95;
    const jitter = 0.97 + ((Math.round(nowPerf) % 13) / 13) * 0.06;
    const f0 = baseF0 * jitter;
    const f1 = f0 * (kind === 'ramp' ? 1.28 : 1.45);
    const dur = kind === 'ramp' ? 0.058 : 0.088;
    const peakGain = clamp((kind === 'ramp' ? 0.042 : 0.085) * (0.55 + 0.45 * intensity), 0.012, 0.12);

    try {
      const t0 = ctx.currentTime + 0.003;
      const osc = ctx.createOscillator();
      const sub = ctx.createOscillator();
      const gain = ctx.createGain();
      const subGain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(f0, t0);
      osc.frequency.exponentialRampToValueAtTime(f1, t0 + dur * 0.72);

      sub.type = 'sine';
      sub.frequency.setValueAtTime(f0 * 1.98, t0);
      sub.frequency.exponentialRampToValueAtTime(f1 * 1.85, t0 + dur * 0.55);

      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(peakGain, t0 + 0.007);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

      subGain.gain.setValueAtTime(peakGain * 0.14, t0);
      subGain.gain.exponentialRampToValueAtTime(0.00008, t0 + dur * 0.62);

      osc.connect(gain);
      sub.connect(subGain);
      subGain.connect(gain);
      gain.connect(ctx.destination);

      osc.start(t0);
      sub.start(t0);
      osc.stop(t0 + dur + 0.015);
      sub.stop(t0 + dur + 0.015);
    } catch {}
  }

  // --- Instantiate Live Physics Simulation ---
  const sim = createLiquidSim({
    prewarm: true,
    onDropEvent(kind, radius, intensity) {
      playDropletResonance(kind, radius, intensity);
    }
  });

  // Guard PWA live reload while user is actively turning, dragging, or framing the backdrop
  globalThis.webAppCanReload = () =>
    activePointers.size === 0 && !sim.isDraggingFlip && Math.abs(sim.flipOmega) < 0.02 && !(backdrop && backdrop.isFraming());

  function setOilTheme(key) {
    if (!Object.hasOwn(OIL_THEMES, key)) return;
    currentThemeKey = key;
    try { localStorage.setItem(themeStorageKey, key); } catch {}
    syncThemeUI();
    drawScene();
    requestFrame();
  }

  function performFlip(dir = 1, announce = false) {
    userHasInteracted = true;
    ensureAudioUnlocked();
    sim.triggerFlip(dir);
    playDropletResonance('pool', 0.047, 0.75);
    syncWakeLock(true);
    if (announce) {
      const t = messages[currentLang()] || messages.en;
      showToast(t.flipToast, 1400);
    }
    requestFrame();
  }

  if (flipBtn) {
    flipBtn.onclick = () => {
      if (dialog && dialog.open) dialog.close();
      if (document.activeElement && typeof document.activeElement.blur === 'function') {
        document.activeElement.blur();
      }
      hideChrome();
      performFlip(1, false);
    };
  }
  if (themeAmberBlueBtn) themeAmberBlueBtn.onclick = () => setOilTheme('amberBlue');
  if (themeEmeraldBtn) themeEmeraldBtn.onclick = () => setOilTheme('emerald');
  if (themeRubyBtn) themeRubyBtn.onclick = () => setOilTheme('ruby');

  soundBtn.onclick = () => {
    userHasInteracted = true;
    soundEnabled = !soundEnabled;
    try { localStorage.setItem(soundStorageKey, soundEnabled ? '1' : '0'); } catch {}
    syncSoundUI();
    const t = messages[currentLang()] || messages.en;
    if (soundEnabled) {
      const ctx = ensureAudioUnlocked();
      if (ctx) {
        lastDropSoundMs = -200;
        if (ctx.state === 'running') playDropletResonance('pinch', 0.046, 0.9);
        else ctx.resume().then(() => { lastDropSoundMs = -200; playDropletResonance('pinch', 0.046, 0.9); }).catch(() => {});
      }
      showToast(t.soundToastOn);
    } else {
      if (audioCtx && audioCtx.state === 'running') {
        audioCtx.suspend().catch(() => {});
      }
      showToast(t.soundToastOff);
    }
  };

  if (fullscreenBtn) {
    syncFullscreenUI();
    fullscreenBtn.onclick = async () => {
      try {
        if (isFullscreenActive()) {
          if (document.exitFullscreen) await document.exitFullscreen();
          else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
        } else {
          const root = document.documentElement;
          if (root.requestFullscreen) await root.requestFullscreen();
          else if (root.webkitRequestFullscreen) root.webkitRequestFullscreen();
        }
      } catch {}
      syncFullscreenUI();
    };
    document.addEventListener('fullscreenchange', syncFullscreenUI);
    document.addEventListener('webkitfullscreenchange', syncFullscreenUI);
  }

  // Fallback copy helper for file:// offline single-file mode (R151 / R189)
  function legacyCopyText(text) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    ta.style.pointerEvents = 'none';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    ta.remove();
    return ok;
  }

  if (shareBtn) {
    shareBtn.onclick = async () => {
      const t = messages[currentLang()] || messages.en;
      const url = /^https?:$/.test(location.protocol) ? location.origin + location.pathname : '';
      const title = t.title || document.title;
      const text = t.shareText || title;
      const summary = url ? `${text} ${url}` : text;
      if (typeof navigator.share === 'function') {
        try {
          await navigator.share(url ? { title, text, url } : { title, text });
          return;
        } catch (err) {
          if (err && err.name === 'AbortError') return;
        }
      }
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        try {
          await navigator.clipboard.writeText(summary);
          showToast(t.shareCopied);
          return;
        } catch {}
      }
      if (legacyCopyText(summary)) {
        showToast(t.shareCopied);
      } else {
        showToast(t.shareFailed);
      }
    };
  }

  // --- Camera Framing (Fits Portrait 390x844, Desktop 1280x800, Landscape 844x390 cleanly) ---
  let viewWidth = 1;
  let viewHeight = 1;
  let pixelRatio = 1;
  const cam = {
    pos: [0, 0.14, 3.85],
    target: [0, -0.02, 0],
    right: [1, 0, 0],
    up: [0, 1, 0],
    fwd: [0, 0, -1],
    tanHalfFov: Math.tan((28 * Math.PI) / 180)
  };

  function updateCamera() {
    const aspect = Math.max(0.32, viewWidth / Math.max(1, viewHeight));
    const fovRad = (28 * Math.PI) / 180;
    const tanHalfV = Math.tan(fovRad * 0.5);
    const tanHalfH = tanHalfV * aspect;

    // During a 180° flip, block diagonal + lift spans width ~2.08 and height ~2.34
    const minWorldH = 2.42;
    const minWorldW = 1.98;
    const distV = (minWorldH * 0.5) / tanHalfV;
    const distH = (minWorldW * 0.5) / tanHalfH;
    const dist = Math.max(distV, distH);

    cam.tanHalfFov = tanHalfV;
    cam.target = [0, -0.01, 0];
    cam.pos = [0, 0.11 * (dist / 4.2), dist];

    const fx = cam.target[0] - cam.pos[0];
    const fy = cam.target[1] - cam.pos[1];
    const fz = cam.target[2] - cam.pos[2];
    const fl = Math.hypot(fx, fy, fz) || 1;
    cam.fwd = [fx / fl, fy / fl, fz / fl];

    // right = normalize(cross(fwd, [0, 1, 0]))
    const rx = -cam.fwd[2];
    const ry = 0;
    const rz = cam.fwd[0];
    const rl = Math.hypot(rx, ry, rz) || 1;
    cam.right = [rx / rl, ry / rl, rz / rl];

    // up = cross(right, fwd)
    cam.up = [
      cam.right[1] * cam.fwd[2] - cam.right[2] * cam.fwd[1],
      cam.right[2] * cam.fwd[0] - cam.right[0] * cam.fwd[2],
      cam.right[0] * cam.fwd[1] - cam.right[1] * cam.fwd[0]
    ];
  }

  function worldToScreen(wx, wy, wz) {
    const dx = wx - cam.pos[0];
    const dy = wy - cam.pos[1];
    const dz = wz - cam.pos[2];
    const zc = dx * cam.fwd[0] + dy * cam.fwd[1] + dz * cam.fwd[2];
    const xc = dx * cam.right[0] + dy * cam.right[1] + dz * cam.right[2];
    const yc = dx * cam.up[0] + dy * cam.up[1] + dz * cam.up[2];
    const scale = (viewHeight * 0.5) / (Math.max(0.2, zc) * cam.tanHalfFov);
    return [viewWidth * 0.5 + xc * scale, viewHeight * 0.5 - yc * scale, scale];
  }

  function isPointOnAcrylicBlock(clientX, clientY) {
    const rect = stage.getBoundingClientRect();
    const [ox, oy] = backdrop ? backdrop.toObjectClient(clientX, clientY, rect) : [clientX, clientY];
    const px = ox - rect.left;
    const py = oy - rect.top;
    const pose = sim.computeBlockPose();
    const [cx, cy, scale] = worldToScreen(0, pose.liftY, 0);
    // Generous screen hit bounds around rotated acrylic block
    const rotA = Math.abs(Math.sin(sim.flipAngle));
    const halfW = ((1 - rotA) * BX + rotA * BY + 0.10) * scale;
    const halfH = ((1 - rotA) * BY + rotA * BX + 0.10) * scale;
    return Math.abs(px - cx) <= halfW && Math.abs(py - cy) <= halfH;
  }

  // --- Pointer & Keyboard Interaction (Drag to 180° Flip, Double-Tap Flip, Tap Ripple, Empty Tap Chrome) ---
  let lastBlockTapMs = -1000;
  let lastBlockTapX = 0;
  let lastBlockTapY = 0;

  stage.addEventListener('pointerdown', event => {
    if (backdrop && backdrop.isFraming()) return;
    if (event.button !== undefined && event.button !== 0) return;
    userHasInteracted = true;
    ensureAudioUnlocked();
    syncWakeLock(true);

    const rect = stage.getBoundingClientRect();
    const [ox, oy] = backdrop ? backdrop.toObjectClient(event.clientX, event.clientY, rect) : [event.clientX, event.clientY];
    const onBlock = isPointOnAcrylicBlock(event.clientX, event.clientY);
    if (onBlock && activePointers.size === 0) {
      event.preventDefault();
      try { stage.setPointerCapture(event.pointerId); } catch {}
      const [cx] = worldToScreen(0, 0, 0);
      // Natural torque sign: upward swipe on right side (or center) turns CCW (+), downward turns CW (-);
      // on left side horizontal torque feels natural too, while pure vertical swipe always feels consistent!
      const sideSign = ((ox - rect.left) - cx) < -28 ? -1 : 1;
      activePointers.set(event.pointerId, {
        onBlock: true,
        sideSign,
        startX: event.clientX,
        startY: event.clientY,
        startObjX: ox,
        startObjY: oy,
        lastY: event.clientY,
        lastMs: performance.now(),
        velY: 0,
        moved: false,
        dragStarted: false,
        downAt: performance.now()
      });
    } else {
      activePointers.set(event.pointerId, {
        onBlock: false,
        startX: event.clientX,
        startY: event.clientY,
        startObjX: ox,
        startObjY: oy,
        moved: false,
        downAt: performance.now()
      });
    }
  });

  stage.addEventListener('pointermove', event => {
    if (backdrop && backdrop.isFraming()) return;
    if (event.pointerType === 'mouse' && activePointers.size === 0 && event.clientY < 68) {
      wakeChrome(3200);
    }
    const p = activePointers.get(event.pointerId);
    if (!p) return;

    const dx = event.clientX - p.startX;
    const dy = event.clientY - p.startY;
    const dist = Math.hypot(dx, dy);
    if (dist > 8) p.moved = true;

    if (p.onBlock && p.moved) {
      if (!p.dragStarted) {
        p.dragStarted = true;
        sim.beginFlipDrag();
        stage.classList.add('is-dragging');
        hideChrome();
      }
      const now = performance.now();
      const dtMs = Math.max(4, now - p.lastMs);
      const instVy = (event.clientY - p.lastY) / (dtMs * 0.001);
      p.velY = p.velY * 0.65 + instVy * 0.35;
      p.lastY = event.clientY;
      p.lastMs = now;

      const rect = stage.getBoundingClientRect();
      const [ox, oy] = backdrop ? backdrop.toObjectClient(event.clientX, event.clientY, rect) : [event.clientX, event.clientY];
      const objDx = ox - p.startObjX;
      const objDy = oy - p.startObjY;
      const effDx = Math.abs(objDx) > Math.abs(dx) ? objDx : dx;
      const effDy = Math.abs(objDy) > Math.abs(dy) ? objDy : dy;

      // Full 180° flip across ~210px vertical drag
      const dragNorm = (-effDy * p.sideSign + effDx * 0.35) / Math.min(240, Math.max(150, viewHeight * 0.28));
      sim.updateFlipDrag(dragNorm * Math.PI);
      requestFrame();
    }
  });

  function finishPointer(event, cancelled = false) {
    const p = activePointers.get(event.pointerId);
    if (!p) return;
    activePointers.delete(event.pointerId);

    if (p.onBlock) {
      if (p.dragStarted) {
        stage.classList.remove('is-dragging');
        const angVelHint = (-p.velY * p.sideSign) / Math.max(160, viewHeight * 0.28) * Math.PI;
        const flipped = sim.endFlipDrag(cancelled ? 0 : angVelHint);
        if (flipped) playDropletResonance('pool', 0.047, 0.72);
        requestFrame();
      } else if (!cancelled && performance.now() - p.downAt < 360) {
        const now = performance.now();
        if (now - lastBlockTapMs < 360 && Math.hypot(event.clientX - lastBlockTapX, event.clientY - lastBlockTapY) < 42) {
          // Double-tap on the acrylic block smoothly flips it 180°!
          lastBlockTapMs = -1000;
          hideChrome();
          performFlip(1, false);
        } else {
          // Gentle single tap / poke on the acrylic block creates a subtle liquid slosh ripple!
          lastBlockTapMs = now;
          lastBlockTapX = event.clientX;
          lastBlockTapY = event.clientY;
          const rect = stage.getBoundingClientRect();
          const [ox, oy] = backdrop ? backdrop.toObjectClient(event.clientX, event.clientY, rect) : [event.clientX, event.clientY];
          const [cx, cy] = worldToScreen(0, 0, 0);
          const ix = clamp(((ox - rect.left) - cx) / 120, -1, 1) * 1.15;
          const iy = clamp(-((oy - rect.top) - cy) / 180, -1, 1) * 0.75 + 0.45;
          sim.pokeSlosh(ix, iy);
          playDropletResonance('ramp', 0.045, 0.45);
          requestFrame();
        }
      }
    } else if (!cancelled && !p.moved && performance.now() - p.downAt < 360) {
      // Short tap on empty studio backdrop toggles top bar visibility
      if (chrome.classList.contains('is-immersive')) {
        wakeChrome(3500);
      } else {
        hideChrome();
      }
    }
  }

  stage.addEventListener('pointerup', event => finishPointer(event, false));
  stage.addEventListener('pointercancel', event => finishPointer(event, true));

  // Capture-phase keyboard handler wakes chrome on Tab & supports Space/F flip, 1-3 colors, M sound
  window.addEventListener('keydown', event => {
    if (backdrop && backdrop.isFraming()) return;
    if (event.key === 'Tab') {
      chrome.classList.remove('is-immersive');
      scheduleChromeHide(4500);
      return;
    }
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (dialog && dialog.open) return;

    const activeTag = document.activeElement ? document.activeElement.tagName : '';
    const inControl = activeTag === 'BUTTON' || activeTag === 'SELECT' || activeTag === 'INPUT';

    if (event.key === '?' || (event.key === '/' && event.shiftKey)) {
      event.preventDefault();
      helpOpenedByPointer = false;
      wakeChrome();
      dialog.showModal();
      return;
    }
    if (event.key === 'Escape') {
      wakeChrome(3800);
      return;
    }
    if (event.key === 'm' || event.key === 'M') {
      event.preventDefault();
      soundBtn.click();
      return;
    }
    if ((event.key === ' ' && !inControl) || event.key === 'f' || event.key === 'F') {
      event.preventDefault();
      hideChrome();
      performFlip(1, false);
      return;
    }
    if (event.key === '1' || event.key === '2' || event.key === '3') {
      event.preventDefault();
      userHasInteracted = true;
      setOilTheme(THEME_KEYS[Number(event.key) - 1]);
    }
  }, { capture: true });

  // =========================================================================
  // WebGL 2 PMMA Acrylic (IOR 1.49) & Beer-Lambert Metaball Optical Shader
  // =========================================================================
  const VERT_SRC = `#version 300 es
  const vec2 POS[3] = vec2[3](
    vec2(-1.0, -1.0),
    vec2( 3.0, -1.0),
    vec2(-1.0,  3.0)
  );
  void main() {
    gl_Position = vec4(POS[gl_VertexID], 0.0, 1.0);
  }`;

  const FRAG_SRC = `#version 300 es
  precision highp float;

  uniform vec2 uRes;
  uniform vec3 uCamPos;
  uniform vec3 uCamRight;
  uniform vec3 uCamUp;
  uniform vec3 uCamFwd;
  uniform float uTanHalfFov;

  uniform mat3 uRotInv;
  uniform mat3 uRotFwd;
  uniform vec3 uBlockPos;

  uniform vec4 uDrops[28];   // xyz = local pos, w = radius
  uniform vec4 uDeform[28];  // xy = stretch axis, z = squash, w = phase (0 or 1)
  uniform vec3 uAabbA0;
  uniform vec3 uAabbA1;
  uniform vec3 uAabbB0;
  uniform vec3 uAabbB1;

  uniform vec3 uAbsA;
  uniform vec3 uGlowA;
  uniform vec3 uAbsB;
  uniform vec3 uGlowB;
  uniform int uHasBg;
  uniform sampler2D uBgSharp;
  uniform sampler2D uBgBlur;
  uniform float uBgBlurAmt;
  uniform vec4 uBgUv;
  uniform vec4 uObjTrans;
  uniform vec3 uEnvAvg;
  uniform vec3 uEnvTop;
  uniform vec3 uEnvBot;

  out vec4 fragColor;

  const float BX = 0.47;
  const float BY = 0.94;
  const float BZ = 0.21;
  const float B_RAD = 0.044;
  const float Y_DESK = -0.948;

  const float CX = 0.36;
  const float CY = 0.83;
  const float CZ = 0.13;
  const float C_RAD = 0.036;

  const float IOR_PMMA = 1.49;
  const float K_SMIN = 0.048;

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  vec2 rayAABB(vec3 ro, vec3 rd, vec3 bmin, vec3 bmax) {
    vec3 invD = 1.0 / rd;
    vec3 t0s = (bmin - ro) * invD;
    vec3 t1s = (bmax - ro) * invD;
    vec3 tsmaller = min(t0s, t1s);
    vec3 tbigger = max(t0s, t1s);
    float tmin = max(max(tsmaller.x, tsmaller.y), max(tsmaller.z, 0.0));
    float tmax = min(min(tbigger.x, tbigger.y), tbigger.z);
    return vec2(tmin, tmax);
  }

  float sdRoundBox(vec3 p, vec3 b, float r) {
    vec3 q = abs(p) - (b - vec3(r));
    return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - r;
  }

  vec3 calcOuterNormal(vec3 p) {
    const vec2 e = vec2(0.0007, 0.0);
    return normalize(vec3(
      sdRoundBox(p + e.xyy, vec3(BX, BY, BZ), B_RAD) - sdRoundBox(p - e.xyy, vec3(BX, BY, BZ), B_RAD),
      sdRoundBox(p + e.yxy, vec3(BX, BY, BZ), B_RAD) - sdRoundBox(p - e.yxy, vec3(BX, BY, BZ), B_RAD),
      sdRoundBox(p + e.yyx, vec3(BX, BY, BZ), B_RAD) - sdRoundBox(p - e.yyx, vec3(BX, BY, BZ), B_RAD)
    ));
  }

  float sdSeg2D(vec2 p, vec2 a, vec2 b) {
    vec2 pa = p - a, ba = b - a;
    float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
    return length(pa - ba * h);
  }

  float sdTri2D(vec2 p, vec2 p0, vec2 p1, vec2 p2) {
    vec2 e0 = p1 - p0, e1 = p2 - p1, e2 = p0 - p2;
    vec2 v0 = p - p0, v1 = p - p1, v2 = p - p2;
    vec2 pq0 = v0 - e0 * clamp(dot(v0, e0) / dot(e0, e0), 0.0, 1.0);
    vec2 pq1 = v1 - e1 * clamp(dot(v1, e1) / dot(e1, e1), 0.0, 1.0);
    vec2 pq2 = v2 - e2 * clamp(dot(v2, e2) / dot(e2, e2), 0.0, 1.0);
    float s = sign(e0.x * e2.y - e0.y * e2.x);
    vec2 d = min(min(
      vec2(dot(pq0, pq0), s * (v0.x * e0.y - v0.y * e0.x)),
      vec2(dot(pq1, pq1), s * (v1.x * e1.y - v1.y * e1.x))),
      vec2(dot(pq2, pq2), s * (v2.x * e2.y - v2.y * e2.x)));
    return -sqrt(d.x) * sign(d.y);
  }

  // Internal molded clear acrylic funnels + 3 symmetric stepped ramps
  float sdInternals2D(vec2 p) {
    vec2 ap = abs(p);
    float dWedge = sdTri2D(
      ap,
      vec2(0.072, 0.49),
      vec2(0.39, 0.605),
      vec2(0.39, 0.375)
    ) - 0.014;

    float r1 = sdSeg2D(p, vec2(0.120, 0.325), vec2(-0.152, 0.225)) - 0.014;
    float r2 = sdSeg2D(p, vec2(-0.232, 0.070), vec2(0.232, -0.070)) - 0.014;
    float r3 = sdSeg2D(p, vec2(-0.120, -0.325), vec2(0.152, -0.225)) - 0.014;
    return min(dWedge, min(r1, min(r2, r3)));
  }

  float smin(float a, float b, float k) {
    float h = max(k - abs(a - b), 0.0) / k;
    return min(a, b) - h * h * k * 0.25;
  }

  // Volume-preserving deformed 3D sub-droplet SDF (det = 1)
  float sdSingleDrop(vec3 p, vec4 drop, vec4 def) {
    vec3 q = p - drop.xyz;
    vec2 ax = def.xy;
    float sq = def.z;
    float scalePar = 1.0 + sq;
    float scalePerp = inversesqrt(scalePar);
    float uPar = dot(q.xy, ax) / scalePar;
    float uPerp = (q.x * (-ax.y) + q.y * ax.x) / scalePerp;
    float uZ = q.z / scalePerp;
    // Lipschitz-safe approximate ellipsoid distance
    float minScale = min(scalePar, scalePerp);
    return (length(vec3(uPar, uPerp, uZ)) - drop.w) * minScale;
  }

  float sdOilPhase(vec3 p, float targetPhase) {
    float d = 9.0;
    for (int i = 0; i < 28; i++) {
      if (abs(uDeform[i].w - targetPhase) > 0.2) continue;
      float di = sdSingleDrop(p, uDrops[i], uDeform[i]);
      d = smin(d, di, K_SMIN);
    }
    return d;
  }

  vec3 calcOilNormal(vec3 p, float targetPhase) {
    const vec2 e = vec2(0.0014, 0.0);
    return normalize(vec3(
      sdOilPhase(p + e.xyy, targetPhase) - sdOilPhase(p - e.xyy, targetPhase),
      sdOilPhase(p + e.yxy, targetPhase) - sdOilPhase(p - e.yxy, targetPhase),
      sdOilPhase(p + e.yyx, targetPhase) - sdOilPhase(p - e.yyx, targetPhase)
    ));
  }

  vec3 sampleRealBg(vec2 suv, float extraBlur) {
    vec2 iuv = clamp(suv * uBgUv.xy + uBgUv.zw, 0.001, 0.999);
    vec3 s = texture(uBgSharp, iuv).rgb;
    vec3 b = texture(uBgBlur, iuv).rgb;
    return mix(s, b, clamp(uBgBlurAmt + extraBlur, 0.0, 1.0));
  }

  vec2 rayDirToScreenUV(vec3 dirW) {
    float zc = max(0.05, dot(dirW, uCamFwd));
    vec2 pUv = vec2(
      dot(dirW, uCamRight) / (zc * uTanHalfFov),
      dot(dirW, uCamUp) / (zc * uTanHalfFov)
    );
    vec2 pObjFrag = pUv * (0.5 * max(1.0, uRes.y)) + 0.5 * uRes;
    float objScale = max(0.08, uObjTrans.z);
    return ((pObjFrag - 0.5 * uRes) * objScale + (vec2(0.5) + uObjTrans.xy) * uRes) / max(vec2(1.0), uRes);
  }

  // High-contrast studio softbox + negative-fill dark flags + Real Photo Env
  vec3 evalStudioEnv(vec3 rdW) {
    float up = clamp(rdW.y * 0.5 + 0.5, 0.0, 1.0);
    // Linear-space studio room with negative-fill dark charcoal side flags so glass bevels pop!
    vec3 col = mix(vec3(0.24, 0.23, 0.215), vec3(0.55, 0.535, 0.505), smoothstep(0.22, 0.88, up));
    float negFill = smoothstep(0.55, 0.92, abs(rdW.x)) * (1.0 - smoothstep(0.15, 0.65, abs(rdW.y)));
    col *= (1.0 - 0.62 * negFill);

    vec3 lights = vec3(0.0);
    // Overhead-front rectangular studio key softbox
    if (rdW.y > 0.10) {
      vec2 uv = rdW.xz / rdW.y;
      vec2 box = abs(uv - vec2(-0.26, 0.44)) - vec2(0.68, 0.48);
      float mask = 1.0 - smoothstep(-0.04, 0.16, max(box.x, box.y));
      lights += vec3(2.55, 2.48, 2.36) * mask;
    }

    // Crisp vertical studio rim stripboxes on left & right
    float vMask = smoothstep(-0.48, -0.12, rdW.y) * (1.0 - smoothstep(0.48, 0.84, rdW.y));
    float lStrip = smoothstep(0.86, 0.97, dot(normalize(rdW.xz + 1e-5), normalize(vec2(-0.76, 0.65))));
    float rStrip = smoothstep(0.87, 0.97, dot(normalize(rdW.xz + 1e-5), normalize(vec2(0.78, 0.62))));
    lights += vec3(1.95, 2.00, 2.08) * vMask * lStrip;
    lights += vec3(1.55, 1.48, 1.38) * vMask * rStrip;

    if (uHasBg == 1) {
      vec2 ruv = clamp(vec2(0.5 + 0.42 * rdW.x, 0.5 + 0.42 * rdW.y), 0.02, 0.98);
      vec2 iuv = clamp(ruv * uBgUv.xy + uBgUv.zw, 0.001, 0.999);
      vec3 envTex = pow(texture(uBgBlur, iuv).rgb, vec3(2.2)) * 1.15;
      vec3 hemi = pow(mix(uEnvBot, uEnvTop, up), vec3(2.2)) * 1.15;
      vec3 realEnv = mix(hemi, envTex, 0.72) * (1.0 - 0.34 * negFill);
      vec3 tint = mix(vec3(1.0), clamp(uEnvAvg * 1.75, vec3(0.58), vec3(1.42)), 0.34);
      return (realEnv * 0.95 + lights * 0.40) * tint;
    }

    return col + lights;
  }

  // Direct sRGB real photo with seamless transparent Desk Shadow & Colored Jewel Caustic Catcher!
  vec3 evalRealDeskShadowCatcherSrgb(vec3 roW, vec3 rdW, vec2 suv, float extraBlur, bool includeCaustics) {
    vec3 photo = sampleRealBg(suv, extraBlur);
    if (rdW.y < -0.002) {
      float tDesk = (Y_DESK - roW.y) / rdW.y;
      if (tDesk > 0.0 && tDesk < 18.0) {
        vec3 pD = roW + rdW * tDesk;
        float distFade = 1.0 - smoothstep(1.15, 2.60, length(pD.xz));
        if (distFade > 0.001) {
          vec3 lightDirW = normalize(vec3(-0.28, 0.92, 0.26));
          vec3 roL = uRotInv * (pD - uBlockPos);
          vec3 rdL = uRotInv * lightDirW;
          vec2 hitBox = rayAABB(roL, rdL, -vec3(BX + 0.06, BY + 0.06, BZ + 0.06), vec3(BX + 0.06, BY + 0.06, BZ + 0.06));
          if (hitBox.x < hitBox.y) {
            vec3 midL = roL + rdL * ((hitBox.x + hitBox.y) * 0.5);
            float boxD = sdRoundBox(midL, vec3(BX, BY, BZ), B_RAD);
            float penumbra = (1.0 - smoothstep(-0.11, 0.11, boxD)) * distFade;
            photo *= mix(1.0, 0.64, penumbra);

            if (includeCaustics && penumbra > 0.03) {
              float coreMask = (1.0 - smoothstep(-0.07, 0.02, boxD)) * distFade;
              float coreFocus = exp(-pow(midL.x / (BX * 0.56), 2.0) * 2.6) *
                                exp(-pow(midL.z / (BZ * 0.72), 2.0) * 1.9) * coreMask;

              vec3 oilTint = vec3(1.0);
              float causticFocus = 0.0;
              for (int i = 0; i < 28; i++) {
                vec3 dp = uDrops[i].xyz - roL;
                float proj = dot(dp, rdL);
                if (proj > 0.0) {
                  float dPerp2 = dot(dp, dp) - proj * proj;
                  float spreadR = uDrops[i].w * (1.45 + proj * 1.45);
                  float r2 = spreadR * spreadR;
                  if (dPerp2 < r2) {
                    float atten = 1.0 / (1.0 + proj * proj * 1.10);
                    float w = (1.0 - dPerp2 / r2) * atten;
                    vec3 absC = uDeform[i].w < 0.5 ? uAbsA : uAbsB;
                    oilTint *= exp(-absC * (w * 0.052));
                    causticFocus += w * w * 0.34;
                  }
                }
              }
              vec3 tintSrgb = pow(clamp(oilTint, 0.0, 1.0), vec3(1.0 / 2.2));
              float photoLum = 0.25 + 0.75 * dot(photo, vec3(0.3333));
              photo = photo * mix(vec3(1.0), vec3(0.38) + 0.85 * tintSrgb, coreMask * 0.72)
                    + tintSrgb * (causticFocus * 0.58 + coreFocus * 0.14) * coreMask * photoLum;
            }
          }
          vec3 footL = uRotInv * (pD - uBlockPos);
          float aoFoot = (1.0 - smoothstep(-0.015, 0.075, max(abs(footL.x) - BX, abs(footL.z) - BZ))) * distFade;
          float liftFade = exp(-max(0.0, uBlockPos.y) * 6.0);
          photo *= mix(1.0, 0.38, aoFoot * liftFade);
        }
      }
    }
    return clamp(photo, 0.0, 1.0);
  }

  // Linear-light warm limestone studio cyclorama + grounded tabletop shadow & jewel caustics
  vec3 evalStudioBackdrop(vec3 roW, vec3 rdW, bool includeCaustics) {
    float grad = clamp(rdW.y * 1.35 + 0.50, 0.0, 1.0);
    // Linear values ~0.46..0.63 map after ACES + gamma 2.2 right to warm #c5c0b6 .. #dad5cb!
    vec3 bg = mix(vec3(0.44, 0.42, 0.388), vec3(0.61, 0.59, 0.552), smoothstep(0.04, 0.90, grad));
    float centerSpot = exp(-dot(rdW.xy - vec2(-0.03, 0.03), rdW.xy - vec2(-0.03, 0.03)) * 3.4);
    bg += vec3(0.075, 0.072, 0.066) * centerSpot;

    if (rdW.y < -0.002) {
      float tDesk = (Y_DESK - roW.y) / rdW.y;
      if (tDesk > 0.0 && tDesk < 18.0) {
        vec3 pD = roW + rdW * tDesk;
        float distFade = exp(-max(0.0, length(pD.xz) - 0.55) * 0.28);
        vec3 deskCol = mix(vec3(0.45, 0.43, 0.398), vec3(0.60, 0.58, 0.542), exp(-dot(pD.xz, pD.xz) * 0.30));

        // Key light from upper-front-left casts grounded shadow slightly right & behind the acrylic base
        vec3 lightDirW = normalize(vec3(-0.28, 0.92, 0.26));
        vec3 roL = uRotInv * (pD - uBlockPos);
        vec3 rdL = uRotInv * lightDirW;
        vec2 hitBox = rayAABB(roL, rdL, -vec3(BX + 0.06, BY + 0.06, BZ + 0.06), vec3(BX + 0.06, BY + 0.06, BZ + 0.06));

        if (hitBox.x < hitBox.y) {
          vec3 midL = roL + rdL * ((hitBox.x + hitBox.y) * 0.5);
          float boxD = sdRoundBox(midL, vec3(BX, BY, BZ), B_RAD);
          float penumbra = 1.0 - smoothstep(-0.11, 0.11, boxD);
          deskCol *= mix(1.0, 0.58, penumbra);

          if (includeCaustics && penumbra > 0.06) {
            float coreMask = 1.0 - smoothstep(-0.07, 0.02, boxD);
            float coreFocus = exp(-pow(midL.x / (BX * 0.56), 2.0) * 2.6) *
                              exp(-pow(midL.z / (BZ * 0.72), 2.0) * 1.9) * coreMask;
            deskCol += vec3(0.22, 0.215, 0.20) * coreFocus;

            // Area-light softened jewel caustic transmission (spreads & attenuates naturally with height proj)
            vec3 oilTint = vec3(1.0);
            float causticFocus = 0.0;
            for (int i = 0; i < 28; i++) {
              vec3 dp = uDrops[i].xyz - roL;
              float proj = dot(dp, rdL);
              if (proj > 0.0) {
                float dPerp2 = dot(dp, dp) - proj * proj;
                float spreadR = uDrops[i].w * (1.35 + proj * 2.35);
                float r2 = spreadR * spreadR;
                if (dPerp2 < r2) {
                  float atten = 1.0 / (1.0 + proj * proj * 3.6);
                  float w = (1.0 - dPerp2 / r2) * atten;
                  vec3 absC = uDeform[i].w < 0.5 ? uAbsA : uAbsB;
                  oilTint *= exp(-absC * (w * 0.032));
                  causticFocus += w * w * 0.26;
                }
              }
            }
            deskCol = deskCol * mix(vec3(1.0), oilTint, coreMask * 0.78) +
                      oilTint * causticFocus * coreMask * 0.48;
          }
        }

        // Crisp dark contact shadow right under resting acrylic base
        vec3 footL = uRotInv * (pD - uBlockPos);
        float aoFoot = 1.0 - smoothstep(-0.015, 0.075, max(abs(footL.x) - BX, abs(footL.z) - BZ));
        float liftFade = exp(-max(0.0, uBlockPos.y) * 6.0);
        deskCol *= mix(1.0, 0.36, aoFoot * liftFade);

        bg = mix(bg, deskCol, distFade);
      }
    }
    return bg;
  }

  // Evaluate acrylic interior background (refracted backdrop / real photo + chamber meniscus + molded Z-ramps)
  vec3 evalChamberBackdrop(vec3 roIn, vec3 rdIn, float tChamberMid) {
    vec3 pMid = roIn + rdIn * tChamberMid;
    vec2 qC = abs(pMid.xy) - (vec2(CX, CY) - vec2(C_RAD));
    float dC2 = length(max(qC, 0.0)) + min(max(qC.x, qC.y), 0.0) - C_RAD;

    float dInt = 1.0;
    vec2 rampGrad = vec2(0.0, 1.0);
    float rampFill = 0.0;
    float wallPrism = 0.0;
    vec2 wallGrad = vec2(0.0);
    if (dC2 < 0.0) {
      dInt = sdInternals2D(pMid.xy);
      if (dInt < 0.024) {
        vec2 e = vec2(0.0014, 0.0);
        rampGrad = normalize(vec2(
          sdInternals2D(pMid.xy + e.xy) - sdInternals2D(pMid.xy - e.xy),
          sdInternals2D(pMid.xy + e.yx) - sdInternals2D(pMid.xy - e.yx)
        ) + 1e-6);
        rampFill = 1.0 - smoothstep(-0.0022, 0.0022, dInt);
      }
    } else {
      wallPrism = clamp(dC2 / max(0.01, BX - CX), 0.0, 1.0);
      wallGrad = normalize(pMid.xy + vec2(1e-5)) * (0.20 * wallPrism);
    }

    vec3 backN = uHasBg == 1
      ? normalize(vec3(-pMid.x * 0.08 - wallGrad.x, -pMid.y * 0.04 - wallGrad.y, 1.0) - vec3(rampGrad * (0.30 * rampFill), 0.0))
      : normalize(vec3(pMid.x * 0.18, pMid.y * 0.08, -1.0) + vec3(rampGrad * (0.34 * rampFill), 0.0));
    vec3 rdOutL = refract(rdIn, backN, IOR_PMMA);
    if (dot(rdOutL, rdOutL) < 0.001) rdOutL = reflect(rdIn, backN);

    vec3 pOutW = uBlockPos + uRotFwd * (roIn + rdIn * (tChamberMid + 0.18));
    vec3 rdOutW = normalize(uRotFwd * rdOutL);
    vec3 col;
    if (uHasBg == 1) {
      vec3 sampleDirW = normalize((pOutW + rdOutW * 2.20) - uCamPos);
      vec2 refrSUV = rayDirToScreenUV(sampleDirW);
      vec3 realSrgb = evalRealDeskShadowCatcherSrgb(pOutW, rdOutW, refrSUV, 0.03 + 0.025 * rampFill, false);
      col = pow(realSrgb, vec3(2.2)) * 0.82;
    } else {
      col = evalStudioBackdrop(pOutW, rdOutW, false);
    }

    // Pure optical cast PMMA clarity (bright backlit center, crisp graphite/silver TIR thick walls)
    col *= vec3(0.98, 0.995, 1.01);

    if (dC2 < 0.014) {
      float chamberMask = 1.0 - smoothstep(-0.004, 0.004, dC2);
      // Clear mineral water carrier fluid has subtle bright studio backlight
      float waterLift = uHasBg == 1 ? 0.0 : 0.035;
      vec3 waterTint = uHasBg == 1 ? vec3(1.0, 1.0, 1.0) : vec3(1.10, 1.11, 1.12);
      col = mix(col, col * waterTint + vec3(waterLift), chamberMask);

      // Precision-machined inner cavity meniscus seal rim (dark outer refraction + bright inner highlight)
      float rimOuter = exp(-pow((dC2 - 0.0025) / 0.0045, 2.0));
      float rimInner = exp(-pow((dC2 + 0.0035) / 0.0040, 2.0));
      float rimLit = clamp((-pMid.x * 0.48 + pMid.y * 0.56) + 0.5, 0.0, 1.0);
      col *= (1.0 - 0.34 * rimOuter);
      col += vec3(0.30, 0.31, 0.33) * rimInner * (0.35 + 0.65 * rimLit);

      // Internal heat-polished clear acrylic hourglass funnels & 3 stepped ramps
      if (dC2 < 0.0 && dInt < 0.024) {
        float edge = exp(-pow(dInt / 0.0038, 2.0));
        float topCatch = pow(max(0.0, dot(rampGrad, normalize(vec2(-0.30, 0.95)))), 1.9);
        float botShade = max(0.0, dot(rampGrad, vec2(0.20, -0.98)));

        // Glassy clear acrylic ramp prism with crisp upper specular & dark refractive underside!
        col = mix(col, col * vec3(0.92, 0.945, 0.97) + vec3(uHasBg == 1 ? 0.015 : 0.03), rampFill * 0.85);
        col *= (1.0 - 0.32 * edge * (0.30 + 0.70 * botShade));
        col += vec3(0.56, 0.58, 0.61) * edge * topCatch;
      }
    } else {
      // Thick solid 25mm PMMA side walls: authentic silver TIR band + dark graphite refractive edge lines!
      float wallFrac = clamp(dC2 / (BX - CX), 0.0, 1.0);
      float tirBand = smoothstep(0.16, 0.68, wallFrac) * (1.0 - smoothstep(0.76, 0.98, wallFrac));
      float innerStep = exp(-pow((wallFrac - 0.09) / 0.065, 2.0));
      float outerEdge = smoothstep(0.82, 0.99, wallFrac);
      col += vec3(0.24, 0.255, 0.275) * tirBand * (uHasBg == 1 ? 0.68 : 1.0);
      col *= (1.0 - 0.32 * innerStep);
      col *= (1.0 - 0.38 * outerEdge);
    }

    return col;
  }

  // March AABB-accelerated 3D smin oil phase along refracted ray
  bool traceOilPhase(vec3 ro, vec3 rd, vec3 bmin, vec3 bmax, float phaseId, out float tHit, out float thickness) {
    tHit = 1e9;
    thickness = 0.0;
    vec2 box = rayAABB(ro, rd, bmin, bmax);
    if (box.x >= box.y) return false;

    float t = max(0.002, box.x);
    float tEnd = box.y;
    bool hit = false;
    for (int s = 0; s < 20; s++) {
      if (t > tEnd) break;
      float d = sdOilPhase(ro + rd * t, phaseId);
      if (d < 0.0012) {
        tHit = t;
        hit = true;
        break;
      }
      t += max(0.0038, d * 0.85);
    }
    if (!hit) return false;

    // Fine fixed-step chord integration right behind tHit (droplet diameter ~0.095, 10 steps of 0.012 = 0.12)
    const float stepLen = 0.0125;
    float accum = 0.0;
    for (int k = 0; k < 10; k++) {
      vec3 sp = ro + rd * (tHit + (float(k) + 0.45) * stepLen);
      float sd = sdOilPhase(sp, phaseId);
      if (sd < 0.002) {
        accum += stepLen * clamp(0.80 + (-sd) * 20.0, 0.7, 1.85);
      }
    }
    thickness = max(0.012, accum);
    return true;
  }

  vec3 shadeOilDroplet(
    vec3 roIn, vec3 rdIn, float tHit, float thickness, float phaseId, float tChamberMid
  ) {
    vec3 pHit = roIn + rdIn * tHit;
    vec3 nL = calcOilNormal(pHit, phaseId);
    vec3 nW = normalize(uRotFwd * nL);
    vec3 vW = normalize(uRotFwd * (-rdIn));

    // Convex liquid-lens background magnification (oil IOR ~1.47 inside carrier fluid ~1.34)
    vec3 rdLens = refract(rdIn, nL, 1.34 / 1.47);
    if (dot(rdLens, rdLens) < 0.001) rdLens = rdIn;
    vec3 bgBehind = evalChamberBackdrop(pHit, rdLens, max(0.01, tChamberMid - tHit));

    // Beer-Lambert Subsurface Transmission: T(d) = exp(-absorption * thickness)
    vec3 absCoeff = phaseId < 0.5 ? uAbsA : uAbsB;
    vec3 glowHue  = phaseId < 0.5 ? uGlowA : uGlowB;
    vec3 transmittance = exp(-absCoeff * thickness);

    // Pure backlit Beer-Lambert gem body + focused lower-belly internal caustic lens glow
    vec3 transmitted = bgBehind * transmittance * 1.08;
    float bellyCaustic = smoothstep(0.022, 0.105, thickness) *
                         pow(clamp(dot(nW, normalize(vec3(0.24, -0.76, 0.60))), 0.0, 1.0), 1.8);
    transmitted += glowHue * transmittance * (0.14 + 0.78 * bellyCaustic);
    transmitted += glowHue * (1.0 - exp(-thickness * 10.0)) * 0.045;

    // Authentic dark refractive oil-water meniscus ring at grazing angles + glossy dome speculars!
    float ndotv = clamp(dot(nW, vW), 0.0, 1.0);
    float meniscusDark = smoothstep(0.62, 0.14, ndotv);
    transmitted *= mix(1.0, 0.34, meniscusDark);

    float fresnel = 0.024 + 0.28 * pow(1.0 - ndotv, 4.0);
    vec3 reflW = reflect(-vW, nW);

    vec3 keyL = normalize(vec3(-0.34, 0.66, 0.67));
    vec3 rimL = normalize(vec3(0.58, -0.36, 0.73));
    float specKey = pow(max(0.0, dot(reflW, keyL)), 56.0);
    float specWindow = smoothstep(0.87, 0.96, dot(reflW, keyL)) * 0.65;
    float specRim = pow(max(0.0, dot(reflW, rimL)), 28.0) * 0.42;

    vec3 envRefl = evalStudioEnv(reflW);
    vec3 col = mix(transmitted, envRefl, fresnel);
    col += vec3(1.45, 1.43, 1.38) * (specKey + specWindow + specRim);

    return col;
  }

  void main() {
    vec2 screenUV = gl_FragCoord.xy / max(vec2(1.0), uRes);
    float objScale = max(0.08, uObjTrans.z);
    vec2 objFrag = (gl_FragCoord.xy - (vec2(0.5) + uObjTrans.xy) * uRes) / objScale + 0.5 * uRes;
    vec2 uv = (objFrag - 0.5 * uRes) / (0.5 * max(1.0, uRes.y));
    vec3 rdW = normalize(uCamFwd + uv.x * uTanHalfFov * uCamRight + uv.y * uTanHalfFov * uCamUp);
    vec3 roW = uCamPos;

    // Transform camera ray into Acrylic Block Local Space
    vec3 roL = uRotInv * (roW - uBlockPos);
    vec3 rdL = normalize(uRotInv * rdW);

    vec3 color;
    vec2 boxHit = rayAABB(roL, rdL, -vec3(BX + 0.02, BY + 0.02, BZ + 0.02), vec3(BX + 0.02, BY + 0.02, BZ + 0.02));

    bool hitAcrylic = false;
    float tOuter = boxHit.x;
    if (boxHit.x < boxHit.y) {
      for (int i = 0; i < 16; i++) {
        if (tOuter > boxHit.y + 0.02) break;
        float d = sdRoundBox(roL + rdL * tOuter, vec3(BX, BY, BZ), B_RAD);
        if (d < 0.0007) {
          hitAcrylic = true;
          break;
        }
        tOuter += max(0.002, d);
      }
    }

    if (!hitAcrylic) {
      if (uHasBg == 1) {
        vec3 directSrgb = evalRealDeskShadowCatcherSrgb(roW, rdW, screenUV, 0.0, true);
        directSrgb += (hash12(gl_FragCoord.xy) - 0.5) * (1.2 / 255.0);
        fragColor = vec4(clamp(directSrgb, 0.0, 1.0), 1.0);
        return;
      }
      color = evalStudioBackdrop(roW, rdW, true);
    } else {
      vec3 pOuterL = roL + rdL * tOuter;
      vec3 nOuterL = calcOuterNormal(pOuterL);
      vec3 nOuterW = normalize(uRotFwd * nOuterL);
      vec3 vW = -rdW;

      // Front PMMA Fresnel reflection + polished 45° chamfer bevel highlights
      float ndotv = clamp(dot(nOuterW, vW), 0.0, 1.0);
      float f0 = 0.0387; // ((1.49 - 1) / (1.49 + 1))^2
      float fresnel = f0 + (1.0 - f0) * pow(1.0 - ndotv, 5.0);
      vec3 reflW = reflect(rdW, nOuterW);
      vec3 frontRefl = evalStudioEnv(reflW);

      // Crisp chamfer specular catchlight along rounded acrylic bevels
      float isBevel = 1.0 - abs(nOuterL.z);
      float bevelSpec = pow(max(0.0, dot(reflW, normalize(vec3(-0.36, 0.76, 0.54)))), 36.0);
      frontRefl += vec3(1.15, 1.13, 1.08) * bevelSpec * (0.35 + 0.85 * isBevel);

      // Snell's Law Refraction into PMMA block
      vec3 rdIn = refract(rdL, nOuterL, 1.0 / IOR_PMMA);
      vec3 roIn = pOuterL + rdIn * 0.003;

      // Distance inside block to chamber center plane z = 0
      float tChamberMid = abs(rdIn.z) > 0.05 ? clamp(-roIn.z / rdIn.z, 0.04, 0.45) : 0.21;

      // Trace both immiscible oil phases inside tight AABBs
      float tA, thA, tB, thB;
      bool hitA = traceOilPhase(roIn, rdIn, uAabbA0, uAabbA1, 0.0, tA, thA);
      bool hitB = traceOilPhase(roIn, rdIn, uAabbB0, uAabbB1, 1.0, tB, thB);

      vec3 interiorCol;
      if (hitA && (!hitB || tA <= tB)) {
        interiorCol = shadeOilDroplet(roIn, rdIn, tA, thA, 0.0, tChamberMid);
      } else if (hitB) {
        interiorCol = shadeOilDroplet(roIn, rdIn, tB, thB, 1.0, tChamberMid);
      } else {
        interiorCol = evalChamberBackdrop(roIn, rdIn, tChamberMid);
      }

      // Subtle grazing PMMA edge internal dispersion & rim brightness
      interiorCol += vec3(0.11, 0.125, 0.14) * pow(1.0 - ndotv, 3.2) * isBevel;

      color = mix(interiorCol, frontRefl, clamp(fresnel * (1.0 + 0.45 * isBevel), 0.0, 0.92));
    }

    // Filmic studio tone mapping + gamma + subtle anti-banding dither
    color = max(color, vec3(0.0));
    color = (color * (2.51 * color + 0.03)) / (color * (2.43 * color + 0.59) + 0.14);
    color = pow(clamp(color, 0.0, 1.0), vec3(1.0 / 2.2));
    if (uHasBg == 1 && hitAcrylic) {
      vec3 nEdgeW = normalize(uRotFwd * calcOuterNormal(roL + rdL * tOuter));
      float edgeAA = smoothstep(0.0, 0.08, clamp(dot(nEdgeW, -rdW), 0.0, 1.0));
      vec3 directSrgb = evalRealDeskShadowCatcherSrgb(roW, rdW, screenUV, 0.0, true);
      color = mix(directSrgb, color, clamp(edgeAA * 0.92 + 0.08, 0.0, 1.0));
    }
    color += (hash12(gl_FragCoord.xy) - 0.5) * (1.2 / 255.0);

    fragColor = vec4(clamp(color, 0.0, 1.0), 1.0);
  }`;

  let gl = null;
  let glProg = null;
  let glVao = null;
  let glLoc = null;
  let ctx2d = null;

  const dropBuf = new Float32Array(DROP_COUNT * 4);
  const deformBuf = new Float32Array(DROP_COUNT * 4);

  function compileShader(context, type, src) {
    const sh = context.createShader(type);
    context.shaderSource(sh, src);
    context.compileShader(sh);
    if (!context.getShaderParameter(sh, context.COMPILE_STATUS)) {
      const log = context.getShaderInfoLog(sh);
      context.deleteShader(sh);
      throw Error(log || 'Shader compile error');
    }
    return sh;
  }

  function initRenderer() {
    try {
      gl = stage.getContext('webgl2', {
        alpha: false,
        antialias: false,
        depth: false,
        stencil: false,
        premultipliedAlpha: false,
        preserveDrawingBuffer: false
      });
    } catch {
      gl = null;
    }

    if (gl) {
      try {
        const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
        const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
        const prog = gl.createProgram();
        gl.attachShader(prog, vs);
        gl.attachShader(prog, fs);
        gl.linkProgram(prog);
        gl.deleteShader(vs);
        gl.deleteShader(fs);
        if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
          throw Error(gl.getProgramInfoLog(prog) || 'Program link failed');
        }
        glProg = prog;
        glVao = gl.createVertexArray();
        glLoc = {
          uRes: gl.getUniformLocation(prog, 'uRes'),
          uCamPos: gl.getUniformLocation(prog, 'uCamPos'),
          uCamRight: gl.getUniformLocation(prog, 'uCamRight'),
          uCamUp: gl.getUniformLocation(prog, 'uCamUp'),
          uCamFwd: gl.getUniformLocation(prog, 'uCamFwd'),
          uTanHalfFov: gl.getUniformLocation(prog, 'uTanHalfFov'),
          uRotInv: gl.getUniformLocation(prog, 'uRotInv'),
          uRotFwd: gl.getUniformLocation(prog, 'uRotFwd'),
          uBlockPos: gl.getUniformLocation(prog, 'uBlockPos'),
          uDrops: gl.getUniformLocation(prog, 'uDrops[0]'),
          uDeform: gl.getUniformLocation(prog, 'uDeform[0]'),
          uAabbA0: gl.getUniformLocation(prog, 'uAabbA0'),
          uAabbA1: gl.getUniformLocation(prog, 'uAabbA1'),
          uAabbB0: gl.getUniformLocation(prog, 'uAabbB0'),
          uAabbB1: gl.getUniformLocation(prog, 'uAabbB1'),
          uAbsA: gl.getUniformLocation(prog, 'uAbsA'),
          uGlowA: gl.getUniformLocation(prog, 'uGlowA'),
          uAbsB: gl.getUniformLocation(prog, 'uAbsB'),
          uGlowB: gl.getUniformLocation(prog, 'uGlowB'),
          uHasBg: gl.getUniformLocation(prog, 'uHasBg'),
          uBgSharp: gl.getUniformLocation(prog, 'uBgSharp'),
          uBgBlur: gl.getUniformLocation(prog, 'uBgBlur'),
          uBgBlurAmt: gl.getUniformLocation(prog, 'uBgBlurAmt'),
          uBgUv: gl.getUniformLocation(prog, 'uBgUv'),
          uObjTrans: gl.getUniformLocation(prog, 'uObjTrans'),
          uEnvAvg: gl.getUniformLocation(prog, 'uEnvAvg'),
          uEnvTop: gl.getUniformLocation(prog, 'uEnvTop'),
          uEnvBot: gl.getUniformLocation(prog, 'uEnvBot')
        };
        return;
      } catch {
        gl = null;
        glProg = null;
      }
    }
    ctx2d = stage.getContext('2d');
  }

  function resizeStage() {
    const rect = stage.getBoundingClientRect();
    viewWidth = Math.max(1, Math.round(rect.width || window.innerWidth || 1));
    viewHeight = Math.max(1, Math.round(rect.height || window.innerHeight || 1));

    // Strictly enforce DPR <= 2 and canvas total pixels <= 4.2 MP (well within <= 8.0 MP limit)
    const rawDpr = __isSwGL() ? Math.min(1, 960 / Math.max(1, viewWidth, viewHeight)) : Math.min(window.devicePixelRatio || 1, 2);
    const maxPixels = 4_200_000;
    const area = viewWidth * viewHeight;
    pixelRatio = area * rawDpr * rawDpr > maxPixels ? Math.sqrt(maxPixels / area) : rawDpr;

    const targetW = Math.max(1, Math.round(viewWidth * pixelRatio));
    const targetH = Math.max(1, Math.round(viewHeight * pixelRatio));
    if (stage.width !== targetW || stage.height !== targetH) {
      stage.width = targetW;
      stage.height = targetH;
    }
    updateCamera();
  }

  function renderWebGL() {
    const w = stage.width;
    const h = stage.height;
    gl.viewport(0, 0, w, h);
    gl.useProgram(glProg);
    gl.bindVertexArray(glVao);

    gl.uniform2f(glLoc.uRes, w, h);
    gl.uniform3fv(glLoc.uCamPos, cam.pos);
    gl.uniform3fv(glLoc.uCamRight, cam.right);
    gl.uniform3fv(glLoc.uCamUp, cam.up);
    gl.uniform3fv(glLoc.uCamFwd, cam.fwd);
    gl.uniform1f(glLoc.uTanHalfFov, cam.tanHalfFov);

    const pose = sim.computeBlockPose();
    // WebGL column-major mat3:
    // uRotFwd maps local -> world: columns are local basis vectors in world
    const rotFwd = new Float32Array([
      pose.r00, pose.r10, pose.r20,
      pose.r01, pose.r11, pose.r21,
      pose.r02, pose.r12, pose.r22
    ]);
    // uRotInv = uRotFwd^T maps world -> local
    const rotInv = new Float32Array([
      pose.r00, pose.r01, pose.r02,
      pose.r10, pose.r11, pose.r12,
      pose.r20, pose.r21, pose.r22
    ]);
    gl.uniformMatrix3fv(glLoc.uRotFwd, false, rotFwd);
    gl.uniformMatrix3fv(glLoc.uRotInv, false, rotInv);
    gl.uniform3f(glLoc.uBlockPos, 0, pose.liftY, 0);

    // Pack 28 droplets & compute tight per-phase 3D AABBs for raymarching acceleration
    let aMinX = 9, aMinY = 9, aMinZ = 9, aMaxX = -9, aMaxY = -9, aMaxZ = -9;
    let bMinX = 9, bMinY = 9, bMinZ = 9, bMaxX = -9, bMaxY = -9, bMaxZ = -9;
    const pad = 0.052;

    for (let i = 0; i < DROP_COUNT; i++) {
      const o = i * 4;
      const x = sim.px[i];
      const y = sim.py[i];
      const z = sim.pz[i];
      const r = sim.rad[i];
      dropBuf[o] = x;
      dropBuf[o + 1] = y;
      dropBuf[o + 2] = z;
      dropBuf[o + 3] = r;

      deformBuf[o] = sim.axisX[i];
      deformBuf[o + 1] = sim.axisY[i];
      deformBuf[o + 2] = sim.squash[i];
      deformBuf[o + 3] = sim.phase[i];

      const ext = r * 1.35 + pad;
      if (sim.phase[i] === 0) {
        if (x - ext < aMinX) aMinX = x - ext;
        if (y - ext < aMinY) aMinY = y - ext;
        if (z - ext < aMinZ) aMinZ = z - ext;
        if (x + ext > aMaxX) aMaxX = x + ext;
        if (y + ext > aMaxY) aMaxY = y + ext;
        if (z + ext > aMaxZ) aMaxZ = z + ext;
      } else {
        if (x - ext < bMinX) bMinX = x - ext;
        if (y - ext < bMinY) bMinY = y - ext;
        if (z - ext < bMinZ) bMinZ = z - ext;
        if (x + ext > bMaxX) bMaxX = x + ext;
        if (y + ext > bMaxY) bMaxY = y + ext;
        if (z + ext > bMaxZ) bMaxZ = z + ext;
      }
    }

    gl.uniform4fv(glLoc.uDrops, dropBuf);
    gl.uniform4fv(glLoc.uDeform, deformBuf);
    gl.uniform3f(glLoc.uAabbA0, aMinX, aMinY, aMinZ);
    gl.uniform3f(glLoc.uAabbA1, aMaxX, aMaxY, aMaxZ);
    gl.uniform3f(glLoc.uAabbB0, bMinX, bMinY, bMinZ);
    gl.uniform3f(glLoc.uAabbB1, bMaxX, bMaxY, bMaxZ);

    const theme = OIL_THEMES[currentThemeKey] || OIL_THEMES.amberBlue;
    gl.uniform3fv(glLoc.uAbsA, theme.absA);
    gl.uniform3fv(glLoc.uGlowA, theme.glowA);
    gl.uniform3fv(glLoc.uAbsB, theme.absB);
    gl.uniform3fv(glLoc.uGlowB, theme.glowB);

    if (backdrop) {
      backdrop.bindWebGLTextures(gl, 0, 1);
      const bu = backdrop.getWebGLUniforms(w, h);
      gl.uniform1i(glLoc.uHasBg, bu.active ? 1 : 0);
      gl.uniform1i(glLoc.uBgSharp, 0);
      gl.uniform1i(glLoc.uBgBlur, 1);
      gl.uniform1f(glLoc.uBgBlurAmt, bu.blur);
      gl.uniform4fv(glLoc.uBgUv, bu.uvTrans);
      gl.uniform4fv(glLoc.uObjTrans, bu.objTrans);
      gl.uniform3fv(glLoc.uEnvAvg, bu.envAvg);
      gl.uniform3fv(glLoc.uEnvTop, bu.envTop);
      gl.uniform3fv(glLoc.uEnvBot, bu.envBot);
    } else {
      gl.uniform1i(glLoc.uHasBg, 0);
      gl.uniform1i(glLoc.uBgSharp, 0);
      gl.uniform1i(glLoc.uBgBlur, 1);
      gl.uniform1f(glLoc.uBgBlurAmt, 0);
      gl.uniform4f(glLoc.uBgUv, 1, 1, 0, 0);
      gl.uniform4f(glLoc.uObjTrans, 0, 0, 1, 0);
      gl.uniform3f(glLoc.uEnvAvg, 0.55, 0.53, 0.50);
      gl.uniform3f(glLoc.uEnvTop, 0.64, 0.65, 0.67);
      gl.uniform3f(glLoc.uEnvBot, 0.46, 0.42, 0.37);
    }

    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  // --- Graceful Canvas 2D Fallback (Identical Physics & Reversible 180° Rotation) ---
  function renderCanvas2DFallback() {
    if (!ctx2d) return;
    const w = stage.width;
    const h = stage.height;
    ctx2d.save();
    ctx2d.scale(pixelRatio, pixelRatio);

    const hasRealBg = Boolean(backdrop && backdrop.draw2DBackground(ctx2d, viewWidth, viewHeight, false));
    if (!hasRealBg) {
      const bgGrad = ctx2d.createRadialGradient(
        viewWidth * 0.48, viewHeight * 0.44, viewHeight * 0.05,
        viewWidth * 0.5, viewHeight * 0.5, Math.max(viewWidth, viewHeight) * 0.75
      );
      bgGrad.addColorStop(0, '#dcd7cd');
      bgGrad.addColorStop(1, '#b1aca2');
      ctx2d.fillStyle = bgGrad;
      ctx2d.fillRect(0, 0, viewWidth, viewHeight);
    }

    const bgPose = backdrop && backdrop.isActive() ? backdrop.getPose() : { objX: 0, objY: 0, objScale: 1 };
    ctx2d.translate(viewWidth * (0.5 + (bgPose.objX || 0)), viewHeight * (0.5 + (bgPose.objY || 0)));
    ctx2d.scale(bgPose.objScale || 1, bgPose.objScale || 1);
    ctx2d.translate(-viewWidth * 0.5, -viewHeight * 0.5);

    const pose = sim.computeBlockPose();
    const [cx, cy, scale] = worldToScreen(0, pose.liftY, 0);
    const [, deskY] = worldToScreen(0, Y_DESK, 0);

    // Tabletop soft shadow
    ctx2d.fillStyle = 'rgba(28, 26, 22, 0.20)';
    ctx2d.beginPath();
    ctx2d.ellipse(cx + 10, deskY + 8, BX * scale * 1.12, 18, 0, 0, Math.PI * 2);
    ctx2d.fill();

    ctx2d.translate(cx, cy);
    ctx2d.rotate(-sim.flipAngle);

    // Outer PMMA acrylic block
    const bw = BX * 2 * scale;
    const bh = BY * 2 * scale;
    const cw = CX * 2 * scale;
    const ch = CY * 2 * scale;

    const acGrad = ctx2d.createLinearGradient(-bw * 0.5, -bh * 0.5, bw * 0.5, bh * 0.5);
    acGrad.addColorStop(0, 'rgba(252, 254, 255, 0.88)');
    acGrad.addColorStop(0.5, 'rgba(232, 239, 244, 0.78)');
    acGrad.addColorStop(1, 'rgba(246, 250, 252, 0.90)');
    ctx2d.fillStyle = acGrad;
    ctx2d.strokeStyle = 'rgba(255, 255, 255, 0.92)';
    ctx2d.lineWidth = 3;
    ctx2d.beginPath();
    ctx2d.roundRect(-bw * 0.5, -bh * 0.5, bw, bh, B_RAD * scale);
    ctx2d.fill();
    ctx2d.stroke();

    // Inner sealed chamber
    ctx2d.fillStyle = 'rgba(244, 248, 251, 0.86)';
    ctx2d.strokeStyle = 'rgba(150, 165, 178, 0.48)';
    ctx2d.lineWidth = 1.5;
    ctx2d.beginPath();
    ctx2d.roundRect(-cw * 0.5, -ch * 0.5, cw, ch, C_RAD * scale);
    ctx2d.fill();
    ctx2d.stroke();

    // Funnels & 3 stepped ramps
    ctx2d.strokeStyle = 'rgba(255, 255, 255, 0.92)';
    ctx2d.lineWidth = R_RAMP * 2 * scale;
    ctx2d.lineCap = 'round';
    for (const [ax, ay, bx, by] of RAMPS) {
      ctx2d.beginPath();
      ctx2d.moveTo(ax * scale, -ay * scale);
      ctx2d.lineTo(bx * scale, -by * scale);
      ctx2d.stroke();
    }
    for (const sy of [-1, 1]) {
      for (const sx of [-1, 1]) {
        ctx2d.fillStyle = 'rgba(255, 255, 255, 0.72)';
        ctx2d.beginPath();
        ctx2d.moveTo(sx * WAIST_TIP_X * scale, -sy * WAIST_Y * scale);
        ctx2d.lineTo(sx * CX * scale, -(sy * WAIST_Y + WAIST_HALF_H) * scale);
        ctx2d.lineTo(sx * CX * scale, -(sy * WAIST_Y - WAIST_HALF_H) * scale);
        ctx2d.closePath();
        ctx2d.fill();
      }
    }

    // Translucent Beer-Lambert radial droplets
    const theme = OIL_THEMES[currentThemeKey] || OIL_THEMES.amberBlue;
    for (let i = 0; i < DROP_COUNT; i++) {
      const dx = sim.px[i] * scale;
      const dy = -sim.py[i] * scale;
      const dr = sim.rad[i] * scale * 1.12;
      const pal = sim.phase[i] === 0 ? theme.c2dA : theme.c2dB;
      const g = ctx2d.createRadialGradient(dx - dr * 0.3, dy - dr * 0.32, dr * 0.08, dx, dy, dr);
      g.addColorStop(0, pal[0]);
      g.addColorStop(0.52, pal[1]);
      g.addColorStop(1, pal[2]);
      ctx2d.fillStyle = g;
      ctx2d.beginPath();
      ctx2d.arc(dx, dy, dr, 0, Math.PI * 2);
      ctx2d.fill();
    }

    ctx2d.restore();
    void w;
    void h;
  }

  function drawScene() {
    if (gl && glProg) renderWebGL();
    else renderCanvas2DFallback();
  }

  // --- Animation Loop with True Idle Power Sleep (0% CPU/GPU when Pooled) ---
  let rafId = 0;
  let lastFrameMs = 0;

  function isMotionActive() {
    return activePointers.size > 0 || sim.isDraggingFlip || !sim.isSettled;
  }

  function tick(nowMs) {
    rafId = 0;
    if (document.visibilityState === 'hidden') {
      lastFrameMs = 0;
      return;
    }
    const dt = lastFrameMs > 0 ? (nowMs - lastFrameMs) * 0.001 : 1 / 60;
    lastFrameMs = nowMs;

    sim.step(dt, true);
    drawScene();

    if (isMotionActive()) {
      rafId = __scheduleNextTick(tick);
    } else {
      lastFrameMs = 0;
      releaseWakeLock();
      scheduleAudioIdleSuspend();
    }
  }

  function requestFrame() {
    if (rafId || document.visibilityState === 'hidden') return;
    rafId = requestAnimationFrame(tick);
  }

  window.addEventListener('resize', () => {
    resizeStage();
    drawScene();
    requestFrame();
  });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      lastFrameMs = 0;
      releaseWakeLock();
      if (audioCtx && audioCtx.state === 'running') {
        audioCtx.suspend().catch(() => {});
      }
    } else {
      resizeStage();
      drawScene();
      if (isMotionActive()) {
        syncWakeLock(true);
        requestFrame();
      }
    }
  });

  window.addEventListener('pagehide', () => {
    clearTimeout(chromeTimer);
    clearTimeout(toastTimer);
    clearTimeout(audioSuspendTimer);
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    releaseWakeLock();
    if (audioCtx && audioCtx.state !== 'closed') {
      audioCtx.close().catch(() => {});
      audioCtx = null;
    }
  });

  // Boot sequence
  translate();
  initRenderer();
  resizeStage();
  drawScene();
  scheduleChromeHide(3200);
  syncWakeLock(true);
  requestFrame();
})();
