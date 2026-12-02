import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // Relative Pfade, damit die App auch unter https://<user>.github.io/<repo>/ läuft
  base: './',
  server: { host: true },
});
