/**
 * AFTERLIGHT — remote asset loading with procedural fallback.
 *
 * Poly Haven assets (CC0) are fetched from their public CDN at runtime. Nothing
 * is bundled, nothing requires an API key, and every load is wrapped so that a
 * network/CORS/decode failure degrades gracefully to procedurally generated
 * materials. The world stays playable offline.
 *
 * Attribution credits live in ASSETS.md and are rendered in the UI.
 */

import * as pc from 'playcanvas';
import {
  buildProceduralTextures,
  buildEmissiveTeal,
  buildStarryCubemap,
} from './procedural';

export const POLYHAVEN_URLS = {
  hdr: 'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/4k/moonless_golf_4k.hdr',
  diff: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/4k/coast_sand_rocks_02/coast_sand_rocks_02_diff_4k.jpg',
  normal: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/4k/coast_sand_rocks_02/coast_sand_rocks_02_nor_gl_4k.jpg',
  roughness: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/4k/coast_sand_rocks_02/coast_sand_rocks_02_rough_4k.jpg',
  ao: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/4k/coast_sand_rocks_02/coast_sand_rocks_02_ao_4k.jpg',
} as const;

export interface LoadedAssets {
  skybox: pc.Texture;             // cubemap (HDR-derived or procedural starry)
  envAtlas: pc.Texture | null;    // prefiltered IBL atlas from HDR, or null
  terrain: {
    albedo: pc.Texture;
    normal: pc.Texture;
    roughness: pc.Texture;
    ao: pc.Texture;
  };
  emissiveTeal: pc.Texture;
  noise: pc.Texture;
  fallback: boolean;              // true when remote assets failed
}

/** Fetch an image URL and return an ImageBitmap, or null on any failure. */
export const loadImageBitmap = async (url: string): Promise<ImageBitmap | null> => {
  try {
    const res = await fetch(url, { cache: 'default' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const blob = await res.blob();
    return await createImageBitmap(blob);
  } catch (e) {
    console.warn('[afterlight] failed to load image', url, e);
    return null;
  }
};

export const loadTexture = async (
  device: pc.GraphicsDevice,
  url: string,
  { srgb = false, flipY = true }: { srgb?: boolean; flipY?: boolean } = {},
): Promise<pc.Texture | null> => {
  const img = await loadImageBitmap(url);
  if (!img) return null;
  try {
    const t = new pc.Texture(device, {
      name: url.split('/').pop() || 'texture',
      width: img.width,
      height: img.height,
      format: srgb ? pc.PIXELFORMAT_SRGBA8 : pc.PIXELFORMAT_RGBA8,
      flipY,
      mipmaps: true,
    });
    t.setSource(img);
    img.close();
    return t;
  } catch (e) {
    console.warn('[afterlight] failed to create texture from', url, e);
    img.close();
    return null;
  }
};

/* ---------- RGBE (.hdr) parser ---------- */

interface HRDRaw { width: number; height: number; data: Float32Array; } // RGBA linear

const readLine = (u8: Uint8Array, pos: number): { line: string; pos: number } => {
  const start = pos;
  while (pos < u8.length && u8[pos] !== 0x0a) pos++;
  const line = new TextDecoder().decode(u8.subarray(start, pos));
  if (pos < u8.length) pos++; // consume \n
  return { line, pos };
};

export const parseHDR = (buffer: ArrayBuffer): HRDRaw | null => {
  try {
    const u8 = new Uint8Array(buffer);
    let pos = 0;

    const sigLine = readLine(u8, 0);
    if (!sigLine.line.includes('RADIANCE')) return null;
    pos = sigLine.pos;

    let width = 0;
    let height = 0;
    let rle = false;

    // Header lines until blank line.
    while (pos < u8.length) {
      const { line, pos: next } = readLine(u8, pos);
      pos = next;
      const trimmed = line.trim();
      if (trimmed === '') break;
      const mY = trimmed.match(/[-+]Y\s*(\d+)/);
      const mX = trimmed.match(/[-+]X\s*(\d+)/);
      if (mY) height = parseInt(mY[1], 10);
      if (mX) width = parseInt(mX[1], 10);
      if (!width && !height) {
        const mDim = trimmed.match(/(\d+)\s+(\d+)/);
        if (mDim) {
          width = parseInt(mDim[1], 10);
          height = parseInt(mDim[2], 10);
        }
      }
    }

    if (width <= 0 || height <= 0) return null;

    // RLE detection: first data bytes. 0x02 0x02 <hi><lo==width> => RLE.
    const b0 = pos < u8.length ? u8[pos] : -1;
    const b1 = pos + 1 < u8.length ? u8[pos + 1] : -1;
    const b2 = pos + 2 < u8.length ? u8[pos + 2] : -1;
    const b3 = pos + 3 < u8.length ? u8[pos + 3] : -1;
    if (b0 === 0x02 && b1 === 0x02 && ((b2 << 8) | b3) === width) {
      rle = true;
      pos += 4;
    }

    const numPixels = width * height;
    const data = new Float32Array(numPixels * 4);
    let idx = 0;

    const decodeChannelRLE = (count: number): number[] => {
      const out: number[] = [];
      while (out.length < count) {
        const byte = u8[pos++];
        if (byte > 128) {
          const run = byte - 128;
          const val = u8[pos++];
          for (let i = 0; i < run && out.length < count; i++) out.push(val);
        } else {
          for (let i = 0; i < byte && out.length < count; i++) out.push(u8[pos++]);
        }
      }
      return out;
    };

    if (rle) {
      // RLE: per scanline, channels R,G,B,E each run-length encoded.
      for (let y = 0; y < height; y++) {
        const channels: number[][] = [];
        for (let c = 0; c < 4; c++) channels.push(decodeChannelRLE(width));
        for (let x = 0; x < width; x++) {
          const r = channels[0][x];
          const g = channels[1][x];
          const b = channels[2][x];
          const e = channels[3][x];
          if (e === 0) {
            data[idx] = 0; data[idx + 1] = 0; data[idx + 2] = 0; data[idx + 3] = 1;
          } else {
            const scale = (2 ** (e - 128)) / 256;
            data[idx] = r * scale;
            data[idx + 1] = g * scale;
            data[idx + 2] = b * scale;
            data[idx + 3] = 1;
          }
          idx += 4;
        }
      }
    } else {
      // Raw: per pixel R,G,B,E interleaved starting at pos.
      let p = pos;
      for (let i = 0; i < numPixels; i++) {
        const r = u8[p++];
        const g = u8[p++];
        const b = u8[p++];
        const e = u8[p++];
        if (e === 0) {
          data[idx] = 0; data[idx + 1] = 0; data[idx + 2] = 0; data[idx + 3] = 1;
        } else {
          const scale = (2 ** (e - 128)) / 256;
          data[idx] = r * scale;
          data[idx + 1] = g * scale;
          data[idx + 2] = b * scale;
          data[idx + 3] = 1;
        }
        idx += 4;
      }
    }

    return { width, height, data };
  } catch (e) {
    console.warn('[afterlight] HDR parse failed', e);
    return null;
  }
};

export const loadHdrEquirect = async (
  device: pc.GraphicsDevice,
  url: string,
): Promise<pc.Texture | null> => {
  try {
    const res = await fetch(url, { cache: 'default' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const ab = await res.arrayBuffer();
    const hdr = parseHDR(ab);
    if (!hdr) return null;

    // Tone map HDR to RGBA8 (universally supported) and upload via a canvas.
    const tonemapped = new Uint8ClampedArray(hdr.width * hdr.height * 4);
    for (let i = 0; i < hdr.data.length; i += 4) {
      const t = (v: number) => v / (1 + v);
      tonemapped[i] = Math.round(Math.min(1, t(hdr.data[i])) * 255);
      tonemapped[i + 1] = Math.round(Math.min(1, t(hdr.data[i + 1])) * 255);
      tonemapped[i + 2] = Math.round(Math.min(1, t(hdr.data[i + 2])) * 255);
      tonemapped[i + 3] = 255;
    }
    const canvas = document.createElement('canvas');
    canvas.width = hdr.width;
    canvas.height = hdr.height;
    const ctx = canvas.getContext('2d')!;
    ctx.putImageData(new ImageData(tonemapped, hdr.width, hdr.height), 0, 0);

    const texture = new pc.Texture(device, {
      name: 'moonless_golf_hdr',
      width: hdr.width,
      height: hdr.height,
      format: pc.PIXELFORMAT_RGBA8,
      flipY: false,
      mipmaps: false,
    });
    texture.setSource(canvas);
    texture.projection = pc.TEXTUREPROJECTION_EQUIRECT;
    return texture;
  } catch (e) {
    console.warn('[afterlight] failed to load HDR', url, e);
    return null;
  }
};

/**
 * Load every Poly Haven asset, falling back to procedural textures on failure.
 */
export const loadAssets = async (
  device: pc.GraphicsDevice,
): Promise<LoadedAssets> => {
  const fallback = buildProceduralTextures(device);
  const emissiveTeal = buildEmissiveTeal(device);

  const [diff, normal, roughness, ao] = await Promise.all([
    loadTexture(device, POLYHAVEN_URLS.diff),
    loadTexture(device, POLYHAVEN_URLS.normal),
    loadTexture(device, POLYHAVEN_URLS.roughness),
    loadTexture(device, POLYHAVEN_URLS.ao),
  ]);

  const hdr = await loadHdrEquirect(device, POLYHAVEN_URLS.hdr);

  // Always have a skybox (procedural stars), upgraded to HDR-derived cubemap
  // when the Poly Haven HDRI loads and converts successfully.
  let skybox: pc.Texture = buildStarryCubemap(device);
  if (hdr) {
    try {
      skybox = pc.EnvLighting.generateSkyboxCubemap(hdr, 256);
    } catch (e) {
      console.warn('[afterlight] HDR skybox cubemap failed, using procedural', e);
    }
  }
  // envAtlas is intentionally null: prefiltering is expensive on the main thread
  // and not required for a night scene; ambient light provides base illumination.
  const envAtlas: pc.Texture | null = null;

  const terrain = {
    albedo: diff ?? fallback.albedo,
    normal: normal ?? fallback.normal,
    roughness: roughness ?? fallback.roughness,
    ao: ao ?? fallback.ao,
  };

  return {
    skybox,
    envAtlas,
    terrain,
    emissiveTeal,
    noise: fallback.noise,
    fallback: !(diff && normal && roughness && ao && hdr),
  };
};
