import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  DIE_HALF,
  DIE_SIZE,
  detectTopFace,
  getLocalFaceNormal,
  getRestQuaternionForTopFace,
  sampleSimulationPose,
  simulateDiceThrow,
} from './dice3d';

test('getRestQuaternionForTopFace places every face 1..6 strictly on TOP (+Y) across arbitrary yaw', () => {
  const yaws = [0, 0.37, -1.12, Math.PI * 0.5, Math.PI, 2.45];
  for (let face = 1; face <= 6; face++) {
    for (const yaw of yaws) {
      const q = getRestQuaternionForTopFace(face, yaw);
      const worldNormal = getLocalFaceNormal(face).applyQuaternion(q);
      assert.ok(
        Math.abs(worldNormal.x) < 1e-5 &&
          Math.abs(worldNormal.y - 1) < 1e-5 &&
          Math.abs(worldNormal.z) < 1e-5,
        `Face ${face} at yaw ${yaw} should point (0,1,0), got (${worldNormal.x}, ${worldNormal.y}, ${worldNormal.z})`
      );
      const detected = detectTopFace(q);
      assert.equal(detected.face, face);
      assert.ok(detected.alignment > 0.99999);
    }
  }
});

test('1-die rigid-body throw lands strictly with targetFace on TOP (+Y), strong 3D spin, and flush on floor', () => {
  for (let face = 1; face <= 6; face++) {
    for (let trial = 0; trial < 5; trial++) {
      const seed = face * 10007 + trial * 997 + 42;
      const sim = simulateDiceThrow([face], seed);

      assert.ok(sim.duration >= 0.7 && sim.duration <= 1.5, `Unexpected duration ${sim.duration}`);
      assert.ok(
        sim.angularTravel[0] > Math.PI * 2.2,
        `Expected strong 3D spin (>2.2pi rad), got ${sim.angularTravel[0]}`
      );
      assert.ok(sim.bounces.length >= 1, 'Expected at least 1 recorded physical bounce');

      const finalPose = sim.frames[sim.frames.length - 1][0];
      assert.ok(
        Math.abs(finalPose.pos[1] - DIE_HALF) < 1e-4,
        `Die should rest flush at y=${DIE_HALF}, got ${finalPose.pos[1]}`
      );

      const qFinal = new THREE.Quaternion(...finalPose.quat);
      const topNormal = getLocalFaceNormal(face).applyQuaternion(qFinal);
      assert.ok(
        Math.abs(topNormal.x) < 1e-4 &&
          Math.abs(topNormal.y - 1) < 1e-4 &&
          Math.abs(topNormal.z) < 1e-4,
        `Seed ${seed}: target face ${face} top normal should be (0,1,0), got (${topNormal.x.toFixed(4)}, ${topNormal.y.toFixed(4)}, ${topNormal.z.toFixed(4)})`
      );
    }
  }
});

test('2-dice rigid-body throw guarantees both exact TOP (+Y) faces and zero overlap at rest', () => {
  const pairs: [number, number][] = [
    [1, 6],
    [2, 5],
    [3, 4],
    [6, 6],
    [1, 1],
    [4, 2],
    [5, 3],
    [6, 1],
  ];

  pairs.forEach(([f0, f1], idx) => {
    const sim = simulateDiceThrow([f0, f1], 77777 + idx * 1313);
    const endFrame = sim.frames[sim.frames.length - 1];

    const q0 = new THREE.Quaternion(...endFrame[0].quat);
    const q1 = new THREE.Quaternion(...endFrame[1].quat);

    const n0 = getLocalFaceNormal(f0).applyQuaternion(q0);
    const n1 = getLocalFaceNormal(f1).applyQuaternion(q1);

    assert.ok(Math.abs(n0.y - 1) < 1e-4, `Die 0 target ${f0} not facing +Y (y=${n0.y})`);
    assert.ok(Math.abs(n1.y - 1) < 1e-4, `Die 1 target ${f1} not facing +Y (y=${n1.y})`);

    // Check resting separation so the two 3D dice never clip
    const dx = endFrame[1].pos[0] - endFrame[0].pos[0];
    const dz = endFrame[1].pos[2] - endFrame[0].pos[2];
    const dist = Math.hypot(dx, dz);
    assert.ok(
      dist >= DIE_SIZE * 1.15,
      `Resting dice overlap! Distance = ${dist.toFixed(3)} (< ${DIE_SIZE * 1.15})`
    );
  });
});

test('sampleSimulationPose interpolates smoothly and reaches exact end pose', () => {
  const sim = simulateDiceThrow([5], 123456);
  const pos = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const scratch = new THREE.Quaternion();

  sampleSimulationPose(sim, 0, sim.duration * 0.5, pos, quat, scratch);
  assert.ok(Number.isFinite(pos.x) && Number.isFinite(pos.y) && Number.isFinite(pos.z));
  assert.ok(Math.abs(quat.length() - 1) < 1e-5);

  sampleSimulationPose(sim, 0, sim.duration + 0.5, pos, quat, scratch);
  const topNormal = getLocalFaceNormal(5).applyQuaternion(quat);
  assert.ok(Math.abs(topNormal.y - 1) < 1e-4);
  assert.ok(Math.abs(pos.y - DIE_HALF) < 1e-4);
});
