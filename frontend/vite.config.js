import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  // Served from xampp/htdocs/impexcor/ so assets must resolve under /impexcor/.
  base: '/impexcor/',
  plugins: [react()],
  server: {
    port: 5173,
    host: true,
  },
});
