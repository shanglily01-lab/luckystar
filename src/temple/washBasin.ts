import { createStream } from './washStream';
import * as T from 'three';

export function createBasin(scene: T.Scene, reflection:T.Texture) {
  const stream=createStream(scene);
  const stone = new T.MeshStandardMaterial({color: 0x626463, roughness: .92, side: T.DoubleSide});
  stone.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      vec3 p = floor(vViewPosition * 850.);
      float grain = fract(sin(dot(p, vec3(27.71,43.1,9.3))) * 4375.7);
      diffuseColor.rgb *= .56 + .81*grain + .08*sin(p.x*.13 + p.y*.27 + sin(p.z*.18));
    `);
  };
  const profile = [[0,-.11],[.205,-.11],[.254,-.087],[.289,-.04],[.308,.036],[.311,.04],
    [.316,.042],[.321,.042],[.324,.039],[.328,.039],[.331,.042],[.347,.042],[.355,.035],[.355,.024],[.35,.021],[.347,-.12]];
  const bowl = new T.Mesh(new T.LatheGeometry(profile.map(([x,y]) => new T.Vector2(x,y)),128),stone);
  bowl.receiveShadow = true;
  scene.add(bowl);
  const ground = new T.Mesh(new T.PlaneGeometry(4,4), new T.MeshStandardMaterial({color:0x242b20}));
  ground.rotation.x = -Math.PI/2;
  ground.position.y = -.125;
  ground.receiveShadow = true;
  scene.add(ground);
  const rock = new T.IcosahedronGeometry(1,1);
  const stones = [0x34382e,0x36382d,0x515444,0x282f28,0x414830].map(color=>new T.Color(color));
  const rocks=new T.InstancedMesh(rock,new T.MeshStandardMaterial({flatShading:true}),110);
  const pebble=new T.Object3D();
  for(let i=0;i<rocks.count;i++){
    const angle=i*2.4, radius=.391+.052*(i%4);
    pebble.position.set(radius*Math.cos(angle),-.093,radius*Math.sin(angle));
    pebble.scale.set(.041,.035+.024*Math.sin(i),.06);
    pebble.rotation.y=angle;
    pebble.updateMatrix();
    rocks.setMatrixAt(i,pebble.matrix);
    rocks.setColorAt(i,stones[i%stones.length]);
  }
  rocks.castShadow=rocks.receiveShadow=true;
  scene.add(rocks);
  scene.background = new T.Color(0x191713);

  // The surface is depth tested, so only submerged parts of the fingers are tinted.
  const waves = Array.from({length: 8}, () => new T.Vector3(0,0,-10));
  const surface = new T.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { reflection:{value:reflection},left:{value:new T.Vector2()}, right:{value:new T.Vector2()}, time: { value: 0 }, waves: { value: waves }, light: { value: 1 } },
    vertexShader: `
      varying vec2 point;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.);
        point = world.xz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `
      uniform sampler2D reflection;
      uniform vec2 left,right;
      uniform float time, light;
      uniform vec3 waves[8];
      varying vec2 point;
      void main() {
        float r = length(point);
        vec2 p = point * 46.;
        for(int j=1;j<=3;j++) {
          p += .62*cos(p.yx*float(j) + time*.63 + vec2(.9,1.8));
        }
        float caustic = pow(max(0.,1.-abs(sin(p.x)+cos(p.y))), 6.);
        float shade = .013*sin(p.x+p.y) + .065*caustic;
        float d = length(point-vec2(0.,.014));
        float rings = sin(d*218.-time*18.+sin(p.x+p.y)*.42);
        shade += (.027*rings + .14*pow(max(0.,rings),12.))*exp(-d*11.);
        float glint = 0.;
        for(int i=0; i<8; i++){
          float t = time - waves[i].z;
          if(t<0. || t>.88) continue;
          float d = distance(point, waves[i].xy) - t*.245;
          float ring = exp(-abs(d)*64.) * (1. - t/.88);
          glint += ring * sin(d*305.);
        }
        vec2 uv=vec2(.51,.35)-point*1.56;
        vec2 bend=vec2(sin(p.x+p.y),cos(p.y*.74+p.x*.43))*.008;
        bend+=normalize(point-vec2(0.,.014)+.00001)*(.024*rings*exp(-d*10.)+.015*glint);
        vec3 sky=texture2D(reflection,uv+bend,1.3).rgb;
        float visibility=1.-smoothstep(.03,.32,r);
        vec3 color=mix(vec3(.009,.026,.023),vec3(.026,.102,.091),visibility);
        color+=sky*vec3(.32,.40,.37)+shade*.34+glint*.039;
        color*=1.-.60*exp(-pow(min(distance(point,left),distance(point,right))*11.,2.));
        color+=vec3(1.,.94,.76)*pow(max(0.,rings+glint*.2),15.)*.23*exp(-d*8.);
        gl_FragColor=vec4(color*light,.87);
        #include <colorspace_fragment>
      }`,
  });
  const water = new T.Mesh(new T.CircleGeometry(.3,128),surface);
  water.rotation.x = -Math.PI/2;
  scene.add(water);
  const dropGeo = new T.SphereGeometry(.0022, 10, 8);
  const dropMat = new T.MeshPhongMaterial({color:0xbedfe5, specular:0xffffff, shininess:55, transparent:true, opacity:.8});
  const drops = Array.from({length:24}, () => {
    const mesh = new T.Mesh(dropGeo, dropMat);
    mesh.visible = false;
    scene.add(mesh);
    return {mesh, start: -10, origin: new T.Vector3(), speed: new T.Vector3()};
  });
  let waveIndex = 0, dropIndex = 0;
  const impact = (pos: T.Vector3, t: number) => waves[waveIndex++ % waves.length].set(pos.x,pos.z,t);
  const previous = [1,1];
  const point = new T.Vector3();
  const release = (t: number, splash: boolean) => {
    const d = drops[dropIndex++ % drops.length];
    d.start = t;
    d.origin.copy(point);
    if (splash) d.origin.y = .001;
    d.speed.set(Math.sin(dropIndex*4)*.21, splash ? .36 + .085*(dropIndex%5) : 0, Math.cos(dropIndex*4)*.16);
  };
  const lastDrop = [0,0];
  let lastSplash=-1;
  return {
    update(t: number, hands: T.Bone[][], night: boolean, palms:T.Group[]) {
      surface.uniforms.time.value = t;
      surface.uniforms.light.value = night ? .36 : 1;
      for(const [i,key] of ['left','right'].entries()){
        palms[i].getWorldPosition(point);
        surface.uniforms[key].value.set(point.x+.034,point.z+.038);
      }
      const center=stream(t,palms,night?.65:1);
      if(t-lastSplash>.24 && center.y<.018){
        impact(center,t);
        lastSplash=t;
      }
      hands.forEach((tips, i) => {
        tips[1].getWorldPosition(point);
        if ((point.y < 0) !== (previous[i] < 0)) {
          impact(point,t);
          for (let j=0;j<6;j++) release(t,true);
        }
        previous[i] = point.y;
        const dripping = (t>1.1 && t<2.24) || (t>8.21 && t<10.3);
        const rubbing = t>2.24 && t<8.21;
        if (point.y > .006 && (dripping || rubbing) && t-lastDrop[i] > (dripping ? .088 + i*.016 : .64 + i*.18)) {
          tips[dropIndex%3].getWorldPosition(point);
          release(t,false);
          lastDrop[i] = t;
        }
      });
      for (const d of drops) {
        const dt = t - d.start;
        if (dt > .4) { d.mesh.visible = false; continue; }
        d.mesh.position.copy(d.origin).addScaledVector(d.speed,dt);
        d.mesh.position.y -= 4.905*dt*dt;
        d.mesh.scale.y = 1 + Math.abs(d.speed.y - 9.81*dt);
        d.mesh.visible = d.mesh.position.y > 0;
        if (!d.mesh.visible && dt > 0) {
          if (d.speed.y === 0) impact(d.mesh.position,t);
          d.start = -10;
        }
      }
    },
  };
}
