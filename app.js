import {toSVG} from './vendor/qr-local.js';
const APP_BASE=new URL('.',import.meta.url);
const localURL=p=>new URL(p.replace(/^\//,''),APP_BASE).href;
import {ZONES} from './zones.js?v=2594e5b1bca294a947e2329320e366d80098ae4e';
import {SCENES} from './scene-data.js?v=2594e5b1bca294a947e2329320e366d80098ae4e';
import {createCollectionChoosers,getCollectionModel} from './burzhuyka-collection.js?v=2594e5b1bca294a947e2329320e366d80098ae4e';
import {createExhibitHotspots} from './exhibit-hotspots.js?v=2594e5b1bca294a947e2329320e366d80098ae4e';
import {createExhibitAudio} from './exhibit-audio.js?v=2594e5b1bca294a947e2329320e366d80098ae4e';
import {createGlinobitnayaCollection} from './glinobitnaya-collection.js?v=glina-20261114';
import {createModelCollection} from './model-collection.js?v=food-20261114';
import {createFoodCollection} from './food-collection.js?v=food-20261114';
import {createArchiveInstruction} from './archive-instruction.js?v=instruction-v8';
import {createBelayaScan} from './belaya-scan.js?v=1';
const $=id=>document.getElementById(id),ref=file=>localURL('assets/references/'+file);
const viewer=$('viewer'),reduce=matchMedia('(prefers-reduced-motion: reduce)');
let current='kamenka',evidenceType='confirmed',raf=0,toastTimer=0,loadTimer=0,tutorialStarted=0,modelReady=false,viewerDefinition,activeModel=null,loadSequence=0;
const exhibitHotspots=createExhibitHotspots(viewer);
const collectionChooser=createCollectionChoosers((zone,model)=>selectScene(zone,true,model));
const glinobitnayaCollection=createGlinobitnayaCollection({localURL,showFallback:()=>showDialog('ar-fallback'),createHotspots:createExhibitHotspots,createCollection:createModelCollection});
const foodCollection=createFoodCollection({localURL,showFallback:()=>showDialog('ar-fallback'),createCollection:createModelCollection});
const periodBadge=document.createElement('div');
periodBadge.className='viewer-period';
viewer.closest('.viewer-panel').append(periodBadge);
const PERIODS={
 'kamenka':['Тема сцены','Каменный век'],
 'glinobitnaya':['По аналогам','X–XII вв.'],
 'kurnaya':['По аналогам','XIX век'],
 'gollandka':['Тема сцены','XIX век'],
 'belaya':['Период темы','XVIII век'],
 'burzhuyka':['Период темы','Первая пол. XX в.'],
 'ugol-pechnika':['По аналогам','Первая пол. XX в.'],
 'ugol-pechnika/damper':['Бытование типа','XIX — первая пол. XX в.'],
 'ugol-pechnika/wooden-mold':['По аналогам','Начало XX в.'],
 'ugol-pechnika/metal-stamp':['Техника клеймения','Конец XIX — нач. XX в.'],
 'burzhuyka/rocket':['Бытование типа','С 1980-х гг.']
};
function syncPeriod(zone,model){
 if(zone==='archive-fire')return;
 const key=zone+'/'+(model?.id||'default');
 const [kind,date]=PERIODS[key]||(zone==='burzhuyka'&&model?.id!=='interior'?['Вариация','Современный быт']:PERIODS[zone]);
 const caption=document.createElement('small'),value=document.createElement('span');
 caption.textContent=kind;value.textContent=date;periodBadge.replaceChildren(caption,value);
 periodBadge.setAttribute('aria-label',kind+': '+date);
}
const audioGuide=createExhibitAudio({
 'archive-fire':localURL('assets/audio/archive-fire-audioguide-v1.m4a'),
 kamenka:localURL('assets/audio/kamenka-audioguide-v2.m4a'),
 glinobitnaya:localURL('assets/audio/glinobitnaya-audioguide-v2.m4a'),
 belaya:localURL('assets/audio/belaya-audioguide-v2.m4a'),
 gollandka:localURL('assets/audio/gollandka-audioguide-v1.m4a'),
 burzhuyka:localURL('assets/audio/burzhuyka-audioguide-v2.m4a')
});
const archiveInstruction=createArchiveInstruction({
 videoURL:localURL('assets/video/archive-instruction-v8.mp4'),
 posterURL:localURL('assets/video/archive-instruction-v8.jpg')
});
const belayaScan=createBelayaScan({localURL});
let zoneMenuButton,zoneMenu;
const getZone=id=>ZONES.find(z=>z.id===id),zonePath=id=>new URL(id+'/',APP_BASE).pathname;
function routeZone(){const q=new URL(location.href).searchParams.get('scene'),p=location.pathname.slice(APP_BASE.pathname.length).split('/').filter(Boolean)[0];return getZone(q)?q:getZone(p)?p:'kamenka';}
function showDialog(id){$(id).showModal();}
function toast(t){$('toast').textContent=t;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,3500);}
function setupNavigation(){
 document.querySelectorAll('a.brand').forEach(a=>a.href=APP_BASE.href);
 $('zone-links').replaceChildren(...ZONES.map(z=>{const a=document.createElement('a'),n=document.createElement('span');a.href=zonePath(z.id);a.dataset.scene=z.id;n.textContent=z.number;a.append(n,document.createTextNode(z.title));a.addEventListener('click',e=>{if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;e.preventDefault();selectScene(z.id);$('main').scrollIntoView({behavior:'instant'});});return a;}));
 $('zone-select').replaceChildren(...ZONES.map(z=>{const o=document.createElement('option');o.value=z.id;o.textContent=`${z.number} · ${z.title}`;return o;}));$('zone-select').addEventListener('change',e=>selectScene(e.target.value));
 // Retain the native select as the routing/embedding contract, with a themed chooser for visitors.
 $('zone-select').hidden=true;
 const label=$('zone-select').closest('.zone-mobile');label.removeAttribute('for');
 zoneMenuButton=document.createElement('button');zoneMenuButton.type='button';zoneMenuButton.id='zone-menu-trigger';zoneMenuButton.className='zone-menu-trigger';zoneMenuButton.setAttribute('aria-haspopup','dialog');zoneMenuButton.setAttribute('aria-expanded','false');zoneMenuButton.setAttribute('aria-controls','zone-menu');label.append(zoneMenuButton);
 zoneMenu=document.createElement('dialog');zoneMenu.id='zone-menu';zoneMenu.className='zone-menu';zoneMenu.setAttribute('aria-labelledby','zone-menu-title');
 const head=document.createElement('div');head.className='zone-menu-head';const title=document.createElement('h2');title.id='zone-menu-title';title.textContent='Раздел выставки';
 const close=document.createElement('button');close.type='button';close.className='icon-button';close.textContent='×';close.setAttribute('aria-label','Закрыть выбор раздела');close.addEventListener('click',()=>zoneMenu.close());head.append(title,close);
 const list=document.createElement('nav');list.className='zone-menu-options';list.setAttribute('aria-label','Разделы выставки');
 const options=ZONES.map(z=>{const b=document.createElement('button');b.type='button';b.dataset.scene=z.id;const n=document.createElement('span');n.textContent=z.number;b.append(n,document.createTextNode(z.title));b.addEventListener('click',()=>{zoneMenu.close();selectScene(z.id);});list.append(b);return b;});
 list.addEventListener('keydown',e=>{const i=options.indexOf(document.activeElement);if(i<0)return;const next=e.key==='ArrowDown'?(i+1)%options.length:e.key==='ArrowUp'?(i+options.length-1)%options.length:e.key==='Home'?0:e.key==='End'?options.length-1:null;if(next!==null){e.preventDefault();options[next].focus();}});
 zoneMenu.append(head,list);document.body.append(zoneMenu);
 zoneMenuButton.addEventListener('click',()=>{zoneMenu.showModal();zoneMenuButton.setAttribute('aria-expanded','true');options.find(b=>b.dataset.scene===current)?.focus({preventScroll:true});});
 zoneMenu.addEventListener('close',()=>{zoneMenuButton.setAttribute('aria-expanded','false');zoneMenuButton.focus({preventScroll:true});});
 zoneMenu.addEventListener('click',e=>{if(e.target===zoneMenu){const r=zoneMenu.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)zoneMenu.close();}});
}
function syncNavigation(z){document.querySelectorAll('[data-scene]').forEach(a=>{if(a.dataset.scene===z.id)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});$('zone-select').value=z.id;zoneMenuButton.textContent=z.number+' · '+z.title;zoneMenuButton.setAttribute('aria-label','Выбрать раздел: '+z.title);for(const a of document.querySelectorAll('a[href*="#"]')){const hash=new URL(a.href,location.href).hash;if(hash)a.href=location.pathname+location.search+hash;}document.title=z.title+' · Живая печь';}
function renderEvidence(){const s=SCENES[current];if(!s?.evidence)return;$('evidence-content').replaceChildren(...s.evidence[evidenceType].map(([title,body],i)=>{const item=document.createElement('div'),n=document.createElement('span'),c=document.createElement('div'),h=document.createElement('h3'),p=document.createElement('p');item.className='evidence-item';n.textContent=String(i+1).padStart(2,'0');h.textContent=title;p.textContent=body;c.append(h,p);item.append(n,c);return item;}));document.querySelectorAll('[data-evidence]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.evidence===evidenceType)));}
function openPhoto(src,caption){$('photo-full').src=src;$('photo-full').alt=caption;$('photo-caption').textContent=caption;showDialog('photo-dialog');}
function stopAnimation(){cancelAnimationFrame(raf);$('smoke-diagram').hidden=true;$('smoke-diagram').classList.remove('running');if(typeof viewer.pause==='function'){viewer.pause();viewer.currentTime=0;}$('timeline').hidden=true;$('progress').value=0;$('play').setAttribute('aria-pressed','false');$('play-label').textContent=reduce.matches?'Показать схему без движения':'Показать, как работает';}
async function selectScene(id,writeURL=true,requestedModel){
 const zone=getZone(id)||ZONES[0];id=zone.id;const sequence=++loadSequence;stopAnimation();clearTimeout(loadTimer);current=id;modelReady=false;exhibitHotspots.reset();
 const variant=getCollectionModel(id,requestedModel??(!writeURL?new URL(location.href).searchParams.get('model'):null));
 if(writeURL){const url=new URL(zonePath(id),location.origin);if(variant&&variant.id!=='interior')url.searchParams.set('model',variant.id);history.pushState({scene:id,model:variant?.id},'',url.pathname+url.search);}
 syncNavigation(zone);collectionChooser.sync(id,variant);syncPeriod(id,variant);audioGuide.sync(id);archiveInstruction.sync(id);belayaScan.sync(id);glinobitnayaCollection.sync(id);foodCollection.sync(id);
 const s=SCENES[id],hasModel=Boolean(s?.model),audioOnly=id==='archive-fire';
 document.body.classList.toggle('archive-mode',audioOnly);
 $('empty-zone').hidden=hasModel||audioOnly;for(const key of ['experience','evidence','sources-nav','route-banner'])$(key).hidden=key==='experience'?!(hasModel||audioOnly):!hasModel;
 const next=ZONES[(ZONES.findIndex(z=>z.id===id)+1)%ZONES.length];$('next-scene').textContent='Далее: '+next.title;
 if(!hasModel){activeModel=null;viewer.removeAttribute('src');delete viewer.dataset.collectionModel;delete viewer.dataset.modelTitle;delete viewer.dataset.modelDescription;delete viewer.dataset.scaleNote;$('empty-zone-index').textContent=zone.number+' / Раздел выставки';$('empty-zone-title').textContent=zone.title;window.dispatchEvent(new Event('pech-model-change'));return;}
 activeModel=variant?{...s,...variant,orbit:variant.orbit||'28deg 66deg auto',target:variant.target||'auto auto auto',alt:variant.title}:s;
 const selection=activeModel;
 if(variant){viewer.dataset.collectionModel=variant.id;viewer.dataset.modelTitle=variant.title;viewer.dataset.modelDescription=variant.description;viewer.dataset.scaleNote=variant.scaleNote||'';}
 else{delete viewer.dataset.collectionModel;delete viewer.dataset.modelTitle;delete viewer.dataset.modelDescription;delete viewer.dataset.scaleNote;}
 window.dispatchEvent(new Event('pech-model-change'));
 const hasSources=Boolean(s.evidence),hasDiagram=Boolean(s.diagram);for(const key of ['evidence','sources-nav'])$(key).hidden=!hasSources;document.querySelector('.source-peek').hidden=!hasSources;document.querySelector('.learning-card').hidden=!hasDiagram;
 $('scene-period').textContent=s.period;$('scene-title').innerHTML=s.title;$('scene-description').textContent=s.description;$('model-credit').textContent=s.viewerLabel;$('model-status').textContent=s.viewerNote;$('viewer-badge').textContent=variant?variant.title:(id==='kamenka'?'Жилище пещерного человека':zone.title);$('evidence-title').textContent='Модель и исторические источники';$('learning-title').textContent=s.learningTitle;$('learning-description').textContent=s.learningDescription;
 if(hasSources){$('reference-thumb').src=ref(s.photo);$('reference-caption').textContent=s.caption;$('reference-large').src=ref(s.photo);$('reference-large').alt=s.photoCaption;$('large-caption').textContent=s.photoCaption;$('source-link').href=s.source;}document.querySelector('.viewer-index').textContent=zone.number;
 if(hasDiagram){const steps=$('smoke-diagram').querySelectorAll('.smoke-step');s.diagram.forEach(([title,detail],i)=>{steps[i].querySelector('strong').textContent=title;steps[i].querySelector('small').textContent=detail;});$('smoke-diagram').setAttribute('aria-label','Условная схема: '+s.diagram.map(x=>x.join(' — ')).join('; '));}
 if(hasSources){$('source-gallery').replaceChildren(...s.photos.map(([file,caption])=>{const f=document.createElement('figure'),b=document.createElement('button'),img=document.createElement('img'),cap=document.createElement('figcaption');b.type='button';b.setAttribute('aria-label','Открыть: '+caption);img.src=ref(file);img.alt=caption;img.loading='lazy';cap.textContent=caption;b.append(img);b.addEventListener('click',()=>openPhoto(ref(file),caption));f.append(b,cap);return f;}));
 $('bibliography').replaceChildren(...s.bibliography.map(([name,url])=>{const p=document.createElement('p'),a=document.createElement('a');a.href=url;a.textContent=name;a.target='_blank';a.rel='noopener';p.append(a);return p;}));evidenceType='confirmed';renderEvidence();}$('viewer-error').hidden=true;$('play').disabled=true;$('loading-label').textContent='Готовим 3D-модель…';
 try{if(!customElements.get('model-viewer'))await(viewerDefinition??=import('./vendor/model-viewer.min.js'));if(sequence!==loadSequence)return;viewer.cameraOrbit=selection.orbit;viewer.cameraTarget=selection.target;viewer.alt=selection.alt;viewer.setAttribute('aria-label',selection.alt);const reuseLoadedModel=viewer.src===localURL(selection.model)&&viewer.hasAttribute('loaded');if(!reuseLoadedModel)viewer.removeAttribute('loaded');viewer.removeAttribute('ios-src');viewer.setAttribute('ar-scale',variant?.scaleStatus==='estimated'?'fixed':'auto');viewer.setAttribute('min-camera-orbit','auto 25deg '+(id==='belaya'?'0.04m':variant&&variant.id!=='interior'?'auto':'2.4m'));viewer.setAttribute('max-camera-orbit','auto 87deg '+(id==='belaya'?'0.42m':variant&&variant.id!=='interior'?'auto':'8m')); // Quick Look exports a correctly typed USDZ Blob.
 viewer.src=localURL(selection.model);if(reuseLoadedModel){onModelLoaded();return;}loadTimer=setTimeout(()=>{if(!modelReady&&sequence===loadSequence)$('loading-label').textContent='Загрузка продолжается. Проверьте соединение с интернетом.';},30000);}catch{if(sequence===loadSequence)$('viewer-error').hidden=false;}
}
function finishAnimation(){cancelAnimationFrame(raf);$('progress').value=12;$('stage').textContent='Пояснение завершено. Движение и время показаны условно.';$('play').setAttribute('aria-pressed','false');$('play-label').textContent='Посмотреть ещё раз';$('smoke-diagram').classList.remove('running');$('smoke-diagram').dataset.phase='3';}
function updateTimeline(){const t=(performance.now()-tutorialStarted)/1000;if(t>=12){finishAnimation();return;}$('progress').value=t;const phase=t<.5?0:t<3?1:t<7?2:3;$('smoke-diagram').dataset.phase=String(phase);if($('stage').dataset.phase!==String(phase)){$('stage').textContent=SCENES[current].stages[phase];$('stage').dataset.phase=phase;}raf=requestAnimationFrame(updateTimeline);}
async function copyLink(text,b,code){b.disabled=true;try{if(!navigator.clipboard)throw Error();await Promise.race([navigator.clipboard.writeText(text),new Promise((_,reject)=>setTimeout(()=>reject(Error()),1500))]);b.textContent='Скопировано';}catch{const r=document.createRange();r.selectNodeContents(code);const selection=getSelection();selection.removeAllRanges();selection.addRange(r);b.textContent='Ссылка выделена — скопируйте';}finally{b.disabled=false;}}
function renderNFC(){$('nfc-links').replaceChildren(...ZONES.map(z=>{const url=new URL(zonePath(z.id),location.origin).href,item=document.createElement('div'),h=document.createElement('strong'),code=document.createElement('code'),b=document.createElement('button'),qr=document.createElement('img'),a=document.createElement('a');item.className='nfc-item';h.textContent=z.number+' · '+z.title;code.textContent=url;b.textContent='Скопировать ссылку';b.addEventListener('click',()=>copyLink(url,b,code));qr.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(toSVG(url));qr.alt='QR-код: '+z.title;qr.width=132;qr.height=132;a.href=qr.src;a.download=z.id+'-qr.svg';a.className='text-link';a.textContent='Скачать QR-код';item.append(h,code,b,qr,a);return item;}));}
document.querySelectorAll('[data-dialog]').forEach(b=>b.addEventListener('click',()=>{if(b.dataset.dialog==='nfc')renderNFC();showDialog(b.dataset.dialog);}));
document.querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click',()=>b.closest('dialog').close()));
document.querySelectorAll('dialog').forEach(d=>d.addEventListener('click',e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close();}}));
document.querySelectorAll('[data-evidence]').forEach(b=>b.addEventListener('click',()=>{evidenceType=b.dataset.evidence;renderEvidence();}));
$('photo-open').addEventListener('click',()=>{const s=SCENES[current];if(s?.photo)openPhoto(ref(s.photo),s.photoCaption);});
window.addEventListener('popstate',()=>selectScene(routeZone(),false));
$('next-scene').addEventListener('click',()=>{const i=ZONES.findIndex(z=>z.id===current);selectScene(ZONES[(i+1)%ZONES.length].id);$('main').scrollIntoView({behavior:'instant'});});
$('reset-camera').addEventListener('click',()=>{const s=activeModel;if(s&&typeof viewer.jumpCameraToGoal==='function'){viewer.cameraOrbit=s.orbit;viewer.cameraTarget=s.target;viewer.jumpCameraToGoal();}});
$('retry').addEventListener('click',()=>{viewer.removeAttribute('src');selectScene(current,false,viewer.dataset.collectionModel);});
function onModelLoaded(){if(!SCENES[current])return;modelReady=true;clearTimeout(loadTimer);viewer.setAttribute('loaded','');$('viewer-error').hidden=true;$('play').disabled=false;viewer.pause();viewer.currentTime=0;$('load-progress').value=1;viewer.jumpCameraToGoal();exhibitHotspots.show(current,viewer.dataset.collectionModel);}
viewer.addEventListener('load',onModelLoaded);
viewer.addEventListener('progress',e=>{$('load-progress').value=e.detail.totalProgress;$('loading-label').textContent='Загрузка 3D · '+Math.round(e.detail.totalProgress*100)+'%';});
viewer.addEventListener('error',()=>{if(!SCENES[current])return;modelReady=false;exhibitHotspots.reset();clearTimeout(loadTimer);$('viewer-error').hidden=false;$('play').disabled=true;});
viewer.addEventListener('ar-status',e=>{if(e.detail.status==='failed')showDialog('ar-fallback');});
$('ar-launch').addEventListener('click',async()=>{if(!modelReady){toast('3D-модель ещё загружается. Попробуйте через несколько секунд.');return;}stopAnimation();if(viewer.canActivateAR){try{await viewer.activateAR();}catch{showDialog('ar-fallback');}}else showDialog('ar-fallback');});
$('play').addEventListener('click',()=>{if($('play').getAttribute('aria-pressed')==='true'){stopAnimation();return;}$('smoke-diagram').hidden=false;$('timeline').hidden=false;$('stage').dataset.phase='';$('play').setAttribute('aria-pressed','true');if(reduce.matches){$('smoke-diagram').dataset.phase='3';$('progress').value=7;$('stage').textContent='Статичная условная схема. '+SCENES[current].stages[2];$('play-label').textContent='Скрыть схему';return;}tutorialStarted=performance.now();$('smoke-diagram').classList.add('running');$('play-label').textContent='Остановить пояснение';updateTimeline();});
reduce.addEventListener('change',stopAnimation);document.addEventListener('visibilitychange',()=>{if(document.hidden)stopAnimation();});
setupNavigation();selectScene(routeZone(),false);

// Feedback is a visitor-reviewed email draft; the exhibition does not send or store it.
function setupVisitorFeedback(){
 const section=document.createElement('section');
 section.className='visitor-feedback';section.setAttribute('aria-labelledby','feedback-heading');
 section.innerHTML='<p class="eyebrow">Ваше впечатление</p><h2 id="feedback-heading">Помогите сделать экскурсию лучше</h2><p>Расскажите, что понравилось, или сообщите, если что-то не работает.</p><div class="feedback-actions"><button type="button" class="button secondary" data-feedback="problem">Сообщить о проблеме</button><button type="button" class="button secondary" data-feedback="liked">Что понравилось</button></div>';
 $('main').append(section);
 const dialog=document.createElement('dialog');dialog.id='visitor-feedback-dialog';dialog.className='feedback-dialog';dialog.setAttribute('aria-labelledby','feedback-dialog-title');
 dialog.innerHTML='<div class="feedback-dialog-head"><h2 id="feedback-dialog-title">Обратная связь</h2><button type="button" class="icon-button" aria-label="Закрыть обратную связь">×</button></div><p id="feedback-context" class="feedback-context"></p><label for="feedback-kind">О чём хотите рассказать?</label><select id="feedback-kind"><option value="problem">Сообщить о проблеме</option><option value="liked">Что понравилось</option></select><label for="feedback-message" id="feedback-message-label">Что произошло?</label><textarea id="feedback-message" rows="4" required minlength="3" maxlength="2000" aria-describedby="feedback-instructions" placeholder="Например: модель не появилась после загрузки"></textarea><p id="feedback-instructions">Откроется ваша почта. Проверьте текст и отправьте письмо, чтобы музей получил отзыв.</p><div class="feedback-actions"><a class="button primary" id="feedback-mail">Отправить</a><button type="button" class="button secondary" id="feedback-copy">Скопировать текст</button></div><p class="feedback-recipient">Почта музея: <a href="mailto:pechmuseum@mail.ru">pechmuseum@mail.ru</a></p><p id="feedback-status" class="feedback-status" role="status" aria-live="polite"></p><div id="feedback-manual-copy" hidden><label for="feedback-copy-text">Текст письма для копирования</label><textarea id="feedback-copy-text" rows="6" readonly></textarea></div>';
 document.body.append(dialog);
 const kind=$('feedback-kind'),message=$('feedback-message'),mail=$('feedback-mail'),status=$('feedback-status');
 let trigger=null,context='',pageURL='',lastViewedModel=null;
 // Attribute feedback to the model the visitor used, rather than combining two viewers.
 document.addEventListener('change',event=>{
  if(['food-model-select','glina-model-select','belaya-model-select'].includes(event.target.id)){
   lastViewedModel={zone:current,title:event.target.selectedOptions[0].textContent.replace(/^\d+\s*·\s*/,'')};
  }
 });
 document.addEventListener('pointerdown',event=>{
  const control=event.composedPath().find(node=>/^(?:food|glina)-(?:viewer|reset|ar)$|^(?:viewer|reset-camera|ar-launch)$/.test(node?.id||''));
  if(!control)return;
  const title=control.id.startsWith('food-')?$('food-model-title')?.textContent:control.id.startsWith('glina-')?$('glina-model-title')?.textContent:viewer.dataset.modelTitle||$('viewer-badge').textContent;
  if(title)lastViewedModel={zone:current,title};
 });
 const text=()=>[kind.selectedOptions[0].textContent,'Проект: Живая печь',context,'Страница: '+pageURL,'',message.value.trim()].join('\n');
 function update(){
  const liked=kind.value==='liked';
  $('feedback-message-label').textContent=liked?'Что вам запомнилось?':'Что произошло?';
  message.placeholder=liked?'Например: понравилось рассматривать блюда в 3D':'Например: модель не появилась после загрузки';
  message.setCustomValidity(message.value.trim().length<3?'Напишите несколько слов об экскурсии.':'');
  mail.href='mailto:pechmuseum@mail.ru?subject='+encodeURIComponent('Живая печь — '+kind.selectedOptions[0].textContent)+'&body='+encodeURIComponent(text());
  status.textContent='';$('feedback-manual-copy').hidden=true;
 }
 function open(type,button){
  trigger=button;kind.value=type;
  const zone=getZone(current),model=lastViewedModel?.zone===current?lastViewedModel.title:viewer.dataset.modelTitle||$('viewer-badge').textContent;
  context='Раздел: '+zone.title+(current!=='archive-fire'&&model&&model!==zone.title?'\nМодель: '+model:'');
  const url=new URL('https://pechmuseum.ru/zhivaya-pech-ar');url.searchParams.set('scene',current);pageURL=url.href;
  $('feedback-context').textContent=context;update();dialog.showModal();message.focus({preventScroll:true});
 }
 for(const button of section.querySelectorAll('[data-feedback]'))button.addEventListener('click',()=>open(button.dataset.feedback,button));
 dialog.querySelector('.feedback-dialog-head button').addEventListener('click',()=>dialog.close());
 dialog.addEventListener('close',()=>trigger?.focus({preventScroll:true}));
 dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}});
 kind.addEventListener('change',update);message.addEventListener('input',update);
 mail.addEventListener('click',e=>{if(!message.reportValidity())e.preventDefault();});
 $('feedback-copy').addEventListener('click',async()=>{
  if(!message.reportValidity())return;
  try{
   await navigator.clipboard.writeText(text());
   status.textContent='Текст скопирован. Вставьте его в письмо на pechmuseum@mail.ru и отправьте.';
  }catch{
   // Preserve the visitor's message when clipboard access is unavailable.
   $('feedback-manual-copy').hidden=false;
   const copyText=$('feedback-copy-text');copyText.value=text();copyText.focus();copyText.select();
   status.textContent='Выделите и скопируйте текст, затем отправьте его на pechmuseum@mail.ru.';
  }
 });
}
setupVisitorFeedback();
