const assert=require('node:assert/strict');
const Camera=require('../rhino-camera.js');
let checks=0;
for(const [width,height] of [[1200,650],[390,180],[500,800]])for(const [w,l,drop] of [[1,4,.25],[2.4,10,1.1]])for(const [yaw,pitch] of [[-.65,.8],[0,Math.PI/2],[0,-Math.PI/2],[Math.PI/2,0]]) {
  const c=new Camera();c.yaw=yaw;c.pitch=pitch;
  const pts=[];
  for(const x of [-w/2,w/2])for(const z of [-l/2-.2,l/2+.2])for(const y of [3.5,3.5-drop-.9])pts.push([x,y,z]);
  c.fit(pts,width,height,.8);
  for(const p of pts){const s=c.project(p,width,height);assert(s[2]>c.near);assert(s[0]>=width*.1-1e-6&&s[0]<=width*.9+1e-6);assert(s[1]>=height*.1-1e-6&&s[1]<=height*.9+1e-6);checks++;}
  const focal=c.focal(height);c.dolly(-.2);assert.equal(c.focal(height),focal);
}
console.log(`Camera: ${checks} projected bounds checks passed; dolly preserves focal length.`);
