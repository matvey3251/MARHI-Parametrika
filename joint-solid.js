/* JointSolid: millimetre geometry; simple non-touching rings only.
 * Triangulation: vendored Mapbox Earcut 2.2.4 (ISC), see earcut-LICENSE.txt.
 */
(function(root,factory){
  if(typeof module==='object'&&module.exports) module.exports=factory(require('./earcut.js'));
  else root.JointSolid=factory(root.earcut);
})(typeof globalThis!=='undefined'?globalThis:this,function(earcut){
  'use strict';
  const EPS=1e-8;
  const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  const area=r=>r.reduce((s,p,i)=>{const q=r[(i+1)%r.length];return s+p[0]*q[1]-p[1]*q[0]},0)/2;
  const same=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])<EPS;
  function ring(input,ccw){
    if(!Array.isArray(input))throw Error('Ring must be an array');
    let r=input.map(p=>{if(!Array.isArray(p)||p.length<2||!p.slice(0,2).every(Number.isFinite))throw Error('Invalid 2D point');return p.slice(0,2)});
    if(r.length>1&&same(r[0],r[r.length-1]))r.pop();
    r=r.filter((p,i)=>!same(p,r[(i+1)%r.length]));
    let changed=true;
    while(changed&&r.length>3){changed=false;for(let i=0;i<r.length;i++){
      const a=r[(i+r.length-1)%r.length],b=r[i],c=r[(i+1)%r.length];
      if(Math.abs(cross(a,b,c))<EPS&&(b[0]-a[0])*(b[0]-c[0])+(b[1]-a[1])*(b[1]-c[1])<=EPS){r.splice(i,1);changed=true;break;}
    }}
    if(r.length<3||Math.abs(area(r))<EPS)throw Error('Degenerate ring');
    if((area(r)>0)!==ccw)r.reverse();
    return r;
  }
  function on(a,b,p){return Math.abs(cross(a,b,p))<EPS&&p[0]>=Math.min(a[0],b[0])-EPS&&p[0]<=Math.max(a[0],b[0])+EPS&&p[1]>=Math.min(a[1],b[1])-EPS&&p[1]<=Math.max(a[1],b[1])+EPS;}
  function intersects(a,b,c,d){
    const u=cross(a,b,c),v=cross(a,b,d),w=cross(c,d,a),x=cross(c,d,b);
    return ((u>EPS&&v<-EPS||u<-EPS&&v>EPS)&&(w>EPS&&x<-EPS||w<-EPS&&x>EPS))||on(a,b,c)||on(a,b,d)||on(c,d,a)||on(c,d,b);
  }
  function inside(p,r){let yes=false;for(let i=0,j=r.length-1;i<r.length;j=i++){
    const a=r[i],b=r[j];if(on(a,b,p))return false;
    if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])yes=!yes;
  }return yes;}
  function checkRings(rings){
    for(let k=0;k<rings.length;k++){
      const a=rings[k];
      for(let i=0;i<a.length;i++)for(let j=i+1;j<a.length;j++){
        if(j===i+1||(i===0&&j===a.length-1))continue;
        if(intersects(a[i],a[(i+1)%a.length],a[j],a[(j+1)%a.length]))throw Error('Self-intersecting ring');
      }
      for(let l=k+1;l<rings.length;l++){
        const b=rings[l];
        for(let i=0;i<a.length;i++)for(let j=0;j<b.length;j++)if(intersects(a[i],a[(i+1)%a.length],b[j],b[(j+1)%b.length]))throw Error('Rings intersect or touch');
        if(k>0&&(inside(a[0],b)||inside(b[0],a)))throw Error('Overlapping or nested holes');
      }
      if(k>0&&!inside(a[0],rings[0]))throw Error('Hole outside outer ring');
    }
  }
  function extrude(outer,holes=[],z0=0,z1=1){
    if(!earcut)throw Error('Load earcut.js before joint-solid.js');
    if(!Number.isFinite(z0)||!Number.isFinite(z1)||z1-z0<=EPS)throw Error('Extrusion requires z1 > z0');
    const rings=[ring(outer,true),...holes.map(h=>ring(h,false))];checkRings(rings);
    const pts=[],starts=[];rings.forEach((r,i)=>{if(i)starts.push(pts.length);pts.push(...r)});
    const flat=pts.flat(),indices=earcut(flat,starts,2),tri=[];
    if(earcut.deviation(flat,starts,2,indices)>1e-7)throw Error('Triangulation area mismatch');
    const p=(i,z)=>[pts[i][0],pts[i][1],z];
    for(let i=0;i<indices.length;i+=3){
      let [a,b,c]=indices.slice(i,i+3);if(cross(pts[a],pts[b],pts[c])<0)[b,c]=[c,b];
      tri.push([p(a,z1),p(b,z1),p(c,z1)],[p(a,z0),p(c,z0),p(b,z0)]);
    }
    for(const r of rings)for(let i=0;i<r.length;i++){
      const a=r[i],b=r[(i+1)%r.length],a0=[...a,z0],b0=[...b,z0],a1=[...a,z1],b1=[...b,z1];
      tri.push([a0,b0,b1],[a0,b1,a1]);
    }
    const report=validate(tri);if(!report.closed||report.volume<=0)throw Error('Non-watertight extrusion');
    return tri;
  }
  function circle(cx,cy,r,n){
    if(![cx,cy,r,n].every(Number.isFinite)||r<=0||n<3||!Number.isInteger(n))throw Error('Invalid circle');
    return Array.from({length:n},(_,i)=>[cx+r*Math.cos(i*2*Math.PI/n),cy+r*Math.sin(i*2*Math.PI/n)]);
  }
  function box(x0,y0,z0,x1,y1,z1){if(!(x1>x0&&y1>y0))throw Error('Invalid box');return extrude([[x0,y0],[x1,y0],[x1,y1],[x0,y1]],[],z0,z1);}
  const cylinder=(cx,cy,z0,z1,r,n=32)=>extrude(circle(cx,cy,r,n),[],z0,z1);
  function tube(cx,cy,z0,z1,outerR,innerR,n=32){if(!(innerR>0&&innerR<outerR))throw Error('Invalid tube radii');return extrude(circle(cx,cy,outerR,n),[circle(cx,cy,innerR,n)],z0,z1);}
  function transform(triangles,mappingFn){return triangles.map(t=>t.map(p=>mappingFn(p.slice())));}
  // axis x: profile [y,z]; axis y: profile [x,z]; axis z: profile [x,y].
  function profile(outer,holes,axis,lo,hi){
    const tri=extrude(outer,holes,lo,hi);
    if(axis==='z')return tri;
    if(axis==='x')return transform(tri,p=>[p[2],p[0],p[1]]);
    if(axis==='y')return transform(tri,p=>[p[0],p[2],p[1]]).map(t=>[t[0],t[2],t[1]]);
    throw Error('Profile axis must be x, y or z');
  }
  const merge=(...arrays)=>arrays.flat();
  function validate(triangles){
    const edges=new Map(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let degenerate=0,volume=0,invalid=0;
    const key=p=>p.map(x=>Math.round(x/EPS)).join(',');
    for(const t of triangles){
      if(!Array.isArray(t)||t.length!==3||!t.every(p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite))){invalid++;continue;}
      const [a,b,c]=t,u=b.map((v,i)=>v-a[i]),v=c.map((v,i)=>v-a[i]);
      const normal=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
      if(Math.hypot(...normal)<EPS)degenerate++;
      volume+=(a[0]*(b[1]*c[2]-b[2]*c[1])+a[1]*(b[2]*c[0]-b[0]*c[2])+a[2]*(b[0]*c[1]-b[1]*c[0]))/6;
      for(const p of t)for(let i=0;i<3;i++){min[i]=Math.min(min[i],p[i]);max[i]=Math.max(max[i],p[i]);}
      for(let i=0;i<3;i++){const a=key(t[i]),b=key(t[(i+1)%3]),k=a<b?a+'|'+b:b+'|'+a,entry=edges.get(k)||{count:0,balance:0};entry.count++;entry.balance+=a<b?1:-1;edges.set(k,entry);}
    }
    let boundaryEdges=0,nonManifoldEdges=0,inconsistentEdges=0;
    for(const e of edges.values()){if(e.count===1)boundaryEdges++;if(e.count>2)nonManifoldEdges++;if(e.count===2&&e.balance!==0)inconsistentEdges++;}
    return {closed:triangles.length>0&&!invalid&&!boundaryEdges&&!nonManifoldEdges&&!inconsistentEdges&&!degenerate,boundaryEdges,nonManifoldEdges,inconsistentEdges,degenerate,invalid,volume,bounds:triangles.length?{min,max}:null,triangles:triangles.length};
  }
  return {extrude,profile,box,cylinder,tube,transform,merge,validate};
});
