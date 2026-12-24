import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { ritualHand } from './ritualHand';
import type { VisitorLook } from './visitor';

export type Grip = { x: number; y: number; angle: number; bow: number };

export async function incenseHands(canvas: HTMLCanvasElement, visitor: VisitorLook | null, signal: AbortSignal) {
  const model = await new GLTFLoader().loadAsync('/temple/wash/hand.glb');
  if (signal.aborted) return;
  const renderer = new T.WebGLRenderer({canvas, alpha: true, antialias: true});
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-8/9,8/9,.5,-.5,.01,3);
  camera.position.z = 1.2;
  const hands = [-1,1].map(side => ritualHand(model.scene,side,visitor,true));
  const sky = new T.HemisphereLight(0xffefd9,0x9f8678,1.5);
  const sunlight = new T.DirectionalLight(0xffe1b8,2.1);
  sunlight.position.set(-.3,.65,.4);
  const fire = new T.PointLight(0xff7824,.08,.75);
  fire.position.set(-.25,0,.2);
  scene.add(sky,sunlight,fire,...hands.map(h => h.root));
  const resize = () => {
    const size = Math.min(1100,Math.max(1,canvas.clientHeight * devicePixelRatio));
    renderer.setSize(Math.round(size*16/9),size,false);
    renderer.render(scene,camera);
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  signal.addEventListener('abort', () => {
    observer.disconnect();
    scene.traverse(obj => {
      if (obj instanceof T.Mesh) {
        obj.geometry.dispose();
        obj.material.dispose();
        if (obj instanceof T.SkinnedMesh) obj.skeleton.dispose();
      }
    });
    renderer.dispose();
  }, {once:true});

  return (grips: Grip[], night: boolean, lighting: boolean) => {
    sky.intensity = night ? .86 : 1.5;
    sunlight.color.set(night ? 0xffaf73 : 0xffe1b8);
    fire.intensity = lighting ? .15 : .012;
    hands.forEach((hand,i) => {
      const grip = grips[i];
      hand.root.position.set(grip.x-.5,.5-grip.y,0);
      hand.root.rotation.set(-.33-.46*grip.bow,0,-grip.angle,'ZXY');
      hand.root.scale.set((i?1:-1)*1.4,1.4,1.4);
      hand.arm.rotation.set(.16+.25*grip.bow,0,.59+(i?1:-1)*grip.angle*.65,'ZXY');
    });
    renderer.render(scene,camera);
  };
}
