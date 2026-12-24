(function(root){
 'use strict';
 const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
 const pair=p=>Array.isArray(p)&&Number.isFinite(p[0])&&Number.isFinite(p[1]);
 function clean(s){
  const points=(Array.isArray(s.curvePoints)?s.curvePoints:[]).filter(pair).slice(0,20)
   .map(([t,d])=>[clamp(t,.012,.988),clamp(d,-2,2)]).sort((a,b)=>a[0]-b[0])
   .filter(([t],i,a)=>!i||t-a[i-1][0]>=.00999);
  const bulbs=Array.isArray(s.bulbs)?s.bulbs.filter(pair).slice(0,800).map(p=>p.slice(0,2).map(v=>clamp(v,-.5,.5))):null;
  return {curveType:['smooth','poly'].includes(s.curveType)?s.curveType:'line',curvePoints:points,
   selective:s.selective===true,showBulbs:s.showBulbs!==false,bulbs};
 }
 // Crosswise displacement is relative to the offset/tilt sliders.
 const base=(s,t)=>(s.lineOffset||0)+(s.lineTilt||0)*(1-Math.abs(s.lineOffset||0))*(2*t-1);
 const node=(s,t,x)=>[t,clamp(x,-.97,.97)-base(s,t)];
 const knots=s=>[[0,base(s,0)],...(s.curvePoints||[]).map(([t,d])=>[t,clamp(base(s,t)+d,-.97,.97)]),[1,base(s,1)]];
 function evaluator(s){
  if(!s.curvePoints?.length||s.curveType==='line')return t=>base(s,t);
  const points=knots(s),slopes=points.slice(1).map(([t,x],i)=>(x-points[i][1])/(t-points[i][0]));
  const tangent=points.map((_,i)=>{
   if(!i)return slopes[0];
   if(i===slopes.length)return slopes[i-1];
   const a=slopes[i-1],b=slopes[i];
   return a*b>0?2*a*b/(a+b):0;
  });
  return t=>{
   let i=0;
   while(i<points.length-2&&points[i+1][0]<t)i++;
   const [a,x]=points[i],[b,y]=points[i+1],h=b-a,u=clamp((t-a)/h,0,1);
   if(s.curveType==='poly')return x+(y-x)*u;
   return x+(y-x)*u*u*(3-2*u)+h*u*(1-u)*((1-u)*tangent[i]-u*tangent[i+1]);
  };
 }
 function preset(s,name){
  const wave=name==='islands',rules={...s.rules,wave};
  if(!wave){rules.density=rules.depth=name!=='calm';}
  return {rules,waveAmplitude:wave&&(!s.waveAmplitude||s.waveAmplitude===.12)?.22:s.waveAmplitude};
 }
 // Keep the plan positions, not array indices, when tessellation changes.
 const anchor=(c,s)=>[c.p[0]/s.width,c.p[1]/s.length];
 function nearest(cells,x,z,used){
  let index=-1,best=Infinity;
  cells.forEach(({p},i)=>{
   if(used?.has(i))return;
   const d=(x-p[0])**2+(z-p[1])**2;
   if(d<best){best=d;index=i;}
  });
  return index;
 }
 function pattern(cells,s){
  const used=new Set(),out=[];
  const n=Math.min(cells.length,Math.min(18,Math.max(3,Math.round(s.length*1.6))));
  for(let i=0;i<n;i++){
   const t=(i+.5)/n;
   const index=nearest(cells,.29*s.width*Math.sin(t*5*Math.PI+.6),s.length*(t-.5),used);
   used.add(index);out.push(anchor(cells[index],s));
  }
  return out;
 }
 function lamps(cells,s){
  const result=new Map();
  if(!s.selective)return result;
  const list=s.bulbs??pattern(cells,s);
  for(const [k,[x,z]] of list.entries()){
   if(result.size===cells.length)break;
   const index=nearest(cells,x*s.width,z*s.length,result);
   if(index!==-1)result.set(index,k);
  }
  return result;
 }
 function move(cells,s,from,to){
  const occupied=lamps(cells,s);
  const result=(s.bulbs??pattern(cells,s)).slice();
  if(from!==-1&&!occupied.has(from))return result;
  if(to===-1&&from!==-1)result.splice(occupied.get(from),1);
  else if(cells[to]&&!occupied.has(to)){
   if(from===-1)result.push(anchor(cells[to],s));
   else result[occupied.get(from)]=anchor(cells[to],s);
  }
  return result;
 }
 // Real scene objects are placed after deformation. They never enter fabrication exports.
 function fixtures(indices,cells,s,surface,inverted,warp){
  const out=[],centers=[];
  for(const index of indices.keys()){
   const c=cells[index],depth=s.depth*(s.rules.depth?1-s.depthGain+s.depthGain*c.f:1);
   const p=warp([c.p[0],surface(...c.p)+(inverted?depth:0),c.p[1]],s);
   const radius=clamp(Math.sqrt(Math.abs(c.poly.reduce((v,a,i)=>{
    const b=c.poly[(i+1)%c.poly.length];return v+a[0]*b[1]-b[0]*a[1];
   },0))*.5)*.165,.016,.047);
   const [x,y,z]=[p[0],p[1]+radius+.068,p[2]];
   centers.push(Object.assign([x,y,z],{room:true,radius}));
   if(s.showBulbs===false)continue;
   const point=(r,h,i)=>Object.assign([x+r*Math.cos(i*Math.PI/5),y+h,z+r*Math.sin(i*Math.PI/5)],{room:true});
   const band=(a,h,b,k,material,color)=>{
    for(let i=0;i<10;i++){
     const v=[point(a,h,i),point(a,h,i+1),point(b,k,i+1),point(b,k,i)];
     if(a===0)v.shift();else if(b===0)v.pop();
     out.push({v,kind:4,room:true,material,color});
    }
   };
   const metal=[.28,.235,.19];
   const globe=[[0,-1],[.7,-.72],[1,-.12],[.92,.45],[.46,1.04],[0,1.04]];
   for(let j=1;j<globe.length;j++){
    const [a,h]=globe[j-1],[b,k]=globe[j];
    band(a*radius,h*radius,b*radius,k*radius,'bulb',[1,.9,.67]);
   }
   const neck=radius*1.72;
   band(.48*radius,radius,.48*radius,neck,'socket',metal);
   band(.48*radius,neck,0,neck,'socket',metal);
   const mount=(s.room?.enabled?s.room.height:3.5)-y;
   // A decorative bulb in the service zone has no confirmed support.
   // Do not depict its cord as penetrating the tray.
   const conflict=s.kit?.route&&root.Corridor.blocked(s.room||{length:14,height:4.2},s.kit.route,[x,y,z]);
   if(mount>neck&&!conflict)band(.002,neck,.002,mount,'socket',metal);
  }
  return {faces:out,centers};
 }
 function lightColor(s,shade,bulb){
  const power=s.glow/100,kelvin=clamp((s.kelvin-2200)/4300,0,1);
  const target=[255,163+89*kelvin,64+191*kelvin];
  const base=bulb?141:shade;
  return 'rgb('+target.map(v=>Math.round(base*(1-power)+power*v)).join(',')+')';
 }
 // Identify the sources in the dedicated top view even at low zoom.
 function highlights(ctx,centers,project,s,focal){
  if(!s.showBulbs||!s.glow)return;
  ctx.save();
  for(const p of centers){
   const [x,y,depth]=project(p);
   if(depth<=.01)continue;
   const r=clamp(p.radius*focal/depth,4.2,36),outer=3*r;
   const gradient=ctx.createRadialGradient(x,y,0,x,y,outer);
   const cold=s.kelvin>4600,ray=cold?'160,215,255':'255,178,42';
   gradient.addColorStop(0,'rgba('+ray+',.97)');
   gradient.addColorStop(.38,'rgba('+ray+',.44)');
   gradient.addColorStop(1,'rgba('+ray+',0)');
   ctx.globalAlpha=Math.sqrt(s.glow/100);
   ctx.fillStyle=gradient;ctx.fillRect(x-outer,y-outer,2*outer,2*outer);
   ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=cold?'#f4fcff':'#fffbe6';ctx.fill();
   ctx.strokeStyle=cold?'#428bb7':'#b97616';ctx.lineWidth=1.2;ctx.stroke();
  }
  ctx.restore();
 }
 const design={highlights,lightColor,clean,base,node,knots,evaluator,preset,anchor,nearest,pattern,lamps,move,fixtures};
 if(typeof module!=='undefined')module.exports=design;
 root.FormaDesign=design;
})(globalThis);

