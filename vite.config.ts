/// <reference types="vitest/config" />
import { defineConfig } from 'vite';

const PORT = 24817;

export default defineConfig({
  base: './',
  server: { port: PORT, strictPort: true },
  preview: { port: PORT, strictPort: true },
  worker: { format: 'es' },
  optimizeDeps: { exclude: ['@dimforge/rapier3d-simd-compat'] },
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
});
