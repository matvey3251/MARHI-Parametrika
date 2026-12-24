(() => {
'use strict';
// The same default Voronoi field as the two FORMA editors, in metres.
// Rendering the preview never reads or modifies a saved editing session.
function makeCells() {
  const width = 1.8, length = 8, count = 220, density = 7;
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

// Positive y points down into the room. Keep both previews at the same camera angle.
function makeMesh(cells, direction) {
  const vertices = [], faces = [];
  for (const {poly, p, f} of cells) {
    const d = direction * .32 * (.3 + .7*f);
    const start = vertices.length, n = poly.length;
    for (const [x,z] of poly) vertices.push([x,0,z]);
    for (const [x,z] of poly) vertices.push([p[0]+.4*(x-p[0]), d, p[1]+.4*(z-p[1])]);
    for (let i=0; i<n; i++) {
      const a = start+i, b = start+((i+1)%n);
      const dx = vertices[b][0]-vertices[a][0], dz = vertices[b][2]-vertices[a][2];
      const h = Math.abs(dx*(p[1]-vertices[a][2]) - dz*(p[0]-vertices[a][0]))*.6;
      const normal = Math.hypot(dz*d, h, dx*d);
      const light = (-.56*dz*d + .72*h - .41*dx*d) / normal;
      const tone = 142 + 102*light + 9*f;
      faces.push({ids:[a,b,b+n,a+n], tone, f, core:false});
    }
    faces.push({ids:poly.map((_,i)=>start+n+i), f, core:true});
  }
  return {vertices,faces};
}

// Software depth buffer for consistent hidden surfaces even without WebGL.
// Use incremental barycentric weights and an orthographic camera.
function triangle(p,q,r,colors,buffer) {
  const {w,h,depth,pixels} = buffer;
  const x0 = Math.max(0,Math.ceil(Math.min(p[0],q[0],r[0])));
  const x1 = Math.min(w-1,Math.floor(Math.max(p[0],q[0],r[0])));
  const y0 = Math.max(0,Math.ceil(Math.min(p[1],q[1],r[1])));
  const y1 = Math.min(h-1,Math.floor(Math.max(p[1],q[1],r[1])));
  const ax = q[0]-p[0], ay = q[1]-p[1], bx = r[0]-p[0], by = r[1]-p[1];
  const det = ax*by - ay*bx;
  if (Math.abs(det)<.00001) return;
  const du = by/det, dv = -ay/det;
  const near = q[2]-p[2], far = r[2]-p[2];
  const [base,side,tip] = colors;
  for (let y=y0; y<=y1; y++) {
    let u = (x0-p[0])*du - (y-p[1])*bx/det;
    let v = (x0-p[0])*dv + (y-p[1])*ax/det;
    for (let x=x0,i=y*w+x; x<=x1; x++,i++,u+=du,v+=dv) {
      if (u<-.00001 || v<-.00001 || u+v>1.00001) continue;
      const z = p[2] + near*u + far*v;
      if (z < depth[i]) continue;
      depth[i] = z;
      const k = 4*i;
      for(let j=0; j<3; j++) pixels[k+j] = base[j]*(1-u-v) + side[j]*u + tip[j]*v;
      pixels[k+3] = 255;
    }
  }
}

function renderMesh(mesh, yaw, pitch, buffer) {
  const {w,h,depth,pixels} = buffer;
  pixels.fill(0);
  depth.fill(-Infinity);
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  const projected = mesh.vertices.map(([x,y,z]) => {
    const d = x*s + z*c;
    return [x*c-z*s, d*sp+y*cp, y*sp-d*cp];
  });
  // Frame the bounding box of both shapes, so switching profiles does not shift the view.
  const scale = buffer.zoom * Math.min(.92*w/(1.8*Math.abs(c)+8*Math.abs(s)),
    .92*h/((1.8*Math.abs(s)+8*Math.abs(c))*sp+.64*cp));
  for (const p of projected) {
    p[0] = w/2 + scale*p[0];
    p[1] = h/2 + scale*p[1];
  }
  for(const {ids,tone:t,f,core} of mesh.faces) {
    const a = projected[ids[0]];
    if (core) {
      const warm = [255, 239-20*f, 193-52*f];
      for(let i=2;i<ids.length;i++) triangle(a,projected[ids[i-1]],projected[ids[i]],[warm,warm,warm],buffer);
    } else {
      const b = projected[ids[1]], c = projected[ids[2]], d = projected[ids[3]];
      const rim = [t-18,t-10,t+9], inner = [t+16+14*f,t+9,t+8-16*f];
      triangle(a,b,c,[rim,rim,inner],buffer);
      triangle(a,c,d,[rim,inner,inner],buffer);
    }
  }
}


const $ = selector => document.querySelector(selector);
const photo = $('.photo'), dialog = $('dialog');
photo.addEventListener('click', () => {
  dialog.querySelector('img').src = photo.querySelector('img').src;
  dialog.showModal();
});
dialog.addEventListener('click', e => {
  if (e.target === dialog || e.target.closest('.close')) dialog.close();
});

const scene = $('.scene'), canvas = $('canvas'), ctx = canvas.getContext('2d');
if (!ctx || !window.CellLayout) return;
const modes = [...document.querySelectorAll('.modes button')];
const links = [...document.querySelectorAll('.model')];
const [minus, plus] = document.querySelectorAll('.magnify button');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let meshes, buffer, queued, timer, drag, view = 0;
let yaw = 0, pitch = 0, hoverX = 0, hoverY = 0, zoom = 1;

function draw() {
  queued = 0;
  if (!view) return;
  const {clientWidth:width,clientHeight:height} = canvas;
  if (!width || !height) return;
  const ratio = Math.min(2, Math.sqrt(1700000/(width*height)));
  const w = Math.round(width*ratio), h = Math.round(height*ratio);
  if (!buffer || w!==buffer.w || h!==buffer.h) {
    canvas.width = w;
    canvas.height = h;
    const image = ctx.createImageData(w,h);
    buffer = {w,h,image,pixels:image.data,depth:new Float32Array(w*h)};
  }
  buffer.zoom = zoom;
  const start = Math.atan(.63 * w/h);
  const tilt = Math.max(.12, Math.min(1.55, .57+pitch+hoverY));
  renderMesh(meshes[view-1], start+yaw+hoverX, tilt, buffer);
  ctx.putImageData(buffer.image,0,0);
}
function repaint() {
  if (!queued && view) queued = requestAnimationFrame(draw);
}
function scale(value) {
  zoom = Math.min(2.5, Math.max(.75, value));
  minus.disabled = zoom <= .75;
  plus.disabled = zoom >= 2.5;
  $('.magnify output').textContent = Math.round(100*zoom)+'%';
  repaint();
}
function reset() {
  yaw = pitch = hoverX = hoverY = 0;
  scale(1);
}
function show(index) {
  clearTimeout(timer);
  if (index === view) return;
  if (index && !meshes) {
    const cells = makeCells();
    meshes = [makeMesh(cells,1), makeMesh(cells,-1)];
  }
  view = index;
  hoverX = hoverY = 0;
  photo.hidden = !!view;
  scene.hidden = !view;
  modes.forEach((button,i) => button.setAttribute('aria-pressed',String(i===view)));
  links.forEach((a,i) => a.classList.toggle('showing',i+1===view));
  if (view) {
    canvas.setAttribute('aria-label', links[view-1].querySelector('strong').textContent +
      '. Вращение стрелками, плюс и минус для масштаба, Home для сброса.');
    repaint();
  }
}
function tiltAtPointer(event) {
  if (!view || reduced.matches || event.pointerType!=='mouse' || drag) return;
  const box = event.currentTarget.getBoundingClientRect();
  hoverX = ((event.clientX-box.left)/box.width-.5)*.16;
  hoverY = ((event.clientY-box.top)/box.height-.5)*.11;
  repaint();
}
function neutral() {
  if (!hoverX && !hoverY) return;
  hoverX = hoverY = 0;
  repaint();
}
modes.forEach((button,i) => button.addEventListener('click', () => show(i)));
links.forEach((link,i) => {
  link.addEventListener('pointerenter', e => {
    if (e.pointerType === 'mouse') {
      clearTimeout(timer);
      timer = setTimeout(() => show(i+1), 140);
    }
  });
  link.addEventListener('pointermove', e => { if (view===i+1) tiltAtPointer(e); });
  link.addEventListener('pointerleave', () => { clearTimeout(timer); neutral(); });
  link.addEventListener('focus', () => { if (link.matches(':focus-visible')) show(i+1); });
});
canvas.addEventListener('pointerdown', e => {
  if (!e.isPrimary || e.button!==0) return;
  canvas.setPointerCapture(e.pointerId);
  yaw += hoverX;
  pitch += hoverY;
  neutral();
  drag = {id:e.pointerId,x:e.clientX,y:e.clientY,yaw,pitch};
});
canvas.addEventListener('pointermove', e => {
  if (!drag) return tiltAtPointer(e);
  if (e.pointerId!==drag.id) return;
  yaw = drag.yaw + (e.clientX-drag.x)*Math.PI*1.35/canvas.clientWidth;
  pitch = Math.max(-.45,Math.min(.98,drag.pitch-(e.clientY-drag.y)*2/canvas.clientHeight));
  repaint();
});
canvas.addEventListener('lostpointercapture', () => { drag = null; });
canvas.addEventListener('pointerleave', neutral);
canvas.addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  switch(e.key) {
    case 'ArrowLeft': yaw -= .12; break;
    case 'ArrowRight': yaw += .12; break;
    case 'ArrowUp': pitch = Math.min(.98,pitch+.1); break;
    case 'ArrowDown': pitch = Math.max(-.45,pitch-.1); break;
    case 'Home': reset(); break;
    case '+': case '=': scale(zoom+.25); break;
    case '-': scale(zoom-.25); break;
    default: return;
  }
  e.preventDefault();
  repaint();
});
$('.reset').addEventListener('click', reset);
minus.addEventListener('click', () => scale(zoom-.25));
plus.addEventListener('click', () => scale(zoom+.25));
new ResizeObserver(repaint).observe(canvas);
$('.modes').hidden = false;

})();
