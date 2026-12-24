(function(){
 'use strict';
 const $=id=>document.getElementById(id),K=FormaKit,f=K.fmt,C=PartsCatalog,d=location.hash?K.read(location.hash):K.example();
 if(!d?.take){$('bill').hidden=true;$('error').hidden=false;return;}
 const k=d.take.k;
 const source=d.points?.map(p=>p.slice());
 const several=source&&new Set(source.map(p=>p[2])).size>1;
 let variant=several?-1:source?source[0][2]:k.type;
 const getName=()=>variant===-1?'Смешанная схема':K.options[variant].name;
 $('numpoints').textContent=d.ends.length;
 function choose(type){variant=type;if(source)d.points=source.map(([u,v,t])=>[u,v,type<0?t:type]);if(type>=0)k.type=type;}
 choose(variant);
 $('back').href=(d.recess?'ceiling-recesses-down':'ceiling-original')+'.html#mounts';
 $('project').textContent=(d.recess?'Ниши':'Выступы')+'   /   '+(location.hash?'Из проекта':'Пример 1,8 × 8 м');
 let custom={},bill,model;
 const price=v=>f(v,2)+' ₽',link=p=>'<a rel="noopener noreferrer" href="'+p.url+'">'+p.name+' ↗<small>'+(p.url.includes('wildberries')?'Wildberries':'Ozon')+' · '+price(p.price)+' / уп.</small></a>';
 $('all').innerHTML=Object.entries(C).filter(([key])=>!d.route||key!=='bolt2').map(([,p])=>link(p)).join('');
 const reserve=()=>+$('waste').value;
 function render(){
  const comparisons=K.options.map((o,type)=>{
   const m=K.run({...d,points:d.points?.map(([u,v])=>[u,v,type]),take:{...d.take,k:{...k,type}}}),b=K.bill(m,C,reserve(),custom);
   if(type===variant){bill=b;model=m;}
   return '<button data-type="'+type+'" aria-pressed="'+(k.type===type)+'">'+o.short+'<strong>'+price(b.total)+'</strong></button>';
  });
  if(several){
   const m=K.run({...d,points:source}),b=K.bill(m,C,reserve(),custom);
   if(variant<0){bill=b;model=m;}
   comparisons.unshift('<button data-type="-1" aria-pressed="'+(variant<0)+'">Свой набор<strong>'+price(b.total)+'</strong></button>');
  }
  $('types').innerHTML=comparisons.join('');
  for(const b of document.querySelectorAll('[data-skin]'))b.setAttribute('aria-pressed',String(b.dataset.skin===k.material));
  $('estimate').textContent=price(bill.total);
  $('hardware').href=Suspension.href(0,d,'hardware');
  $('safety').textContent=(Suspension.check(d)?Suspension.check(d)+' ':model.base.valid?'':model.sol?'Для равновесия нужна дополнительная боковая связь. ':'Равновесие не найдено. ')+(bill.missing?'Есть позиции без цены. ':'')+'Предварительная смета. Анкеровка и верхняя опора не оценены. Товары не проверены для подвешивания над людьми.';
  $('basis').innerHTML='<b>'+getName()+'</b> · '+(k.material==='pla'?'PLA '+f(k.wall,2)+' мм, '+f(k.density)+' кг/м³':'Бумага '+f(k.gsm)+' г/м²')+' · '+k.color.toUpperCase()+' · '+f(d.take.a[0],2)+' м² обшивки · '+f(model.perimeter,2)+' м рамы · '+f(model.cable,2)+' м троса по оси · '+f(model.base.mass,2)+' кг<br>'+(variant<0?model.nodes.map(n=>'T'+(n.id+1)+' · '+K.options[n.type].short).join(' / '):K.options[variant].plus+' '+K.options[variant].minus);
  if(d.route?.traverse){
   const count=model.nodes.length;
   $('basis').innerHTML+='<br>Верхний узел к С‑профилю · закладная гайка и обушок с хвостовиком, по '+count+' шт. В сумму не входят. Скобы и заделки тросов учтены отдельно.';
   $('safety').textContent+=' Сечение траверс и допустимость дополнительной нагрузки не подтверждены. Не заказывайте верхние узлы без проверки профиля.';
  }else if(d.route){
   $('basis').innerHTML+='<br>Независимые верхние пластины с обушком · '+model.nodes.length+' шт. Крепление к основанию подбирается после обследования. В сумму не входит.';
   $('safety').textContent+=' Существующие лотки и траверсы не используются как опоры.';
  }
  $('lines').innerHTML=bill.rows.map(p=>'<tr><td>'+link(C[p.key])+(!p.match?'<small>Размер или плотность отличаются. Введите цену аналога за ту же фасовку.</small>':'')+'</td><td>'+f(p.qty,3)+' '+p.unit+'</td><td>'+f(p.pack)+' '+p.unit+'</td><td>'+p.packs+'</td><td><input type="number" step=".01" min="0" max="100000000" aria-label="Цена за упаковку · '+p.name+'" data-key="'+p.key+'" value="'+(p.priced?p.price:'')+'"></td><td>'+f(p.total,2)+'</td></tr>').join('');
  $('total').innerHTML='<tr><th colspan="5">Итого по оценённым позициям</th><th>'+price(bill.total)+'</th></tr>';
 }
 $('types').onclick=e=>{const b=e.target.closest('button');if(b){choose(+b.dataset.type);render();}};
 for(const b of document.querySelectorAll('[data-skin]'))b.onclick=()=>{k.material=b.dataset.skin;render();};
 $('lines').onchange=e=>{
  const a=e.target;if(!a.dataset.key)return;
  if(a.value===''||!a.validity.valid)delete custom[a.dataset.key];else custom[a.dataset.key]=a.valueAsNumber;
  render();
 };
 $('waste').onchange=e=>{if(!e.target.validity.valid||!e.target.value)e.target.value=10;render();};
 $('reset').onclick=()=>{custom={};render();};
 $('print').onclick=()=>window.print();
 $('csv').onclick=()=>{
  const header=['Позиция','Количество','Ед.','В упаковке','Упаковок','Цена упаковки ₽','Итого ₽','Карточка для сравнения'];
  const rows=[['FORMA','Москва','25.12.2026',getName(),k.material,k.color,'Запас '+reserve()+'%'],header,...(d.route?.traverse?[['Закладная гайка · эскиз, без цены',model.nodes.length,'шт.'],['Обушок с хвостовиком · эскиз, без цены',model.nodes.length,'шт.']]:d.route?[['Верхняя пластина с обушком · эскиз, без цены',model.nodes.length,'шт.']]:[]),...bill.rows.map(p=>[p.name,p.qty,p.unit,p.pack,p.packs,p.priced?p.price:'',p.total??'',p.url]),['Итого по оценённым позициям','','','','','',bill.total],[$('safety').textContent],[$('notes').lastElementChild.textContent]];
  const csv=rows.map(row=>row.map(v=>'"'+(typeof v==='number'?v.toFixed(3).replace(/\.?0+$/,'').replace('.',','):v.replaceAll('"','""'))+'"').join(';')).join('\r\n');
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'}));a.download='FORMA-'+k.material+'-'+(variant+1)+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
 };
 render();
})();