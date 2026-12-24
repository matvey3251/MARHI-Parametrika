/* Shared between the studio and the self-contained detail view. Metres, Y up. */
(function(root){
 'use strict';
 const R=root.RoomModel||(typeof require==='function'&&require('./room-model.js'));
 const E=root.CeilingEdit||(typeof require==='function'&&require('./ceiling-edit-geometry.js'));
 const fixed=p=>Object.assign(p.slice(),{room:true});
 const MAX=12,mid=(a,b,t)=>a.map((v,j)=>v+(b[j]-v)*t);
 function validPoints(a){
  return Array.isArray(a)&&a.length>0&&a.length<=MAX&&a.every(v=>Array.isArray(v)&&v.length===3&&
    v.slice(0,2).every(t=>Number.isFinite(t)&&t>=0&&t<=1)&&[0,1,2].includes(v[2]));
 }
 const frame=s=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,z])=>E.warp([x*s.width/2,3.5-s.drop,z*s.length/2],s));
 function layout(s){
  if(s.kit?.auto&&root.FormaAuto)return root.FormaAuto.project(s).points.map(p=>p.slice());
  if(validPoints(s.kit?.points)){
   const points=s.kit.points.map(a=>a.slice());
   if(!s.kit.route?.traverse)return points;
   const d={r:R.clean(s.room),corners:frame(s),route:s.kit.route};
   const a=root.Corridor.seats(d.r,d.route);
   return points.map(p=>root.Corridor.snap(d,p,0,a));
  }
  return E.cables({...s,kit:null}).map(({lower:[x,,z]})=>[+(x>0),Math.max(0,Math.min(1,z/s.length+.5)),s.kit?.type||0]);
 }
 const inside=([u,v])=>u>0&&u<1&&v>0&&v<1;
 function beam(c,v){return [mid(c[0],c[3],v),mid(c[1],c[2],v)];}
 function at(c,u,v){return mid(...beam(c,v),u);}
 function braces(d){
  const out=[],seen=new Set();
  for(const [u,v] of d.points||[]){
   if(!inside([u,v])||seen.has(v))continue;
   seen.add(v);const [a,b]=beam(d.corners,v),a1=a.slice(),b1=b.slice();
   a1[1]+=d.lift;b1[1]+=d.lift;
   out.push([a1,b1],[a,a1],[b,b1]);
  }
  // A local Z offset is a short raised saddle, never a floating eye.
  if(d.rises?.some(Boolean))for(const n of nodes(d)){
   const h=d.rises[n.id]||0;if(!h)continue;
   const [a,b]=n.axis,delta=b.map((x,j)=>x-a[j]),scale=.08/Math.hypot(...delta);
   const tips=[-1,1].map(side=>n.lower.map((v,j)=>v+side*delta[j]*scale));
   out.push(tips);
   for(const tip of tips)out.push([tip.map((v,j)=>j===1?v-h:v),tip]);
  }
  return out;
 }
 function customEnds(d){
  d.ends=d.points.map((p,i)=>{const a=at(d.corners,p[0],p[1]);a[1]+=(inside(p)?d.lift:0)+(d.rises?.[i]||0);return a;});
  return d;
 }
 let lastSurface,lastKey,clearance=0;
 function snapshot(s,recess=false){
  if(s.kit?.auto&&root.FormaAuto)return {...root.FormaAuto.project(s),recess};
  const r=R.clean(s.room),span=E.support(s).span;
  const corners=frame(s);
  if(!validPoints(s.kit?.points)&&!s.kit?.vertical)return {r,span,recess,corners,ends:E.cables(s).map(c=>E.warp(c.lower,s))};
  const route=s.kit?.route,points=layout(s),vertical=!!route||!!s.kit.vertical;
  let lift=0;
  if(route||points.some(inside)){
   const surf=typeof faces!=='undefined'?faces:null,key=JSON.stringify([corners,s.edit]);
   if(surf!==lastSurface||key!==lastKey){
    lastSurface=surf;lastKey=key;
    const min=Math.min(...corners.map(p=>p[1]));let max=Math.max(...corners.map(p=>p[1]));
    if(surf)for(const f of surf)for(const p of f.v)max=Math.max(max,E.warp(p,s)[1]);
    clearance=Math.ceil((max-min+.06)*1000)/1000;
   }
   lift=clearance;
  }
  return customEnds({r,span,recess,corners,points,vertical,route,roof:route?Math.min(...corners.map(p=>p[1]))+lift-.06:undefined,lift:points.some(inside)?lift:0,rises:points.map((_,i)=>s.kit.rises?.[i]||0)});
 }
 function nodes(data){
  const {r,span,ends,points}=data;
  return ends.map((lower,id)=>{
   const [u,v,type]=points?.[id]||[id%2,0,data.take?.k.type??0];
   const row=points?id:id>>1;
   const x=data.vertical?lower[0]:(u-.5)*.36;
   const z=data.vertical?lower[2]:points?Math.max(-span/2,Math.min(span/2,lower[2])):[-span/2+.2,0,span/2-.2][row];
   const direct=!!data.route,steel=!!data.route?.traverse;
   const station=steel?root.Corridor.station(r,data.route,lower)?.id:null;
   const blocked=steel?(station?'':'вне траверсы'):direct?root.Corridor.blocked(r,data.route,lower):'';
   const upper=[x,steel?r.height-data.route.down+.066:direct?r.height-.008:3.5,z];
   const top=[x,steel?upper[1]+.033:r.height,z];
   const offset=Math.hypot(lower[0]-x,lower[2]-z),rise=upper[1]-lower[1];
   const length=Math.hypot(rise,offset),angle=Math.atan2(offset,rise)*180/Math.PI;
   const inner=!!points&&inside([u,v]),cross=inner||!!points&&(v===0||v===1);
   const axis=cross?beam(data.corners,v).map(p=>p.map((a,j)=>a+(j===1&&inner?data.lift:0))):[data.corners[u],data.corners[3-u]];
   return {id,row,type,top,upper,lower,direct,steel,station,blocked,offset,rise,length,angle,inner,axis,cross,outside:Math.abs(z)+.055>r.length/2||Math.abs(x)+(direct?.06:.055)>r.width/2};
  });
 }
 function standard(d){
  if(d.route)return false;
  return !d.points||d.points.length===6&&!d.vertical&&nodes(d).every(({upper:[x,,z]},i)=>Math.abs(x-(i%2?.18:-.18))<1e-6&&Math.abs(z-[-d.span/2+.2,0,d.span/2-.2][i>>1])<1e-6);
 }
 function parts(d){
  if(d.route)return [];
  if(standard(d))return R.supportParts(d.r,d.span);
  const out=[],stations=new Set(),h=d.r.height;
  for(const {id,row,upper:[x,,z]} of nodes(d)){
   const add=(key,X,y0,y1,dx,dz,color)=>out.push({key,id:key==='beam'?null:id,row,lo:[X-dx,y0,z-dz],hi:[X+dx,y1,z+dz],color});
   if(!stations.has(z)){add('beam',0,h-.15,h-.025,d.r.width/2,.07,[.91,.93,.95]);stations.add(z);}
   add('joint',x,h-.025,h,.055,.055,[.83,.56,.27]);
   add('head',x,h-.165,h-.15,.055,.055,[.55,.59,.63]);
   add('rod',x,3.55,h-.165,.011,.011,[.52,.57,.62]);
   add('foot',x,3.55,3.565,.04,.045,[.52,.57,.62]);
   add('rail',x,3.5,3.55,.025,.115,[.54,.63,.74]);
  }
  return out;
 }
 function struts(d){
  const faces=[];
  for(const [a,b] of braces(d)){
   const dx=b[0]-a[0],dz=b[2]-a[2],len=Math.hypot(dx,dz);
   if(len<.0001){
    faces.push(...box({lo:[a[0]-.02,a[1],a[2]-.0125],hi:[a[0]+.02,b[1]-.025,a[2]+.0125]}));
   }else{
    const ring=p=>[[-1,0],[1,0],[1,-.025],[-1,-.025]].map(([u,h])=>fixed([p[0]-.02*u*dz/len,p[1]+h,p[2]+.02*u*dx/len]));
    const i=ring(a),j=ring(b);
    for(const v of [i.slice().reverse(),j])faces.push({v,kind:3,supportTone:'#647b91'});
    for(let k=0;k<4;k++)faces.push({v:[i[k],i[(k+1)%4],j[(k+1)%4],j[k]],kind:3,supportTone:['#a4b8cb','#698097','#54677a','#8495a7'][k]});
   }
  }
  return faces;
 }
 function custom(s){
  return nodes(snapshot(s)).map(n=>({upper:fixed(n.upper),lower:fixed(n.lower)}));
 }
 const minimum=type=>[.265,.36,.285][type]||.265;
 function check(d){
  if(d.route){const issue=root.Corridor.check(d);if(issue)return issue;}
  const list=nodes(d);
  for(const n of list){
   if(n.steel&&n.blocked)return 'T'+(n.id+1)+' вне свободной части траверсы. Проверьте обмеры или измените схему.';
   if(n.blocked)return 'T'+(n.id+1)+' попадает в зону '+n.blocked+'. Сместите подвес или включите авторасстановку.';
   if(n.outside)return 'T'+(n.id+1)+' выходит за границы помещения.';
   if(n.rise<=0||n.length<minimum(n.type))return 'T'+(n.id+1)+' · недостаточно места для двух наконечников. Увеличьте понижение рамы.';
   if(d.points){
    const dh=d.rises?.[n.id]||0;
    const clearance=dh?.12:.055;
    const reach=p=>Math.hypot(p[0]-n.lower[0],p[2]-n.lower[2]);
    if(n.axis.some(p=>reach(p)<clearance))return 'T'+(n.id+1)+' · сдвиньте площадку от торца профиля.';
    if(dh&&dh<.05)return 'Для подставки нужно не менее 50 мм высоты.';
    if(Math.abs(n.lower[0])+.055>d.r.width/2||Math.abs(n.lower[2])+.055>d.r.length/2)return 'Узел за пределами помещения.';
   }
   for(const b of list.slice(n.id+1)){
    if(d.points&&n.inner&&b.inner&&d.points[n.id][1]!==d.points[b.id][1]&&Math.min(...n.axis.map((a,j)=>Math.hypot(...a.map((v,k)=>v-b.axis[j][k]))))<.055)return 'Поперечины пересекаются. Совместите их или раздвиньте.';
    const gap=(d.rises?.[n.id] ? .105:.03)+(d.rises?.[b.id] ? .105:.03);
    if([['upper',.115],['lower',gap]].some(([end,gap])=>Math.hypot(...n[end].map((x,i)=>x-b[end][i]))<gap))return 'Сближены T'+(n.id+1)+' и T'+(b.id+1)+'. Раздвиньте точки.';
   }
  }
  return '';
 }
 // Only model dimensions and end coordinates travel with the link. No storage dependency.
 function encode(d){
  if(d.route)return [5,+d.recess,d.r.width,d.r.length,d.r.height,d.span,...d.corners.flat(),1,d.lift,...root.Corridor.pack(d.route),+d.route.traverse,d.route.pitch,d.route.phase,d.roof,...d.points.flatMap((p,i)=>[...p,d.rises?.[i]||0])].map(n=>Number(n.toFixed(9))).join(',');
  if(d.points&&d.rises?.some(Boolean))return [3,+d.recess,d.r.width,d.r.length,d.r.height,d.span,...d.corners.flat(),+d.vertical,d.lift,...d.points.flatMap((p,i)=>[...p,d.rises[i]||0])].map(n=>Number(n.toFixed(9))).join(',');
  if(d.points)return [2,+d.recess,d.r.width,d.r.length,d.r.height,d.span,...d.corners.flat(),+d.vertical,d.lift,...d.points.flat()].map(n=>Number(n.toFixed(9))).join(',');
  return [1,+d.recess,d.r.width,d.r.length,d.r.height,d.span,...d.corners.flat(),...d.ends.flat()].map(n=>Number(n.toFixed(9))).join(',');
 }
 function decode(hash){
  if(!hash||hash.length>1000||!/^[0-9.,-]+$/.test(hash))return null;
  const parts=hash.split(',');
  if((parts[0]==="1"&&parts.length!==36)||parts.some(v=>!v||!Number.isFinite(+v)||Math.abs(+v)>50))return null;
  const [version,variant,width,length,height,span,...a]=parts.map(Number);
  if(![1,2,3,4,5].includes(version)||![0,1].includes(variant)||width<3.6||width>8||length<10||length>24||height<3.8||height>6||span<1||span>50)return null;
  if(version>=2){
   let route,roof;
   if(version>=4){
    if(!root.Corridor||a[12]!==1||a.length<25)return null;
    route=root.Corridor.unpack(a.splice(14,6));
    if(version===5){
     const [steel,pitch,phase]=a.splice(14,3);
     if(!route||![0,1].includes(steel))return null;
     route=root.Corridor.clean({...route,traverse:!!steel,pitch,phase});
     if(route.pitch!==pitch||route.phase!==phase)return null;
    }
    roof=a.splice(14,1)[0];
    if(!route||!Number.isFinite(roof)||roof<0||roof>8)return null;
   }
   const corners=Array.from({length:4},(_,i)=>a.slice(i*3,i*3+3)),vertical=a[12],lift=a[13];
   const stride=version>=3?4:3;
   if(a.length<14||(a.length-14)%stride)return null;
   const points=Array.from({length:(a.length-14)/stride},(_,i)=>a.slice(14+stride*i,17+stride*i));
   const rises=points.map((_,i)=>stride===4?a[17+stride*i]:0);
   if(rises.some(h=>h<0||h>.9))return null;
   if(!validPoints(points)||![0,1].includes(vertical)||!(lift>=0&&lift<=5)||corners.some(p=>p[1]>=3.5||p[1]<0))return null;
   return customEnds({r:R.clean({designVersion:2,width,length,height}),span,recess:!!variant,corners,vertical:!!vertical,lift,points,rises,route,roof});
  }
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
 root.Suspension={MAX,customEnds,minimum,standard,struts,layout,validPoints,parts,custom,inside,at,braces,check,snapshot,nodes,encode,decode,href,box,fixed};
 if(typeof module!=='undefined')module.exports=root.Suspension;
})(globalThis);
