# AFTERLIGHT — Asset Attribution

AFTERLIGHT is a cinematic, premium 3D browser exploration prototype.

- **Engine:** PlayCanvas (MIT), https://playcanvas.com / https://github.com/playcanvas/engine
- **Framework:** React + TypeScript + Vite

## 3D / texture assets

All Poly Haven assets below are released under the **CC0** license (public domain).
No attribution is legally required, but we credit the source per Poly Haven's
recommended practice. Assets are fetched from the Poly Haven CDN at runtime;
nothing is bundled and no API key is required.

| Asset | URL | License |
|-------|-----|---------|
| Moonless Golf 4K HDRI | https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/4k/moonless_golf_4k.hdr | CC0 |
| Coast Sand Rocks 02 — diffuse 4K | https://dl.polyhaven.org/file/ph-assets/Textures/jpg/4k/coast_sand_rocks_02/coast_sand_rocks_02_diff_4k.jpg | CC0 |
| Coast Sand Rocks 02 — normal 4K | https://dl.polyhaven.org/file/ph-assets/Textures/jpg/4k/coast_sand_rocks_02/coast_sand_rocks_02_nor_gl_4k.jpg | CC0 |
| Coast Sand Rocks 02 — roughness 4K | https://dl.polyhaven.org/file/ph-assets/Textures/jpg/4k/coast_sand_rocks_02/coast_sand_rocks_02_rough_4k.jpg | CC0 |
| Coast Sand Rocks 02 — AO 4K | https://dl.polyhaven.org/file/ph-assets/Textures/jpg/4k/coast_sand_rocks_02/coast_sand_rocks_02_ao_4k.jpg | CC0 |

Source: https://polyhaven.com

## Fallback behavior

If any remote asset fails to load (network, CORS, or decode failure), the world
falls back to procedurally generated materials (dark obsidian terrain, starry
night cubemap, teal emissive river/crystals) so the scene remains playable
offline. This is an honest degradation, not a simulated AI or paid service.

## AI / companion

The companion is driven by a **local, authored dialogue/state system**
(`src/playcanvas/dialogue.ts`). It is **not** connected to a live AI model, and
nothing in this project pretends otherwise. A placeholder integration seam
(`src/ai/placeholder.ts`) documents where a free / low-cost local model could be
added later — with no API keys and no paid API calls.

## Deployment

This project is **not published or deployed**. Build it locally with
`npm run build` and preview with `npm run preview`.
