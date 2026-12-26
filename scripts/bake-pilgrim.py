"""Run python scripts/bake-pilgrim.py from the repo root with Playwright Chromium installed.
Pass preview for three sample poses per movement. Production uses the baked WebP files only.
"""
from playwright.sync_api import sync_playwright
from pathlib import Path
import base64,sys
with sync_playwright() as w:
 b=w.chromium.launch(args=['--enable-unsafe-swiftshader'])
 p=b.new_page()
 p.on('pageerror',lambda e: print(e))
 def module(r):
  name=r.request.url.split('/')[-1]
  if name=='index.html':r.fulfill(content_type='text/html',body='<script type=module>import {bake} from "./render-pilgrim.mjs";window.bake=bake</script>')
  else:
   f=Path('scripts/render-pilgrim.mjs') if name=='render-pilgrim.mjs' else Path('node_modules/three/build')/name
   r.fulfill(content_type='application/javascript',body=f.read_text(encoding='utf8').replace("from 'three';","from './three.module.js';"))
 p.route('**/*',module)
 p.goto('http://localhost/index.html')
 p.wait_for_function("!!window.bake",timeout=5000)
 for g,pose in [('woman','kneel'),('man','stand'),('man','kneel'),('woman','stand'),('woman','settle'),('man','settle')]:
  if 'settle' in sys.argv and pose!='settle':continue
  if 'stand' in sys.argv and pose!='stand':continue
  preview='preview' in sys.argv
  if preview and (g,pose) in [('man','kneel'),('woman','stand')]:continue
  img=p.evaluate('a=>bake(...a)',[g,pose,preview])
  out=Path('tmp-'+pose+'.webp' if preview else 'public/temple/poses/'+g+'-'+pose+'.webp')
  out.write_bytes(base64.b64decode(img.split(',')[1]))
  print(out,out.stat().st_size)
