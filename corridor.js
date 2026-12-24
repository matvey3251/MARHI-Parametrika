/* FORMA | existing services. All dimensions in metres. The photo gives
   topology only. These are editable study envelopes, not surveyed points. */
(function(root){
 'use strict';
 const fields=[
  ['tray','Один лоток',100,600,250],
  ['gap','Между лотками',65,600,100],
  ['down','До низа светильника',200,1250,340],
  ['offset','Смещение оси по X',-850,850,0],
  ['margin','Запас для доступа',0,600,80],
  ['branch','Отвод от торца +Y',0,8000,1600]
 ];
 const clean=(v={})=>Object.fromEntries(fields.map(([key,,lo,hi,def])=>{
  const x=v?.[key];return [key,(Number.isFinite(x)?Math.max(lo,Math.min(hi,Math.round(x*1000))):def)/1000];
 }));
 const pack=r=>fields.map(([name])=>r[name]);
 function unpack(a){
  const r=clean(Object.fromEntries(fields.map(([key],i)=>[key,a[i]])));
  return pack(r).every((x,i)=>x===a[i])?r:null;
 }
 // Reserve the entire run, including support ends, access allowance and
 // half the upper plate. A branch value of zero disables the side run.
 function layout(r,q){
  const x=q.offset,half=q.tray+q.gap/2,guard=half+.035+q.margin+.06;
  const z=Math.max(-r.length/2+q.tray/2,r.length/2-Math.max(q.branch,q.tray/2));
  return {x,half,guard,z,lo:x-guard,hi:x+guard,side:q.tray/2+q.margin+.045,low:r.height-q.down};
 }
 function blocked(r,q,p){
  const a=layout(r,q);
  return p[0]>a.lo-1e-6&&p[0]<a.hi+1e-6?'лотков и света':
   q.branch&&p[0]>=a.hi&&Math.abs(p[2]-a.z)<a.side+1e-6?'бокового отвода':'';
 }
 function clearance(d){
  const high=Math.max(d.roof||0,...d.corners.map(p=>p[1]),...d.ends.map(p=>p[1]),...root.Suspension.braces(d).flat().map(p=>p[1]));
  return d.r.height-d.route.down-high;
 }
 function check(d){
  const q=d.route,a=layout(d.r,q);
  if(a.half+Math.abs(a.x)+.035>d.r.width/2)return 'Трасса выходит за стену. Уточните ширину и смещение.';
  if(clearance(d)<q.margin-1e-6)return 'Недостаточный просвет под трассой. Опустите раму или проверьте обмеры.';
  return '';
 }
 function boxes(r,q){
  const out=[],a=layout(r,q),x=a.x,end=r.length/2,h=r.height,y=a.low+.099;
  function box(key,x0,y0,z0,x1,y1,z1){
   if(x1>x0&&y1>y0&&z1>z0)out.push({key,lo:[x0,y0,z0],hi:[x1,y1,z1]});
  }
  for(const s of [-1,1]){
   const c=x+s*(q.tray+q.gap)*.5,b=c-q.tray/2,e=c+q.tray/2;
   box('tray',b,y,-end,e,y+.004,end);
   for(const side of [b,e-.004]){
    const split=q.branch&&s===1&&side===e-.004;
    box('rim',side,y+.004,-end,side+.004,y+.073,split?a.z-q.tray/2:end);
    if(split)box('rim',side,y+.004,a.z+q.tray/2,side+.004,y+.073,end);
   }
   for(const side of [b,e-.014])box('trim',side,y+.073,-end,side+.014,y+.078,end);
  }
  if(q.branch){
   const b=x+a.half,e=r.width/2;
   box('side',b,y,a.z-q.tray/2,e,y+.004,a.z+q.tray/2);
   for(const v of [a.z-q.tray/2,a.z+q.tray/2-.004])box('rim',b,y+.004,v,e,y+.076,v+.004);
  }
  // Existing trapezes and light housings are separate from the new suspension.
  const stations=Math.max(2,Math.round(r.length/1.6)),step=r.length/stations;
  for(let i=0;i<stations;i++){
   const z=-end+(i+.5)*step;
   box('strut',x-a.half-.035,y-.033,z-.021,x+a.half+.035,y,z+.021);
   for(const s of [-1,1]){
    const u=x+s*(a.half+.017);
    box('hanger',u-.006,y-.042,z-.006,u+.006,h,z+.006);
    box('trim',u-.016,h-.014,z-.016,u+.016,h,z+.016);
    box('trim',u-.012,y-.041,z-.012,u+.012,y-.033,z+.012);
   }
   box('strut',x-.016,y-.061,z-.016,x+.016,y-.032,z+.016);
   const v=Math.min(.59,step*.42);
   box('body',x-.031,a.low+.009,z-v,x+.031,y-.061,z+v);
   box('led',x-.026,a.low,z-v+.004,x+.026,a.low+.01,z+v-.004);
  }
  return out;
 }
 let last,cache;
 function mesh(r,q){
  const key=JSON.stringify([r.width,r.height,r.length,q]);if(key===last)return cache;
  cache=boxes(r,q).flatMap(b=>root.Suspension.box(b).map(f=>({...f,routePart:b.key,
   supportTone:b.key==='led'?'#fffae8':b.key==='strut'?'#535c65':'#96a4b1'})));
  last=key;return cache;
 }
 root.Corridor={fields,clean,pack,unpack,layout,blocked,check,clearance,boxes,mesh};
 if(typeof module!=='undefined')module.exports=root.Corridor;
})(globalThis);
