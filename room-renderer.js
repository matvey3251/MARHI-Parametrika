(function(root){
 'use strict';let gl=null,canvas=null,program=null,buffer=null,error='',attempted=false,redraw=()=>{};
 const vertex=`attribute vec3 aPosition, aWorld, aColor;
attribute float aMaterial, aFold, aOpacity;
uniform vec2 uScale, uDepth;uniform float ortho;
varying vec3 world, tint;
varying vec3 surface;
void main(){
 gl_Position=ortho>0.?vec4(aPosition.xy*uScale/ortho,(aPosition.z-ortho-32.)/60.,1.):vec4(aPosition.xy*uScale,uDepth.x*aPosition.z+uDepth.y,aPosition.z);
 world=aWorld; tint=aColor; surface=vec3(aMaterial,aFold,aOpacity);
}`;
 const fragment=`precision highp float;
varying vec3 world, tint, surface;
uniform sampler2D grainMap, spots;
uniform bool selective;
uniform vec4 sheet;
uniform vec3 optics; // diffuse transmission, scattering, gloss
uniform vec3 room, eye, lamp;
uniform vec4 windows;
uniform vec4 lighting;
uniform vec3 model;
uniform bool cutaway;
// Coordinates in metres. The same finish is continuous across triangle boundaries.
float noise2(vec2 uv){return texture2D(grainMap,uv/256.).r;}
float hash(vec2 p){return fract(sin(dot(mod(p,89.),vec2(23.41,47.51)))*19531.71);}
float cloud(vec2 p){return .48*noise2(p)+.29*noise2(p*2.15)+.15*noise2(p*4.5)+.08*noise2(p*9.);}
float ramp(float v,float size,float edge){return 1.-smoothstep(size-edge,size+edge,abs(v));}
vec3 oak(vec2 p,float width,float height){
 float row=floor(p.x/width);
 vec2 board=vec2(p.x/width,p.y/height+hash(vec2(row,5.2))*2.);
 vec2 id=floor(board),st=fract(board);
 float value=hash(id+1.3);
 vec2 d=min(1.-st,st)*vec2(width,height);
 float seam=1.-smoothstep(.00015,.002,min(d.x,d.y));
 vec2 q=p+value*23.;
 float ripple=cloud(q*vec2(8.,1.4))-.5;
 float g=q.x+.012*ripple+.0025*noise2(q*vec2(23.,3.8));
 float grain=cloud(vec2(g*165.,q.y*2.8))-.5;
 float pore=noise2(vec2(g*500.,q.y*14.))-.5;
 float tone=1.+.16*(value-.5)+.18*grain+.105*pore+.14*ripple-.18*seam;
 return vec3(.79,.65,.49)*tone;
}
vec3 outlook(vec3 ray,float day){
 vec2 v=vec2(atan(ray.z,max(abs(ray.x),.001)),asin(clamp(ray.y,-1.,1.)));
 vec3 sky=mix(vec3(1.,.992,.93),vec3(.62,.81,.95),smoothstep(.02,.53,v.y));
 sky+=.16*(cloud(v*10.)-.45);
 float horizon=.33*(cloud(vec2(v.x*6.,7.))-.52)-.016;
 float leaf=cloud(v*vec2(32.,42.))-.5;
 float mass=smoothstep(-.043,.05,horizon+.17*leaf-v.y);
 vec3 trees=mix(vec3(.32,.43,.27),vec3(.82,.85,.58),clamp(.53+leaf*1.6+v.y,0.,1.));
 vec3 landscape=mix(sky,trees,mass);
 return mix(vec3(.067,.098,.16),landscape,clamp(day*1.25,0.,1.));
}
void main(){
 vec3 p=world;
 float w=room.x,l=room.y,h=room.z;
 float m=floor(surface.x+.5), day=lighting.x, glow=lighting.y, finish=lighting.z;
 float side=w-abs(p.x), end=l-p.z, top=h-p.y;
 vec3 ray=normalize(p-eye);
 vec2 uv=vec2(p.x+p.z,p.y+.37*p.x);
 vec3 col=tint;
 if(m==0.){gl_FragColor=vec4(tint,surface.z);return;}
 // A mask identifies illuminated inserts. The soft field adds nearby bounce.
 float spill=selective?texture2D(spots,clamp(p.xz/vec2(12.,28.)+.5,0.,1.)).r:1.;
 if(m>=3.&&m<=12.)glow*=.22+1.25*optics.x;
 bool hasLamp=m==14.||m==15.;
 if(hasLamp)m-=13.;
 if(selective){
  if(hasLamp)glow=min(1.,glow*1.3);
  else if(m<=2.)glow*=.22*spill;
  else if(m!=16.)glow*=spill;
 }
 if(m==16.){
  vec3 glass=mix(vec3(.48+.25*day),lamp*1.5,min(1.,glow*1.5));
  gl_FragColor=vec4(clamp(glass,0.,1.),1.);return;
 }
 // The sheet is a diffuse transmitter. Keep depth testing, scatter the
 // source through the folded wall, and filter bounce onto the room.
 if(m==1.||m==2.){
  float fold=clamp(surface.y,0.,1.);
  vec3 n=vec3(tint.g,-sqrt(max(0.,1.-dot(tint.gb,tint.gb))),tint.b);
  vec3 viewDir=-ray;
  if(dot(n,viewDir)<0.)n=-n;
  float facing=clamp(dot(n,viewDir),0.,1.);
  vec3 halfDir=normalize(viewDir+normalize(vec3(-.72,.63,lighting.w)));
  float sheen=pow(max(0.,dot(n,halfDir)),mix(32.,6.,sheet.a))+.32*pow(1.-facing,3.);
  vec2 st=m==2.?p.xz:uv;
  float fibre=(noise2(st*vec2(88.,920.))-.5)*.11+(noise2(st.yx*vec2(210.,680.))-.5)*.065+(cloud(st*37.)-.5)*.17;
  float layer=m==2.?dot(p.xz,vec2(.707,.707)):p.y;
  float ridge=sin(layer*2300.)*.03+sin(layer*480.)*.012;
  ridge*=1.-smoothstep(.55,3.8,length(eye-p));
  float pattern=mix(ridge+.035*(noise2(st*138.)-.5),fibre,sheet.a);
  float edgeShade=m==1.?(.79+.21*smoothstep(0.,.39,fold)):1.;
  float profile=m==2.?1.:.22+.58*fold+.16*tint.r;
  float scatter=optics.y;
  float pass=optics.x*mix(.68,1.,facing*.65+scatter*.35);
  float power=clamp(pass*glow*1.72,0.,1.);
  vec3 stock=sheet.rgb*mix(vec3(.94,.97,1.),vec3(1.,.985,.935),sheet.a);
  vec3 base=stock*tint.r*(.225+day*.87)*(.82+.18*fold)*(selective?.85:1.);
  vec3 lit=lamp*mix(sheet.rgb,sqrt(sheet.rgb),scatter)*(.40+mix(profile,.74,.5*scatter))*(.62+.52*tint.r);
  col=(base*(1.-power*.56)+lit*power)*edgeShade;
  col+=day*sheen*optics.z;
  col*=1.+pattern*finish;
 }else if(m==20.){
  col=mix(vec3(.77,.78,.79),vec3(1.7,1.57,1.38),.4+.6*lighting.y);
 }else if(m==17.||m==18.||m==19.||m==21.||m==22.){
  // Cut-outs in the bottom skin are actual discarded fragments, so the
  // supporting metalwork is visible through them from both sides.
  if((m==18.||m==19.)&&abs(tint.y)>.8){
   vec2 st=m==18.?p.xz:p.zx;
   vec2 cell=abs(mod(st+vec2(.025,.055),vec2(.05,.11))-vec2(.025,.055));
   if(length(vec2(cell.x,max(cell.y-.021,0.)))<.0057||
      (abs(cell.y-.048)<.0025&&cell.x<.006))discard;
  }
  if(m==21.&&abs(tint.x)>.8&&abs(mod(p.z+.045,.09)-.045)<.017&&abs(mod(p.y,.056)-.028)<.005)discard;
  // Brushed aluminium. Use each tube face normal, not one constant
  // colour for all three visible faces of the rail and its supports.
  vec3 n=tint/max(.0001,length(tint));
  if(dot(n,ray)>0.)n=-n;
  vec3 ref=reflect(ray,n);
  float sky=.5+.5*n.y;
  float edge=pow(1.-clamp(-dot(ray,n),0.,1.),3.);
  float key=.5+.5*dot(n,normalize(vec3(-.72,.8,.42)));
  float bands=.5+.5*sin(ref.y*10.+ref.x*2.7+.2);
  float grain=(noise2(vec2((p.x+p.z)*220.,p.y*2450.))-.5)*.032;
  float shine=.25+.23*sky+.24*key+.11*bands+.15*edge+grain*finish;
  col=shine*vec3(.88,.96,1.04)+vec3(.065,.055,.05)*day+.018*glow*lamp;
  if(m==18.||m==19.||m==21.)col=mix(col,vec3(shine),.68)*.83;
  if(m==22.)col*=.49;
 }else if(m==3.){
  // Window reflections use the reflected view ray and planes of the room.
  vec3 reflected=vec3(-ray.x,ray.yz);
  float t=(windows.w-p.y)/(abs(ray.y)<.001?.001:ray.y);
  vec2 hit=p.xz+t*reflected.xz;
  float reflection=ramp(hit.x,model.x,.11)*ramp(hit.y,model.y,.18)*step(0.,t);
  reflection*=.73+.27*cloud(hit*7.);
  float mirrorWall=(w-p.x)/max(.001,reflected.x);
  vec2 wallHit=p.yz+mirrorWall*reflected.yz;
  float cove=ramp(wallHit.x-h+.1,.036,.056)*ramp(wallHit.y,l,.23);
  float fresnel=.14+.26*pow(1.-abs(ray.x),3.);
  vec3 refl=vec3(.185,.174,.146)+lamp*glow*(reflection+.83*cove+.07);
  col=mix(outlook(ray,day),refl,fresnel*(1.-.69*day));
 }else{
  float ao=1.-.22*exp(-7.*max(0.,side))-.16*exp(-7.*max(0.,end))-.13*exp(-8.*max(0.,top))-.18*exp(-12.*abs(p.y));
  // Do not shadow the surface against itself.
  if(m==4.)ao+=.18;
  if(m==5.)ao+=.13;
  if(m==6.||m==7.)ao+=.16*exp(-7.*max(0.,end));
  if(m==8.&&side<.011)ao+=.22;
  float dx=max(0.,w+p.x),az=lighting.w;
  float sy=p.y+dx*model.z,sz=p.z-dx*az;
  float z=mod(sz+l-.8,windows.x)-.5*windows.x;
  float edge=.012+.038*dx;
  float sun=ramp(z,windows.y,edge)*ramp(sy-(h+.2)*.5,(h-1.)*.5,edge);
  sun*=ramp(sz,l-.8,edge)*(1.-.83*ramp(z,.026,edge*.62))*(1.-.64*ramp(sy-h+1.23,.019,edge*.62))*windows.z;
  float sky=day*(.53+.45*exp(-dx*.52)+.18*smoothstep(-l,l,-p.z));
  float falloff=max(abs(p.z)-model.y,0.);
  float dist=length(vec3(max(abs(p.x)-model.x,0.),(p.y-windows.w)*.8,falloff));
  vec3 light=vec3(.2,.206,.24)+sky*vec3(.94,.99,1.04)+day*sun*vec3(.39,.349,.27);
  light+=lamp*glow*(.135+.54*exp(-dist*.65));
  light+=lamp*glow*(.6*exp(-abs(top)*2.8)*exp(-abs(w-p.x)*1.25)+.38*exp(-abs(end)*4.-abs(top)*1.7));
  if(m==4.){
   col=mix(vec3(.77,.74,.69),oak(p.xz,.186,2.4),finish);
   float shadow=ramp(p.z,1.89,.26)*exp(-4.5*abs(w-p.x-.24));
   float foot=ramp(p.x-w+.28,.17,.06)*(exp(-24.*abs(p.z-1.625))+exp(-24.*abs(p.z+1.575)));
   if(eye.x<=w||!cutaway)ao*=1.-.36*shadow-.29*foot;
   float gloss=pow(1.-abs(ray.y),3.)*(.8+.2*noise2(p.xz*vec2(115.,2.)));
   col+=gloss*vec3(.32,.36,.41)*day*windows.z;
  }else if(m==6.||m==7.||m==9.){
   vec3 wood=m==9.?oak(p.xz,.2,4.):oak(vec2(p.x,p.y+4.),.54,16.);
   col=mix(tint,wood*(m==6.?.87:.72),finish);
  }else if(m==8.||m==5.){
   float plaster=.048*(noise2(uv*214.)-.5)+.075*(cloud(uv*3.)-.5);
   col=vec3(.925,.906,.856)+plaster*finish;
   if(p.x>w-.01){
    float dz=abs(mod(p.z+.76,1.52)-.76);
    ao*=1.-.23*ramp(dz,.575,.067)*ramp(p.y-1.79,.746,.07)*ramp(p.z,2.1,.07);
   }
   if(m==5.)ao*=1.-.23*exp(-.85*abs(p.x))*ramp(p.z,model.y,.65);
  }else if(m==10.){
   float x=mod(p.z+.76,1.52)-.76,y=p.y-1.84;
   float offset=sign(floor((p.z+.76)/1.52))*.21;
   vec3 art=vec3(.916,.87,.764);
   if(length(vec2(x-offset,y-.18))<.32)art=vec3(.714,.367,.213);
   if(length(vec2(x+.28+offset,y+.566))<.591)art=vec3(.246,.309,.282);
   if(abs(x-.17+offset)<.079&&y<.156)art=vec3(.14,.155,.14);
   if(abs(offset)<.01){
    art=vec3(.89,.82,.71);
    if(abs(x)<.31&&y>-.5&&y<.38)art=vec3(.19,.254,.23);
    if(length(vec2(x+.1,y-.33))<.26)art=vec3(.84,.59,.32);
    if(y<-.12&&x<.02)art=vec3(.55,.278,.175);
   }
   col=mix(tint,art+.077*(noise2(uv*318.)-.5),finish);
  }else if(m==11.){
   col+=finish*.13*(noise2(uv*390.)-.5);
  }
  col*=light*clamp(ao,.3,1.);
  if(m==12.)col=mix(vec3(.47+.25*day),lamp*1.22,glow);
 }
 // Soft highlight roll-off retains detail on the illuminated folds.
 vec3 bright=max(vec3(0.),col-.87);
 col=min(col,vec3(.87))+.13*(1.-exp(-bright*7.7));
 gl_FragColor=vec4(col,surface.z);
}`;
 function initialise(stage){attempted=true;try{canvas=document.createElement('canvas');canvas.className='room-gl-canvas';canvas.setAttribute('aria-hidden','true');canvas.style.pointerEvents='none';gl=canvas.getContext('webgl',{alpha:false,antialias:true,preserveDrawingBuffer:false});if(!gl)throw Error('WebGL недоступен');const compile=(type,source)=>{const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;};program=gl.createProgram();gl.attachShader(program,compile(gl.VERTEX_SHADER,vertex));gl.attachShader(program,compile(gl.FRAGMENT_SHADER,fragment));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));buffer=gl.createBuffer();
   // Tiled band-limited noise for plaster, veneer, grain and the diffuse skyline.
   const pixels=new Uint8Array(256*256);let seed=9573;
   for(let i=0;i<pixels.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;pixels[i]=seed>>>24;}
   gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
   gl.texImage2D(gl.TEXTURE_2D,0,gl.LUMINANCE,256,256,0,gl.LUMINANCE,gl.UNSIGNED_BYTE,pixels);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.generateMipmap(gl.TEXTURE_2D);
   stage.prepend(canvas);
   canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();error='Контекст WebGL потерян. Перезагрузите страницу.';api.active=false;redraw();});
  }catch(e){console.warn('Room renderer:',e);error='3D-комната недоступна на этом устройстве. Потолок можно редактировать отдельно.';gl=null;canvas?.remove();canvas=null;}}
 function eye(camera){const f=camera.basis().forward;return camera.target.map((v,i)=>v-f[i]*camera.distance);}
 const api={active:false,cleanView:false,textured:false,begin(stage,s,view,callback){redraw=callback;this.studio=view==='mounts'||view==='lights'||(view==='model'&&!s.room?.enabled);
   this.parallel=view==='mounts';
   const enabled=(!!s.room?.enabled&&view==='model')||(this.studio&&!!root.FormaMetal&&s.cables);if(enabled&&!attempted)initialise(stage);this.active=enabled&&!!gl&&!error.includes('Контекст');if(canvas)canvas.style.display=this.active?'block':'none';return this.active;},status:()=>({ready:!!gl,textured:api.textured,error}),eye};
 function color(face,s){if(face.opacity<1)return face.color||[1,1,1];if(face.room){const [a,b,c]=face.v,u=b.map((v,i)=>v-a[i]),v=c.map((q,i)=>q-a[i]),n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...n)||1,k=.86+.14*Math.abs((n[0]*.3+n[1]*.8+n[2]*.4)/l);return(face.color||[1,1,1]).map(v=>v*k);}
  if(face.kind===2)return [.51,.57,.66];const [a,b,c]=face.v.map(p=>CeilingEdit.warp(p,s)),u=b.map((v,i)=>v-a[i]),v=c.map((q,i)=>q-a[i]);let n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];if(face.kind===3){const scale=Math.hypot(...n)||1;return n.map(v=>v/scale);}if(n[1]>0)n=n.map(v=>-v);const len=Math.hypot(...n)||1,az=s.lightDirection*Math.PI/180,el=s.lightElevation*Math.PI/180,L=[Math.cos(az)*Math.cos(el),-Math.sin(el),Math.sin(az)*Math.cos(el)],dot=n.reduce((sum,v,i)=>sum+v/len*L[i],0),lit=Math.max(0,(dot+s.shadowSoftness)/(1+s.shadowSoftness)),occlusion=face.kind?.16*(1-s.shadowSoftness):0,shade=(255-s.shadowStrength*(155*(1-lit)+65*occlusion))/255;return[shade,n[0]/len,n[2]/len];}
 function triangles(faces){return faces.flatMap(f=>Array.from({length:f.v.length-2},(_,i)=>({...f,v:[f.v[0],f.v[i+1],f.v[i+2]],fold:f.kind===0?(i===0?[0,0,1]:[0,1,1]):null,texture:false})));}
 const materials={glass:3,floor:4,ceiling:5,panel:6,door:7,wall:8,bench:9,picture:10,seat:11,strip:12,bulb:16,socket:13};
 function lamp(k){
  const stops=[[2200,1,.62,.3],[3000,1,.785,.536],[4000,1,.882,.732],[5000,1,.944,.865],[6500,.97,.986,1]];
  const i=Math.max(1,stops.findIndex(v=>v[0]>=k)),a=stops[i-1],b=stops[i],t=Math.min(1,Math.max(0,(k-a[0])/(b[0]-a[0])));
  return a.slice(1).map((v,j)=>v+(b[j+1]-v)*t);
 }
 let spotTexture=null,spotKey=null;
 function updateSpots(centers){
  const key=JSON.stringify(centers);
  if(key===spotKey)return;
  spotKey=key;
  const w=128,h=256,pixels=new Uint8Array(w*h);
  for(const [x,,z] of centers){
   const u=(x/12+.5)*w-.5,v=(z/28+.5)*h-.5;
   for(let j=Math.max(0,Math.floor(v-26));j<=Math.min(h-1,v+26);j++)
    for(let i=Math.max(0,Math.floor(u-30));i<=Math.min(w-1,u+30);i++){
     const d=((i-u)*12/w)**2+((j-v)*28/h)**2,k=j*w+i;
     pixels[k]=Math.min(255,pixels[k]+Math.round(148*Math.exp(-d*.79)));
    }
  }
  gl.activeTexture(gl.TEXTURE1);
  if(!spotTexture)spotTexture=gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,spotTexture);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.LUMINANCE,w,h,0,gl.LUMINANCE,gl.UNSIGNED_BYTE,pixels);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.activeTexture(gl.TEXTURE0);
 }
 api.render=function(faces,s,camera,W,H,dpr,centers=[]){if(!this.active)return;const w=Math.round(W*dpr),h=Math.round(H*dpr);if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}gl.viewport(0,0,w,h);gl.clearColor(.91,.95,.98,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.depthMask(true);gl.disable(gl.CULL_FACE);gl.disable(gl.BLEND);gl.useProgram(program);gl.uniform2f(gl.getUniformLocation(program,'uScale'),2*camera.focal(H)/W,2*camera.focal(H)/H);const near=Math.max(camera.near,Math.min(.1,camera.distance/250)),far=10000;gl.uniform2f(gl.getUniformLocation(program,'uDepth'),(far+near)/(far-near),-2*far*near/(far-near));
  const r=RoomModel.clean(s.room),panes=RoomModel.windowLayout(r),uniform=k=>gl.getUniformLocation(program,k);
  this.textured=r.textures;
  const parallel=this.parallel?camera.distance:0;
  if(gl.uniform1f)gl.uniform1f(uniform('ortho'),parallel);
  updateSpots(centers);
  gl.uniform1i(uniform('spots'),1);
  const hue=root.FormaKit?root.FormaKit.rgb(s.kit):[1,1,1];
  const o=root.FormaKit?.optics?.(s.kit)||{transmission:.4,scatter:.8,gloss:.1};
  gl.uniform3f(uniform('optics'),o.transmission,o.scatter,o.gloss);
  gl.uniform4f(uniform('sheet'),...hue,s.kit?.material==='pla'?0:1);
  gl.uniform1i(uniform('selective'),s.selective?1:0);
  gl.uniform1i(uniform('cutaway'),r.cutaway?1:0);
  gl.uniform3f(uniform('eye'),...eye(camera));gl.uniform3f(uniform('room'),r.width/2,r.length/2,r.height);
  gl.uniform3f(uniform('lamp'),...lamp(s.kelvin??3000));
  gl.uniform4f(uniform('windows'),(r.length-1.6)/panes.length,(panes[0].z1-panes[0].z0)/2,r.windows?1:0,3.5-s.drop);
  gl.uniform4f(uniform('lighting'),(s.daylight??78)/100,(s.glow??72)/100,r.textures?1:0,.51*Math.sin(s.lightDirection*Math.PI/180));
  gl.uniform3f(uniform('model'),s.width/2,s.length/2,.22+.56*Math.sin(s.lightElevation*Math.PI/180));
  const d=root.Suspension&&root.FormaMetal&&s.cables?Suspension.snapshot(s):null;
  const all=triangles(faces);
  if(s.kit?.route&&(!this.studio||this.parallel)&&!faces.some(f=>f.routePart))all.push(...triangles(Corridor.visible(r,s.kit.route,this.hideRoute)));
  if(!this.studio)all.push(...RoomModel.mesh(s.room,eye(camera),CeilingEdit.support(s).span,d||s.kit?.route?null:s.cables));
  let hardware;
  if(d){
   hardware=FormaMetal.prepareScene(gl,d,s.kit||FormaKit.clean(),camera,H,parallel);
   all.push(...hardware.lines);
  }else if(s.cables)for(const cable of CeilingEdit.cables(s))all.push(...RoomModel.cableMesh(CeilingEdit.warp(cable.upper,s),CeilingEdit.warp(cable.lower,s)));
  function submit(data,mode){gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.DYNAMIC_DRAW);for(const [name,size,offset]of [['aPosition',3,0],['aWorld',3,3],['aColor',3,6],['aMaterial',1,9],['aFold',1,10],['aOpacity',1,11]]){const a=gl.getAttribLocation(program,name);gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,size,gl.FLOAT,false,48,offset*4);}gl.drawArrays(mode,0,data.length/12);}
  const serviceIds={tray:18,side:19,led:20,rim:21,strut:22,body:22,hanger:22,trim:17};
  function data(faces){
   const out=[];
   for(const f of faces){
    const rgb=color(f,s),id=f.routePart?serviceIds[f.routePart]:f.room?(materials[f.material]||13):f.kind===0?1:f.kind===1?2:f.kind===3?17:13;
    for(let index=0;index<f.v.length;index++){
     const p=f.v[index],world=f.room?p:CeilingEdit.warp(p,s);
     const fold=f.fold?.[index]??(id===2?1:0);
     out.push(...camera.space(p),...world,...rgb,f.lit?id+13:id,fold,f.opacity??1);
    }
   }
   return out;
  }
  gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1,1);submit(data(all.filter(f=>(f.opacity??1)>=.999)),gl.TRIANGLES);gl.disable(gl.POLYGON_OFFSET_FILL);
  if(hardware){hardware.draw(W,near,far);gl.useProgram(program);}
  if(!this.cleanView){const lines=[];for(const f of faces)if(f.kind===0||f.kind===1)f.v.forEach((p,i)=>{for(const q of [p,f.v[(i+1)%f.v.length]])lines.push(...camera.space(q),0,0,0,.42,.45,.49,0,0,1);});submit(lines,gl.LINES);}
  const glass=all.filter(f=>(f.opacity??1)<.999).sort((a,b)=>b.v.reduce((sum,p)=>sum+camera.space(p)[2],0)-a.v.reduce((sum,p)=>sum+camera.space(p)[2],0));gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);submit(data(glass),gl.TRIANGLES);gl.depthMask(true);gl.disable(gl.BLEND);
 };
 api.snapshot=function(overlay){if(!this.active)return overlay;redraw();const output=document.createElement('canvas');output.width=overlay.width;output.height=overlay.height;const context=output.getContext('2d');context.drawImage(canvas,0,0,output.width,output.height);if(!this.cleanView)context.drawImage(overlay,0,0);return output;};
 root.RoomRenderer=api;if(typeof module!=='undefined')module.exports={vertex,fragment,triangles,eye,lamp};
})(globalThis);
