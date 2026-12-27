import { defineConfig } from 'vite'
import { fileURLToPath } from 'node:url'

export default defineConfig({
  base: '/vendor/study-media/',
  build: {
    outDir: '../public/vendor/study-media', emptyOutDir: true,
    lib: { entry: fileURLToPath(new URL('./index.js', import.meta.url)), formats: ['es'], fileName: () => 'index.js' },
    sourcemap: false,
  },
  worker: { format: 'es' },
})
