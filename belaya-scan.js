import {ensureViewer,showPoster,createRetry} from './viewer-support.js';
// Fixed projection layers are rendered from the supplied exterior and cutaway GLBs.
// The cutaway has an independent geometry, so register its stove body and clip to that surface.
const SIZE = 1024;
const RADIUS = 102;
const NODES = [
  {name:'Горнило',x:510,y:656,body:'Внутренняя камера печи, где горел огонь и готовилась пища.'},
  {name:'Свод',x:545,y:535,body:'Кирпичный свод перекрывает камеру и помогает удерживать тепло.'},
  {name:'Под',x:547,y:788,body:'Нижняя поверхность горнила, на которой размещали посуду и выпекали хлеб.'},
  {name:'Дымовой канал',x:766,y:568,body:'Путь горячих газов из печной камеры к дымовой трубе.'},
  {name:'Дымовая труба',x:772,y:257,body:'Вертикальный канал, через который дым выводится наружу.'},
];
const STOVE = [[679,127],[862,127],[905,165],[905,238],[870,247],[866,475],[889,551],[866,874],[115,881],[86,548],[165,384],[699,400],[700,238],[679,195]];
export function createBelayaScan({localURL}) {
  const asset=(kind,ext)=>localURL(`assets/belaya-scan/belaya-scan-${kind}-v1.${ext}`);
  const section=document.createElement('section'); section.className='stove-scan'; section.hidden=true;
  section.setAttribute('aria-labelledby','stove-scan-title');
  section.innerHTML=`<div class="stove-scan-head"><p class="eyebrow">04 / Исследовательская проекция</p><h2 id="stove-scan-title">Сканирование печи</h2><p>Проведите пальцем по печи, чтобы открыть её внутреннее устройство.</p></div>
  <div class="stove-scan-field" id="stove-scan-field"><img id="stove-scan-exterior" alt="Внешний вид белой печи" width="1024" height="1024" draggable="false"><canvas id="stove-scan-layer" width="1024" height="1024" aria-hidden="true"></canvas><div class="stove-scan-reticle" hidden aria-hidden="true"></div><div class="stove-scan-indicator" aria-hidden="true"><i></i> СКАНЕР</div><div class="stove-scan-markers" aria-hidden="true"></div></div>
  <div class="stove-scan-info"><p class="stove-scan-status" id="stove-scan-status" role="status" aria-live="polite">Готовим проекцию…</p><div class="stove-scan-progress" aria-hidden="true"></div><p class="stove-scan-detail" id="stove-scan-detail" hidden></p></div>
  <div class="stove-scan-nodes" aria-label="Узлы конструкции"></div>
  <div class="stove-scan-actions"><button type="button" class="button secondary" id="stove-scan-all">Показать весь разрез</button><button type="button" class="button secondary" id="stove-scan-reset">Сбросить проекцию</button></div>
  <details class="stove-scan-3d"><summary>Рассмотреть проекции в 3D</summary><div class="stove-scan-mode" role="group" aria-label="Выбор проекции"><button type="button" class="button secondary" data-kind="exterior" aria-pressed="true">Целая печь</button><button type="button" class="button secondary" data-kind="cutaway" aria-pressed="false">Внутренний разрез</button></div><div class="stove-scan-3d-stage"></div><p class="stove-scan-3d-status" role="status" aria-live="polite"></p></details>
  <p class="stove-scan-caption">Художественная реконструкция. Разрез условный.</p>`;
  document.querySelector('.zone-navigation').after(section);
  const q=s=>section.querySelector(s), field=q('.stove-scan-field'), base=q('#stove-scan-exterior'), canvas=q('canvas'), ctx=canvas.getContext('2d'), reticle=q('.stove-scan-reticle'), status=q('#stove-scan-status'), detail=q('#stove-scan-detail'), markerBox=q('.stove-scan-markers'), progress=q('.stove-scan-progress'), controls=q('.stove-scan-nodes'), all=q('#stove-scan-all'), reset=q('#stove-scan-reset'), details=q('details'), stage=q('.stove-scan-3d-stage'), modelStatus=q('.stove-scan-3d-status');
  const mask=document.createElement('canvas');mask.width=mask.height=SIZE;const m=mask.getContext('2d');
  let cut=null, ready=false, loading=false, active=false, pointer=null, last=null, raf=0, full=false, viewer=null, modelKind='exterior', modelSequence=0;
  const scanRetry=createRetry();
  const heat=document.createElement('button');heat.id='heat42';heat.className='button secondary';heat.textContent='Тепловая карта';heat.setAttribute('aria-pressed','false');
  const legend=document.createElement('p');legend.textContent='Условная схема. Светлое пятно — очаг, оранжевая полоса — путь горячих газов. Температура не измерялась.';legend.hidden=true
  heat.onclick=()=>{const on=field.classList.toggle('thermal');legend.hidden=!on;heat.setAttribute('aria-pressed',String(on));heat.textContent=on?'Выключить карту':'Тепловая карта'}
  q('.stove-scan-info').append(heat,legend)
  const found=new Set();
  const buttons=NODES.map((node,i)=>{
    const button=document.createElement('button');button.type='button';button.className='stove-scan-node';button.textContent=`${String(i+1).padStart(2,'0')} · ${node.name}`;button.setAttribute('aria-pressed','false');button.disabled=true;controls.append(button);
    const marker=document.createElement('span');marker.className='stove-scan-marker';marker.textContent=String(i+1).padStart(2,'0');marker.style.left=node.x/SIZE*100+'%';marker.style.top=node.y/SIZE*100+'%';marker.hidden=true;markerBox.append(marker);
    button.addEventListener('click',()=>{if(!ready)return;if(!full)brush(node.x,node.y,node.x,node.y);discover(i,true);queue();});return {button,marker};
  });
  const update=()=>{status.textContent=ready?`Исследовано ${found.size} из ${NODES.length} узлов`:'Готовим проекцию…';progress.style.setProperty('--scan-progress',found.size/NODES.length*100+'%');};
  function clipStove(){ctx.beginPath();STOVE.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.clip();}
  function render(){raf=0;if(!ready)return;ctx.clearRect(0,0,SIZE,SIZE);ctx.save();clipStove();ctx.drawImage(cut,-50,-100,SIZE*1.1,SIZE*1.1);ctx.restore();ctx.globalCompositeOperation='destination-in';ctx.drawImage(mask,0,0);ctx.globalCompositeOperation='source-over';}
  function queue(){if(!raf)raf=requestAnimationFrame(render);}
  function discover(i,explicit=false){const added=!found.has(i);found.add(i);buttons[i].button.setAttribute('aria-pressed','true');buttons[i].marker.hidden=false;if(added||explicit){detail.textContent=`${NODES[i].name}. ${NODES[i].body}`;detail.hidden=false;}if(added){if(found.size===NODES.length)window.dispatchEvent(new Event('scan-complete'));update();try{if(navigator.vibrate)navigator.vibrate(18)}catch{}}}
  function brush(x1,y1,x2,y2){m.fillStyle=m.strokeStyle='#fff';m.lineWidth=RADIUS*2;m.lineCap='round';m.lineJoin='round';m.beginPath();m.moveTo(x1,y1);m.lineTo(x2,y2);m.stroke();m.beginPath();m.arc(x2,y2,RADIUS,0,Math.PI*2);m.fill();
    const vx=x2-x1,vy=y2-y1,d=vx*vx+vy*vy;
    for(let i=0;i<NODES.length;i++){if(found.has(i))continue;const node=NODES[i],t=d?Math.max(0,Math.min(1,((node.x-x1)*vx+(node.y-y1)*vy)/d)):0;if(Math.hypot(node.x-(x1+t*vx),node.y-(y1+t*vy))<RADIUS*.85)discover(i);}
  }
  function draw(event){const r=field.getBoundingClientRect(),x=Math.max(0,Math.min(SIZE,(event.clientX-r.left)/r.width*SIZE)),y=Math.max(0,Math.min(SIZE,(event.clientY-r.top)/r.height*SIZE));reticle.hidden=false;reticle.style.left=x/SIZE*100+'%';reticle.style.top=y/SIZE*100+'%';brush(last?.x??x,last?.y??y,x,y);last={x,y};queue();}
  field.addEventListener('pointerdown',e=>{if(!ready||pointer!==null||e.button!==0)return;e.preventDefault();pointer=e.pointerId;last=null;field.setPointerCapture(pointer);draw(e);});
  field.addEventListener('pointermove',e=>{if(pointer===e.pointerId)draw(e);});
  function end(e){if(pointer!==e.pointerId)return;pointer=null;last=null;reticle.hidden=true;}
  for(const event of ['pointerup','pointercancel','lostpointercapture'])field.addEventListener(event,end);
  function clear(){found.clear();full=false;all.textContent='Показать весь разрез';m.clearRect(0,0,SIZE,SIZE);for(const {button,marker} of buttons){button.setAttribute('aria-pressed','false');marker.hidden=true;}detail.hidden=true;detail.textContent='';reticle.hidden=true;update();queue();}
  all.addEventListener('click',()=>{if(!ready)return;if(full){clear();return;}full=true;all.textContent='Вернуть внешний вид';m.fillStyle='#fff';m.fillRect(0,0,SIZE,SIZE);for(let i=0;i<NODES.length;i++){found.add(i);buttons[i].button.setAttribute('aria-pressed','true');buttons[i].marker.hidden=false;}detail.hidden=false;detail.textContent='Разрез восстановлен. Выберите любой узел, чтобы открыть пояснение.';update();queue();});
  reset.addEventListener('click',()=>{if(!ready){load();return;}clear();});
  function load(){if(loading||ready)return;loading=true;status.textContent='Готовим проекцию…';all.disabled=true;reset.disabled=true;cut=new Image();cut.decoding='async';base.src=asset('exterior','webp');cut.src=asset('cutaway','webp');Promise.all([base.decode(),cut.decode()]).then(()=>{ready=true;loading=false;all.disabled=reset.disabled=false;for(const {button} of buttons)button.disabled=false;update();queue();}).catch(()=>{loading=false;reset.disabled=false;status.textContent='Не удалось загрузить проекцию. Нажмите «Сбросить проекцию», чтобы повторить.';});}
  const fallback=document.createElement('div'),retry=document.createElement('button');
  retry.className='button secondary';
  retry.onclick=()=>loadModel(true);
  fallback.append(retry);
  fallback.hidden=true;
  fallback.className='scan-fallback';
  stage.after(fallback);
  function fail(seq,error){
    if(seq!==modelSequence)return;
    unloadModel(true);
    stage.hidden=true;
    showPoster(fallback,asset(modelKind,'webp'),'Проекция белой печи');
    scanRetry.schedule(fallback,()=>loadModel(true),error);
  }
  async function loadModel(retryLoad=false){
    unloadModel(retryLoad);
    const seq=modelSequence;
    if(!active||!details.open)return;

    modelStatus.textContent='Загрузка 3D-проекции…';
    try{await ensureViewer();if(seq!==modelSequence||!active||!details.open)return;
      if(!viewer){viewer=document.createElement('model-viewer');viewer.className='stove-scan-viewer';viewer.setAttribute('camera-controls','');viewer.setAttribute('camera-orbit','-90deg 70deg auto');viewer.setAttribute('interaction-prompt','none');viewer.setAttribute('shadow-intensity','0.4');viewer.setAttribute('environment-image','neutral');viewer.addEventListener('load',()=>{if(seq!==modelSequence)return;scanRetry.cancel();modelStatus.textContent='Вращайте одним пальцем. Разведите два пальца, чтобы приблизить.'});viewer.addEventListener('error',()=>fail(seq));stage.append(viewer);}
      viewer.alt=modelKind==='exterior'?'3D-проекция целой белой печи':'3D-проекция печи в разрезе';viewer.src=asset(modelKind,'glb')+(retryLoad?'?retry='+Date.now():'');
    }catch(error){fail(seq,error)}}
  function unloadModel(keepCount=false){scanRetry.cancel(!keepCount);modelSequence++;fallback.hidden=true;stage.hidden=false;if(viewer){viewer.remove();viewer=null;}modelStatus.textContent='';}
  details.addEventListener('toggle',()=>details.open?loadModel():unloadModel());
  for(const b of section.querySelectorAll('[data-kind]'))b.addEventListener('click',()=>{if(b.dataset.kind===modelKind)return;modelKind=b.dataset.kind;for(const x of section.querySelectorAll('[data-kind]'))x.setAttribute('aria-pressed',String(x===b));loadModel();});
  all.disabled=true;reset.disabled=true;
  return {sync(zone){const show=zone==='belaya';if(show===active)return;active=show;section.hidden=!show;if(show){load();}else{pointer=null;last=null;reticle.hidden=true;details.open=false;unloadModel();}}};
}
