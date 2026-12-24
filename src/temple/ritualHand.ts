import * as T from 'three';
import type { VisitorLook } from './visitor';

// Shape the WebXR hand in its bind space. The two sides share the contact plane
// x = 0, with fingers up and thumbs toward the viewer. Measurements are in mm.
export function ritualHand(model:T.Group, side:number, visitor:VisitorLook|null, holding=false) {
  const source=model.getObjectByName('r_handMeshNode') as T.SkinnedMesh;
  const geometry=source.geometry.clone();
  const points=geometry.attributes.position;
  const colors:number[]=[];
  const smooth=T.MathUtils.smoothstep;
  const root=new T.Group();
  root.scale.x=side;
  const base=new T.Color(visitor?.band==='elder'?0xbb8065:0xd79d80);
  const blush=new T.Color(0xbe6c56);
  const shade=new T.Color();
  for(let i=0;i<points.count;i++) {
    const u=points.getX(i)*1000, v=-points.getY(i)*1000, w=points.getZ(i)*1000;
    const finger=smooth(v,30,95);
    const thumb=smooth(-w,26,55);
    // Adduct the four fingers, tuck the thumb beside the index and cup the
    // heel of the palm. Compress only the soft surface where palms meet.
    let x=u-11-7*finger+Math.max(0,w-23)*.26*finger;
    let y=v;
    let z=9-w+(w+10)*.29*finger;
    x+=thumb*(32+(v-28)*.16);
    y+=thumb*(-w-26)*.58;
    z-=thumb*(-w-26)*.28;
    x+=smooth(-v,5,65)*15;
    if(holding) {
      y-=finger*(v-35)*.17;
      z-=finger*(v-35)*.26;
      x+=4*(1-finger);
    }
    x-=smooth(v,-38,30)*(4.4+finger*2.7);
    x=Math.max(0,x)*(1+.38*finger);
    // Fine folds on the thumb joint and knuckles.
    const fold=thumb*Math.exp(-(((y-42)/3)**2));
    z-=fold*.65;
    points.setXYZ(i,x*.001,y*.001,z*.001);
    const digit=(w+10)*.71;
    const edge=Math.cos(digit*Math.PI/10);
    const knuckle=Math.exp(-(((y-78)/6)**2)) + Math.exp(-(((y-100)/4)**2));
    const warm=.26*finger+.28*thumb+.12*Math.cos(v*.16)+.18*knuckle;
    shade.copy(base).lerp(blush,warm).multiplyScalar(.46+.54*smooth(x,0,11)-fold*.15);
    shade.multiplyScalar(1-.18*finger*(1-edge)*.5);
    colors.push(shade.r,shade.g,shade.b);
  }
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  const hand=new T.Mesh(geometry,new T.MeshStandardMaterial({vertexColors:true,roughness:.62}));
  hand.castShadow=true;
  root.add(hand);

  // Curved thumbnail, seated along the distal joint.
  const nail=new T.Mesh(new T.SphereGeometry(1,24,16),
    new T.MeshStandardMaterial({color:0xdaa38d,roughness:.36}));
  nail.position.set(holding?.010:.006,.061,.069);
  nail.rotation.x=.40;
  nail.scale.set(.0054,.0075,.0015);
  root.add(nail);
  for(const [x,y,z] of [[11,114,19],[16,124,0],[15,109,-21],[11,82,-35]]) {
    const tip=nail.clone();
    const bend=holding?y-35:0;
    tip.position.set(x,y-.17*bend,z-.26*bend).multiplyScalar(.001);
    tip.scale.set(.0011,.006,.0042);
    tip.rotation.x=holding?-.29:0;
    root.add(tip);
  }
  const arm=new T.Group();
  arm.position.set(.033,-.056,.002);
  root.add(arm);
  const cloth=new T.MeshStandardMaterial({color:visitor?.gender==='female'?0x674451:0x303a4d,roughness:1});
  const trim=new T.MeshStandardMaterial({color:0xbb8954,roughness:.63});
  function sleeve(start:number,end:number,r1:number,r2:number,material:T.Material) {
    const part=new T.Mesh(new T.CylinderGeometry(r1,r2,end-start,40),material);
    part.position.y=-(start+end)/2;
    part.scale.z=1.13;
    part.castShadow=true;
    arm.add(part);
  }
  sleeve(0,.45,.033,.077,cloth);
  sleeve(-.006,.033,.033,.039,cloth);
  sleeve(.002,.004,.035,.035,trim);
  sleeve(.007,.008,.0355,.0355,trim);
  return {root,arm};
}
