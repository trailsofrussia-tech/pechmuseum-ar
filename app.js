import {createJourney,preview42,fastURL} from './journey.js?v=46';
import {ensureViewer,showPoster,createRetry} from './viewer-support.js';
import {toSVG} from './vendor/qr-local.js';
const APP_BASE=new URL('.',import.meta.url);
const localURL=p=>fastURL(new URL(p.replace(/^\//,''),APP_BASE).href);
import {ZONES} from './zones.js?v=2594e5b1bca294a947e2329320e366d80098ae4e';
import {SCENES} from './scene-data.js?v=2594e5b1bca294a947e2329320e366d80098ae4e';
import {createCollectionChoosers,getCollectionModel} from './burzhuyka-collection.js?v=45';
import {createExhibitHotspots} from './exhibit-hotspots.js?v=2594e5b1bca294a947e2329320e366d80098ae4e';
import {createExhibitAudio,KAMENKA_NOTE,TRANSCRIPTS} from './exhibit-audio.js?v=49';
import {createGlinobitnayaCollection} from './glinobitnaya-collection.js?v=glina-20261114';
import {createModelCollection} from './model-collection.js?v=44';
import {createFoodCollection} from './food-collection.js?v=45';
import {createArchiveInstruction} from './archive-instruction.js?v=instruction-v8';
import {createBelayaScan} from './belaya-scan.js?v=45';
const $=id=>document.getElementById(id);
const viewer=$('viewer');
let current='kamenka',toastTimer=0,modelReady=false,activeModel=null,selectionURL,loadSequence=0;
const exhibitHotspots=createExhibitHotspots(viewer);
const collectionChooser=createCollectionChoosers((zone,model)=>selectScene(zone,true,model));
const glinobitnayaCollection=createGlinobitnayaCollection({localURL,createHotspots:createExhibitHotspots,createCollection:createModelCollection});
const foodCollection=createFoodCollection({localURL,createCollection:createModelCollection});
// Keep the existing selects as the shared model state for navigation and feedback.
const bruniquel=createModelCollection({
 localURL,zone:'kamenka',prefix:'bruniquel',eyebrow:'01 / Две проекции',
 title:'Проект: Пещера Брюникель',assetDirectory:'assets/bruniquel-collection',
 filePrefix:'bruniquel',orbit:'26deg 60deg auto',
 models:[{id:'terrain',version:2,orbit:'10deg 32deg auto',title:'Схема с метками'},{id:'diorama',title:'Диорама',orbit:'12deg 42deg auto'}]
});
const stages=createModelCollection({
 localURL,zone:'kurnaya',prefix:'stages',eyebrow:'03 / Курная печь',
 title:'Этапы постройки',assetDirectory:'assets/stages-collection',
 filePrefix:'stages',orbit:'26deg 60deg auto',
 models:[{id:'base',title:'Основание'},{id:'stone',title:'Каменная засыпка'},
         {id:'vault',title:'Форма свода'},{id:'arch',title:'Стены и устье'}]
});

function setupModelPicker(select){
 const label=select.labels[0];
 const section=select.closest('section');
 const title=section.querySelector('h2')?.textContent||label.textContent;
 const trigger=document.createElement('button');
 trigger.type='button';
 trigger.className='zone-menu-trigger model-trigger';
 trigger.id=select.id+'-trigger';
 trigger.setAttribute('aria-haspopup','dialog');
 trigger.setAttribute('aria-expanded','false');
 if(select.hasAttribute('aria-describedby'))trigger.setAttribute('aria-describedby',select.getAttribute('aria-describedby'));
 const dialog=document.createElement('dialog');
 dialog.className='zone-menu model-picker';
 dialog.id=select.id+'-dialog';
 trigger.setAttribute('aria-controls',dialog.id);
 dialog.innerHTML='<div class="zone-menu-head"><h2></h2><button class="icon-button" type="button" aria-label="Закрыть выбор">×</button></div><div class="zone-menu-options"></div>';
 const heading=dialog.querySelector('h2');
 heading.id=dialog.id+'-heading';
 heading.textContent=title;
 dialog.setAttribute('aria-labelledby',heading.id);
 const list=dialog.querySelector('.zone-menu-options');
 const series=select.id==='stages-model-select'||select.id==='bruniquel-model-select';
 const options=Array.from(select.options,(o,i)=>{
   const b=document.createElement('button'),number=document.createElement('span');
   b.type='button';
   number.textContent=String(i+1).padStart(2,'0');
   b.append(number,document.createTextNode(o.textContent.replace(/^\d+\s*·\s*/,'')));
   if(series){
     const preview=new Image();
     preview.alt='';
     preview.loading='lazy';
     preview.src=localURL('assets/posters/'+select.id.split('-')[0]+'-'+o.value+'-v1.jpg');
     b.insertBefore(preview,number.nextSibling);
   }
   b.onclick=()=>{
     dialog.close();
     if(i!==select.selectedIndex){
       select.selectedIndex=i;
       select.dispatchEvent(new Event('change',{bubbles:true}));
     }
   };
   list.append(b);
   return b;
 });
 function sync(){
   const selected=select.selectedIndex;
   trigger.textContent=select.options[selected]?.textContent||title;
   trigger.setAttribute('aria-label',label.textContent+' — '+trigger.textContent);
   options.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===selected)));
 }
 trigger.onclick=()=>{
   sync();dialog.showModal();trigger.setAttribute('aria-expanded','true');
   options[select.selectedIndex]?.focus({preventScroll:true});
   const item=options[select.selectedIndex];
   if(item)dialog.scrollTop=Math.max(0,item.offsetTop-dialog.clientHeight/2);
 };
 list.onkeydown=e=>{
   const i=options.indexOf(e.target),last=options.length-1;
   const next={ArrowDown:(i+1)%options.length,ArrowUp:(i+last)%options.length,Home:0,End:last}[e.key];
   if(Number.isInteger(next)){e.preventDefault();options[next].focus()}
 };
 dialog.querySelector('.icon-button').onclick=()=>dialog.close();
 dialog.onclick=e=>{
   if(e.target!==dialog)return;
   const r=dialog.getBoundingClientRect();
   if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
 };
 dialog.onclose=()=>{trigger.setAttribute('aria-expanded','false');trigger.focus({preventScroll:true})};
 select.hidden=true;
 label.htmlFor=trigger.id;
 select.after(trigger);
 if(series){
   const row=document.createElement('div');
   row.className='projection-switch';
   trigger.before(row);
   row.append(trigger);
   for(const direction of [-1,1]){
     const arrow=document.createElement('button');
     arrow.type='button';
     arrow.className='icon-button';
     arrow.setAttribute('aria-label',select.id.startsWith('stages')
       ? (direction===1?'Следующий этап':'Предыдущий этап')
       : (direction===1?'Следующая проекция':'Предыдущая проекция'));
     arrow.textContent=direction===1?'›':'‹';
     arrow.onclick=()=>{
       select.selectedIndex=(select.selectedIndex+direction+options.length)%options.length;
       select.dispatchEvent(new Event('change',{bubbles:true}));
     };
     if(direction===1)row.append(arrow);else row.prepend(arrow);
   }
 }
 document.body.append(dialog);
 select.addEventListener('change',sync);
 sync();
 return ()=>{if(dialog.open&&section.hidden)dialog.close();sync()};
}
const syncPickers=Array.from(document.querySelectorAll('select[id$="-model-select"]'),setupModelPicker);

const mainRetry=createRetry();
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
 'archive-fire':{url:localURL('assets/audio/archive-fire-audioguide-v1.m4a'),duration:68,transcript:TRANSCRIPTS['archive-fire']},
 kamenka:{url:localURL('assets/audio/kamenka-audioguide-v2.m4a'),duration:107,transcript:KAMENKA_NOTE},
 glinobitnaya:{url:localURL('assets/audio/glinobitnaya-audioguide-v2.m4a'),duration:76,transcript:TRANSCRIPTS['glinobitnaya']},
 kurnaya:{url:localURL('assets/audio/kurnaya-audioguide-v1.m4a'),duration:93,transcript:TRANSCRIPTS.kurnaya},
 belaya:{url:localURL('assets/audio/belaya-audioguide-v2.m4a'),duration:87,transcript:TRANSCRIPTS['belaya']},
 gollandka:{url:localURL('assets/audio/gollandka-audioguide-v1.m4a'),duration:120,transcript:TRANSCRIPTS['gollandka']},
 burzhuyka:{url:localURL('assets/audio/burzhuyka-audioguide-v3.m4a'),duration:157,transcript:TRANSCRIPTS['burzhuyka']}
});
const archiveInstruction=createArchiveInstruction({
 videoURL:localURL('assets/video/archive-instruction-v8.mp4'),
 posterURL:localURL('assets/video/archive-instruction-v8.jpg')
});
const belayaScan=createBelayaScan({localURL});
const guideHead=document.createElement('section');
guideHead.id='guide-head';
guideHead.innerHTML='<h1></h1>';
document.querySelector('.zone-navigation').after(guideHead);
let zoneMenuButton,zoneMenu;
const getZone=id=>ZONES.find(z=>z.id===id),zonePath=id=>new URL(id+'/',APP_BASE).pathname;
function routeZone(){const q=new URL(location.href).searchParams.get('scene'),p=location.pathname.slice(APP_BASE.pathname.length).split('/').filter(Boolean)[0];return getZone(q)?q:getZone(p)?p:'archive-fire';}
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
function stopAnimation(){if(typeof viewer.pause==='function'){viewer.pause();viewer.currentTime=0;}}
async function selectScene(id,writeURL=true,requestedModel,retry=false){
 journey.sample();
 const zone=getZone(id)||ZONES[0];id=zone.id;const sequence=++loadSequence;stopAnimation();mainRetry.cancel(!retry);current=id;modelReady=false;exhibitHotspots.reset();
 $('ar-launch').disabled=$('reset-camera').disabled=true;
 $('viewer-error').hidden=true;
 $('load-progress').value=0;
 const variant=getCollectionModel(id,requestedModel??(!writeURL?new URL(location.href).searchParams.get('model'):null));
 if(writeURL){const url=new URL(zonePath(id),location.origin);const via=new URL(location.href).searchParams.get('via');if(['qr','nfc','test'].includes(via))url.searchParams.set('via',via);if(variant&&variant.id!=='interior')url.searchParams.set('model',variant.id);history.pushState({scene:id,model:variant?.id},'',url.pathname+url.search);}
 document.body.classList.toggle('white-stove',id==='belaya');
 guideHead.hidden=id==='archive-fire';
 guideHead.querySelector('h1').textContent=zone.title;
 syncNavigation(zone);journey.sync(zone);collectionChooser.sync(id,variant);syncPeriod(id,variant);audioGuide.sync(id);archiveInstruction.sync(id);belayaScan.sync(id);glinobitnayaCollection.sync(id);foodCollection.sync(id);bruniquel.sync(id);showFieldFilm(id);stages.sync(id);syncPickers.forEach(sync=>sync());
 const s=SCENES[id],hasModel=Boolean(s?.model),audioOnly=id==='archive-fire';
 document.body.classList.toggle('archive-mode',audioOnly);
 $('empty-zone').hidden=hasModel||audioOnly;for(const key of ['experience','route-banner'])$(key).hidden=key==='experience'?!(hasModel||audioOnly):!hasModel;
 const next=ZONES[(ZONES.findIndex(z=>z.id===id)+1)%ZONES.length];$('next-scene').textContent='Далее: '+next.title;
 if(!hasModel){activeModel=null;clearSource();delete viewer.dataset.collectionModel;delete viewer.dataset.modelTitle;delete viewer.dataset.modelDescription;delete viewer.dataset.scaleNote;$('empty-zone-index').textContent=zone.number+' / Раздел выставки';$('empty-zone-title').textContent=zone.title;window.dispatchEvent(new Event('pech-model-change'));return;}
 activeModel=variant?{...s,...variant,orbit:variant.orbit||'28deg 66deg auto',target:variant.target||'auto auto auto',alt:variant.title}:s;
 if(id==='belaya'){activeModel.orbit='0deg 80deg 105%';activeModel.target='auto auto auto';}
 const selection=activeModel;
 selectionURL=localURL(selection.model)+(retry?'?retry='+Date.now():'');
 if(variant){viewer.dataset.collectionModel=variant.id;viewer.dataset.modelTitle=variant.title;viewer.dataset.modelDescription=variant.description;viewer.dataset.scaleNote=variant.scaleNote||'';}
 else{delete viewer.dataset.collectionModel;delete viewer.dataset.modelTitle;delete viewer.dataset.modelDescription;delete viewer.dataset.scaleNote;}
 window.dispatchEvent(new Event('pech-model-change'));
 document.querySelector('.scene-description').hidden=true;
 $('scene-period').textContent=s.period;$('scene-title').innerHTML=s.title;$('scene-description').textContent=s.description;$('model-credit').textContent=s.viewerLabel;$('model-status').textContent=s.viewerNote;$('viewer-badge').textContent=variant?variant.title:(id==='kamenka'?'Жилище пещерного человека':zone.title);
 $('viewer-badge').toggleAttribute('data-repeat',$('viewer-badge').textContent===zone.title);
 document.querySelector('.viewer-index').textContent=zone.number;
 $('loading-label').textContent='Готовим 3D-модель…';

 try{
   if(preview42(viewer,selectionURL)){clearSource();return;}
   await ensureViewer();
   if(sequence!==loadSequence)return;
   viewer.cameraOrbit=selection.orbit;viewer.cameraTarget=selection.target;viewer.alt=selection.alt;viewer.setAttribute('aria-label',selection.alt);const reuseLoadedModel=viewer.src===selectionURL&&viewer.hasAttribute('loaded');if(!reuseLoadedModel)viewer.removeAttribute('loaded');viewer.removeAttribute('ios-src');viewer.setAttribute('ar-scale',variant?.scaleStatus==='estimated'?'fixed':'auto');viewer.setAttribute('min-camera-orbit','auto 25deg '+(id==='belaya'?'0.04m':variant&&variant.id!=='interior'?'auto':'2.4m'));viewer.setAttribute('max-camera-orbit','auto 87deg '+(id==='belaya'?'155%':variant&&variant.id!=='interior'?'auto':'8m')); // Quick Look exports a correctly typed USDZ Blob.
 viewer.src=selectionURL;if(reuseLoadedModel){onModelLoaded();return;}
 }catch(error){failModel(sequence,error)}
}
function clearSource(){
 if(customElements.get('model-viewer'))viewer.src=null;
 viewer.removeAttribute('src');
 viewer.removeAttribute('loaded');
}
function failModel(sequence,error){
 if(sequence!==loadSequence||!activeModel)return;
 ++loadSequence;
 modelReady=false;
 $('ar-launch').disabled=$('reset-camera').disabled=true;
 exhibitHotspots.reset();
 clearSource();
 showPoster($('viewer-error'),activeModel.model,activeModel.alt);
 mainRetry.schedule($('viewer-error'),()=>selectScene(current,false,viewer.dataset.collectionModel,true),error);
}
function unavailableAR(){
 if(!modelReady||!activeModel)return;
 showPoster($('viewer-error'),activeModel.model,activeModel.alt,true);
 $('viewer-error').scrollIntoView({block:'nearest'});
}
async function copyLink(text,b,code){b.disabled=true;try{if(!navigator.clipboard)throw Error();await Promise.race([navigator.clipboard.writeText(text),new Promise((_,reject)=>setTimeout(()=>reject(Error()),1500))]);b.textContent='Скопировано';}catch{const r=document.createRange();r.selectNodeContents(code);const selection=getSelection();selection.removeAllRanges();selection.addRange(r);b.textContent='Ссылка выделена — скопируйте';}finally{b.disabled=false;}}
function renderNFC(){$('nfc-links').replaceChildren(...ZONES.map(z=>{const url=new URL(zonePath(z.id),location.origin).href,item=document.createElement('div'),h=document.createElement('strong'),code=document.createElement('code'),b=document.createElement('button'),qr=document.createElement('img'),a=document.createElement('a');item.className='nfc-item';h.textContent=z.number+' · '+z.title;code.textContent=url;b.textContent='Скопировать ссылку';b.addEventListener('click',()=>copyLink(url,b,code));qr.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(toSVG(url));qr.alt='QR-код: '+z.title;qr.width=132;qr.height=132;a.href=qr.src;a.download=z.id+'-qr.svg';a.className='text-link';a.textContent='Скачать QR-код';item.append(h,code,b,qr,a);return item;}));}
document.querySelectorAll('[data-dialog]').forEach(b=>b.addEventListener('click',()=>{if(b.dataset.dialog==='nfc')renderNFC();showDialog(b.dataset.dialog);}));
document.querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click',()=>b.closest('dialog').close()));
document.querySelectorAll('dialog').forEach(d=>d.addEventListener('click',e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close();}}));
window.addEventListener('popstate',()=>selectScene(routeZone(),false));
$('next-scene').addEventListener('click',()=>{const i=ZONES.findIndex(z=>z.id===current);selectScene(ZONES[(i+1)%ZONES.length].id);$('main').scrollIntoView({behavior:'instant'});});
$('reset-camera').addEventListener('click',()=>{const s=activeModel;if(s&&typeof viewer.jumpCameraToGoal==='function'){viewer.cameraOrbit=s.orbit;viewer.cameraTarget=s.target;viewer.jumpCameraToGoal();}});
$('retry').addEventListener('click',()=>{clearSource();selectScene(current,false,viewer.dataset.collectionModel,true);});
function onModelLoaded(){if(!activeModel||viewer.src!==selectionURL||!viewer.loaded)return;modelReady=true;$('ar-launch').disabled=$('reset-camera').disabled=false;mainRetry.cancel();viewer.setAttribute('loaded','');$('viewer-error').hidden=true;viewer.pause();viewer.currentTime=0;$('load-progress').value=1;viewer.jumpCameraToGoal();exhibitHotspots.show(current,viewer.dataset.collectionModel);}
viewer.addEventListener('load',onModelLoaded);
viewer.addEventListener('progress',e=>{$('load-progress').value=e.detail.totalProgress;$('loading-label').textContent='Загрузка 3D · '+Math.round(e.detail.totalProgress*100)+'%';});
viewer.addEventListener('error',()=>{if(activeModel&&viewer.src===selectionURL)failModel(loadSequence)});
viewer.addEventListener('ar-status',e=>{if(e.detail.status==='failed')unavailableAR()});
$('ar-launch').addEventListener('click',async()=>{
 if(!modelReady)return;
 stopAnimation();
 const sequence=loadSequence;
 if(!viewer.canActivateAR)return unavailableAR();
 try{await viewer.activateAR()}catch{if(sequence===loadSequence)unavailableAR()}
});
document.querySelector('link[rel=icon]').href=localURL('assets/mark.svg');setupNavigation();

// Feedback is a visitor-reviewed email draft; the exhibition does not send or store it.
function setupVisitorFeedback(){
 const section=document.createElement('details');
 section.className='visitor-feedback';section.setAttribute('aria-labelledby','feedback-heading');
 section.innerHTML='<summary id="feedback-heading">Оставить отзыв</summary><p>Что запомнилось или помешало осмотру?</p><div class="feedback-actions"><button type="button" class="button secondary" data-feedback="liked">Что понравилось</button><button type="button" class="button secondary" data-feedback="problem">Сообщить о проблеме</button></div>';
 $('main').append(section);
 const dialog=document.createElement('dialog');dialog.id='visitor-feedback-dialog';dialog.className='feedback-dialog';dialog.setAttribute('aria-labelledby','feedback-dialog-title');
 dialog.innerHTML='<div class="feedback-dialog-head"><h2 id="feedback-dialog-title">Обратная связь</h2><button type="button" class="icon-button" aria-label="Закрыть обратную связь">×</button></div><p id="feedback-context" class="feedback-context"></p><label for="feedback-kind">О чём хотите рассказать?</label><select id="feedback-kind"><option value="problem">Сообщить о проблеме</option><option value="liked">Что понравилось</option></select><label for="feedback-message" id="feedback-message-label">Что произошло?</label><textarea id="feedback-message" rows="4" required minlength="3" maxlength="2000" aria-describedby="feedback-instructions" placeholder="Например: модель не появилась после загрузки"></textarea><p id="feedback-instructions">Откроется ваша почта. Проверьте текст и отправьте письмо, чтобы музей получил отзыв.</p><div class="feedback-actions"><a class="button primary" id="feedback-mail">Отправить</a><button type="button" class="button secondary" id="feedback-copy">Скопировать текст</button></div><p class="feedback-recipient">Почта музея: <a href="mailto:pechmuseum@mail.ru">pechmuseum@mail.ru</a></p><p id="feedback-status" class="feedback-status" role="status" aria-live="polite"></p><div id="feedback-manual-copy" hidden><label for="feedback-copy-text">Текст письма для копирования</label><textarea id="feedback-copy-text" rows="6" readonly></textarea></div>';
 document.body.append(dialog);
 const kind=$('feedback-kind'),message=$('feedback-message'),mail=$('feedback-mail'),status=$('feedback-status');
 let trigger=null,context='',pageURL='',lastViewedModel=null;
 // Attribute feedback to the model the visitor used, rather than combining two viewers.
 document.addEventListener('change',event=>{
  if(event.target.id?.endsWith('-model-select')){
   lastViewedModel={zone:current,title:event.target.selectedOptions[0].textContent.replace(/^\d+\s*·\s*/,'')};
  }
 });
 document.addEventListener('pointerdown',event=>{
  const control=event.composedPath().find(node=>/^(?:food|glina|bruniquel|stages)-(?:viewer|reset|ar)$|^(?:viewer|reset-camera|ar-launch)$/.test(node?.id||''));
  if(!control)return;
  const title=control.closest('.model-collection')?.querySelector('.viewer-chip')?.textContent||viewer.dataset.modelTitle||$('viewer-badge').textContent;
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

function mountMuseumSignature() {
 const mark=document.createElement('div');
 mark.className='museum-signature';
 mark.innerHTML="<svg aria-hidden=\"true\" focusable=\"false\" xmlns=\"http://www.w3.org/2000/svg\" width=\"320\" height=\"320\" viewBox=\"0 0 320 320\" fill=\"none\"><path d=\"M50.6796 279.955C50.4854 282.282 50.2427 284.609 50 286.936C68.7873 286.936 87.526 286.936 106.216 286.985C106.216 286.403 106.119 285.87 106.119 285.288L106.119 282.864C106.119 281.127 106.118 279.39 106.117 277.654C106.108 262.515 106.085 247.401 106.168 232.252C106.265 217.321 110.537 203.747 120.586 192.451C130.392 181.447 142.674 175.629 157.675 175.29C172.384 174.95 185.104 179.313 195.735 189.252C206.27 199.141 212.435 211.552 213.017 225.998C213.723 243.173 213.708 260.428 213.881 277.654C213.898 279.391 213.918 281.128 213.94 282.864C213.964 283.543 213.976 284.234 213.988 284.925L213.988 284.926C214 285.616 214.013 286.307 214.037 286.985H269.379V281.167C268.797 279.034 268.117 277.531 265.399 276.95C256.223 275.059 248.31 266.091 247.485 256.686C246.854 249.753 246.854 242.821 246.466 235.888C246.174 230.168 246.174 224.399 245.3 218.775C241.514 194.536 229.62 175.047 210.25 159.971C188.842 143.294 164.811 138.3 138.791 145.136C115.78 151.147 98.5946 165.642 86.2154 185.713C78.982 197.493 74.4186 210.291 73.7389 224.205C73.2535 233.367 73.3021 242.578 72.8652 251.789C72.2341 265.072 65.6803 273.411 52.8642 277.241C51.3592 277.677 50.7767 278.501 50.6796 279.955Z\" fill=\"currentColor\"></path><path d=\"M214.037 286.985C214.013 286.307 214 285.616 213.988 284.926L213.988 284.925L213.94 282.864H106.119L106.119 285.288C106.119 285.87 106.216 286.403 106.216 286.985H214.037Z\" fill=\"currentColor\"></path><path d=\"M213.94 282.864C213.918 281.128 213.898 279.391 213.881 277.654H106.119V282.864H213.94Z\" fill=\"currentColor\"></path><path fill-rule=\"evenodd\" clip-rule=\"evenodd\" d=\"M158.1 57.5948H207.282C207.282 58.9595 207.282 60.0803 207.185 61.1037C207.185 80.4616 207.025 93.1355 206.86 106.205C206.713 117.814 206.563 129.735 206.517 146.93C206.517 149.096 207.046 149.413 208.482 150.273C208.79 150.458 209.141 150.668 209.537 150.926C225.983 161.941 239.062 179.23 246.312 197.847C247.567 201.049 248.773 204.284 250.016 207.621C250.893 209.974 251.789 212.378 252.735 214.857V212.712C252.783 194.533 252.867 175.59 252.951 156.647C253.035 137.703 253.118 118.76 253.167 100.581C253.187 92.0457 253.222 87.6688 253.251 84.0973C253.294 78.8185 253.322 75.2994 253.264 62.7122C253.216 53.5009 258.276 47.36 265.283 42.6325C267.618 41.073 268.689 39.5623 268.738 36.9305C268.835 33.324 268.689 33.0801 265.088 33.0801C235.869 33.1044 206.791 33.1167 177.714 33.1289C171.176 33.1316 164.639 33.1344 158.1 33.1372V57.5948ZM54.3194 33.3672V33.3672L53.6463 33.3725C52.9164 33.3725 51.8946 33.5189 51.5054 34.0063C50.0943 35.8095 51.3592 40.147 53.0623 41.6578\" fill=\"currentColor\"></path><path fill-rule=\"evenodd\" clip-rule=\"evenodd\" d=\"M161.836 57.5306H112.654C112.654 58.8961 112.654 60.0176 112.751 61.0418C112.751 80.4121 112.911 93.0942 113.076 106.172C113.222 117.789 113.373 129.718 113.419 146.923C113.419 149.091 112.889 149.408 111.454 150.269C111.145 150.454 110.795 150.663 110.399 150.922C93.9526 161.944 80.8741 179.244 73.624 197.874C72.3684 201.077 71.163 204.314 69.9195 207.653C69.0427 210.008 68.1469 212.413 67.2012 214.894V212.748C67.1526 194.558 67.0688 175.602 66.985 156.646C66.9013 137.691 66.8175 118.735 66.7689 100.545C66.7492 92.0037 66.7137 87.6239 66.6848 84.0502C66.642 78.7679 66.6134 75.2466 66.6715 62.6513C66.7201 53.434 61.6598 47.2892 54.653 42.5586C52.3174 40.998 51.2468 39.4864 51.1982 36.8529C51.1009 33.244 51.2468 33 54.8476 33C84.067 33.0244 113.145 33.0366 142.222 33.0488C148.759 33.0516 155.297 33.0543 161.836 33.0572V57.5306ZM265.616 33.2873C265.616 33.2873 265.616 33.2873 265.616 33.2873L266.289 33.2927C267.019 33.2927 268.041 33.4391 268.43 33.9268C269.841 35.7312 268.576 40.0714 266.873 41.5833\" fill=\"currentColor\"></path><path d=\"M141.807 225.713C142.247 227.02 142.589 227.988 142.932 228.956C144.496 233.217 147.673 235.831 151.877 237.283C153.979 238.009 155.054 237.138 154.859 234.959C154.712 233.604 154.37 232.248 153.93 230.989C151.73 224.551 151.779 218.112 153.979 211.77C155.739 206.783 157.938 201.942 159.894 197.052C160.187 197.052 160.481 197.052 160.774 197.004C161.654 198.263 162.827 199.473 163.365 200.877C166.493 209.349 169.622 217.773 172.359 226.342C173.581 230.166 172.946 234.136 170.99 237.816C169.622 240.478 168.351 243.19 167.08 245.852C166.444 247.159 165.858 248.515 167.275 249.822C168.742 251.178 170.501 252.194 172.31 251.178C174.168 250.161 175.976 248.757 177.296 247.111C180.425 243.141 181.647 238.348 182.185 233.41C182.233 232.878 182.331 232.345 182.429 231.522C185.02 234.136 185.9 237.041 186.144 240.381C186.926 251.952 180.229 263.862 169.67 268.751C162.338 272.14 155.054 271.801 148.895 266.428C140.536 259.214 135.795 250.016 136.332 238.784C136.577 234.04 138.679 229.779 141.807 225.713Z\" fill=\"currentColor\"></path></svg><span>МУЗЕЙ ПЕЧИ</span>";
 $('main').prepend(mark);
 const end=mark.cloneNode(true);
 end.classList.add('museum-signature-end');
 end.setAttribute('aria-hidden','true');
 end.hidden=parent!==window && ['museum45','museum46'].includes(new URL(location.href).searchParams.get('build'));
 $('main').append(end);
}
$('experience').append(document.querySelector('.doll-description'));
mountMuseumSignature();
// A subtle fade and a position indicator are visible only while there is more to read.
function markScrollable(pane){
 const rail=document.createElement('span');
 rail.className='reading-position';
 rail.setAttribute('aria-hidden','true');
 pane.after(rail);
 function sync(){
   const span=pane.scrollHeight-pane.clientHeight;
   const bottom=span-pane.scrollTop<2;
   rail.hidden=pane.hidden||span<2;
   pane.classList.toggle('has-more',!bottom);
   if(rail.hidden)return;
   const ratio=Math.max(.12,pane.clientHeight/pane.scrollHeight);
   rail.style.setProperty('--extent',ratio*100+'%');
   rail.style.setProperty('--read',Math.min(1,Math.max(0,pane.scrollTop/span))*(1-ratio)*100+'%');
 }
 pane.addEventListener('scroll',sync,{passive:true});
 new ResizeObserver(sync).observe(pane);
 new MutationObserver(sync).observe(pane,{childList:true,subtree:true,characterData:true});
 document.fonts.ready.then(sync);
 sync();
}
markScrollable(document.querySelector('.doll-description'));
markScrollable(document.querySelector('.recipe-card'));

const journey=createJourney(ZONES,selectScene);
// Tilda supplies the exhibit note and full-screen URL. Keep the feedback
// action inside the guide so its model context and the form stay together.
function mountMuseumNotes(){
 if(parent===window)return;
 const museum='https://pechmuseum.ru';
 const notes=document.createElement('div');
 notes.className='museum-notes';
 notes.hidden=true;
 notes.innerHTML='<a class="open-guide" target="_blank" rel="noopener">Открыть на весь экран <span aria-hidden="true">↗</span></a><section aria-labelledby="museum-note-title"><small></small><h2 id="museum-note-title"></h2><p></p></section>';
 document.querySelector('.visitor-feedback').before(notes);
 const section=notes.querySelector('section');
 window.addEventListener('message',e=>{
   const d=e.data;
   if(e.source!==parent||e.origin!==museum||d?.type!=='pech-ar:notes'||d.scene!==current)return;
   const link=new URL(d.link,APP_BASE);
   if(link.origin!==location.origin||link.pathname!==zonePath(current))return;
   notes.querySelector('a').href=link.href;
   section.hidden=!d.show;
   section.querySelector('small').textContent=d.label;
   section.querySelector('h2').textContent=d.title;
   section.querySelector('p').textContent=d.text;
   notes.hidden=false;
   parent.postMessage({type:'pech-ar:notes-mounted'},museum);
 });
}
mountMuseumNotes();
const review=document.querySelector('.visitor-feedback');
review.addEventListener('toggle',()=>{
 if(!review.open)return;
 requestAnimationFrame(()=>requestAnimationFrame(()=>{
   if(!review.open)return;
   if(parent===window)review.scrollIntoView({block:'nearest',behavior:'instant'});
   else parent.postMessage({type:'pech-ar:review'},'https://pechmuseum.ru');
 }));
});
// Some mobile browsers deliver touchend without a click near the bottom of
// an embedded document. Only handle a stationary tap on the supplied buttons.
function onEmbeddedTap(root,selector){
 if(parent===window)return;
 let start;
 root.addEventListener('touchstart',e=>{
   const target=e.target.closest(selector);
   const t=e.touches[0];
   start=target && e.touches.length===1 ? {target,x:t.clientX,y:t.clientY,id:t.identifier,time:e.timeStamp} : null;
 },{passive:true});
 const moved=t=>!t||t.identifier!==start.id||Math.hypot(t.clientX-start.x,t.clientY-start.y)>9;
 root.addEventListener('touchmove',e=>{if(start&&moved(e.touches[0]))start=null},{passive:true});
 root.addEventListener('touchcancel',()=>{start=null},{passive:true});
 root.addEventListener('touchend',e=>{
   const tap=start;
   if(!tap)return;
   const valid=!e.touches.length&&!moved(e.changedTouches[0])&&e.timeStamp-tap.time<550;
   start=null;
   if(!valid||!e.cancelable||e.defaultPrevented)return;
   e.preventDefault();
   tap.target.click();
 },{passive:false});
}

onEmbeddedTap(review,'summary,button[data-feedback]');
// The navigation layer is decorative. Small SVGs keep motion independent of the model viewer.
function mountArchiveSky(){
 const field=document.createElement('div');
 field.className='archive-sky';field.setAttribute('aria-hidden','true');
 const dial='<svg viewBox="0 0 400 400" fill="none" stroke="currentColor" focusable="false">'+
 '<circle cx="200" cy="200" r="191" stroke-width=".75"/><circle cx="200" cy="200" r="183" stroke-width="1.5" stroke-dasharray="178 34 46 21"/>'+
 '<circle cx="200" cy="200" r="178" stroke-dasharray="1 5.213" stroke-width="5"/><circle cx="200" cy="200" r="163" stroke-width=".8"/>'+
 '<circle cx="200" cy="200" r="152" stroke-dasharray="108 25 86 31" stroke-width="1.2"/><circle cx="200" cy="200" r="124" stroke-width=".55"/>'+
 '<path d="M200 25 A301 301 0 0 0 375 200 A301 301 0 0 0 200 375 A301 301 0 0 0 25 200 A301 301 0 0 0 200 25Z" stroke-width=".65"/>'+
 Array.from({length:24},(_,j)=>'<g transform="rotate('+j*15+' 200 200)"><path d="M200 5V'+(j%3?'16':'39')+'"/>'+(j%3?'':'<path d="M200 42l4 6-4 6-4-6zM200 60v21"/>')+(j%6?'':'<circle cx="200" cy="17" r="4" fill="currentColor"/>')+'</g>').join('')+'</svg>';
 function chart(n){
  const paths=[
   [[-12,112],[52,68],[114,86],[145,148],[212,166],[251,117],[307,103],[351,32]],
   [[7,45],[55,95],[134,74],[191,109],[253,86],[292,111],[318,171],[371,143]]
  ];
  const pts=paths[n];
  return '<svg viewBox="0 0 360 200" fill="none" stroke="currentColor" focusable="false"><polyline stroke-width=".85" points="'+pts.map(p=>p.join(',')).join(' ')+'"/>'+
    '<path stroke-width=".7" stroke-dasharray="3 5" d="'+(n?'M134 74L167 8M191 109L174 195M253 86L318 171':'M52 68L64 6M114 86L251 117M212 166L182 199')+'"/>'+
    pts.map(([x,y],j)=>'<g transform="translate('+x+' '+y+')"><circle r="'+(j%3?2.45:3.5)+'" fill="currentColor"/>'+(j%3===1?'<circle r="8" stroke-width=".8"/><path d="M-14 0h28M0-14v28" stroke-width=".75"/>':'')+'</g>').join('')+
    Array.from({length:31},(_,i)=>'<circle cx="'+((31+i*79)%358)+'" cy="'+((17+i*i*41+37*n)%198)+'" fill="currentColor" stroke="none" r="'+(i%4?1.1:1.75)+'"/>').join('')+'</svg>';
 }
 field.innerHTML='<i class="sky-rim">'+dial+'</i><i class="sky-chain">'+chart(0)+'</i><i class="sky-rim sky-low">'+dial+'</i><i class="sky-chain sky-low">'+chart(1)+'</i><i class="sky-middle">'+chart(0)+'</i>';
 document.body.prepend(field);
 const toggle=document.createElement('button');
 toggle.id='sky-motion';toggle.type='button';
 toggle.innerHTML='<svg width="26" height="26" viewBox="0 0 28 28" fill="none" stroke="currentColor" aria-hidden="true"><circle cx="14" cy="14" r="11" stroke-dasharray="33 5 18 2 7 5"/><path d="M19.4 4.5l1.4-3 1.4 3 3 1.4-3 1.4-1.4 3-1.4-3-3-1.4Z" fill="currentColor" stroke="none"/><path class="sky-pause" stroke-width="2.2" d="M11.5 10v8M16.5 10v8"/><path class="sky-go" fill="currentColor" d="M11 9.7L18 14l-7 4.3Z"/></svg>';
 document.querySelector('#main .museum-signature').append(toggle);
 let stopped=false;
 try{stopped=localStorage.getItem('pech:still-sky')==='true'}catch{}
 function sync(){
  const label=stopped?'Включить движение фона и эмблемы':'Остановить движение фона и эмблемы';
  toggle.title=label;toggle.setAttribute('aria-label',label);
  toggle.classList.toggle('is-still',stopped);
  field.classList.toggle('is-still',stopped||document.hidden);
  document.body.classList.toggle('archive-paused',stopped||document.hidden);
 }
 toggle.addEventListener('click',()=>{
  stopped=!stopped;try{localStorage.setItem('pech:still-sky',String(stopped))}catch{}
  sync();
 });
 document.addEventListener('visibilitychange',sync);sync();
}

function mountFieldFilm(){
 const films={
  kamenka:{title:'Как добывали огонь',slug:'kamenka-fire-v1',duration:19,number:'01',
   alt:'Реконструкция одного из способов добывания огня в каменном веке. Удар кремня по пириту высекает искры. Искра попадает на сухие волокна. Тлеющий трут раздувают, загорается сухая трава, в очаг подкладывают веточки.'},
  glinobitnaya:{title:'Зачем печь били?',slug:'glinobitnaya-clay-v1',duration:19,number:'02',
   alt:'Между досками укладывают влажную глину. Деревянный молоток, чекмарь, дважды ударяет по глине. Слой оседает и уплотняется. Чекмарь и кухонный пест поворачиваются к зрителю плоскими торцами, которыми трамбовали глину. В конце видна готовая глинобитная печь.'},
  gollandka:{title:'Куда уходит дым?',slug:'gollandka-flues-v1',duration:19,number:'05',
   alt:'Изразцовая голландка в разрезе. Горячие газы из топки поднимаются по первому каналу и поворачивают вниз по соседнему. Так они проходят через несколько каналов и выходят в трубу. Прогретые кирпичи отдают тепло комнате даже после того, как дрова прогорели.'},
  belaya:{title:'Боров и дымница',slug:'belaya-chimney-v4',duration:22,number:'04',
   alt:'Два исторических способа отвода дыма. В курной избе дым собирается под потолком и выходит через деревянную дымницу. В белой печи дым огибает край свода, выходит через устье в дымосборник и поднимается по кирпичному каналу. Боров, горизонтальный участок дымохода на чердаке, ведёт к трубе у конька крыши.'}
 };
 let film=null,cover='',movie='';
 const tile=document.createElement('button');
 tile.type='button';tile.hidden=true;tile.id='field-film';tile.setAttribute('aria-haspopup','dialog');
 tile.innerHTML='<span class="film-label">Фрагмент записи <span></span></span><span class="film-title"></span><span class="film-play" aria-hidden="true"><svg width="26" height="26" viewBox="0 0 32 32"><path d="M9 5L26 16 9 27Z" fill="currentColor" /></svg></span>';
 $('experience').after(tile);
 const dlg=document.createElement('dialog');
 dlg.id='field-screen';dlg.setAttribute('aria-labelledby','field-title');tile.setAttribute('aria-controls',dlg.id);
 dlg.innerHTML=`
 <div class="field-head"><h2 id="field-title"></h2><button class="field-close" type="button" aria-label="Закрыть видео">×</button></div>
 <video muted playsinline preload="none" aria-labelledby="field-title" aria-describedby="field-alt"></video>
 <p id="field-alt" hidden></p>
 <div class="field-controls">
 <button class="field-toggle" type="button" aria-label="Воспроизвести"><svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path class="film-go" d="M5 2L21 12 5 22Z"/><path class="film-pause" d="M5 3h5v18H5zM14 3h5v18h-5z"/></svg></button>
 <input type="range" min="0" value="0" step="0.05" aria-label="Позиция видео">
 <span class="field-clock"></span>
 <button type="button" class="field-expand" aria-label="На весь экран"><svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6"/></svg></button>
 </div>
 <p role="status"></p><a class="field-link" target="_blank" rel="noopener" hidden>Открыть видео отдельно ↗</a>`;
 document.body.append(dlg);
 onEmbeddedTap(tile,'#field-film');
 onEmbeddedTap(dlg,'button, video:not([controls])');
 const node=sel=>dlg.querySelector(sel);
 const v=node('video'),go=node('.field-toggle'),exit=node('.field-close'),slider=node('input'),status=node('[role=status]'),link=node('a'),expand=node('.field-expand');
 v.muted=true;
 if(!v.requestFullscreen&&!v.webkitEnterFullscreen)expand.hidden=true;
 const stamp=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
 function paint(){
  if(!film)return;
  const playing=!v.paused&&!v.ended;
  go.classList.toggle('is-playing',playing);
  go.setAttribute('aria-label',playing?'Приостановить видео':v.ended?'Смотреть сначала':'Воспроизвести');
  slider.value=v.currentTime;slider.setAttribute('aria-valuetext',stamp(v.currentTime)+' из '+stamp(film.duration));
  node('.field-clock').textContent=stamp(v.currentTime)+' / '+stamp(film.duration);
 }
 function error(){if(!dlg.open)return;status.textContent='Не удалось загрузить видео.';link.hidden=false;paint()}
 async function play(){
  if(!dlg.open||!film)return;
  status.textContent='';link.hidden=true;
  if(!v.getAttribute('src')||v.error){v.poster=cover;v.src=movie}
  if(v.ended)v.currentTime=0;
  try{await v.play()}catch(e){
   if(!dlg.open||e.name==='AbortError')return;
   if(v.error)error();else{status.textContent='Нажмите ▶ для просмотра.';link.hidden=false}
  }
 }
 function toggle(){if(v.paused||v.ended)play();else v.pause()}
 go.addEventListener('click',toggle);
 v.addEventListener('click',()=>{if(!v.controls)toggle()});
 v.addEventListener('error',error);
 for(const type of ['play','pause','timeupdate','ended','loadedmetadata'])v.addEventListener(type,paint);
 v.addEventListener('waiting',()=>{if(dlg.open&&!v.paused)status.textContent='Загрузка видео…'});
 v.addEventListener('playing',()=>{status.textContent='';link.hidden=true});
 slider.addEventListener('input',()=>{if(v.readyState)v.currentTime=Number(slider.value)});
 expand.addEventListener('click',async()=>{
  try{
   if(v.webkitEnterFullscreen&&!v.requestFullscreen)v.webkitEnterFullscreen();
   else{v.controls=true;await v.requestFullscreen()}
  }catch{v.controls=false;link.hidden=false}
 });
 document.addEventListener('fullscreenchange',()=>{v.controls=document.fullscreenElement===v});
 function sizeScreen(){
  const available=parseFloat(document.documentElement.style.getPropertyValue('--embed-dialog-max-height'))||innerHeight;
  dlg.classList.toggle('field-wide',innerWidth>=540&&available<520&&innerWidth>available*1.35);
 }
 window.addEventListener('resize',()=>{if(dlg.open)sizeScreen()});
 window.addEventListener('message',e=>{
  if(dlg.open&&e.source===parent&&e.data?.type==='pech-ar:viewport')sizeScreen();
 });
 tile.addEventListener('click',()=>{
  if(!film||tile.hidden)return;
  sizeScreen();if(!dlg.open)dlg.showModal();
  exit.focus({preventScroll:true});play();
 });
 exit.addEventListener('click',()=>dlg.close());
 dlg.addEventListener('click',e=>{
  if(e.target!==dlg)return;
  const r=dlg.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dlg.close();
 });
 dlg.addEventListener('close',()=>{
  v.pause();v.controls=false;
  if(!tile.hidden)tile.focus({preventScroll:true});
 });
 window.addEventListener('pagehide',()=>v.pause());
 document.addEventListener('visibilitychange',()=>{if(document.hidden)v.pause()});
 return function sync(id){
  const next=Object.hasOwn(films,id)?films[id]:null;
  if(film===next)return;
  if(dlg.open)dlg.close();
  v.pause();v.controls=false;v.removeAttribute('poster');
  if(v.hasAttribute('src')){v.removeAttribute('src');v.load()}
  film=next;tile.hidden=!film;
  status.textContent='';link.hidden=true;
  if(!film){tile.style.backgroundImage='';link.removeAttribute('href');return}
  const scan=id==='belaya'&&document.querySelector('.stove-scan');
  const anchor=scan||$('experience');
  if(tile.previousElementSibling!==anchor)anchor.after(tile);
  tile.style.maxWidth=scan?'760px':'';
  tile.style.marginBlock=scan?'0 24px':'';
  movie=localURL('assets/video/'+film.slug+'.mp4');
  cover=localURL('assets/video/'+film.slug+'.jpg');
  link.href=movie;tile.style.backgroundImage='url("'+cover+'")';
  tile.setAttribute('aria-label','Смотреть видео «'+film.title+'», '+film.duration+' секунд, без звука');
  tile.querySelector('.film-title').textContent=film.title;
  tile.querySelector('.film-label span').textContent=stamp(film.duration);
  const title=node('#field-title');
  title.textContent='Фрагмент записи · '+film.number;
  title.setAttribute('aria-label',title.textContent+'. '+film.title);
  node('#field-alt').textContent=film.alt;
  slider.max=film.duration;paint();
 }
}
onEmbeddedTap($('continue42'),'#continue42');
mountArchiveSky();
const showFieldFilm=mountFieldFilm();

selectScene(routeZone(),false);
openArchive();

// The symbol starts moving while the guide modules are loading. Hand off that
// exact rotation to the dial in the first exhibit when the page is ready.
async function openArchive(){
 const splash=$('archive-start');
 if(!splash)return;
 const target=document.querySelector('#archive-intro .archive-dial');
 const source=splash.querySelector('.archive-dial');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const listeners=new AbortController();
 const finish=()=>{
  clearTimeout(splash.guard);
  listeners.abort();
  splash.remove();
 };
 if(splash.hidden||!target||current!=='archive-fire'||reduced.matches||
    document.hidden||document.body.classList.contains('archive-paused')||!source.animate){
  finish();return;
 }
 const opt={signal:listeners.signal};
 splash.addEventListener('click',finish,opt);
 document.addEventListener('keydown',finish,opt);
 document.addEventListener('visibilitychange',finish,opt);
 window.addEventListener('pech-model-change',finish,opt);
 window.addEventListener('pagehide',finish,opt);
 reduced.addEventListener?.('change',finish,opt);
 const wait=t=>new Promise(resolve=>setTimeout(resolve,t));
 try{
  const ready=splash.art?.decode?.().catch(()=>{});
  await Promise.all([wait(Math.max(0,1100-(performance.now()-splash.startedAt))),
    Promise.race([Promise.all([ready,document.fonts.ready]),wait(1900)])]);
  if(!splash.isConnected||current!=='archive-fire')return;
  const from=source.getBoundingClientRect(),to=target.getBoundingClientRect();
  if(!from.width||!to.width)return;
  // Align each wheel independently, including its initial acceleration.
  [...target.children].forEach((layer,index)=>{
   const running=source.children[index].getAnimations?.()||[];
   for(const a of layer.getAnimations?.()||[]){
    const first=running.find(other=>other.animationName===a.animationName);
    if(first?.startTime!=null)a.startTime=first.startTime;
   }
  });
  const x=to.left+to.width/2-from.left-from.width/2;
  const y=to.top+to.height/2-from.top-from.height/2;
  const duration=470;
  const motion={duration,easing:'cubic-bezier(.77,0,.175,1)',fill:'forwards'};
  splash.classList.add('handoff');
  for(const node of splash.querySelectorAll('.start-brand,.start-track,.start-caption,.start-back')){
   const backdrop=node.classList.contains('start-back');
   node.animate([{opacity:1},{opacity:0}],{duration:190,delay:backdrop?280:0,fill:'forwards',easing:'cubic-bezier(.23,1,.32,1)'});
  }
  await source.animate([{transform:'none'},{transform:'translate('+x+'px,'+y+'px) scale('+to.width/from.width+')'}],motion).finished;
 }catch{/* Interaction, interrupted navigation or an older webview. */}
 finally{finish()}
}
