import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {
  HEROIC_LEFT_YAW,
  HEROIC_RIGHT_YAW,
  computeHorseFacingYaw,
  createSharedHorseGeometries,
  getHorseThemeStyle,
} from './horse3dModel';
import type { Horse } from '../game/types';

test('shared 3D horse geometries are valid, grounded at y=0, and clean to dispose', () => {
  const geos = createSharedHorseGeometries();

  // Pedestal + felt pad should ground cleanly at y ≈ 0
  geos.feltPad.computeBoundingBox();
  geos.pedestal.computeBoundingBox();
  geos.bust.computeBoundingBox();
  geos.mane.computeBoundingBox();

  assert.ok(geos.feltPad.boundingBox, 'feltPad has boundingBox');
  assert.ok(geos.pedestal.boundingBox, 'pedestal has boundingBox');
  assert.ok(geos.bust.boundingBox, 'bust has boundingBox');
  assert.ok(geos.mane.boundingBox, 'mane has boundingBox');

  assert.ok(
    Math.abs(geos.feltPad.boundingBox.min.y) < 0.01,
    `feltPad bottom sits at y=0 (got ${geos.feltPad.boundingBox.min.y})`
  );
  assert.ok(
    geos.bust.boundingBox.max.y > 2.1 && geos.bust.boundingBox.max.y < 2.6,
    `bust crown reaches noble height ~2.35 (got ${geos.bust.boundingBox.max.y})`
  );
  // Bust must have real 3D thickness along Z (not flat)
  const bustDepth = geos.bust.boundingBox.max.z - geos.bust.boundingBox.min.z;
  assert.ok(bustDepth > 0.45, `bust has rich 3D thickness (got ${bustDepth})`);

  // Pedestal LatheGeometry has smooth radial segments
  assert.ok(geos.pedestal.attributes.position.count > 400);

  geos.dispose();
});

test('computeHorseFacingYaw faces stable horses inward toward board center', () => {
  const mkStable = (playerId: number): Horse => ({
    id: `p${playerId}-h1`,
    playerId,
    index: 1,
    location: 'stable',
    progress: 0,
    homeStep: 0,
    stableSlot: 0,
  });

  assert.equal(computeHorseFacingYaw(mkStable(0), 0), HEROIC_RIGHT_YAW);
  assert.equal(computeHorseFacingYaw(mkStable(1), 1), HEROIC_LEFT_YAW);
  assert.equal(computeHorseFacingYaw(mkStable(2), 2), HEROIC_LEFT_YAW);
  assert.equal(computeHorseFacingYaw(mkStable(3), 3), HEROIC_RIGHT_YAW);
});

test('computeHorseFacingYaw tracks horizontal movement along the 56-tile loop', () => {
  const movingRight: Horse = {
    id: 'p0-h1',
    playerId: 0,
    index: 1,
    location: 'track',
    progress: 1, // col 1 -> col 2 (moving right)
    homeStep: 0,
    stableSlot: 0,
  };
  assert.equal(computeHorseFacingYaw(movingRight, 0), HEROIC_RIGHT_YAW);

  const movingLeft: Horse = {
    id: 'p2-h1',
    playerId: 2,
    index: 1,
    location: 'track',
    progress: 1, // col 13 -> col 12 (moving left)
    homeStep: 0,
    stableSlot: 0,
  };
  assert.equal(computeHorseFacingYaw(movingLeft, 2), HEROIC_LEFT_YAW);
});

test('all 4 themes define physically valid PBR contrast for horse materials', () => {
  const themes = ['royal-wood', 'crystal-marble', 'cyberpunk-neon', 'pastel-minimalist'] as const;
  for (const id of themes) {
    const s = getHorseThemeStyle(id);
    assert.ok(s.metalness >= 0.8, `${id} metallic trim is truly metallic`);
    assert.ok(s.clearcoat >= 0.75, `${id} lacquer clearcoat is lush`);
    assert.ok(new THREE.Color(s.metalHex).isColor);
  }
});
