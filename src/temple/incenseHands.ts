import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { makeHand } from './handRig';
import type { VisitorLook } from './visitor';

export type Grip = { x: number; y: number; angle: number };

export async function incenseHands(canvas: HTMLCanvasElement, visitor: VisitorLook | null, signal: AbortSignal) {
  const model = await new GLTFLoader().loadAsync('/temple/wash/hand.glb');
  if (signal.aborted) return;
  const renderer = new T.WebGLRenderer({canvas, alpha: true, antialias: true});
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-8/9,8/9,.5,-.5,.01,3);
  camera.position.z = 1.2;
  const hands = [-1,1].map(side => makeHand(model.scene,side,visitor));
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
  const contact = new T.Vector3();
  return (grips: Grip[], prayer: boolean, night: boolean, lighting: boolean) => {
    sky.intensity = night ? .86 : 1.5;
    sunlight.color.set(night ? 0xffaf73 : 0xffe1b8);
    fire.intensity = lighting ? .15 : .012;
    hands.forEach((hand,i) => {
      const grip = grips[i];
      const side = i ? 1 : -1;
      hand.root.position.set(0,0,0);
      hand.root.rotation.z = -grip.angle;
      hand.root.scale.set(side*1.65,1.65,1.65);
      if (prayer) {
        hand.pose([.018,0,0,0,-64,-90,3]);
        hand.root.position.y = .5 - grip.y;
      } else {
        hand.pose([0,0,0,55,-39,-49,57],0,79);
        // Keep the pinch point fixed to the moving shaft as the wrists rotate.
        hand.tips[0].getWorldPosition(contact);
        hand.root.position.set(grip.x-.5-contact.x,.5-grip.y-contact.y,0);
      }
      hand.arm.rotation.set(.78,prayer ? .48 : .71,-.6,'YXZ');
    });
    renderer.render(scene,camera);
  };
}
