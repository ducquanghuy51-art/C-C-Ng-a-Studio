import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import type { ThemeId } from '../themes/themes';
import {
  DIE_HALF,
  DIE_SIZE,
  TRAY_HALF_X,
  TRAY_HALF_Z,
  getRestQuaternionForTopFace,
  sampleSimulationPose,
  simulateDiceThrow,
  type DiceRollSimulation,
} from '../utils/dice3d';
import {
  DICE_STUDIO_PALETTES,
  createContactShadowTexture,
  createDieMicroBumpTexture,
  createTrayFloorTextures,
} from '../utils/dice3dMaterials';

export interface Dice3DStageProps {
  values: number[];
  usedFlags: boolean[];
  rollSequenceId: number;
  isRolling: boolean;
  themeId: ThemeId;
  onBounce?: (intensity: number, kind: 'floor' | 'wall' | 'die') => void;
  onRollSettled?: (rollSeqId: number) => void;
}

interface DieRig {
  group: THREE.Group;
  bodyMat: THREE.MeshPhysicalMaterial;
  pipMat: THREE.MeshPhysicalMaterial;
  pipOneMat: THREE.MeshPhysicalMaterial;
  pipRimMat: THREE.MeshStandardMaterial;
  shadowMesh: THREE.Mesh;
  shadowMat: THREE.MeshBasicMaterial;
}

interface ImpactRingState {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  active: boolean;
  startTime: number;
  duration: number;
}

/** Pre-allocated scratch math helpers — zero GC inside animation loop */
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _quatScratch = new THREE.Quaternion();
const _dimColor = new THREE.Color();
const _baseColor = new THREE.Color();

/** Canonical pip layouts matching LOCAL_FACE_NORMALS in src/utils/dice3d.ts */
const PIP_OFFSET = 0.235;
const FACE_CONFIGS: {
  face: number;
  position: [number, number, number];
  rotation: [number, number, number];
  pips: [number, number][];
}[] = [
  // Face 1: +Y (TOP)
  {
    face: 1,
    position: [0, DIE_HALF, 0],
    rotation: [-Math.PI / 2, 0, 0],
    pips: [[0, 0]],
  },
  // Face 6: -Y (BOTTOM)
  {
    face: 6,
    position: [0, -DIE_HALF, 0],
    rotation: [Math.PI / 2, 0, 0],
    pips: [
      [-PIP_OFFSET, -PIP_OFFSET],
      [-PIP_OFFSET, 0],
      [-PIP_OFFSET, PIP_OFFSET],
      [PIP_OFFSET, -PIP_OFFSET],
      [PIP_OFFSET, 0],
      [PIP_OFFSET, PIP_OFFSET],
    ],
  },
  // Face 2: +Z (FRONT)
  {
    face: 2,
    position: [0, 0, DIE_HALF],
    rotation: [0, 0, 0],
    pips: [
      [-PIP_OFFSET, PIP_OFFSET],
      [PIP_OFFSET, -PIP_OFFSET],
    ],
  },
  // Face 5: -Z (BACK)
  {
    face: 5,
    position: [0, 0, -DIE_HALF],
    rotation: [0, Math.PI, 0],
    pips: [
      [-PIP_OFFSET, -PIP_OFFSET],
      [PIP_OFFSET, -PIP_OFFSET],
      [0, 0],
      [-PIP_OFFSET, PIP_OFFSET],
      [PIP_OFFSET, PIP_OFFSET],
    ],
  },
  // Face 3: +X (RIGHT)
  {
    face: 3,
    position: [DIE_HALF, 0, 0],
    rotation: [0, Math.PI / 2, 0],
    pips: [
      [-PIP_OFFSET, PIP_OFFSET],
      [0, 0],
      [PIP_OFFSET, -PIP_OFFSET],
    ],
  },
  // Face 4: -X (LEFT)
  {
    face: 4,
    position: [-DIE_HALF, 0, 0],
    rotation: [0, -Math.PI / 2, 0],
    pips: [
      [-PIP_OFFSET, -PIP_OFFSET],
      [PIP_OFFSET, -PIP_OFFSET],
      [-PIP_OFFSET, PIP_OFFSET],
      [PIP_OFFSET, PIP_OFFSET],
    ],
  },
];

function detectSoftwareWebGL(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export const Dice3DStage: React.FC<Dice3DStageProps> = ({
  values,
  usedFlags,
  rollSequenceId,
  isRolling,
  themeId,
  onBounce,
  onRollSettled,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [fallback, setFallback] = useState(false);

  // Store latest callbacks & props in refs so WebGL scene never tears down on UI state changes
  const onBounceRef = useRef(onBounce);
  const onRollSettledRef = useRef(onRollSettled);
  onBounceRef.current = onBounce;
  onRollSettledRef.current = onRollSettled;

  // Imperative scene controller ref populated once during mount
  const controllerRef = useRef<{
    applyTheme: (nextThemeId: ThemeId) => void;
    setIdleState: (vals: number[], used: boolean[]) => void;
    startRoll: (vals: number[], seqId: number, used: boolean[]) => void;
    updateUsedFlags: (used: boolean[]) => void;
  } | null>(null);

  const lastRollSeqRef = useRef<number>(rollSequenceId);

  // Initialize Three.js Studio Scene ONCE
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const initialW = Math.max(container.clientWidth, 240);
    const initialH = Math.max(container.clientHeight, 180);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: false,
        powerPreference: 'high-performance',
      });
    } catch {
      setFallback(true);
      return;
    }
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, window.matchMedia('(pointer: coarse)').matches ? 1.5 : 2)
    );
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(initialW, initialH, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.appendChild(renderer.domElement);

    const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

    const scene = new THREE.Scene();
    const initPalette = DICE_STUDIO_PALETTES[themeId];
    scene.background = new THREE.Color(initPalette.bgHex);
    scene.fog = new THREE.FogExp2(initPalette.bgHex, 0.032);

    // Mandatory studio environment reflection map on every device
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    // Elevated overhead 3/4 camera — TOP FACE (+Y) is hero, side chamfers show 3D volume
    const camera = new THREE.PerspectiveCamera(34, initialW / initialH, 0.1, 45);
    const baseCamTarget = new THREE.Vector3(0, 0.14, 0.04);
    const baseCamDir = new THREE.Vector3(0, 0.865, 0.502).normalize();
    let baseCamDist = 6.05;

    const updateCameraProjection = (w: number, h: number) => {
      const aspect = Math.max(0.75, w / Math.max(1, h));
      camera.aspect = aspect;
      const vFovRad = THREE.MathUtils.degToRad(camera.fov);
      const minHorizSpan = 5.3;
      const distForHoriz = minHorizSpan / (2 * Math.tan(vFovRad / 2) * aspect);
      baseCamDist = Math.max(5.85, distForHoriz);
      camera.position
        .copy(baseCamTarget)
        .addScaledVector(baseCamDir, baseCamDist);
      camera.lookAt(baseCamTarget);
      camera.updateProjectionMatrix();
    };
    updateCameraProjection(initialW, initialH);

    // 3-Point Warm/Cool Studio Lighting Rig
    const hemiLight = new THREE.HemisphereLight(
      initPalette.hemiSkyColor,
      initPalette.hemiGroundColor,
      initPalette.hemiIntensity
    );
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(
      initPalette.keyLightColor,
      initPalette.keyLightIntensity
    );
    keyLight.position.set(-2.9, 7.6, 3.8);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 2;
      keyLight.shadow.camera.far = 16;
      keyLight.shadow.camera.left = -3.4;
      keyLight.shadow.camera.right = 3.4;
      keyLight.shadow.camera.top = 2.6;
      keyLight.shadow.camera.bottom = -2.6;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(
      initPalette.rimLightColor,
      initPalette.rimLightIntensity
    );
    rimLight.position.set(4.1, 3.6, -3.4);
    scene.add(rimLight);

    let softboxLight: THREE.RectAreaLight | null = null;
    if (!isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      softboxLight = new THREE.RectAreaLight(0xffffff, 1.4, 4.2, 2.4);
      softboxLight.position.set(0.2, 5.4, 0.4);
      softboxLight.lookAt(0, 0, 0);
      scene.add(softboxLight);
    }

    // Track disposable resources
    const geometriesToDispose: THREE.BufferGeometry[] = [];
    const materialsToDispose: THREE.Material[] = [];
    const texturesToDispose: THREE.Texture[] = [];

    // ------------------------------------------------------------------
    // 1. Sculpted Recessed 3D Dice Tray Arena (Floor + 4 Beveled Rails + Trim)
    // ------------------------------------------------------------------
    const trayGroup = new THREE.Group();
    scene.add(trayGroup);

    const floorW = TRAY_HALF_X * 2 + 0.5; // 4.60
    const floorD = TRAY_HALF_Z * 2 + 0.5; // 2.94
    const floorGeo = new THREE.PlaneGeometry(floorW, floorD);
    geometriesToDispose.push(floorGeo);

    let activeFloorTextures = createTrayFloorTextures(themeId, maxAnisotropy);
    const floorMat = new THREE.MeshStandardMaterial({
      map: activeFloorTextures.map,
      bumpMap: activeFloorTextures.bumpMap,
      bumpScale: 0.018,
      roughness: 0.72,
      metalness: 0.06,
    });
    materialsToDispose.push(floorMat);

    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.y = 0;
    floorMesh.receiveShadow = !isSoftwareGl;
    trayGroup.add(floorMesh);

    const wallMat = new THREE.MeshStandardMaterial({
      color: initPalette.trayWallColor,
      roughness: initPalette.trayWallRoughness,
      metalness: initPalette.trayWallMetalness,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: initPalette.trayTrimColor,
      roughness: initPalette.trayTrimRoughness,
      metalness: initPalette.trayTrimMetalness,
      emissive: initPalette.trayTrimEmissive,
      emissiveIntensity: initPalette.trayTrimEmissiveIntensity,
    });
    materialsToDispose.push(wallMat, trimMat);

    const railThick = 0.28;
    const railHeight = 0.44;
    const hRailGeo = new RoundedBoxGeometry(
      floorW + railThick * 2,
      railHeight,
      railThick,
      3,
      0.045
    );
    const vRailGeo = new RoundedBoxGeometry(
      railThick,
      railHeight,
      floorD,
      3,
      0.045
    );
    const hTrimGeo = new RoundedBoxGeometry(
      floorW + railThick * 1.4,
      0.045,
      0.055,
      2,
      0.015
    );
    const vTrimGeo = new RoundedBoxGeometry(
      0.055,
      0.045,
      floorD + 0.14,
      2,
      0.015
    );
    const cornerStudGeo = new THREE.CylinderGeometry(0.065, 0.075, 0.05, 16);
    geometriesToDispose.push(
      hRailGeo,
      vRailGeo,
      hTrimGeo,
      vTrimGeo,
      cornerStudGeo
    );

    const northWall = new THREE.Mesh(hRailGeo, wallMat);
    northWall.position.set(0, railHeight * 0.5 - 0.04, -(floorD * 0.5 + railThick * 0.5));
    northWall.receiveShadow = !isSoftwareGl;
    northWall.castShadow = !isSoftwareGl;

    const southWall = new THREE.Mesh(hRailGeo, wallMat);
    southWall.position.set(0, railHeight * 0.5 - 0.04, floorD * 0.5 + railThick * 0.5);
    southWall.receiveShadow = !isSoftwareGl;

    const westWall = new THREE.Mesh(vRailGeo, wallMat);
    westWall.position.set(-(floorW * 0.5 + railThick * 0.5), railHeight * 0.5 - 0.04, 0);
    westWall.receiveShadow = !isSoftwareGl;
    westWall.castShadow = !isSoftwareGl;

    const eastWall = new THREE.Mesh(vRailGeo, wallMat);
    eastWall.position.set(floorW * 0.5 + railThick * 0.5, railHeight * 0.5 - 0.04, 0);
    eastWall.receiveShadow = !isSoftwareGl;
    eastWall.castShadow = !isSoftwareGl;

    trayGroup.add(northWall, southWall, westWall, eastWall);

    // Gleaming metallic inner lip trim along all 4 rails
    const trimY = railHeight - 0.03;
    const northTrim = new THREE.Mesh(hTrimGeo, trimMat);
    northTrim.position.set(0, trimY, -(floorD * 0.5 + railThick * 0.45));
    const southTrim = new THREE.Mesh(hTrimGeo, trimMat);
    southTrim.position.set(0, trimY, floorD * 0.5 + railThick * 0.45);
    const westTrim = new THREE.Mesh(vTrimGeo, trimMat);
    westTrim.position.set(-(floorW * 0.5 + railThick * 0.45), trimY, 0);
    const eastTrim = new THREE.Mesh(vTrimGeo, trimMat);
    eastTrim.position.set(floorW * 0.5 + railThick * 0.45, trimY, 0);
    trayGroup.add(northTrim, southTrim, westTrim, eastTrim);

    // Four machined corner bracket studs
    const cornerOffsets: [number, number][] = [
      [-(floorW * 0.5 + railThick * 0.45), -(floorD * 0.5 + railThick * 0.45)],
      [floorW * 0.5 + railThick * 0.45, -(floorD * 0.5 + railThick * 0.45)],
      [-(floorW * 0.5 + railThick * 0.45), floorD * 0.5 + railThick * 0.45],
      [floorW * 0.5 + railThick * 0.45, floorD * 0.5 + railThick * 0.45],
    ];
    for (const [cx, cz] of cornerOffsets) {
      const stud = new THREE.Mesh(cornerStudGeo, trimMat);
      stud.position.set(cx, trimY + 0.015, cz);
      trayGroup.add(stud);
    }

    // ------------------------------------------------------------------
    // 2. Composite Multi-Part 3D Dice Pool (up to 2 dice)
    //    RoundedBoxGeometry body + 21 metallic pip socket bezels + 21 enamel pip domes
    // ------------------------------------------------------------------
    const dieBodyGeo = new RoundedBoxGeometry(
      DIE_SIZE,
      DIE_SIZE,
      DIE_SIZE,
      5,
      0.145
    );
    const pipDomeGeo = new THREE.SphereGeometry(0.088, 16, 12);
    pipDomeGeo.scale(1, 1, 0.24);
    const pipOneDomeGeo = new THREE.SphereGeometry(0.118, 20, 14);
    pipOneDomeGeo.scale(1, 1, 0.24);
    const pipRimGeo = new THREE.TorusGeometry(0.094, 0.013, 8, 20);
    pipRimGeo.scale(1, 1, 0.45);
    const pipOneRimGeo = new THREE.TorusGeometry(0.126, 0.015, 8, 24);
    pipOneRimGeo.scale(1, 1, 0.45);
    const contactShadowGeo = new THREE.PlaneGeometry(1.56, 1.56);

    geometriesToDispose.push(
      dieBodyGeo,
      pipDomeGeo,
      pipOneDomeGeo,
      pipRimGeo,
      pipOneRimGeo,
      contactShadowGeo
    );

    const dieMicroBump = createDieMicroBumpTexture(maxAnisotropy);
    const contactShadowTex = createContactShadowTexture();
    texturesToDispose.push(dieMicroBump, contactShadowTex);

    const diceRigs: DieRig[] = [];

    for (let d = 0; d < 2; d++) {
      const bodyMat = new THREE.MeshPhysicalMaterial({
        color: initPalette.bodyColor,
        roughness: initPalette.bodyRoughness,
        metalness: initPalette.bodyMetalness,
        clearcoat: initPalette.bodyClearcoat,
        clearcoatRoughness: initPalette.bodyClearcoatRoughness,
        emissive: initPalette.bodyEmissive,
        emissiveIntensity: initPalette.bodyEmissiveIntensity,
        bumpMap: dieMicroBump,
        bumpScale: 0.005,
      });

      const pipMat = new THREE.MeshPhysicalMaterial({
        color: initPalette.pipColor,
        roughness: initPalette.pipRoughness,
        metalness: initPalette.pipMetalness,
        clearcoat: 0.8,
        clearcoatRoughness: 0.1,
        emissive: initPalette.pipEmissive,
        emissiveIntensity: initPalette.pipEmissiveIntensity,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });

      const pipOneMat = new THREE.MeshPhysicalMaterial({
        color: initPalette.pipOneColor,
        roughness: initPalette.pipRoughness,
        metalness: initPalette.pipMetalness,
        clearcoat: 0.9,
        clearcoatRoughness: 0.08,
        emissive: initPalette.pipOneEmissive,
        emissiveIntensity: initPalette.pipEmissiveIntensity,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });

      const pipRimMat = new THREE.MeshStandardMaterial({
        color: initPalette.pipRimColor,
        metalness: initPalette.pipRimMetalness,
        roughness: initPalette.pipRimRoughness,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });

      materialsToDispose.push(bodyMat, pipMat, pipOneMat, pipRimMat);

      const dieGroup = new THREE.Group();
      const bodyMesh = new THREE.Mesh(dieBodyGeo, bodyMat);
      bodyMesh.castShadow = !isSoftwareGl;
      bodyMesh.receiveShadow = !isSoftwareGl;
      dieGroup.add(bodyMesh);

      // Build all 6 faces with sculpted 3D recessed metallic rims & enamel domes
      for (const cfg of FACE_CONFIGS) {
        const faceGroup = new THREE.Group();
        faceGroup.position.set(cfg.position[0], cfg.position[1], cfg.position[2]);
        faceGroup.rotation.set(cfg.rotation[0], cfg.rotation[1], cfg.rotation[2]);

        const isOneFace = cfg.face === 1;
        const domeGeo = isOneFace ? pipOneDomeGeo : pipDomeGeo;
        const rimGeo = isOneFace ? pipOneRimGeo : pipRimGeo;
        const domeMat = isOneFace ? pipOneMat : pipMat;

        for (const [px, py] of cfg.pips) {
          const rim = new THREE.Mesh(rimGeo, pipRimMat);
          rim.position.set(px, py, 0.0025);
          faceGroup.add(rim);

          const dome = new THREE.Mesh(domeGeo, domeMat);
          dome.position.set(px, py, 0.0015);
          faceGroup.add(dome);
        }

        dieGroup.add(faceGroup);
      }

      scene.add(dieGroup);

      // Soft dynamic contact shadow grounding plane
      const shadowMat = new THREE.MeshBasicMaterial({
        map: contactShadowTex,
        transparent: true,
        opacity: 0.58,
        depthWrite: false,
      });
      materialsToDispose.push(shadowMat);

      const shadowMesh = new THREE.Mesh(contactShadowGeo, shadowMat);
      shadowMesh.rotation.x = -Math.PI / 2;
      shadowMesh.position.y = 0.016;
      scene.add(shadowMesh);

      diceRigs.push({
        group: dieGroup,
        bodyMat,
        pipMat,
        pipOneMat,
        pipRimMat,
        shadowMesh,
        shadowMat,
      });
    }

    // ------------------------------------------------------------------
    // 3. Floor Impact Ripple Rings (for crisp kinetic bounce feedback)
    // ------------------------------------------------------------------
    const impactRingGeo = new THREE.RingGeometry(0.32, 0.42, 32);
    geometriesToDispose.push(impactRingGeo);
    const impactRings: ImpactRingState[] = [];
    for (let r = 0; r < 3; r++) {
      const mat = new THREE.MeshBasicMaterial({
        color: initPalette.impactRingColor,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      materialsToDispose.push(mat);
      const mesh = new THREE.Mesh(impactRingGeo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.y = 0.022;
      mesh.visible = false;
      scene.add(mesh);
      impactRings.push({
        mesh,
        mat,
        active: false,
        startTime: 0,
        duration: 0.36,
      });
    }
    let nextRingIdx = 0;

    const triggerImpactRing = (x: number, z: number, nowSec: number, intensity: number) => {
      const ring = impactRings[nextRingIdx % impactRings.length];
      nextRingIdx++;
      ring.active = true;
      ring.startTime = nowSec;
      ring.duration = 0.28 + intensity * 0.14;
      ring.mesh.position.set(x, 0.022, z);
      ring.mesh.scale.setScalar(0.55);
      ring.mat.opacity = Math.min(0.65, 0.25 + intensity * 0.45);
      ring.mesh.visible = true;
    };

    // Pre-warm shaders once on hardware GPU (skip on software WebGL per skill)
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // ------------------------------------------------------------------
    // 4. Software-WebGL-Safe Render Scheduler & Physics Playback Loop
    // ------------------------------------------------------------------
    let disposed = false;
    let frameId = 0;
    let timeoutId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let activeSim: DiceRollSimulation | null = null;
    let activeRollSeqId = -1;
    let rollStartMs = 0;
    let nextBounceIdx = 0;
    let camShakeAmp = 0;
    let currentPalette = initPalette;
    let currentUsedFlags: boolean[] = [...usedFlags];

    const cancelScheduled = () => {
      if (frameId) {
        cancelAnimationFrame(frameId);
        frameId = 0;
      }
      if (timeoutId) {
        window.clearTimeout(timeoutId);
        timeoutId = 0;
      }
      renderBusy = false;
      renderDirty = false;
    };

    /** Wait for software WebGL draw completion before scheduling next frame */
    const afterDraw = (cb: () => void) => {
      if (disposed) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            timeoutId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            timeoutId = window.setTimeout(cb, 80);
          }
        };
        timeoutId = window.setTimeout(poll, 5);
      } else {
        timeoutId = window.setTimeout(cb, 80);
      }
    };

    const syncShadowForDie = (rig: DieRig) => {
      const y = rig.group.position.y;
      const heightAboveFloor = Math.max(0, y - DIE_HALF);
      rig.shadowMesh.position.x = rig.group.position.x;
      rig.shadowMesh.position.z = rig.group.position.z;
      const scale = Math.max(0.52, 1.0 - heightAboveFloor * 0.17);
      rig.shadowMesh.scale.setScalar(scale);
      rig.shadowMat.opacity = Math.max(0.14, 0.58 - heightAboveFloor * 0.16);
    };

    const applyUsedVisuals = (used: boolean[]) => {
      currentUsedFlags = used;
      for (let i = 0; i < 2; i++) {
        const rig = diceRigs[i];
        const isUsed = Boolean(used[i]);
        _baseColor.setHex(currentPalette.bodyColor);
        if (isUsed) {
          _dimColor.setHex(currentPalette.bgHex);
          _baseColor.lerp(_dimColor, 0.34);
          rig.bodyMat.color.copy(_baseColor);
          rig.bodyMat.clearcoat = currentPalette.bodyClearcoat * 0.45;
          rig.group.scale.setScalar(0.92);
        } else {
          rig.bodyMat.color.copy(_baseColor);
          rig.bodyMat.clearcoat = currentPalette.bodyClearcoat;
          rig.group.scale.setScalar(1.0);
        }
      }
    };

    const renderOnce = () => {
      if (disposed) return;
      renderer.render(scene, camera);
    };

    /** Coalesced on-demand single frame render for static/idle state */
    const requestRender = () => {
      if (disposed || activeSim) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        frameId = 0;
        if (disposed) return;
        renderDirty = false;
        renderOnce();
        const done = () => {
          renderBusy = false;
          if (renderDirty && !disposed && !activeSim) {
            requestRender();
          }
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    };

    /** Active rigid-body roll playback tick (elapsed wall-clock time driven) */
    const tickRoll = () => {
      if (disposed || !activeSim) return;

      const nowMs = performance.now();
      const elapsedSec = Math.max(0, (nowMs - rollStartMs) / 1000);
      const sim = activeSim;
      const dieCount = sim.targetFaces.length;

      // Trigger bounce sound & floor impact rings at exact physics collision timestamps
      while (
        nextBounceIdx < sim.bounces.length &&
        sim.bounces[nextBounceIdx].time <= elapsedSec
      ) {
        const ev = sim.bounces[nextBounceIdx];
        nextBounceIdx++;
        onBounceRef.current?.(ev.intensity, ev.kind);
        if (ev.kind === 'floor' && ev.intensity > 0.25) {
          triggerImpactRing(ev.x, ev.z, nowMs / 1000, ev.intensity);
          camShakeAmp = Math.min(0.055, camShakeAmp + ev.intensity * 0.04);
        }
      }

      // Pose each active die along the exact pre-simulated physics trajectory
      for (let i = 0; i < 2; i++) {
        const rig = diceRigs[i];
        const visible = i < dieCount;
        rig.group.visible = visible;
        rig.shadowMesh.visible = visible;
        if (visible) {
          sampleSimulationPose(sim, i, elapsedSec, _pos, _quat, _quatScratch);
          rig.group.position.copy(_pos);
          rig.group.quaternion.copy(_quat);
          syncShadowForDie(rig);
        }
      }

      // Update expanding floor impact rings
      const nowSec = nowMs / 1000;
      let anyRingActive = false;
      for (const ring of impactRings) {
        if (!ring.active) continue;
        const p = (nowSec - ring.startTime) / ring.duration;
        if (p >= 1) {
          ring.active = false;
          ring.mesh.visible = false;
        } else {
          anyRingActive = true;
          const easeOut = 1 - Math.pow(1 - p, 2.5);
          ring.mesh.scale.setScalar(0.55 + easeOut * 1.45);
          ring.mat.opacity = (1 - p) * 0.55;
        }
      }

      // Subtle damped tactile camera impact recoil
      if (camShakeAmp > 0.001) {
        const sx = Math.sin(nowMs * 0.065) * camShakeAmp;
        const sy = Math.cos(nowMs * 0.082) * camShakeAmp * 0.7;
        camera.position
          .copy(baseCamTarget)
          .addScaledVector(baseCamDir, baseCamDist);
        camera.position.x += sx;
        camera.position.y += sy;
        camera.lookAt(baseCamTarget);
        camShakeAmp *= 0.82;
      } else {
        camShakeAmp = 0;
        camera.position
          .copy(baseCamTarget)
          .addScaledVector(baseCamDir, baseCamDist);
        camera.lookAt(baseCamTarget);
      }

      renderOnce();

      const simFinished = elapsedSec >= sim.duration;
      if (simFinished && !anyRingActive && camShakeAmp === 0) {
        const settledSeq = activeRollSeqId;
        activeSim = null;
        // Guarantee final camera alignment & exact settled pose
        camera.position
          .copy(baseCamTarget)
          .addScaledVector(baseCamDir, baseCamDist);
        camera.lookAt(baseCamTarget);
        onRollSettledRef.current?.(settledSeq);
        return;
      }

      if (simFinished) {
        // Trigger game commit right when dice physically stop, while final ripple finishes cleanly
        if (activeRollSeqId !== -1) {
          const settledSeq = activeRollSeqId;
          activeRollSeqId = -1;
          onRollSettledRef.current?.(settledSeq);
        }
        // Clear remaining tiny ripple/shake fast so software WebGL returns to idle promptly
        if (isSoftwareGl) {
          for (const ring of impactRings) {
            ring.active = false;
            ring.mesh.visible = false;
          }
          camShakeAmp = 0;
          activeSim = null;
          renderOnce();
          return;
        }
      }

      if (isSoftwareGl) {
        afterDraw(tickRoll);
      } else {
        frameId = requestAnimationFrame(tickRoll);
      }
    };

    const setIdleState = (vals: number[], used: boolean[]) => {
      cancelScheduled();
      activeSim = null;
      activeRollSeqId = -1;
      camShakeAmp = 0;
      for (const ring of impactRings) {
        ring.active = false;
        ring.mesh.visible = false;
      }

      const count = Math.min(2, Math.max(1, vals.length));
      for (let i = 0; i < 2; i++) {
        const rig = diceRigs[i];
        const visible = i < count;
        rig.group.visible = visible;
        rig.shadowMesh.visible = visible;
        if (visible) {
          const restX = count === 1 ? 0 : i === 0 ? -0.82 : 0.82;
          const restZ = count === 1 ? 0.04 : i === 0 ? -0.06 : 0.1;
          const restYaw = count === 1 ? 0.18 : i === 0 ? -0.22 : 0.28;
          rig.group.position.set(restX, DIE_HALF, restZ);
          rig.group.quaternion.copy(getRestQuaternionForTopFace(vals[i], restYaw));
          syncShadowForDie(rig);
        }
      }
      applyUsedVisuals(used);
      camera.position
        .copy(baseCamTarget)
        .addScaledVector(baseCamDir, baseCamDist);
      camera.lookAt(baseCamTarget);
      requestRender();
    };

    const startRoll = (vals: number[], seqId: number, used: boolean[]) => {
      cancelScheduled();
      renderBusy = false;
      renderDirty = false;
      applyUsedVisuals(used);

      // Run fresh genuine 3D rigid-body physics rollout (~0.2ms)
      const sim = simulateDiceThrow(vals);
      activeSim = sim;
      activeRollSeqId = seqId;
      rollStartMs = performance.now();
      nextBounceIdx = 0;
      camShakeAmp = 0;

      for (const ring of impactRings) {
        ring.active = false;
        ring.mesh.visible = false;
      }

      // Immediately start motion playback
      tickRoll();
    };

    const applyTheme = (nextThemeId: ThemeId) => {
      const p = DICE_STUDIO_PALETTES[nextThemeId];
      currentPalette = p;

      scene.background = new THREE.Color(p.bgHex);
      scene.fog = new THREE.FogExp2(p.bgHex, 0.032);

      hemiLight.color.setHex(p.hemiSkyColor);
      hemiLight.groundColor.setHex(p.hemiGroundColor);
      hemiLight.intensity = p.hemiIntensity;

      keyLight.color.setHex(p.keyLightColor);
      keyLight.intensity = p.keyLightIntensity;

      rimLight.color.setHex(p.rimLightColor);
      rimLight.intensity = p.rimLightIntensity;

      // Replace procedural tray floor textures cleanly
      const oldMaps = activeFloorTextures;
      activeFloorTextures = createTrayFloorTextures(nextThemeId, maxAnisotropy);
      floorMat.map = activeFloorTextures.map;
      floorMat.bumpMap = activeFloorTextures.bumpMap;
      floorMat.needsUpdate = true;
      oldMaps.map.dispose();
      oldMaps.bumpMap.dispose();

      wallMat.color.setHex(p.trayWallColor);
      wallMat.roughness = p.trayWallRoughness;
      wallMat.metalness = p.trayWallMetalness;

      trimMat.color.setHex(p.trayTrimColor);
      trimMat.roughness = p.trayTrimRoughness;
      trimMat.metalness = p.trayTrimMetalness;
      trimMat.emissive.setHex(p.trayTrimEmissive);
      trimMat.emissiveIntensity = p.trayTrimEmissiveIntensity;

      for (const rig of diceRigs) {
        rig.bodyMat.roughness = p.bodyRoughness;
        rig.bodyMat.metalness = p.bodyMetalness;
        rig.bodyMat.clearcoatRoughness = p.bodyClearcoatRoughness;
        rig.bodyMat.emissive.setHex(p.bodyEmissive);
        rig.bodyMat.emissiveIntensity = p.bodyEmissiveIntensity;

        rig.pipMat.color.setHex(p.pipColor);
        rig.pipMat.roughness = p.pipRoughness;
        rig.pipMat.metalness = p.pipMetalness;
        rig.pipMat.emissive.setHex(p.pipEmissive);
        rig.pipMat.emissiveIntensity = p.pipEmissiveIntensity;

        rig.pipOneMat.color.setHex(p.pipOneColor);
        rig.pipOneMat.roughness = p.pipRoughness;
        rig.pipOneMat.metalness = p.pipMetalness;
        rig.pipOneMat.emissive.setHex(p.pipOneEmissive);
        rig.pipOneMat.emissiveIntensity = p.pipEmissiveIntensity;

        rig.pipRimMat.color.setHex(p.pipRimColor);
        rig.pipRimMat.metalness = p.pipRimMetalness;
        rig.pipRimMat.roughness = p.pipRimRoughness;
      }

      for (const ring of impactRings) {
        ring.mat.color.setHex(p.impactRingColor);
      }

      applyUsedVisuals(currentUsedFlags);
      requestRender();
    };

    controllerRef.current = {
      applyTheme,
      setIdleState,
      startRoll,
      updateUsedFlags: (u) => {
        applyUsedVisuals(u);
        requestRender();
      },
    };

    // Place initial resting dice immediately
    setIdleState(values, usedFlags);

    // Responsive ResizeObserver
    const resizeObserver = new ResizeObserver((entries) => {
      if (disposed) return;
      for (const entry of entries) {
        const w = Math.max(180, Math.floor(entry.contentRect.width));
        const h = Math.max(140, Math.floor(entry.contentRect.height));
        renderer.setSize(w, h, false);
        updateCameraProjection(w, h);
        requestRender();
      }
    });
    resizeObserver.observe(container);

    return () => {
      disposed = true;
      cancelScheduled();
      resizeObserver.disconnect();
      controllerRef.current = null;

      activeFloorTextures.map.dispose();
      activeFloorTextures.bumpMap.dispose();
      for (const t of texturesToDispose) t.dispose();
      for (const g of geometriesToDispose) g.dispose();
      for (const m of materialsToDispose) m.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
    // Intentionally mounted once — props synchronize imperatively via controllerRef
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!fallback || !isRolling) return;
    const timer = window.setTimeout(() => onRollSettledRef.current?.(rollSequenceId), 450);
    return () => window.clearTimeout(timer);
  }, [fallback, isRolling, rollSequenceId]);

  // Sync theme materials live without recreating WebGL context
  useEffect(() => {
    controllerRef.current?.applyTheme(themeId);
  }, [themeId]);

  // Trigger a fresh 3D rigid-body physics throw whenever rollSequenceId increments
  useEffect(() => {
    const ctrl = controllerRef.current;
    if (!ctrl) return;

    if (rollSequenceId !== lastRollSeqRef.current) {
      lastRollSeqRef.current = rollSequenceId;
      if (isRolling) {
        ctrl.startRoll(values, rollSequenceId, usedFlags);
        return;
      }
    }

    if (!isRolling) {
      ctrl.setIdleState(values, usedFlags);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rollSequenceId, isRolling, values.join(',')]);

  // Sync consumed-die indicator smoothly during 2-dice split moves
  useEffect(() => {
    if (!isRolling) {
      controllerRef.current?.updateUsedFlags(usedFlags);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [usedFlags.join(','), isRolling]);

  return (
    <div
      className="relative w-full h-[200px] sm:h-[212px] rounded-xl overflow-hidden select-none"
      data-testid="dice-3d-stage"
      data-faces={values.join(',')}
      data-rolling={isRolling ? 'true' : 'false'}
      role="img"
      aria-label={
        isRolling
          ? 'Xúc xắc 3D đang lăn trong khay'
          : `Mặt trên xúc xắc 3D: ${values.join(' và ')}`
      }
    >
      {/* Dedicated empty mount node for Three.js WebGLRenderer canvas */}
      <div
        ref={mountRef}
        className="w-full h-full"
        data-testid="dice-3d-canvas-host"
      />
      {fallback && <div className="absolute inset-0 flex items-center justify-center gap-3 bg-stone-900 text-amber-200 text-6xl" aria-hidden="true">
        {values.map((v, i) => <span key={i} className={isRolling ? 'animate-pulse' : ''}>{['⚀','⚁','⚂','⚃','⚄','⚅'][v - 1]}</span>)}
      </div>}
    </div>
  );
};
