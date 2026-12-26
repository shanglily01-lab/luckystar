import { readFile, writeFile, readdir, cp } from 'node:fs/promises';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { prepareImages } from './scripts/images.mjs';

export default defineConfig(async () => {
  await prepareImages();
  const previous=new Map<string,Buffer>();
  const buildId=Date.now().toString(36);
  return {
    define:{__BUILD__:JSON.stringify(buildId)},
    build:{copyPublicDir:false},
    plugins: [react(), {
      name: 'precompress-static',
      async buildStart(){
        const names:string[]=await readFile('dist/current.json','utf8').then(s=>JSON.parse(s).files).catch(()=>readdir('dist/assets').catch(()=>[]));
        for(const name of names.filter(n=>/^[\w.-]+\.(css|js)(\.gz)?$/.test(n))){
          const contents=await readFile(join('dist/assets',name)).catch(()=>null);
          if(contents)previous.set(name,contents);
        }
      },
      apply: 'build',
      async writeBundle({ dir }, bundle) {
        if (!dir) return;
        await cp('public',dir,{recursive:true,filter:path=>!/[\\/]pov-wash-[^/]+\.png$/.test(path)});
        // Compress the final files after Vite rewrites chunk and stylesheet references.
        await Promise.all(Object.keys(bundle).map(async name => {
          if (!/\.(js|css|html)$/.test(name)) return;
          const path = join(dir, name);
          const source = await readFile(path);
          if (source.length >= 1024) await writeFile(path + '.gz', gzipSync(source));
        }));
        const files=await readdir(join(dir,'assets'));
        await writeFile(join(dir,'current.json'),JSON.stringify({buildId,files:files.filter(n=>/\.(css|js)(\.gz)?$/.test(n))}));
        for(const [name,contents] of previous)if(!files.includes(name))await writeFile(join(dir,'assets',name),contents);
      },
    }],
    server: {
      port: 5173,
      host: '127.0.0.1',
      proxy: { '/api': 'http://127.0.0.1:8787' },
    },
  };
});
