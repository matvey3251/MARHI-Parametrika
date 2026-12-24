function initialiseRoomUI(){
 const api=CeilingStudio,stage=document.querySelector('.workspace .stage'),menu=stage.querySelector('.model-menu-body');if(!api||!menu)return;stage.classList.add('room-workspace');
 const group=document.createElement('details'),summary=document.createElement('summary');group.className='compact-tool-group room-settings';summary.textContent='Комната 3D';group.append(summary);menu.prepend(group);
 const inputs=new Map();function check(key,label){const row=document.createElement('label'),input=document.createElement('input');row.className='room-option';input.type='checkbox';input.onchange=()=>{api.setState({room:{...RoomModel.clean(state.room),[key]:input.checked}});if(key==='enabled')api.setOrientation('perspective');};row.append(input,document.createTextNode(label));group.append(row);inputs.set(key,input);}
 check('enabled','Показывать комнату');check('cutaway','Авторазрез стен и крыши');check('windows','Панорамные окна');check('textures','Фактуры отделки');
 for(const [key,label,min,max]of [['width','Ширина, м',3.6,8],['length','Длина, м',10,24],['height','Высота, м',3.8,6]]){const row=document.createElement('label'),input=document.createElement('input');row.className='room-size';row.textContent=label;input.type='number';input.min=min;input.max=max;input.step=.05;input.setAttribute('aria-label','Комната: '+label);input.onchange=()=>{const n=Number(input.value);if(Number.isFinite(n))api.setState({room:RoomModel.clean({...state.room,[key]:n})});else refresh();};row.append(input);group.append(row);inputs.set(key,input);}
 const note=document.createElement('p');note.className='room-note';note.textContent='Галерея с дубовым полом и светлой штукатуркой. Яркость ячеек и дневной свет меняются в разделе «Свет и тени».';const result=document.createElement('p');result.className='room-note';result.setAttribute('role','status');group.append(note,result);
 const views=document.createElement('div');views.className='room-view-actions';views.setAttribute('aria-label','Виды комнаты');stage.append(views);
 function button(text,fn){const b=document.createElement('button');b.type='button';b.textContent=text;b.onclick=fn;views.append(b);return b;}
 function enable(){if(!state.room?.enabled)api.setState({room:{...RoomModel.clean(state.room),enabled:true}});api.selectCell(-1);document.querySelector('[data-view=model]')?.click();}
 button('Комната целиком',()=>{guides(true);enable();api.setOrientation('perspective');camera.pitch=.45;api.fit();});
 const inside=button('Внутри',()=>{enable();guides(false);const r=RoomModel.clean(state.room),eye=[0,1.65,-r.length/2+.6],target=[0,2.95,r.length*.12],dz=target[2]-eye[2],dy=target[1]-eye[1];camera.target=target;camera.yaw=0;camera.pitch=-Math.atan2(dy,dz);camera.distance=Math.hypot(dy,dz);document.getElementById('viewlabel').textContent='ВНУТРИ КОМНАТЫ / 3D';draw();window.dispatchEvent(new CustomEvent('ceiling:camera'));});
 button('Только потолок',()=>{guides(true);api.setState({room:{...RoomModel.clean(state.room),enabled:false}});api.setOrientation('perspective');});
 const guideButton=button('Скрыть разметку',()=>{guides(RoomRenderer.cleanView);draw();});
 function guides(visible){
   RoomRenderer.cleanView=!visible;
   syncGuides();
   guideButton.textContent=visible?'Скрыть разметку':'Показать разметку';
 }
 function syncGuides(){stage.classList.toggle('is-presenting',view==='model'&&!stage.dataset.lampView&&state.room?.enabled&&RoomRenderer.cleanView);guideButton.hidden=!!stage.dataset.lampView||!state.room?.enabled||view!=='model'||!RoomRenderer.status().ready;}
 window.addEventListener('ceiling:camera',syncGuides);
 window.addEventListener('ceiling:selection',()=>{
   if(RoomRenderer.cleanView&&api.getSelectedCell()){guides(true);draw();}
 });
 window.addEventListener('ceiling:reset',()=>{guides(true);syncGuides();});
 stage.addEventListener('pointerdown',e=>{
   if(e.target.id==='canvas'&&e.button===0&&RoomRenderer.cleanView){guides(true);draw();}
 },true);
 document.getElementById('markers')?.addEventListener('change',()=>{guides(true);draw();});
 function refresh(){syncGuides();const r=RoomModel.clean(state.room);for(const [key,input]of inputs){if(input.type==='checkbox')input.checked=r[key];else input.value=r[key];}const status=RoomRenderer.status();let outside=false;if(r.enabled&&typeof faces!=='undefined')outside=faces.some(f=>f.v.some(p=>{const q=CeilingEdit.warp(p,state);return Math.abs(q[0])>r.width/2||Math.abs(q[2])>r.length/2||q[1]<0||q[1]>r.height;}));result.textContent=status.error||(outside?'Часть потолка выходит за границы комнаты. Увеличьте помещение или уменьшите потолок.':r.enabled?(status.ready?'3D-зал · потолок внутри помещения':'Подготовка 3D-модели…'):'Комната скрыта');}
 window.addEventListener('ceiling:updated',refresh);window.addEventListener('room:texture',refresh);refresh();
 if(location.hash==='#inside')requestAnimationFrame(()=>requestAnimationFrame(()=>inside.click()));
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',initialiseRoomUI,{once:true});else initialiseRoomUI();
