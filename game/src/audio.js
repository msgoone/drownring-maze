// DROWNRING procedural audio: splashes, keys, drains, alarms. No assets.
let ctx = null, muted = false;
export function toggleMute(){ muted = !muted; return muted; }
export function isMuted(){ return muted; }
function ac(){
  if(!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  if(ctx.state === 'suspended') ctx.resume();
  return ctx;
}
function tone(freq, dur, type='sine', vol=0.12, slide=0){
  if(muted) return;
  try{
    const a=ac(), o=a.createOscillator(), g=a.createGain(), t=a.currentTime;
    o.type=type; o.frequency.setValueAtTime(freq,t);
    if(slide) o.frequency.exponentialRampToValueAtTime(Math.max(30,freq+slide), t+dur);
    g.gain.setValueAtTime(vol,t); g.gain.exponentialRampToValueAtTime(0.001,t+dur);
    o.connect(g).connect(a.destination); o.start(t); o.stop(t+dur);
  }catch(e){ /* audio is garnish, never fatal */ }
}
function noise(dur, vol=0.1, low=600){
  if(muted) return;
  try{
    const a=ac(), n=a.createBufferSource(), buf=a.createBuffer(1, a.sampleRate*dur, a.sampleRate);
    const d=buf.getChannelData(0);
    for(let i=0;i<d.length;i++) d[i]=(Math.random()*2-1)*(1-i/d.length);
    n.buffer=buf;
    const f=a.createBiquadFilter(); f.type='lowpass'; f.frequency.value=low;
    const g=a.createGain(); g.gain.value=vol;
    n.connect(f).connect(g).connect(a.destination); n.start();
  }catch(e){ /* ignore */ }
}
export const sfx = {
  step(){ noise(0.05, 0.03, 900); },
  splash(){ noise(0.35, 0.16, 700); tone(220,0.3,'sine',0.06,-140); },
  key(){ tone(880,0.12,'triangle',0.14); setTimeout(()=>tone(1320,0.18,'triangle',0.14),70); },
  drain(){ tone(500,0.5,'sine',0.14,-380); noise(0.5,0.1,500); },
  alarm(){ tone(660,0.16,'square',0.07); setTimeout(()=>tone(660,0.16,'square',0.07),200); },
  unlock(){ [523,659,784,1046].forEach((f,i)=>setTimeout(()=>tone(f,0.22,'triangle',0.13),i*90)); },
  win(){ [392,523,659,784,1046,1318].forEach((f,i)=>setTimeout(()=>tone(f,0.3,'triangle',0.13),i*110)); },
  lose(){ tone(320,0.9,'sawtooth',0.08,-220); noise(0.9,0.14,400); },
  bump(){ tone(140,0.07,'square',0.05); },
};
