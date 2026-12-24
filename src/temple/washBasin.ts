import * as T from 'three';

export function createBasin(scene: T.Scene) {
  const stone = new T.MeshStandardMaterial({color: 0x887e6e, roughness: .92, side: T.DoubleSide});
  stone.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      vec3 p = floor(vViewPosition * 850.);
      float grain = fract(sin(dot(p, vec3(27.71,43.1,9.3))) * 4375.7);
      diffuseColor.rgb *= .76 + .41*grain + .08*sin(p.x*.13 + p.y*.27 + sin(p.z*.18));
    `);
  };
  const profile = [[0,-.11],[.205,-.11],[.254,-.087],[.289,-.04],[.308,.036],[.311,.04],
    [.35,.04],[.355,.035],[.355,.024],[.35,.021],[.347,-.12]];
  const bowl = new T.Mesh(new T.LatheGeometry(profile.map(([x,y]) => new T.Vector2(x,y)),128),stone);
  bowl.receiveShadow = true;
  scene.add(bowl);
  const ground = new T.Mesh(new T.PlaneGeometry(4,4), new T.MeshStandardMaterial({color:0x38352d}));
  ground.rotation.x = -Math.PI/2;
  ground.position.y = -.125;
  ground.receiveShadow = true;
  scene.add(ground);
  scene.background = new T.Color(0x191713);

  // The surface is depth tested, so only submerged parts of the fingers are tinted.
  const waves = Array.from({length: 8}, () => new T.Vector3(0,0,-10));
  const surface = new T.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { time: { value: 0 }, waves: { value: waves }, light: { value: 1 } },
    vertexShader: `
      varying vec2 point;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.);
        point = world.xz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `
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
        float shade = .013*sin(p.x+p.y) + .056*caustic;
        float glint = 0.;
        for(int i=0; i<8; i++){
          float t = time - waves[i].z;
          if(t<0. || t>.88) continue;
          float d = distance(point, waves[i].xy) - t*.245;
          float ring = exp(-abs(d)*64.) * (1. - t/.88);
          glint += ring * sin(d*305.);
        }
        vec3 color = mix(vec3(.068,.24,.24), vec3(.025,.105,.126),smoothstep(.175,.307,r));
        color += shade + glint*.28 + .12 * smoothstep(.06,.25,-point.y);
        gl_FragColor = vec4(color*light, clamp(.49 + glint*.14, .35, .94));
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
  return {
    update(t: number, hands: T.Bone[][], night: boolean) {
      surface.uniforms.time.value = t;
      surface.uniforms.light.value = night ? .36 : 1;
      hands.forEach((tips, i) => {
        tips[1].getWorldPosition(point);
        if ((point.y < 0) !== (previous[i] < 0)) {
          impact(point,t);
          for (let j=0;j<6;j++) release(t,true);
        }
        previous[i] = point.y;
        const dripping = (t>1.15 && t<1.78) || (t>6.68 && t<7.42);
        const rubbing = t>1.78 && t<5.9;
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
