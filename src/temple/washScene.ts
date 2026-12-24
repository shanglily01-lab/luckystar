import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { makeHand, type Pose } from './handRig';
import type { VisitorLook } from './visitor';
import { createBasin } from './washBasin';


const ease = (n: number) => .5 - .5 * Math.cos(Math.PI * T.MathUtils.clamp(n, 0, 1));
export const duration = 7.8;


const reach: Pose = [.125, .135, .39, 14, 18, -25, 18];
const dip: Pose = [.079, .009, .008, 12, 21, -22, 10];
const lift: Pose = [.075, .085, .012, 14, 8, -56, 13];
const rinse: Pose = [.072, .005, -.01, 11, 18, -42, 17];
const withdraw: Pose = [.084, .108, .035, 14, 25, -22, 12];

function poseAt(t: number, side: number): Pose {
  // A small offset on entry and exit keeps the wrists from moving in lockstep.
  const lag = side < 0 ? .08 : 0;
  const poses: [number, Pose][] = [
    [0, reach], [.72 + lag, dip], [1.12 + lag, [.066, -.009, -.026, 10, 12, -46, 18]],
    [1.48, lift],
  ];
  // Roll both palms inward. Their fingers slide past one another along the forearms.
  for (let i = 0; i <= 4; i++) {
    const offset = (i % 2 ? 1 : -1) * side;
    poses.push([1.78 + i * .22, [.018, .078 + offset * .004, offset * .029, 1, -6, -90, 2]]);
  }
  poses.push([2.88, [.077, .082, .01, 14, 9, -41, 10]]);
  for (const [start, upper] of [[3.14, 1], [4.71, -1]]) {
    const top = side === upper;
    // Slide along the lower hand, then open the wrists before changing sides.
    for (let i = 0; i <= 4; i++) {
      const stroke = i % 2 ? 1 : -1;
      poses.push([start + i * .265, top
        ? [.024 - stroke * .013, .082, .004 - stroke * .024, 51, 8 + stroke * 3, -6, 8 + stroke * 3]
        : [.023 + stroke * .004, .049, .012 + stroke * .007, 26, 4, -5, 6]]);
    }
    poses.push([start + 1.32, [.081, .074, .01, 16, 12, -36, 12]]);
  }
  poses.push([6.36 + lag, rinse], [6.68 + lag, [.064, .002, -.038, 8, 6, -62, 16]],
    [7.13 + lag, withdraw], [7.35 + lag, [.09, .1, .054, 16, 32, -16, 8]], [duration, reach]);
  const next = poses.findIndex(([time]) => time > t);
  if (next < 1) return reach;
  const [time, a] = poses[next - 1];
  const [end, b] = poses[next];
  return a.map((n, i) => T.MathUtils.lerp(n, b[i], ease((t - time) / (end - time)))) as Pose;
}

export async function startWash(canvas: HTMLCanvasElement, visitor: VisitorLook, signal: AbortSignal, done: () => void) {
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
  const basin = createBasin(scene);
  const sky = new T.HemisphereLight(0xfff5e7, 0xa1c1c4, 1.55);
  const sun = new T.DirectionalLight(0xffe7cc, 2.25);
  sun.position.set(-.32, .72, -.31);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -.43, right: .43, top: .43, bottom: -.43, near: .1, far: 2 });
  sun.shadow.mapSize.set(1024,1024);
  sun.shadow.normalBias = .0012;
  scene.add(sky, sun);
  const resize = () => {
    const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1440 / Math.max(w,h)));
    renderer.setSize(w,h,false);
    camera.aspect = w / h;
    const distance = Math.max(.56, .59 / camera.aspect);
    camera.position.set(0,.82 * distance + .04,.57 * distance);
    camera.lookAt(0,.04,0);
    camera.updateProjectionMatrix();
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  let frame = 0;
  signal.addEventListener('abort', () => {
    cancelAnimationFrame(frame);
    observer.disconnect();
    scene.traverse(obj => {
      if (obj instanceof T.Mesh) {
        obj.geometry.dispose();
        obj.material.dispose();
        if (obj instanceof T.SkinnedMesh) obj.skeleton.dispose();
      }
    });
    sun.shadow.dispose();
    renderer.dispose();
  }, {once:true});
  const draw = (t: number) => {
    const night = !!canvas.closest('[data-night=true]');
    sky.intensity = night ? .77 : 1.5;
    sky.color.set(night ? 0x99baff : 0xfff5e7);
    sun.color.set(night ? 0xffb272 : 0xffe7cc);
    hands.forEach((h, i) => h.pose(poseAt(t, i ? 1 : -1), t));
    basin.update(t, hands.map(h => h.tips), night);
    renderer.render(scene, camera);
  };
  draw(0);
  if (signal.aborted) return;
  const start = performance.now();
  function tick(now: number) {
    const t = Math.max(0, (now - start) / 1000);
    draw(t);
    canvas.style.opacity = String(Math.min(ease(t / .28), ease((duration - t) / .28)));
    if (t < duration) frame = requestAnimationFrame(tick);
    else done();
  }
  frame = requestAnimationFrame(tick);
}
