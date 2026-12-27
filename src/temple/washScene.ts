import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { makeHand, type Pose } from './handRig';
import type { VisitorLook } from './visitor';
import { createBasin } from './washBasin';


export const duration = 1;
// Start with the water running and the hands already wet.
const clipStart = 2;

// All poses use world space until the final mirror conversion. Both hands
// follow a single contact plane so their palm normals stay opposed.
function choreography(side:number) {
  const right=side>0;
  const keys:[number,Pose][]=[];
  function key(at:number,x:number,y:number,z:number,yaw:number,pitch:number,roll:number,curl:number){
    keys.push([at,[side*x,y,z,yaw*side,pitch,roll*side,curl]]);
  }
  // A single pass over the back of the left hand, followed by a rinse.
  const frames = [
    [0,.032,.068,-.034,18,10,-14,7],
    [.32,.022,.062,-.049,16,9,-9,5],
    [.64,.016,.065,-.043,18,11,-8,6],
    [.83,.035,.066,-.034,15,11,-17,7],
    [1,.06,.068,.012,14,14,-28,9]
  ]
  const upper = [
    [0,.022,.106,.008,39,12,3,10],
    [.32,-.023,.095,-.074,31,9,6,8],
    [.64,.015,.103,.008,40,12,6,10],
    [.83,.044,.084,-.019,21,14,-13,9],
    [1,.063,.073,.019,17,16,-24,10]
  ]
  for(const [at,x,y,z,yaw,pitch,roll,curl] of (right?upper:frames))
    key(at+clipStart,side*x,y,z,side*yaw,pitch,side*roll,curl)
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
  renderer.shadowMap.enabled = true;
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
  const rim = new T.DirectionalLight(0xffdb9e,1.4);
  rim.position.set(.1,.08,-.45);
  scene.add(rim);
  const sky = new T.HemisphereLight(0xfff5e7, 0xa1c1c4, 1.55);
  const sun = new T.DirectionalLight(0xffebd6, 1.68);
  sun.position.set(-.56, .49, -.31);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -.43, right: .43, top: .43, bottom: -.43, near: .1, far: 2 });
  sun.shadow.mapSize.set(512,512);
  sun.shadow.normalBias = .0012;
  scene.add(sky, sun);
  const resize = () => {
    const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 480 / Math.max(w,h)));
    renderer.setSize(w,h,false);
    camera.aspect = w / h;
    const distance = Math.max(.505, .415 / camera.aspect);
    camera.position.set(.16*distance,.74 * distance + .102,.76 * distance);
    camera.lookAt(0,.087,-.032);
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
