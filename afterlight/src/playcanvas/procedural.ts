/**
 * AFTERLIGHT — procedural fallback materials/textures.
 *
 * Generated entirely on the CPU/canvas, zero network. Used when Poly Haven
 * remote assets fail to load (network, CORS, decode) so the world remains
 * playable and good-looking offline.
 */

import * as pc from 'playcanvas';

export interface ProceduralTextures {
  albedo: pc.Texture;
  normal: pc.Texture;
  roughness: pc.Texture;
  ao: pc.Texture;
  emissive: pc.Texture;
  noise: pc.Texture;
}

/** Deterministic noise canvas. */
const makeCanvas = (w = 512, h = 512) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
};

const seededRandom = (seed: number) => {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return (s >>> 0) / 4294967296;
  };
};

/** Fill a canvas with a drawn image, return the canvas. */
const fillPattern = (
  w: number,
  h: number,
  paint: (ctx: CanvasRenderingContext2D) => void,
): HTMLCanvasElement => {
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d')!;
  paint(ctx);
  return c;
};

/**
 * Build a full procedural material set for the obsidian terrain + rock.
 * Returns textures only (caller builds a StandardMaterial).
 */
export const buildProceduralTextures = (
  device: pc.GraphicsDevice,
): ProceduralTextures => {
  const rand = seededRandom(0x1a2b3c4d);
  const w = 512;
  const h = 512;

  // Albedo: dark obsidian with subtle sandy/grain variation and teal veins.
  const albedo = fillPattern(w, h, (ctx) => {
    const id = ctx.getImageData(0, 0, w, h);
    const d = id.data;
    for (let i = 0; i < d.length; i += 4) {
      const n = rand();
      const g = Math.sin(i * 0.07) * 0.5 + 0.5;
      const base = 8 + n * 20; // very dark
      const teal = g * 14; // faint teal tint
      d[i] = Math.min(255, base + teal * 0.25);     // R
      d[i + 1] = Math.min(255, base + 30 + teal);   // G (slightly teal)
      d[i + 2] = Math.min(255, base + 50 + teal * 1.5); // B (cool)
      d[i + 3] = 255;
    }
    ctx.putImageData(id, 0, 0);
    // teal crystalline veins
    ctx.strokeStyle = 'rgba(96, 230, 200, 0.18)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let v = 0; v < 14; v++) {
      const x1 = rand() * w;
      const y1 = rand() * h;
      const x2 = x1 + (rand() - 0.5) * 120;
      const y2 = y1 + (rand() - 0.5) * 120;
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
    }
    ctx.stroke();
  });

  // Normal: mostly flat with gentle noise.
  const normal = fillPattern(w, h, (ctx) => {
    const id = ctx.getImageData(0, 0, w, h);
    const d = id.data;
    for (let i = 0; i < d.length; i += 4) {
      d[i] = 128 + rand() * 40 - 20;
      d[i + 1] = 128 + rand() * 40 - 20;
      d[i + 2] = 255;
      d[i + 3] = 255;
    }
    ctx.putImageData(id, 0, 0);
  });

  // Roughness: rock is rough.
  const roughness = fillPattern(w, h, (ctx) => {
    const id = ctx.getImageData(0, 0, w, h);
    const d = id.data;
    for (let i = 0; i < d.length; i += 4) {
      const v = 70 + rand() * 60;
      d[i] = v; d[i + 1] = v; d[i + 2] = v; d[i + 3] = 255;
    }
    ctx.putImageData(id, 0, 0);
  });

  // AO: mid.
  const ao = fillPattern(w, h, (ctx) => {
    const id = ctx.getImageData(0, 0, w, h);
    const d = id.data;
    for (let i = 0; i < d.length; i += 4) {
      const v = 150 + rand() * 60;
      d[i] = v; d[i + 1] = v; d[i + 2] = v; d[i + 3] = 255;
    }
    ctx.putImageData(id, 0, 0);
  });

  // Emissive: black (terrain not emissive).
  const emissive = fillPattern(w, h, (ctx) => {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, w, h);
  });

  // Noise: generic grain for crystals/water distortion.
  const noise = fillPattern(w, h, (ctx) => {
    const id = ctx.getImageData(0, 0, w, h);
    const d = id.data;
    for (let i = 0; i < d.length; i += 4) {
      const v = rand() * 255;
      d[i] = v; d[i + 1] = v; d[i + 2] = v; d[i + 3] = 255;
    }
    ctx.putImageData(id, 0, 0);
  });

  const upload = (canvas: HTMLCanvasElement): pc.Texture => {
    const t = new pc.Texture(device, {
      name: 'procedural',
      width: canvas.width,
      height: canvas.height,
      format: pc.PIXELFORMAT_RGBA8,
      flipY: false,
      mipmaps: true,
    });
    t.setSource(canvas);
    return t;
  };

  return {
    albedo: upload(albedo),
    normal: upload(normal),
    roughness: upload(roughness),
    ao: upload(ao),
    emissive: upload(emissive),
    noise: upload(noise),
  };
};

/** Build a glowing teal emissive texture for the river / crystals. */
export const buildEmissiveTeal = (
  device: pc.GraphicsDevice,
  size = 256,
): pc.Texture => {
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d')!;
  const gradient = ctx.createRadialGradient(
    size / 2, size / 2, size * 0.05,
    size / 2, size / 2, size * 0.5,
  );
  gradient.addColorStop(0, '#60e6c8');
  gradient.addColorStop(0.35, '#22c55e');
  gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  const t = new pc.Texture(device, {
    name: 'procedural-emissive-teal',
    width: size,
    height: size,
    format: pc.PIXELFORMAT_RGBA8,
    flipY: false,
    mipmaps: true,
  });
  t.setSource(c);
  return t;
};

/** Build a starry night cubemap (6 faces) used when the HDR sky fails. */
export const buildStarryCubemap = (
  device: pc.GraphicsDevice,
  size = 256,
): pc.Texture => {
  const faces: HTMLCanvasElement[] = [];
  const rand = seededRandom(0xfeedface);

  const drawFace = (face: number): HTMLCanvasElement => {
    const c = makeCanvas(size, size);
    const ctx = c.getContext('2d')!;
    // Night gradient: deep space at top, faint glow toward horizon.
    const up = face === 1; // +Y up
    const down = face === 3; // -Y down
    for (let y = 0; y < size; y++) {
      const t = y / size;
      let r = 4, g = 6, b = 18;
      if (up) {
        r = Math.floor(4 + t * 10); g = Math.floor(6 + t * 14); b = Math.floor(18 + t * 22);
      } else if (down) {
        // horizon glow teal at bottom of -Y face
        r = Math.floor(6 + (1 - t) * 10); g = Math.floor(14 + (1 - t) * 40); b = Math.floor(26 + (1 - t) * 30);
      } else {
        r = Math.floor(6 + t * 8); g = Math.floor(10 + t * 12); b = Math.floor(22 + t * 20);
      }
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(0, y, size, 1);
    }
    // Stars
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 420; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const br = rand();
      ctx.globalAlpha = 0.35 + br * 0.65;
      ctx.fillRect(x, y, br > 0.85 ? 2 : 1, br > 0.85 ? 2 : 1);
    }
    // Faint nebula clouds
    ctx.strokeStyle = 'rgba(96, 230, 200, 0.06)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const x = rand() * size;
      const y = rand() * size;
      ctx.moveTo(x, y);
      ctx.bezierCurveTo(
        x + rand() * 200 - 100, y + rand() * 200 - 100,
        x + rand() * 200 - 100, y + rand() * 200 - 100,
        rand() * size, rand() * size,
      );
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
    return c;
  };

  // Cubemap face order for PlayCanvas: +X, -X, +Y, -Y, +Z, -Z
  for (let f = 0; f < 6; f++) faces.push(drawFace(f));

  const cubemap = new pc.Texture(device, {
    name: 'procedural-starry-cubemap',
    cubemap: true,
    width: size,
    height: size,
    format: pc.PIXELFORMAT_RGBA8,
    flipY: false,
    mipmaps: false,
  });
  cubemap.setSource(faces);
  return cubemap;
};
