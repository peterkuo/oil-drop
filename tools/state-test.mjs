// Deterministic fluid physics & 180-degree flip state-machine invariant verification for oil-drop.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const { createLiquidSim } = createRequire(import.meta.url)('../app.js');

function assertInvariants(sim, label) {
  const eps = 1e-9;
  // (a) 100% mass & deformed 3D ellipsoid volume conservation
  const vol = sim.totalVolume();
  assert.ok(
    Math.abs(vol - sim.initialVolume) <= sim.initialVolume * 1e-11,
    `[${label}] Volume drift detected: ${vol} vs ${sim.initialVolume}`
  );

  // (c.1) Zero NaN / Infinity in block angle, angular velocity, positions, velocities, squash
  assert.ok(Number.isFinite(sim.flipAngle) && Number.isFinite(sim.flipOmega), `[${label}] Invalid flip state`);

  // (b) Strict inner acrylic chamber containment (no wall leaks)
  for (let i = 0; i < sim.DROP_COUNT; i++) {
    const x = sim.px[i], y = sim.py[i], z = sim.pz[i];
    const vx = sim.vx[i], vy = sim.vy[i], vz = sim.vz[i];
    const r = sim.rad[i];
    const sq = sim.squash[i];
    assert.ok(
      Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z) &&
      Number.isFinite(vx) && Number.isFinite(vy) && Number.isFinite(vz) &&
      Number.isFinite(sq),
      `[${label}] NaN/Infinity on droplet ${i}`
    );
    assert.ok(Math.abs(x) + r <= sim.CX + eps, `[${label}] Droplet ${i} leaked X: ${x} ± ${r} > ${sim.CX}`);
    assert.ok(Math.abs(y) + r <= sim.CY + eps, `[${label}] Droplet ${i} leaked Y: ${y} ± ${r} > ${sim.CY}`);
    assert.ok(Math.abs(z) + r <= sim.CZ + eps, `[${label}] Droplet ${i} leaked Z: ${z} ± ${r} > ${sim.CZ}`);
  }
}

// 1. Full upright cycle (0°): verify pinch-off, ramp collisions, pool arrival & true settled rest
{
  let pinchCount = 0;
  let rampHits = 0;
  let poolEntries = 0;
  const sim = createLiquidSim({
    prewarm: false,
    onDropEvent(kind) {
      if (kind === 'pinch') pinchCount++;
      else if (kind === 'ramp') rampHits++;
      else if (kind === 'pool') poolEntries++;
    }
  });
  assertInvariants(sim, 'init-upright');

  // Run up to 55 simulated seconds at 60 FPS and confirm all 28 droplets drain cleanly & settle
  let settledAtSec = -1;
  for (let f = 0; f < 55 * 60; f++) {
    sim.step(1 / 60, true);
    if (f % 30 === 0) assertInvariants(sim, `upright-f${f}`);
    if (sim.isSettled) {
      settledAtSec = (f + 1) / 60;
      break;
    }
  }
  assertInvariants(sim, 'upright-settled');
  assert.ok(sim.isSettled, `Expected upright cycle to reach settled rest within 55s (pinch=${pinchCount}, pool=${poolEntries})`);
  assert.ok(pinchCount >= 20, `Expected droplets to pinch off individually at upper nozzle, got ${pinchCount}`);
  assert.ok(rampHits >= 10, `Expected droplets to impact and roll across stepped ramps, got ${rampHits}`);
  assert.ok(poolEntries >= 24, `Expected droplets to enter bottom pool, got ${poolEntries}`);
  for (let i = 0; i < sim.DROP_COUNT; i++) {
    assert.ok(sim.py[i] < -0.50, `Expected droplet ${i} in bottom basin (< -0.50), got py=${sim.py[i]}`);
  }
  void settledAtSec;
}

// 2. 20 consecutive 180° flips (mid-drip chaotic reversals, drag tilts, pokes & background tab time jumps)
//    followed by full inverted (180°) drain & power-saving sleep convergence!
{
  const sim = createLiquidSim({ prewarm: true });
  assertInvariants(sim, 'prewarmed');

  const backgroundSpikes = [0.25, 1.8, 12.5, 180.0];
  for (let flipIdx = 1; flipIdx <= 20; flipIdx++) {
    if (flipIdx % 4 === 0) {
      // Simulate interactive drag-flip gesture
      sim.beginFlipDrag();
      for (let d = 1; d <= 10; d++) {
        sim.updateFlipDrag((d / 10) * Math.PI * 0.85);
        sim.step(1 / 60, false);
        assertInvariants(sim, `drag-flip-${flipIdx}-step-${d}`);
      }
      const committed = sim.endFlipDrag(1.8);
      assert.equal(committed, true, 'Expected drag past threshold to commit 180° flip');
    } else {
      sim.triggerFlip(flipIdx % 5 === 0 ? -1 : 1);
    }

    if (flipIdx % 3 === 0) {
      sim.pokeSlosh((flipIdx % 2 === 0 ? 1 : -1) * 1.1, 0.65);
    }

    // Advance 0.4s..1.4s mid-cascade before next flip + inject huge background dt jump
    const frames = 24 + (flipIdx % 4) * 18;
    for (let f = 0; f < frames; f++) {
      sim.step(1 / 60, false);
    }
    sim.step(backgroundSpikes[flipIdx % backgroundSpikes.length], false);
    assertInvariants(sim, `flip-${flipIdx}`);
  }

  // Flip once more so final orientation is inverted (odd flipTurns => 180° upside down!)
  if (Math.abs(sim.flipTurns % 2) !== 1) {
    sim.triggerFlip(1);
  }

  // Confirm all 28 droplets converge cleanly into the inverted bottom pool (local +Y basin) and enter sleep!
  for (let f = 0; f < 60 * 60; f++) {
    sim.step(1 / 60, false);
    if (f % 45 === 0) assertInvariants(sim, `inverted-drain-f${f}`);
    if (sim.isSettled) break;
  }
  assertInvariants(sim, 'inverted-settled');
  assert.ok(sim.isSettled, 'Expected inverted 180° orientation after 20+ flips to converge to settled rest');
  for (let i = 0; i < sim.DROP_COUNT; i++) {
    assert.ok(sim.py[i] > 0.50, `Expected droplet ${i} settled in inverted bottom basin (local py > 0.50), got ${sim.py[i]}`);
    assert.equal(sim.vx[i], 0);
    assert.equal(sim.vy[i], 0);
  }
}

console.log('PASS state-test oil-drop: 100% volume conservation, strict chamber bounds, 20x 180-deg flips + background jumps, upright & inverted settled sleep');
