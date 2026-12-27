import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { makeHand, type Pose } from './handRig';
import type { VisitorLook } from './visitor';
import { createBasin } from './washBasin';


const ease = (n: number) => .5 - .5 * Math.cos(Math.PI * T.MathUtils.clamp(n, 0, 1));
export const duration = 2;
// Keep the palm-rubbing section of the original choreography at normal speed.
const clipStart = 2;

// All poses use world space until the final mirror conversion. Both hands
// follow a single contact plane so their palm normals stay opposed.
function choreography(side:number) {
  const right=side>0;
  const keys:[number,Pose][]=[];
  function key(at:number,x:number,y:number,z:number,yaw:number,pitch:number,roll:number,curl:number){
    keys.push([at,[side*x,y,z,yaw*side,pitch,roll*side,curl]]);
  }
  const lag=right?.14:0;
  key(0,.15*side,.075,.32,side*23,19,-side*46,18);
  key(.55+lag,.091*side,.076,.046,side*28,12,-side*84,14);
  key(1.05+lag,.041*side-.016,.058,-.036,side*4,6,-side*152,10);
  key(1.56,.041*side+.016,.073,-.041,side*6,0,-side*156,11);
  key(1.98,.041*side,.079,-.014,side*7,8,-side*122,7);

  // Tangential strokes with a rolling wrist. Keep the near hand below the
  // far hand as the palms come together, then roll across the water.
  for(const [at,slide,tilt,yaw] of [
    [2.34,-.017,21,14],[2.69,.024,36,18],[3.04,-.026,40,13],
    [3.34,.023,31,5],[3.72,-.024,20,-5],[4.04,.016,12,-8],
  ]){
    const a=T.MathUtils.degToRad(tilt),b=T.MathUtils.degToRad(yaw);
    const offset=.015*side;
    key(at,Math.cos(a)*offset+side*slide*Math.sin(b),.086-Math.sin(a)*offset+slide*side*.14,
      -.01+side*slide*Math.cos(b),yaw,8,-90*side-tilt,2);
  }
  key(4.33,.054*side,.088-side*.016,.001,side*21,11,right?-54:78,9);

  // Clean the knuckles, then sweep toward the wrist. The supporting hand
  // stays under the jet during each change of grip.
  for(const [start,upper] of [[4.65,-1],[6.61,1]]){
    const top=side===upper;
    for(const [dt,travel,arc] of [[0,-1,0],[.39,1,1],[.76,-.7,-1],[1.14,.92,.55],[1.48,-.42,0]]){
      if(top) key(start+dt,side*(.011-travel*.025),.088-.006*travel,
        -.011-travel*.033+arc*.004,side*(39+arc*6),9+travel*5,-side*(7+arc*6),7+travel*4);
      else key(start+dt,side*(.019+travel*.004),.054-.002*travel,
        -.022+travel*.006,side*(18+arc*3),8,-side*5,6+travel*2);
    }
    key(start+1.72,side*.063,.079+(top?.018:-.012),.001,side*19,12,-side*32,10);
  }
  key(8.66,side*.047-.02,.07,-.033,side*9,17,-side*19,7);
  key(9.06,side*.048+.022,.066,-.061,side*10,13,-side*32,9);
  key(9.53,side*.041+.011,.058,-.036,side*6,2,-side*148,13);
  key(9.9+lag*.5,side*.05,.081,-.011,side*7,12,-side*125,8);
  key(10.26+lag,side*.081,.088,.041,side*19,34,-side*66,8);
  key(10.63+lag,side*.15,.088,.32,side*25,12,-side*37,15);
  return (t:number):Pose=>{
    const n=keys.findIndex(([at])=>at>t);
    if(n<1)return keys[n===0?0:keys.length-1][1];
    const [start,a]=keys[n-1],[end,b]=keys[n];
    const u=(t-start)/(end-start);
    return a.map((v,i)=>{
      const d=b[i]-v;
      const tangent=(x:number)=>x*d>0?2*x*d/(x+d):0;
      const m=tangent(v-(keys[n-2]?.[1][i]??v));
      const k=tangent((keys[n+1]?.[1][i]??b[i])-b[i]);
      return v+u*(m+u*(3*d-2*m-k+u*(m+k-2*d)));
    }) as Pose;
  };
}
export async function createWash(canvas: HTMLCanvasElement, visitor: VisitorLook, signal: AbortSignal) {
  // Generic right hand from @webxr-input-profiles/assets 1.0.20 (MIT, see public/temple/wash/LICENSE.txt).
  const { scene: model } = await new GLTFLoader().loadAsync('/temple/wash/hand.glb');
  if (signal.aborted) return;
  const renderer = new T.WebGLRenderer({ canvas, antialias: true });
  const economy=navigator.hardwareConcurrency<=6;
  renderer.shadowMap.enabled = !economy;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(38, 1, .02, 3);
  const hands = [makeHand(model, -1, visitor), makeHand(model, 1, visitor)];
  scene.add(...hands.map(h => h.root));
  const reflection=await new T.TextureLoader().loadAsync('/temple/road-gate-office.jpg');
  reflection.colorSpace=T.SRGBColorSpace;
  reflection.wrapS=reflection.wrapT=T.MirroredRepeatWrapping;
  if(signal.aborted){reflection.dispose();renderer.dispose();return}
  const basin=createBasin(scene,reflection);
  const rim = new T.DirectionalLight(0xffdb9e,2.2);
  rim.position.set(.1,.08,-.45);
  scene.add(rim);
  const sky = new T.HemisphereLight(0xfff5e7, 0xa1c1c4, 1.55);
  const sun = new T.DirectionalLight(0xffebd6, 2.02);
  sun.position.set(-.56, .49, -.31);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -.43, right: .43, top: .43, bottom: -.43, near: .1, far: 2 });
  sun.shadow.mapSize.set(512,512);
  sun.shadow.normalBias = .0012;
  scene.add(sky, sun);
  const resize = () => {
    const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1;
    renderer.setPixelRatio(Math.min(devicePixelRatio, (economy?400:480) / Math.max(w,h)));
    renderer.setSize(w,h,false);
    camera.aspect = w / h;
    const distance = Math.max(.465, .415 / camera.aspect);
    camera.position.set(.21*distance,.76 * distance + .075,.61 * distance);
    camera.lookAt(0,.075,-.008);
    camera.updateProjectionMatrix();
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  signal.addEventListener('abort', () => {
    observer.disconnect();
    reflection.dispose();
    scene.traverse(obj => {
      if (obj instanceof T.InstancedMesh) obj.dispose();
      if (obj instanceof T.Mesh) {
        obj.geometry.dispose();
        obj.material.dispose();
        if (obj instanceof T.SkinnedMesh) obj.skeleton.dispose();
      }
    });
    sun.shadow.dispose();
    renderer.dispose();
  }, {once:true});
  const poses = [choreography(-1), choreography(1)];
  const draw = (elapsed: number) => {
    const t = clipStart + elapsed;
    const night = !!canvas.closest('[data-night=true]');
    sky.intensity = night ? .7 : 1.13;
    sky.color.set(night ? 0x99baff : 0xfff5e7);
    sun.color.set(night ? 0xffb272 : 0xffe7cc);
    hands.forEach((h,i)=>{
      const pose=poses[i](t);
      h.pose(pose,t,pose[6]*1.22+1.5);
    });
    basin.update(t, hands.map(h => h.tips), night, hands.map(h=>h.palm));
    renderer.render(scene, camera);
  };
  return draw;
}

export async function startWash(canvas: HTMLCanvasElement, visitor: VisitorLook, signal: AbortSignal, done: () => void, progress: (time:number) => void) {
  const draw = await createWash(canvas, visitor, signal);
  if (!draw || signal.aborted) return;
  let frame = 0;
  signal.addEventListener('abort',()=>cancelAnimationFrame(frame),{once:true});
  let start = performance.now();
  let paused=0;
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)paused=performance.now();
    else if(paused){start+=performance.now()-paused;paused=0}
  },{signal});
  const tick = (now: number) => {
    const t = Math.max(0, (now - start) / 1000);
    draw(t);
    progress(t);
    canvas.style.opacity = String(Math.min(ease(t / .12), ease((duration - t) / .12)));
    if (t < duration) frame = requestAnimationFrame(tick);
    else done();
  };
  frame = requestAnimationFrame(tick);
}
