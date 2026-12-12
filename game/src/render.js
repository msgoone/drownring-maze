// DROWNRING renderer: chunky readable maze, cyan flood vs dark dry stone,
// a big hooded runner, gold keys, a gate you can find at a glance.
import {W, H, bandOf} from './maze.js';

export const VIEW = {w:1280, h:720, mx:18, my:86, cell:31};
VIEW.mw = W*VIEW.cell; VIEW.mh = H*VIEW.cell; // 868 x 620
const INK='#0a0f22', DRY_A='#182040', DRY_B='#141a36', WALL='#f2e3bb',
      WATER='#00c8f0', WATER_DEEP='#0077c8', FOAM='#eaffff', AMBER='#ffb02e',
      GOLD='#ffd23e', GREEN='#2ee66b', RED='#ff4757', PAPER='#f5eedd', DIM='#93a4c8';

export function fmt(t){ t=Math.max(0,t); const m=(t/60)|0, s=t-m*60;
  return String(m).padStart(2,'0')+':'+s.toFixed(2).padStart(5,'0'); }

function rr(c,x,y,w,h,r){ c.beginPath(); c.roundRect(x,y,w,h,r); }
function pill(c,x,y,text,bg,fg,size=15){
  c.font='800 '+size+'px system-ui,sans-serif';
  const w=c.measureText(text).width+22;
  rr(c,x,y,w,size+13,8); c.fillStyle=bg; c.fill();
  c.fillStyle=fg; c.textBaseline='middle'; c.fillText(text,x+11,y+(size+13)/2+1);
  return w;
}

export function drawGame(c, g, now){
  c.fillStyle=INK; c.fillRect(0,0,VIEW.w,VIEW.h);
  drawTopBar(c,g);
  drawMaze(c,g,now);
  drawRail(c,g,now);
  if(g.banner && now < g.bannerUntil) drawBanner(c,g);
  if(g.state==='win' || g.state==='lose' || g.state==='pause') drawOverlay(c,g);
}

function drawTopBar(c,g){
  c.textBaseline='middle';
  c.font='900 34px system-ui,sans-serif'; c.fillStyle=AMBER;
  c.fillText('DROWNRING',18,30);
  c.font='700 14px system-ui,sans-serif'; c.fillStyle=DIM;
  c.fillText('The maze drowns one ring at a time. 3 keys open the center gate.',18,60);
  let x=430;
  const chips=[
    ['RING '+Math.min(5,g.floodedBands+1)+'/5', WATER],
    ['WATER '+g.waterPct+'%', WATER],
    ['KEYS '+g.keysHeld+'/3', GOLD],
    ['DRAINS '+g.drainsLeft, GREEN],
    ['TIME '+fmt(g.elapsed), PAPER],
    ['FLOOD ETA '+g.floodEta.toFixed(1)+'s', RED],
  ];
  for(const [t,col] of chips){
    c.font='800 17px system-ui,sans-serif';
    const w=c.measureText(t).width+24;
    rr(c,x,12,w,40,9); c.fillStyle='#131c3d'; c.fill();
    c.strokeStyle=col; c.lineWidth=2; c.stroke();
    c.fillStyle=col; c.fillText(t,x+12,33); x+=w+8;
  }
}

function cellXY(x,y){ return [VIEW.mx+x*VIEW.cell, VIEW.my+y*VIEW.cell]; }

function drawMaze(c,g,now){
  const {cell}=VIEW;
  rr(c,VIEW.mx-6,VIEW.my-6,VIEW.mw+12,VIEW.mh+12,12);
  c.fillStyle='#0d1430'; c.fill(); c.strokeStyle='#2b3a6e'; c.lineWidth=2; c.stroke();
  // Floors: flooded = bright cyan, next ring = pulsing ember warning, dry = dark stone.
  for(let y=0;y<H;y++) for(let x=0;x<W;x++){
    const [px,py]=cellXY(x,y), band=bandOf(x,y);
    if(band < g.floodedBands){
      c.fillStyle=(x+y)%2?'#00b4e8':'#00c8f0'; c.fillRect(px,py,cell,cell);
      if((x*3+y*7)%5===0){ // foam flecks drifting on the flood
        c.fillStyle='rgba(234,255,255,0.5)';
        c.beginPath(); c.arc(px+8+((x*13)%16),py+10+((y*11)%12),2.2,0,7); c.fill();
      }
    } else if(band === g.floodedBands && g.state==='play'){
      const pulse=0.5+0.5*Math.sin(now*6);
      c.fillStyle=(x+y)%2?'#2a1e3a':'#241a33'; c.fillRect(px,py,cell,cell);
      c.fillStyle='rgba(255,110,40,'+(0.16+0.14*pulse)+')';
      c.fillRect(px,py,cell,cell);
    } else {
      c.fillStyle=(x+y)%2?DRY_A:DRY_B; c.fillRect(px,py,cell,cell);
    }
  }
  // Foam edge where water meets dry land + animated wave ticks.
  c.strokeStyle=FOAM; c.lineWidth=4; c.lineCap='round';
  for(let y=0;y<H;y++) for(let x=0;x<W;x++){
    if(bandOf(x,y) !== g.floodedBands-1) continue;
    const [px,py]=cellXY(x,y);
    const wob=Math.sin(now*5+x*1.3+y)*2;
    c.beginPath();
    if(x+1<W && bandOf(x+1,y)>=g.floodedBands){ c.moveTo(px+cell,py+3+wob); c.lineTo(px+cell,py+cell-3+wob); }
    if(x>0 && bandOf(x-1,y)>=g.floodedBands){ c.moveTo(px,py+3-wob); c.lineTo(px,py+cell-3-wob); }
    if(y+1<H && bandOf(x,y+1)>=g.floodedBands){ c.moveTo(px+3+wob,py+cell); c.lineTo(px+cell-3+wob,py+cell); }
    if(y>0 && bandOf(x,y-1)>=g.floodedBands){ c.moveTo(px+3-wob,py); c.lineTo(px+cell-3-wob,py); }
    c.stroke();
  }
  // Click-path preview: amber dotted route the runner will follow.
  if(g.path.length){
    c.strokeStyle=AMBER; c.lineWidth=5; c.setLineDash([2,9]); c.lineCap='round';
    c.beginPath();
    c.moveTo(VIEW.mx+(g.px+0.5)*cell, VIEW.my+(g.py+0.5)*cell);
    for(const [x,y] of g.path) c.lineTo(VIEW.mx+(x+0.5)*cell, VIEW.my+(y+0.5)*cell);
    c.stroke(); c.setLineDash([]);
  }
  // Walls: thick cream strokes, readable shrunk to a thumbnail.
  for(const pass of [1]){
  c.strokeStyle='#f2e3bb'; c.lineWidth=4.5; c.lineCap='square';
  c.beginPath();
  for(let y=0;y<H;y++) for(let x=0;x<W;x++){
    if(bandOf(x,y)<g.floodedBands) continue;
    const w=g.maze.walls[y*W+x], [px,py]=cellXY(x,y);
    if(w&1){ c.moveTo(px,py); c.lineTo(px+cell,py); }
    if(w&8){ c.moveTo(px,py); c.lineTo(px,py+cell); }
    if(x===W-1 && (w&2)){ c.moveTo(px+cell,py); c.lineTo(px+cell,py+cell); }
    if(y===H-1 && (w&4)){ c.moveTo(px,py+cell); c.lineTo(px+cell,py+cell); }
  }
  c.stroke();
  }
  drawGate(c,g,now);
  g.maze.keys.forEach(([x,y],i)=>{ if(!g.keyTaken[i]) drawKey(c,x,y,i,now); });
  g.maze.drains.forEach(([x,y],i)=>{ if(!g.drainUsed[i]) drawDrain(c,x,y,now); });
  for(const p of g.particles){
    c.globalAlpha=Math.max(0,p.life); c.fillStyle=p.col;
    c.beginPath(); c.arc(p.x,p.y,p.r,0,7); c.fill(); c.globalAlpha=1;
  }
  drawRunner(c,g,now);
  // Ring warning label on the drowning edge.
  if(g.state==='play' && g.floodedBands<5){
    const label='RING '+(g.floodedBands+1)+' DROWNS IN '+g.ringIn.toFixed(1)+'s';
    pill(c, VIEW.mx+VIEW.mw/2-130, VIEW.my+8, label, RED, '#fff', 17);
  }
}

function drawGate(c,g,now){
  const [ex,ey]=g.maze.exit, [px,py]=cellXY(ex,ey), cell=VIEW.cell;
  const cx=px+cell/2, open=g.keysHeld>=3;
  const glow=c.createRadialGradient(cx,py+cell/2,4,cx,py+cell/2,52);
  glow.addColorStop(0, open?'rgba(46,230,107,0.55)':'rgba(255,210,62,0.4)');
  glow.addColorStop(1,'rgba(0,0,0,0)');
  c.fillStyle=glow; c.fillRect(cx-54,py-24,108,108);
  // Stone arch + door, bigger than one cell so the goal reads instantly.
  c.fillStyle='#8d99b8';
  rr(c,cx-21,py-14,42,cell+18,10); c.fill();
  c.fillStyle=open?GREEN:'#3a2c10';
  rr(c,cx-14,py-6,28,cell+8,8); c.fill();
  c.strokeStyle=open?'#baffd2':GOLD; c.lineWidth=3; c.stroke();
  if(!open){
    c.fillStyle=GOLD; c.beginPath(); c.arc(cx,py+cell/2,6,0,7); c.fill();
    c.fillRect(cx-2,py+cell/2,4,9);
  } else {
    c.fillStyle='#06351a'; c.font='900 20px system-ui'; c.textAlign='center';
    c.fillText('➜',cx,py+cell/2+1); c.textAlign='left';
  }
  pill(c,cx-44,py-cell-16, open?'EXIT OPEN':'EXIT '+g.keysHeld+'/3',
       open?GREEN:'#241a05', open?'#06351a':GOLD, 15);
}

function drawKey(c,x,y,i,now){
  const [px,py]=cellXY(x,y), cell=VIEW.cell;
  const cx=px+cell/2, cy=py+cell/2+Math.sin(now*4+i*2)*2.5;
  const glow=c.createRadialGradient(cx,cy,2,cx,cy,30);
  glow.addColorStop(0,'rgba(255,210,62,0.65)'); glow.addColorStop(1,'rgba(0,0,0,0)');
  c.fillStyle=glow; c.fillRect(cx-32,cy-32,64,64);
  c.strokeStyle=GOLD; c.lineWidth=5; c.lineCap='round';
  c.beginPath(); c.arc(cx-6,cy-4,7,0,7); c.stroke();
  c.beginPath(); c.moveTo(cx-1,cy+1); c.lineTo(cx+11,cy+11);
  c.moveTo(cx+6,cy+6); c.lineTo(cx+11,cy+3);
  c.moveTo(cx+10,cy+10); c.lineTo(cx+14,cy+6); c.stroke();
  pill(c,cx-24,py-20,'KEY '+(i+1),'#241a05',GOLD,12);
}

function drawDrain(c,x,y,now){
  const [px,py]=cellXY(x,y), cell=VIEW.cell, cx=px+cell/2, cy=py+cell/2;
  c.strokeStyle='#7fe9ff'; c.lineWidth=3.5;
  for(let r=11;r>2;r-=4){
    c.beginPath(); c.arc(cx,cy,r,now*3+r,now*3+r+4.2); c.stroke();
  }
  pill(c,cx-30,py-20,'DRAIN −1 RING','#04222e','#7fe9ff',11);
}

function drawRunner(c,g,now){
  const cell=VIEW.cell;
  c.save();
  const scx=VIEW.mx+(g.px+0.5)*cell, scy=VIEW.my+(g.py+0.5)*cell;
  c.translate(scx,scy); c.scale(1.4,1.4); c.translate(-scx,-scy);
  const cx=VIEW.mx+(g.px+0.5)*cell, cy=VIEW.my+(g.py+0.5)*cell;
  const run=g.moving?Math.sin(now*18):0, bob=g.moving?Math.abs(Math.sin(now*18))*3:Math.sin(now*3)*1;
  // Lantern glow + shadow
  const glow=c.createRadialGradient(cx,cy-6,4,cx,cy-6,58);
  glow.addColorStop(0,'rgba(255,190,70,0.5)'); glow.addColorStop(1,'rgba(0,0,0,0)');
  c.fillStyle=glow; c.fillRect(cx-60,cy-66,120,120);
  c.fillStyle='rgba(0,0,0,0.45)';
  c.beginPath(); c.ellipse(cx,cy+15,13,5,0,0,7); c.fill();
  // Legs mid-stride
  c.strokeStyle='#26304f'; c.lineWidth=6; c.lineCap='round';
  c.beginPath();
  c.moveTo(cx,cy+4-bob); c.lineTo(cx-7+run*8,cy+16);
  c.moveTo(cx,cy+4-bob); c.lineTo(cx+7-run*8,cy+16); c.stroke();
  // Amber cloak (the silhouette that must read at thumbnail size)
  c.fillStyle=AMBER;
  c.beginPath();
  c.moveTo(cx,cy-20-bob);
  c.quadraticCurveTo(cx+15,cy-8-bob,cx+11,cy+9-bob);
  c.quadraticCurveTo(cx,cy+3-bob,cx-11,cy+9-bob);
  c.quadraticCurveTo(cx-15,cy-8-bob,cx,cy-20-bob);
  c.fill();
  c.fillStyle='#e07b1f';
  c.beginPath(); c.moveTo(cx,cy-20-bob);
  c.quadraticCurveTo(cx+15,cy-8-bob,cx+11,cy+9-bob);
  c.quadraticCurveTo(cx+3,cy+2-bob,cx+2,cy-16-bob); c.fill();
  // Hood + face + red scarf streaming behind
  c.strokeStyle=RED; c.lineWidth=5;
  c.beginPath(); c.moveTo(cx-4,cy-13-bob);
  c.quadraticCurveTo(cx-18-g.face*4,cy-10-bob+run*2,cx-24-g.face*6,cy-4-bob-run*3); c.stroke();
  c.fillStyle='#f2c184'; c.beginPath(); c.arc(cx+g.face*2,cy-16-bob,7.5,0,7); c.fill();
  c.fillStyle='#c45f10';
  c.beginPath(); c.arc(cx+g.face*2,cy-18-bob,8.5,Math.PI*0.95,Math.PI*2.05); c.fill();
  c.fillStyle='#1c2440';
  c.beginPath(); c.arc(cx+g.face*5,cy-16-bob,1.6,0,7); c.fill();
  // Lantern in front hand + keys carried on the belt
  const lx=cx+g.face*15, ly=cy+2-bob+run*1.5;
  c.strokeStyle='#5b4322'; c.lineWidth=2.5;
  c.beginPath(); c.moveTo(cx+g.face*7,cy-4-bob); c.lineTo(lx,ly-7); c.stroke();
  c.fillStyle='#ffe9a8'; rr(c,lx-5,ly-7,10,13,3); c.fill();
  c.strokeStyle=GOLD; c.lineWidth=2; c.stroke();
  for(let i=0;i<g.keysHeld;i++){
    c.strokeStyle=GOLD; c.lineWidth=2.5;
    c.beginPath(); c.arc(cx-9+i*8,cy+10-bob,3,0,7); c.stroke();
  }
  pill(c,cx-26,cy-52,'YOU','#3a2403',AMBER,12);
  c.restore();
}

function drawRail(c,g,now){
  const x=902, w=360;
  rr(c,x,86,w,620,12); c.fillStyle='#101836'; c.fill();
  c.strokeStyle='#2b3a6e'; c.lineWidth=2; c.stroke();
  let y=104;
  c.font='900 19px system-ui'; c.fillStyle=PAPER; c.textBaseline='middle';
  c.fillText('OBJECTIVE — OUTRUN THE RINGS',x+16,y); y+=27;
  const rows=[
    ['🔑  KEYS  '+g.keysHeld+'/3'+(g.keysHeld>=3?'  ✓ GATE OPEN':''), GOLD],
    ['🌀  DRAINS LEFT  '+g.drainsLeft+'  (each −1 ring)', '#7fe9ff'],
    ['🚪  EXIT  '+(g.keysHeld>=3?'OPEN — RUN CENTER':'LOCKED AT CENTER'), GREEN],
    ['✓  SOLVER ROUTE  '+g.maze.routeCells+' cells / '+g.maze.routeSecs.toFixed(1)+'s', DIM],
  ];
  c.font='800 16px system-ui';
  for(const [t,col] of rows){ c.fillStyle=col; c.fillText(t,x+16,y); y+=24; }
  y+=2;
  // Living system: flood ETA vs your ETA, two bars racing.
  c.font='900 16px system-ui'; c.fillStyle=PAPER;
  c.fillText('FLOOD ETA vs YOUR ETA',x+16,y); y+=21;
  const bar=(label,secs,max,col)=>{
    c.font='800 14px system-ui'; c.fillStyle=col;
    c.fillText(label+'  '+secs.toFixed(1)+'s',x+16,y);
    rr(c,x+150,y-8,190,16,8); c.fillStyle='#1b2650'; c.fill();
    rr(c,x+150,y-8,Math.max(10,190*Math.min(1,secs/max)),16,8);
    c.fillStyle=col; c.fill(); y+=24;
  };
  bar('🌊 FLOOD', g.floodEta, 50, WATER);
  bar('🏃 YOU', g.yourEta, 50, AMBER);
  c.font='800 15px system-ui';
  c.fillStyle=g.yourEta<g.floodEta?GREEN:RED;
  c.fillText(g.yourEta<g.floodEta?'✓ YOU BEAT THE WATER BY '+(g.floodEta-g.yourEta).toFixed(1)+'s'
                                :'⚠ WATER WINS — FIND A DRAIN', x+16,y); y+=25;
  // Ring pips
  for(let i=0;i<5;i++){
    rr(c,x+16+i*68,y,58,26,8);
    c.fillStyle=i<g.floodedBands?WATER_DEEP:(i===g.floodedBands?RED:'#1b2650'); c.fill();
    c.font='900 14px system-ui'; c.fillStyle='#fff'; c.textAlign='center';
    c.fillText('R'+(i+1),x+45+i*68,y+14); c.textAlign='left';
  }
  y+=38;
  drawMinimap(c,g,x+16,y,328,108); y+=132;
  c.font='800 15px system-ui'; c.fillStyle=DIM;
  c.fillText('RUN — '+g.modeLabel,x+16,y); y+=23;
  c.fillStyle=PAPER; c.font='800 16px system-ui';
  c.fillText('MOVES '+g.moves+'   EXPLORED '+g.exploredPct+'%   BEST '+(g.best?fmt(g.best):'--:--'),x+16,y); y+=24;
  c.fillStyle=GOLD; c.font='800 14px system-ui';
  c.fillText('KEY SPLITS  '+g.splits.map((s,i)=>'K'+(i+1)+' '+fmt(s)).join('  '),x+16,y); y+=27;
  // Campaign ladder
  c.font='800 13px system-ui';
  g.campaignNames.forEach((name,i)=>{
    const bx=x+16+(i%3)*112, by=y+((i/3)|0)*29;
    rr(c,bx,by,104,25,7);
    c.fillStyle=i===g.level?AMBER:'#1b2650'; c.fill();
    c.fillStyle=i===g.level?'#241a05':DIM;
    c.fillText(String(i+1).padStart(2,'0')+' '+name.slice(0,9),bx+8,by+14);
  });
  y+=4*29+4;
  c.font='700 13px system-ui'; c.fillStyle=DIM;
  c.fillText('WASD run · click path+ETA · P pause · R restart',x+16,y);
}

function drawMinimap(c,g,x,y,w,h){
  c.font='900 15px system-ui'; c.fillStyle=PAPER;
  c.fillText('MAP — EXPLORED '+g.exploredPct+'% · FLOOD '+g.waterPct+'%',x,y-4);
  const cw=w/W, ch=h/H;
  rr(c,x,y+6,w,h,8); c.fillStyle='#070c20'; c.fill();
  for(let cy=0;cy<H;cy++) for(let cx=0;cx<W;cx++){
    const i=cy*W+cx;
    if(bandOf(cx,cy)<g.floodedBands) c.fillStyle=WATER_DEEP;
    else if(g.explored[i]) c.fillStyle='#3d4c86';
    else continue;
    c.fillRect(x+cx*cw,y+6+cy*ch,cw-0.5,ch-0.5);
  }
  const dot=(cx,cy,col,r)=>{ c.fillStyle=col; c.beginPath();
    c.arc(x+(cx+0.5)*cw,y+6+(cy+0.5)*ch,r,0,7); c.fill(); };
  g.maze.keys.forEach(([kx,ky],i)=>{ if(!g.keyTaken[i]) dot(kx,ky,GOLD,5); });
  dot(g.maze.exit[0],g.maze.exit[1],GREEN,6);
  dot(Math.round(g.px),Math.round(g.py),AMBER,6);
  c.strokeStyle='#2b3a6e'; rr(c,x,y+6,w,h,8); c.stroke();
}

function drawBanner(c,g){
  c.font='900 30px system-ui';
  const w=c.measureText(g.banner).width+44;
  const x=VIEW.mx+(VIEW.mw-w)/2, y=VIEW.my+VIEW.mh-58;
  rr(c,x,y,w,46,12); c.fillStyle='rgba(10,10,26,0.88)'; c.fill();
  c.strokeStyle=g.bannerCol||AMBER; c.lineWidth=3; c.stroke();
  c.fillStyle=g.bannerCol||AMBER; c.textAlign='center'; c.textBaseline='middle';
  c.fillText(g.banner,VIEW.mx+VIEW.mw/2,y+24); c.textAlign='left';
}

function drawOverlay(c,g){
  const x=VIEW.mx+150,y=VIEW.my+120,w=VIEW.mw-300,h=380;
  rr(c,x,y,w,h,18); c.fillStyle='rgba(8,12,30,0.93)'; c.fill();
  c.strokeStyle=g.state==='win'?GREEN:(g.state==='lose'?RED:AMBER); c.lineWidth=4; c.stroke();
  c.textAlign='center'; c.textBaseline='middle';
  c.font='900 52px system-ui';
  c.fillStyle=g.state==='win'?GREEN:(g.state==='lose'?RED:AMBER);
  c.fillText(g.state==='win'?'ESCAPED — RANK '+g.rank
             :g.state==='lose'?'DROWNED — RING '+Math.min(5,g.floodedBands+1)
             :'PAUSED', VIEW.mx+VIEW.mw/2, y+62);
  c.font='700 19px system-ui'; c.fillStyle=PAPER;
  c.fillText(g.state==='win'?'Out with '+fmt(Math.max(0,g.budget-g.elapsed))+' of dry ring to spare.'
             :g.state==='lose'?'The water took the maze at '+fmt(g.elapsed)+'.'
             :'The rings wait for no one. (They do. Just this once.)',
             VIEW.mx+VIEW.mw/2, y+112);
  const rows=[['TIME',fmt(g.elapsed)],['BEST',g.best?fmt(g.best):'--'],
    ['MOVES',g.moves],['KEYS',g.keysHeld+'/3'],['DRAINS USED',g.drainsUsed],
    ['WATER',g.waterPct+'% of '+(W*H)+' cells'],
    ['SOLVER ROUTE',g.maze.routeCells+' cells / '+g.maze.routeSecs.toFixed(1)+'s']];
  c.font='800 18px system-ui';
  rows.forEach(([k,v],i)=>{
    c.textAlign='left'; c.fillStyle=DIM; c.fillText(k,x+70,y+148+i*25);
    c.textAlign='right'; c.fillStyle=PAPER; c.fillText(String(v),x+w-70,y+148+i*25);
  });
  c.textAlign='center'; c.font='900 18px system-ui'; c.fillStyle=AMBER;
  c.fillText(g.state==='pause'?'P resume · R restart':'ENTER next maze · R retry · pick a maze →',
             VIEW.mx+VIEW.mw/2, y+h-24);
  c.textAlign='left';
}
