import * as T from 'three';

export function createStream(scene:T.Scene) {
  const pipe = new T.Group();
  pipe.position.set(0,.197,-.142);
  pipe.rotation.x = Math.PI/2+.17;
  scene.add(pipe);
  const bamboo = new T.MeshStandardMaterial({color:0x94924b,roughness:.53,side:T.DoubleSide});
  bamboo.onBeforeCompile = shader => {
    shader.vertexShader='varying vec2 grainUV;\n'+shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ngrainUV=uv;');
    shader.fragmentShader='varying vec2 grainUV;\n'+shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      float a=grainUV.x*628.+sin(grainUV.y*9.)*.3;
      diffuseColor.rgb*=.84+.085*sin(a)+.09*sin(a*3.7)+.10*cos(a*.17);
      diffuseColor.rgb*=mix(vec3(.74,.83,.62),vec3(1.24,1.02,.85),grainUV.y);`);
  };
  function tube(start:number,end:number,r:number,mat:T.Material) {
    const mesh = new T.Mesh(new T.CylinderGeometry(r,r,end-start,64,1,true),mat);
    mesh.position.y=(start+end)/2;
    mesh.castShadow=true;
    pipe.add(mesh);
  }
  tube(-.6,0,.034,bamboo);
  tube(-.6,0,.025,new T.MeshBasicMaterial({color:0x312811,side:T.DoubleSide}));
  const lip = new T.Mesh(new T.RingGeometry(.025,.034,64),new T.MeshStandardMaterial({color:0xe4bf77,side:T.DoubleSide}));
  lip.rotation.x=-Math.PI/2;
  pipe.add(lip);
  for(const y of [-.088,-.26]){
    tube(y-.01,y,.036,bamboo);
    for(const d of [-.01,0]){
      const node = new T.Mesh(new T.TorusGeometry(.035,.002,8,60),bamboo);
      node.rotation.x=Math.PI/2;
      node.position.y=y+d;
      pipe.add(node);
    }
  }

  // Parabolic jet narrows as it accelerates. The free surface catches thin moving highlights.
  const path = (u:number)=>new T.Vector3(0,.184-.026*u-.158*u*u,-.144+.158*u);
  const geometry = new T.TubeGeometry(new T.CatmullRomCurve3(Array.from({length:25},(_,i)=>path(i/24))),48,.014,24,false);
  const material = new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{time:{value:0},hit:{value:0},light:{value:1}},
    vertexShader:`
      varying vec2 st;
      varying float edge, height;
      uniform float time;
      void main(){
        st=uv;
        float a=uv.x*65.-time*28.;
        float r=1.-uv.x*.44+.055*sin(a+uv.y*19.)+.04*sin(a*2.-uv.y*31.);
        vec3 pos=position+normal*.014*(r-1.);
        height=pos.y;
        edge=1.-abs(dot(normalize(cameraPosition-pos),normal));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);
      }`,
    fragmentShader:`
      varying vec2 st;
      varying float edge,height;
      uniform float time,hit,light;
      void main(){
        if(height<hit-.008) discard;
        float a=st.x*49.-time*22.;
        float gleam=pow(.5+.5*cos(st.y*37.+sin(a)*1.4+sin(2.4*a+st.y*28.)*.72),8.);
        gl_FragColor=vec4(light*(vec3(.09,.17,.15)+gleam*.52+edge*.93),.18+gleam*.35+edge*.53);
        #include <colorspace_fragment>
      }`
  });
  const jet=new T.Mesh(geometry,material);
  jet.renderOrder=2;
  scene.add(jet);
  const spray=new T.InstancedMesh(new T.SphereGeometry(1,8,6),new T.MeshBasicMaterial({color:0xe1ffff,transparent:true,opacity:.73}),55);
  spray.frustumCulled=false;
  spray.renderOrder=3;
  scene.add(spray);
  const drop=new T.Object3D();
  const local=new T.Vector3(), inverse=new T.Matrix4();
  const samples=Array.from({length:48},(_,i)=>path((i+1)/48));
  return (time:number,palms:T.Group[],light:number)=>{
    let height=0;
    for(const palm of palms){
      inverse.copy(palm.matrixWorld).invert();
      for(const point of samples){
        if(point.y<=height)break;
        local.copy(point).applyMatrix4(inverse);
        const halfWidth=local.z<-.022?.034:.044;
        const thickness=local.z<-.022?.012:.017;
        if(Math.abs(local.y+.003)<thickness&&Math.abs(local.x)<halfWidth&&local.z>-.087&&local.z<.065){
          height=point.y;
          break;
        }
      }
    }
    material.uniforms.time.value=time;
    material.uniforms.hit.value=height;
    material.uniforms.light.value=light;
    const center=path((Math.sqrt(.026**2+.632*(.184-height))-.026)/.316);
    for(let i=0;i<spray.count;i++){
      const t=(time*(4+i%5)+i*.618)%1;
      const a=i*2.4;
      const r=.007+t*(.016+(i%7)*.007);
      const size=(1-t*.65)*(.00075+.00036*(i%5));
      drop.position.set(r*Math.cos(a),height+.002+t*(1-t)*(.027+i%6*.016)-(i%3===1?height*t*t:0),center.z+r*Math.sin(a));
      drop.scale.set(size,size*(1+t),size);
      drop.updateMatrix();
      spray.setMatrixAt(i,drop.matrix);
    }
    spray.instanceMatrix.needsUpdate=true;
    return center;
  };
}
