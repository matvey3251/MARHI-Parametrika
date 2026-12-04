/* Parametric test joints, all dimensions in millimetres. No structural rating. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./joint-solid.js'));
  else root.ConnectorModel=factory(root.JointSolid);
})(globalThis,function(S){
  'use strict';
  const common={t:2,gap:1,clearance:.3,edge:12,pitch:30,length:70,width:34,plate:3,web:2,head:8,neck:4,slide:8,band:8,height:24,clipT:1.4,lip:1.2,tooth:1.5,adapterT:2,pin:3,knuckle:8,knuckles:5,foot:3,cord:1.5,patch:1.6};
  const labels={key:'Сдвижной мост',clip:'Съёмная защёлка',bolt:'Винтовые накладки',hinge:'Разборная петля',lace:'Шнуровка'};
  const field=(key,label,min,max,step=.1,help='')=>({key,label,min,max,step,unit:'мм',help});
  const base=[field('t','Толщина края ячейки',.3,4,.1,'Фактическая толщина после изготовления; для бумаги измеряется вместе с её собственным усилением.'),field('gap','Стык между ячейками',.5,4,.1),field('clearance','Пробный зазор на одну сторону',.1,.6,.05,'Диаметральный зазор равен двум значениям. Это начальная проба, а не гарантированный допуск FDM.'),field('length','Длина образца вдоль стыка',50,120,1),field('width','Ширина каждого края',24,60,1),field('web','Минимальная перемычка в плане',1,5,.1,'Пользовательский геометрический минимум вокруг отверстий; не расчёт прочности.')];
  const specific={
    key:[field('edge','Отступ оси паза от стыка',8,20,.5),field('pitch','Шаг двух соединителей',22,60,1),field('head','Ширина головки',6,12,.5),field('neck','Ширина шейки',3,6,.25),field('slide','Ход сдвига',5,12,.5),field('band','Глубина моста вдоль стыка',6,12,.5),field('plate','Толщина моста и стопора',2,5,.25)],
    clip:[field('adapterT','Толщина печатного адаптера',1.6,4,.1,'В бумажном режиме бортики с уступами печатаются отдельно и соединяются с бумагой.'),field('height','Высота бортиков',16,32,.5),field('clipT','Толщина упругой ножки',.8,2.4,.1),field('lip','Вылет удерживающего уступа',.8,2,.1),field('tooth','Высота зацепа',1,3,.1),field('band','Ширина клипсы вдоль стыка',6,14,.5),field('pitch','Шаг двух клипс',22,60,1)],
    bolt:[field('edge','Отступ винта от стыка',8,20,.5),field('pitch','Шаг накладок',22,60,1),field('plate','Толщина каждой накладки',2,5,.25),field('band','Ширина накладки вдоль стыка',10,20,.5)],
    hinge:[field('pin','Диаметр покупного штифта',2,5,.25),field('knuckle','Длина одной проушины',6,12,.5),{...field('knuckles','Число проушин',3,7,2),unit:'шт.'},field('foot','Толщина лапки проушины',2.5,5,.25),field('plate','Толщина прижимной планки',2.5,5,.25)],
    lace:[field('edge','Отступ отверстия от стыка',8,20,.5),field('pitch','Шаг двух петель',22,60,1),field('cord','Диаметр шнура',1,3,.1),field('patch','Толщина усиливающей накладки',.8,2.4,.1)]
  };
  function specs(kind){return [...base,...specific[kind]||[]];}
  function defaults(kind='key',material='PETG'){return {...common,t:material==='paper'?.6:2};}
  function normalise(kind,material,input={}){
    const p=defaults(kind,material);
    for(const spec of specs(kind)){if(Number.isFinite(input[spec.key]))p[spec.key]=Math.max(spec.min,Math.min(spec.max,input[spec.key]));}
    p.knuckles=Math.max(3,Math.min(7,Math.round((p.knuckles-3)/2)*2+3));return p;
  }
  const rect=(x0,y0,x1,y1)=>[[x0,y0],[x1,y0],[x1,y1],[x0,y1]];
  const circle=(x,y,r,n=32)=>Array.from({length:n},(_,i)=>[x+r*Math.cos(i*2*Math.PI/n),y+r*Math.sin(i*2*Math.PI/n)]);
  const move=(tri,dx,dy,dz)=>S.transform(tri,([x,y,z])=>[x+dx,y+dy,z+dz]);
  const mirror=tri=>S.transform(tri,([x,y,z])=>[-x,y,z]).map(t=>[t[0],t[2],t[1]]);
  const sources=[{label:'Prusa: проектирование и пробные посадки',url:'https://help.prusa3d.com/article/modeling-with-3d-printing-in-mind_164135'},{label:'Formlabs: геометрия защёлок и направление печати',url:'https://formlabs.com/blog/designing-3d-printed-snap-fit-enclosures/'}];
  function build(kind='key',material='PETG',input={}){
    if(!labels[kind]||!['PETG','PLA','paper'].includes(material))throw Error('Неизвестный тип узла или материал');
    const p=normalise(kind,material,input),parts=[],checks=[],metrics=[];
    const paper=material==='paper',c=p.clearance,t=p.t,g=p.gap,pos=g/2+p.edge,ys=[-p.pitch/2,p.pitch/2],hole=3+2*c;
    let sectionY=ys[0],assembly=[],manufacture=[],testing=[];
    const check=(bad,text)=>{if(bad)checks.push({severity:'error',text});};
    const warn=text=>checks.push({severity:'warning',text});
    const metric=(label,value,unit='мм')=>metrics.push({label,value,unit});
    function add(id,name,triangles,options={}){
      const part={id,name,triangles,material:options.fabrication==='buy'?'Покупной':options.fabrication==='cut'?material:paper?'PETG':material,fabrication:'print',color:'hardware',explode:[0,0,8],printAxis:'z',...options};
      part.report=S.validate(triangles);parts.push(part);return part;
    }
    function plate(id,name,outer,holes,z0,z1,options={}){
      const profile={outer,holes,axis:'z',lo:z0,hi:z1};return add(id,name,S.extrude(outer,holes,z0,z1),{profile,...options});
    }
    function profile(id,name,outer,holes,y0,y1,options={}){
      return add(id,name,S.profile(outer,holes,'y',y0,y1),{profile:{outer,holes,axis:'y',lo:y0,hi:y1},printAxis:'y',...options});
    }
    function coupons(holesA=[],holesB=[]){
      plate('rim-a','Край ячейки A',rect(-g/2-p.width,-p.length/2,-g/2,p.length/2),holesA,0,t,{fabrication:paper?'cut':'print',color:'a',explode:[-12,0,0]});
      plate('rim-b','Край ячейки B',rect(g/2,-p.length/2,g/2+p.width,p.length/2),holesB,0,t,{fabrication:paper?'cut':'print',color:'b',explode:[12,0,0]});
    }
    function fastener(x,y,top,bottom,index){
      const required=top-bottom+.5+2.4+1.5,L=[6,8,10,12,16,20,25,30,40].find(v=>v>=required)||Math.ceil(required);
      const shank=S.cylinder(x,y,top-L,top,1.5),head=S.cylinder(x,y,top,top+3,2.75);
      add('screw-'+index,'Винт M3 × '+L,S.merge(shank,head),{fabrication:'buy',color:'metal',explode:[0,0,17]});
      add('washer-'+index,'Шайба широкая под M3',S.tube(x,y,bottom-.5,bottom,4,1.7),{fabrication:'buy',color:'metal',explode:[0,0,-12]});
      plate('nut-'+index,'Гайка M3',circle(x,y,5.5/Math.sqrt(3),6),[circle(x,y,1.5)],bottom-2.9,bottom-.5,{fabrication:'buy',color:'metal',explode:[0,0,-19]});
      return L;
    }
    const flatInstructions=['STL — миллиметры. Общий комплект раскладывается на столе отдельными деталями, а не экспортируется в виде пересекающейся сборки.','Сначала изготовить один узел тем же принтером, материалом и ориентацией, которые предполагаются для потолка.','Зазор задан на сторону; проверить фактический размер штангенциркулем. Сопло, слой и усадка не моделируются.'];
    check(p.width<p.edge+8+p.web,'Недостаточно ширины края для отверстий и усиливающих деталей.');
    if(kind!=='hinge')check(p.length/2<p.pitch/2+p.band/2+p.web,'Увеличьте длину образца или уменьшите шаг соединителей.');
    if(kind==='key'){
      check(p.head<=p.neck+2*c,'Головка должна быть шире узкого паза; увеличьте её ширину.');
      check(p.pitch<p.slide+p.band+2*c+p.web,'Замочные пазы соседних мостов слишком близко.');
      check(p.length/2<p.pitch/2+p.slide+p.band/2+c+p.web,'Замочный паз выходит к торцу образца; увеличьте длину.');
      check(p.edge-p.head/2-c<p.web,'Недостаточна перемычка между окном и краем стыка.');
      check(p.width<p.edge+p.head/2+12+p.web,'Для винтового стопора нужна большая ширина края.');
      sectionY=ys[0]-p.slide;
      if(!checks.some(x=>x.severity==='error')){
        const keyHole=(x,y)=>{const a=p.head/2+c,b=p.band/2+c,n=p.neck/2+c;return [[x-a,y+b],[x+a,y+b],[x+a,y-b],[x+n,y-b],[x+n,y-p.slide-b],[x-n,y-p.slide-b],[x-n,y-b],[x-a,y-b]];};
        const stopX=-pos-p.head/2-6,stopYs=ys.map(y=>y-p.slide+p.band/2+c+4);
        coupons([...ys.map(y=>keyHole(-pos,y)),...stopYs.map(y=>circle(stopX,y,hole/2))],ys.map(y=>keyHole(pos,y)));
        const a=pos,D=p.head/2,n=p.neck/2,T=p.plate,bottom=-c,base=t+c,top=base+T;
        const outline=[[-a-D,top],[a+D,top],[a+D,base],[a+n,base],[a+n,bottom],[a+D,bottom],[a+D,bottom-T],[a-D,bottom-T],[a-D,bottom],[a-n,bottom],[a-n,base],[-a+n,base],[-a+n,bottom],[-a+D,bottom],[-a+D,bottom-T],[-a-D,bottom-T],[-a-D,bottom],[-a-n,bottom],[-a-n,base],[-a-D,base]];
        ys.forEach((y,i)=>{
          const lock=y-p.slide;
          profile('bridge-'+i,'Двухголовый мост',outline,[],lock-p.band/2,lock+p.band/2,{explode:[0,p.slide,18]});
          const sy=stopYs[i];
          plate('stop-'+i,'Винтовой стопор',rect(stopX-6,sy-4,-pos+p.head/2+1,sy+4),[circle(stopX,sy,hole/2)],t,t+T,{color:'stop',explode:[-6,0,25]});
          fastener(stopX,sy,t+T,0,'stop-'+i);
        });
      }
      metric('Ход сборочного сдвига',p.slide);metric('Ширина входного окна',p.head+2*c);metric('Ширина удерживающего паза',p.neck+2*c);metric('Вертикальный люфт захвата',2*c);
      assembly=['Совместить два подготовленных края. Расширенные окна обоих пазов направлены одинаково.','Опустить мост через оба входных окна. Повернуть мост с двумя вставленными ножками нельзя: сборочное движение — параллельный сдвиг вдоль стыка.','Сдвинуть мост на '+p.slide+' мм к узким участкам. Головки окажутся под краями, шейки — в пазах.','Поставить стопор за задней кромкой моста и закрепить отдельным M3 с шайбой и гайкой. Второй мост собрать так же.','Разборка: открутить стопоры, вернуть мосты к широким окнам и вынуть вверх.'];
      manufacture=['Мосты печатать плашмя профилем XZ на столе: шейки и головки формируются в плоскости слоя.','Входные окна прямоугольные и соответствуют прямоугольным головкам. Снять заусенцы, не расширяя удерживающие пазы произвольно.','Стопор имеет отдельное сквозное отверстие вне замочного паза. Он удерживается винтом, а не собственной массой.'];
      testing=['Измерить окно, головку, шейку, паз и полный ход. Проверить ввод обеих головок одновременно.','Проверить вырыв головок через узкий паз, сдвиг на стопор и сохранение перемычки материала вокруг окон.','Отследить люфт и остаточную деформацию после циклов; осмотреть шейки и основания пазов.'];
    }
    if(kind==='clip'){
      const rt=paper?p.adapterT:t,h=p.height,ledgeBottom=rt+4,ledgeTop=ledgeBottom+rt,inside=g/2+rt+p.lip+c,outside=inside+p.clipT,tip=g/2+rt+c,toothTop=ledgeBottom-c,z0=toothTop-p.tooth,cap=h+c;
      check(h<ledgeTop+6,'Высота бортика недостаточна для свободной длины ножки.');
      check(z0<rt+c,'Зацеп пересекает основание бортика; уменьшите высоту зацепа или зазор.');
      check(p.lip<=c,'Зацеп не перекрывает удерживающий уступ.');
      check(p.length<p.pitch+p.band+2*p.web,'Клипсы не помещаются вдоль стыка.');
      if(!checks.some(x=>x.severity==='error')){
        if(paper)coupons();
        const a=[[-g/2-p.width,0],[-g/2,0],[-g/2,h],[-g/2-rt,h],[-g/2-rt,ledgeTop],[-g/2-rt-p.lip,ledgeTop],[-g/2-rt-p.lip,ledgeBottom],[-g/2-rt,ledgeBottom],[-g/2-rt,rt],[-g/2-p.width,rt]];
        const offset=paper?t:0;
        const ca=profile('clip-rim-a',paper?'Печатный адаптер A':'Край с уступом A',a,[],-p.length/2,p.length/2,{color:'a',printAxis:'z',explode:[-12,0,0]});
        ca.triangles=move(ca.triangles,0,0,offset);ca.profileShift=[0,0,offset];
        add('clip-rim-b',paper?'Печатный адаптер B':'Край с уступом B',mirror(ca.triangles),{color:'b',printAxis:'z',explode:[12,0,0],profile:{outer:a.map(([x,z])=>[-x,z]),holes:[],axis:'y',lo:-p.length/2,hi:p.length/2},profileShift:[0,0,offset]});
        const u=[[-outside,cap+p.clipT],[outside,cap+p.clipT],[outside,z0+1],[outside+2,z0+1],[outside+2,z0],[inside,z0],[tip,toothTop-.4],[tip,toothTop],[inside,toothTop],[inside,cap],[-inside,cap],[-inside,toothTop],[-tip,toothTop],[-tip,toothTop-.4],[-inside,z0],[-outside-2,z0],[-outside-2,z0+1],[-outside,z0+1]];
        ys.forEach((y,i)=>{const part=profile('clip-'+i,'Пружинная U-скоба',u,[],y-p.band/2,y+p.band/2,{explode:[0,0,22]});part.triangles=move(part.triangles,0,0,offset);part.profileShift=[0,0,offset];});
      }
      const free=cap-toothTop,deflection=p.lip,epsilon=1.5*p.clipT*deflection/(free*free)*100;
      metric('Свободная длина ножки',free);metric('Перекрытие уступа',p.lip-c);metric('Оценка деформации консоли',epsilon,'%');
      warn('Деформация вычислена для идеальной консоли: ε ≈ 1,5·t·δ/L². У реальной U-скобы распределение другое; допустимость определяется образцом и паспортом филамента.');
      if(material==='PLA')warn('Для PLA особенно проверить хрупкое разрушение и число разборок; автоматического допуска на упругую работу нет.');
      warn('Клипса удерживает края поперёк стыка, но непрерывный уступ допускает скольжение вдоль него. Для передачи продольного усилия нужны отдельные торцевые упоры; в этом образце они не предусмотрены.');
      if(paper)warn('Уступы выполняются на отдельных печатных адаптерах. Их присоединение к бумаге — дополнительный узел, требующий испытания; в текущей модели показана площадь нахлёста.');
      assembly=['Свести бортики с наружными уступами. Подготовить свободный доступ к двум язычкам каждой клипсы.','Опускать клипсу сверху. Скосы её зацепов раздвигают ножки на уступах, после прохода уступа ножки возвращаются.','Убедиться, что оба зацепа действительно зашли ниже уступов и верхняя перемычка не зажата перекосом.','Для разборки развести внешние язычки, освободить оба зацепа и поднять клипсу.'];
      manufacture=['Клипсы печатать профилем XZ плашмя: изгиб ножек находится в плоскости слоя.','Края с уступами печатать основанием на столе; проверить в слайсере выступы и необходимость локальных поддержек.','Бумажный режим включает печатные L-адаптеры: способ приклейки или прижима определяется по испытанию конкретной бумаги и филамента.'];
      testing=['Измерить внутреннюю ширину скобы, толщину пакета бортиков, перекрытие уступа и свободный ход язычков.','Повторить сборку/разборку с фиксацией числа циклов и усилия. Осмотреть корни ножек на побеление, трещины и расслоение.','Выдержать собранный образец при ожидаемой температуре и длительности; измерить остаточное раскрытие и потерю удержания.'];
    }
    if(kind==='bolt'){
      check(p.band<hole+2*p.web,'Накладка слишком узкая для отверстия M3 и заданной перемычки.');
      const holesA=ys.map(y=>circle(-pos,y,hole/2)),holesB=ys.map(y=>circle(pos,y,hole/2));
      if(!checks.some(x=>x.severity==='error')){
        coupons(holesA,holesB);
        ys.forEach((y,i)=>{
          const outer=rect(-pos-7,y-p.band/2,pos+7,y+p.band/2),holes=[circle(-pos,y,hole/2),circle(pos,y,hole/2)];
          plate('top-'+i,'Верхняя накладка',outer,holes,t,t+p.plate,{explode:[0,0,14]});
          plate('back-'+i,'Нижняя накладка',outer,holes,-p.plate,0,{explode:[0,0,-12]});
          for(const [j,x]of[-pos,pos].entries())fastener(x,y,t+p.plate,-p.plate,i+'-'+j);
        });
      }
      metric('Пробное отверстие под M3',hole);metric('Толщина зажатого пакета',t+2*p.plate);metric('Межосевое расстояние винтов',2*pos);
      assembly=['Совместить отверстия двух краёв и нижней накладки.','Установить общую верхнюю накладку. Вставить два M3 через верхнюю накладку, край ячейки и нижнюю накладку.','Снизу поставить широкие шайбы и металлические гайки. Затягивать симметрично, наблюдая за смятием и изгибом деталей. Момент не назначен.','Второй узел собрать на указанном шаге. Для разборки освободить гайки и снять накладки.'];
      manufacture=['Накладки печатать плоской стороной на столе. Пазы под гайки и печатная резьба не применяются: гайки покупные.','Для бумаги обязательны обе накладки — винт не должен опираться головкой непосредственно на тонкий лист.','Модель винтов и гаек справочная, без точной резьбы. Длину M3 сверить с каталогом и фактическим пакетом.'];
      testing=['Проверить доступ инструмента к головкам и гайкам, длину выступающей резьбы и контакт шайб.','На пробном образце подобрать затяжку без смятия листа; записать фактический момент и метод контроля.','После выдержки проверить потерю прижима, продавливание, трещины и сдвиг краёв.'];
    }
    if(kind==='hinge'){
      const R=p.pin/2+c+2.2,b=p.knuckle,n=p.knuckles,total=n*b+(n-1)*c,reach=Math.min(26,p.width-4),barX=reach-8,boltYs=[-total/2-4,total/2+4],axisZ=t+R+1;
      check(p.length<total+16,'Проушины и прижимные планки не помещаются на образце; увеличьте длину.');
      check(reach<18,'Для механического прижима лапок требуется край шире.');
      sectionY=0;
      if(!checks.some(x=>x.severity==='error')){
        coupons(boltYs.map(y=>circle(-barX,y,hole/2)),boltYs.map(y=>circle(barX,y,hole/2)));
        const centerZ=R+1,start=-Math.PI/2,end=Math.PI+Math.asin((centerZ-p.foot)/R);
        check(p.foot>=centerZ+R||p.foot<=1,'Лапка должна пересекать нижнюю часть проушины, оставляя замкнутое отверстие.');
        const arc=Array.from({length:41},(_,i)=>{const a=start+(end-start)*i/40;return [R*Math.cos(a),centerZ+R*Math.sin(a)];});
        const outer=[[-reach,0],[0,0],...arc,[-reach,p.foot]];
        for(let i=0;i<n;i++){
          const y0=-total/2+i*(b+c),isA=i%2===0;
          let tri=S.profile(outer,[circle(0,centerZ,p.pin/2+c)],'y',y0,y0+b);if(!isA)tri=mirror(tri);tri=move(tri,0,0,t);
          add('eye-'+i,'Проушина '+(isA?'A':'B'),tri,{color:isA?'a':'b',explode:[isA?-12:12,0,10],printAxis:'y',profile:{outer:isA?outer:outer.map(([x,z])=>[-x,z]),holes:[circle(0,centerZ,p.pin/2+c)],axis:'y',lo:y0,hi:y0+b},profileShift:[0,0,t]});
        }
        for(const [side,x]of[-barX,barX].entries()){
          plate('clamp-'+side,'Прижимная планка петли',rect(x-5,-total/2-8,x+5,total/2+8),boltYs.map(y=>circle(x,y,hole/2)),t+p.foot,t+p.foot+p.plate,{explode:[0,0,18]});
          boltYs.forEach((y,i)=>fastener(x,y,t+p.foot+p.plate,0,'hinge-'+side+'-'+i));
        }
        const pin=S.profile(circle(0,axisZ,p.pin/2),[],'y',-total/2-2,total/2+4),head=S.profile(circle(0,axisZ,p.pin),[],'y',-total/2-4,-total/2-2);
        add('pin','Штифт Ø'+p.pin+' с головкой',S.merge(pin,head),{fabrication:'buy',color:'metal',explode:[0,-22,0]});
        add('retainer','Съёмный осевой фиксатор штифта',S.profile(rect(-p.pin,axisZ-1,p.pin,axisZ+1),[],'y',total/2+2,total/2+3),{fabrication:'buy',color:'stop',explode:[0,20,0]});
      }
      metric('Диаметр отверстия проушины',p.pin+2*c);metric('Осевой зазор между проушинами',c);metric('Рабочая длина ряда проушин',total);metric('Число проушин',n,'шт.');
      warn('Петля оставляет вращательную степень свободы. Для сохранения формы потолка нужен отдельный ограничитель угла или пространственная схема; здесь он не рассчитан.');
      assembly=['Разложить отдельные проушины A/B через одну. Их лапки опираются на края ячеек.','Прижать лапки двумя продольными планками на M3. Винты проходят в свободных торцевых зонах, не сквозь тело проушин. Проверить удержание лапок от выскальзывания.','Совместить отверстия по одной оси, вставить покупной штифт с головкой и установить его штатный осевой фиксатор.','Проверить свободный поворот и осевой люфт. Для разборки снять фиксатор и извлечь штифт.'];
      manufacture=['Проушины печатать профилем XZ плашмя: круглые отверстия формируются в плоскости печати.','Лапки удерживаются прижимными планками; это отдельный механический контакт, который необходимо испытать на сдвиг.','Штифт и фиксатор покупные. Их резьба, отверстие под шплинт или канавка показаны условно; заказывать согласованный комплект по каталогу.'];
      testing=['Проверить соосность, проход штифта по всему ряду, боковой и осевой люфт.','Испытать удержание лапок прижимными планками, износ отверстий и раскалывание проушин.','Проверить фиксацию штифта, доступ для его извлечения и необходимость ограничителя угла.'];
    }
    if(kind==='lace'){
      const hd=2*p.cord+2*c,patchW=Math.max(14,hd+2*p.web+4),patchY=Math.max(12,hd+2*p.web+2);
      check(p.edge-patchW/2<0,'Усиливающая накладка выходит в стык; увеличьте отступ отверстия.');
      check(p.pitch<patchY+p.web,'Усиливающие накладки соседних петель слишком близко.');
      check(p.length<p.pitch+patchY+2*p.web,'Усиливающие накладки выходят к торцу образца.');
      if(!checks.some(x=>x.severity==='error')){
        coupons(ys.map(y=>circle(-pos,y,hd/2)),ys.map(y=>circle(pos,y,hd/2)));
        ys.forEach((y,i)=>{
          for(const [j,x]of[-pos,pos].entries())for(const [k,z]of[[-p.patch,0],[t,t+p.patch]].entries())plate('patch-'+i+'-'+j+'-'+k,'Усилитель отверстия',rect(x-patchW/2,y-patchY/2,x+patchW/2,y+patchY/2),[circle(x,y,hd/2)],z[0],z[1],{material:'PETG / листовой усилитель',explode:[0,0,k?12:-12]});
          const r=p.cord/2,zTop=t+p.patch+r,zBottom=-p.patch-r;
          const pts=[[-pos,y,zTop],[pos,y,zTop],[pos,y,zBottom],[-pos,y,zBottom]];
          const segments=[];
          for(let j=0;j<4;j++)segments.push(rod(pts[j],pts[(j+1)%4],r));
          add('cord-'+i,'Шнур Ø'+p.cord+' · петля',S.merge(...segments),{fabrication:'buy',color:'cord',explode:[0,0,20]});
        });
      }
      metric('Диаметр усиленного отверстия',hd);metric('Ширина усилителя',patchW);metric('Рабочая длина одной петли',2*(2*pos+t+2*p.patch+p.cord));
      warn('Шнуровка податлива и не фиксирует угол соседних ячеек. Узел и хвосты шнура в справочной 3D-геометрии не моделируются; припуск к длине зависит от способа завязывания.');
      assembly=['Усилить отверстия накладками с обеих сторон каждого края. Снять острые заусенцы на входах.','Пропустить гладкий шнур через A вниз, через B вверх. Замкнуть отдельную петлю доступным сверху узлом; оставить хвосты по способу завязывания.','Вторую петлю выполнить на заданном шаге. Проверить натяжение без прорезания и смятия бумаги.','Для разборки развязать узлы и вытянуть шнур. Не обрезать хвосты до испытания выбранного узла.'];
      manufacture=['Усилители печатаются плоско; альтернативный листовой материал должен быть испытан с выбранной бумагой.','В модели шнур показан прямыми участками без узлов и радиусов перегиба: это покупной элемент, он исключён из STL.','Размер SVG отверстий соответствует параметрам. Кромки усилителей после изготовления обработать и проверить на истирание шнура.'];
      testing=['Измерить отверстия после усиления, проверить проход шнура и доступ к узлам.','Проверить проскальзывание выбранного узла, вытяжку отверстий и прорезание до края.','После циклов осмотреть шнур, кромки, накладки и бумагу; записать удлинение и остаточное провисание.'];
    }
    function rod(a,b,r){
      const d=b.map((v,i)=>v-a[i]),len=Math.hypot(...d),w=d.map(v=>v/len),v0=Math.abs(w[2])>.9?[1,0,0]:[0,0,1];
      const u=[w[1]*v0[2]-w[2]*v0[1],w[2]*v0[0]-w[0]*v0[2],w[0]*v0[1]-w[1]*v0[0]],ul=Math.hypot(...u),unit=u.map(v=>v/ul),v=[w[1]*unit[2]-w[2]*unit[1],w[2]*unit[0]-w[0]*unit[2],w[0]*unit[1]-w[1]*unit[0]];
      return S.transform(S.cylinder(0,0,0,len,r,16),([x,y,z])=>a.map((q,i)=>q+x*unit[i]+y*v[i]+z*w[i]));
    }
    for(const part of parts){part.report=S.validate(part.triangles);if(part.fabrication!=='buy'&&!part.report.closed)checks.push({severity:'error',text:'Незамкнутая геометрия: '+part.name});}
    if(paper&&['key','bolt'].includes(kind))warn('Для бумажных краёв нужны местные двусторонние усиления вокруг пазов и отверстий. Толщина t должна включать их; модель не имитирует волокна, клей и отрыв слоёв.');
    metric('Суммарный зазор посадок',2*c);metric('Изготовляемых тел',parts.filter(x=>x.fabrication!=='buy').length,'шт.');
    return {kind,material,params:p,title:labels[kind],parts,checks,metrics,assembly,manufacture:[...manufacture,...flatInstructions],testing:[...testing,'Протокол: материал и партия, ориентация/параметры печати, фактические размеры, усилия сборки и разборки, число циклов, температура и время выдержки, фото дефектов.','Допустимую нагрузку и коэффициент запаса задаёт расчёт и испытание полной системы. Эти локальные узлы не заменяют проверку шести подвесов и крепления к металлической конструкции.'],sources,sectionY,valid:!checks.some(x=>x.severity==='error')};
  }
  function printLayout(parts){
    const out=[];let x=0,y=0,rowHeight=0;
    for(const part of parts.filter(p=>p.fabrication==='print')){
      let tri=part.printAxis==='y'?S.transform(part.triangles,([x,y,z])=>[x,z,-y]):part.triangles;
      const b=S.validate(tri).bounds,w=b.max[0]-b.min[0],h=b.max[1]-b.min[1];
      if(x+w>190&&x>0){x=0;y+=rowHeight+8;rowHeight=0;}
      tri=move(tri,x-b.min[0],y-b.min[1],-b.min[2]);out.push({...part,triangles:tri});x+=w+8;rowHeight=Math.max(rowHeight,h);
    }return out;
  }
  return {build,defaults,specs,normalise,labels,printLayout};
});
