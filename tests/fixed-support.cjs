const assert=require('node:assert/strict'),E=require('../ceiling-edit-geometry.js'),fs=require('node:fs');
const source={width:1.8,length:8,count:220,drop:.55,edit:E.clean()};E.sites(source,Array.from({length:220},(_,i)=>[((i%11+.5)/11-.5)*1.8,((Math.floor(i/11)+.5)/20-.5)*8]));
const rails=JSON.stringify(E.rails(source)),upper=E.cables(source).map(c=>c.upper);
for(let edge=0;edge<4;edge++)for(const delta of [-.3,.3]){
 const next=E.resizeEdge(source,edge,edge%2?0:2,delta).state;
 assert.equal(JSON.stringify(E.rails(next)),rails,'Fixed upper rails must not stretch on either end');
 assert.deepEqual(E.cables(next).map(c=>c.upper),upper,'All six upper anchors stay fixed');
 assert.deepEqual(E.cables(JSON.parse(JSON.stringify(next))).map(c=>c.upper),upper);
 const before=E.cables(source).map(c=>E.warp(c.lower,source)),after=E.cables(next).map(c=>E.warp(c.lower,next));
 if(edge%2===0){for(const i of [2,3])assert(Math.abs(after[i][2]-before[i][2])<1e-8,'Middle suspension stays at its original longitudinal station');const unaffected=edge===0?[4,5]:[0,1];for(const i of unaffected)assert(Math.hypot(...after[i].map((v,j)=>v-before[i][j]))<1e-8,'Opposite suspension does not move');}
}
for(let edge=0;edge<4;edge++)for(const axis of [0,1,2]){
 const s=structuredClone(source);for(const i of [edge,(edge+1)%4])s.edit.edges[i][axis]+=.03;
 assert(E.valid(s));assert.equal(JSON.stringify(E.rails(s)),rails);assert.deepEqual(E.cables(s).map(c=>c.upper),upper);
 const opposite=(edge+2)%4,corners=[[-.9,2.95,-4],[.9,2.95,-4],[.9,2.95,4],[-.9,2.95,4]];
 for(const i of [opposite,(opposite+1)%4])assert.deepEqual(E.warp(corners[i],s),E.warp(corners[i],source));
}
for(const name of ['ceiling-original.html','ceiling-recesses-down.html']){const html=fs.readFileSync(__dirname+'/../'+name,'utf8');assert.equal((html.match(/CeilingEdit\.cables\(state\)/g)||[]).length,2,'Both geometry exports use suspension endpoints');assert(html.includes('Suspension.snapshot(state)'));assert(html.includes('Suspension.nodes(project)'));}
console.log('Fixed support: 4-sided +/- resizing and XYZ deformation preserve upper rails, six upper anchors, middle longitudinal stations, opposite attachments and JSON; draw/OBJ/STL share cable endpoints.');
