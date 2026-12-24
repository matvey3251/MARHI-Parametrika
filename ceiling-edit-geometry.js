(function(root){
 const design=root.FormaDesign||(typeof require==='function'?require('./ceiling-design.js'):null);
 let resolver=null;const clean=e=>({strict:false,variedVersion:1,support:Number.isFinite(e?.support?.span)&&e.support.span>=1&&e.support.span<=50?{span:e.support.span}:null,sitesKey:typeof e?.sitesKey==='string'?e.sitesKey.slice(0,3000):'',sites:(Array.isArray(e?.sites)?e.sites:[]).slice(0,800).filter(p=>Array.isArray(p)&&Number.isFinite(p[0])&&Number.isFinite(p[1])).map(p=>p.slice(0,2)),edges:Array.from({length:4},(_,i)=>Array.from({length:3},(_,j)=>Math.max(-2,Math.min(2,Number(e?.edges?.[i]?.[j])||0)))),cells:(Array.isArray(e?.cells)?e.cells:[]).slice(0,800).filter(c=>Array.isArray(c.p)&&Number.isFinite(c.p[0])&&Number.isFinite(c.p[1])).map(c=>({p:c.p.slice(0,2),d:Array.from({length:3},(_,j)=>Math.max(-.5,Math.min(.5,Number(c.d?.[j])||0)))}))});
 const sitesKey=s=>JSON.stringify([2,s.width,s.length,s.count,s.patternSeed,s.density,s.lineOffset,s.lineTilt,s.falloff,s.rules?.density,...(s.curveType&&s.curveType!=='line'?[s.curveType,s.curvePoints]:[])]);
 const hasSites=s=>s.edit?.sitesKey===sitesKey(s)&&s.edit.sites?.length===s.count&&s.edit.sites.every(p=>Number.isFinite(p[0])&&Number.isFinite(p[1])&&Math.abs(p[0])<s.width/2&&Math.abs(p[1])<s.length/2)&&new Set(s.edit.sites.map(p=>p.join(','))).size===s.edit.sites.length;
 const support=s=>s.edit?.support||{span:8};
 function sites(s,generated){if(!s.edit)s.edit=clean();if(!s.edit.support)s.edit.support={...support(s)};const e=s.edit,key=sitesKey(s);if(!hasSites(s)){e.sites=generated.map(p=>p.slice());e.sitesKey=key;}return e.sites.map(p=>p.slice());}
 function influence(s,x,z){const half=s.width/2,center=half*design.evaluator(s)(.5+z/s.length),edge=x<center?half+center:half-center;return Math.pow(Math.max(0,1-Math.abs(x-center)/Math.max(.01,edge)),s.falloff||1.3);}
 function resizeEdge(source,edge,axis,delta){
  if(!Number.isFinite(delta)||![0,1,2,3].includes(edge))return null;
  const normal=edge%2?0:2;if(axis!==normal)return null;
  const dimension=normal===0?'width':'length',sign=[-1,1,1,-1][edge],range=normal===0?[1,2.4]:[4,10];
  let size=Math.max(range[0],Math.min(range[1],source[dimension]+sign*delta)),applied=(size-source[dimension])*sign;const next=structuredClone(source);next.edit=clean(source.edit);next.edit.support={...support(source)};
  applied=Math.max(-4-2*Math.min(...next.edit.edges.map(p=>p[axis])),Math.min(4-2*Math.max(...next.edit.edges.map(p=>p[axis])),applied));size=source[dimension]+applied*sign;next[dimension]=size;
  for(const p of next.edit.edges)p[axis]+=applied/2;
  // Keep the attractor at the same physical station while one border grows.
  const oldX=(source.edit?.edges||clean().edges).reduce((sum,p)=>sum+p[0],0)/4,oldZ=(source.edit?.edges||clean().edges).reduce((sum,p)=>sum+p[2],0)/4;
  const newX=next.edit.edges.reduce((sum,p)=>sum+p[0],0)/4,newZ=next.edit.edges.reduce((sum,p)=>sum+p[2],0)/4;
  const offset=source.lineOffset||0,slope=source.width*(source.lineTilt||0)*(1-Math.abs(offset))/source.length,center=source.width/2*offset+oldX;
  const proposedOffset=2*(center+slope*(newZ-oldZ)-newX)/next.width;next.lineOffset=Math.max(-.8,Math.min(.8,proposedOffset));
  const proposedTilt=slope*next.length/Math.max(.001,next.width*(1-Math.abs(next.lineOffset)));next.lineTilt=Math.max(-.8,Math.min(.8,proposedTilt));const attractorClamped=Math.abs(proposedOffset-next.lineOffset)>1e-8||Math.abs(proposedTilt-next.lineTilt)>1e-8;
  const component=normal===0?0:1;
  for(const c of next.edit.cells)c.p[component]-=applied/2;
  if(next.bulbs)next.bulbs=next.bulbs.map(p=>{
   p[component]=Math.max(-.5,Math.min(.5,(p[component]*source[dimension]-applied/2)/size));return p;
  });
  if(next.curvePoints?.length){
   next.curvePoints=design.clean({curvePoints:design.knots(source).slice(1,-1).map(([t,x])=>{
    const station=((t-.5)*source.length+oldZ-newZ)/next.length+.5;
    return design.node(next,station,(x*source.width+2*(oldX-newX))/next.width);
   }).filter(([t])=>t>0&&t<1)}).curvePoints;
  }
  const oldSites=hasSites(source)?source.edit.sites:[];
  next.count=Math.max(3,Math.min(800,Math.round((source.count||220)*size/source[dimension])));
  if(oldSites.length){
   const retained=oldSites.map(p=>{const q=p.slice();q[component]-=applied/2;return q;}).filter(p=>Math.abs(p[0])<next.width/2&&Math.abs(p[1])<next.length/2);
   const target=Math.min(800,Math.max(retained.length,next.count)),expanding=applied*sign>0;
   const oldBoundary=sign*source[dimension]/2-applied/2,newBoundary=sign*size/2,lo=Math.min(oldBoundary,newBoundary),hi=Math.max(oldBoundary,newBoundary);
   let seed=((source.patternSeed||17431)^((edge+1)*7319)^Math.round(size*100000))>>>0;
   const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
   if(expanding)while(retained.length<target){let best=null,score=-1;for(let j=0;j<20;j++){const p=[(rand()-.5)*next.width,(rand()-.5)*next.length];p[component]=lo+(hi-lo)*rand();const d=retained.length?Math.min(...retained.map(q=>(q[0]-p[0])**2+(q[1]-p[1])**2)):1,merit=d*(next.rules?.density?1+((next.density||1)**2-1)*influence(next,...p)**2:1);if(merit>score){score=merit;best=p;}}retained.push(best);}
   next.edit.sites=retained;next.count=Math.max(3,retained.length);next.edit.sitesKey=sitesKey(next);
  }else {next.edit.sites=[];next.edit.sitesKey='';}
  if(attractorClamped){next.edit.sites=[];next.edit.sitesKey='';}
  return{state:next,applied,attractorClamped,limited:Math.abs(applied-delta)>1e-8};
 }
 function freeWarp(p,s){
  if(p.room)return p.slice();
  if(!s.edit)return p.slice();const e=s.edit,u=(p[0]/s.width+.5),v=(p[2]/s.length+.5),weights=[(1-u)*(1-v),u*(1-v),u*v,(1-u)*v],out=p.slice();
  // Upper metalwork remains fixed; deformation fades up the suspension cables.
  const fade=Math.max(0,Math.min(1,(3.5-p[1])/Math.max(.05,s.drop)));
  for(let j=0;j<3;j++){let delta=weights.reduce((sum,w,i)=>sum+w*(e.edges[i]?.[j]||0),0);for(const c of e.cells){const r=Math.max(.12,Math.sqrt(s.width*s.length/s.count)*1.5),d=((p[0]-c.p[0])**2+(p[2]-c.p[1])**2)/(r*r);delta+=(c.d[j]||0)*Math.exp(-d)*Math.max(0,1-(2*p[0]/s.width)**2)*Math.max(0,1-(2*p[2]/s.length)**2);}out[j]+=delta*fade;}return out;
 }
 function warp(p,s){return resolver&&s.edit?.strict!==false?resolver(s).warp(p):freeWarp(p,s);}
 function parseMM(value){const text=String(value??'').trim().replace(/\u2212/g,'-');if(!text)return 0;if(!/^[+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+)$/.test(text))return NaN;const n=Number(text.replace(',','.'));return Number.isFinite(n)?n:NaN;}
 function translate(source,selection,delta){
  const fail=error=>({ok:false,error});
  if(!Array.isArray(delta)||delta.length!==3||!delta.every(Number.isFinite))return fail('Введите конечное число для каждой оси.');
  if(delta.every(v=>v===0))return fail('Укажите ненулевое смещение в миллиметрах.');
  let next=structuredClone(source);next.edit=clean(source.edit);let before,after;
  if(selection?.kind==='edge'&&Number.isInteger(selection.edge)&&selection.edge>=0&&selection.edge<4){
   const edge=selection.edge,normal=edge%2?0:2;
   const midpoint=s=>{const w=s.width/2,l=s.length/2,cs=[[-w,3.5-s.drop,-l],[w,3.5-s.drop,-l],[w,3.5-s.drop,l],[-w,3.5-s.drop,l]];return cs[edge].map((v,j)=>(v+cs[(edge+1)%4][j])/2);};
   before=warp(midpoint(source),source);
   if(delta[normal]){const result=resizeEdge(source,edge,normal,delta[normal]);if(result.limited)return fail('Запрошенное смещение выходит за пределы размера потолка. Уменьшите значение.');next=result.state;}
   for(const axis of [0,1,2])if(axis!==normal)for(const i of [edge,(edge+1)%4])next.edit.edges[i][axis]+=delta[axis];
   if(next.edit.edges.some(p=>p.some(v=>Math.abs(v)>2)))return fail('Превышен предел перемещения края: 2000 мм.');
   after=warp(midpoint(next),next);
  }else if(selection?.kind==='cell'&&Array.isArray(selection.p)&&selection.p.length===3&&selection.p.every(Number.isFinite)){
   const p=selection.p,fade=Math.max(0,Math.min(1,(3.5-p[1])/Math.max(.05,source.drop))),coefficient=fade*Math.max(0,1-(2*p[0]/source.width)**2)*Math.max(0,1-(2*p[2]/source.length)**2);
   if(coefficient<1e-8)return fail('Ячейка слишком близко к фиксированной границе для такого перемещения.');
   before=warp(p,source);let c=next.edit.cells.find(c=>Math.hypot(c.p[0]-p[0],c.p[1]-p[2])<1e-6);if(!c){if(next.edit.cells.length>=800)return fail('Достигнут лимит локальных перемещений. Сначала сбросьте предыдущие перемещения.');c={p:[p[0],p[2]],d:[0,0,0]};next.edit.cells.push(c);}
   for(let j=0;j<3;j++)c.d[j]+=delta[j]/coefficient;
   if(c.d.some(v=>Math.abs(v)>.5))return fail('Смещение ячейки слишком велико для плавной деформации. Уменьшите значение.');
   after=warp(p,next);
  }else return fail('Сначала выберите край или ячейку.');
  if(!valid(next))return fail('Перемещение отменено: контур переворачивается или пересекает верхнюю конструкцию.');
  if(before.some((v,j)=>Math.abs(after[j]-v-delta[j])>1e-8))return fail('Точное перемещение невозможно при текущих ограничениях.');
  return{ok:true,state:next,actual:after.map((v,j)=>v-before[j])};
 }
 function valid(s){if(resolver&&s.edit?.strict!==false)return resolver(s).report.valid;const step=.015;for(let i=0;i<=12;i++)for(let j=0;j<=24;j++){const p=[(i/12-.5)*s.width,3.5-s.drop,(j/24-.5)*s.length],a=warp(p,s),b=warp([p[0]+step,p[1],p[2]],s),c=warp([p[0],p[1],p[2]+step],s);if((b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0])<step*step*.2||a[1]>3.42)return false;}return true;}
 function cables(s){if(root.Suspension&&(root.Suspension.validPoints(s.kit?.points)||s.kit?.vertical||(s.kit?.auto&&root.FormaAuto)))return root.Suspension.custom(s);const out=[],w=s.width/2,l=s.length/2,y=3.5-s.drop,span=support(s).span/2;
  for(const [row,z]of [-l+.2,0,l-.2].entries())for(const x of [-w,w]){let lowerZ=z;if(row===1){const a=freeWarp([x,y,-l],s)[2],b=freeWarp([x,y,l],s)[2],t=Math.max(0,Math.min(1,-a/(b-a||1)));lowerZ=-l+2*l*t;}out.push({upper:[Math.sign(x)*.18,3.5,[-span+.2,0,span-.2][row]],lower:[x,y,lowerZ]});}return out;
 }
 function rails(s){const faces=[],l=support(s).span/2;function box(x0,y0,z0,x1,y1,z1){const p=[[x0,y0,z0],[x1,y0,z0],[x1,y1,z0],[x0,y1,z0],[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]];for(const ids of [[0,3,2,1],[4,5,6,7],[0,1,5,4],[3,7,6,2],[0,4,7,3],[1,2,6,5]])faces.push({v:ids.map(i=>p[i]),kind:3});}for(const x of [-.18,.18])for(let z=-l-.2;z<l+.2;z+=.2)box(x-.025,3.5,z,x+.025,3.55,Math.min(z+.2,l+.2));for(const z of [-l+.2,0,l-.2])box(-.25,3.5,z-.025,.25,3.55,z+.025);return faces;}
 root.CeilingEdit={design,clean,warp,freeWarp,valid,rails,resizeEdge,sites,sitesKey,hasSites,cables,support,parseMM,translate,setResolver(fn){resolver=fn;}};if(typeof module!=='undefined')module.exports=root.CeilingEdit;
})(globalThis);
