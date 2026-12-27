type Cue = [time:number, x:number, y:number, radius:number, color:string, shape?:'willow'|'crown'|'lotus'];
const gold='#ffb34b', rose='#ff456d', jade='#53fddb', blue='#68a6ff', violet='#c07aff';
// Give the first shell the sky to itself. Pairs cross the valley in the middle act.
const score:Cue[]=[
  [1.95,.5,.265,.235,gold,'willow'],
  [4.55,.29,.29,.168,rose],[4.93,.71,.29,.168,rose],
  [6.95,.5,.25,.205,jade,'crown'],
  [8.85,.22,.335,.136,gold],[9.15,.78,.335,.136,gold],
  [10.4,.5,.265,.215,rose,'lotus'],
  [12.7,.33,.25,.18,blue,'willow'],[13.12,.67,.25,.18,violet,'willow'],
  [15.4,.5,.295,.19,gold,'crown'],
  [16.9,.16,.32,.12,jade],[17.18,.84,.32,.12,jade],
  [17.68,.33,.215,.142,rose],[17.98,.67,.215,.142,rose],
  [19.4,.5,.25,.233,gold,'willow'],
  [20.04,.208,.315,.146,gold,'willow'],[20.04,.792,.315,.146,gold,'willow'],
];
// Nine smaller shells per main cue, spread across the spaces between large blooms.
const volleys = [
  2.64, 3.96, 5.21, 6.52, 7.84, 9.02, 10.29, 11.65, 12.92,
  14.08, 15.33, 16.58, 17.76, 18.74, 19.67, 20.55, 21.48
];
const accents = volleys.flatMap((start,wave)=>Array.from({length:9},(_,i):Cue=>{
  const lane=i-4;
  const edge=Math.abs(lane)/4;
  const finale=wave>=13;
  const fan=wave%3===0;
  const order=fan?edge:wave%3===1?i/8:1-i/8;
  const time=start+order*(finale?.48:.96);
  const x=.5+lane*.105+.021*Math.sin(wave*5+i*2);
  const y=fan?.37-.14*edge:.275+.093*Math.cos(i*2.3+wave*1.5);
  const radius=(finale?.064:.046)+.026*(.5+.5*Math.sin(i*3.7+wave));
  const color=wave>=15||i%3===0?gold:score[wave][4];
  return [time,x,y,radius,color];
}));
const tau=Math.PI*2;
const clamp=(v:number)=>Math.max(0,Math.min(1,v));
const drag=(t:number)=>1-Math.exp(-2.15*t);
function makeShell([time,x,y,radius,color,shape]:Cue,accent=false){
  const willow=shape==='willow';
  const count=accent?36:willow?164:128;
  const rays=Array.from({length:count},(_,i)=>{
    const angle=i*2.399963, z=2*(i+.5)/count-1;
    // Project sparks from concentric spherical shells, with a small central pistil.
    const core=i%5===0;
    let length=Math.sqrt(1-z*z)*(.93+Math.random()*.12);
    if(shape==='crown')length=i%3?.985+Math.random()*.03:.62;
    if(shape==='lotus')length=(.42+.58*Math.abs(Math.cos(4*angle))**.68)*(.93+Math.random()*.1);
    if(core)length*=.43;
    const tint=core?(color===gold?'#ff7154':gold):i%9===0?'#fff5ce':color;
    return {
      dx:length*Math.cos(angle),dy:length*Math.sin(angle),tint,
      life:(accent?1.56:willow?3.15:2.32)*(.68+.34*Math.random())*(core?.77:1),
      bend:(Math.random()-.5)*.085,fall:(.78+.44*Math.random())*(willow?.186:.148),
      phase:Math.random()*tau,hot:Math.random()>.36
    };
  });
  return {time,x,y,radius,color,willow,rays,accent,flight:accent?.94+radius*4:radius>.19?1.85:1.42};
}

export function playShow(canvas:HTMLCanvasElement,sound:(event:'launch'|'burst'|'pop',x:number,flight:number)=>void,finish:()=>void){
  const c=canvas.getContext('2d');
  if(!c){finish();return}
  const mobile=matchMedia('(pointer: coarse), (max-width: 820px)').matches;
  const gentle=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const shells=[...accents.map(cue=>makeShell(cue,true)),...score.map(cue=>makeShell(cue))];
  let w=0,h=0,unit=0,frame=0,elapsed=0,last=performance.now();
  const size=()=>{
    w=canvas.clientWidth;h=canvas.clientHeight;
    unit=Math.min(w*1.54,h);
    const ratio=Math.min(devicePixelRatio,mobile?1.5:2,(mobile?1120:1680)/Math.max(w,h));
    canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
    c.setTransform(ratio,0,0,ratio,0,0);
  };
  const resize=new ResizeObserver(size);
  resize.observe(canvas);
  size();
  const stars=Array.from({length:160},()=>[Math.random(),Math.random()*.5,Math.random()]);
  // Cache soft light sprites. The same texture illuminates smoke and the valley below.
  const lights=new Map<string,HTMLCanvasElement>();
  function light(color:string){
    const cached=lights.get(color);
    if(cached)return cached;
    const sprite=document.createElement('canvas');
    sprite.width=sprite.height=96;
    const brush=sprite.getContext('2d')!;
    const g=brush.createRadialGradient(48,48,0,48,48,48);
    for(const [r,a] of [[0,'ff'],[.09,'ba'],[.28,'50'],[.57,'17'],[1,'00']] as const)g.addColorStop(r,color+a);
    brush.fillStyle=g;brush.fillRect(0,0,96,96);
    lights.set(color,sprite);
    return sprite;
  }
  const glow=(x:number,y:number,r:number,color:string,alpha:number,ry=r)=>{
    c.globalAlpha=clamp(alpha);
    c.drawImage(light(color),x-r,y-ry,2*r,2*ry);
  };
  const draw=(now:number)=>{
    frame=requestAnimationFrame(draw);
    if(document.hidden){last=now;return}
    if(now-last<(mobile?30:15))return;
    const before=elapsed;
    elapsed+=Math.min(.15,(now-last)/1000);last=now;
    if(elapsed>=24){cancelAnimationFrame(frame);finish();return}
    c.clearRect(0,0,w,h);
    c.globalCompositeOperation='lighter';
    c.lineCap='round';
    c.fillStyle='#fff6d9';
    for(const [x,y,a] of stars){
      c.globalAlpha=.1+.42*a;
      c.fillRect(x*w,y*h,a+.4,a+.4);
    }
    for(const shell of shells){
      const {time,x,y,radius,color,willow,rays,flight,accent}=shell;
      const t=elapsed-time;
      if(t < -flight||t>(accent?1.65:3.6))continue;
      if(!accent&&before<time-flight&&t>=-flight)sound('launch',x,flight);
      if(before<time+.11&&t>=.11)sound(accent?'pop':'burst',x,flight);
      const cx=x*w,cy=y*h,R=radius*unit;
      const startX=accent?cx+(.5-x)*.22*w:cx+((.5-x)*.45+(x===.5?-.075:0))*w;
      const startY=h*.555;
      const u=1+t/flight;
      const pathX=(v:number)=>startX+(cx-startX)*v+unit*.007*Math.sin(v*tau)*Math.sin(v*Math.PI);
      const pathY=(v:number)=>cy+(startY-cy)*(1-v)*(1-.69*v);
      if(accent){
        // A tapered trail for each smaller comet; reserve the smoke for the main shells.
        if(t<0){
          const px=pathX(u),py=pathY(u);
          const v=Math.max(0,u-.19);
          c.strokeStyle='#ffd597';
          for(let k=0;k<4;k++){
            const a=v+(u-v)*k/4,b=v+(u-v)*(k+1)/4;
            c.globalAlpha=.12+.17*k;c.lineWidth=.55+.24*k;
            c.beginPath();c.moveTo(pathX(a),pathY(a));c.lineTo(pathX(b),pathY(b));c.stroke();
          }
          glow(px,py,10,gold,.82);
          glow(px,py,3,'#fffdee',1,5);
          continue;
        }
        glow(cx,cy,R*1.6,color,(gentle?.14:.37)*Math.exp(-t*3));
        const reach=R*drag(t*1.37);
        const trail=R*drag(Math.max(0,t-.18)*1.37);
        const drop=R*t*t*.33;
        c.lineWidth=w<500?.8:1.05;
        for(const ray of rays){
          if(t>=ray.life)continue;
          const px=cx+ray.dx*reach,py=cy+ray.dy*reach+drop;
          const fade=clamp((ray.life-t)*1.6);
          c.globalAlpha=fade*.67;c.strokeStyle=ray.tint;
          c.beginPath();c.moveTo(cx+ray.dx*trail,cy+ray.dy*trail+drop*.71);
          c.lineTo(px,py);c.stroke();
          if(ray.hot)glow(px,py,4,ray.tint,fade*.85);
          c.globalAlpha=fade;c.fillStyle=ray.tint;c.fillRect(px-.65,py-.65,1.3,1.3);
        }
        continue;
      }
      if(t<.95){
        // The tail breaks into slow embers. Its last sparks outlive the rocket.
        const head=Math.min(1,u),px=pathX(head),py=pathY(head);
        glow(startX,startY,unit*.13,gold,.68*clamp(1-u*3));
        for(let k=0;k<86;k++){
          const v=head-k*.006;
          if(v<0)break;
          const age=(u-v)*flight;
          const fade=clamp(1-age/.92);
          const sx=pathX(v),sy=pathY(v)+age*age*unit*.053;
          const drift=age*unit*.021;
          if(k%6===0)glow(sx+drift,sy,unit*(.013+.036*age),'#c3a4a1',fade*.12);
          glow(sx+Math.sin(k*31.7)*drift,sy,2+3*fade,gold,fade*fade*.88);
          if(age<.32){
            c.globalAlpha=fade*.88;c.strokeStyle='#ffe8ae';c.lineWidth=1.7*fade;
            c.beginPath();c.moveTo(sx,sy);c.lineTo(pathX(v+.006),pathY(v+.006)+age*age*unit*.053);c.stroke();
          }
        }
        if(t<0){
          glow(px,py,unit*.06,gold,.87);
          glow(px,py,6,'#ffffeb',1,10);
          glow(px,py,18,'#fff5c6',.85,2);
        }
      }
      if(t<0)continue;
      const flash=Math.exp(-t*6)*(gentle?.26:1);
      glow(cx,cy,R*2,color,.32*Math.exp(-t*1.38)+.34*flash);
      glow(cx,cy,R*.44,'#ffe9b8',flash);
      glow(cx,h*.54,R*2.3,color,(.15+.21*flash)*Math.exp(-t*1.4),h*.24);
      const reach=drag(t);
      for(const {dx,dy,life,tint,phase,fall,bend,hot} of rays){
        if(t>life)continue;
        const fade=clamp((life-t)*1.65);
        const sparkle=gentle?1:.72+.28*Math.sin(phase+t*14);
        const px=cx+R*(dx*reach+bend*t*t);
        const py=cy+R*(dy*reach+fall*t*t);
        const tail=Math.min(t,willow?.16+.49*t:.12+.24*t);
        const steps=mobile?(willow?8:5):(willow?13:8);
        c.strokeStyle=t<.18?'#ffdfa1':tint;
        c.lineWidth=(hot?1.23:.76)*(w<500?.82:1);
        c.globalAlpha=fade*(hot?.66:.38);
        c.beginPath();c.moveTo(px,py);
        for(let k=1;k<=steps;k++){
          const age=tail*k/steps, s=t-age, travel=drag(s);
          const sx=cx+R*(dx*travel+bend*s*s);
          const sy=cy+R*(dy*travel+fall*s*s);
          if(k<=steps*.48)c.lineTo(sx,sy);
          if(hot && t>.16){
            const scatter=age*R*.035;
            c.fillStyle=k%3?tint:'#fff2bd';
            c.fillRect(sx+scatter*Math.cos(phase*k),sy+scatter*Math.sin(phase*k),1.25,1.25);
          }
        }
        c.stroke();
        glow(px,py,hot?7:4,tint,fade*sparkle);
        c.globalAlpha=fade*sparkle;c.fillStyle=hot?'#fff6cd':tint;
        c.fillRect(px-.8,py-.8,1.6,1.6);
      }
    }
  }
  frame=requestAnimationFrame(draw);
  return ()=>{cancelAnimationFrame(frame);resize.disconnect()};
}
