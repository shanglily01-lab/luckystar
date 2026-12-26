/* Offline Three.js animation bake. Angles in radians, distances in metres.
   Each sheet holds the downward arc. The player reverses it on rising. */
import * as T from 'three';

const V = T.Vector3;
const pi = Math.PI;
const renderer = new T.WebGLRenderer({alpha:true, antialias:true});
const cols=6, frames=36;
const sizes={settle:[320,552],kneel:[320,352],stand:[240,408]};
const sphere=new T.SphereGeometry(1,36,28);
const material=(color,roughness=.84)=>new T.MeshStandardMaterial({color,roughness,side:T.DoubleSide});
function add(parent,child,x=0,y=0,z=0) {
  parent.add(child);
  child.position.set(x,y,z);
  return child;
}
function ball(parent,mat,x,y,z,a,b,c) {
  const mesh=add(parent,new T.Mesh(sphere,mat),x,y,z);
  mesh.scale.set(a,b,c);
  return mesh;
}
function thread(parent,mat,r,points) {
  const path=new T.CatmullRomCurve3(points.map(v=>new V(...v)));
  return add(parent,new T.Mesh(new T.TubeGeometry(path,20,r,5,false),mat));
}
// Elliptical garment sections with pleats, tapered shoulders and a curved spine.
function garment(parent,mat,rows,fold=0) {
  const vertices=[],indices=[],n=80;
  rows.forEach(([y,rx,rz,zc=0],j)=>{
    for(let i=0;i<n;i++) {
      const a=i*2*pi/n;
      const f=fold*(.56*Math.sin(a*12+y*3)+.25*Math.sin(a*19-y*7)+.19*Math.sin(7*a+y*12));
      vertices.push(Math.sin(a)*rx*(1+f),y,zc+Math.cos(a)*rz*(1+f));
      if(j) {
        const k=(j-1)*n+i, l=(j-1)*n+(i+1)%n;
        indices.push(k,l,l+n,k,l+n,k+n);
      }
    }
  });
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return add(parent,new T.Mesh(geo,mat));
}
// Longitudinal sections of a cloth slip-on: heel to toe, half width,
// raised toe spring, height of the upper and offset of the toe box.
const last = [
  [.067,.002,0,.077,0],[.063,.024,0,.083,0],[.05,.039,0,.087,0],
  [.028,.045,0,.09,0],[0,.044,.001,.096,0],[-.028,.042,.004,.104,.002],
  [-.054,.041,.006,.101,.004],[-.08,.045,.003,.085,.005],
  [-.106,.051,0,.065,.005],[-.132,.054,0,.055,.004],[-.15,.053,.002,.048,.001],
  [-.171,.048,.005,.041,-.003],[-.187,.037,.009,.033,-.007],
  [-.196,.023,.012,.024,-.009],[-.2,.001,.014,.016,-.01],
];
function clothShoe(scene,s,female,standing) {
  const pivot=add(scene,new T.Group(),s*(standing?.097:.076),standing?0:.138,standing?0:.182);
  pivot.rotation.y=s*(standing?-.12:.17);
  const shoe=add(pivot,new T.Group());
  shoe.rotation.x=standing?0:-2.66;
  shoe.scale.setScalar(female?.94:1);
  const fabric=material(0x242028), edge=material(0x715544), rubber=material(0x453936);
  const welt=material(0xc6aa82), stitch=material(0x92775c);
  // Separate curved tread, stacked edge and fabric vamp.
  function layer(mat,profile) {
    const vertices=[],indices=[],n=profile.length;
    last.forEach(([z,w,y,h,c],j)=>{
      profile.forEach(([x,base,rise=0],i)=>{
        vertices.push(s*c+x*w,y+base+h*rise,z);
        if(i && j) {
          const k=j*n+i;
          indices.push(k-n-1,k-n,k,k-n-1,k,k-1);
        }
      });
    });
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    add(shoe,new T.Mesh(geo,mat));
  }
  layer(rubber,[[-1,.01],[-.96,.002],[-.85,0],[0,0],[.85,0],[.96,.002],[1,.01]]);
  layer(welt,[[-1,.008],[-1,.015],[-.96,.018],[.96,.018],[1,.015],[1,.008]]);
  layer(fabric,[[-.97,.016],[-.96,.016,.34],[-.82,.016,.69],[-.54,.016,.91],[0,.016,1],[.54,.016,.91],[.82,.016,.69],[.96,.016,.34],[.97,.016]]);
  for(const side of [-1,1]) {
    thread(shoe,edge,.002,last.map(([z,w,y,,c])=>[s*c+side*.96*w,y+.019,z]));
    thread(shoe,stitch,.0016,last.map(([z,w,y,,c])=>[s*c+side*.83*w,y-.0004,z]));
  }
  thread(shoe,edge,.002,[[0,.019,.067],[0,.047,.065],[0,.094,.064]]);
  for(const [z,w,y,,c] of last.slice(2,-2)) {
    thread(shoe,material(0x382f2c),.0012,[[-w*.72+s*c,y,z],[s*c,y-.001,z-.005],[w*.72+s*c,y,z]]);
  }
  return pivot;
}
function legs(scene,standing,female) {
  const bends=[];
  const trouser=material(female?0x443339:0x32313b);
  scene.userData.trouser=trouser;
  const band=material(0x24202a), sock=material(0x776558);
  for(const s of [-1,1]) {
    const pivot=clothShoe(scene,s,female,standing);
    const ankle=add(scene,new T.Group(),s*.093,standing?0:.09,standing?0:.19);
    if(!standing) ankle.rotation.x=-pi/2;
    garment(ankle,sock,[[.057,.032,.039],[.1,.037,.042],[.147,.043,.049]]);
    garment(ankle,band,[[.109,.052,.053],[.115,.056,.056],[.15,.059,.062]],.025);
    const pants=garment(ankle,trouser,[[.124,.055,.056],[.132,.068,.065,-.005],[.148,.076,.079,.004],
      [.16,.071,.072,.008],[.178,.075,.076,-.002],[.19,.073,.071,-.007],[.225,.074,.072],
      [.29,.081,.078,.009],[.35,.087,.086,.008],[.41,.084,.087,-.008],
      ...(standing?[[.452,.09,.093,-.023],[.47,.085,.091,-.019],[.5,.094,.095,-.026],
        [.56,.089,.096,-.024],[.7,.079,.085],[.84,.068,.07]]:[])],.079);
    bends.push({ankle,pivot,s,pants,straight:standing?pants.geometry.attributes.position.clone():null});
  }
  return bends;
}
function visitor(female,standing,settle) {
  const scene=new T.Scene();
  const camera=new T.OrthographicCamera();
  const [w,h]=sizes[standing?'stand':settle?'settle':'kneel'];
  renderer.setSize(w*2,h*2);
  const height=standing?1.93:1.28;
  const target=new V(standing?0:-.06,standing?.85:.46,standing?-.19:-.14);
  camera.position.copy(target).add(new V(standing?0:-2.65,standing?.88:1.12,6));
  camera.lookAt(target);
  Object.assign(camera,{left:-height*w/h/2,right:height*w/h/2,top:height/2,bottom:-height/2});
  if(settle){
    camera.left=-height*320/704;camera.right=-camera.left;
    camera.top+=height*200/352;
  }
  camera.updateProjectionMatrix();
  scene.add(new T.HemisphereLight(0xffedd4,0x654544,1.24));
  add(scene,new T.DirectionalLight(0xffe6c8,2.45),-4,5,1);
  add(scene,new T.DirectionalLight(0xffbc65,4),2,2,-3);
  add(scene,new T.DirectionalLight(0xbad9ff,.54),3,1,2);
  const cloth=material(female?0x89494b:0x354c61);
  const silk=material(female?0x5c2c34:0x1d2f42);
  const lining=material(0xdbbf96);
  const trim=material(0xba8650,.48);
  const skin=material(0xc88766,.61),hair=material(0x211a1c,.52);
  const strand=material(0x382826,.62);
  const body=add(scene,new T.Group());
  const shoulder=female?.171:.192;
  const hip=standing?.895:.235;
  const knees=legs(scene,standing,female);
  const skirt=garment(scene,cloth,standing?
    [[.52,.251,.19],[.56,.25,.185],[.68,.239,.165],[.8,.214,.146],[.91,.188,.137],[1,.149,.114]]:
    [[.035,.268,.291,-.113],[.058,.274,.3,-.125],[.10,.267,.299,-.132],[.175,.248,.263,-.108],[.24,.225,.21,-.07],[.288,.183,.132],[.31,.125,.105]],.062);
  if (!standing) {
    // The back hem gathers on the calves instead of slicing through the heels.
    const pos=skirt.geometry.attributes.position;
    for(let i=0;i<pos.count;i++) {
      const back=T.MathUtils.smoothstep(pos.getZ(i),.018,.15);
      const gather=back*(1-T.MathUtils.smoothstep(pos.getY(i),.03,.218));
      pos.setY(i,pos.getY(i)+.091*gather);
      pos.setZ(i,pos.getZ(i)-.043*gather);
    }
    skirt.geometry.computeVertexNormals();
  }
  if(standing) ball(body,cloth,0,.057,0,.159,.075,.12);
  const trunk=garment(body,cloth,[[-.044,.129,.07],[0,.182,.133],[.062,.169,.124],[.124,.156,.115],[.167,.162,.123],[.192,.155,.112],[.212,.17,.122],[.3,.18,.124],[.36,shoulder+.017,.126],[.425,shoulder+.02,.109],[.46,shoulder-.008,.086],[.494,.105,.076],[.51,.065,.063]],.038);
  trunk.scale.z=female?.95:1;
  garment(body,silk,[[.066,.177,.13],[.117,.17,.126],[.135,.17,.126]],.014);
  for(const y of [.074,.128]) garment(body,trim,[[y,.177,.132],[y+.004,.177,.132]]);
  garment(body,lining,[[.476,.124,.093],[.522,.082,.071]]);
  garment(body,silk,[[.469,.137,.099],[.499,.105,.087],[.515,.085,.075]]);
  thread(body,trim,.002,[[-.163,.468,.046],[-.088,.46,.094],[0,.451,.111],[.088,.46,.094],[.163,.468,.046]]);
  ball(body,skin,0,.521,-.009,.062,.089,.061);
  const head=add(body,new T.Group(),0,.523,-.009);
  ball(head,skin,0,.096,-.026,.092,.128,.106);
  for(const s of [-1,1]) {
    ball(head,skin,s*.093,.084,-.014,.019,.036,.023);
    ball(head,material(0xa76146),s*.101,.085,-.011,.01,.023,.015);
  }
  ball(head,hair,0,.131,-.004,.108,.123,.122);
  ball(head,hair,0,.083,.042,.093,.085,.07);
  // Hair curves gather at the nape. Short hair follows the crown.
  for(let j=-17;j<=17;j++){
    const a=j*.083;
    const pts=[];
    for(let i=0;i<=12;i++){
      const b=-.98+i*.195;
      const r=a*(female?1-.52*Math.max(0,b):1);
      pts.push([.108*Math.cos(b)*Math.sin(r),.131-.123*Math.sin(b),-.004+.122*Math.cos(b)*Math.cos(r)]);
    }
    thread(head,j%4===0?strand:hair,.0018,pts);
  }
  if(female) {
    ball(head,hair,0,.073,.112,.078,.067,.069);
    for(let i=-3;i<=3;i++) {
      const arc=add(head,new T.Mesh(new T.TorusGeometry(.06-i*i*.001,.002,5,32),i%2?hair:strand),0,.072,.145+i*.007);
      arc.scale.x=1.12;
      arc.rotation.z=i*.13;
    }
    thread(head,trim,.003,[[-.097,.043,.124],[0,.075,.126],[.094,.112,.132]]);
    ball(head,trim,.096,.112,.132,.012,.012,.012);
  }
  const wrists=add(body,new T.Group(),0,.385,-.334);
  const limbs=[];
  for(const s of [-1,1]) {
    const hand=add(wrists,new T.Group(),s*.016,0,0);
    ball(hand,skin,0,0,0,.018,.079,.042);
    for(let f=0;f<4;f++)ball(hand,skin,-s*.007,.071-f*.004,(f-1.5)*.018,.009,.052,.01);
    const upper=garment(body,cloth,[[-.07,.005,.005],[-.047,.062,.064],[.012,.082,.084],[.111,.089,.093],[.21,.1,.103],[.268,.113,.111],[.305,.116,.12],[.338,.094,.092],[.36,.02,.032]],.042);
    const lower=garment(body,cloth,[[-.05,.049,.07],[.01,.111,.109],[.09,.104,.102],[.2,.092,.097],[.27,.078,.082],[.305,.061,.065]],.055);
    garment(lower,silk,[[.24,.09,.095],[.302,.078,.083]]);
    garment(lower,trim,[[.254,.089,.094],[.26,.088,.093]]);
    garment(lower,lining,[[.301,.065,.07],[.319,.057,.061]]);
    limbs.push({s,upper,lower,hand});
  }
  if(standing) {
    for(let i=-1;i<=1;i++) {
      const rod=add(wrists,new T.Group(),i*.009,.035,0);
      rod.rotation.z=-i*.055;
      add(rod,new T.Mesh(new T.CylinderGeometry(.003,.004,.39,8),trim),0,.16,0);
      ball(rod,new T.MeshBasicMaterial({color:0xff7322}),0,.357,0,.005,.008,.005);
    }
  }
  const axis=new V(0,1,0);
  function aim(part,a,b,length) {
    const dir=b.clone().sub(a);
    part.position.copy(a);
    part.scale.y=dir.length()/length;
    part.quaternion.setFromUnitVectors(axis,dir.normalize());
  }
  const rest=skirt.geometry.attributes.position.clone();
  const joints=settle?knees.map(()=>ball(scene,scene.userData.trouser,0,0,0,.082,.098,.084)):[];
  const thighs=settle?knees.map(({s})=>add(scene,new T.Mesh(new T.CapsuleGeometry(.077,.29,7,18),scene.userData.trouser),s*.095,0,0)):[];
  return p=>{
    if(settle){
      const k=p, lean=Math.sin(pi*k);
      const drop=.66*(1-k);
      const z=.092*lean;
      knees.forEach(({s,ankle,pivot},i)=>{
        const angle=k*pi/2;
        const roll=2.66*T.MathUtils.smoothstep(k,.17,1);
        const footY=Math.max(...last.map(([d,,y,h])=>Math.sin(roll)*d-Math.cos(roll)*(y+(roll>pi/2?h:0))));
        pivot.position.set(s*(.097-.021*k),Math.max(.138*k,footY),.182*k);
        pivot.rotation.y=s*(-.12+.29*k);
        pivot.children[0].rotation.x=-roll;
        ankle.position.set(s*.093,.09*k+Math.max(0,footY-.138*k),.19*k);
        ankle.rotation.x=-angle;
        const knee=new V(0,.41,0).applyQuaternion(ankle.quaternion).add(ankle.position);
        const hipPoint=new V(s*.093,hip+drop,z);
        joints[i].position.copy(knee);
        joints[i].visible=k<.91;
        const thigh=thighs[i];
        thigh.position.lerpVectors(knee,hipPoint,.5);
        thigh.quaternion.setFromUnitVectors(axis,hipPoint.clone().sub(knee).normalize());
        thigh.scale.y=hipPoint.distanceTo(knee)/.46;
        thigh.visible=k<.90;
      });
      const pos=skirt.geometry.attributes.position;
      for(let i=0;i<pos.count;i++){
        const y=rest.getY(i), top=T.MathUtils.smoothstep(y,.03,.29);
        const hem=.436+.224*top;
        pos.setXYZ(i,rest.getX(i)*(.93+.07*k+.09*lean),y+hem*(1-k)-.11*(1-top)*lean-.09*(1-k)*(1-top)*T.MathUtils.smoothstep(rest.getZ(i),0,.13),rest.getZ(i)*(.68+.32*k+.28*lean*(1-top))+z*top+.077*(1-k)-.01*(1-top)*lean);
      }
      pos.needsUpdate=true;skirt.geometry.computeVertexNormals();
      body.position.set(0,hip+drop,z);
      body.rotation.x=-.34*lean;
      head.rotation.x=-.08-.14*lean;
      wrists.position.set(0,.416+.025*lean,-.352);
      wrists.rotation.x=-.15;
      for(const {s,upper,lower,hand} of limbs){
        hand.position.x=s*.016;
        const elbow=new V(s*.243,.139+.018*lean,-.14);
        const wrist=new V(s*.046,-.052,0).applyQuaternion(wrists.quaternion).add(wrists.position);
        aim(upper,new V(s*shoulder,.396,0),elbow,.292);
        aim(lower,elbow,wrist,.31);
      }
      renderer.render(scene,camera);
      return;
    }
    // Lead the descent with the neck and shoulders. Shift the hips back to balance.
    const hinge=p-.055*Math.sin(pi*p);
    const shift=T.MathUtils.smoothstep(p,0,.9);
    const tilt=hinge*(standing?1.66:1.63);
    const raise=Math.sin(pi*p);
    const palms=standing?0:T.MathUtils.smoothstep(p,.18,.86);
    body.position.set(0,hip-(standing?.17:.029)*shift,(standing?.138:.035)*shift);
    body.rotation.x=-tilt;
    skirt.rotation.x=standing?.24*shift:0;
    skirt.position.z=standing?-.092*shift:0;
    if (standing) {
      // Flex at the knees, keeping both soles stationary as the hips move back.
      for(const {pants,straight} of knees) {
        const pos=pants.geometry.attributes.position;
        for(let i=0;i<pos.count;i++){
          const y=straight.getY(i);
          const shin=T.MathUtils.clamp((y-.1)/.36,0,1);
          const thigh=T.MathUtils.clamp((y-.46)/.435,0,1);
          pos.setY(i,y-shift*(.034*shin+.136*thigh));
          pos.setZ(i,straight.getZ(i)+shift*(-.13*shin+.268*thigh));
        }
        pos.needsUpdate=true;
        pants.geometry.computeVertexNormals();
      }
      skirt.scale.y=1-.19*shift;
      skirt.position.y=.006*shift;
    }
    head.rotation.x=-.08-(standing?.19:.23)*p-.12*raise;
    // Settle sleeves around the elbow as the forearms open towards the mat.
    wrists.position.set(0,.416+.112*raise+(standing?.30*p*p:0),-.352-.048*raise+(standing?.27*p*p:0));
    wrists.rotation.x=tilt*(standing?.82:.46)-.15;
    if (!standing) {
      wrists.position.set(0,.416+.14*palms+.07*raise,-.352+.216*palms);
      wrists.rotation.x=-.15+.21*palms;
    }
    for(const {s,upper,lower,hand} of limbs) {
      hand.position.x=s*(.016+.134*palms);
      hand.rotation.y=s*T.MathUtils.smoothstep(palms,.08,.94)*pi/2;
      const shoulderPoint=new V(s*shoulder,.396,0);
      const elbow=new V(s*(.243+.051*raise-(standing?.078*p*p:0)),.139+.072*raise+(standing?.36*p*p:0),-.14-.055*p-(standing?.15*p*p:0));
      const wrist=new V(s*.046,-.052,0).applyQuaternion(wrists.quaternion).add(wrists.position);
      if (!standing) {
        elbow.y+=.126*palms;
        elbow.z+=.102*palms;
        wrist.x=s*(.046+.104*palms);
      }
      aim(upper,shoulderPoint,elbow,.292);
      aim(lower,elbow,wrist,.31);
    }
    renderer.render(scene,camera);
  };
}

export async function bake(gender,pose,preview=false) {
  const [w,h]=sizes[pose];
  const canvas=document.createElement('canvas');
  canvas.width=w*(preview?3:cols);
  canvas.height=h*(preview?1:frames/cols);
  const ctx=canvas.getContext('2d');
  ctx.imageSmoothingQuality='high';
  const draw=visitor(gender==='woman',pose==='stand',pose==='settle');
  for(let i=0;i<(preview?3:frames);i++) {
    draw(i/(preview?2:frames-1));
    ctx.drawImage(renderer.domElement,i%cols*w,Math.floor(i/cols)*h,w,h);
  }
  return canvas.toDataURL('image/webp',.94);
}
