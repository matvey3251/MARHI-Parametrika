(function(root){
 'use strict';
 const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
 function pointSegment(p,a,b){const x=b[0]-a[0],y=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*x+(p[1]-a[1])*y)/(x*x+y*y||1)));const q=[a[0]+x*t,a[1]+y*t];return {d:dist(p,q),a:p,b:q};}
 function closest(a,b){let best={d:Infinity};for(const [p,q,reverse]of [[a,b,false],[b,a,true]])for(const v of p)for(let i=0;i<q.length;i++){const c=pointSegment(v,q[i],q[(i+1)%q.length]);if(c.d<best.d)best=reverse?{d:c.d,a:c.b,b:c.a}:c;}return best;}
 function sat(a,b){for(let axis=0;axis<2;axis++){const lo=Math.min(...b.map(p=>p[axis]))-Math.max(...a.map(p=>p[axis])),hi=Math.min(...a.map(p=>p[axis]))-Math.max(...b.map(p=>p[axis]));if(lo>0)return {gap:lo,n:axis?[0,1]:[1,0]};if(hi>0)return {gap:hi,n:axis?[0,-1]:[-1,0]};}let best={gap:-Infinity,n:[1,0]};for(const p of [a,b])for(let i=0;i<p.length;i++){const q=p[(i+1)%p.length],d=dist(p[i],q),n=[(q[1]-p[i][1])/d,(p[i][0]-q[0])/d],aa=a.map(v=>v[0]*n[0]+v[1]*n[1]),bb=b.map(v=>v[0]*n[0]+v[1]*n[1]),lo=Math.min(...bb)-Math.max(...aa),hi=Math.min(...aa)-Math.max(...bb);if(lo>best.gap)best={gap:lo,n};if(hi>best.gap)best={gap:hi,n:n.map(v=>-v)};}return best;}
 function neighbors(a,b){for(let i=0;i<a.length;i++)for(let j=0;j<b.length;j++){const p=a[i],q=a[(i+1)%a.length],r=b[j],s=b[(j+1)%b.length],dx=q[0]-p[0],dy=q[1]-p[1],len=Math.hypot(dx,dy);if(Math.abs(dx*(r[1]-p[1])-dy*(r[0]-p[0]))>1e-7*len||Math.abs(dx*(s[1]-p[1])-dy*(s[0]-p[0]))>1e-7*len)continue;const t=v=>((v[0]-p[0])*dx+(v[1]-p[1])*dy)/len; const lo=Math.max(0,Math.min(t(r),t(s))),hi=Math.min(len,Math.max(t(r),t(s)));if(hi-lo>.005)return [lo,hi,(lo+hi)/2].map(t=>[p[0]+dx/len*t,p[1]+dy/len*t]);}return false;}
 const bounds=p=>[Math.min(...p.map(v=>v[0])),Math.max(...p.map(v=>v[0])),Math.min(...p.map(v=>v[1])),Math.max(...p.map(v=>v[1]))];
 const overlap=(a,b)=>a[0]<b[1]&&a[1]>b[0]&&a[2]<b[3]&&a[3]>b[2];
 const transform=(poly,c,m)=>poly.map(p=>[m.x+(p[0]-c.p[0])*m.k,m.z+(p[1]-c.p[1])*m.k]);
 function prepare(cells){const pairs=[];for(let i=0;i<cells.length;i++)for(let j=i+1;j<cells.length;j++){const seam=neighbors(cells[i].tile,cells[j].tile);if(seam)pairs.push([i,j,seam]);}return {cells,pairs};}
 function inspect(base,moves,gap){const tiles=base.cells.map((c,i)=>transform(c.tile,c,moves[i])),polys=base.cells.map((c,i)=>transform(c.poly,c,moves[i]));const boxes=tiles.map(bounds);let penetration=0,maxGap=0,edgeError=0,minSize=Infinity;
  for(let i=0;i<tiles.length;i++){const p=polys[i],lengths=p.map((v,j)=>dist(v,p[(j+1)%p.length]));edgeError=Math.max(edgeError,Math.max(...lengths)-Math.min(...lengths));minSize=Math.min(minSize,...lengths);for(let j=0;j<i;j++)if(overlap(boxes[i],boxes[j]))penetration=Math.max(penetration,-sat(tiles[i],tiles[j]).gap);}
  for(const [i,j,seam]of base.pairs){const a=transform(seam,base.cells[i],moves[i]),b=transform(seam,base.cells[j],moves[j]);for(let k=0;k<a.length;k++)maxGap=Math.max(maxGap,Math.hypot(dist(a[k],b[k]),moves[i].y-moves[j].y)+(gap+.0006)*Math.max(moves[i].k,moves[j].k));}
  const limit=Math.max(.002,gap*1.5+.001);return {valid:penetration<1e-7&&edgeError<1e-7&&minSize>=.003&&maxGap<=limit+1e-7,penetration,maxGap,edgeError,limit,minSize};
 }
 function solve(base,s,freeWarp){const gap=s.gap/1000,limit=Math.max(.002,gap*1.5+.001),y=3.5-s.drop;
  const target=base.cells.map(c=>{const p=freeWarp([c.p[0],y,c.p[1]],s),lengths=c.tile.map((a,i)=>{const b=c.tile[(i+1)%c.tile.length],u=freeWarp([a[0],y,a[1]],s),v=freeWarp([b[0],y,b[1]],s);return Math.hypot(u[0]-v[0],u[2]-v[2])/dist(a,b);});return{x:p[0],z:p[2],y:p[1]-y,k:Math.max(.5,Math.min(1.5,lengths.reduce((a,b)=>a+b)/lengths.length))};});
  const moves=target.map(m=>({...m}));
  // Alternate convex non-overlap projections and short-seam projections.
  for(let iteration=0;iteration<16;iteration++){
   const tiles=base.cells.map((c,i)=>transform(c.tile,c,moves[i]));const boxes=tiles.map(bounds);let correction=0;
   for(let i=0;i<moves.length;i++)for(let j=0;j<i;j++){if(!overlap(boxes[i],boxes[j]))continue;const a=sat(tiles[j],tiles[i]);if(a.gap<0){const d=(-a.gap+1e-8)*.51;for(const [k,sign]of [[j,-1],[i,1]]){moves[k].x+=sign*a.n[0]*d;moves[k].z+=sign*a.n[1]*d;tiles[k]=transform(base.cells[k].tile,base.cells[k],moves[k]);boxes[k]=bounds(tiles[k]);}correction=Math.max(correction,d);}}
   const polys=base.cells.map((c,i)=>transform(c.poly,c,moves[i]));
   for(const [i,j]of base.pairs){const c=closest(polys[i],polys[j]),height=moves[j].y-moves[i].y,d=Math.hypot(c.d,height);if(d>limit*.97){const factor=(d-limit*.97)/d*.51,v=[c.b[0]-c.a[0],height,c.b[1]-c.a[1]];for(const [k,sign]of [[i,1],[j,-1]]){moves[k].x+=sign*v[0]*factor;moves[k].y+=sign*v[1]*factor;moves[k].z+=sign*v[2]*factor;}correction=Math.max(correction,d-limit*.97);}}
   if(correction<1e-8)break;
  }
  let report=inspect(base,moves,gap);
  if(!report.valid){
   const k=target.reduce((sum,m)=>sum+m.k,0)/target.length;
   const mean=target.reduce((a,m,i)=>[a[0]+m.x-base.cells[i].p[0]*k,a[1]+m.y,a[2]+m.z-base.cells[i].p[1]*k],[0,0,0]).map(v=>v/target.length);
   const safe=base.cells.map(c=>({x:c.p[0]*k+mean[0],z:c.p[1]*k+mean[2],y:mean[1],k}));
   let lo=0,hi=1,best=safe;
   if(inspect(base,safe,gap).valid){for(let n=0;n<9;n++){const t=(lo+hi)/2,trial=safe.map((a,i)=>Object.fromEntries(['x','z','y','k'].map(key=>[key,a[key]+(moves[i][key]-a[key])*t])));if(inspect(base,trial,gap).valid){lo=t;best=trial;}else hi=t;}moves.splice(0,moves.length,...best);report=inspect(base,moves,gap);}
  }
  // An inadmissible requested edit is rejected, never displayed as valid.
  if(moves.some(m=>y+m.y+(s.topExtra||0)>3.42||!Object.values(m).every(Number.isFinite)))report.valid=false;
  const residual=Math.max(0,...moves.map((m,i)=>Math.hypot(m.x-target[i].x,m.y-target[i].y,m.z-target[i].z)));
  return {moves,report:{...report,residual},target};
 }
 function owner(base,p){let best=-1,distance=Infinity;for(let i=0;i<base.cells.length;i++){const c=base.cells[i],poly=c.tile;let inside=true;for(let j=0;j<poly.length;j++){const a=poly[j],b=poly[(j+1)%poly.length];if((b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0])<-1e-8){inside=false;break;}}if(inside)return i;const d=dist(c.p,p);if(d<distance){distance=d;best=i;}}return best;}
 root.ConstrainedLayout={prepare,solve,inspect,transform,owner,sat,closest};if(typeof module!=='undefined')module.exports=root.ConstrainedLayout;
})(globalThis);
