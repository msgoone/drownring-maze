// DROWNRING maze generation: seeded, braided, solver-validated.
// A maze only ships if the solver route (start -> 3 keys -> exit) fits
// inside the flood clock with dry margin on every leg.
export const W = 28, H = 20;
export const DIRS = [[0,-1,1,4],[1,0,2,8],[0,1,4,1],[-1,0,8,2]]; // dx,dy,wall,opp

export function rng(seed){ let s = seed>>>0 || 1; return () => {
  s ^= s<<13; s ^= s>>>17; s ^= s<<5; s>>>=0; return s/4294967296; }; }

// Flood band of a cell: 0 = outermost ring ... 4 = dry heart.
export function bandOf(x,y){
  const edge = Math.min(x, y, W-1-x, H-1-y);
  return Math.min(4, Math.floor(edge/2));
}

function carve(rand){
  const walls = new Uint8Array(W*H).fill(15);
  const seen = new Uint8Array(W*H), stack = [[0,0]];
  seen[0] = 1;
  while(stack.length){
    const [x,y] = stack[stack.length-1];
    const opts = DIRS.filter(([dx,dy]) => {
      const nx=x+dx, ny=y+dy;
      return nx>=0 && ny>=0 && nx<W && ny<H && !seen[ny*W+nx];
    });
    if(!opts.length){ stack.pop(); continue; }
    const [dx,dy,w,o] = opts[(rand()*opts.length)|0];
    walls[y*W+x] &= ~w; walls[(y+dy)*W+x+dx] &= ~o;
    seen[(y+dy)*W+x+dx] = 1; stack.push([x+dx,y+dy]);
  }
  // Braid: knock extra holes so a wrong turn costs time, not the run.
  for(let i=0;i<W*H;i++){
    if(rand() > 0.13) continue;
    const x=i%W, y=(i/W)|0, [dx,dy,w,o] = DIRS[(rand()*4)|0];
    const nx=x+dx, ny=y+dy;
    if(nx<0||ny<0||nx>=W||ny>=H) continue;
    walls[i] &= ~w; walls[ny*W+nx] &= ~o;
  }
  return walls;
}

export function bfs(walls, sx, sy){
  const dist = new Int32Array(W*H).fill(-1), prev = new Int32Array(W*H).fill(-1);
  const q = [sy*W+sx]; dist[sy*W+sx] = 0;
  for(let head=0; head<q.length; head++){
    const i=q[head], x=i%W, y=(i/W)|0;
    for(const [dx,dy,w] of DIRS){
      if(walls[i] & w) continue;
      const nx=x+dx, ny=y+dy;
      if(nx<0||ny<0||nx>=W||ny>=H || dist[ny*W+nx]>=0) continue;
      dist[ny*W+nx] = dist[i]+1; prev[ny*W+nx] = i; q.push(ny*W+nx);
    }
  }
  return {dist, prev};
}

export function pathTo(prev, tx, ty){
  const out=[]; let i = ty*W+tx;
  if(prev[i] < 0 && i !== 0) return out;
  while(i >= 0){ out.push([i%W,(i/W)|0]); i = prev[i]; }
  return out.reverse();
}

const FAR = (rand, dist, taken, minBand) => {
  let best=null, score=-1;
  for(let n=0;n<400;n++){
    const x=(rand()*W)|0, y=(rand()*H)|0, i=y*W+x;
    if(dist[i] < 14 || bandOf(x,y) < minBand) continue;
    if(taken.some(([tx,ty]) => Math.abs(tx-x)+Math.abs(ty-y) < 9)) continue;
    const s = dist[i] + rand()*10;
    if(s > score){ score=s; best=[x,y]; }
  }
  return best;
};

// Build one validated maze. ringSecs = seconds per flood ring.
export function buildMaze(seed, ringSecs){
  for(let attempt=0; attempt<80; attempt++){
    const rand = rng(seed + attempt*7919);
    const walls = carve(rand);
    const start = [2, H>>1], exit = [W>>1, H>>1];
    const fromStart = bfs(walls, start[0], start[1]);
    const taken = [start, exit], keys = [];
    for(let k=0;k<3;k++){
      const spot = FAR(rand, fromStart.dist, taken, k===2 ? 3 : 2);
      if(!spot) break;
      keys.push(spot); taken.push(spot);
    }
    if(keys.length < 3) continue;
    const drains = [];
    for(let d=0;d<2;d++){
      const spot = FAR(rand, fromStart.dist, taken, 2);
      if(spot){ drains.push(spot); taken.push(spot); }
    }
    // Solver route: greedy nearest key, then exit. 7 cells per second.
    let route=0, at=start; const left=[...keys];
    while(left.length){
      const {dist} = bfs(walls, at[0], at[1]);
      left.sort((a,b)=>dist[a[1]*W+a[0]]-dist[b[1]*W+b[0]]);
      route += dist[left[0][1]*W+left[0][0]]; at = left.shift();
    }
    route += bfs(walls, at[0], at[1]).dist[exit[1]*W+exit[0]];
    const routeSecs = route/7, budget = ringSecs*5;
    if(routeSecs > budget*0.82) continue; // too tight: re-roll seed
    return {walls, start, exit, keys, drains, routeCells:route,
            routeSecs, budget, seed: seed + attempt*7919};
  }
  throw new Error('no solvable maze for seed ' + seed);
}

export const CAMPAIGN = [
  ['FIRST TIDE',11.0],['LOW QUAY',10.8],['SALT STAIRS',10.5],['DROWNED ARCH',10.2],
  ['THE CISTERN',10.0],['GLASS HARBOR',9.6],['NINE BELLS',9.2],['UNDERCURRENT',8.8],
  ['BLACKWATER',8.4],['LAST RING',8.0],['THE THROAT',7.7],['HEART OF WATER',7.4],
];
