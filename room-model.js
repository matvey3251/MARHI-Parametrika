(function(root){
 'use strict';
 const defaults=()=>({designVersion:2,enabled:true,width:5.2,length:14,height:4.2,cutaway:true,finishVersion:1,textures:true,windows:true});
 function clean(value){const r=defaults();for(const [key,min,max]of [['width',3.6,8],['length',10,24],['height',3.8,6]])if(Number.isFinite(value?.[key]))r[key]=Math.max(min,Math.min(max,value.designVersion===2?value[key]:Math.max(r[key],value[key])));for(const key of ['enabled','cutaway','windows'])if(typeof value?.[key]==='boolean')r[key]=value[key];if(value?.finishVersion===1&&typeof value.textures==='boolean')r.textures=value.textures;return r;}
 function windowLayout(input){const r=clean(input),count=Math.max(3,Math.round(r.length/3)),margin=.8,pitch=(r.length-2*margin)/count,width=Math.min(2.1,pitch*.76);return Array.from({length:count},(_,i)=>({z0:-r.length/2+margin+i*pitch+(pitch-width)/2,z1:-r.length/2+margin+i*pitch+(pitch+width)/2,bottom:.6,top:r.height-.4}));}
 const point=p=>Object.assign(p,{room:true});
 // Shared model of the six suspension axes. "joint" is a reserved volume,
 // not an anchor, a hole pattern or a fabrication component.
 function supportParts(input,span=8,visible=true){
  const {height:h,width}=clean(input),parts=[];
  for(const [row,z] of [-span/2+.2,0,span/2-.2].entries()){
   const add=(key,id,x,y0,y1,dx,dz,color)=>parts.push({key,id,row,lo:[x-dx,y0,z-dz],hi:[x+dx,y1,z+dz],color});
   add('beam',null,0,h-.15,h-.025,width/2,.07,[.91,.93,.95]);
   if(!visible)continue;
   for(const [side,x] of [-.18,.18].entries()){
    const id=row*2+side;
    add('joint',id,x,h-.025,h,.055,.055,[.83,.56,.27]);
    add('head',id,x,h-.165,h-.15,.055,.055,[.55,.59,.63]);
    add('rod',id,x,3.55,h-.165,.011,.011,[.52,.57,.62]);
    add('foot',id,x,3.55,3.565,.04,.045,[.52,.57,.62]);
   }
  }
  return parts;
 }
 function mesh(input,eye=[0,5,-10],supportSpan=8,visible=true){const r=clean(input),w=r.width/2,l=r.length/2,h=r.height,faces=[];const hide=side=>r.cutaway&&({left:eye[0]<-w,right:eye[0]>w,back:eye[2]>l,front:eye[2]<-l,roof:eye[1]>h,floor:eye[1]<0}[side]);
  function quad(v,material='wall',color=[.9,.9,.88],side='',texture=true){if(hide(side))return;const p=v.map(point);for(const ids of (material==='floor'?[[0,2,1],[0,3,2]]:[[0,1,2],[0,2,3]]))faces.push({v:ids.map(i=>p[i]),color,texture:r.textures&&['wall','door','floor','bench','ceiling','seat','picture','panel'].includes(material),opacity:material==='glass'?.91:1,room:true,material,kind:4,side});}
  function box(x0,y0,z0,x1,y1,z1,material,color,side='',texture=true,skipTop=false){const p=[[x0,y0,z0],[x1,y0,z0],[x1,y1,z0],[x0,y1,z0],[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]];for(const ids of [[0,3,2,1],[4,5,6,7],[0,1,5,4],[3,7,6,2],[0,4,7,3],[1,2,6,5]])if(!(skipTop&&ids[0]===3))quad(ids.map(i=>p[i].slice()),material,color,side,texture);}
  // The near end is an open entrance. Cutaway hides only the camera-side shell.
  quad([[-w,0,-l],[w,0,-l],[w,0,l],[-w,0,l]],'floor',[.82,.83,.81],'floor');
  box(-w,-.15,-l,w,0,l,'wall',[.72,.74,.75],'floor',false,true);
  box(-w,h,-l,w,h+.16,l,'ceiling',[.98,.98,.96],'roof');
  box(w,0,-l,w+.12,h,l,'wall',[.95,.95,.92],'right');
  // Solid rear wall around a real doorway, rather than a door pasted over a wall.
  box(-w,0,l,-.52,h,l+.12,'wall',[.92,.93,.9],'back');box(.52,0,l,w,h,l+.12,'wall',[.92,.93,.9],'back');box(-.52,2.2,l,.52,h,l+.12,'wall',[.92,.93,.9],'back');
  box(-.48,0,l+.025,.48,2.14,l+.065,'door',[.64,.68,.67],'back');
  for(const x of [-.54,.48])box(x,0,l-.03,x+.06,2.2,l+.035,'metal',[.48,.5,.5],'back',false);
  box(-.54,2.14,l-.03,.54,2.2,l+.035,'metal',[.48,.5,.5],'back',false);
  if(!r.windows)box(-w-.12,0,-l,-w,h,l,'wall',[.95,.95,.92],'left');
  else {const windows=windowLayout(r),top=windows[0].top,bottom=windows[0].bottom;box(-w-.12,0,-l,-w,bottom,l,'wall',[.95,.95,.92],'left');box(-w-.12,top,-l,-w,h,l,'wall',[.95,.95,.92],'left');let end=-l;
   for(const win of windows){box(-w-.12,bottom,end,-w,top,win.z0,'wall',[.95,.95,.92],'left');end=win.z1;const {z0,z1}=win,frame=[.24,.29,.32],x0=-w-.025,x1=-w+.035,t=.045;
    for(const z of [z0,z1-t])box(x0,bottom,z,x1,top,z+t,'window-frame',frame,'left');for(const y of [bottom,top-t])box(x0,y,z0,x1,y+t,z1,'window-frame',frame,'left');
    const mid=(z0+z1)/2;box(x0,bottom,mid-.018,x1,top,mid+.018,'window-mullion',frame,'left');box(x0,top-.85,z0,x1,top-.82,z1,'window-mullion',frame,'left');box(-w-.025,bottom-.045,z0-.045,-w+.14,bottom,z1+.045,'window-sill',[.89,.9,.88],'left');
    quad([[-w+.01,bottom+t,z0+t],[-w+.01,top-t,z0+t],[-w+.01,top-t,z1-t],[-w+.01,bottom+t,z1-t]],'glass',[.65,.83,.91],'left');
   }box(-w-.12,bottom,end,-w,top,l,'wall',[.95,.95,.92],'left');
  }
  for(const [x,side]of [[-w+.015,'left'],[w-.015,'right']])box(x-.015,0,-l,x+.015,.075,l,'plinth',[.84,.85,.82],side,false);
  // A continuous joinery wall frames the door. Recessed trim, reveal and pull.
  for(const [a,b] of [[-w,-.55],[.55,w]])box(a,.01,l-.055,b,h-.065,l-.006,'panel',[.68,.54,.39],'back');
  box(-.55,2.21,l-.055,.55,h-.065,l-.006,'panel',[.68,.54,.39],'back');
  box(-w,h-.06,l-.061,w,h-.032,l-.02,'strip',[1,.9,.72],'back');
  box(.341,.96,l-.013,.382,1.08,l+.025,'metal',[.21,.19,.16],'back');
  box(.21,1.02,l-.041,.38,1.045,l-.012,'metal',[.32,.29,.26],'back');
  // Gallery triptych, slim dark frames and a floating upholstered bench.
  for(const z of [-1.52,0,1.52]){
   box(w-.064,1.12,z-.55,w-.013,2.56,z+.55,'metal',[.18,.16,.13],'right');
   box(w-.066,1.14,z-.53,w-.064,2.54,z+.53,'picture',[.9,.86,.78],'right');
  }
  box(w-.08,h-.12,-l,w-.02,h-.08,l,'strip',[1,.92,.72],'right');
  box(w-.49,.46,-1.89,w-.075,.523,1.89,'seat',[.61,.54,.44],'right');
  box(w-.5,.4,-1.9,w-.07,.46,1.9,'bench',[.69,.67,.61],'right',false);for(const z of [-1.6,1.6])box(w-.44,0,z,w-.13,.4,z+.055,'bench-base',[.32,.37,.38],'right',false);
  for(const p of visible===null?[]:supportParts(r,supportSpan,visible))box(...p.lo,...p.hi,p.key==='beam'?'beam':'metal',p.color,'',false);

  return faces;
 }
 function bounds(input){const r=clean(input);return[-r.width/2-.12,r.width/2+.12].flatMap(x=>[-.15,r.height+.16].flatMap(y=>[-r.length/2,r.length/2+.12].map(z=>point([x,y,z]))));}
 function cableMesh(a,b){const out=[],d=b.map((v,i)=>v-a[i]),len=Math.hypot(...d);if(len<1e-8)return out;const n=d.map(v=>v/len),ref=Math.abs(n[1])<.9?[0,1,0]:[1,0,0],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],v=cross(n,ref),vl=Math.hypot(...v),u=v.map(t=>t/vl),w=cross(n,u);const ring=(p,i)=>point(p.map((q,j)=>q+.002*(u[j]*Math.cos(i*Math.PI/4)+w[j]*Math.sin(i*Math.PI/4))));for(let i=0;i<8;i++){const q=[ring(a,i),ring(b,i),ring(b,i+1),ring(a,i+1)];for(const k of [[0,1,2],[0,2,3]])out.push({v:k.map(i=>q[i]),room:true,kind:4,color:[.35,.4,.46],texture:false});}return out;}
 root.RoomModel={supportParts,defaults,clean,mesh,bounds,windowLayout,cableMesh};if(typeof module!=='undefined')module.exports=root.RoomModel;
})(globalThis);
