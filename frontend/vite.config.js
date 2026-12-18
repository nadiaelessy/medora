import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Dev: `npm run dev` serves the React app on :5173 and forwards /api to Laravel (php artisan serve on :8000),
// so the session cookie and CSRF token keep working because the browser only talks to one origin.
export default defineConfig({
  plugins: [react()],
  base: './',
  server: { port: 5173, proxy: { '/api': { target: 'http://127.0.0.1:8000', changeOrigin: false } } },
  build: { outDir: 'dist', sourcemap: false },
});
