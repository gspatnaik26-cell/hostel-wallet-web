import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  // Relative base so GitHub Pages works under any repo name (https://<user>.github.io/<repo>/)
  base: './',
});
