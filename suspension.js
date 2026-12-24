/* Shared between the studio and the self-contained detail view. Metres, Y up. */
(function(root){
 'use strict';
 const R=root.RoomModel||(typeof require==='function'&&require('./room-model.js'));
 const E=root.CeilingEdit||(typeof require==='function'&&require('./ceiling-edit-geometry.js'));
 const fixed=p=>Object.assign(p.slice(),{room:true});
 function snapshot(s,recess=false){
  const r=R.clean(s.room),span=E.support(s).span;
  const corners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,z])=>E.warp([x*s.width/2,3.5-s.drop,z*s.length/2],s));
  return {r,span,recess,corners,ends:E.cables(s).map(c=>E.warp(c.lower,s))};
 }
 function nodes(data){
  const {r,span,ends}=data;
  return R.supportParts(r,span).filter(p=>p.key==='joint').map(({id,lo,hi,row})=>{
   const x=(lo[0]+hi[0])/2,z=(lo[2]+hi[2])/2;
   const lower=ends[id],upper=[x,3.5,z],top=[x,r.height,z];
   const offset=Math.hypot(lower[0]-x,lower[2]-z),rise=upper[1]-lower[1];
   const length=Math.hypot(rise,offset),angle=Math.atan2(offset,rise)*180/Math.PI;
   return {id,row,top,upper,lower,offset,rise,length,angle,outside:Math.abs(z)+.055>r.length/2};
  });
 }
 // Only model dimensions and end coordinates travel with the link. No storage dependency.
 function encode(d){
  return [1,+d.recess,d.r.width,d.r.length,d.r.height,d.span,...d.corners.flat(),...d.ends.flat()].map(n=>Number(n.toFixed(9))).join(',');
 }
 function decode(hash){
  if(!hash||hash.length>1000||!/^[0-9.,-]+$/.test(hash))return null;
  const parts=hash.split(',');
  if(parts.length!==36||parts.some(v=>!v||!Number.isFinite(+v)||Math.abs(+v)>50))return null;
  const [version,variant,width,length,height,span,...a]=parts.map(Number);
  if(version!==1||![0,1].includes(variant)||width<3.6||width>8||length<10||length>24||height<3.8||height>6||span<1||span>50)return null;
  const p=Array.from({length:10},(_,i)=>a.slice(i*3,i*3+3));
  if(p.some(v=>v[1]>=3.5||v[1]<0))return null;
  const corners=p.slice(0,4),ends=p.slice(4);
  // A link may only describe end points actually on the two longitudinal edges.
  for(const [id,b] of ends.entries()){
   const c=corners[id%2],e=corners[3-id%2],d=e.map((v,i)=>v-c[i]),l=Math.hypot(...d);
   if(l<1e-6)return null;
   const t=d.reduce((s,v,i)=>s+v*(b[i]-c[i]),0)/(l*l);
   if(t<-.00001||t>1.00001||b.some((v,i)=>Math.abs(v-c[i]-d[i]*t)>.00001))return null;
  }
  return {r:R.clean({designVersion:2,width,length,height}),span,recess:!!variant,corners,ends};
 }
 function href(id,data,part='top'){
  return 'suspension.html?node=T'+(id+1)+'&view='+part+'#'+encode(data)+(data.take?'~'+encodeURIComponent(JSON.stringify(data.take)):'');
 }
 function box({lo,hi,key}){
  const pts=Array.from({length:8},(_,i)=>fixed(lo.map((v,j)=>i&(1<<j)?hi[j]:v)));
  return [[0,2,3,1],[4,5,7,6],[0,1,5,4],[2,6,7,3],[0,4,6,2],[1,3,7,5]].map((ids,i)=>({
    v:ids.map(n=>pts[n]),kind:3,supportTone:({
     joint:['#c67a32','#f3ac54','#ffd390'],beam:['#8298b2','#adbed0','#dae4ef'],
     rod:['#354d6f','#57779f','#a8bfd8']
    }[key]||['#415d84','#6c89ab','#8faac8'])[i>>1]
  }));
 }
 root.Suspension={snapshot,nodes,encode,decode,href,box,fixed};
 if(typeof module!=='undefined')module.exports=root.Suspension;
})(globalThis);
