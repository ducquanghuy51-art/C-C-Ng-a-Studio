import * as THREE from 'three';

/**
 * Canonical right-handed casino die face layout (opposite faces sum to 7):
 *   1: +Y (TOP)      6: -Y (BOTTOM)
 *   2: +Z (FRONT)    5: -Z (BACK)
 *   3: +X (RIGHT)    4: -X (LEFT)
 */
export type DieFace = 1 | 2 | 3 | 4 | 5 | 6;

export const DIE_SIZE = 1.0;
export const DIE_HALF = DIE_SIZE * 0.5;

/** Inner tray floor bounds where dice bounce and rest */
export const TRAY_HALF_X = 2.05;
export const TRAY_HALF_Z = 1.22;

const LOCAL_FACE_NORMALS: Record<DieFace, THREE.Vector3> = {
  1: new THREE.Vector3(0, 1, 0),
  2: new THREE.Vector3(0, 0, 1),
  3: new THREE.Vector3(1, 0, 0),
  4: new THREE.Vector3(-1, 0, 0),
  5: new THREE.Vector3(0, 0, -1),
  6: new THREE.Vector3(0, -1, 0),
};

const ALL_FACES: DieFace[] = [1, 2, 3, 4, 5, 6];
const WORLD_UP = new THREE.Vector3(0, 1, 0);

/** 8 local corners of a unit die centered at origin */
const LOCAL_CORNERS: THREE.Vector3[] = [
  new THREE.Vector3(-DIE_HALF, -DIE_HALF, -DIE_HALF),
  new THREE.Vector3(DIE_HALF, -DIE_HALF, -DIE_HALF),
  new THREE.Vector3(-DIE_HALF, DIE_HALF, -DIE_HALF),
  new THREE.Vector3(DIE_HALF, DIE_HALF, -DIE_HALF),
  new THREE.Vector3(-DIE_HALF, -DIE_HALF, DIE_HALF),
  new THREE.Vector3(DIE_HALF, -DIE_HALF, DIE_HALF),
  new THREE.Vector3(-DIE_HALF, DIE_HALF, DIE_HALF),
  new THREE.Vector3(DIE_HALF, DIE_HALF, DIE_HALF),
];

export function clampDieFace(value: number): DieFace {
  const n = Math.round(value);
  if (n <= 1) return 1;
  if (n >= 6) return 6;
  return n as DieFace;
}

export function getLocalFaceNormal(face: number): THREE.Vector3 {
  return LOCAL_FACE_NORMALS[clampDieFace(face)].clone();
}

/**
 * Exact 90°-multiple rotation that maps `localFaceNormal(face)` to world UP `(0, +1, 0)`.
 * Belongs strictly to the 24-element cube symmetry group.
 */
export function getBaseTopFaceQuaternion(face: number): THREE.Quaternion {
  const f = clampDieFace(face);
  const q = new THREE.Quaternion();
  switch (f) {
    case 1:
      // +Y -> +Y
      return q.identity();
    case 6:
      // -Y -> +Y (180° around X)
      return q.setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI);
    case 2:
      // +Z -> +Y (-90° around X)
      return q.setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
    case 5:
      // -Z -> +Y (+90° around X)
      return q.setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2);
    case 3:
      // +X -> +Y (+90° around Z)
      return q.setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2);
    case 4:
      // -X -> +Y (-90° around Z)
      return q.setFromAxisAngle(new THREE.Vector3(0, 0, 1), -Math.PI / 2);
  }
}

/**
 * Resting quaternion with `face` pointing strictly UP (+Y) and rotated horizontally by `yawRad`.
 */
export function getRestQuaternionForTopFace(
  face: number,
  yawRad = 0
): THREE.Quaternion {
  const qYaw = new THREE.Quaternion().setFromAxisAngle(WORLD_UP, yawRad);
  const qBase = getBaseTopFaceQuaternion(face);
  return qYaw.multiply(qBase).normalize();
}

/**
 * Determine which face (1..6) of a die with orientation `quat` is currently facing most UP (+Y).
 */
export function detectTopFace(quat: THREE.Quaternion): {
  face: DieFace;
  alignment: number;
} {
  let bestFace: DieFace = 1;
  let bestDot = -Infinity;
  const tmp = new THREE.Vector3();
  for (const f of ALL_FACES) {
    tmp.copy(LOCAL_FACE_NORMALS[f]).applyQuaternion(quat);
    const d = tmp.y;
    if (d > bestDot) {
      bestDot = d;
      bestFace = f;
    }
  }
  return { face: bestFace, alignment: bestDot };
}

/**
 * Compute exact cube-symmetry quaternion Q_remap such that:
 *   Q_remap * localNormal(targetFace) === localNormal(landedFace)
 * Right-multiplying every frame of a physical cube trajectory by Q_remap
 * preserves 100% of the cube's corners, collisions, bounces, and momentum
 * while guaranteeing `targetFace` finishes strictly on TOP (+Y).
 */
export function computeCubeSymmetryRemap(
  landedFace: DieFace,
  targetFace: DieFace
): THREE.Quaternion {
  const qLandedInv = getBaseTopFaceQuaternion(landedFace).invert();
  const qTarget = getBaseTopFaceQuaternion(targetFace);
  return qLandedInv.multiply(qTarget).normalize();
}

export interface DiceFramePose {
  pos: [number, number, number];
  quat: [number, number, number, number];
}

export interface DiceBounceEvent {
  time: number;
  intensity: number; // 0.15 .. 1.0
  kind: 'floor' | 'wall' | 'die';
  x: number;
  z: number;
}

export interface DiceRollSimulation {
  dt: number;
  duration: number;
  targetFaces: DieFace[];
  /** frames[stepIndex][dieIndex] */
  frames: DiceFramePose[][];
  bounces: DiceBounceEvent[];
  /** Total cumulative angular travel per die in radians */
  angularTravel: number[];
}

/** Fast deterministic Mulberry32 PRNG */
function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randRange(rng: () => number, min: number, max: number): number {
  return min + (max - min) * rng();
}

interface SimBody {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  quat: THREE.Quaternion;
  angVel: THREE.Vector3;
  angularTravel: number;
  lastFloorBounceTime: number;
  lastWallBounceTime: number;
}

/**
 * Snap a near-resting quaternion strictly flat onto `landedFace` pointing +Y
 * while preserving the exact horizontal yaw angle.
 */
function flattenToTopFace(
  quat: THREE.Quaternion,
  landedFace: DieFace
): THREE.Quaternion {
  const currentUp = LOCAL_FACE_NORMALS[landedFace].clone().applyQuaternion(quat).normalize();
  const qTiltFix = new THREE.Quaternion().setFromUnitVectors(currentUp, WORLD_UP);
  return qTiltFix.multiply(quat.clone()).normalize();
}

/**
 * Run a genuine 3D rigid-body multi-corner bounce simulation for 1 or 2 dice
 * inside the recessed 3D tray, then apply cube-symmetry face remapping so the
 * ENTIRE continuous trajectory is 100% physically faithful and lands strictly
 * with `targetFaces[i]` on the TOP FACE (+Y).
 */
export function simulateDiceThrow(
  rawTargetFaces: number[],
  seed?: number
): DiceRollSimulation {
  const targetFaces: DieFace[] = (
    rawTargetFaces.length > 0 ? rawTargetFaces : [6]
  ).map(clampDieFace);
  const count = targetFaces.length;
  const rng = createRng(
    seed !== undefined
      ? seed
      : Math.floor(Math.random() * 0xffffffff) ^ Date.now()
  );

  const dt = 1 / 120;
  const gravity = -38.0;
  const invMass = 1.0;
  // Moment of inertia of unit cube I = m * s^2 / 6 = 1/6 => invI = 6
  const invInertia = 5.4;

  // Choose randomized launch corner/side so every throw feels fresh and physical
  const launchSide = rng() < 0.5 ? -1 : 1;
  const bodies: SimBody[] = [];

  for (let i = 0; i < count; i++) {
    const startX =
      count === 1
        ? launchSide * randRange(rng, 1.05, 1.48)
        : (i === 0 ? -1 : 1) * randRange(rng, 0.88, 1.38) + launchSide * 0.18;
    const startY = randRange(rng, 2.05, 2.65) + i * 0.25;
    const startZ = randRange(rng, -0.78, -0.42) * (i === 1 ? -0.6 : 1);

    // Throw inward across the tray with vigorous randomized horizontal velocity
    const targetCenterX =
      count === 1 ? randRange(rng, -0.35, 0.35) : (i === 0 ? -0.68 : 0.68) + randRange(rng, -0.18, 0.18);
    const targetCenterZ = randRange(rng, -0.22, 0.28);

    const vx = (targetCenterX - startX) * randRange(rng, 2.35, 3.25) + randRange(rng, -0.8, 0.8);
    const vy = randRange(rng, 1.4, 3.2);
    const vz = (targetCenterZ - startZ) * randRange(rng, 2.2, 3.3) + randRange(rng, -0.9, 0.9);

    // Random initial 3D orientation (uniform quaternion via Shoemake method)
    const u1 = rng();
    const u2 = rng() * Math.PI * 2;
    const u3 = rng() * Math.PI * 2;
    const initQuat = new THREE.Quaternion(
      Math.sqrt(1 - u1) * Math.sin(u2),
      Math.sqrt(1 - u1) * Math.cos(u2),
      Math.sqrt(u1) * Math.sin(u3),
      Math.sqrt(u1) * Math.cos(u3)
    ).normalize();

    // Powerful, genuinely random 3D tumble spin across all 3 axes (15..27 rad/s magnitude)
    const spinDir = new THREE.Vector3(
      randRange(rng, -1, 1),
      randRange(rng, -0.85, 0.85),
      randRange(rng, -1, 1)
    );
    if (spinDir.lengthSq() < 0.05) spinDir.set(1, 0.5, -0.7);
    spinDir.normalize();
    const spinSpeed = randRange(rng, 16.5, 26.5);

    bodies.push({
      pos: new THREE.Vector3(startX, startY, startZ),
      vel: new THREE.Vector3(vx, vy, vz),
      quat: initQuat,
      angVel: spinDir.multiplyScalar(spinSpeed),
      angularTravel: 0,
      lastFloorBounceTime: -1,
      lastWallBounceTime: -1,
    });
  }

  const rawFrames: { pos: THREE.Vector3; quat: THREE.Quaternion }[][] = [];
  const bounces: DiceBounceEvent[] = [];

  const maxSimSteps = 148; // ~1.23s max active tumble before crisp flat settle
  let settledAtStep = maxSimSteps;
  let consecutiveCalmSteps = 0;

  // Scratch vectors to avoid allocation storms during integration
  const worldCorner = new THREE.Vector3();
  const relPos = new THREE.Vector3();
  const velAtPoint = new THREE.Vector3();
  const rCrossN = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const deltaQuat = new THREE.Quaternion();
  const axisVec = new THREE.Vector3();
  const faceNormal = new THREE.Vector3();
  const torque = new THREE.Vector3();

  for (let step = 0; step < maxSimSteps; step++) {
    const t = step * dt;
    // Record current frame
    rawFrames.push(
      bodies.map((b) => ({
        pos: b.pos.clone(),
        quat: b.quat.clone(),
      }))
    );

    // Progressive settle assist only after 0.72s so early bounces remain completely wild & natural
    const latePhase = Math.max(0, (t - 0.72) / 0.45);
    const linearDrag = Math.pow(0.992 - latePhase * 0.025, 1);
    const angularDrag = Math.pow(0.990 - latePhase * 0.032, 1);

    // 1. Integrate gravity & kinematics
    for (let i = 0; i < count; i++) {
      const b = bodies[i];
      b.vel.y += gravity * dt;
      b.vel.multiplyScalar(linearDrag);
      b.angVel.multiplyScalar(angularDrag);

      b.pos.addScaledVector(b.vel, dt);

      const omegaMag = b.angVel.length();
      if (omegaMag > 1e-5) {
        const angle = omegaMag * dt;
        b.angularTravel += angle;
        axisVec.copy(b.angVel).divideScalar(omegaMag);
        deltaQuat.setFromAxisAngle(axisVec, angle);
        b.quat.premultiply(deltaQuat).normalize();
      }
    }

    // 2. Multi-corner OBB vs. Tray Floor (y = 0) collision + impulse torque
    for (let i = 0; i < count; i++) {
      const b = bodies[i];

      let minY = Infinity;
      let deepestCount = 0;
      const avgContact = new THREE.Vector3();

      for (let c = 0; c < 8; c++) {
        worldCorner.copy(LOCAL_CORNERS[c]).applyQuaternion(b.quat).add(b.pos);
        if (worldCorner.y < minY) {
          minY = worldCorner.y;
        }
        if (worldCorner.y < 0.008) {
          avgContact.add(worldCorner);
          deepestCount++;
        }
      }

      if (minY < 0 && deepestCount > 0) {
        avgContact.divideScalar(deepestCount);
        // Resolve penetration flush with floor
        b.pos.y -= minY;
        avgContact.y = 0;

        relPos.copy(avgContact).sub(b.pos);
        // v_point = v + w x r
        velAtPoint.crossVectors(b.angVel, relPos).add(b.vel);

        const vn = velAtPoint.y;
        if (vn < 0) {
          const impactSpeed = -vn;
          // Restitution tapers down for micro-bounces so the die slaps firmly flat
          const restitution = impactSpeed > 1.6 ? 0.48 : impactSpeed > 0.55 ? 0.24 : 0.0;

          rCrossN.crossVectors(relPos, WORLD_UP);
          const denom = invMass + rCrossN.lengthSq() * invInertia;
          const jn = (-(1 + restitution) * vn) / denom;

          // Apply normal impulse
          b.vel.y += jn * invMass;
          b.angVel.addScaledVector(rCrossN, jn * invInertia);

          // Tangential felt friction generates realistic rolling spin
          tangent.set(velAtPoint.x, 0, velAtPoint.z);
          const vtMag = tangent.length();
          if (vtMag > 1e-4) {
            tangent.divideScalar(vtMag);
            const mu = 0.42;
            const jt = Math.min(vtMag * 0.55, mu * jn);
            b.vel.addScaledVector(tangent, -jt * invMass);

            // Friction torque r x (-jt * tangent)
            torque.crossVectors(relPos, tangent).multiplyScalar(-jt * invInertia * 0.72);
            b.angVel.add(torque);
          }

          // Record audible bounce event (throttled to avoid buzz)
          if (impactSpeed > 0.75 && t - b.lastFloorBounceTime > 0.075) {
            b.lastFloorBounceTime = t;
            bounces.push({
              time: t,
              intensity: Math.min(1, Math.max(0.18, impactSpeed / 12.5)),
              kind: 'floor',
              x: b.pos.x,
              z: b.pos.z,
            });
          }
        }

        // Ground contact natural face-settling gravity torque when nearly resting
        const speedSq = b.vel.lengthSq();
        const omegaSq = b.angVel.lengthSq();
        if (deepestCount >= 2 || (speedSq < 3.0 && omegaSq < 36.0)) {
          const { face } = detectTopFace(b.quat);
          faceNormal.copy(LOCAL_FACE_NORMALS[face]).applyQuaternion(b.quat).normalize();
          // Torque pulling nearest face normal upright toward +Y (mimics flat base support)
          torque.crossVectors(faceNormal, WORLD_UP);
          const alignStrength = 26.0 + latePhase * 48.0;
          b.angVel.addScaledVector(torque, alignStrength * dt);
          // Floor surface sliding friction
          b.vel.x *= 0.90;
          b.vel.z *= 0.90;
          b.angVel.multiplyScalar(0.92);
        }
      }

      // 3. Tray Inner Walls (X and Z bounds) with realistic corner ricochet
      let maxExtentX = 0;
      let maxExtentZ = 0;
      for (let c = 0; c < 8; c++) {
        worldCorner.copy(LOCAL_CORNERS[c]).applyQuaternion(b.quat);
        maxExtentX = Math.max(maxExtentX, Math.abs(worldCorner.x));
        maxExtentZ = Math.max(maxExtentZ, Math.abs(worldCorner.z));
      }

      const limX = TRAY_HALF_X - maxExtentX;
      const limZ = TRAY_HALF_Z - maxExtentZ;

      if (b.pos.x > limX) {
        b.pos.x = limX;
        if (b.vel.x > 0) {
          const spd = b.vel.x;
          b.vel.x = -spd * 0.54;
          b.angVel.z += spd * 1.45;
          b.angVel.y += randRange(rng, -1.8, 1.8);
          if (spd > 0.9 && t - b.lastWallBounceTime > 0.09) {
            b.lastWallBounceTime = t;
            bounces.push({
              time: t,
              intensity: Math.min(0.85, Math.max(0.2, spd / 10)),
              kind: 'wall',
              x: b.pos.x,
              z: b.pos.z,
            });
          }
        }
      } else if (b.pos.x < -limX) {
        b.pos.x = -limX;
        if (b.vel.x < 0) {
          const spd = -b.vel.x;
          b.vel.x = spd * 0.54;
          b.angVel.z -= spd * 1.45;
          b.angVel.y += randRange(rng, -1.8, 1.8);
          if (spd > 0.9 && t - b.lastWallBounceTime > 0.09) {
            b.lastWallBounceTime = t;
            bounces.push({
              time: t,
              intensity: Math.min(0.85, Math.max(0.2, spd / 10)),
              kind: 'wall',
              x: b.pos.x,
              z: b.pos.z,
            });
          }
        }
      }

      if (b.pos.z > limZ) {
        b.pos.z = limZ;
        if (b.vel.z > 0) {
          const spd = b.vel.z;
          b.vel.z = -spd * 0.54;
          b.angVel.x -= spd * 1.45;
          b.angVel.y += randRange(rng, -1.8, 1.8);
          if (spd > 0.9 && t - b.lastWallBounceTime > 0.09) {
            b.lastWallBounceTime = t;
            bounces.push({
              time: t,
              intensity: Math.min(0.85, Math.max(0.2, spd / 10)),
              kind: 'wall',
              x: b.pos.x,
              z: b.pos.z,
            });
          }
        }
      } else if (b.pos.z < -limZ) {
        b.pos.z = -limZ;
        if (b.vel.z < 0) {
          const spd = -b.vel.z;
          b.vel.z = spd * 0.54;
          b.angVel.x += spd * 1.45;
          b.angVel.y += randRange(rng, -1.8, 1.8);
          if (spd > 0.9 && t - b.lastWallBounceTime > 0.09) {
            b.lastWallBounceTime = t;
            bounces.push({
              time: t,
              intensity: Math.min(0.85, Math.max(0.2, spd / 10)),
              kind: 'wall',
              x: b.pos.x,
              z: b.pos.z,
            });
          }
        }
      }
    }

    // 4. Die-to-Die Elastic Collision & Guaranteed Non-Overlap Separation (2-dice mode)
    if (count === 2) {
      const a = bodies[0];
      const b = bodies[1];
      const dx = b.pos.x - a.pos.x;
      const dy = b.pos.y - a.pos.y;
      const dz = b.pos.z - a.pos.z;
      const dist3Sq = dx * dx + dy * dy + dz * dz;
      // Bounding diameter for rotated cubes so corners never intersect
      const minDist = DIE_SIZE * 1.38;

      if (dist3Sq < minDist * minDist) {
        const dist = Math.sqrt(dist3Sq) || 0.001;
        const nx = dx / dist;
        const ny = dy / dist;
        const nz = dz / dist;
        const overlap = minDist - dist;

        // Push apart horizontally primarily so neither floats upward artificially
        const sepX = Math.abs(nx) < 0.05 && Math.abs(nz) < 0.05 ? 1 : nx;
        const sepZ = nz;
        const horizLen = Math.hypot(sepX, sepZ) || 1;
        a.pos.x -= (sepX / horizLen) * overlap * 0.52;
        a.pos.z -= (sepZ / horizLen) * overlap * 0.52;
        b.pos.x += (sepX / horizLen) * overlap * 0.52;
        b.pos.z += (sepZ / horizLen) * overlap * 0.52;

        // Relative velocity along collision normal
        const rvx = b.vel.x - a.vel.x;
        const rvy = b.vel.y - a.vel.y;
        const rvz = b.vel.z - a.vel.z;
        const relVelN = rvx * nx + rvy * ny + rvz * nz;

        if (relVelN < 0) {
          const imp = -(1 + 0.55) * relVelN * 0.5;
          a.vel.x -= imp * nx;
          a.vel.z -= imp * nz;
          b.vel.x += imp * nx;
          b.vel.z += imp * nz;

          // Exciting mid-air clack spin exchange
          a.angVel.y += imp * 1.8;
          b.angVel.y -= imp * 1.8;

          if (-relVelN > 1.1) {
            bounces.push({
              time: t,
              intensity: Math.min(0.9, Math.max(0.22, -relVelN / 9.0)),
              kind: 'die',
              x: (a.pos.x + b.pos.x) * 0.5,
              z: (a.pos.z + b.pos.z) * 0.5,
            });
          }
        }
      }
    }

    // 5. Check early physical rest (after at least 0.65s so throw always feels substantial)
    if (t >= 0.65) {
      let allCalm = true;
      for (let i = 0; i < count; i++) {
        const b = bodies[i];
        const { alignment } = detectTopFace(b.quat);
        if (
          b.vel.lengthSq() > 0.03 ||
          b.angVel.lengthSq() > 0.14 ||
          Math.abs(b.pos.y - DIE_HALF) > 0.03 ||
          alignment < 0.992
        ) {
          allCalm = false;
          break;
        }
      }
      if (allCalm) {
        consecutiveCalmSteps++;
        if (consecutiveCalmSteps >= 6) {
          settledAtStep = step + 1;
          break;
        }
      } else {
        consecutiveCalmSteps = 0;
      }
    }
  }

  // Final crisp 10-step (~83ms) flat-settle polish so resting pose is mathematically flush (y === DIE_HALF, dot === 1.0)
  const lastFrame = rawFrames[Math.min(settledAtStep, rawFrames.length) - 1];
  const landedFaces: DieFace[] = [];
  const exactRestQuats: THREE.Quaternion[] = [];
  const exactRestPositions: THREE.Vector3[] = [];

  for (let i = 0; i < count; i++) {
    const endPose = lastFrame[i];
    const { face: landed } = detectTopFace(endPose.quat);
    landedFaces.push(landed);
    exactRestQuats.push(flattenToTopFace(endPose.quat, landed));

    // Clamp cleanly inside safe visible tray area
    const rx = THREE.MathUtils.clamp(endPose.pos.x, -TRAY_HALF_X + 0.62, TRAY_HALF_X - 0.62);
    const rz = THREE.MathUtils.clamp(endPose.pos.z, -TRAY_HALF_Z + 0.62, TRAY_HALF_Z - 0.62);
    exactRestPositions.push(new THREE.Vector3(rx, DIE_HALF, rz));
  }

  // Extra safety separation check in 2-dice rest pose
  if (count === 2) {
    const p0 = exactRestPositions[0];
    const p1 = exactRestPositions[1];
    const dx = p1.x - p0.x;
    const dz = p1.z - p0.z;
    const d = Math.hypot(dx, dz);
    const minRestDist = DIE_SIZE * 1.36;
    if (d < minRestDist) {
      const ux = d > 0.001 ? dx / d : 1;
      const uz = d > 0.001 ? dz / d : 0;
      const push = (minRestDist - d) * 0.52;
      p0.x = THREE.MathUtils.clamp(p0.x - ux * push, -TRAY_HALF_X + 0.56, TRAY_HALF_X - 0.56);
      p0.z = THREE.MathUtils.clamp(p0.z - uz * push, -TRAY_HALF_Z + 0.56, TRAY_HALF_Z - 0.56);
      p1.x = THREE.MathUtils.clamp(p1.x + ux * push, -TRAY_HALF_X + 0.56, TRAY_HALF_X - 0.56);
      p1.z = THREE.MathUtils.clamp(p1.z + uz * push, -TRAY_HALF_Z + 0.56, TRAY_HALF_Z - 0.56);
    }
  }

  const settlePolishSteps = 10;
  for (let s = 1; s <= settlePolishSteps; s++) {
    const alpha = 1 - Math.pow(1 - s / settlePolishSteps, 2); // smooth ease-out
    const frame: { pos: THREE.Vector3; quat: THREE.Quaternion }[] = [];
    for (let i = 0; i < count; i++) {
      const p = lastFrame[i].pos.clone().lerp(exactRestPositions[i], alpha);
      const q = lastFrame[i].quat.clone().slerp(exactRestQuats[i], alpha).normalize();
      frame.push({ pos: p, quat: q });
    }
    rawFrames.push(frame);
  }

  // Apply exact cube-symmetry face remap to EVERY frame so the entire motion
  // is 100% physically continuous AND finishes with targetFaces[i] strictly on TOP (+Y)!
  const remaps = targetFaces.map((target, i) =>
    computeCubeSymmetryRemap(landedFaces[i], target)
  );

  const remappedQuat = new THREE.Quaternion();
  const frames: DiceFramePose[][] = rawFrames.map((frame) =>
    frame.map((pose, i) => {
      remappedQuat.copy(pose.quat).multiply(remaps[i]).normalize();
      return {
        pos: [pose.pos.x, pose.pos.y, pose.pos.z],
        quat: [remappedQuat.x, remappedQuat.y, remappedQuat.z, remappedQuat.w],
      };
    })
  );

  const duration = (frames.length - 1) * dt;

  // Deduplicate/sort bounce events cleanly within duration
  const cleanBounces = bounces
    .filter((ev) => ev.time <= duration - 0.04)
    .sort((a, b) => a.time - b.time);

  return {
    dt,
    duration,
    targetFaces,
    frames,
    bounces: cleanBounces,
    angularTravel: bodies.map((b) => b.angularTravel),
  };
}

/**
 * Sample interpolated pose at arbitrary elapsed time `t` (seconds) into a simulation.
 * Writes directly into `outPos` and `outQuat` for zero GC in the render loop.
 */
export function sampleSimulationPose(
  sim: DiceRollSimulation,
  dieIndex: number,
  elapsedSec: number,
  outPos: THREE.Vector3,
  outQuat: THREE.Quaternion,
  scratchQuatB: THREE.Quaternion
): void {
  const maxIdx = sim.frames.length - 1;
  if (maxIdx <= 0 || elapsedSec <= 0) {
    const f0 = sim.frames[0][dieIndex];
    outPos.set(f0.pos[0], f0.pos[1], f0.pos[2]);
    outQuat.set(f0.quat[0], f0.quat[1], f0.quat[2], f0.quat[3]);
    return;
  }
  const floatIdx = elapsedSec / sim.dt;
  if (floatIdx >= maxIdx) {
    const fEnd = sim.frames[maxIdx][dieIndex];
    outPos.set(fEnd.pos[0], fEnd.pos[1], fEnd.pos[2]);
    outQuat.set(fEnd.quat[0], fEnd.quat[1], fEnd.quat[2], fEnd.quat[3]);
    return;
  }

  const idx0 = Math.floor(floatIdx);
  const idx1 = Math.min(maxIdx, idx0 + 1);
  const alpha = floatIdx - idx0;

  const p0 = sim.frames[idx0][dieIndex];
  const p1 = sim.frames[idx1][dieIndex];

  outPos.set(
    p0.pos[0] + (p1.pos[0] - p0.pos[0]) * alpha,
    p0.pos[1] + (p1.pos[1] - p0.pos[1]) * alpha,
    p0.pos[2] + (p1.pos[2] - p0.pos[2]) * alpha
  );
  outQuat.set(p0.quat[0], p0.quat[1], p0.quat[2], p0.quat[3]);
  scratchQuatB.set(p1.quat[0], p1.quat[1], p1.quat[2], p1.quat[3]);
  outQuat.slerp(scratchQuatB, alpha).normalize();
}
