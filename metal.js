/* Hardware study, millimetres. Nominal envelope only. Local +Y towards the cable. */
(function(root){
 'use strict';
 const {sin,cos,PI,hypot}=Math,turn=2*PI;
 const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),mul=(a,n)=>a.map(v=>v*n);
 const cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u];
 const unit=a=>mul(a,1/(hypot(...a)||1));
 const points=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n));
 const steel=[.76,.81,.87],rope=[.54,.59,.65],zinc=[.64,.7,.76],dark=[.22,.28,.36],alu=[.66,.72,.76],bronze=[.95,.62,.27];
 function make(n,k,upper,exploded,scene=null){
  const lite=!!scene?.lite;
  const vertices=[],labels=[],lo=[Infinity,Infinity,Infinity],hi=lo.map(v=>-v);
  const angle=n.angle*PI/180,sg=(n.upper[0]>=n.lower[0]?1:-1),sx=sin(angle)*sg,sy=cos(angle),sign=upper?-1:1;
  let transform=([x,y,z])=>[sign*x,sign*y,z];
  const plain=transform;
  if(scene){const c=cos(scene.angle),s=sin(scene.angle);transform=p=>{const [x,y,z]=plain(p);return [x*c+z*s,y+z*(scene.slope||0),z*c-x*s];};}
  const mark=(name,p,side)=>labels.push([name,transform(p),side]);
  function vertex(p,N,C){
   for(let i=0;i<3;i++){lo[i]=Math.min(lo[i],p[i]);hi[i]=Math.max(hi[i],p[i]);}
   vertices.push(...p,...N,...C);
  }
  function quad(a,b,c,d,C){
   const normal=unit(cross(sub(b,a),sub(d,a)));
   if(!hypot(...normal))return;
   for(const p of [a,b,c,a,c,d])vertex(p,normal,C);
  }
  function join(a,b,c){
   for(let i=1;i<a.length;i++)quad(a[i-1],a[i],b[i],b[i-1],c);
  }
  function box(x,y,z,w,h,d,c){
   const a=Array.from({length:8},(_,i)=>transform([x+(i&1?w:-w)/2,y+(i&2?h:-h)/2,z+(i&4?d:-d)/2]));
   for(const [u,v,t,s] of [[0,1,3,2],[4,5,7,6],[1,3,7,5],[0,2,6,4],[0,1,5,4],[2,3,7,6]])quad(a[u],a[v],a[t],a[s],c);
  }
  function lathe(x,y,z,rings,C=steel,count=32,across=false){
   let last;
   for(const [h,r] of rings){
    const row=points(lite?Math.min(8,count):count,t=>transform(across?[x+r*cos(t*turn),y+r*sin(t*turn),z+h]:[x+r*cos(t*turn),y+h,z+r*sin(t*turn)]));
    if(last)join(last,row,C);last=row;
   }
  }
  const cylinder=(x,y,z,r,h,C=steel,count=32,side=false)=>lathe(x,y,z,[[0,.001],[0,r*.91],[.22,r],[h-.22,r],[h,r*.91],[h,.001]],C,count,side);
  function tube(path,r,C,seg=12){
   if(lite)seg=Math.min(seg,6);let last,axis;
   for(const [i,p] of path.entries()){
    const tan=unit(sub(path[Math.min(path.length-1,i+1)],path[Math.max(0,i-1)]));
    if(!axis)axis=Math.abs(tan[2])>.94?[1,0,0]:[0,0,1];
    const v=unit(cross(axis,tan));axis=unit(cross(tan,v));
    const a=points(seg,t=>transform(add(p,add(mul(axis,cos(t*turn)*r),mul(v,sin(t*turn)*r)))));
    if(last)join(last,a,C);last=a;
   }
  }
  function thread(x,y,z,r,h,pitch){if(lite)return;
   tube(points(Math.ceil(h/pitch*14),t=>[x+r*sin(t*turn*h/pitch),y+t*h,z+r*cos(t*turn*h/pitch)]),pitch*.25,zinc,5);
  }
  // Pierce each quarter plate and the tube skins with a circular bore.
  function skin(x,z,w,d,y,h,r,head,C){
   const circle=(R,Y)=>points(40,t=>transform([x+R*cos(t*turn),Y,z+R*sin(t*turn)]));
   const rect=Y=>points(40,t=>{
    const a=cos(t*turn),b=sin(t*turn);
    const l=Math.min(Math.abs(((a*x>0?w*Math.sign(x):0)-x)/(a||1e-8)),Math.abs(((b*z>0?d*Math.sign(z):0)-z)/(b||1e-8)));
    return transform([x+a*l,Y,z+b*l]);
   });
   const base=circle(r,y),top=circle(head,y+h);
   join(rect(y+h),top,C);join(rect(y),base,mul(C,.78));join(base,top,dark);
   // Fill square corners at the changes of side.
   for(const Y of [y,y+h]){
    const edge=rect(Y);
    for(const X of [0,Math.sign(x)*w])for(const Z of [0,Math.sign(z)*d]){
     const j=Math.floor((Math.atan2(Z-z,X-x)/turn+1)%1*40);
     const corner=transform([X,Y,Z]);
     quad(corner,edge[j],edge[j+1],edge[j+1],C);
    }
   }
  }
  const H=upper?50:25,width=upper?50:40,wall=upper?2:k.tube,e=+exploded,plate=18*e;
  if(upper&&n.steel){
   // The scene already contains the full crossmember. A matching cutaway
   // of the assumed open channel is shown in the isolated hardware view.
   if(!scene){
    box(0,-31.5,0,156,3,42,alu);
    for(const side of [-1,1]){
     box(0,-16.5,side*19.5,156,27,3,alu);
     box(0,-1.5,side*15,156,3,12,steel);
    }
    mark('Траверса · эскиз',[62,-17,21],-1);
   }
   const nut=-7.5-10*e;
   box(0,nut,0,21,9,34,zinc);
   for(const s of [-1,1])box(s*10.5,nut,0,.15,4,27,dark);
   cylinder(0,plate-17,0,4.2,17.4,steel);
   thread(0,plate-16.5,0,4.19,15.8,1.3);
   lathe(0,plate,0,[[0,.01],[0,17.6],[.4,18],[2,18],[2.4,17.6],[2.4,.01]],zinc);
   mark('Закладная гайка',[-10,nut,15],1);
   if(e)mark('Резьбовой хвостовик',[4.2,plate-10,0],-1);
   mark('Опора обушка',[16,plate+1,7],-1);
  }else if(upper&&n.direct){
   // The mounting interface is sketched only up to the face of the
   // substrate. No embedment, hole depth or anchor product is inferred.
   if(!scene||scene.base){
    box(0,-20,0,168,24,142,[.71,.72,.72]);
    mark('Основание · условно',[-59,-12,71],1);
   }
   for(const side of [-1,1]){
    box(side*60,plate-4,0,.12,8,90,alu);
    box(0,plate-4,side*45,120,8,.12,alu);
   }
   for(const x of [-40,40])for(const z of [-26,26]){
    skin(x,z,60,45,plate-8,8,5.3,5.3,alu);
    const y=plate+e*15;
    lathe(x,y,z,[[0,5.25],[0,10],[.3,10.5],[1.7,10.5],[2,10],[2,5.25],[0,5.25]],steel,28);
    lathe(x,y+2+e*7,z,[[0,4.7],[0,7.6],[.65,8.9],[7.2,8.9],[8,7.6],[8,4.7],[0,4.7]],zinc,6);
    cylinder(x,plate-8,z,4.4,22+e*22,steel);
    thread(x,y+8+e*7,z,4.35,5.6,1.35);
   }
   cylinder(0,plate,0,18,2.4,zinc);
   mark('Опорная пластина',[-54,plate-4,45],1);
   mark('Крепёж · по расчёту',[40,plate+11+e*22,26],-1);
   mark('Шайба',[-40,plate+1+e*15,34],1);
  }else{
  if(!scene)for(const s of [-1,1])box(s*(width-wall)/2,-H/2,0,wall,H-2*wall,86,alu);
  for(const s of [-1,1]){
   box(0,plate+1,s*17.5,40,2,.08,steel);
   box(s*20,plate+1,0,.08,2,35,steel);
  }
  for(const x of [-12.5,12.5])for(const z of [-10.5,10.5]){
   if(!scene)skin(x,z,width/2,43,-wall,wall,2.7,2.7,alu);
   if(!scene)skin(x,z,width/2,43,-H,wall,2.7,2.7,alu);
   skin(x,z,20,17.5,plate,2.4,2.7,4.9,steel);
   const length=upper?70:40,y=plate+2.55+e*27;
   lathe(x,y,z,[[-length,.01],[-length,1.92],[-length+.6,2.27],[-2.35,2.27],[-.18,4.64],[0,4.45],[0,.001]],zinc);
   thread(x,y-length+.6,z,2.27,Math.min(length-4,17),.8);
   box(x,y+.01,z,4.8,.05,1,dark);box(x,y+.01,z,1,.05,4.8,dark);
   const washer=-H-1.3-e*9,ny=washer-5-11*e;
   lathe(x,washer,z,[[0,2.6],[0,7.2],[.16,7.5],[1.08,7.5],[1.25,7.2],[1.25,2.6],[0,2.6]],steel);
   lathe(x,ny,z,[[.9,2.55],[.9,3.8],[1.35,4.62],[4.4,4.62],[5,4.1],[5,2.55],[.9,2.55]],zinc,6);
   lathe(x,ny,z,[[0,2.5],[0,3.3],[.42,3.9],[1.3,3.9],[1.3,2.5],[0,2.5]],steel);
   lathe(x,ny,z,[[0,2.45],[0,3.2],[.24,3.2]],dark);
  }
  mark(upper?'Лоток 50 × 50':'Рама 40 × 25',[width/2,-H*.5,37],1);
  mark('М5 × '+(upper?70:40),[-12.5,plate+2.6+27*e,10.5],-1);
  mark('Гайка М5',[-12.5,-H-5-20*e,10.5],-1);
  if(e)mark('Шайба',[12.5,-H-1-9*e,10.5],1);
  }
  transform=plain;
  for(const s of [-1,1]){
   cylinder(10*s,plate+2.3,0,4.2,1.5,zinc);
   for(let j=0;j<3;j++)cylinder(10*s,plate+2.37+j*.4,0,4.5-j*.42,.48,steel);
  }
  tube([[-10,plate+2.4,0],...points(42,t=>[-10*cos(PI*t),plate+14+10*sin(PI*t),0]),[10,plate+2.4,0]],3,steel,28);
  mark('Обушок Ø6',[sg*-10,plate+13,0],-1);
  // Section through the load plane. Flip the assembly for the upper end.
  transform=([x,y,z])=>[sign*(sy*x+sx*y),sign*(plate+14-sx*x+sy*y),z];
  const type=upper?0:k.type,pin=4+e*22;
  function clevis(y,r=3.1){
   const off=e*26;
   cylinder(0,y,-13+off,r,28,zinc,32,true);
   cylinder(0,y,-16+off,5.1,3.4,bronze,6,true);
   cylinder(0,y,10.5+off,4.45,3.5,zinc,6,true);
   cylinder(0,y,14+off,3.4,1,dark,28,true);
   for(const s of [-1,1]){
    lathe(0,y,7.5*s,[[-2.3,3.2],[-2.3,5.6],[-1.95,6],[1.95,6],[2.3,5.6],[2.3,3.2],[-2.3,3.2]],steel,36,true);
   }
  }
  let tip;
  if(type===0){
   clevis(pin);
   tube([[0,pin, -7.5],...points(40,t=>[0,pin+18+7.5*sin(t*PI),-7.5*cos(t*PI)]),[0,pin,7.5]],3,steel,28);
   mark('Палец скобы',[0,pin,13+26*e],1);
   mark('D-скоба',[0,pin+18,7.5],-1);tip=pin+22.5;
  }else if(type===1){
   for(const s of [1,-1]){
    const y=s===1?pin:pin+122+e*26;
    clevis(y);
    for(const side of [-1,1])box(0,y+9*s,side*7.5,11,18,4.5,steel);
    box(0,y+17*s,0,11,5,19.5,zinc);
    const start=s>0?y+19:y-49;
    cylinder(0,start,0,2.75,30,zinc);thread(0,start+.3,0,2.73,29.3,1);
    cylinder(0,y+(s>0?26:-31),0,5.8,5,steel,6);
   }
   const y=pin+31+e*13;
   cylinder(0,y,0,6.6,60,steel,6);
   for(const h of [0,57])cylinder(0,y+h,0,7.2,3,zinc);
   for(const h of [14,46])cylinder(0,y+h,5.62,1.65,.18,dark,20,true);
   mark('Вилка с пальцем',[0,pin,11+26*e],1);
   mark('Муфта М6',[0,y+27,6],-1);mark('Контргайка',[0,pin+93+26*e,5],1);
   tip=pin+122+26*e-3.1;
  }else{
   const a=pin+12;
   tube([...points(36,t=>[0,a-9*sin(t*PI),9*cos(t*PI)]),...points(36,t=>[0,a+24+9*sin(t*PI),-9*cos(t*PI)]),[0,a,9]],3,steel,28);
   thread(0,a+1,9,3,14,1);
   cylinder(0,a+3+13*e,9,5.85,18,zinc,6);
   mark('Винтовая муфта',[0,a+12+13*e,13],1);
   tip=a+30;
  }
  // Groove, return eye, swage and laid outer wires.
  const center=tip+7.25+e*16;
  const eye=(radius,z)=>[[-2.2,center+22,z],[-radius*.84,center+5,z],...points(48,t=>[-radius*cos(t*PI),center-radius*sin(t*PI),z]),[radius*.84,center+5,z],[2.2,center+22,z]];
  tube(eye(7.7,0),.74,zinc,16);
  for(const s of [-1,1])tube(eye(8.7,2.1*s),.8,steel,16);
  tube(eye(10,0),1.98,rope,20);
  const end=center+78+e*16;
  for(const s of [-1,1]){
   const h=s>0?end:center+48+16*e;
   cylinder(2.2*s,center+22,0,lite?2:1.42,h-center-22,rope,14);
   if(!lite)for(let i=0;i<6;i++)tube(points(110,t=>{
    const y=center+22+(h-center-22)*t,angle=(i/6+y/21)*turn;
    return [s*2.2+1.35*cos(angle),y,1.35*sin(angle)];
   }),.65,rope,8);
  }
  const crimp=center+23+e*15;
  function sleeve(y,r,col){
   let last;
   for(const [dy,w] of [[0,r-.3],[.4,r],[14.5,r],[15,r-.3]]){
    const row=points(40,t=>transform([(w+2.35)*cos(turn*t),y+dy,w*sin(turn*t)]));
    if(last)join(last,row,col);last=row;
   }
   for(const h of [0,15]){
    const outer=points(40,t=>transform([(r+2.05)*cos(turn*t),y+h,(r-.3)*sin(turn*t)]));
    const inner=points(40,t=>transform([4.3*cos(turn*t),y+h,1.86*sin(turn*t)]));
    join(outer,inner,zinc);
   }
  }
  sleeve(crimp,3.54,alu);
  for(const h of [2.4,11.8])lathe(0,crimp+h,0,[[0,3.55],[.35,3.55]],zinc);
  mark('Коуш Ø4',[-8,center,2],-1);mark('Опрессовка',[4,crimp+9,1],1);mark('Трос Ø4',[2.2,end-9,0],-1);
  return {end:transform([2.2,end-1,0]),mesh:new Float32Array(vertices),labels,center:mul(add(lo,hi),.5),size:sub(hi,lo)};
 }
 const vert=`attribute vec3 pos,norm,color;
 uniform vec3 X,Y,Z,center;
 uniform vec2 scale;
 varying vec3 normal,base,world;
 void main(){
  vec3 p=pos-center;
  gl_Position=vec4(dot(X,p)*scale.x,dot(Y,p)*scale.y,-dot(Z,p)*.001,1.);
  normal=vec3(dot(X,norm),dot(Y,norm),dot(Z,norm));
  base=color;world=pos;
 }`;
 const frag=`precision highp float;
 varying vec3 normal,base,world;
 void main(){
  vec3 N=normalize(normal);
  if(N.z<0.)N=-N;
  vec3 R=reflect(vec3(0.,0.,-1.),N);
  float sky=.26+.56*smoothstep(-.18,.33,R.y)+.4*exp(-abs(R.y+.49)*5.);
  float key=pow(max(0.,dot(R,normalize(vec3(-.72,.72,.4)))),12.);
  float strip=exp(-abs(R.x-.37)*24.)*.76+exp(-abs(R.y+.21)*31.)*.61;
  float noise=fract(sin(dot(floor(world*24.),vec3(3.127,78.233,25.89)))*7241.31)-.5;
  float diffuse=max(0.,dot(N,normalize(vec3(-.55,.84,.42))));
  vec3 shade=mix(vec3(.63,.76,.93),vec3(1.,.98,.93),smoothstep(-.5,.4,R.y));
  vec3 c=base*shade*(.19+sky*.78+.23*diffuse+noise*.055)+vec3((strip+key)*.7);
  c+=vec3(.17)*pow(1.-N.z,4.);
  gl_FragColor=vec4(c,1.);
 }`;
 let gl,P,B,cache,body;
 function setup(canvas){
  gl=canvas.getContext('webgl',{antialias:true,alpha:true,preserveDrawingBuffer:true});if(!gl)return false;
  P=gl.createProgram();
  for(const [kind,src] of [[gl.VERTEX_SHADER,vert],[gl.FRAGMENT_SHADER,frag]]){
   const shader=gl.createShader(kind);gl.shaderSource(shader,src);gl.compileShader(shader);
   if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))return false;
   gl.attachShader(P,shader);
  }
  gl.linkProgram(P);if(!gl.getProgramParameter(P,gl.LINK_STATUS))return false;
  gl.useProgram(P);B=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,B);
  ['pos','norm','color'].forEach((a,i)=>{const j=gl.getAttribLocation(P,a);gl.enableVertexAttribArray(j);gl.vertexAttribPointer(j,3,gl.FLOAT,false,36,i*12);});
  gl.enable(gl.DEPTH_TEST);gl.clearColor(0,0,0,0);return true;
 }
 function paint(canvas,figure,n,k,upper,e,yaw,pitch,zoom){
  const w=figure.clientWidth,h=figure.clientHeight;
  if(!w||!h)return;
  if(!B&&!setup(canvas))return false;
  const dpr=Math.min(devicePixelRatio||1,2),cw=Math.round(w*dpr),ch=Math.round(h*dpr);
  if(canvas.width!==cw||canvas.height!==ch){canvas.width=cw;canvas.height=ch;}
  const key=[n.id,n.direct,n.steel,k.type,k.tube,upper,e].join();
  if(cache!==key){body=make(n,k,upper,e);gl.bufferData(gl.ARRAY_BUFFER,body.mesh,gl.STATIC_DRAW);cache=key;}
  gl.viewport(0,0,cw,ch);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  const X=[cos(yaw),0,sin(yaw)],Y=[sin(yaw)*sin(pitch),cos(pitch),-cos(yaw)*sin(pitch)],Z=cross(X,Y);
  const loc=name=>gl.getUniformLocation(P,name),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const {center,mesh,labels,size}=body;
  const margin=w>640?143:w>430?95:12;
  const s=zoom*Math.min((w-2*margin)/(size[0]+size[2]*.58),(h-22)/(size[1]+size[2]*.52));
  for(const [key,v] of Object.entries({X,Y,Z,center}))gl.uniform3fv(loc(key),v);
  gl.uniform2f(loc('scale'),2*s/w,2*s/h);gl.drawArrays(gl.TRIANGLES,0,mesh.length/9);
  const project=p=>[w/2+s*dot(X,sub(p,center)),h/2-s*dot(Y,sub(p,center))];
  figure.setAttribute('viewBox','0 0 '+w+' '+h);
  const marks=[];
  if(w>430)for(const side of [-1,1]){
   const items=labels.map(([t,p,d])=>[t,...project(p),d]).filter(([,x,y,d])=>d===side&&x>=0&&x<w&&y>=0&&y<h).sort((a,b)=>a[2]-b[2]);
   const tx=side===1?w-15:15,bend=side===1?w-margin:margin,sz=w<650?11:13;
   let last=-20;
   items.forEach(([title,x,y],i)=>{
    const yy=Math.min(h-15-(items.length-i-1)*32,Math.max(28,y,last+32));last=yy;
    marks.push('<path d="M'+x+' '+y+' L'+bend+' '+yy+' H'+tx+'" fill="none" stroke="#90a5bc" stroke-width="1"/><circle cx="'+x+'" cy="'+y+'" r="3" stroke="white" fill="#db8538"/><text x="'+tx+'" y="'+(yy-6)+'" fill="var(--ink)" text-anchor="'+(side===1?'end':'start')+'" font-size="'+sz+'">'+title+'</text>');
   });
  }
  figure.innerHTML=marks.join('');
  return true;
 }
  // Fastener arrays share the detail view's shader, millimetre geometry and depth buffer with the room.
 const storage=new WeakMap();
 function initScene(gl){
  const prog=gl.createProgram();
  const vertex=`attribute vec3 pos,norm,color;
  uniform vec3 X,Y,Z,origin;
  uniform vec2 lens,depth;uniform float ortho;
  varying vec3 normal,base,world;
  void main(){
   vec3 v=vec3(dot(X,pos),dot(Y,pos),dot(Z,pos))*.001+origin;
   gl_Position=ortho>0.?vec4(v.xy*lens/ortho,(v.z-ortho-32.)/60.,1.):vec4(v.xy*lens,depth.x*v.z+depth.y,v.z);
   normal=vec3(dot(X,norm),dot(Y,norm),-dot(Z,norm));base=color;world=pos;
  }`;
  for(const [kind,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,frag]]){
   const shader=gl.createShader(kind);gl.shaderSource(shader,src);gl.compileShader(shader);
   if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
   gl.attachShader(prog,shader);
  }
  gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));
  const map=new Map(),api={prog,map,loc:key=>gl.getUniformLocation(prog,key)};
  storage.set(gl,api);return api;
 }
 // Camera basis vectors are transformed by R^T. Mesh endpoints need R.
 function toWorld(v,ex){return [ex[0]*v[0]-ex[2]*v[2],v[1],ex[2]*v[0]+ex[0]*v[2]];}
 function prepareScene(gl,d,k,camera,height,ortho){
  const api=storage.get(gl)||initScene(gl),batch=[],lines=[],basis=camera.basis(),used=new Set();
  for(const n of Suspension.nodes(d)){
   if(!d.points)n.type=k.type;
   const a=n.lower,b=n.upper;
   const ex=n.offset>1e-8?[(b[0]-a[0])/n.offset,0,(b[2]-a[2])/n.offset]:[1,0,0],ez=[-ex[2],0,ex[0]];
   const toLocal=v=>[v[0]*ex[0]+v[2]*ex[2],v[1],v[0]*ez[0]+v[2]*ez[2]];
   const axis=toLocal;
   const ends=[];
   for(const upper of [false,true]){
    if(upper&&n.blocked)continue;
    const p=upper?b:a,origin=camera.space(Suspension.fixed(p)),size=camera.focal(height)/(ortho||Math.max(.05,origin[2]));
    const detail=size>1050&&origin[2]>camera.near;
    const tubeDir=upper?[0,0,1]:unit(sub(n.axis[1],n.axis[0]));
    const tx=tubeDir[0]*ex[0]+tubeDir[2]*ex[2],tz=tubeDir[0]*ez[0]+tubeDir[2]*ez[2];
    const angle=Math.atan2(tx,tz),slope=tubeDir[1]/Math.max(.001,Math.hypot(tx,tz));
    const key=[upper,n.direct,n.steel,!!ortho,upper?0:n.type,n.angle.toFixed(5),detail,angle.toFixed(5),slope.toFixed(5)].join(':');
    let cached=api.map.get(key);
    if(!cached){
     const result=make({...n,upper:[1],lower:[0]},{...k,type:n.type},upper,false,{lite:!detail,angle,slope,base:!!ortho});
     const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,result.mesh,gl.STATIC_DRAW);
     cached={buffer,count:result.mesh.length/9,end:result.end};api.map.set(key,cached);
    }
    used.add(key);
    batch.push({...cached,origin,X:axis(basis.right),Y:axis(basis.up),Z:axis(basis.forward)});
    ends.push(add(p,mul(toWorld(cached.end,ex),.001)));
   }
   if(ends.length===2&&sub(ends[1],ends[0]).reduce((t,v,i)=>t+v*(b[i]-a[i]),0)>0)lines.push(...RoomModel.cableMesh(...ends));
  }
  for(const [key,c] of api.map)if(!used.has(key)){gl.deleteBuffer(c.buffer);api.map.delete(key);}
  function draw(width,near,far){
   gl.useProgram(api.prog);
   const loc=api.loc;
   gl.uniform2f(loc('lens'),2*camera.focal(height)/width,2*camera.focal(height)/height);
   gl.uniform2f(loc('depth'),(far+near)/(far-near),-2*far*near/(far-near));
   gl.uniform1f(loc('ortho'),ortho);
   const indices=['pos','norm','color'].map(a=>gl.getAttribLocation(api.prog,a));
   for(const q of batch){
    gl.bindBuffer(gl.ARRAY_BUFFER,q.buffer);
    indices.forEach((v,i)=>{gl.enableVertexAttribArray(v);gl.vertexAttribPointer(v,3,gl.FLOAT,false,36,i*12);});
    for(const key of ['origin','X','Y','Z'])gl.uniform3fv(loc(key),q[key]);
    gl.drawArrays(gl.TRIANGLES,0,q.count);
   }
  }
  return {draw,lines};
 }
root.FormaMetal={make,paint,prepareScene,toWorld};
})(globalThis);
