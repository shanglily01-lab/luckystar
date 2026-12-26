import * as T from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { VisitorLook } from './visitor';

const V = T.Vector3;
const rad = T.MathUtils.degToRad;
// Palm centre in metres, inward yaw, downward pitch, wrist roll and finger curl.
export type Pose = [number, number, number, number, number, number, number];

export function makeHand(model: T.Group, side: number, visitor: VisitorLook | null) {
  const root = new T.Group();

  const palm = new T.Group();
  root.add(palm);
  // Convert the WebXR bind pose (+X dorsal, -Y fingers) to Y up, -Z forward.
  const rig = clone(model);
  rig.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(new V(0,1,0), new V(0,0,1), new V(1,0,0)));
  rig.position.set(-.009, -.032, .023);
  palm.add(rig);
  const mesh = rig.getObjectByName('r_handMeshNode') as T.SkinnedMesh;
  const skin = new T.MeshStandardMaterial({ color: visitor?.band === 'elder' ? 0xb67754 : 0xcb9179, roughness: .56 });
  // Subtle tint across fingertip pads, joint folds and the thinner palm skin.
  const points=mesh.geometry.attributes.position;
  const tones=new T.Float32BufferAttribute(new Float32Array(points.count*3),3);
  for(let i=0;i<points.count;i++){
    const y=points.getY(i),x=points.getX(i);
    const tip=T.MathUtils.smoothstep(-y,.062,.114);
    const palm=1-T.MathUtils.smoothstep(x,.017,.035);
    const joint=Math.exp(-(((y+.035)/.009)**2));
    tones.setXYZ(i,1+.16*palm,.96+.075*palm-.13*tip-.12*joint,.97-.12*tip-.10*joint);
  }
  mesh.geometry.setAttribute('color',tones);
  skin.vertexColors=true;
  mesh.material = skin;
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  const joints = mesh.skeleton.bones;
  // WebXR gives absolute joint frames. Parent each phalanx so a bend carries its children.
  const bends: { bone: T.Bone; rest: T.Quaternion; axis: T.Vector3; weight: number; outer: boolean }[] = [];
  for (const base of [1,5,10,15,20]) {
    const count = base === 1 ? 4 : 5;
    for (let i = 1; i < count; i++) {
      const bone = joints[base + i];
      joints[base + i - 1].attach(bone);
      if (i === count - 1) continue;
      const axis = new V(0,0,-1).applyQuaternion(rig.quaternion)
        .applyQuaternion(bone.getWorldQuaternion(new T.Quaternion()).invert());
      bends.push({ bone, rest: bone.quaternion.clone(), axis, outer: base >= 10, weight: base === 1 ? .32 : [0,.55,1,.5][i] });
    }
  }

  // Seat the nails on the distal phalanges in the model's bind space.
  const nailMaterial = new T.MeshStandardMaterial({ color: 0xdfa48a, roughness: .38 });
  const beadGeometry = new T.SphereGeometry(1, 12, 8);
  for (const [tip, x,y,z,tilt] of [
    [9,32.7,-114,-10,3], [14,36,-123,17,4], [19,30,-109,45,-4], [24,23,-83,61,-5],
  ]) {
    const nail = new T.Mesh(beadGeometry, nailMaterial);
    nail.position.set(x,y,z).multiplyScalar(.001);
    nail.rotation.z = rad(tilt);
    rig.add(nail);
    joints[tip].attach(nail);
    nail.scale.set(.0013,.006,tip === 24 ? .0037 : .0046);
  }
  // Anchor beads on dorsal skin vertices so they follow the same joint as the skin.
  const beads: T.Mesh[] = [];
  const wet = new T.MeshPhongMaterial({ color: 0xd9faff, transparent: true, opacity: .4, shininess: 85 });
  const attrs = mesh.geometry.attributes;
  const anchor = new V();
  const occupied: T.Vector3[] = [];
  for (let i = 0; i < attrs.position.count && occupied.length < 14; i += 3) {
    anchor.fromBufferAttribute(attrs.position, i);
    if (anchor.y > .038 || anchor.y < -.093 || attrs.normal.getX(i) < .8) continue;
    if (occupied.some(v => v.distanceTo(anchor) < .014)) continue;
    occupied.push(anchor.clone());
    const bead = new T.Mesh(beadGeometry, wet);
    bead.position.copy(anchor);
    rig.add(bead);
    joints[attrs.skinIndex.getX(i)].attach(bead);
    bead.scale.setScalar(.0007 + (i % 5) * .0002);
    beads.push(bead);
  }
  // Bring the four fingers together from the spread WebXR bind pose.
  const knuckles = [6,11,16,21].map((index,i)=>{
    const bone = joints[index];
    const axis = new V(0,1,0).applyQuaternion(bone.getWorldQuaternion(new T.Quaternion()).invert());
    return {bone,axis,angle:rad([2,6,12,14][i])};
  });
  const thumb = joints[1];
  const thumbRest = thumb.quaternion.clone();
  const thumbAxis = new V(-1,0,0).applyQuaternion(rig.quaternion)
    .applyQuaternion(thumb.getWorldQuaternion(new T.Quaternion()).invert());
  root.scale.x = side;
  const arm = new T.Group();
  root.add(arm);
  const cloth = new T.MeshStandardMaterial({
    color: visitor?.band === 'elder' ? 0x514139 : visitor?.gender === 'female' ? 0x654259 : 0x273848,
    roughness: .94,
  });
  function segment(start: number, length: number, a: number, b: number, material: T.Material) {
    const part = new T.Mesh(new T.CylinderGeometry(b, a, length, 40), material);
    part.rotation.x = Math.PI / 2;
    part.position.z = start + length / 2;
    part.scale.z = .78;
    part.castShadow = part.receiveShadow = true;
    arm.add(part);
  }
  const forearm=skin.clone();
  forearm.vertexColors=false;
  segment(-.016,.056,.029,.033,forearm);
  const sleeve=new T.CylinderGeometry(.092,.038,.51,64,32);
  const verts=sleeve.attributes.position;
  for(let i=0;i<verts.count;i++){
    const a=Math.atan2(verts.getZ(i),verts.getX(i)), y=verts.getY(i)+.255;
    const fold=1+.03*Math.cos(9*a+y*7)+.026*Math.sin(17*a-y*12)+.031*Math.sin(y*140+3*Math.cos(2*a));
    verts.setXYZ(i,verts.getX(i)*fold,verts.getY(i),verts.getZ(i)*fold*.8);
  }
  sleeve.computeVertexNormals();
  const robe=new T.Mesh(sleeve,cloth);
  robe.rotation.x=Math.PI/2;
  robe.position.z=.275;
  robe.castShadow=robe.receiveShadow=true;
  arm.add(robe);
  const trim = new T.MeshStandardMaterial({color:0xc59957, roughness:.48});
  segment(.01,.032,.039,.045,cloth);
  segment(.011,.0015,.039,.04,trim);
  segment(.017,.0007,.041,.041,trim);
  segment(.041,.003,.045,.046,cloth);
  const wrist = new V();
  const bend = new T.Quaternion();
  const tips = [9,14,19].map(i => joints[i]);
  return {
    root, tips, palm, arm,
    pose([x,y,z,yaw,pitch,roll,curl]: Pose, t = 0, outerCurl = curl) {
      palm.position.set(x,y,z);
      palm.rotation.set(-rad(pitch), rad(yaw), rad(roll), 'YXZ');
      for (const j of bends) {
        j.bone.quaternion.copy(j.rest).multiply(bend.setFromAxisAngle(j.axis, rad((j.outer ? outerCurl : curl) * j.weight)));
      }
      for (const k of knuckles) {
        k.bone.quaternion.multiply(bend.setFromAxisAngle(k.axis,k.angle*(1-curl*.012)));
      }
      thumb.quaternion.copy(thumbRest).multiply(bend.setFromAxisAngle(thumbAxis, rad(40 + curl * .46)));
      wrist.set(0,.007,.079).applyQuaternion(palm.quaternion).add(palm.position);
      arm.position.copy(wrist);
      arm.rotation.set(-.23, rad(17 + yaw * .46), rad(roll * .85), 'YXZ');
      skin.roughness = T.MathUtils.lerp(.68,.455,T.MathUtils.smoothstep(t,.8,1.4));
      for (const bead of beads) bead.visible = t > 1.16;
    },
  };
}
