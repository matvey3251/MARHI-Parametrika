(function(root){
 let resolver=null;const clean=e=>({strict:false,variedVersion:1,edges:Array.from({length:4},(_,i)=>Array.from({length:3},(_,j)=>Math.max(-2,Math.min(2,Number(e?.edges?.[i]?.[j])||0)))),cells:(Array.isArray(e?.cells)?e.cells:[]).slice(0,320).filter(c=>Array.isArray(c.p)&&Number.isFinite(c.p[0])&&Number.isFinite(c.p[1])).map(c=>({p:c.p.slice(0,2),d:Array.from({length:3},(_,j)=>Math.max(-.5,Math.min(.5,Number(c.d?.[j])||0)))}))});
 function resizeEdge(source,edge,axis,delta){
  if(!Number.isFinite(delta)||![0,1,2,3].includes(edge))return null;
  const normal=edge%2?0:2;if(axis!==normal)return null;
  const dimension=normal===0?'width':'length',sign=[-1,1,1,-1][edge],range=normal===0?[1,2.4]:[4,10];
  let size=Math.max(range[0],Math.min(range[1],source[dimension]+sign*delta)),applied=(size-source[dimension])*sign;const next=structuredClone(source);next.edit=clean(source.edit);
  applied=Math.max(-4-2*Math.min(...next.edit.edges.map(p=>p[axis])),Math.min(4-2*Math.max(...next.edit.edges.map(p=>p[axis])),applied));size=source[dimension]+applied*sign;next[dimension]=size;
  for(const p of next.edit.edges)p[axis]+=applied/2;
  for(const c of next.edit.cells)c.p[normal===0?0:1]*=size/source[dimension];
  return{state:next,applied,limited:Math.abs(applied-delta)>1e-8};
 }
 function freeWarp(p,s){
  if(!s.edit)return p.slice();const e=s.edit,u=(p[0]/s.width+.5),v=(p[2]/s.length+.5),weights=[(1-u)*(1-v),u*(1-v),u*v,(1-u)*v],out=p.slice();
  // Upper metalwork remains fixed; deformation fades up the suspension cables.
  const fade=Math.max(0,Math.min(1,(3.5-p[1])/Math.max(.05,s.drop)));
  for(let j=0;j<3;j++){let delta=weights.reduce((sum,w,i)=>sum+w*(e.edges[i]?.[j]||0),0);for(const c of e.cells){const r=Math.max(.12,Math.sqrt(s.width*s.length/s.count)*1.5),d=((p[0]-c.p[0])**2+(p[2]-c.p[1])**2)/(r*r);delta+=(c.d[j]||0)*Math.exp(-d);}out[j]+=delta*fade;}return out;
 }
 function warp(p,s){return resolver&&s.edit?.strict!==false?resolver(s).warp(p):freeWarp(p,s);}
 function valid(s){if(resolver&&s.edit?.strict!==false)return resolver(s).report.valid;const step=.015;for(let i=0;i<=12;i++)for(let j=0;j<=24;j++){const p=[(i/12-.5)*s.width,3.5-s.drop,(j/24-.5)*s.length],a=warp(p,s),b=warp([p[0]+step,p[1],p[2]],s),c=warp([p[0],p[1],p[2]+step],s);if((b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0])<step*step*.2||a[1]>3.42)return false;}return true;}
 function rails(s){const faces=[],l=s.length/2;function box(x0,y0,z0,x1,y1,z1){const p=[[x0,y0,z0],[x1,y0,z0],[x1,y1,z0],[x0,y1,z0],[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]];for(const ids of [[0,3,2,1],[4,5,6,7],[0,1,5,4],[3,7,6,2],[0,4,7,3],[1,2,6,5]])faces.push({v:ids.map(i=>p[i]),kind:3});}for(const x of [-.18,.18])for(let z=-l-.2;z<l+.2;z+=.2)box(x-.025,3.5,z,x+.025,3.55,Math.min(z+.2,l+.2));for(const z of [-l+.2,0,l-.2])box(-.25,3.5,z-.025,.25,3.55,z+.025);return faces;}
 root.CeilingEdit={clean,warp,freeWarp,valid,rails,resizeEdge,setResolver(fn){resolver=fn;}};if(typeof module!=='undefined')module.exports=root.CeilingEdit;
})(globalThis);
