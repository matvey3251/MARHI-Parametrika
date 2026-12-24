(function(root){
 'use strict';
 const S=root.Suspension||(typeof require==='function'&&require('./suspension.js'));
 const L=root.FormaLoads||(typeof require==='function'&&require('./loads.js'));
 const options=[
  {name:'D-скоба',short:'Скоба',plus:'Компактная разъёмная связь с пальцем. Петлю можно снять отдельно.',minus:'Нет тонкой регулировки. Нужна проверка фиксации пальца и направления усилия.',source:'https://www.greenpin.com/sites/default/files/2024-02/Chapter%201_Shackles.pdf'},
  {name:'Талреп вилка-вилка',short:'Талреп',plus:'Две вилки и резьбовая муфта позволяют выравнивать кассету.',minus:'Занимает место по высоте. Нужны проверка диапазона регулировки и защита от раскручивания.',source:'https://www.greenpin.com/en/product/green-pinr-jj-turnbuckle-bn'},
  {name:'Винтовое звено',short:'Звено',plus:'Замкнутый контур без отдельного пальца. Удобно разбирать для обслуживания.',minus:'Нет регулировки длины. Требуется контроль замыкания муфты и нагрузки по продольной оси.',source:'https://www.peguet.com/self-certified-maillon-rapide-quick-links'}
 ];
 const clamp=(n,min,max,base)=>Number.isFinite(n)?Math.min(max,Math.max(min,n)):base;
 function clean(v={}){
  v=v||{};
  return {route:root.Corridor?.clean(v.route),auto:v.auto===true||(v.auto!==false&&!S.validPoints(v.points)),rises:Array.from({length:v.points?.length<=S.MAX?v.points.length:0},(_,i)=>clamp(v.rises?.[i],0,.9,0)),
   transPLA:clamp(v.transPLA,0,100,27),transPaper:clamp(v.transPaper,0,100,54),
   points:S.validPoints(v.points)?v.points.map(a=>a.slice()):null,vertical:!!root.Corridor||v.vertical===true,material:v.material==='paper'?'paper':'pla',color:typeof v.color==='string'&&/^#[a-f0-9]{6}$/i.test(v.color)?v.color:'#f4f3ef',
   type:[0,1,2].includes(v.type)?v.type:0,wall:clamp(v.wall,.1,8,1.2),density:clamp(v.density,500,2500,1240),
   gsm:clamp(v.gsm,40,1200,200),tube:clamp(v.tube,.5,6,2),lamp:clamp(v.lamp,0,5000,0),extra:clamp(v.extra,0,500,0),
   limit:clamp(v.limit,0,50000,0),uniform:v.uniform===true,wire:clamp(v.wire,0,500,60),
   fittings:[140,245,165].map((n,i)=>clamp(v.fittings?.[i],0,3000,n))};
 }
 const dist=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i])),mid=(a,b,f=.5)=>a.map((v,i)=>v+(b[i]-v)*f);
 const round=v=>Math.round(v*1e8)/1e8;
 function surface(faces,warp){
  const out=[];
  for(const f of faces){
   const points=(f.v||f).map(p=>warp(p)),a=points[0];
   for(let j=2;j<points.length;j++){
    const b=points[j-1],c=points[j],u=b.map((x,i)=>x-a[i]),v=c.map((x,i)=>x-a[i]);
    const q=.5*Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]);
    if(q>1e-14)out.push({q,p:a.map((x,i)=>(x+b[i]+c[i])/3)});
   }
  }
  return out;
 }
 function aggregate(items){
  let q=0,p=[0,0,0];for(const a of items){q+=a.q;for(let i=0;i<3;i++)p[i]+=a.p[i]*a.q;}
  return [round(q),...p.map(n=>round(q?n/q:0))];
 }
 function take(groups,kit,frameMM){
  return {k:clean(kit),a:aggregate(groups.faces),b:aggregate(groups.grid),l:aggregate(groups.lamps),mm:frameMM};
 }
 function read(hash){
  const [coords,raw]=hash.replace(/^#/,'').split('~'),d=S.decode(coords);
  if(!d)return null;
  if(raw)try{
   if(raw.length>4800)return null;
   const obj=JSON.parse(decodeURIComponent(raw));
   for(const v of [obj.a,obj.b,obj.l])if(!Array.isArray(v)||v.length!==4||v[0]<0||v.some(x=>!Number.isFinite(x)||Math.abs(x)>2000))return null;
   d.take={...(obj.unsolved===true?{unsolved:true}:{}),k:clean(obj.k),a:obj.a,b:obj.b,l:obj.l,mm:clamp(obj.mm,.1,12,1.5)};
  }catch{return null;}
  return d;
 }
 const unpack=a=>a[0]?[{q:a[0],p:a.slice(1)}]:[];
 function run(d,groups,preview=false){
  const t=d.take,k=t.k,nodes=S.nodes(d),loads=[],totals={skin:0,grid:0,frame:0,lamps:0,extra:0,fittings:0,wire:0};
  const add=(what,p,kg)=>{if(kg>0){totals[what]+=kg;loads.push({p,kg});}};
  const lineMass=(40*25-(40-2*k.tube)*(25-2*k.tube))*.0027;
  const skinRate=k.material==='pla'?k.density*k.wall/1000:k.gsm/1000;
  let perimeter=0,cable=0;
  const spans=d.corners.map((a,i)=>[a,d.corners[(i+1)%4]]);
  for(const [a,b] of spans.concat(S.braces(d))){
   const end=(a[0]===b[0]&&a[2]===b[2]&&b[1]-a[1]>.025)?[b[0],b[1]-.025,b[2]]:b;
   const length=dist(a,end);perimeter+=length;
   for(let j=0;j<(preview?1:40);j++)add('frame',mid(a,end,preview?.5:(j+.5)/40),length*lineMass/(preview?1:40));
  }
  if(!k.uniform)for(const e of groups?.faces||unpack(t.a))add('skin',e.p,e.q*skinRate);
  for(const e of groups?.grid||unpack(t.b))add('grid',e.p,e.q*t.mm*1.24);
  for(const e of groups?.lamps||unpack(t.l))add('lamps',e.p,e.q*k.lamp/1000);
  for(let i=0;i<64;i++){
   const f=(i+.5)/64,p=mid(mid(...spans[1],f),mid(...spans[3],1-f));
   if(k.uniform)add('skin',p,t.a[0]*skinRate/64);
   add('extra',p,k.extra/64);
  }
  for(const n of nodes){
   cable+=n.length;add('wire',n.lower,n.length*k.wire/2000);
   add('fittings',n.lower,k.fittings[n.type]/1000);
  }
  const base=L.solve(nodes,loads,preview),issue=S.check(d)||d.failure||(t.unsolved?'Схема подвесов не прошла проверку в редакторе.':'');if(issue){base.valid=false;base.assisted=null;base.reason=issue;}const sol=base.valid?base:base.assisted;
  return {k,nodes,totals,perimeter,cable,lineMass,base,sol,loads,areas:t,required:sol?Math.max(...sol.rows.map(x=>x.t)):null};
 }
 // Incremental vertical actions in one equilibrium solution. The lower
 // half of each wire is already included by run(). No support capacity inferred.
 function traverseLoads(model){
  if(!model.base.valid||!model.sol||!model.nodes[0]?.steel)return [];
  const rows=new Map();
  for(const n of model.nodes){
   const id=n.station;
   if(!id)return [];
   if(!rows.has(id))rows.set(id,{id,z:n.upper[2],pins:[],force:0});
   const row=rows.get(id);
   row.pins.push(n.id);
   row.force+=model.sol.rows[n.id].v+L.G*n.length*model.k.wire/2000;
  }
  return [...rows.values()].sort((a,b)=>a.id-b.id);
 }
 // Sign convention: internal actions on the part to the left of the cut.
 function diagrams(model){
  const {sol,nodes,loads}=model;if(!sol)return [];
  const events=loads.map(({p,kg})=>[p[2],-kg*L.G,0]);
  sol.rows.forEach((v,i)=>{const [,y,z]=nodes[i].lower;events.push([z,v.v,(y-sol.origin[1])*v.fz]);});
  events.sort((a,b)=>a[0]-b[0]);const data=[];
  let sy=0,m=0,prev=events[0][0];
  for(let i=0;i<events.length;){
   const z=events[i][0];m-=(z-prev)*sy;data.push([z,-sy,m]);
   do{sy+=events[i][1];m-=events[i][2];i++;}while(i<events.length&&Math.abs(events[i][0]-z)<1e-9);
   data.push([z,-sy,m]);prev=z;
  }
  return data;
 }
 function bill(model,products,waste=10,custom={}){
  const {k,cable,perimeter,areas:t,totals}=model;
  const m=1+clamp(waste,0,100,10)/100;
  const n=model.nodes.length,count=i=>model.nodes.filter(p=>p.type===i).length;
  const direct=model.nodes[0]?.direct,ends=direct?n:2*n;
  const counts={pad:ends,bolt2:direct?0:4*n,short:4*n,washer:4*ends,nut:4*ends,rope:cable*m,thimble:2*n,crimp:2*n,eye:n+count(0),turn:count(1),link:count(2),alum:perimeter*m,pla:((k.material==='pla'?totals.skin:0)+totals.grid)*m,pap2:k.material==='paper'?Math.ceil(t.a[0]*m/(.297*.420)):0};
  const rows=[];
  for(const [key,qty] of Object.entries(counts))if(qty>0){
   const p=products[key],packs=Math.ceil(qty/p.pack-1e-9),price=clamp(custom[key],0,1e8,p.price);
   const match=key==='alum'?k.tube===2:key==='pap2'?k.gsm===200:true;
   const unit=({alum:'м',rope:'м',pla:'кг',pap2:'лист.'})[key]||'шт.';
   const priced=match||Number.isFinite(custom[key]);
   rows.push({...p,key,qty,unit,packs,price,match,priced,total:priced?price*packs:null});
  }
  return {rows,total:rows.reduce((s,p)=>s+(p.total||0),0),missing:rows.some(p=>!p.priced)};
 }
 const fmt=(n,d=1)=>Number.isFinite(n)?n.toLocaleString('ru-RU',{maximumFractionDigits:d}):'—';
 const rgb=k=>[1,3,5].map(i=>parseInt((k?.color||'#f4f3ef').slice(i,i+2),16)/255);
 // Reference values for the visualisation only, adjustable per stock.
 function optics(k={}){
  const paper=k.material==='paper',base=(paper?(k.transPaper??54):(k.transPLA??27))/100;
  const thickness=paper?(k.gsm??200)/200:(k.wall??1.2)/1.2;
  const [r,g,b]=rgb(k),filter=.12+.88*(.213*r+.715*g+.072*b);
  return {transmission:Math.pow(base,thickness)*filter,scatter:paper?.92:.50,gloss:paper?.025:.23};
 }
 function tint(k,shade,illuminated,s){
  const rgb0=rgb(k),paper=k?.material==='paper',mix=(illuminated||!s.selective)?Math.min(1,optics(k).transmission*1.6*s.glow/100):0;
  const t=illuminated?Math.min(1,Math.max(0,(s.kelvin-2200)/4300)):0;
  return 'rgb('+rgb0.map((v,i)=>Math.round(Math.min(255,(shade*(paper?.98:1))*(.04+.96*v)*(1-mix)+[255,163+89*t,64+191*t][i]*mix))).join(',')+')';
 }
 // Default 220-cell example. Aggregates reproduced from the page generator in tests/rigging.cjs.
 function example(){
  const k=clean(root.Corridor?{auto:false,points:[.16,.5,.84].flatMap(v=>[[.14,v,0],[.86,v,0]])}:{});
  const d=S.snapshot({width:1.8,length:8,drop:.55,kit:root.Corridor?k:undefined});
  d.take={k,a:[37.05425973,-.00049786,2.8461211,-.01016753],b:[0,0,0,0],l:[0,0,0,0],mm:1.5};
  return d;
 }
 // The adjacent tubes share the same mitred section, even after a skew edit.
 function perimeterFaces(corners){
  const out=[],normals=corners.map((a,i)=>{
   const b=corners[(i+1)%4],x=b[0]-a[0],z=b[2]-a[2],l=Math.hypot(x,z)||1;
   return [-z/l,x/l];
  });
  const rings=corners.map(([x,y,z],i)=>{
   const a=normals[(i+3)%4],b=normals[i],f=.02/Math.max(.001,1+a[0]*b[0]+a[1]*b[1]);
   return [[-1,0],[1,0],[1,-.025],[-1,-.025]].map(([side,h])=>
    S.fixed([x+side*f*(a[0]+b[0]),y+h,z+side*f*(a[1]+b[1])]));
  });
  rings.forEach((start,i)=>{
   const end=rings[(i+1)%4],steps=Math.max(1,Math.ceil(dist(corners[i],corners[(i+1)%4])/.3));
   let u=start;
   for(let j=1;j<=steps;j++){
    const v=j===steps?end:start.map((p,k)=>S.fixed(mid(p,end[k],j/steps)));
    for(let k=0;k<4;k++)out.push({kind:3,supportTone:['#9eafbf','#566c82','#445467','#637c90'][k],v:[u[k],u[(k+1)%4],v[(k+1)%4],v[k]]});
    u=v;
   }
  });
  return out;
 }
 root.FormaKit={traverseLoads,perimeterFaces,example,options,clean,surface,take,read,run,diagrams,bill,fmt,rgb,tint,optics};
 if(typeof module!=='undefined')module.exports=root.FormaKit;
})(globalThis);
