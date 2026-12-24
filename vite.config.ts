import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { prepareImages } from './scripts/images.mjs';

export default defineConfig(async () => {
  await prepareImages();
  return {
    plugins: [react()],
    server: {
      port: 5173,
      host: '127.0.0.1',
      proxy: { '/api': 'http://127.0.0.1:8787' },
    },
  };
});
