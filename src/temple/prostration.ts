import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { ritualHand } from './ritualHand';
import type { VisitorLook } from './visitor';

const ease = (t:number) => .5 - .5 * Math.cos(Math.PI * T.MathUtils.clamp(t,0,1));
const pulse = (t:number, a:number,b:number,c:number,d:number) => ease((t-a)/(b-a))-ease((t-c)/(d-c));

// An embroidered lotus on a woven kneeling cushion, drawn once at scene creation.
function brocade() {
  const tile = document.createElement('canvas');
  tile.width = tile.height = 1024;
  const g = tile.getContext('2d')!;
  const base = g.createRadialGradient(512,512,10,512,512,680);
  base.addColorStop(0,'#ac4730');
  base.addColorStop(.76,'#862719');
  base.addColorStop(1,'#4d1513');
  g.fillStyle = base;
  g.fillRect(0,0,1024,1024);
  g.translate(512,512);
  for (let r=0;r<3;r++) {
    const n = [24,16,12][r];
    const size = [363,250,155][r];
    g.save();
    g.rotate(r*.23);
    g.scale(size,size);
    for(let i=0;i<n;i++) {
      g.rotate(2*Math.PI/n);
      g.beginPath();
      g.moveTo(0,-1);
      g.bezierCurveTo(.24,-.72,.16,-.53,0,-.36);
      g.bezierCurveTo(-.16,-.53,-.24,-.72,0,-1);
      g.fillStyle=['#8b281e','#a13a22','#b74724'][r];
      g.fill();
      g.strokeStyle='#de9450';
      g.lineWidth=3/size;
      g.stroke();
      g.beginPath();
      g.moveTo(0,-.94);
      g.quadraticCurveTo(.09,-.76,0,-.57);
      g.stroke();
    }
    g.restore();
  }
  g.strokeStyle='#e0a258';
  for(const r of [45,51,375,384,411]) {
    g.beginPath();
    g.arc(0,0,r,0,Math.PI*2);
    g.lineWidth=r===411 ? 5 : 3;
    g.stroke();
  }
  g.setLineDash([3,7]);
  g.lineWidth=10;
  g.beginPath();
  g.arc(0,0,397,0,Math.PI*2);
  g.stroke();
  g.setLineDash([]);
  for(const d of [450,460,488]) g.strokeRect(-d,-d,d*2,d*2);
  g.lineWidth=1;
  for(let i=-512;i<512;i+=3) {
    g.fillStyle='#ffd69c19';
    g.fillRect(i,-512,1,1024);
    g.fillStyle='#26080029';
    g.fillRect(-512,i,1024,1);
  }
  const texture = new T.CanvasTexture(tile);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export async function createProstration(canvas:HTMLCanvasElement, photo:HTMLImageElement, visitor:VisitorLook|null, seat:'left'|'right', signal:AbortSignal) {
  const [model] = await Promise.all([new GLTFLoader().loadAsync('/temple/wash/hand.glb'), photo.decode()]);
  if (signal.aborted) return;

  const pixels = new Image();
  pixels.src = photo.currentSrc || photo.src;
  await pixels.decode();
  if(signal.aborted) return;
  const renderer = new T.WebGLRenderer({canvas, antialias:true});
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFShadowMap;
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(54,1,.015,8);
  const hands = [-1,1].map(side=>ritualHand(model.scene,side,visitor));
  const joined=new T.Group();
  joined.add(...hands.map(h=>h.root));
  // Keep the foreground within the near field even at the deepest bow.
  const foreground=new T.Group();
  foreground.scale.setScalar(.43);
  foreground.add(joined);
  camera.add(foreground);
  const sky = new T.HemisphereLight(0xffedda,0xbc8970,1.42);
  const sun = new T.DirectionalLight(0xffdfb6,2.1);
  sun.position.set(-.5,1.45,-.85);
  sun.target.position.set(0,0,-.45);
  sun.castShadow=true;
  Object.assign(sun.shadow.camera,{left:-.6,right:.6,top:.6,bottom:-.6,near:.1,far:2.4});
  sun.shadow.mapSize.set(512,512);
  sun.shadow.normalBias=.001;
  const fill=new T.DirectionalLight(0xffe7d6,1.2);
  fill.position.set(.6,.7,.8);
  scene.add(sky,sun,sun.target,camera,fill);
  // The HTML image has 16×9 layout attributes. Upload its actual decoded pixels.
  const hall = new T.Texture(pixels);
  hall.colorSpace=T.SRGBColorSpace;
  hall.needsUpdate=true;
  const altar = new T.Mesh(new T.PlaneGeometry(1,1), new T.MeshBasicMaterial({map:hall}));
  const mat = brocade();
  const cloth = new T.MeshStandardMaterial({map:mat,roughness:1});
  const cushion = new T.Mesh(new T.BoxGeometry(.86,.11,.86),cloth);
  cushion.position.set(0,.055,-.47);
  cushion.receiveShadow=true;
  scene.add(altar,cushion);
  for (let j=0;j<14;j++) {
    const plank = new T.Mesh(new T.BoxGeometry(6,.04,.177),new T.MeshStandardMaterial({color:j%2?0x60361f:0x54301e}));
    plank.position.set(0,-.021,-.18*j);
    plank.receiveShadow=true;
    scene.add(plank);
  }
  let aspect=1;
  function resize() {
    const w=Math.max(1,canvas.clientWidth), h=Math.max(1,canvas.clientHeight);
    aspect=w/h;
    renderer.setPixelRatio(Math.min(devicePixelRatio,1350/Math.max(w,h)));
    renderer.setSize(w,h,false);
    camera.aspect=aspect;
    const height=2.08*Math.max(1,aspect*9/16);
    altar.scale.set(height*16/9,height,1);
    altar.position.set(seat==='left'?.05:-.05,.99,-1.92);
  }
  function render(t:number,night:boolean,reduced=false) {
    const nod=pulse(t,.07,.48,.61,.98);
    const bow=reduced?nod*.13:nod;
    const lower=reduced?0:pulse(t,.12,.5,.60,.94);
    camera.position.set(0,.97-.47*lower,-.246*bow);
    camera.rotation.x=-.87*bow;
    camera.fov=T.MathUtils.radToDeg(2*Math.atan(.51+.065*bow));
    camera.updateProjectionMatrix();
    fill.intensity=night?.55:1.2;
    sky.intensity=night?.87:1.46;
    sun.color.set(night?0xffae68:0xffe1be);
    altar.material.color.set(night?0xffdfbc:0xffffff);
    // Bow with the palms together. The wrists follow the chest, lagging
    // slightly behind the eyes at the start and end of the bow.
    const salute=pulse(t,0,.10,.14,.32);
    const dip=pulse(t,.16,.52,.61,.97);
    joined.position.set(0,-.164+.027*salute-.018*dip,-.50+.035*bow);
    joined.rotation.set(-.23-.24*bow,.26-.15*bow,.015*salute,'XYZ');
    for (const hand of hands) hand.arm.rotation.set(-.48+.18*bow,0,.49+.09*salute,'ZXY');
    renderer.render(scene,camera);
  }
  resize();
  signal.addEventListener('abort',()=>{
    scene.traverse(obj=>{
      if (obj instanceof T.Mesh) {
        obj.geometry.dispose();
        for(const material of [obj.material].flat()) material.dispose();
        if(obj instanceof T.SkinnedMesh) obj.skeleton.dispose();
      }
    });
    hall.dispose();
    mat.dispose();
    sun.shadow.dispose();
    renderer.dispose();
  },{once:true});
  return {render,resize};
}
