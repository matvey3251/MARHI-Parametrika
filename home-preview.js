(() => {
'use strict';
// The same default Voronoi field as the two FORMA editors, in metres.
// Rendering the preview never reads or modifies a saved editing session.
const width = 1.8, length = 8;
function makeCells(width, length, count, density) {
  const field = x => Math.max(0, 1 - Math.abs(x) / (width / 2)) ** 1.3;
  let seed = 17431;
  function random() {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  }
  const sites = [];
  while (sites.length < count) {
    let best, score = -1;
    for (let k = 0; k < 20; k++) {
      const x = (random() - .5) * width, z = (random() - .5) * length;
      let dist = sites.length ? Infinity : 1;
      for (const q of sites) dist = Math.min(dist, (x-q[0])**2 + (z-q[1])**2);
      const merit = dist * (1 + (density*density-1) * field(x)**2);
      if (merit > score) { best = [x,z]; score = merit; }
    }
    sites.push(best);
  }
  const polygons = sites.map(p => {
    let poly = [[-width/2,-length/2],[width/2,-length/2],[width/2,length/2],[-width/2,length/2]];
    for (const q of sites) {
      if (q === p) continue;
      const dx = q[0] - p[0], dz = q[1] - p[1];
      const c = (q[0]**2 + q[1]**2 - p[0]**2 - p[1]**2) / 2;
      const clipped = [];
      for (let i=0; i<poly.length; i++) {
        const a = poly[i], b = poly[(i+1) % poly.length];
        const da = a[0]*dx + a[1]*dz - c, db = b[0]*dx + b[1]*dz - c;
        if (da <= 1e-9) clipped.push(a);
        if ((da < 0) !== (db < 0)) {
          const t = da / (da-db);
          clipped.push([a[0]+t*(b[0]-a[0]), a[1]+t*(b[1]-a[1])]);
        }
      }
      poly = clipped;
    }
    return {p,poly};
  });
  return CellLayout.prepare(polygons, {gap:.0012, regular:false, field, width, length, count, density});
}

// A z-buffer keeps folds and crystals occluded correctly, including on devices
// without WebGL. Rasterize the two short textured passages at a lower resolution.
function renderer(canvas) {
  const ctx = canvas.getContext('2d');
  const layer = document.createElement('canvas'), surface = layer.getContext('2d');
  let pixels, image, depth, w, h, first, second, closeUp;
  const clear = () => { pixels.fill(0); depth.fill(-Infinity); };

  function resize(textured) {
    const ratio = Math.min(2, Math.sqrt((textured ? 440000 : 1150000) / (canvas.clientWidth * canvas.clientHeight)));
    const W = Math.max(1,Math.round(canvas.clientWidth*ratio));
    const H = Math.max(1,Math.round(canvas.clientHeight*ratio));
    if (w !== W || h !== H) {
      w = canvas.width = layer.width = W;
      h = canvas.height = layer.height = H;
      image = surface.createImageData(w,h);
      pixels = image.data;
      depth = new Float32Array(w*h);
      first = second = null;
    }
    ctx.clearRect(0,0,w,h);
    return {w,h};
  }
  // Focus is given in photo coordinates. Never expose a strip outside the photo.
  function crop(img,scale,cx,cy) {
    const fit = scale * Math.max(w/img.naturalWidth,h/img.naturalHeight);
    const W = fit*img.naturalWidth, H = fit*img.naturalHeight;
    return [Math.max(w-W, Math.min(0,w/2-W*cx)),Math.max(h-H,Math.min(0,h/2-H*cy)),W,H];
  }
  function photo(img,rect,opacity=1) {
    ctx.globalAlpha = opacity;
    ctx.drawImage(img,...rect);
    ctx.globalAlpha = 1;
  }
  function texture(img,rect) {
    surface.drawImage(img,...rect);
    try {
      return surface.getImageData(0,0,w,h).data;
    } catch (error) {
      if (error.name!=='SecurityError') throw error;
      // Some browsers isolate file:// images. Keep the 3D transition usable
      // with amber facets even when local image sampling is blocked.
      const amber=surface.createImageData(w,h).data;
      for (let i=0;i<amber.length;i+=4) {
        amber[i]=191; amber[i+1]=60; amber[i+2]=18;
      }
      return amber;
    }
  }
  function textures(a,b) {
    if (a && !first) first = texture(...a);
    if (!second || closeUp !== Boolean(a)) {
      second = texture(...b);
      closeUp = Boolean(a);
    }
  }
  function finish() {
    surface.putImageData(image,0,0);
    ctx.drawImage(layer,0,0);
  }

  // Vertex = screen x,y, depth towards viewer, texture x,y.
  // Compute barycentric derivatives once per triangle, not once per pixel.
  function triangle(p,q,r,base,side,tip,stone=0,interior=0) {
    const x0 = Math.max(0,Math.ceil(Math.min(p[0],q[0],r[0])));
    const x1 = Math.min(w-1,Math.floor(Math.max(p[0],q[0],r[0])));
    const y0 = Math.max(0,Math.ceil(Math.min(p[1],q[1],r[1])));
    const y1 = Math.min(h-1,Math.floor(Math.max(p[1],q[1],r[1])));
    if (x1<x0 || y1<y0) return;
    const ax = q[0]-p[0], ay = q[1]-p[1], bx = r[0]-p[0], by = r[1]-p[1];
    const det = ax*by - ay*bx;
    if (Math.abs(det)<.00001) return;
    const du = by/det, dv = -ay/det;
    const near = q[2]-p[2], far = r[2]-p[2];
    const u1=q[3]-p[3], u2=r[3]-p[3], v1=q[4]-p[4], v2=r[4]-p[4];
    const r1=side[0]-base[0], g1=side[1]-base[1], b1=side[2]-base[2];
    const r2=tip[0]-base[0], g2=tip[1]-base[1], b2=tip[2]-base[2];
    for (let y=y0; y<=y1; y++) {
      let u = (x0-p[0])*du - (y-p[1])*bx/det;
      let v = (x0-p[0])*dv + (y-p[1])*ax/det;
      for (let x=x0,i=y*w+x; x<=x1; x++,i++,u+=du,v+=dv) {
        if (u<-.00001 || v<-.00001 || u+v>1.00001) continue;
        const z = p[2] + near*u + far*v;
        if (z < depth[i]) continue;
        depth[i] = z;
        const k = 4*i;
        let red=base[0]+u*r1+v*r2, green=base[1]+u*g1+v*g2, blue=base[2]+u*b1+v*b2;
        if (interior || stone) {
          // Mirror at the photograph edges after interpolating across a face.
          const s=reflect(p[3]+u1*u+u2*v,w);
          const t=reflect(p[4]+v1*u+v2*v,h);
          const j=4*(s+w*t);
          if (stone) { red+=stone*first[j]; green+=stone*first[j+1]; blue+=stone*first[j+2]; }
          red+=interior*second[j]; green+=interior*second[j+1]; blue+=interior*second[j+2];
        }
        pixels[k]=red; pixels[k+1]=green; pixels[k+2]=blue; pixels[k+3]=255;
      }
    }
  }
  return {ctx, resize, clear, triangle, finish, crop, photo, textures};
}


const $ = selector => document.querySelector('.story '+selector);
const canvas = $('canvas'), stone = $('.stone'), concept = $('.concept');
const play = $('.play'), panel = $('.parameters');
const buttons = [...document.querySelectorAll('.chapters button')];
const captions = [...document.querySelectorAll('.captions p')];
const controls = [...panel.querySelectorAll('input')];
const mix = (a,b,t) => a+(b-a)*t;
function smooth(start,end,time) {
  const x = Math.max(0, Math.min(1, (time-start)/(end-start)));
  return x*x*(3-2*x);
}

const model = makeCells(width,length,220,7);
const crystals = makeCells(1,1,57,1);
const view = renderer(canvas);
const {triangle} = view;
const sample = i => (Math.sin(7.43*i+4.23)*.5+.5);
function wall(a,b,c,d,base,tip,mineral,room) {
  triangle(a,b,c,base,base,tip,mineral,room);
  triangle(a,c,d,base,tip,tip,mineral,room);
}

// An embossed crystal field. Every crown rises and then recedes into the
// matching warm ceiling, with the change of material travelling across it.
function crystalField(w,h,t) {
  view.clear();
  crystals.forEach(({tile,p},i) => {
    const delay = .24*(.5-p[1])+.11*sample(i);
    const phase = smooth(delay,delay+.65,t);
    const height = Math.sin(Math.PI*phase);
    const turn = smooth(.18,.79,phase);
    const relief = height*(.035+.085*sample(i+13));
    const rim = tile.map(([x,y])=>[(x+.5)*w,(y+.5)*h,0,(x+.5)*w,(y+.5)*h]);
    const tip = tile.map(([x,y])=>{
      const dx=x-p[0], dy=y-p[1];
      const u=p[0]+.59*dx, v=p[1]+.59*dy;
      const scale=1/(1-relief);
      return [w*(.5+(u+.13*relief)*scale), h*(.5+(v+relief*(turn-.5))*scale),
        relief, w*(.5+u-.10*height*dx), h*(.5+v-.10*height*dy)];
    });
    const flare = (15+65*sample(i+2))*height;
    const glow = [flare,flare*.48,flare*.21];
    for(let j=0;j<rim.length;j++) {
      const k=(j+1)%rim.length;
      const light = (rim[k][1]-rim[j][1]) / Math.hypot(rim[k][0]-rim[j][0],rim[k][1]-rim[j][1]);
      const shade = 1-(.24+.32*light)*height;
      const gleam = height*93*Math.max(0,-light)**5;
      const edge = [gleam,gleam*.65,gleam*.32];
      wall(rim[j],rim[k],tip[k],tip[j],edge,glow,shade*(1-turn),shade*turn);
      if (j>1) triangle(tip[0],tip[j-1],tip[j],glow,glow,glow,1-turn,turn);
    }
  });
  view.finish();
}

// The preview follows the original ceiling's 220-site layout and CellLayout
// folds. Transport the existing sites towards the moving line so adjacent
// frames keep their topology even when the density band changes position.
const period = 2.5;
const wave = (x,z,amplitude) => -amplitude*Math.sin(2*Math.PI*z/period)*
  Math.sin(Math.PI*(z/length+.5))*Math.max(0,1-(2*x/width)**2);
function geometry(offset,amplitude) {
  const half = width/2;
  const state = {width,length,depth:.32,depthGain:.7,opening:.4,
    wavePeriod:period,waveAmplitude:amplitude,rules:{depth:true,wave:amplitude>0}};
  const surface = (x,z) => wave(x,z,amplitude);
  const move = ([x,z]) => {
    const r=Math.abs(x)/half;
    return [x+offset*(1-r)*(1+.23*r),z];
  };
  return model.map(cell=>{
    const p = move(cell.p);
    const edge = half+(p[0]<offset ? offset : -offset);
    const f = Math.max(0,1-Math.abs(p[0]-offset)/edge)**1.3;
    const c = {p,poly:cell.poly.map(move),f};
    const {outer,inner,depth} = CellLayout.shape(c,state,surface,false);
    return {outer,inner,f,p,center:[p[0],surface(...p)-depth,p[1]]};
  });
}
const standard = geometry(0,0);

// Orthogonal world axes with a short perspective dolly. Keep the four corners
// in frame even when the viewport changes between landscape and portrait.
function camera(w,h,time) {
  const captionHeight = canvas.clientWidth<521 ? 92 : 104;
  const bottom = Math.min(h*.33,Math.max(h*.205,captionHeight*h/canvas.clientHeight));
  const H = h-bottom;
  const orbit = smooth(8.7,15.8,time)-.72*smooth(15.8,22,time);
  const a = Math.atan2(H*1.73,w) + .16*(1-orbit);
  const b = .68-.23*orbit-.20*Math.sin(Math.PI*smooth(14,21,time));
  const ca=Math.cos(a), sa=Math.sin(a), cb=Math.cos(b), sb=Math.sin(b);
  function rotate(x,y,z) {
    const along = x*ca-z*sa;
    const depth = -y*sb-along*cb;
    const k=1/(1-depth/14);
    return [(x*sa+z*ca)*k,(along*sb-y*cb)*k,depth];
  }
  const corners = [-.9,.9].flatMap(x=>[-4,4].flatMap(z=>[0,-.17].map(y=>rotate(x,y,z))));
  const X = corners.map(p=>p[0]),Y = corners.map(p=>p[1]);
  const dx = (Math.min(...X)+Math.max(...X))/2,dy = (Math.min(...Y)+Math.max(...Y))/2;
  const scale = .909*Math.min(w/(Math.max(...X)-Math.min(...X)),H/(Math.max(...Y)-Math.min(...Y)));
  return ([x,y,z]) => {
    const [u,v,d]=rotate(x,y,z);
    return [w*.5+scale*(u-dx),H*.53+scale*(v-dy),d,0,0];
  };
}

// Project the early interior onto a receding ceiling plane. Its front edge
// starts above the photograph and the far corners follow the crystal soffit.
function fromPhoto([x,,z],rect) {
  const k=.5-z/length, v=2.6*k/(1+1.6*k), side=x/width;
  return [rect[0]+rect[2]*(.54+side*(1.38-1.18*v)),
          rect[1]+rect[3]*(-.05+v*(.578-.42*side*side))];
}
function reflect(x,size) {
  const i=Math.abs(Math.round(x));
  if(i<size) return i;
  const wrapped=i%(2*size);
  return wrapped<size?wrapped:2*size-1-wrapped;
}
function drawCeiling(w,h,time,offset,amplitude,rect) {
  const unfold = smooth(7.2,10.6,time);
  const project = camera(w,h,time);
  const cells = offset || amplitude ? geometry(offset,amplitude) : standard;
  view.clear();
  cells.forEach(({outer,inner,f,p,center},i)=>{
    const delay=.2*(.5+p[1]/length)+.08*sample(i);
    const rise=smooth(delay,delay+.43,unfold);
    const white=smooth(delay+.28,delay+.72,unfold);
    const texture=1-white;
    const shape = smooth(.0,1,unfold);
    function vertex(pt) {
      const out = project(pt);
      if (unfold===1) return out;
      const [x,y] = fromPhoto(pt,rect);
      const extrusion = -pt[1]*h*.35*rise*(1-shape);
      return [mix(x,out[0],shape),mix(y,out[1],shape)+extrusion,
        mix(pt[2]*.08-pt[1]*rise,out[2],shape),
        x,y+extrusion*.9];
    }
    const rim=outer.map(vertex),tip=inner.map(vertex);
    const ember = (1-white)*rise;
    const cap = [255*white+82*ember, (230-46*f)*white+40*ember,(169-82*f)*white+12*ember];
    const core = vertex(center);
    const glow = [cap[0],cap[1]+27*white,cap[2]+46*white];
    for (let j=0;j<outer.length;j++) {
      const k=(j+1)%outer.length;
      const a=outer[j], b=outer[k], c=inner[j];
      const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];
      const ex=c[0]-a[0],ey=c[1]-a[1],ez=c[2]-a[2];
      const nx=dy*ez-dz*ey,ny=dz*ex-dx*ez,nz=dx*ey-dy*ex;
      const light=(.53*nx-.69*ny+.49*nz)/Math.hypot(nx,ny,nz);
      const tone=146+97*light;
      const gold=ember*(1+light);
      const base=[(tone-45)*white+18*gold,(tone-34)*white+7*gold,(tone-19)*white];
      const end=[(tone+41)*white+64*gold,(tone+20)*white+27*gold,(tone+7-17*f)*white+9*gold];
      wall(rim[j],rim[k],tip[k],tip[j],base,end,0,texture*(1-ember*(.34-light*.3)));
      triangle(core,tip[j],tip[k],glow,cap,cap,0,texture);
    }
  });
  view.finish();
  if(time>13) guide(project,offset,amplitude,time);
}
// Follow the centre of maximum depth so the shift remains readable from below.
function guide(project,x,amplitude,time) {
  const ctx=view.ctx, ratio=canvas.width/canvas.clientWidth;
  const points=Array.from({length:101},(_,i)=>{
    const z=length*(i/100-.5);
    return project([x,wave(x,z,amplitude)-.32,z]);
  });
  ctx.save();
  ctx.globalAlpha=smooth(13,13.55,time)*(1-smooth(21.3,21.95,time));
  ctx.lineWidth=1.6*ratio;
  ctx.strokeStyle='#a83912';
  ctx.fillStyle='#ffcb97';
  ctx.setLineDash([5*ratio,4*ratio]);
  ctx.beginPath();
  for(const [u,v] of points) ctx.lineTo(u,v);
  ctx.stroke();
  ctx.setLineDash([]);
  for(const j of [0,50,100]) {
    const [u,v]=points[j];
    ctx.beginPath();
    ctx.arc(u,v,(j===50?4:3)*ratio,0,2*Math.PI);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}
// Chapter boundaries fall within a transition. A click lands on the clear
// view after that transition, even with reduced motion enabled.
const marks = [0,3.55,8.85,13,23];
const stops = [0,6.65,10.65,15.35];
const motion = matchMedia('(prefers-reduced-motion: reduce)');
let time=0, last=0, request=0, visible=true, playing=!motion.matches, manual=null;
let current=-1, resume=null;
function chapter(index) {
  if(index===current) return;
  current=index;
  buttons.forEach((b,i)=>{
    if (i===index) b.setAttribute('aria-current','step');
    else b.removeAttribute('aria-current');
    b.style.setProperty('--progress',i<index ? 1 : 0);
  });
  captions.forEach((p,i)=>{ p.hidden=index!==i; });
  $('.captions').hidden=index===3;
  panel.hidden=index!==3;
}
function parameters() {
  const phase=smooth(13,21.95,time);
  const x = .54*Math.sin(2*Math.PI*phase);
  const amp = .33*Math.sin(Math.PI*phase);
  if (manual) return manual;
  if (resume) {
    const k=smooth(resume.at,resume.at+.9,time);
    if(k<1)return [mix(resume.x,x,k),mix(resume.amp,amp,k)];
    resume=null;
  }
  return [x,amp];
}
function sync(values) {
  controls.forEach((control,i)=>{
    const cm=Math.round(values[i]*100);
    control.value=cm;
    const percent=(cm-control.min)/(control.max-control.min)*100;
    control.style.setProperty('--fill',percent+'%');
    const text=cm.toString().replace('-','−')+' см';
    control.previousElementSibling.textContent=text;
    control.setAttribute('aria-valuetext',text);
  });
}
function render() {
  const index = time<marks[1]?0:time<marks[2]?1:time<marks[3]?2:3;
  chapter(index);
  const progress=(time-marks[index])/(marks[index+1]-marks[index]);
  buttons[index].style.setProperty('--progress',Math.max(.06,progress));
  const dissolve=smooth(21.95,23,time);
  const textOpacity = 1-Math.max(
    1-smooth(.02,.48,Math.abs(time-marks[1])),
    1-smooth(.06,.68,Math.abs(time-marks[2])),
    1-smooth(0,.35,Math.abs(time-marks[3])),dissolve);
  const caption=index===3?panel:$('.captions');
  caption.style.opacity=playing ? textOpacity*smooth(0,.42,time) : 1;
  const relief=time>=2.45 && time<4.75;
  const lift=time>=7.2 && time<10.6;
  const {w,h}=view.resize(relief||lift);
  const stoneShot = k=>view.crop(stone,1+.69*k,.5+.035*k,.435-.05*k);
  const roomShot = k=>view.crop(concept,1+1.24*k,.535,.48-.245*k);
  if(time<2.45) {
    view.photo(stone,stoneShot(smooth(0,2.45,time)));
  } else if (relief) {
    view.textures([stone,stoneShot(1)],[concept,roomShot(1)]);
    crystalField(w,h,(time-2.45)/2.3);
  } else if(time<7.2) {
    view.photo(concept,roomShot(1-smooth(4.75,6.85,time)));
  } else {
    const rect=roomShot(0);
    if(lift) {
      view.textures(null,[concept,rect]);
      view.photo(concept,rect,1-smooth(7.86,9.48,time));
    }
    const values=parameters();
    if(index===3) sync(values);
    drawCeiling(w,h,time,...values,rect);
    if(dissolve) view.photo(stone,stoneShot(0),dissolve);
  }
}
function tick(now) {
  if (last && now-last<1000/35) {request=requestAnimationFrame(tick);return;}
  if(last) time=(time+Math.min(.1,(now-last)/1000))%marks[4];
  last=now;
  render();
  request=requestAnimationFrame(tick);
}
function schedule() {
  cancelAnimationFrame(request);
  last=0;
  play.classList.toggle('paused',!playing);
  play.title=playing?'Пауза':'Воспроизвести';
  play.setAttribute('aria-label',play.title);
  if(playing && visible && !document.hidden) request=requestAnimationFrame(tick);
  else if(visible && !document.hidden) render();
}

async function start() {
  await Promise.all([stone.decode(),concept.decode()]);
  play.addEventListener('click',()=>{
    playing=!playing;
    if (playing && manual) {
      if(time>20.7) time=15.8;
      resume={at:time,x:manual[0],amp:manual[1]};
      manual=null;
    }
    schedule();
  });
  buttons.forEach((button,i)=>button.addEventListener('click',()=>{
    time=stops[i];
    manual=resume=null;
    schedule();
  }));
  function hold() {
    if(playing) {
      playing=false;
      if (time>21.3) time=21.3;
      schedule();
    }
  }
  for(const control of controls) {
    control.addEventListener('pointerdown',hold);
    control.addEventListener('focus',hold);
    control.addEventListener('input',()=>{
      playing=false;
      manual=controls.map(c=>Number(c.value)/100);
      schedule();
    });
  }
  document.addEventListener('visibilitychange',schedule);
  motion.addEventListener('change',()=>{ if (motion.matches) hold(); });
  new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;
    schedule();
  }).observe(canvas);
  new ResizeObserver(()=>{if(visible) render();}).observe(canvas);
  render();
  stone.hidden=true;
  $('figcaption').hidden=false;
  schedule();
}
// The original image and direct links remain usable if an image cannot load.
start().catch(()=>{stone.hidden=false;canvas.hidden=true;});
})();
