import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/src/generated/atlas-i18n-en')) {
            return 'atlas-i18n-en';
          }
          if (id.includes('/src/generated/')) {
            return 'atlas-data';
          }
          if (id.includes('node_modules')) {
            if (
              id.includes('/three/') ||
              id.includes('/globe.gl/') ||
              id.includes('/three-globe/')
            ) {
              return 'vendor-three';
            }
            if (
              id.includes('/topojson-client/') ||
              id.includes('/world-atlas/') ||
              id.includes('/us-atlas/')
            ) {
              return 'vendor-geo';
            }
            if (
              id.includes('/react/') ||
              id.includes('/react-dom/') ||
              id.includes('/lucide-react/')
            ) {
              return 'vendor-react';
            }
          }
        },
      },
    },
  },
});
