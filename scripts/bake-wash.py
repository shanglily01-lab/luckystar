"""Start Vite on 127.0.0.1:5174, then run with no argument to preview or 'bake' to regenerate the wash video.
Requires Playwright Chromium and FFmpeg with libx264.
"""
from pathlib import Path
from playwright.sync_api import sync_playwright
import base64,sys,subprocess
with sync_playwright() as w:
 b=w.chromium.launch(args=['--enable-unsafe-swiftshader'])
 p=b.new_page()
 p.on('pageerror',lambda e:print(e))
 p.on('console',lambda e:print(e.text[:500]) if e.type=='error' else None)
 p.route('**/__wash',lambda r:r.fulfill(content_type='text/html',body='<style>body{margin:0}</style><canvas style="width:480px;height:320px"></canvas>'))
 p.goto('http://127.0.0.1:5174/__wash')
 duration=p.evaluate("""async()=>{const w=await import('/src/temple/washScene.ts');window.c=document.querySelector('canvas');window.draw=await w.createWash(c,{},new AbortController().signal);return w.duration}""")
 if sys.argv[1:]==['bake']:
  out=subprocess.Popen('ffmpeg -loglevel error -y -f image2pipe -framerate 24 -vcodec mjpeg -i - -an -c:v libx264 -vf scale=360:240 -crf 25 -pix_fmt yuv420p -movflags +faststart -preset medium tmp-rinse.mp4'.split(),stdin=subprocess.PIPE)
  for i in range(round(duration*24)):
   out.stdin.write(base64.b64decode(p.evaluate('t=>{draw(t);return c.toDataURL("image/jpeg",.97)}',i/24).split(',')[1]))
  out.stdin.close()
  if out.wait()!=0: raise RuntimeError('FFmpeg failed')
  subprocess.run('ffmpeg -loglevel error -y -i tmp-rinse.mp4 -frames:v 1 -quality 65 public/temple/wash/rinse.webp'.split(),check=True)
  Path('tmp-rinse.mp4').replace('public/temple/wash/rinse.mp4')
 else:
  p.evaluate("""()=>{let o=document.createElement('canvas');o.width=1080;o.height=720;let ctx=o.getContext('2d');[0,.12,.24,.36,.48,.6,.72,.84,.96].forEach((t,i)=>{draw(t);ctx.drawImage(c,i%3*360,Math.floor(i/3)*240,360,240)});window.o=o}""")
  open('tmp-wash.jpg','wb').write(base64.b64decode(p.evaluate("o.toDataURL('image/jpeg',.94)").split(',')[1]))
 b.close()
