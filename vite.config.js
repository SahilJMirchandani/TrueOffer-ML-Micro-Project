import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// In development the React app runs on :5173 and forwards /api to the Python server on :8000.
export default defineConfig({
  plugins: [react()],
  build: { outDir: 'dist' },
  server: {
    port: 5173,
    host: true,
    proxy: { '/api': 'http://127.0.0.1:8000' }
  }
});
