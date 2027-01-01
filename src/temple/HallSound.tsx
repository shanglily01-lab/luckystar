import {useTranslate} from '../language';
import { useEffect, useSyncExternalStore } from 'react';
import type { HallId } from './catalog';

// Resonances of the struck body: frequency ratio, relative strength, decay.
const modes = {
  wood: [[1,1,1],[1.49,.42,.56],[2.71,.28,.27],[4.38,.13,.11],[6.15,.09,.06]],
  bamboo: [[1,1,1],[2.97,.31,.52],[5.08,.16,.21],[7.06,.08,.1]],
  bell: [[1,.62,1],[2,1,.86],[2.39,.44,.62],[3.02,.3,.51],[4.17,.24,.39],[5.48,.16,.26],[8.26,.08,.14]],
  bowl: [[1,1,1],[1.005,.45,.94],[2.72,.24,.69],[5.21,.1,.31],[8.4,.06,.19]],
  chime: [[1,1,1],[1.003,.31,.88],[2.61,.34,.49],[4.84,.16,.29],[7.9,.05,.17]],
  drum: [[1,1,1],[1.59,.61,.72],[2.14,.47,.47],[2.66,.24,.35],[4.84,.13,.14]],
} as const;
type Strike = [keyof typeof modes, number, number, number]; // body, Hz, tail in seconds, interval in ms
const halls: Partial<Record<HallId, Strike>> = {
  maitreya: ['wood',515,.38,2400],
  mahavira: ['bell',134,8,14500],
  guanyin: ['chime',688,5,10500],
  wenshu: ['wood',647,.32,3200],
  wenchang: ['bamboo',477,.52,4600],
  yaoshi: ['bowl',332,7.4,12000],
  dizang: ['wood',308,.69,4100],
  wealth: ['drum',124,1.6,7600],
  library: ['wood',416,.46,2800],
  gate: ['chime',821,3.6,19400],
  office: ['bamboo',365,.42,12500],
  tower: ['bell',216,6.5,15500],
};

const key = 'luckystar.sound';
let enabled = true;
try { enabled = localStorage.getItem(key) !== '0'; } catch { /* session only */ }
const listeners = new Set<() => void>();
function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}
const useEnabled = () => useSyncExternalStore(subscribe, () => enabled);
let context: AudioContext | undefined;

// Initialise from a trusted gesture, including on mobile Safari.
function unlock() {
  if (!enabled || document.hidden) return;
  try {
    context ??= new AudioContext();
    if (context.state !== 'running') void context.resume().catch(()=>{});
  } catch { /* A page without audio support can still be used. */ }
}

function strike(ctx: AudioContext, output: GainNode, [body, hz, tail]: Strike) {
  const t = ctx.currentTime + .008;
  const short = body==='wood' || body==='bamboo' || body==='drum';
  const pitch = hz * (1 + (Math.random()-.5)*.009);
  function partial(freq: number, peak: number, duration: number, bend = 1) {
    const oscillator = ctx.createOscillator();
    const envelope = ctx.createGain();
    oscillator.frequency.setValueAtTime(freq*bend, t);
    oscillator.frequency.exponentialRampToValueAtTime(freq, t+.035);
    envelope.gain.setValueAtTime(0,t);
    envelope.gain.linearRampToValueAtTime(peak,t+.002);
    envelope.gain.exponentialRampToValueAtTime(.00001,t+duration);
    oscillator.connect(envelope).connect(output);
    oscillator.start(t);
    oscillator.stop(t+duration+.01);
  }
  for (const [ratio, strength, decay] of modes[body]) {
    partial(pitch*ratio, strength*(short ? .14 : .066), tail*decay, body==='drum'?1.48:short?1.085:1);
  }
  // Mallet contact.
  partial(short?1260:1740,.028,.033,1.8);
}

function room(ctx: AudioContext) {
  const output = ctx.createGain();
  output.connect(outputFor(ctx));
  for (const [delay,level] of [[.052,.085],[.093,.042]]) {
    const echo = ctx.createDelay();
    echo.delayTime.value = delay;
    const gain = ctx.createGain();
    gain.gain.value = level;
    output.connect(echo).connect(gain).connect(outputFor(ctx));
  }
  return output;
}

export function useHallSound(id: HallId | null, once = false) {
  const on = useEnabled();
  useEffect(()=>{
    const sound = id && halls[id];
    if (!on || !sound) return;
    const ctx = context;
    if (!ctx) return;
    let timer = 0;
    let bus: GainNode | undefined;
    function stop() {
      clearTimeout(timer);
      if (bus) {
        bus.gain.setTargetAtTime(0,bus.context.currentTime,.09);
        bus = undefined;
      }
    }
    function play() {
      if (!ctx || !sound || document.hidden) return;
      bus ??= room(ctx);
      strike(ctx,bus,sound);
      if (!once) timer = window.setTimeout(play,sound[3]);
    }
    function visibility() {
      stop();
      if (!document.hidden && !once) play();
    }
    timer = window.setTimeout(play,once?120:200);
    document.addEventListener('visibilitychange',visibility);
    return () => { stop(); document.removeEventListener('visibilitychange',visibility); };
  },[id,on,once]);
}

export function SoundSwitch({ compact = false, label='殿内声音' }: { compact?: boolean; label?:string }) {
  const tr = useTranslate();
  const on = useEnabled();
  useEffect(()=>{
    window.addEventListener('click',unlock,true);
    return ()=>window.removeEventListener('click',unlock,true);
  },[]);
  function toggle() {
    enabled = !on;
    try { localStorage.setItem(key,enabled?'1':'0'); } catch { /* session only */ }
    if (enabled) unlock();
    listeners.forEach(fn=>fn());
  }
  return <button className="light-switch sound-switch" type="button" onClick={toggle}
    aria-label={tr(label)} aria-pressed={on} title={tr((on?'关闭':'开启')+label)}>
    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 9h4l5-4v14l-5-4H3z" />
      {on ? <path d="M16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/> : <path d="m16 10 5 5m-5 0 5-5"/>}
    </svg>
    {!compact && <span>{tr(on?'声音':'静音')}</span>}
  </button>;
}

let master:GainNode|undefined;
let volume=.58;
try{ volume=Math.min(1,Math.max(.01,Number(localStorage.getItem('temple.volume'))||volume)) }catch{}
function outputFor(ctx:AudioContext){
  if(!master){
    master=ctx.createGain();
    master.gain.value=volume;
    master.connect(ctx.destination);
  }
  return master;
}
export function Volume(){
  const tr = useTranslate();
  return <label>{tr('环境音量')} <input type="range" min="1" max="100" defaultValue={Math.round(volume*100)}
    onChange={e=>{
      volume=Number(e.target.value)/100;
      if(master)master.gain.setTargetAtTime(volume,master.context.currentTime,.05);
      try{localStorage.setItem('temple.volume',String(volume))}catch{}
    }}/></label>
}

type Bed='water'|'wind'|'fire'|'pool'|'pages';
export function useAmbience(kind:Bed|null){
  const on=useEnabled();
  useEffect(()=>{
    if(!on||!kind)return;
    let cleanup:(()=>void)|undefined;
    const start=()=>{
      if(document.hidden||cleanup)return;
      if(!context)return;
      const ctx=context;
      const source=ctx.createBufferSource(), filter=ctx.createBiquadFilter(), gain=ctx.createGain();
      const buffer=ctx.createBuffer(1,ctx.sampleRate*4,ctx.sampleRate);
      const samples=buffer.getChannelData(0);
      const fire=kind==='fire', pages=kind==='pages',wind=kind==='wind';
      let spark=0;
      for(let i=0;i<samples.length;i++){
        const t=i/ctx.sampleRate;
        if(fire&&Math.random()<.00036)spark=2;
        spark*=.991;
        const flutter=pages?Math.pow(Math.max(0,Math.sin(t*Math.PI/2)),32):.7+.21*Math.sin(t*Math.PI)+.07*Math.sin(t*Math.PI*4);
        samples[i]=(Math.random()*2-1)*(flutter+spark);
      }
      source.buffer=buffer;source.loop=true;
      filter.type='bandpass'; filter.Q.value=.63;
      filter.frequency.value=wind?225:fire?730:pages?2800:kind==='pool'?970:1750;
      const now=ctx.currentTime;
      gain.gain.value=0;
      gain.gain.setTargetAtTime(wind?.052:kind==='water'?.085:.042,now,.25);
      source.connect(filter).connect(gain).connect(outputFor(ctx));
      source.start();
      const timer=window.setInterval(()=>{
        if(kind==='water'||kind==='pool'){
          const ping=ctx.createOscillator(),level=ctx.createGain(),t=ctx.currentTime;
          ping.frequency.value=420+Math.random()*580;
          ping.frequency.exponentialRampToValueAtTime(ping.frequency.value*1.8,t+.038);
          level.gain.value=.15;
          level.gain.exponentialRampToValueAtTime(.001,t+.072);
          ping.connect(level).connect(gain);ping.start();ping.stop(t+.08);
        }
      },kind==='water'?236:1530);
      cleanup=()=>{
        clearInterval(timer);
        gain.gain.setTargetAtTime(0,ctx.currentTime,.06);
        source.stop(ctx.currentTime+.32);
      };
    };
    const handle=()=>{if(document.hidden){cleanup?.();cleanup=undefined}else start()};
    start();
    window.addEventListener('click',start);
    document.addEventListener('visibilitychange',handle);
    return ()=>{cleanup?.();window.removeEventListener('click',start);document.removeEventListener('visibilitychange',handle)};
  },[on,kind]);
}

type FireworkEvent='launch'|'burst'|'pop';

// Synthesize short effects once and reuse them across the 170 launches.
function fireworkBuffer(ctx:AudioContext,event:FireworkEvent){
  const duration=event==='launch'?1:event==='burst'?2.1:.45;
  const rate=ctx.sampleRate;
  const buffer=ctx.createBuffer(1,Math.ceil(rate*duration),rate);
  const samples=buffer.getChannelData(0);
  let bass=0,mid=0,air=0,phase=0,crackle=0;
  const low=1-Math.exp(-2*Math.PI*145/rate);
  const high=1-Math.exp(-2*Math.PI*1400/rate);
  const decay=Math.exp(-175/rate);
  for(let i=0;i<samples.length;i++){
    const t=i/rate;
    const noise=Math.random()*2-1;
    air+=(noise-air)*high;
    mid+=(air-mid)*high;
    bass+=(mid-bass)*low;
    if(event==='launch'){
      // A short mortar thud and a rising, slightly unstable whistle.
      const pitch=490+950*t+18*Math.sin(34*t)+air*110;
      phase+=2*Math.PI*pitch/rate;
      const envelope=Math.min(1,t*12,Math.max(0,(1-t)*5))*(1-.52*t);
      samples[i]=(bass*4.6+mid*.65)*Math.exp(-22*t)
        +envelope*(.105*Math.sin(phase)+.46*(air-bass)+.06*noise);
    }else if(event==='burst'){
      if(t>.24&&Math.random()<68/rate)crackle=.18+Math.random()*.59;
      crackle*=decay;
      const report=noise*.78*Math.exp(-58*t)+mid*2.6*Math.exp(-10*t)+bass*8*Math.exp(-3.35*t);
      samples[i]=Math.tanh(report+crackle*(noise-air)*Math.exp(-1.45*(t-.24)));
    }else{
      samples[i]=(.6*noise+mid*2)*Math.exp(-37*t)+bass*3*Math.exp(-14*t);
    }
  }
  if(event==='burst'){
    // Diffuse reflections from the mountains.
    for(const [delay,level] of [[.18,.29],[.38,.16],[.61,.08]]){
      const offset=Math.round(delay*rate);
      for(let i=samples.length-1;i>=offset;i--)samples[i]+=samples[i-offset]*level;
    }
  }
  return buffer;
}

export function fireworkSound(){
  const buffers=new Map<FireworkEvent,AudioBuffer>();
  let bus:DynamicsCompressorNode|undefined;
  function silence(){
    bus?.disconnect();
    bus=undefined;
  }
  const unsubscribe=subscribe(silence);
  document.addEventListener('visibilitychange',silence);
  return {
    play(event:FireworkEvent,x:number,flight:number){
      if(!enabled||document.hidden||!context||context.state!=='running')return;
      const ctx=context;
      if(!bus){
        bus=ctx.createDynamicsCompressor();
        bus.threshold.value=-12;
        bus.knee.value=8;
        bus.ratio.value=6;
        bus.attack.value=.003;
        bus.release.value=.17;
        bus.connect(outputFor(ctx));
      }
      let buffer=buffers.get(event);
      if(!buffer){
        buffer=fireworkBuffer(ctx,event);
        buffers.set(event,buffer);
      }
      const source=ctx.createBufferSource();
      source.buffer=buffer;
      source.playbackRate.value=event==='launch'?1/flight:.85+Math.random()*.33;
      const gain=ctx.createGain();
      gain.gain.value=event==='pop'?.24:event==='launch'?.78:1.1;
      source.connect(gain);
      if(ctx.createStereoPanner){
        const pan=ctx.createStereoPanner();
        pan.pan.value=(x-.5)*1.55;
        gain.connect(pan).connect(bus);
      }else gain.connect(bus);
      source.start();
    },
    dispose(){silence();unsubscribe();document.removeEventListener('visibilitychange',silence)}
  };
}
