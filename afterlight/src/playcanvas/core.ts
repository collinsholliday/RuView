/**
 * AFTERLIGHT — PlayCanvas core.
 *
 * Creates the Application (WebGPU preferred, WebGL2 fallback), loads Poly Haven
 * assets with procedural fallback, builds the alien valley night scene, and
 * owns the player camera rig + movement + adaptive resolution + capture mode.
 *
 * React owns the UI overlay; this module exposes a small imperative API for
 * camera mode, quality, render scale, movement input, and capture.
 */

import * as pc from 'playcanvas';
import { loadAssets } from './assets';
import type { LoadedAssets } from './assets';
import {
  buildProceduralTextures,
  buildEmissiveTeal,
  buildStarryCubemap,
} from './procedural';
import type { QualityPreset, CameraMode } from '../state/store';

const TEAL = new pc.Color(0.28, 0.9, 0.72);
const DEEP = new pc.Color(0.015, 0.02, 0.035);
const MOON = new pc.Color(0.7, 0.85, 1);

export interface DeviceInfo {
  deviceType: 'webgpu' | 'webgl2';
  can4k: boolean;
  bestWidth: number;
  bestHeight: number;
  reason: string;
}

export interface AfterlightApp {
  readonly app: pc.Application;
  readonly device: pc.GraphicsDevice;
  readonly deviceType: 'webgpu' | 'webgl2';
  readonly ready: Promise<void>;
  setMove: (x: number, z: number) => void;
  setLook: (dx: number, dy: number) => void;
  setCameraMode: (mode: CameraMode) => void;
  setRenderScale: (s: number) => void;
  setQuality: (preset: QualityPreset) => void;
  captureFrame: () => Promise<Blob | null>;
  getDeviceInfo: () => DeviceInfo;
  getFps: () => number;
  getInteractState: () => { near: boolean; distance: number };
  setPause: (paused: boolean) => void;
  destroy: () => void;
}

const isMobile = () =>
  /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
    navigator.userAgent,
  );

export const createAfterlightApp = async (
  canvas: HTMLCanvasElement,
): Promise<AfterlightApp> => {
  // ---- Graphics device: WebGPU first, WebGL2 fallback ---------------------
  let app: pc.Application;

  try {
    app = new pc.Application(canvas, {
      graphicsDeviceOptions: {
        deviceType: pc.DEVICETYPE_WEBGPU,
      },
    });
  } catch {
    app = new pc.Application(canvas, {
      graphicsDeviceOptions: {
        deviceType: pc.DEVICETYPE_WEBGL2,
      },
    });
  }
  const deviceType: 'webgpu' | 'webgl2' =
    app.graphicsDevice.deviceType === 'webgpu' ? 'webgpu' : 'webgl2';

  // Backbuffer resolution is driven purely by renderScale (ignores DPR).
  app.graphicsDevice.maxPixelRatio = 1;

  const device = app.graphicsDevice;

  app.start();

  // ---- Mutable input / state ---------------------------------------------
  const move = new pc.Vec3(0, 0, 0);
  const look = new pc.Vec2(0, 0);
  let cameraMode: CameraMode = 'third';
  let paused = false;
  let renderScale = 1;
  let quality: QualityPreset = 'auto';

  const setRenderScale = (s: number) => {
    renderScale = Math.max(0.25, Math.min(2, s));
    applyResolution();
  };
  const applyResolution = () => {
    const cssW = canvas.clientWidth || window.innerWidth;
    const cssH = canvas.clientHeight || window.innerHeight;
    device.setResolution(
      Math.floor(cssW * renderScale),
      Math.floor(cssH * renderScale),
    );
  };
  applyResolution();

  const onResize = () => applyResolution();
  window.addEventListener('resize', onResize);

  // ---- Assets -------------------------------------------------------------
  let assets: LoadedAssets;
  try {
    assets = await loadAssets(device);
  } catch (e) {
    console.warn('[afterlight] asset load failed, full procedural fallback', e);
    const fb = buildProceduralTextures(device);
    assets = {
      skybox: buildStarryCubemap(device),
      envAtlas: null,
      terrain: fb,
      emissiveTeal: buildEmissiveTeal(device),
      noise: fb.noise,
      fallback: true,
    };
  }

  // ---- Scene setup --------------------------------------------------------
  const root = app.root;
  const scene = app.scene;

  scene.skybox = assets.skybox;
  scene.envAtlas = assets.envAtlas ?? null;
  scene.ambientLight = new pc.Color(0.018, 0.022, 0.035);
  scene.exposure = 1.15;

  const fog = scene.fog;
  fog.type = pc.FOG_EXP2;
  fog.color = new pc.Color(0.01, 0.014, 0.022);
  fog.density = 0.018;

  const addLight = (entity: pc.Entity, opts: {
    type?: string;
    color?: pc.Color;
    intensity?: number;
    shadows?: boolean;
  }) => {
    const c = entity.addComponent('light');
    if (!c) return;
    if (opts.type !== undefined) c.type = opts.type;
    if (opts.color !== undefined) c.color = opts.color;
    if (opts.intensity !== undefined) c.intensity = opts.intensity;
    if (opts.shadows !== undefined) c.light.castShadows = opts.shadows;
  };

  // Directional "moon" light
  const moon = new pc.Entity('moon');
  addLight(moon, {
    type: 'directional',
    color: MOON,
    intensity: 0.6,
    shadows: true,
  });
  moon.setEulerAngles(45, -30, 0);
  root.addChild(moon);

  // Fill light (teal accent)
  const fill = new pc.Entity('fill');
  addLight(fill, {
    type: 'directional',
    color: TEAL,
    intensity: 0.15,
  });
  fill.setEulerAngles(-60, 120, 0);
  root.addChild(fill);

  // ---- Materials ----------------------------------------------------------
  const rockMaterial = new pc.StandardMaterial();
  rockMaterial.diffuse = new pc.Color(0.06, 0.07, 0.09);
  rockMaterial.diffuseMap = assets.terrain.albedo;
  rockMaterial.normalMap = assets.terrain.normal;
  rockMaterial.gloss = 0.3;
  rockMaterial.glossMap = assets.terrain.roughness;
  rockMaterial.glossInvert = true;
  rockMaterial.aoMap = assets.terrain.ao;
  rockMaterial.useFog = true;
  rockMaterial.update();

  const emissiveMaterial = (color: pc.Color, map?: pc.Texture) => {
    const m = new pc.StandardMaterial();
    m.emissive = color;
    m.emissiveIntensity = 2.0;
    m.emissiveMap = map ?? assets.emissiveTeal;
    m.useFog = false;
    m.update();
    return m;
  };

  // ---- Terrain: obsidian plane -------------------------------------------
  const terrain = new pc.Entity('terrain');
  terrain.addComponent('model', {
    type: 'plane',
    castShadows: true,
    receiveShadows: true,
  });
  terrain.setLocalScale(400, 1, 400);
  terrain.setPosition(0, 0, 0);
  terrain.model!.material = rockMaterial;
  root.addChild(terrain);

  // ---- River: glowing teal plane -----------------------------------------
  const river = new pc.Entity('river');
  river.addComponent('model', {
    type: 'plane',
    castShadows: false,
    receiveShadows: false,
  });
  river.setLocalScale(120, 1, 30);
  river.setPosition(0, 0.02, 0);
  river.rotateLocal(90, 0, 0);
  river.model!.material = emissiveMaterial(TEAL, assets.emissiveTeal);
  root.addChild(river);

  // ---- Crystalline plants ------------------------------------------------
  const makeCrystal = (x: number, z: number, h: number, color: pc.Color) => {
    const e = new pc.Entity('crystal');
    e.addComponent('model', {
      type: 'cone',
      castShadows: true,
      receiveShadows: false,
    });
    e.setLocalScale(1.4, h, 1.4);
    e.setPosition(x, h / 2, z);
    e.model!.material = emissiveMaterial(color);
    root.addChild(e);
    return e;
  };

  const crystals: pc.Entity[] = [];
  const cluster = (cx: number, cz: number, count: number, h: number) => {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const r = 2 + Math.random() * 18;
      const c = Math.random() > 0.5 ? TEAL : new pc.Color(0.6, 0.4, 1);
      crystals.push(makeCrystal(cx + Math.cos(angle) * r, cz + Math.sin(angle) * r, h, c));
    }
  };
  const isMobileQ = (quality as string) === 'mobile';
  cluster(8, 0, isMobileQ ? 12 : 28, 6);
  cluster(-14, 10, isMobileQ ? 8 : 18, 5);
  cluster(20, -12, isMobileQ ? 10 : 22, 7);

  // ---- Rock formations ---------------------------------------------------
  const makeRock = (
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    sz: number,
  ) => {
    const e = new pc.Entity('rock');
    e.addComponent('model', {
      type: 'box',
      castShadows: true,
      receiveShadows: true,
    });
    e.setLocalScale(sx, sy, sz);
    e.setPosition(x, y, z);
    e.model!.material = rockMaterial;
    root.addChild(e);
    return e;
  };
  makeRock(-6, 3, -8, 9, 6, 9);
  makeRock(12, 2, 6, 7, 5, 7);
  makeRock(-16, 1, 14, 10, 4, 10);

  // ---- Distant monoliths -------------------------------------------------
  const makeMonolith = (x: number, z: number) => {
    const e = new pc.Entity('monolith');
    e.addComponent('model', { type: 'box', castShadows: true, receiveShadows: true });
    e.setLocalScale(2.5, 14, 2.5);
    e.setPosition(x, 7, z);
    e.model!.material = rockMaterial;
    const glow = new pc.Entity('monolith-glow');
    glow.addComponent('model', { type: 'box', castShadows: false, receiveShadows: false });
    glow.setLocalScale(2.7, 14.2, 2.7);
    glow.setPosition(0, 0, 0);
    glow.model!.material = emissiveMaterial(TEAL);
    e.addChild(glow);
    root.addChild(e);
    return e;
  };
  makeMonolith(-40, 60);
  makeMonolith(45, 55);
  makeMonolith(-55, -40);

  // ---- Companion ---------------------------------------------------------
  const companion = new pc.Entity('companion');
  companion.addComponent('model', {
    type: 'capsule',
    castShadows: true,
    receiveShadows: true,
  });
  companion.setLocalScale(1.1, 1.8, 1.1);
  companion.setPosition(5, 0.9, 6);
  companion.model!.material = emissiveMaterial(
    new pc.Color(0.2, 0.9, 0.7),
    assets.emissiveTeal,
  );
  const companionLight = new pc.Entity('companion-light');
  addLight(companionLight, {
    type: 'omni',
    color: TEAL,
    intensity: 0.8,
    shadows: false,
  });
  companionLight.setPosition(0, 1, 0);
  companion.addChild(companionLight);
  root.addChild(companion);

  const INTERACT_RADIUS = 5.5;

  // ---- Player camera rig -------------------------------------------------
  const rig = new pc.Entity('player-rig');
  rig.setPosition(0, 1.6, -6);
  root.addChild(rig);

  const yaw = new pc.Entity('yaw');
  rig.addChild(yaw);
  const pitch = new pc.Entity('pitch');
  yaw.addChild(pitch);
  const camEnt = new pc.Entity('camera');
  camEnt.addComponent('camera', {
    fov: 70,
    nearClip: 0.1,
    farClip: 400,
    clearColor: DEEP,
  });
  pitch.addChild(camEnt);
  camEnt.setLocalPosition(0, 0.2, 0);
  pitch.setLocalEulerAngles(-12, 0, 0);

  let yawDeg = 0;
  let pitchDeg = -12;

  const setCameraMode = (mode: CameraMode) => {
    cameraMode = mode;
    if (mode === 'first') {
      camEnt.setLocalPosition(0, 0, 0);
      pitch.setLocalEulerAngles(0, 0, 0);
    } else {
      camEnt.setLocalPosition(0, 0.6, 2.6);
      pitch.setLocalEulerAngles(-12, 0, 0);
    }
  };
  setCameraMode(cameraMode);

  const pointerLocked = () =>
    document.pointerLockElement === canvas;

  const onMouseMove = (e: MouseEvent) => {
    if (!pointerLocked()) return;
    look.x += e.movementX * 0.15;
    look.y += e.movementY * 0.15;
  };
  const onClick = () => {
    if (!isMobile() && !pointerLocked()) canvas.requestPointerLock();
  };
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('click', onClick);

  const moveSpeed = (quality as string) === 'mobile' ? 4.5 : 5.5;

  const updateCamera = (dt: number) => {
    // look
    yawDeg = (yawDeg + look.x) % 360;
    pitchDeg = Math.max(-80, Math.min(80, pitchDeg + look.y));
    look.set(0, 0);
    yaw.setLocalEulerAngles(0, yawDeg, 0);
    pitch.setLocalEulerAngles(pitchDeg, 0, 0);

    // move (camera-relative XZ)
    const forward = camEnt.forward.clone();
    const right = camEnt.right.clone();
    forward.y = 0;
    right.y = 0;
    forward.normalize();
    right.normalize();

    const wish = new pc.Vec3();
    wish.add2(
      forward.clone().scale(move.z),
      right.clone().scale(move.x),
    );
    if (wish.length() > 0.001) {
      wish.normalize();
    } else {
      wish.set(0, 0, 0);
    }

    const delta = wish.clone().scale(moveSpeed * dt);
    rig.translate(delta);

    // companion idle
    const t = engineTime * 1.5;
    companion.setLocalPosition(5, 0.9 + Math.sin(t) * 0.04, 6);
    companion.lookAt(rig.getPosition());
  };

  // ---- App update loop ----------------------------------------------------
  let frames = 0;
  let fpsTime = 0;
  let fps = 60;
  let engineTime = 0;

  const onUpdate = (dt: number) => {
    engineTime += dt;
    if (paused) return;
    // fold keyboard + joystick input into `move`
    {
      let x = 0;
      let z = 0;
      if (keyState['KeyW'] || keyState['ArrowUp']) z -= 1;
      if (keyState['KeyS'] || keyState['ArrowDown']) z += 1;
      if (keyState['KeyA'] || keyState['ArrowLeft']) x -= 1;
      if (keyState['KeyD'] || keyState['ArrowRight']) x += 1;
      let len = Math.sqrt(x * x + z * z);
      if (len > 0) {
        x /= len;
        z /= len;
      }
      // joystick overrides when active (touch); keyboard is used on desktop
      if (Math.abs(joyDir.x) > 0.01 || Math.abs(joyDir.y) > 0.01) {
        x = joyDir.x;
        z = joyDir.y;
      }
      move.set(x, 0, z);
    }
    updateCamera(dt);

    crystals.forEach((c, i) => {
      c.rotate(0, dt * (15 + i * 2), 0);
    });

    frames++;
    fpsTime += dt;
    if (fpsTime >= 1) {
      fps = frames;
      frames = 0;
      fpsTime = 0;
      if (fps < 30 && renderScale > 0.5) setRenderScale(renderScale * 0.9);
      else if (fps > 55 && renderScale < 1)
        setRenderScale(Math.min(1, renderScale * 1.05));
    }

    if (capturePending) {
      doCapture();
    }
  };
  app.on('update', onUpdate);

  // ---- Keyboard -----------------------------------------------------------
  const keyState: { [key: string]: boolean } = {};
  const onKeyDown = (e: KeyboardEvent) => {
    keyState[e.code] = true;
    if (e.code === 'KeyC' && !isMobile())
      setCameraMode(cameraMode === 'first' ? 'third' : 'first');
    if (e.code === 'Escape' && pointerLocked()) document.exitPointerLock();
  };
  const onKeyUp = (e: KeyboardEvent) => {
    keyState[e.code] = false;
  };
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  const onInteractKey = (e: KeyboardEvent) => {
    if (e.code === 'KeyE') onInteract();
  };
  const onInteract = () => {
    const dist = rig.getPosition().distance(companion.getPosition());
    if (dist < INTERACT_RADIUS) {
      window.dispatchEvent(new CustomEvent('al:interact'));
    }
  };
  window.addEventListener('keydown', onInteractKey);

  // ---- Touch joystick / look API (set by React touch controls) ------------
  let joyDir = new pc.Vec2(0, 0);
  const setMove = (x: number, z: number) => {
    joyDir.set(x, z);
  };
  const setLook = (dx: number, dy: number) => {
    look.x += dx;
    look.y += dy;
  };

  // ---- Quality presets -----------------------------------------------------
  const presetConfig: Record<string, { scale: number; density: number }> = {
    mobile: { scale: 0.7, density: 0.026 },
    desktop: { scale: 1, density: 0.016 },
    auto: { scale: 1, density: 0.018 },
  };
  const setQuality = (preset: QualityPreset) => {
    quality = preset;
    const cfg = presetConfig[preset as string] ?? presetConfig.auto;
    setRenderScale(cfg.scale);
    fog.density = cfg.density;
  };
  setQuality(quality);

  // ---- Device info / 4K gating -------------------------------------------
  const getDeviceInfo = (): DeviceInfo => {
    const mobile = isMobile();
    const bigScreen =
      Math.max(screen.width, screen.height) >= 3840 ||
      (screen.width * window.devicePixelRatio >= 3840 &&
        screen.height * window.devicePixelRatio >= 2160);
    const can4k = !mobile && bigScreen && deviceType === 'webgpu';
    return {
      deviceType,
      can4k,
      bestWidth: can4k ? 3840 : mobile ? 1280 : 1920,
      bestHeight: can4k ? 2160 : mobile ? 720 : 1080,
      reason: can4k
        ? 'WebGPU device on a 4K-class display'
        : mobile
          ? 'Mobile device: capped at 1280x720 for a stable frame rate'
          : deviceType === 'webgl2'
            ? 'WebGL2 fallback: 4K capture not offered on this device'
            : 'Display below 4K class or WebGPU unavailable',
    };
  };

  // ---- Capture mode --------------------------------------------------------
  let capturePending = false;
  let captureResolve: ((b: Blob | null) => void) | null = null;

  const doCapture = () => {
    capturePending = false;
    const info = getDeviceInfo();
    if (!info.can4k) {
      captureResolve?.(null);
      captureResolve = null;
      return;
    }
    const curW = device.width;
    const curH = device.height;
    device.setResolution(3840, 2160);
    app.update(1 / 60);
    app.render();
    try {
      canvas.toBlob((b: Blob | null) => {
        device.setResolution(curW, curH);
        captureResolve?.(b);
        captureResolve = null;
      }, 'image/png');
    } catch (e) {
      device.setResolution(curW, curH);
      captureResolve?.(null);
      captureResolve = null;
    }
  };

  const captureFrame = (): Promise<Blob | null> => {
    return new Promise((resolve) => {
      captureResolve = resolve;
      capturePending = true;
    });
  };

  const getFps = () => fps;

  const getInteractState = () => {
    const dist = rig.getPosition().distance(companion.getPosition());
    return { near: dist < INTERACT_RADIUS, distance: dist };
  };

  const setPause = (p: boolean) => {
    paused = p;
  };

  let readyResolve!: () => void;
  const ready = new Promise<void>((resolve) => {
    readyResolve = resolve;
  });
  // Scene is built synchronously above; resolve on the next tick so the
  // caller can proceed without waiting on a render event.
  setTimeout(readyResolve, 0);

  const destroy = () => {
    window.removeEventListener('resize', onResize);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('keydown', onInteractKey);
    canvas.removeEventListener('mousemove', onMouseMove);
    canvas.removeEventListener('click', onClick);
    app.off('update', onUpdate);
    app.destroy();
  };

  return {
    app,
    device,
    deviceType,
    ready,
    setMove,
    setLook,
    setCameraMode,
    setRenderScale,
    setQuality,
    captureFrame,
    getDeviceInfo,
    getFps,
    getInteractState,
    setPause,
    destroy,
  };
};
