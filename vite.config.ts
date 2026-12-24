import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { prepareImages } from './scripts/images.mjs';

export default defineConfig(async () => {
  await prepareImages();
  return {
    plugins: [react(), {
      name: 'precompress-static',
      apply: 'build',
      async writeBundle({ dir }, bundle) {
        if (!dir) return;
        // Compress the final files after Vite rewrites chunk and stylesheet references.
        await Promise.all(Object.keys(bundle).map(async name => {
          if (!/\.(js|css|html)$/.test(name)) return;
          const path = join(dir, name);
          const source = await readFile(path);
          if (source.length >= 1024) await writeFile(path + '.gz', gzipSync(source));
        }));
      },
    }],
    server: {
      port: 5173,
      host: '127.0.0.1',
      proxy: { '/api': 'http://127.0.0.1:8787' },
    },
  };
});
