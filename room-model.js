(function(root){
 'use strict';
 const defaults=()=>({enabled:true,width:3,length:12,height:3.8,cutaway:true,textures:true});
 function clean(value){const r=defaults();for(const [k,min,max]of [['width',2.4,8],['length',9,24],['height',3.75,6]])if(Number.isFinite(value?.[k]))r[k]=Math.max(min,Math.min(max,value[k]));for(const k of ['enabled','cutaway','textures'])if(typeof value?.[k]==='boolean')r[k]=value[k];return r;}
 const point=p=>Object.assign(p,{room:true});
 // Photo coordinates refer to the unmodified 600x800 corridor photograph.
 const patches={wall:[[455,55],[590,55],[590,310],[455,310]],left:[[70,12],[220,12],[220,100],[70,100]],floor:[[145,785],[475,785],[361,560],[252,559]],ceiling:[[10,8],[245,8],[245,110],[80,140]],door:[[264,466],[306,466],[306,549],[264,549]],poster:[[416,434],[453,424],[453,541],[416,525]],metal:[[306,20],[365,20],[349,165],[298,165]]};
 function homography(quad){const [[x0,y0],[x1,y1],[x2,y2],[x3,y3]]=quad,dx1=x1-x2,dx2=x3-x2,sx=x0-x1+x2-x3,dy1=y1-y2,dy2=y3-y2,sy=y0-y1+y2-y3,den=dx1*dy2-dx2*dy1;let g=0,h=0;if(Math.abs(sx)+Math.abs(sy)>1e-10&&Math.abs(den)>1e-10){g=(sx*dy2-dx2*sy)/den;h=(dx1*sy-sx*dy1)/den;}return [x1-x0+g*x1,x3-x0+h*x3,x0,y1-y0+g*y1,y3-y0+h*y3,y0,g,h,1];}
 const maps=Object.fromEntries(Object.entries(patches).map(([k,v])=>[k,homography(v)]));
 function uv(material,u,v){const m=maps[material]||maps.wall,q=m[6]*u+m[7]*v+1,x=(m[0]*u+m[1]*v+m[2])/600,y=(m[3]*u+m[4]*v+m[5])/800;return[x,q-y,q];}
 function mesh(input,eye=[0,5,-10],supportSpan=8){const r=clean(input),w=r.width/2,l=r.length/2,h=r.height,faces=[];const hide=side=>r.cutaway&&({left:eye[0]<-w,right:eye[0]>w,back:eye[2]>l,front:eye[2]<-l,roof:eye[1]>h,floor:eye[1]<0}[side]);
  function quad(v,material='wall',color=[.9,.9,.88],side='',texture=true){if(hide(side))return;const p=v.map(point),coords=[[0,0],[1,0],[1,1],[0,1]].map(([u,v])=>uv(material,u,v));for(const ids of (material==='floor'?[[0,2,1],[0,3,2]]:[[0,1,2],[0,2,3]]))faces.push({v:ids.map(i=>p[i]),uv:ids.map(i=>coords[i]),color,texture,room:true,material,kind:4,side});}
  function box(x0,y0,z0,x1,y1,z1,material,color,side='',texture=true,skipTop=false){const p=[[x0,y0,z0],[x1,y0,z0],[x1,y1,z0],[x0,y1,z0],[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]];for(const ids of [[0,3,2,1],[4,5,6,7],[0,1,5,4],[3,7,6,2],[0,4,7,3],[1,2,6,5]])if(!(skipTop&&ids[0]===3))quad(ids.map(i=>p[i].slice()),material,color,side,texture);}
  // The near end is an open entrance. Cutaway hides only the camera-side shell.
  quad([[-w,0,-l],[w,0,-l],[w,0,l],[-w,0,l]],'floor',[1,1,1],'floor');
  box(-w,-.15,-l,w,0,l,'wall',[.72,.74,.75],'floor',false,true);
  box(-w,h,-l,w,h+.16,l,'ceiling',[.94,.94,.92],'roof');
  box(-w-.12,0,-l,-w,h,l,'left',[.97,.97,.94],'left');box(w,0,-l,w+.12,h,l,'wall',[.97,.97,.95],'right');
  // Solid rear wall around a real doorway, rather than a door pasted over a wall.
  box(-w,0,l,-.52,h,l+.12,'wall',[.92,.93,.9],'back');box(.52,0,l,w,h,l+.12,'wall',[.92,.93,.9],'back');box(-.52,2.2,l,.52,h,l+.12,'wall',[.92,.93,.9],'back');
  box(-.48,0,l+.025,.48,2.14,l+.065,'door',[1,1,1],'back');
  for(const x of [-.54,.48])box(x,0,l-.03,x+.06,2.2,l+.035,'metal',[.48,.5,.5],'back',false);
  box(-.54,2.14,l-.03,.54,2.2,l+.035,'metal',[.48,.5,.5],'back',false);
  for(const side of ['left','right']){const x=side==='left'?-w+.015:w-.015;box(x-.015,0,-l,x+.015,.13,l,'wall',[.25,.27,.27],side,false);}
  // Flush door leaves, transom and display boards reproduce the photo's details.
  for(const z of [-2.7,1.3]){box(-w+.008,.02,z,-w+.065,2.18,z+.92,'left',[.93,.93,.89],'left');box(-w+.065,.95,z+.73,-w+.105,1.03,z+.8,'metal',[.25,.27,.28],'left',false);}
  box(-w+.02,2.3,-2.7,-w+.07,3.2,-1.78,'wall',[.22,.27,.29],'left',false);
  for(let i=0;i<5;i++){const z=-3.5+i*1.35;box(w-.065,1.15,z,w-.015,2.15,z+.78,'poster',[1,1,1],'right');}
  for(const z of [-supportSpan/2+.2,0,supportSpan/2-.2]){
   box(-w,h-.15,z-.07,w,h-.025,z+.07,'left',[.94,.95,.93]);
   for(const x of [-.18,.18]){box(x-.055,h-.165,z-.055,x+.055,h-.15,z+.055,'metal',[.55,.59,.63],'',false);box(x-.011,3.55,z-.011,x+.011,h-.165,z+.011,'metal',[.52,.57,.62],'',false);box(x-.04,3.55,z-.045,x+.04,3.565,z+.045,'metal',[.52,.57,.62],'',false);}
  }
  for(const z of [-2.8,0,2.8])box(-.035,3.49,z-.5,.035,3.51,z+.5,'metal',[1,1,.95],'',false);
  return faces;
 }
 function bounds(input){const r=clean(input);return[-r.width/2-.12,r.width/2+.12].flatMap(x=>[-.15,r.height+.16].flatMap(y=>[-r.length/2,r.length/2+.12].map(z=>point([x,y,z]))));}
 function cableMesh(a,b){const out=[],d=b.map((v,i)=>v-a[i]),len=Math.hypot(...d);if(len<1e-8)return out;const n=d.map(v=>v/len),ref=Math.abs(n[1])<.9?[0,1,0]:[1,0,0],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],v=cross(n,ref),vl=Math.hypot(...v),u=v.map(t=>t/vl),w=cross(n,u);const ring=(p,i)=>point(p.map((q,j)=>q+.002*(u[j]*Math.cos(i*Math.PI/4)+w[j]*Math.sin(i*Math.PI/4))));for(let i=0;i<8;i++){const q=[ring(a,i),ring(b,i),ring(b,i+1),ring(a,i+1)];for(const k of [[0,1,2],[0,2,3]])out.push({v:k.map(i=>q[i]),room:true,kind:4,color:[.35,.4,.46],texture:false});}return out;}
 root.RoomModel={defaults,clean,mesh,bounds,uv,homography,patches,cableMesh};if(typeof module!=='undefined')module.exports=root.RoomModel;
})(globalThis);
