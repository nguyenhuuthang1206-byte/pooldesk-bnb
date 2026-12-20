import { defineConfig } from 'vite';
import { nodePolyfills } from 'vite-plugin-node-polyfills';

export default defineConfig({
  base: './',
  plugins: [
    nodePolyfills({
      globals: {
        Buffer: true,
        global: true,
        process: true,
      },
      include: ['buffer', 'events', 'assert', 'stream', 'util', 'path', 'crypto'],
    }),
  ],
  build: {
    target: 'es2022',
    outDir: 'dist',
    sourcemap: false,
  },
});
