import { defineConfig } from 'vite';
import { crx } from '@crxjs/vite-plugin';
import manifest from './src/manifest.json';
import { resolve } from 'path';

export default defineConfig({
  plugins: [crx({ manifest })],
  resolve: {
    alias: {
      '@': resolve(__dirname, 'src'),
      '@/shared': resolve(__dirname, 'src/shared'),
      '@/content': resolve(__dirname, 'src/content'), 
      '@/background': resolve(__dirname, 'src/background'),
    },
  },
  define: {
    'process.env.NODE_ENV': JSON.stringify('production'),
  },
  build: {
    minify: false, // Keep readable for debugging
    sourcemap: false,
  },
  server: {
    hmr: false, // Disable HMR to prevent WebSocket connections
  }
});
