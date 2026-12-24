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
  ['branch','Отвод от торца +Y',0,8000,1600],
  ['pitch','Шаг траверс',400,4000,1500],
  ['phase','Сдвиг ряда по Y',-2000,2000,0]
 ];
 const clean=(v={})=>({traverse:v?.traverse!==false,...Object.fromEntries(fields.map(([key,,lo,hi,def])=>{
  const x=v?.[key];return [key,(Number.isFinite(x)?Math.max(lo,Math.min(hi,Math.round(x*1000))):def)/1000];
 }))});
 const pack=r=>fields.slice(0,6).map(([name])=>r[name]);
 function unpack(a){
  const r=clean(Object.fromEntries(fields.map(([key],i)=>[key,a[i]])));
  return pack(r).every((x,i)=>x===a[i])?{...r,traverse:false}:null;
 }
 // Reserve the entire run, including support ends, access allowance and
 // half the upper plate. A branch value of zero disables the side run.
 function layout(r,q){
  const x=q.offset,half=q.tray+q.gap/2,guard=half+.035+q.margin+.06;
  const z=Math.max(-r.length/2+q.tray/2,r.length/2-Math.max(q.branch,q.tray/2));
  return {x,half,guard,z,lo:x-guard,hi:x+guard,side:q.tray/2+q.margin+.045,low:r.height-q.down};
 }
 // Coordinates are shared by the rendered steelwork, the drag tool and the solver.
 function stations(r,q){
  const end=r.length/2-.055,out=[],step=q.pitch;
  if(!(step>=.4&&step<=4))return out;
  for(let i=Math.ceil((-end-q.phase)/step);i*step+q.phase<=end+1e-8;i++){
   out.push({id:out.length+1,z:Math.round((q.phase+i*step)*1000)/1000});
  }
  return out;
 }
 function seats(r,q){
  const a=layout(r,q);
  return {...a,inner:Math.max(.08,.056+q.margin),outer:a.half-.04,y:a.low+.066,rows:stations(r,q)};
 }
 function station(r,q,p){
  const a=seats(r,q),x=Math.abs(p[0]-a.x);
  return x<a.inner-1e-6||x>a.outer+1e-6?null:a.rows.find(row=>Math.abs(p[2]-row.z)<1e-6);
 }
 // Invert the deformed frame in plan. Reject solutions off the actual frame.
 function local(c,x,z,type){
  let u=.5,v=.5;
  for(let i=0;i<9;i++){
   const p=root.Suspension.at(c,u,v),dx=x-p[0],dz=z-p[2];
   if(Math.hypot(dx,dz)<1e-10){
    if(Math.min(u,1-u,v,1-v)<-1e-8)return null;
    const t=a=>Math.min(1,Math.max(0,+a.toFixed(9)));
    return [t(u),t(v),type];
   }
   const du=j=>(1-v)*(c[1][j]-c[0][j])+v*(c[2][j]-c[3][j]);
   const dv=j=>(1-u)*(c[3][j]-c[0][j])+u*(c[2][j]-c[1][j]);
   const det=du(0)*dv(2)-du(2)*dv(0);
   if(Math.abs(det)<1e-8)return null;
   const a=(dx*dv(2)-dz*dv(0))/det,b=(dz*du(0)-dx*du(2))/det;
   u+=a;v+=b;
  }
  return null;
 }
 function snap(d,point,side=0,a=seats(d.r,d.route)){
  const [u,v,type]=point,[x,,z]=root.Suspension.at(d.corners,u,v);
  if(a.outer<a.inner)return point;
  const dir=side||(x>=a.x?1:-1);
  const offset=Math.min(a.outer,Math.max(a.inner,Math.abs(x-a.x)));
  const rows=a.rows.slice().sort((i,j)=>Math.abs(i.z-z)-Math.abs(j.z-z));
  for(const row of rows){
   const p=local(d.corners,a.x+dir*offset,row.z,type);
   if(p)return p;
  }
  return point;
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
  if(q.traverse&&seats(d.r,q).inner>seats(d.r,q).outer)return 'На траверсе нет места между светильником и тягами с заданным запасом. Проверьте обмеры.';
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
  // Assumed downward-facing channel, 42 x 33 with an 18 mm opening.
  for(const {z} of stations(r,q)){
   const beam=(y0,y1,z0,z1)=>box('strut',x-a.half-.035,y+y0,z+z0,x+a.half+.035,y+y1,z+z1);
   beam(-.003,0,-.021,.021);
   beam(-.030,-.003,-.021,-.018);beam(-.030,-.003,.018,.021);
   beam(-.033,-.030,-.021,-.009);beam(-.033,-.030,.009,.021);
   for(const s of [-1,1]){
    const u=x+s*(a.half+.017);
    box('hanger',u-.006,y-.042,z-.006,u+.006,h,z+.006);
    box('trim',u-.016,h-.014,z-.016,u+.016,h,z+.016);
    box('trim',u-.012,y-.041,z-.012,u+.012,y-.033,z+.012);
   }
   box('trim',x-.016,y-.061,z-.016,x+.016,y-.032,z+.016);
   const v=Math.min(.59,q.pitch*.42);
   box('body',x-.031,a.low+.009,z-v,x+.031,y-.061,z+v);
   box('led',x-.026,a.low,z-v+.004,x+.026,a.low+.01,z+v-.004);
  }
  return out;
 }
 let last,cache;
 function visible(r,q,hide){
  if(!hide)return mesh(r,q);
  return q.traverse?mesh(r,q).filter(f=>f.routePart==='strut'||f.routePart==='hanger'):[];
 }
 function mesh(r,q){
  const key=JSON.stringify([r.width,r.height,r.length,q]);if(key===last)return cache;
  cache=boxes(r,q).flatMap(b=>root.Suspension.box(b).map(f=>({...f,routePart:b.key,
   supportTone:b.key==='led'?'#fffae8':b.key==='strut'?'#535c65':'#96a4b1'})));
  last=key;return cache;
 }
 root.Corridor={fields,visible,stations,seats,station,snap,local,clean,pack,unpack,layout,blocked,check,clearance,boxes,mesh};
 if(typeof module!=='undefined')module.exports=root.Corridor;
})(globalThis);
