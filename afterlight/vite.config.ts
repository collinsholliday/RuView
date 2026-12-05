import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    open: false,
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
    minify: 'esbuild',
  },
  // Poly Haven CDN assets are fetched at runtime; keep them out of the bundle.
  assetsInclude: ['**/*.hdr', '**/*.jpg', '**/*.png', '**/*.json'],
})
