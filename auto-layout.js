/* FORMA | candidate search on the actual warped cassette. Coordinates in m.
 * Search is discrete. This screens rigid-body equilibria, not structural capacity. */
(function(root){
 'use strict';
 const S=root.Suspension,K=root.FormaKit,E=root.CeilingEdit;
 const clamp=(a,b,c)=>Math.min(c,Math.max(a,b)),round=x=>Math.round(x*1e6)/1e6;
 const dist=(a,b)=>Math.hypot(a[0]-b[0],a[2]-b[2]);
 let source,stamp,groups,key,answer;
 function sample(s){
  const mesh=typeof faces==='undefined'?null:faces;
  const stamp2=JSON.stringify([s.width,s.length,s.drop,s.frame,s.frameThickness,s.selective,s.bulbs,s.edit?.edges,s.edit?.cells]);
  if(mesh===source&&stamp===stamp2)return groups;
  source=mesh;stamp=stamp2;key=null;
  const warp=p=>E.warp(p,s),cells=typeof polygons==='undefined'?[]:polygons;
  const lamps=cells.length&&s.selective?E.design.fixtures(E.design.lamps(cells,s),cells,{...s,showBulbs:false},surfaceY,
   typeof location!=='undefined'&&location.pathname.includes('recesses'),E.warp).centers.map(p=>({p,q:1})):[];
  groups={faces:K.surface(mesh||[],warp),grid:cells.length&&s.frame?K.surface(cells.flatMap(c=>CellLayout.frameTop(c,surfaceY,s)),warp):[],lamps};
  return groups;
 }
 function pointDistance(p,a,b){
  const dx=b[0]-a[0],dz=b[2]-a[2],t=clamp(0,((p[0]-a[0])*dx+(p[2]-a[2])*dz)/(dx*dx+dz*dz||1),1);
  return Math.hypot(p[0]-a[0]-t*dx,p[2]-a[2]-t*dz);
 }
 function hitsLight(a,b,p){
  return pointDistance(p,a,b)<(p.radius||.047)+.035||Math.abs(p[0]-b[0])<.06&&Math.abs(p[2]-b[2])<.12;
 }
 function hitsBrace(a,b,p){
  const r=p.radius||.047;
  return Math.max(a[1],b[1])>=p[1]-r-.006&&pointDistance(p,a,b)<.026+(Math.min(a[1],b[1])<p[1]+r*1.72+.025?r:0);
 }
 function clash(d,lamps){
  const issue=S.check(d);if(issue)return issue;
  const ns=S.nodes(d),braces=S.braces(d);
  if(d.route)for(const {p} of lamps){
   if(root.Corridor.blocked(d.r,d.route,p)&&p[1]+(p.radius||.047)*1.72>d.r.height-d.route.down)
    return 'Подсветка ячейки попадает в габарит лотков или светильника. Проверьте высоту и размещение ламп.';
  }
  const feet=S.braces({...d,rises:[]}).filter(([a,b])=>dist(a,b)<1e-5);
  const area=ns.some((n,i)=>ns.slice(i+1).some(m=>ns.some(p=>
   Math.abs((n.lower[0]-m.lower[0])*(p.lower[2]-m.lower[2])-(p.lower[0]-m.lower[0])*(n.lower[2]-m.lower[2]))>1e-5)));
  if(!area)return 'Для пространственной схемы нужны хотя бы три точки вне одной прямой.';
  for(const n of ns){
   const {id,lower:a,upper:b}=n;
   const near=d.rises?.[id] ? .125:.055;
   if(!n.inner&&feet.some(([c])=>dist(c,a)<near))return 'Под площадкой T'+(id+1)+' проходит стойка.';
   if(n.inner&&Math.min(...n.axis.map(p=>dist(p,a)))<near)return 'Площадка слишком близко к стойке.';
   if(!d.route&&Math.abs(b[2])+.115>d.r.length/2)return 'Верхний профиль выступает за границы помещения.';
   // Adjacent upper rails are 230 mm long. Plan overlap is not allowed.
   for(const m of ns.slice(id+1)){
    if(Math.abs(b[0]-m.upper[0])<(d.route?.13:.082)&&Math.abs(b[2]-m.upper[2])<(d.route?.10:.232))return 'Пересекаются верхние площадки.';
    // Compare cable positions at the same elevation, including skew cables.
    const bottom=Math.max(a[1],m.lower[1]);
    const line=(n,y)=>n.upper.map((x,j)=>x+(n.lower[j]-x)*(n.upper[1]-y)/n.rise);
    const delta=y=>line(n,y).map((x,j)=>x-line(m,y)[j]);
    if(pointDistance([0,0,0],delta(bottom),delta(b[1]))<.035)return 'Трассы тросов пересекаются или слишком близки.';
   }
   for(const {p} of lamps){
    if(hitsLight(a,b,p))
     return 'T'+(id+1)+' задевает светильник или провод.';
   }
  }
  for(const [a,b] of braces)for(const {p} of lamps){
   if(hitsBrace(a,b,p))return 'Поперечина задевает светильник или провод.';
  }
  return '';
 }
 function inadmissible(model,full){
  const {base,k}=model;
  if(!base.valid)return base.reason||'Не найдено равновесие без дополнительной опоры.';
  if(base.rank<3||base.rows.some(r=>r.slack))return 'Опоры на одной прямой или один из тросов провисает.';
  if(k.limit&&base.rows.some(r=>(full?r.tMax:r.t)>k.limit))return 'Превышен заданный допуск цепи.';
  return '';
 }
 function check(s){
  const g=sample(s),d=S.snapshot(s),msg=clash(d,g.lamps);
  if(msg)return msg;
  d.take=K.take(g,s.kit,s.frameThickness);
  return inadmissible(K.run(d),true);
 }
 // Bin the actual mass samples for distance scoring only. The force and
 // moment solve below uses the exact area moments, including extra framing.
 function field(geometry,t,g){
  const bins=new Map(),k=t.k;
  const add=(p,m)=>{
   if(!m)return;
   const id=Math.floor(p[0]*7)+':'+Math.floor(p[2]*4);
   const v=bins.get(id)||[0,0,0];v[0]+=m*p[0];v[1]+=m;v[2]+=m*p[2];bins.set(id,v);
  };
  const rate=k.material==='pla'?k.density*k.wall/1000:k.gsm/1000;
  if(!k.uniform)for(const e of g.faces)add(e.p,e.q*rate);
  for(const e of g.grid)add(e.p,e.q*t.mm*1.24);
  for(const e of g.lamps)add(e.p,k.lamp/1000);
  const c=geometry.corners;
  for(let i=0;i<5;i++)for(let j=0;j<20;j++)add(S.at(c,(i+.5)/5,(j+.5)/20),(k.extra+(k.uniform?rate*t.a[0]:0))/100);
  const line=(1000-(40-2*k.tube)*(25-2*k.tube))*.0027;
  for(let i=0;i<4;i++){
   const a=c[i],b=c[(i+1)%4],m=line*dist(a,b)/32;
   for(let j=0;j<32;j++)add(a.map((x,h)=>x+(b[h]-x)*(j+.5)/32),m);
  }
  const weights=Array.from(bins.values(),([x,m,z])=>[x/m,m,z/m]);
  for(let i=0;i<=6;i++)for(let j=0;j<=32;j++){
   const p=S.at(c,i/6,j/32);weights.push([p[0],0,p[2]]);
  }
  return weights;
 }
 function metric(d,weights,m){
  let weight=0,total=0,worst=0;
  for(const [x,w,z] of weights){
   let best=Infinity;
   for(const p of d.ends)best=Math.min(best,(x-p[0])**2+(z-p[2])**2);
   total+=w*best;weight+=w;worst=Math.max(worst,best);
  }
  const rms=Math.sqrt(total/(weight||1)),radius=Math.sqrt(worst);
  const ideal=Math.sqrt(d.rasterArea/d.ends.length);
  const peak=m.required*d.ends.length/m.base.weight;
  return {rms,radius,score:(.54*radius+.46*rms)/ideal+.48*(peak-1)+.14*m.totals.frame/m.base.mass};
 }
 function search(s,g){
  const k=s.kit,n=k.points?.length||6,t=K.take(g,k,s.frameThickness||1.5);
  const base=S.snapshot({...s,kit:{...k,points:[[.5,.5,0]],auto:false,vertical:true,rises:[]}});
  const c=base.corners,width=(dist(c[0],c[1])+dist(c[2],c[3]))/2,length=(dist(c[0],c[3])+dist(c[1],c[2]))/2;
  const weights=field(base,t,g),rasterArea=Math.max(.01,width*length);
  let tried=0,reason='',fallback;
  const choices=[],seen=new Set(),types=Array.from({length:n},(_,i)=>k.points?.[i]?.[2]??k.type);
  // Project new candidates onto the two clear strips in room space,
  // accounting for skew and off-centre rooms. Never adjust manual input.
  const seats=base.route?.traverse?root.Corridor.seats(base.r,base.route):null;
  function avoid(points,alternate){
   if(seats)return points.map((p,i)=>root.Corridor.snap(base,p,p[0]===.5?((i+alternate)%2?1:-1):0,seats));
   if(!base.route)return points;
   const C=root.Corridor,zone=C.layout(base.r,base.route);
   return points.map(([u,v,type],i)=>{
    const p=S.at(c,u,v);
    if(!C.blocked(base.r,base.route,p))return [u,v,type];
    const l=S.at(c,0,v)[0],r=S.at(c,1,v)[0],right=u===.5?((i+alternate)%2===1):p[0]>=zone.x;
    const target=right?zone.hi+.008:zone.lo-.008;
    let pos=clamp(0,(target-l)/(r-l||1),1);
    if(Math.min(pos,1-pos)*Math.abs(r-l)<.057)pos=pos<.5?0:1;
    return [round(pos),v,type];
   });
  }
  function test(points){
   if(seats)points=points.map(p=>root.Corridor.snap(base,p,0,seats));
   const sig=JSON.stringify(points);if(seen.has(sig))return;seen.add(sig);tried++;
   const d=S.customEnds({...base,points,rises:points.map(()=>0),lift:points.some(S.inside)?base.lift:0,take:t,rasterArea});
   fallback??=d;
   const msg=clash(d,g.lamps);if(msg){reason||=msg;return;}
   const m=K.run(d,null,true),bad=inadmissible(m,false);
   if(bad){reason||=bad;return;}
   choices.push({...d,...metric(d,weights,m)});
  }
  // Evaluate actual pairs of seats, including narrower positions to avoid
  // lamps. Explore several row spacings before trying staggered layouts.
  if(seats&&seats.inner<=seats.outer){
   // A lamp can obstruct just one end of a support or its whole crossbar.
   // Screen both seats separately and retain the clear ones for staggered rows.
   const available=seats.rows.map(({z})=>[-1,1].map(side=>{
    for(const ratio of [1,.76,.5,.24,0]){
     const x=seats.outer*ratio+seats.inner*(1-ratio);
     const p=root.Corridor.local(c,seats.x+side*x,z,0);
     if(!p)continue;
     const d=S.customEnds({...base,points:[p],rises:[0]});
     const node=S.nodes(d)[0],braces=S.braces(d);
     if(!g.lamps.some(({p})=>hitsLight(node.lower,node.upper,p)||braces.some(([a,b])=>hitsBrace(a,b,p))))return p;
    }
    return null;
   }));
   const clear=available.flat().filter(Boolean);
   if(clear.length>=n){
    for(const reverse of [false,true])for(const offset of [0,.25,.5,.75,.99]){
     const seats=reverse?clear.slice().reverse():clear;
     const selected=types.map((type,i)=>{
      const [u,v]=seats[Math.floor((i+offset)*seats.length/n)];
      return [u,v,type];
     });
     test(selected);
    }
   }
   for(const ratio of [null,1,.62,0,.3]){
    const x=seats.outer*ratio+seats.inner*(1-ratio);
    const rows=(ratio===null?available:seats.rows.map(({z})=>[-1,1].map(side=>root.Corridor.local(c,seats.x+side*x,z,0))))
     .filter(pair=>pair.every(Boolean));
    const count=Math.ceil(n/2);
    if(rows.length<count)continue;
    for(let start=0;start<=Math.min(3,rows.length-count);start++){
     for(let stop=rows.length-1;stop>=Math.max(start+count-1,rows.length-4);stop--){
      const selected=Array.from({length:count},(_,i)=>rows[start+Math.round(i*(stop-start)/Math.max(1,count-1))]);
      for(const skip of n%2?[0,1,n-1,n,Math.floor(n/2)]:[-1]){
       const points=selected.flat().filter((_,i)=>i!==skip).map(([u,v],i)=>[u,v,types[i]]);
       test(points);
      }
     }
    }
   }
  }
  // Two or more non-collinear rows. Stagger odd counts. Include perimeter
  // solutions for deep recesses and sparse layouts with little headroom.
  const typical=clamp(2,Math.round(Math.sqrt(n*length/Math.max(.01,width))),n);
  for(const rows of new Set([Math.ceil(n/2),Math.ceil(n/3),typical,typical-1,n])){
   if(rows<1||rows>n||n>2&&rows<2)continue;
   for(const inset of [0,.16,.245,.31])for(const fraction of [.5,.38,.57])for(const phase of (g.lamps.length||n%rows||rows===n?[-1,0,1]:[0])){
    const list=[];
    for(let j=0;j<rows;j++){
     const idx=phase<0?rows-1-j:j;
     const count=Math.floor((idx+1)*n/rows+.5)-Math.floor(idx*n/rows+.5);
     const v=rows===1?.5:round(clamp(.035,(fraction+(rows-2*fraction)*j/(rows-1)+phase*.074)/rows,.965));
     for(let i=0;i<count;i++){
      const u=count>1?inset+(1-2*inset)*i/(count-1):rows===n||!inset?((j+(phase<0?1:0))%2?1-inset:inset):.5;
      list.push([round(u),v,types[list.length]]);
     }
    }
    test(avoid(list,0));
    if(base.route&&list.some(p=>p[0]===.5))test(avoid(list,1));
   }
  }
  // Refine one station at a time around the best grid. Preserve shared
  // crossbars, but let left/right and front/back overhangs differ.
  let current=choices.reduce((a,b)=>!a||a.score>b.score?b:a,null);
  if(current)for(const step of [.04,.013]){
   for(const station of [...new Set(current.points.map(p=>p[1]))]){
    const initial=current.points,offset=step*width/Math.max(.01,length);
    for(const [du,dv] of [[0,offset],[0,-offset],[step,0],[-step,0]]){
     const shifted=initial.map(([u,v,type])=>{
      if(v!==station)return [u,v,type];
      return [u===1||u===0?u:round(u+du),round(v+dv),type];
     });
     if(!S.validPoints(shifted))continue;
     const before=choices.length;
     test(shifted);
     if(choices.length>before&&choices[before].score<current.score)current=choices[before];
    }
   }
  }
  choices.sort((a,b)=>a.score-b.score);
  let best=choices[0],failure='';
  if(k.limit&&best){
   let verified=null;
   for(const d of choices.slice(0,8))if(!inadmissible(K.run(d),true)){verified=d;break;}
   if(verified)best=verified;else failure='Для проверенных схем не подтверждён заданный допуск.';
  }
  if(!best){best=fallback;failure=seats?'Нет подходящей схемы на траверсах. '+reason:reason||'Нет допустимой схемы. Измените число подвесов или перепад.';}
  return {...best,tried,failure};
 }
 function project(s){
  const g=sample(s),k=s.kit;
  const next=JSON.stringify([s.room?.height,s.room?.width,s.room?.length,k.route,k.points?.map(p=>p[2]),k.type,k.wall,k.gsm,k.density,k.material,k.tube,k.wire,k.lamp,k.extra,k.fittings,k.uniform,k.limit]);
  if(next!==key){answer=search(s,g);key=next;}
  return answer;
 }
 root.FormaAuto={sample,project,search,check,clash,inadmissible};
})(globalThis);
