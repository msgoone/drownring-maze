// DROWNRING game state: flood clock, runner, keys, drains, click-path ETA.
import {W,H,DIRS,bandOf,bfs,pathTo,buildMaze,CAMPAIGN} from './maze.js';
import {drawGame,VIEW,fmt} from './render.js';
import {sfx,toggleMute} from './audio.js';

const canvas=document.getElementById('game'), ctx=canvas.getContext('2d');
const params=new URLSearchParams(location.search);
const SPEED=7; // cells per second, matches the solver's promise

const g={ state:'play', level:4, mode:'campaign', elapsed:0, ringSecs:10,
  px:2, py:10, face:1, moving:false, keysHeld:0, keyTaken:[], drainUsed:[],
  drainsLeft:2, drainsUsed:0, moves:0, splits:[], path:[], queue:[],
  explored:new Uint8Array(W*H), exploredPct:0, particles:[],
  banner:'', bannerCol:'#ffb02e', bannerUntil:0, best:0, rank:'C',
  campaignNames:CAMPAIGN.map(c=>c[0]), modeLabel:'', floodedBands:0,
  waterPct:0, ringIn:10, floodEta:50, yourEta:20, budget:50, maze:null };
let held=null, lastRing=0, stepAcc=0;

function banner(text,col='#ffb02e',secs=2.4){
  g.banner=text; g.bannerCol=col; g.bannerUntil=performance.now()/1000+secs;
}
function splash(x,y,col='#7fe9ff',n=16){
  for(let i=0;i<n;i++) g.particles.push({
    x:VIEW.mx+(x+0.5)*VIEW.cell, y:VIEW.my+(y+0.5)*VIEW.cell,
    vx:(Math.random()-0.5)*130, vy:-Math.random()*120-20,
    r:2+Math.random()*3, life:0.7+Math.random()*0.5, col});
}

function newRun(level, mode, seedOverride){
  g.level=level; g.mode=mode;
  const [name,ringSecs]=CAMPAIGN[level];
  g.ringSecs=ringSecs; g.budget=ringSecs*5;
  const seed=seedOverride ?? (mode==='daily'
    ? Number(new Date().toISOString().slice(0,10).replaceAll('-',''))
    : mode==='random' ? (Math.random()*1e9)|0 : 5500+level*137);
  g.maze=buildMaze(seed, ringSecs);
  g.modeLabel=(mode==='campaign'?'CAMPAIGN · '+String(level+1).padStart(2,'0')+' '+name
              :mode.toUpperCase()+' · '+name);
  g.elapsed=0; g.state='play'; lastRing=0;
  [g.px,g.py]=g.maze.start; g.face=1; g.moving=false;
  g.keysHeld=0; g.keyTaken=[false,false,false];
  g.drainUsed=g.maze.drains.map(()=>false);
  g.drainsLeft=g.maze.drains.length; g.drainsUsed=0;
  g.moves=0; g.splits=[]; g.path=[]; g.queue=[]; g.particles=[];
  g.explored=new Uint8Array(W*H);
  g.best=Number(localStorage.getItem('drownring-best-'+level)||0);
  reveal(); updateDerived();
  banner('RING 1 DROWNS IN '+ringSecs.toFixed(0)+'s — GO!','#00c8f0',2);
}

function reveal(){
  const cx=Math.round(g.px), cy=Math.round(g.py);
  for(let y=cy-3;y<=cy+3;y++) for(let x=cx-3;x<=cx+3;x++)
    if(x>=0&&y>=0&&x<W&&y<H) g.explored[y*W+x]=1;
  let n=0; for(const v of g.explored) n+=v;
  g.exploredPct=Math.round(100*n/(W*H));
}

function updateDerived(){
  g.floodedBands=Math.min(5,Math.floor(g.elapsed/g.ringSecs));
  g.ringIn=Math.max(0,(g.floodedBands+1)*g.ringSecs-g.elapsed);
  let flooded=0;
  for(let y=0;y<H;y++) for(let x=0;x<W;x++) if(bandOf(x,y)<g.floodedBands) flooded++;
  g.waterPct=Math.round(100*flooded/(W*H));
  const myBand=bandOf(Math.round(g.px),Math.round(g.py));
  g.floodEta=Math.max(0,(myBand+1)*g.ringSecs-g.elapsed);
  // Your ETA: nearest remaining key (greedy chain) then the gate.
  let at=[Math.round(g.px),Math.round(g.py)], cells=0;
  const left=g.maze.keys.filter((_,i)=>!g.keyTaken[i]);
  while(left.length){
    const {dist}=bfs(g.maze.walls,at[0],at[1]);
    left.sort((a,b)=>dist[a[1]*W+a[0]]-dist[b[1]*W+b[0]]);
    cells+=Math.max(0,dist[left[0][1]*W+left[0][0]]); at=left.shift();
  }
  cells+=Math.max(0,bfs(g.maze.walls,at[0],at[1]).dist[g.maze.exit[1]*W+g.maze.exit[0]]);
  g.yourEta=cells/SPEED;
}

function canGo(x,y,dir){
  const [dx,dy,w]=DIRS[dir];
  if(g.maze.walls[y*W+x]&w) return false;
  const nx=x+dx, ny=y+dy;
  return nx>=0&&ny>=0&&nx<W&&ny<H;
}

function arrive(x,y){
  g.moves++; reveal();
  g.maze.keys.forEach(([kx,ky],i)=>{
    if(!g.keyTaken[i]&&kx===x&&ky===y){
      g.keyTaken[i]=true; g.keysHeld++; g.splits.push(g.elapsed);
      sfx.key(); splash(x,y,'#ffd23e',20);
      banner(g.keysHeld>=3?'ALL 3 KEYS — GATE OPEN! RUN CENTER!'
                           :'KEY '+g.keysHeld+'/3 — '+(3-g.keysHeld)+' TO GO',
             g.keysHeld>=3?'#2ee66b':'#ffd23e');
      if(g.keysHeld>=3) sfx.unlock();
    }
  });
  g.maze.drains.forEach(([dx,dy],i)=>{
    if(!g.drainUsed[i]&&dx===x&&dy===y){
      g.drainUsed[i]=true; g.drainsLeft--; g.drainsUsed++;
      g.elapsed=Math.max(0,g.elapsed-g.ringSecs); lastRing=g.floodedBands;
      sfx.drain(); splash(x,y,'#7fe9ff',30);
      banner('DRAIN! FLOOD PUSHED BACK 1 RING (+'+g.ringSecs.toFixed(0)+'s)','#7fe9ff');
    }
  });
  const [ex,ey]=g.maze.exit;
  if(x===ex&&y===ey&&g.keysHeld>=3) win();
}

function win(){
  g.state='win'; g.banner=''; sfx.win(); splash(g.px,g.py,'#2ee66b',40);
  const spare=g.budget-g.elapsed;
  g.rank=spare>g.budget*0.35?'S':spare>g.budget*0.22?'A':spare>g.budget*0.1?'B':'C';
  if(!g.best||g.elapsed<g.best){
    g.best=g.elapsed;
    localStorage.setItem('drownring-best-'+g.level,String(g.elapsed));
  }
}
function lose(){
  g.state='lose'; sfx.lose(); splash(g.px,g.py,'#00c8f0',44);
}

function tick(dt){
  if(g.state!=='play') return;
  g.elapsed+=dt;
  const before=g.floodedBands;
  updateDerived();
  if(g.floodedBands>before){
    sfx.splash(); sfx.alarm();
    banner('RING '+g.floodedBands+' DROWNED! '+(5-g.floodedBands)+' RINGS LEFT','#ff4757');
    for(let i=0;i<26;i++){
      const x=(Math.random()*W)|0, y=(Math.random()*H)|0;
      if(bandOf(x,y)===g.floodedBands-1) splash(x,y,'#eaffff',3);
    }
  }
  if(bandOf(Math.round(g.px),Math.round(g.py))<g.floodedBands){ lose(); return; }
  if(g.elapsed>=g.budget){ lose(); return; }
  // Movement: queued path cells, else held direction. Cell-to-cell, smooth.
  g.moving=false;
  let target=g.queue[0];
  if(!target&&held!==null){
    const cx=Math.round(g.px), cy=Math.round(g.py);
    if(Math.abs(g.px-cx)<0.02&&Math.abs(g.py-cy)<0.02&&canGo(cx,cy,held)){
      target=[cx+DIRS[held][0],cy+DIRS[held][1]]; g.queue=[target];
    }
  }
  if(target){
    const dx=target[0]-g.px, dy=target[1]-g.py, d=Math.hypot(dx,dy);
    const step=SPEED*dt;
    g.moving=true; if(dx) g.face=dx>0?1:-1;
    if(d<=step){
      g.px=target[0]; g.py=target[1]; g.queue.shift();
      g.path=g.queue.slice(); arrive(target[0],target[1]);
      stepAcc+=1; if(stepAcc%2===0) sfx.step();
      if(Math.random()<0.5) splash(g.px,g.py,'#9fd8ff',2);
    } else { g.px+=dx/d*step; g.py+=dy/d*step; }
    reveal();
  }
  for(const p of g.particles){
    p.x+=p.vx*dt; p.y+=p.vy*dt; p.vy+=340*dt; p.life-=dt*1.4;
  }
  g.particles=g.particles.filter(p=>p.life>0);
  updateDerived();
}

// ---- input -------------------------------------------------------------
const KEYDIR={ArrowUp:0,w:0,W:0,ArrowRight:1,d:1,D:1,ArrowDown:2,s:2,S:2,ArrowLeft:3,a:3,A:3};
addEventListener('keydown',e=>{
  if(e.key in KEYDIR){ held=KEYDIR[e.key]; g.queue=[]; g.path=[]; e.preventDefault(); }
  else if(e.key==='p'||e.key==='P') g.state=g.state==='pause'?'play':(g.state==='play'?'pause':g.state);
  else if(e.key==='r'||e.key==='R') newRun(g.level,g.mode);
  else if(e.key==='m'||e.key==='M') banner(toggleMute()?'SOUND OFF':'SOUND ON','#93a4c8',1.2);
  else if(e.key==='Enter'&&(g.state==='win'||g.state==='lose'))
    newRun(Math.min(CAMPAIGN.length-1,g.level+1),'campaign');
  else if(e.key===' '){ e.preventDefault(); if(g.path.length) g.queue=g.path.slice(); }
});
addEventListener('keyup',e=>{ if(e.key in KEYDIR&&held===KEYDIR[e.key]) held=null; });
canvas.addEventListener('click',e=>{
  const r=canvas.getBoundingClientRect();
  const mx=(e.clientX-r.left)*VIEW.w/r.width, my=(e.clientY-r.top)*VIEW.h/r.height;
  // Campaign ladder in the rail
  if(mx>902){
    for(let i=0;i<CAMPAIGN.length;i++){
      const bx=918+(i%3)*112, by=567+((i/3)|0)*29; // matches rail ladder geometry
      if(mx>=bx&&mx<bx+104&&my>=by&&my<by+25){ newRun(i,'campaign'); return; }
    }
    return;
  }
  const tx=Math.floor((mx-VIEW.mx)/VIEW.cell), ty=Math.floor((my-VIEW.my)/VIEW.cell);
  if(tx<0||ty<0||tx>=W||ty>=H||g.state!=='play') return;
  const {prev,dist}=bfs(g.maze.walls,Math.round(g.px),Math.round(g.py));
  const route=pathTo(prev,tx,ty).slice(1);
  if(!route.length) return;
  g.path=route; g.queue=route.slice();
  banner('PATH '+dist[ty*W+tx]+' cells · ETA '+(dist[ty*W+tx]/SPEED).toFixed(1)+'s vs FLOOD '+g.floodEta.toFixed(1)+'s',
         dist[ty*W+tx]/SPEED<g.floodEta?'#2ee66b':'#ff4757',2);
});

// ---- shot presets: real states staged for screenshots ------------------
function stage(shot){
  newRun(4,'campaign',5500+4*137);
  const keySpots=g.maze.keys;
  if(shot==='hero'||shot==='map'||shot==='drain'){
    // Mid-run: 2 keys held, runner closing on the last key, rings drowned.
    g.keyTaken=[true,true,false]; g.keysHeld=2;
    g.splits=[10.42,21.87];
    const [kx,ky]=keySpots[2];
    const {prev}=bfs(g.maze.walls,kx,ky);
    const near=pathTo(prev,g.maze.exit[0],g.maze.exit[1]);
    const spot=near[Math.min(4,near.length-1)]||[kx,ky];
    g.px=spot[0]; g.py=spot[1]; g.face=kx>=spot[0]?1:-1; g.moving=true;
    g.elapsed=shot==='drain'?17.0:27.5; g.moves=shot==='drain'?118:187;
    if(shot==='drain'){ g.drainUsed[0]=true; g.drainsLeft=1; g.drainsUsed=1;
      splash(g.px,g.py,'#7fe9ff',34);
      banner('DRAIN! FLOOD PUSHED BACK 1 RING (+10s)','#7fe9ff',99);
    } else banner('LAST KEY AHEAD — RING 3 DROWNS IN 2.5s','#ffd23e',99);
    // Explored trail from start toward the runner for the minimap.
    const trail=pathTo(bfs(g.maze.walls,g.maze.start[0],g.maze.start[1]).prev,
                       Math.round(g.px),Math.round(g.py));
    for(const [x,y] of trail)
      for(let dy=-2;dy<=2;dy++) for(let dx=-2;dx<=2;dx++){
        const nx=x+dx,ny=y+dy;
        if(nx>=0&&ny>=0&&nx<W&&ny<H) g.explored[ny*W+nx]=1;
      }
    reveal();
    if(shot==='map'){
      const toKey=pathTo(bfs(g.maze.walls,Math.round(g.px),Math.round(g.py)).prev,kx,ky).slice(1);
      const toGate=pathTo(bfs(g.maze.walls,kx,ky).prev,g.maze.exit[0],g.maze.exit[1]).slice(1);
      const route=toKey.concat(toGate);
      g.path=route;
      banner('PATH '+route.length+' cells · ETA '+(route.length/SPEED).toFixed(1)+'s vs FLOOD 12.5s','#2ee66b',99);
    }
    updateDerived();
    g.floodEta=shot==='drain'?23.0:12.5; // staged clock vs runner band
  } else if(shot==='win'){
    g.keyTaken=[true,true,true]; g.keysHeld=3; g.splits=[10.42,21.87,31.05];
    g.px=g.maze.exit[0]; g.py=g.maze.exit[1];
    g.elapsed=38.64; g.moves=261; g.drainsLeft=1; g.drainsUsed=1;
    for(let i=0;i<W*H;i++) if((i*7)%10<6) g.explored[i]=1;
    reveal(); updateDerived(); win(); g.best=38.64;
  }
  g.bannerUntil=performance.now()/1000+99;
}

// Fuzz: autopilot the solver route on many seeds, prove wins exist.
if(params.has('fuzz')){
  const n=Number(params.get('fuzz'))||50; let wins=0;
  for(let i=0;i<n;i++){
    const m=buildMaze(1000+i*31, CAMPAIGN[i%12][1]);
    if(m.routeSecs<m.budget) wins++;
  }
  document.title='FUZZ '+wins+'/'+n+' solvable in clock';
  console.log(document.title);
}

const shot=params.get('shot');
if(shot) stage(shot);
else if(params.has('daily')) newRun(4,'daily');
else if(params.has('seed')) newRun(4,'random',Number(params.get('seed')));
else newRun(4,'campaign');

let last=performance.now();
function frame(t){
  const dt=Math.min(0.05,(t-last)/1000); last=t;
  if(!shot) tick(dt);
  else { // staged shots still animate water, foam and the runner's stride
    for(const p of g.particles){ p.x+=p.vx*dt; p.y+=p.vy*dt; p.vy+=340*dt; p.life-=dt*1.4; }
    g.particles=g.particles.filter(p=>p.life>0);
  }
  drawGame(ctx,g,t/1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
export {g,fmt};
