import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    port: 5173,
    allowedHosts: [
      'dispersal-denture-quill.ngrok-free.dev',
      '.ngrok-free.dev',
      '.ngrok-free.app'
    ],
    proxy: {
      '/api': {
        target: 'http://localhost:5000',
        xfwd: true
      },
      '/uploads': {
        target: 'http://localhost:5000',
        xfwd: true
      }
    }
  }
});
