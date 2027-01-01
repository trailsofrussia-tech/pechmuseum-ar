import {createJourney,preview42,fastURL} from './journey.js?v=57';
import {ensureViewer,showPoster,createRetry} from './viewer-support.js';
import {toSVG} from './vendor/qr-local.js';
const APP_BASE=new URL('.',import.meta.url);
const localURL=p=>fastURL(new URL(p.replace(/^\//,''),APP_BASE).href);
import {ZONES} from './zones.js?v=2594e5b1bca294a947e2329320e366d80098ae4e';
import {SCENES} from './scene-data.js?v=2594e5b1bca294a947e2329320e366d80098ae4e';
import {createCollectionChoosers,getCollectionModel} from './burzhuyka-collection.js?v=45';
import {createExhibitHotspots} from './exhibit-hotspots.js?v=2594e5b1bca294a947e2329320e366d80098ae4e';
import {createExhibitAudio,KAMENKA_NOTE,TRANSCRIPTS} from './exhibit-audio.js?v=56';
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
 burzhuyka:{url:localURL('assets/audio/burzhuyka-audioguide-v3.m4a'),duration:157,transcript:TRANSCRIPTS['burzhuyka']},
 'ugol-pechnika':{url:localURL('assets/audio/ugol-pechnika-audioguide-v1.m4a'),duration:88,transcript:TRANSCRIPTS['ugol-pechnika']}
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
 tools57.change(zone);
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

const journey=createJourney(ZONES,selectScene,insignia,[68.03,107.39,75.97,92.97,86.55,120.5,157.49,87.92]);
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
onEmbeddedTap(guideHead,'#extra42 summary');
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
  kurnaya:{title:'Как мылись в печи?',slug:'kurnaya-bath-v2',duration:26,number:'03',
   alt:'Реконструкция старинного обычая. В большой русской печи после топки оставалось тепло. Из горнила убирали угли и золу, на под стелили солому. Человек с веником и водой мог помыться внутри. В конце печь снова показана целиком.'},
  burzhuyka:{title:'Тепло в ритме города',slug:'burzhuyka-city-v1',duration:25,number:'06',
   alt:'Улица у завода, общий коридор коммунальной квартиры, трамвай. Рабочий день задавал новый ритм жизни. После смены маленькая железная печка быстро согревала комнату, но стоило огню погаснуть, как тонкие стенки остывали.'},
  'ugol-pechnika':{title:'Как делали кирпич',slug:'ugol-pechnika-brick-v2',duration:28,number:'07',
   alt:'Глину вминают в деревянную форму и снимают излишек. На заводе из пресса выходит длинный брус глины. Проволока режет его на кирпичи. На сырой заготовке остаётся оттиск клейма. После сушки кирпич обжигают. Буквы КЗ условны.'},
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
  tile.setAttribute('aria-label','Смотреть видео «'+film.title+'», '+film.duration+(film.duration===22?' секунды':' секунд')+', без звука');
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
const tools57=instruments(ZONES,guideHead,APP_BASE);
onEmbeddedTap(tools57.mini,'button');
onEmbeddedTap($('audio-track-controls').parentElement,'#audio-guide-toggle, #audio-note-open, #dock42 button');

selectScene(routeZone(),false);
setupDownload(APP_BASE,$('passport43'),$('archive-intro'));
onEmbeddedTap($('passport43'),'.save57, #save-panel button, .resume57, #save-panel a');
onEmbeddedTap($('archive-intro'),'.save57, #save-panel button, #save-panel a');
openArchive();

// Keep a single set of rotating layers. The whole instrument travels together.
async function openArchive(){
 const splash=$('archive-start');
 if(!splash)return;
 const target=document.querySelector('#archive-intro .archive-dial');
 const source=splash.querySelector('.archive-dial');
 const device=splash.querySelector('.start-device');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const listeners=new AbortController();
 let raf=0,finished=false;
 function finish(){
  if(finished)return;
  finished=true;
  clearTimeout(splash.guard);
  listeners.abort();
  cancelAnimationFrame(raf);
  if(current==='archive-fire'&&target?.isConnected&&source&&splash.isConnected&&!splash.hidden){
   // moveBefore retains CSS animation state. Older browsers restart animations
   // on insertion, so restore each layer's actual clock on the same frame.
   const clocks=[...source.children].map(layer=>new Map((layer.getAnimations?.()||[]).map(a=>[a.animationName,a.currentTime])));
   try{
    if(target.parentNode.moveBefore)target.parentNode.moveBefore(source,target);
    else target.before(source);
    target.remove();
    splash.remove();
    [...source.children].forEach((layer,i)=>{
     for(const a of layer.getAnimations?.()||[]){
      const time=clocks[i].get(a.animationName);
      if(time!=null&&Math.abs((a.currentTime??0)-time)>1)a.currentTime=time;
     }
    });
   }catch{/* Leave the original landing dial available in older webviews. */}
  }
  splash.remove();
 }
 if(!target||!source||!device||current!=='archive-fire'||reduced.matches||document.hidden||
    document.body.classList.contains('archive-paused')||!device.animate){finish();return}
 const opt={signal:listeners.signal};
 splash.addEventListener('click',finish,opt);
 document.addEventListener('keydown',finish,opt);
 document.addEventListener('visibilitychange',finish,opt);
 window.addEventListener('pech-model-change',finish,opt);
 window.addEventListener('pagehide',finish,opt);
 reduced.addEventListener?.('change',finish,opt);
 const wait=t=>new Promise(resolve=>setTimeout(resolve,t));
 try{
  await splash.anchor;
  const ready=splash.art?.decode?.().catch(()=>{});
  await Promise.all([wait(Math.max(0,1040-(performance.now()-splash.startedAt))),
    Promise.race([Promise.all([ready,document.fonts.ready]),wait(1700)])]);
  if(finished||!splash.isConnected||current!=='archive-fire')return;
  const from=source.getBoundingClientRect(),to=target.getBoundingClientRect();
  if(!from.width||!to.width)return;
  const stage=splash.querySelector('.start-stage');
  const box=stage.getBoundingClientRect();
  // Pin the stage against font reflow, scrollbars and late iframe resizing.
  Object.assign(stage.style,{position:'absolute',top:box.top+'px',left:box.left+'px',
   width:box.width+'px',height:box.height+'px',transform:'none'});
  const bounds=device.getBoundingClientRect();
  device.style.width=bounds.width+'px';
  device.style.height=bounds.height+'px';
  const base=source.getBoundingClientRect();
  const centre=r=>[r.left+r.width/2,r.top+r.height/2];
  const [x0,y0]=centre(from),[x1,y1]=centre(base);
  const travel=540, duration=670;
  const track=splash.querySelector('.start-track');
  // The host can restore an open journal, leaving the emblem below the fold.
  // Fade on the spot instead of flying out of the visible viewport.
  const inside=parent===window?innerHeight:parseFloat(document.documentElement.style.getPropertyValue('--embed-dialog-max-height'))+32;
  const mid=parent===window?inside/2:parseFloat(document.documentElement.style.getPropertyValue('--embed-dialog-top'));
  if(Number.isFinite(mid)&&Number.isFinite(inside)&&Math.abs(centre(to)[1]-mid)>inside/2+to.height*.2){
   await splash.animate([{opacity:1},{opacity:0}],{duration:270,easing:'ease-in-out',fill:'forwards'}).finished.catch(()=>{});
   return;
  }
  const fades=[];
  const fade=(node,delay,ms)=>{
   const a=node.animate([{opacity:getComputedStyle(node).opacity},{opacity:0}],
    {duration:ms,delay,easing:'ease-in-out',fill:'both'});
   a.pause();a.currentTime=0;
   fades.push(a);
  };
  splash.classList.add('handoff');
  for(const node of splash.querySelectorAll('.start-brand,.start-caption'))fade(node,0,180);
  fade(track,40,360);
  // Let the seal clear the title before the page becomes visible.
  fade(splash.querySelector('.start-back'),385,duration-385);
  await new Promise(resolve=>{
   let last,elapsed=0,previous=0,x=x0,y=y0,width=from.width;
   listeners.signal.addEventListener('abort',resolve,{once:true});
   const tick=now=>{
    if(finished||!splash.isConnected||current!=='archive-fire')return resolve();
    // Give the handoff a real first frame even if main-thread work delayed paint.
    elapsed+=Math.max(0,Math.min(42,now-(last??now)));
    last=now;
    for(const a of fades)a.currentTime=elapsed;
    const dest=target.getBoundingClientRect();
    if(!dest.width)return resolve();
    const [tx,ty]=centre(dest);
    const t=Math.min(1,elapsed/travel);
    const progress=t*t*t*(10+t*(-15+6*t));
    // Interpolate the remaining distance to a live target, even on rotation.
    const delta=t===1?1:Math.min(1,(progress-previous)/Math.max(1e-8,1-previous));
    x+=(tx-x)*delta;y+=(ty-y)*delta;width+=(dest.width-width)*delta;
    previous=progress;
    device.style.transform='translate3d('+(x-x1)+'px,'+(y-y1)+'px,0) scale('+(width/base.width)+')';
    raf=requestAnimationFrame(elapsed<duration?tick:resolve);
   };
   raf=requestAnimationFrame(tick);
  });
 }finally{finish()}
}

// Artwork is shared by the passport, titles and the listening dock.
function insignia(id) {
 const stroke=[
 'M32 9C29 20 24 24 14 29Q27 35 32 48Q37 35 50 29Q37 24 32 9Z M32 21Q33 26 29 30Q28 25 26 27Q25 37 32 37Q41 35 35 26Q35 30 33 30Z',
 'M13 44L16 38L24 36L29 41L25 46H14ZM30 45L33 39L42 37L50 42L47 46H30ZM20 32L17 28L21 23L25 25M42 25L47 24L50 30L46 33M30 35C21 32 28 24 29 22L30 26Q35 20 32 14Q46 28 35 35Q37 32 33 29Z',
 'M13 43V31L17 24Q31 12 47 24L51 31V43ZM18 43V32Q22 21 32 21Q44 21 46 32V43M23 43V35A9 9 0 0 1 41 35V43M11 46H53M18 31H13M46 31H51M32 17V21M21 21L23 24M43 21L41 24',
 'M12 43V29Q32 17 51 29V43ZM19 43V34Q23 29 28 34V43M32 35H45M35 39H45M12 46H51M15 22C24 19 20 16 15 18Q10 19 14 15M25 19C34 18 42 21 48 17C51 13 45 12 42 14M29 14L37 14',
 'M13 45V27L21 23V12H33V22H41V29H51V45ZM19 12H35M20 45V36A7 7 0 0 1 34 36V45M41 29V44M14 48H49M25 19H29M41 34H51M16 27H38M25 45V40H29V45',
 'M21 44V21H43V44M17 21V17H47V21ZM19 45H45V49H19ZM27 17V12H37V17M21 28H43M21 36H43M28 21V36M36 21V36M28 44V40H36V44M23 24H26M30 32H34M38 24H41',
 'M18 25Q32 20 46 25V43Q32 47 18 43ZM18 27H46M21 44L19 49M43 44L45 49M36 22V12H49V16H40V22M25 30H39V39H25ZM28 33V36M32 33V36M36 33V36M28 42H36M13 23L16 25',
 'M11 35L33 29L52 35L31 42ZM11 35V42L31 49L52 42V35M31 42V49M22 30L37 18L47 28L30 33M26 27L22 23L19 24L13 18L17 14L24 19L23 21L28 25M32 21L43 31'
 ][id];
 return '<svg class="seal57" aria-hidden="true" focusable="false" width="56" height="56" viewBox="0 0 64 64" fill="none" stroke="currentColor"><circle cx="32" cy="32" r="30" opacity=".38"/><circle cx="32" cy="32" r="27" stroke-width="2" stroke-dasharray=".8 3.441" opacity=".67"/><path stroke-width="1.25" d="M32 0v7M32 57v7M0 32h7M57 32h7"/><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.65" d="'+stroke+'"/></svg>';
}
function instruments(zones,guideHead,root){
 const $=id=>document.getElementById(id);
 const audio=$('exhibit-audio'),controls=$('audio-track-controls'),play=$('audio-guide-toggle'),main=$('main');
 const reduced=matchMedia('(prefers-reduced-motion:reduce)');
 const enabled=()=>!reduced.matches&&!document.hidden&&!document.body.classList.contains('archive-paused');
 let pointer=false,active=-1,timer,frame=0;
 const badge=document.createElement('span');badge.className='section-art';guideHead.prepend(badge);
 const EASE='cubic-bezier(.23,1,.32,1)';
 function flicker(el,frames,duration){
  if(el?.animate&&enabled()&&pointer){el.animate(frames,{duration,easing:EASE})}
 }
 function change(zone){
  const n=zones.indexOf(zone);if(n===active)return;
  badge.innerHTML=insignia(n);
  if(active>=0){
   const el=n?guideHead:$('archive-intro');
   flicker(el,[{opacity:.42,transform:'translateY(7px)'},{opacity:1,transform:'translateY(0)'}],240);
   scan(el);
  }
  active=n;
  mini.hidden=true;
  mini.querySelector('.mini-name').textContent=zone.title;
  draw();schedule();
 }
 function scan(el){
  if(!el||!el.animate||!el.offsetWidth||!enabled()||!pointer)return;
  const line=document.createElement('i');line.className='sweep57';line.setAttribute('aria-hidden','true');el.append(line);
  const a=line.animate([{opacity:0,transform:'translateY(0)'},{opacity:.95,offset:.34},{opacity:0,transform:'translateY('+Math.min(el.clientHeight,640)+'px)'}],{duration:270,easing:'cubic-bezier(.77,0,.175,1)'});
  a.finished.catch(()=>{}).finally(()=>line.remove())
 }
 document.addEventListener('keydown',()=>{pointer=false},true);
 document.addEventListener('pointerdown',()=>{pointer=true},true);
 document.addEventListener('click',e=>{
  const b=e.target.closest('button,summary,.pack-home');
  if(!b||!pointer||b.disabled||!enabled())return;
  if(e.isTrusted&&matchMedia('(pointer:coarse)').matches&&!b.closest('.stove-scan')){
   try{navigator.vibrate?.(9)}catch{}
  }
  if(!b.matches('.icon-button,.exhibit-hotspot,.native-ar')&&b.getBoundingClientRect().width>75&&b.animate){
   const glint=document.createElement('i');
   glint.className='glint57';glint.setAttribute('aria-hidden','true');
   // Draw above the pressed control without clipping its focus outline or moving its contents.
   const rect=b.getBoundingClientRect();
   const mask=document.createElement('span');mask.className='flash57';
   mask.style.cssText='left:'+rect.left+'px;top:'+rect.top+'px;width:'+rect.width+'px;height:'+rect.height+'px;border-radius:'+getComputedStyle(b).borderRadius;
   mask.append(glint);document.body.append(mask);
   glint.animate([{opacity:0,transform:'translateX(-110%) skewX(-23deg)'},{opacity:.9,offset:.39},{opacity:0,transform:'translateX(370%) skewX(-23deg)'}],{duration:225,easing:EASE}).finished.catch(()=>{}).finally(()=>mask.remove());
  }
 },true);
 document.addEventListener('load',event=>{
  const view=event.target;
  if(view.localName!=='model-viewer'||!enabled()||!view.animate)return;
  const wrap=view.parentElement;
  view.animate([
   {opacity:.2,transform:'scale(.966)',filter:'grayscale(1) brightness(1.7) drop-shadow(0 0 2px #ffd78c)'},
   {opacity:.72,filter:'grayscale(.45) brightness(1.12) drop-shadow(0 0 1px #ffc785)',offset:.42},
   {opacity:1,transform:'scale(1)',filter:'none'}
  ],{duration:310,easing:EASE});
  if(getComputedStyle(wrap).position!=='static')scan(wrap);
 },true);
 // RMS envelopes come from the eight actual recordings. No WebAudio routing or new autoplay policy.
 const levels=["AAAAEKYYYDRYYYWISMHYWHTNUTQIDFFHFGGHFFBGSXEHYTHSRGKRYYYBOYYYYWEIVWVEQRKQVCMYUUWWUPHFWYYWYLNYKYRTTQPKFJOTTXEKGJIFFDFYYYYWYXYTLHGHIIIFFGJTYYSEMKCGHQYXJQWXVROYTWRTNWWQYWMJKIGAAIVYYSYYYLVYYQFXXWGXXYYYYVUSIRJUJDKHEAAEKKHGESYYYYYTJSRSRXWIJHGXYQQRPVEDAQVUYPVIPYRUMLWXRIDFJIFFMKYXHYQHYVYXVXJOYNPRYYRQHFKPNXYYYXUQGTWLPIOOMXSKSSQOEKQPQSSQIIIADIJKISYVYWPIFYWXHXKYPWPKOLXXPYTEDRNUYYYYSNYIRYYYQXPTMOTJVTLQULPGSITTHHHFFFIIXYYVYYRSYVJWRNTWRWVYUQPKVWPAVQWXMXWVRUSJEPYRNHLOJROJKHTTYNIAAEJJHGEFHMKWYUXYYGORQQYYURMQXPERSRSKRULUVHUWSXHKIQVSQSUNGEPNUNNIBAGKKFAYYNVOTYYKPPLFTSXULONQGSVLGEDINYWXEXXYTVUPYYMMAJJLYSHMHNOOPEUTRPMOKNILOHEEGJIHLYWYYPWOYYPRRTSYYLPTOUSQXRXSRLUNFONJSMSVMECGHFFFIJOYYYRYYYOPGUVJPXMQLIGADMPIWPLYOPNIHFGFFGQWYYHVSUXTHNPHDEJIGMXVVUYWYWPQMSJVMYSOLMJWYUPJVJVQKIFHCBHIGFGMYVUYIVVMYALWYSYSIYOPKJYXGJRYYYVLUWPDCDBAAAAAAAAAA","AAAAPYEGVTMYNUKWQUTJIEAGIPYVQNPYNKYYQNWKXLSNYNIGGEEJKGACEJLUSEYYYYYGYYTYRKYOYRYJSNGGGEGGEDCSYTYSYRMGVIEJSYXNQVRWYYTHXYKCANYYWSSNPNQJUYTRIDGEEADIIGKYXVYYYOYUYYUYQLYYOURNRPIJSVQYHKMQWXOMMJGFEGGEEBMYYYENYQWRTNOMLYTRMPHYNMNSQMPSLIJHAFIJJJGXKJYTGWYYMRIUOFSUSHTSYMYMIDBFKIHUOIYULQSXOTPENTJVYYMHFYOWYJHPKNRRFSTUJKNTOHMIAADIKIGFIWYTVKAQSIXYYYYNOWIUQYJMSTEDKWKSYYWKMYSKLJGEAAFLJYWTMNWUNSLSRPVYUSJYSRSYITLYYSHYTRRUOYYKQOLPNKPEPRSQJGOECJLJLYYRJXYPWYMSKNHWWRNSMMSLPHHQNEIHMPNJRTXYJGOVYSWOYRQYRMNLOPRQTINJQXQPFPOMTTWGJUXKKNIPHGIWPHWYTNQOUQYNIKIICAQYYMPRYRUUYYMGQYYSVDAGMRPPRYYPJHOYSJIFURJGEEEFLLKGADKMYHWNYRTYQJYGUWJFYNKOYWFYUKIFGLYOSWQKPYRPIRYTRVMTKXTJYVXJRYOGEFHGGFHFFBENRISYXWTWYCQKYYXLGTPTWDKUOOOPAYUTYPJWLXYHYWHRULQPLWXJPFEFIHOOYYYHEAAIYTHWQSWLVRYDWXIQJYYNORJTTOFRWRPONRHIOFEHIIGGDIRYYSQUXNMEDUPUYMROTMKKKMNRHGYSHOMNTTPYVDGHFFYNYWQTXXTPKXYTYOWJSXVKKUAOQONMCHIJIHKYYYYYVTXUQYSOJHFIHGHUYYYIUPYYSYPPYTKWYYTYUYVWXTOUONNSPFFEGNTEYXYTDYYPQMGBQNXYJPPNNVQJDIJIGAAWYORYXYSHSQMYYQGYYYNRPJLYYKOOGFYWJYRBTGYSWRVYWSTNYYSRIHAEIJJJGGGIIUYVTYUUIUSYPJUWYMYTKKBAYYLNQMXVKVYXXYPKYMOMVMSVYJFGFFGGFFAGIYQYYPNLSRYVIWTUWUYYMXSYLTIQVNSKRLRQYRPQOJMYWKFFDDBHJYWRRMSKYYVOHUUOJMHUYXQGTQUYYVYOYKSYYTWRYWYPTMJLDWJLNTFOHXYPECIKHYYWGVKYYXPPKPSQPQRTJYYJPWIOGUYKNURCCAOQLWUYHOXFHUXSGIRNVTYMPMSUUXMOGILHEKMYXSYHJINVOLGCAADDAAAAAAAAA","AAAAADTYSHPJKYYTUUJLMNGYSOVSMXYKPXHSGTRHYVPIGHHHGFFNYIYYYJYYRPYVXXRHYWYNNLIIMNKFEFGHMYYTVVRYRKTORMHWYTQMTRYRQSQOTQTMPMRYSWYNHAFLPYSYVNVNOMUDSYQHQOHKYYPMMOMQJAACGKJYKSYQJPIFYUUPGYYYMQUPYWFYYIFDDENSVMXTWYXYOLQYOBWWQVWMGNONSQFADJJIRYXOYYTQNIFFEGFIUYYYUPRYYUFTYQPTSUYYVHTHXWVUKPRYYPMHMHHIIHGVYYYYUTWYQESTWTXWMYYSXYPJNLCHKYYYNOXSTQPEWYHJXWTOSSRMFGGEGHNYVIOIJWIMKNRYNYWSUYYPYYFYYYQSYYWMIKKJLHLIIOTLGFFFIYYNYSVYYYYYYYYYXYYQUYWROLGDCJLOYYYHMJNSNWYWYRHYXYJTHTYGKIHQHILOGTLYVYYCYIPRMRWJJKOIJCFSRHAEIWTOVOOGSVQYYNQDYONQKHNXVQQMMLDPPQVYWIPVOONOSJPPIEAGIKYYMYXYJRYITTAVXQPSYWQNOPLPJFABYIYRKDVTYSPMXIVYMYTHWSRYWOMFKXYIQPLFQQOYTYVPKIJWMLNQLJTSUSJQPIICAFMVYYGYVRYIHNYYSOHRRYVNQGERWTHHGCIKPYYNVWMTRQYYPKTYRRYYIMWYTTWQYNYOINFEDAGJYYRWVLQVYYJYYQLQLYYKONFPTKMRRMMHYPNRKNILFGGFFYYFXXKXNLOPRUSYYUUGTMKWYYVUFCILYNWDYYRUVRPVWVYRTYQMYQQTSVKRMXEXUQIEOLXVGAVOXXRSLRYXQHAIJQMVUKHIHHFITSPTLNCSYYOLRMOITYUYYJIIMNVVOXKGOHMOPNGILIMABEDCAAAAAAAA","AAAAANTQYXCNXWVTYOOLJEAGIJJUYYXYIYXRNXTKLXRXWUYUYTTIUQIFIHJHFEFJYYKYYYSKVNRXXKPTTYVWWFGOMLJOPJPMFIHGHDUYRYYYQPVIGTTUQRHSTTTWRHHWVYVEGVVUHEFEEAOWYFEERYMUVYHSPXRGFJHNONMIKJHBAIKLGYTJTTHRXYIVMPJKPHYUNYUISYWLOXPXGUTHYXKJEDGLKJFGYMYYYSHYYROYVTYFWYYYKPMOHLPGHHGGDIYYUSVYSMYSGTNKSKCVYSVICTPYVSXSMTLTLMMRXYNYUFFILNYUYWRVORPXIPVOESOKOXUJPPQJOGHIIHFGKYSMYSDNOFYXOWNOYYYKTWNYUOYUHFFFLSOVSXOWYYUKOYTNRRORVHNOOOQACHHGFRYYLWSMLJFAADHLJQYWYTXNJXYQIUTIKWVUVYSGLFPUNMNESWYQMEKIGGEEJXYXROSPVRCPORNTWHQSQHTYJLMIEEKSXRKTQXLKGPNDJNNKMKSMNHBABGKJHWYKIRJLVNMLONIYMUWWRYYUPYIVYVYMYWWKERINKLHIRPAACIKIQYIUVMYYYYYYPYYYUYWRYYWOKFFFDDBQYXYFKIRTMCSYNYWNEYXYPPRIWYLLFESIMEMOHOSOYLYSUVGQINHWRKFNGMHJSNHJGARROTQRETSYVXYYOQJYONPILHWTRWIGPGOOHVTYHOTHRMPSNNNHEAAEKKJYEYYYTKIWUMTNAYXYKQRYWRPPPMNDABHIYXWYPJHRTYYNLKXTPYJXYDJYNYYOPMIEUXJUUTLEJRMYUYXPLDOUVEONQKGUUVUGRNCHJHFEOMYSQYEYUIKKYYSLIPWUNNEWYRDEAGIGNYYIXTNRUUVYYALWSMYVIJYYRYJYPWNFJHIIIFFGYYPWYWEVRYYKYXWLTKWYTPLJNRJLSQJKKYMQOKOKJICAHINYUEYSQVGQOPTPLYYOWNNWGUSYXSHAAEYIULSYYPXTSAOYLWVNMVXIYYERQVTJRMYCVUPHEHPSWUDGKWRXYPTQQYVOINMNKUUKIEAGILSQOYROEHYYRLRSSKEOUYYYQHHKQVWNYSNKLGPSPNKKFLGGFAABBAAAAAAA","AAAAAURXVCUXUVYSNJIJJEAGMYSYRMWYYUGOVOOXPMFENUJXYSHRJXRHXPXRYSOKKJIFACLWYYYWYJVWQLYPLOOVLQTROIUMYXXPRGUWVOVDSJTQPQSRXKOGAFOQTRORQVTTPHNUIEQSITPHIFEFIIIUYWMXRYATSWKEUVTQKYGRHXXMMEGIJIHGHYRRYXYSDMHSQWPNJKOOCWSMRROFJUROYYNUQUSYSROGWRMTNHFEGURMPGRMABHIQYUYWWXUUYYLCAUROLTVFOTUUQQTYJQKLHSSLMDFFWOUYYKNQOQUFYYLHGLFXPRYYMKNJKLDDEKKJKYUKYRBQXMTYWGGGHXXQYYQWWWHYTPSRYUDEJYGXVUYXUTVHWYIQSAJJYJYSQTXHMESLMQNGMVUYLNXLEHHHHGEYKRHLTMXYXNYFMKYQNYWQRTVMUJHYYSRKMJIKWRPYWYHQYYWXNTPPRFAASSVFTYQSKORMMLPMQYUHOJPQORMNHULUJCPIJUHEGIIGGHJYSESLFXWJYTSIOJOPLGUKTYYXIIMSTWOUWMSMYYNHOSEEYIYXPPOQYVCNNQSLFLYKORRABIJJBGNYTUUQVHQSMYREBMHRJPEVOOPREGRSYQVRQTQRXFPMIIDAGKYWUHYYMOMVPVHROQYQUQMMTROSUIYTGYTFUTFRQVVOTGTJYVEROIJCTSRIRYYRITREQRLLDTWRUYLMGWYMKNKEAAEKUYTTYRVRIGAYQOHREYYSQSYYKNMSKSPJVVJTVHRPTTFBHYVDOLYUJEIFPSSYXCAMYYJLSNTIGEFGHQYVMWRLIIGFFFIMTYSLTOMKAXUYYNUUYRWKKTHIOTNURYXNJNIMVMDOPJJOPXFKPSSTXXUNJGEPLSTQONOEVUHQTTVKQSTLKIHHFFIVYYSXWXGROSYURQJPUIOVRYRTPJIGFDEXVPRKHWWPQHQSLSTSFSTREUONHLGQRQUNPSNFJEDJIYWATOLLIPTYNRRDADRPXVPMRQVVWRGIODMRHQSLINIHFFECBAABAAAAAA","AAAAAVNQYSCPYVWTYRQNLEAGILUYYYSGKLFFEEAFRRPYYNTGTVILYSAHHHJHFEFKNYRVUYVSLYPQVIVSHESROVLGVMOYUFPEXUHWKYSPYYVXKPUYSQNMNROIGEJJHPYTYTRUYQTWOVSVYTPOYQYSYUMKECIYXAXYKQNGVSMLUMQFRYYJPRYMIVWOROYRYVEQFAFHHFGTYXVWYJYPRMCOYXYTYMFYMYKVWTKRYFXYUJYVIIMVTIEQYMSOLMHUYRSIDRSQYRPONQONMHPRJHBPVVXTDTYOOQIUYONNGRLMNPKYTXWPJGFEEJKJHYYYXYTKYTNNUQRNKJOPUVSPWOWSSPPRTSYEQQPLNMYTNFGCVYKRSGQWHUSOYTMIUSJQOQLRYLKJKOEFGGQYWQCYUYYUYXHONGECIKHAKJYYPSUVRYOTPUYRYRONGTPHGYVYNHWYPRIUYOQPMYXWTWKHVPQNWYPIPXUFOTTYOOPJUOXUHILYTYWKIRRREYWHOMFVOJUOPKHLMPKABFKIGFFELYRVTWPPSSTVYVOYJFVWFEUYYSBWYVSTLWYYIQYWYPALLHJKPNKLYTJYXYXLRSDRPSKQTOFJPYSRJJKGLHLLGIHGHDGLMWXYFVUYEKJPSMTHXYQMFPFYXJKUXMVORLFEEADMRRYYSYPRVVWKYYBHONNQQYPVKTONPIXXJRQIQYIDLLXYFVHGTVRIYPMGOIXRGRTHTRNTYMFVUHFKYYYWWJNSUYTYIHKHEGGGFHGWUCTVFNYYVWUGHYYTYRAMRLSQVQHRLVHLMJIEAGIJKNWGTPIIOKPUXOSHXQTVGSYDLJVXYYSJPMMHLONJXVAYRUTSQKMWYMRKWYYYMICCBGIHSYXPNQMWKROWUDYYYQLOFUYMICWFPOYYOIYQNYELLYYUGLVXKMHFEFYOYTYVHLPIWOGQUHIXTIKJJASLMQYAYMUHHQHSOGSNLLPFLIFEFFJIIOYWYLHNFKLYYUUVUONLJOPMJMQSMQTOKVSSRNQRRYTSHMMEEHYVJYTGYSDKHGYYPYNCVYIJMALMTFPHOOOVIMFGFFGGFFRUUYYYPYTRLNGRYEWYCROMYRUTRYVTJYYLNJSRPOPLRNLMTIHEDCBGYTHRYIMRGTRKYLWUQYWRYOQRMYYUYPLLMXYSORYQNEGFSRYKMROIJTNYGQNQNLMQLILCGKIGESYXLWWRFIYYYBPKSWUPTOGLYYYFFIGOJQPGJMXFLVYHTTHITYGJKDFKPIRMJLRMOLITRYPSSNGKHVVURBGHGFFIJJIVRKTSNRVEYYGJRVOXTXUAOYXYFKNROKMQFGMLQGGYVGNIYUWPKGFJYSNOWRKWSTMSFWQJMGABTPLJKJOLGGEFGHGXYKRQKOPYYYWUWRHYYUMJQCYRUSFDMQQYTRQNXYHAGUSOSYUNMKOEKKLIBEECAABAAAAAAA","AAAAMSYUISVSSVQLOSKIJFAGIJJIPYXXNXWWXGUOIUWJUXRPRWPHQNHQHLLJEDEELQXQSVSPJQHJHSRMONJIQLGGIEAFIGFGHQYIXVQYWVRHTVSRYWVUOYVQTOKUSNQKSNWQRXPFGFTYKWYXVROJVUUNEWSNRRBOIJHFEEEKOYYSYYWUWUTRVSPKIFHFSYTYUYNUNVYPXVRXXUSPTQVWWWUWUMUOQUORTUOMSNRTMOPNLLJHFGEEBCHIXWUYPKVYUYRUFHGHJHFFEYYPTRXYYTLJLIHIUWXXXUVRMSMRPQMRRLLRVRONEJJGAADIKIGQYYYXYKWVYUXSWNRUTPOWSNFFIHDCBNMWVHOTPFGVXSPMMQLLHFFDEIMPSRUTKMOTPWTONLKKLKGNIIHNLHHFFFIJJHVYYYXYXTWVIHVRGLMKHAAIUSTQSNJLLMJHLGEGGEEBGJHGHNYYRYRYYUKXWTTOOLFJIKJJEAEKKLYTYYXXWNRLPPLILPPQTQEEEKSROFQQPNJOLHMIEQUSVMWVKHVWUTNNSOOOPMIMHGHFDDAFIIUYUMIPJDYURFAWTHVUUMEXRPMNQKKJHCDHJJIHGJYYNQVOPQROVWPETUGNSPUNRKTRQNOORRKMLKICAFKMMVTRIPSQNMTORLFNDNOOPLJMLKGNMJLIHCACHLOSTUOUUPLDOTMQAOOORIJGHMKGEGGEEBGNTUWSMLQNROMLJECEJTNPPQOLKIDAPVRWVUYRQRINPQOJSRKNHNOPONIKOLIOLLLJICFGJIFFEEKMKJUYKYSKYYTLYWPUUUQXXTJNAVRVLRHSXMPIHIMYXXXWQYVLWQXUVVSRQSTSRQWJNULUPNRPNMWXMHHWOULROQQPTRPRQGEJIGFOXYQXYVQOLSRXSKNUTSUMLRFUORPUWPNKJLQTQGQQOULQNLSNOGSGEIKIGAAIKKRYYYWRWSQGJLWYTYVTRUPGHGHHHGSTQXVVTJOMKPMQGNJIEAEMTWUORPMQTSSTMGDUDRMKPMMHLJHHGGDILWOOSROLKFMGLPMNJFHJJFAHJKJIPJOURORQNNPPNGMMTRHLHFEIJGABDYQWOOSGWVRUSRQRRBQQMNHFQQFLVFSRRONJHFEFGSYKTOOTJOPEEJITYWYRYSKVVKJTQMPQNIIEETUJQSMXOICIIFFFIIQQRQROSSLIIMMUSRRPONIRPRLNRMGOQPOPQMHFEGGEEBTPOOSRIHKHHPRLRQLGIMTNTPFLJIEAEKKIYUOWTRJUTRQKNQSSJONMQPPPTLGFBHKHSTTUXVLKRLTQKTRQSUSLNUUSSNSRTJOLQJOLPPMNGGFIIHGFFJQUTOVNLLNOIOPQRLDKMMJKKMKLHGFFGHHFHHFEOUYYOVJSYOQPIOVUVRJQIKFQOHLJIDAGKOYYXTSYRUVQTUWWPMNRPVRRJQTNONKPNONNJLFJHFEETXWSRIQPLLEDKTVPSLNGGFEWYOPVWURJRURROHTTSVTRQSLSOOOSPSOJEADJKQGTSNJNMPKMMMGGHFBBHIHGGIUYTIVVIWVMLTTMEKTOLSNOPKIKJEAHJSPRSRQNOGOKRISSOJLSURNOIOQSMPLOOLNKMJLJNNILHBIJIBDIJKJYWWUQXGVHRVSOGWNVXURNPMKTPMMKTJMFEDKVWQSQESOQLMNHSQJHLIKNJMKFJCEIHGFFIJJHGEJLTYWMKMPIOFDJLJHBUYWYWPYWYYOHVVUWXTNWSLRSOUXXVSSPTNUIEAAEKKLMPNPOKOIOOGNOGEHIIIGNUQLRRSKQQSRNHKIGIHWVRKUQTGEFKIFFIOROPQQFRPNIEFHJILLYVQPXQGDDAFIIGNMNHMOLJMIGBXVXYXYYSTYKXYHAHHGAACCBAAAAAA","AAAAATVQYYYSYYYYOJFRPRBGKJHHEFGJKYWTTGULTLFWYYYMLWWUWJVXWQINHMJSPOPGABJJJWWKYTYVNFYXMRHEHQNNTFTVJIXYTIJRJDAAFKYQXXYWUQUDXJKYYGSQTVRYQNTEFEGFEYOSRQYLUQMOEWQXJPHMUXVGOFCJYLGWXYSNTXPMIHGFWYRUORJTRVXJPFJVTIOMKYYPIDADJJGHYGYYMYTVLNNQNWUYYRKPPYQYYGRYIALOGYQQIUYQPQJMKGYYJHFFYSTYQRLLKRYMRPPPWVXUHLFJFFEEAFILWMYRUPYHUYRFPJTYPYMUTQPKSYPOLIIADWOKYTWNPHQQVKRMTTYYYYMKGGGDGOYXAVTMYYJYEYPSLNMOPYYAKJYUYYNQYRYYNNQFPPHFYUHNYTEMSKTLACGKRYYUPWPRFAUPLICAWYIUYMPOGIYQGECAGIHGYYKSJLQSNKLQLQIUNHKRTSQYLAUSIGAEIPMKTVQVLFWJGTAUWVUMNYRUYMJNNNBABGKIGMJRTYMSYTUTNOGMUNHKOYJPRFFFEEAFISLLRNWYGWORWHPIEONGEDJYRJIYRSWLTOLNVRTXQEYYGUXHJKEJMJEEYYXUYXFKMQVDPPLJNLLGKIJLYRVKOYYYRJUTRYJKMTUTYUDOWXEEHKMGFTRILWYNPMROSPBJKJHBAYMWGVQUIXYYVRVTYXXSVRJTXGHURSKIYSLTYRAPKKLTSOQSNKDWYOQRXNYQMMFMYVFQYXNQTTVYKRLQQRWRGGJGCACYOQLLVXWOIVYPQXQRYQJNLRSGNGEFGGFEEXTWSSWOPOGYUPOHLATYIWTDYGKLNMWOUYYYDVURROSPYOIMJEDCBGJXJNKOJTYIOVRPTQPRRPHCEUYSIFUYOUYFLYYRTRKQKRNPNFDADJYXETTYWFWUUYVPAHVWMUGSYNNVPNHHJJDBHNMYUSNYYYLWJUCYUYTMFMUVLFDEJIGTONLJIWWSRULJPYOKWJYLSOUMJFFKIEEGFYYVRNQYUROOMIEGLMSWFPJKNDBAFHDBAAAAAAAA"];
 const wave=document.createElement('canvas');wave.setAttribute('aria-hidden','true');
 wave.width=960;wave.height=68;wave.className='voice57';controls.prepend(wave);
 const mini=document.createElement('aside');mini.hidden=true;mini.id='mini57';mini.setAttribute('aria-label','Плеер аудиогида');
 mini.innerHTML='<button type="button" class="mini-back" aria-label="Назад на 10 секунд"><svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M7 9a12 12 0 1 1-3 9M6 3v7h7"/><path d="M9 15l3-2v8M17 15a2.5 2.5 0 0 1 5 0v4a2.5 2.5 0 1 1-5 0Z"/></svg></button><button type="button" class="mini-title" aria-label="К полной записи"><span class="mini-name"></span><span class="mini-time"></span></button><button type="button" class="mini-toggle"></button><button class="mini-hide" type="button" aria-label="Скрыть мини-плеер">×</button><i aria-hidden="true"></i>';
 document.body.append(mini);
 const bt=mini.querySelector('.mini-toggle'),clock=mini.querySelector('.mini-time'),played=mini.querySelector('i');
 let skipped=false,lower=0,upper=innerHeight,seen=parent===window;
 const stamp=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
 function draw(){
  if(!Number.isFinite(audio.duration)||!audio.duration||active<0)return;
  const t=audio.currentTime,end=audio.duration,pct=Math.min(1,t/end);
  if(!mini.hidden){
   const line=stamp(t)+' / '+stamp(Math.round(end));
   if(clock.textContent!==line)clock.textContent=line;
   played.style.transform='scaleX('+pct+')';
  }
  if(controls.hidden||!mini.hidden||document.hidden)return;
  const env=levels[active],ctx=wave.getContext('2d');
  if(!env||!ctx)return;
  ctx.clearRect(0,0,960,68);
  const position=t*12; const ix=Math.floor(position);
  const motion=enabled();
  for(let n=0;n<96;n++){
   const k=motion?Math.min(env.length-1,Math.max(0,ix+n-47)):Math.floor(n*env.length/96);
   const v=(env.charCodeAt(k)-65)*(1-(position-ix))+((env.charCodeAt(k+1)||65)-65)*(position-ix);
   const h=motion?3+2.35*v:4+2* (env.charCodeAt(k)-65);
   ctx.fillStyle=motion?(n===47?'#fff5cd':n<47?'#eec586':'#b09a7e8f'):(n/96<pct?'#eec586':'#ad967c80');
   ctx.fillRect(10*n+2,34-h*.5,5,h)
  }
 }
 function tick(){
  timer=0;
  if(controls.hidden||audio.paused||!enabled()||mini.hidden===false||document.querySelector('dialog[open]'))return;
  draw();timer=setTimeout(tick,67)
 }
 function update(){
  frame=0;
  const rect=play.getBoundingClientRect(),embed=parent!==window;
  const top=embed?lower:0,bottom=embed?upper:innerHeight;
  const shown=seen&&!skipped&&$('passport43').hidden&&bottom-top>210&&audio.hasAttribute('src')&&Number.isFinite(audio.duration)&&!audio.ended&&!audio.error&&rect.bottom<top+8&&!document.querySelector('dialog[open],.visitor-feedback[open]')&&!document.hidden;
  if(mini.hidden===!!shown)mini.hidden=!shown;
  if(shown&&embed){
   // Keep the tap targets away from the cross-origin frame edge and mobile browser controls.
   const reserve=Math.max(16,Math.min(82,Math.round((bottom-top)*.09)));
   mini.style.top=(bottom-60-reserve)+'px';
  }
  if(shown){
   const label=audio.paused?'Продолжить':'Пауза';
   if(bt.getAttribute('aria-label')!==label){
    bt.setAttribute('aria-label',label);
    bt.innerHTML='<svg viewBox="0 0 28 28" aria-hidden="true" fill="currentColor">'+(audio.paused?'<path d="M8 5L23 14L8 23Z"/>':'<path d="M7 5H12V23H7ZM16 5H21V23H16Z"/>')+'</svg>';
   }
  }
  draw();if(!timer&&!shown&&!audio.paused)tick()
 }
 function schedule(){if(!frame)frame=requestAnimationFrame(update)}
 bt.onclick=()=>play.click();
 mini.querySelector('.mini-back').onclick=()=>{audio.currentTime=Math.max(0,audio.currentTime-10)};
 mini.querySelector('.mini-hide').onclick=()=>{skipped=true;mini.hidden=true};
 mini.querySelector('.mini-title').onclick=()=>{
  if(parent===window)play.scrollIntoView({block:'center',behavior:'instant'});
  else parent.postMessage({type:'pech-ar:top'},'https://pechmuseum.ru');
  play.focus({preventScroll:true})
 };
 for(const k of ['pause','play','emptied','ended','loadedmetadata','error','seeked','timeupdate','durationchange'])audio.addEventListener(k,schedule);
 audio.addEventListener('play',()=>{if(play.getBoundingClientRect().bottom>=lower)skipped=false});
 audio.addEventListener('emptied',()=>{skipped=false;mini.hidden=true});
 addEventListener('scroll',schedule,{passive:true});addEventListener('resize',schedule);document.addEventListener('visibilitychange',schedule);
 document.addEventListener('toggle',schedule,true);
 new MutationObserver(schedule).observe($('passport43'),{attributes:true,attributeFilter:['hidden']});
 new MutationObserver(schedule).observe(document.body,{attributes:true,attributeFilter:['class']});
 addEventListener('message',e=>{
  if(e.origin!=='https://pechmuseum.ru'||e.source!==parent||e.data?.type!=='pech-ar:viewport')return;
  const {start,end}=e.data;if(Number.isFinite(start)&&Number.isFinite(end)){seen=true;lower=start;upper=end;schedule()}
 });
 return {change,mini}
}


// Installed from the first-party guide only. Do not mix the embedded museum page with its own storage.
function setupDownload(root,pass,home){
 const files=[["",12912],["app.js",95783],["archive-fire/",12920],["archive-instruction.js",3403],["archive-seal.png",531823],["assets/belaya-scan/belaya-scan-cutaway-v1.webp",158078],["assets/belaya-scan/belaya-scan-exterior-v1.webp",143820],["assets/mark.svg",314],["assets/posters/belaya-folk-fabric-v2.jpg",62357],["assets/posters/belaya-kerchief-v2.jpg",68796],["assets/posters/belaya-layered-fabric-v2.jpg",58686],["assets/posters/belaya-many-hands-v2.jpg",51466],["assets/posters/belaya-straw-v2.jpg",37154],["assets/posters/belaya-yarn-v2.jpg",61870],["assets/posters/bruniquel-diorama-v1.jpg",40718],["assets/posters/bruniquel-terrain-v1.jpg",53545],["assets/posters/bruniquel-terrain-v2.jpg",73248],["assets/posters/burzhuyka-brazier-v1.jpg",53642],["assets/posters/burzhuyka-cone-v1.jpg",63697],["assets/posters/burzhuyka-milk-can-v1.jpg",50332],["assets/posters/burzhuyka-mobile-v1.jpg",51094],["assets/posters/burzhuyka-rim-v1.jpg",45184],["assets/posters/burzhuyka-rocket-v1.jpg",36874],["assets/posters/burzhuyka-rusty-v1.jpg",38504],["assets/posters/burzhuyka-tin-can-v1.jpg",56847],["assets/posters/food-baked-onions-v1.jpg",51887],["assets/posters/food-barley-porridge-v1.jpg",58798],["assets/posters/food-berry-pie-v1.jpg",67731],["assets/posters/food-cabbage-soup-v1.jpg",74235],["assets/posters/food-pork-knuckle-v1.jpg",46585],["assets/posters/food-pot-porridge-v1.jpg",54364],["assets/posters/food-roast-meat-v1.jpg",55880],["assets/posters/food-roasted-duck-v1.jpg",51472],["assets/posters/food-rye-bread-v1.jpg",76875],["assets/posters/glinobitnaya-clay-oven-v1.jpg",43027],["assets/posters/glinobitnaya-mobile-v1.jpg",61943],["assets/posters/glinobitnaya-muroma-ornaments-v1.jpg",44168],["assets/posters/glinobitnaya-neck-ornament-v1.jpg",21966],["assets/posters/glinobitnaya-slavic-figures-v1.jpg",35506],["assets/posters/gollandka-mobile-v1.jpg",54921],["assets/posters/kamenka-mobile-v1.jpg",93806],["assets/posters/kurnaya-mobile-v2.jpg",45917],["assets/posters/stages-arch-v1.jpg",44390],["assets/posters/stages-base-v1.jpg",48164],["assets/posters/stages-stone-v1.jpg",55886],["assets/posters/stages-vault-v1.jpg",54041],["assets/posters/ugol-pechnika-damper-v1.jpg",21096],["assets/posters/ugol-pechnika-metal-stamp-v1.jpg",31655],["assets/posters/ugol-pechnika-mobile-v1.jpg",72927],["assets/posters/ugol-pechnika-wooden-mold-v1.jpg",56775],["assets/video/archive-instruction-v8.jpg",24291],["assets/video/belaya-chimney-v4.jpg",191252],["assets/video/burzhuyka-city-v1.jpg",110198],["assets/video/glinobitnaya-clay-v1.jpg",105053],["assets/video/gollandka-flues-v1.jpg",201597],["assets/video/kamenka-fire-v1.jpg",144850],["assets/video/kurnaya-bath-v2.jpg",109093],["assets/video/ugol-pechnika-brick-v2.jpg",130290],["belaya-scan.js",16856],["belaya/",9762],["burzhuyka-collection.js",14699],["burzhuyka/",9768],["embed-bridge.js",1960],["exhibit-audio.js",27389],["exhibit-hotspots.js",33798],["food-collection.js",6773],["glinobitnaya-collection.js",752],["glinobitnaya/",9774],["gollandka/",9770],["graphite.css",101930],["journey.js",25009],["kamenka/",9766],["kurnaya/",9764],["literata-400.ttf",170668],["missions.js",15465],["model-collection.js",7374],["scene-data.js",17271],["science-gothic-500.ttf",132464],["styles.css",18911],["ugol-pechnika/",9775],["vendor/model-viewer.min.js",979139],["vendor/qr-local.js",75033],["viewer-support.js",2977],["zones.js",685],["assets/audio/archive-fire-audioguide-v1.m4a",1330182],["assets/audio/belaya-audioguide-v2.m4a",1893215],["assets/audio/burzhuyka-audioguide-v3.m4a",2705765],["assets/audio/glinobitnaya-audioguide-v2.m4a",1653385],["assets/audio/gollandka-audioguide-v1.m4a",2704133],["assets/audio/kamenka-audioguide-v2.m4a",2213103],["assets/audio/kurnaya-audioguide-v1.m4a",2032393],["assets/audio/ugol-pechnika-audioguide-v1.m4a",1989832],["assets/fast/belaya-folk-fabric-v2.glb",2344564],["assets/fast/belaya-kerchief-v2.glb",2317660],["assets/fast/belaya-layered-fabric-v2.glb",3299648],["assets/fast/belaya-many-hands-v2.glb",3161172],["assets/fast/belaya-scan-cutaway-v1.glb",2355856],["assets/fast/belaya-scan-exterior-v1.glb",2053028],["assets/fast/belaya-straw-v2.glb",2605096],["assets/fast/belaya-yarn-v2.glb",3405360],["assets/fast/bruniquel-diorama-v1.glb",2194504],["assets/fast/bruniquel-terrain-v2.glb",2128452],["assets/fast/burzhuyka-brazier-v1.glb",2144140],["assets/fast/burzhuyka-cone-v1.glb",2096000],["assets/fast/burzhuyka-milk-can-v1.glb",2158996],["assets/fast/burzhuyka-mobile-v1.glb",2628308],["assets/fast/burzhuyka-rim-v1.glb",2274036],["assets/fast/burzhuyka-rocket-v1.glb",2100532],["assets/fast/burzhuyka-rusty-v1.glb",2168356],["assets/fast/burzhuyka-tin-can-v1.glb",2334472],["assets/fast/food-baked-onions-v1.glb",2038780],["assets/fast/food-barley-porridge-v1.glb",1930820],["assets/fast/food-berry-pie-v1.glb",1996820],["assets/fast/food-cabbage-soup-v1.glb",1931456],["assets/fast/food-pork-knuckle-v1.glb",2020532],["assets/fast/food-pot-porridge-v1.glb",2183936],["assets/fast/food-roast-meat-v1.glb",1913224],["assets/fast/food-roasted-duck-v1.glb",1992092],["assets/fast/food-rye-bread-v1.glb",1990308],["assets/fast/glinobitnaya-clay-oven-v1.glb",2238952],["assets/fast/glinobitnaya-mobile-v1.glb",2313480],["assets/fast/glinobitnaya-muroma-ornaments-v1.glb",2102632],["assets/fast/glinobitnaya-neck-ornament-v1.glb",1912892],["assets/fast/glinobitnaya-slavic-figures-v1.glb",1973380],["assets/fast/gollandka-mobile-v1.glb",2593532],["assets/fast/kamenka-mobile-v1.glb",2663056],["assets/fast/kurnaya-mobile-v2.glb",2085108],["assets/fast/stages-arch-v1.glb",2107332],["assets/fast/stages-base-v1.glb",1857916],["assets/fast/stages-stone-v1.glb",2333960],["assets/fast/stages-vault-v1.glb",2207040],["assets/fast/ugol-pechnika-damper-v1.glb",1973576],["assets/fast/ugol-pechnika-metal-stamp-v1.glb",1818444],["assets/fast/ugol-pechnika-mobile-v1.glb",5566668],["assets/fast/ugol-pechnika-wooden-mold-v1.glb",2053240],["assets/video/archive-instruction-v8.mp4",6667173],["assets/video/belaya-chimney-v4.mp4",2664624],["assets/video/burzhuyka-city-v1.mp4",3298359],["assets/video/glinobitnaya-clay-v1.mp4",2035923],["assets/video/gollandka-flues-v1.mp4",2843972],["assets/video/kamenka-fire-v1.mp4",3643067],["assets/video/kurnaya-bath-v2.mp4",7226580],["assets/video/ugol-pechnika-brick-v2.mp4",9372234]], total=files.reduce((s,[,bytes])=>s+bytes,0), size=Math.round(total/1000000);
 const direct=self===top;
 const key='pech-route:'+root.pathname+':58';
 const label='Сохранить без сети';
 const via=new URL(location.href).searchParams.get('via');
 const canonical=new URL(root);
 if(via==='test')canonical.searchParams.set('via','test');
 const link=new URL(canonical);link.hash='offline';
 const icon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/></svg>';
 const opener=()=>'<button class="save57" type="button" aria-controls="save-panel" aria-expanded="false">'+icon+'<span>'+label+'</span><small>≈ '+size+' МБ</small></button>';
 const anchors=[home,pass].map(container=>{
  const slot=document.createElement('div');slot.className='save-slot';slot.innerHTML=opener();
  container.append(slot);return slot;
 });
 const panel=document.createElement('section');
 panel.id='save-panel';panel.hidden=true;
 panel.innerHTML='<p class="pack-intro">Без интернета будут доступны 8 аудиозаписей, тексты, 43 модели, 7 фильмов и видеоинструкция.</p>'+
 (direct?'<p class="pack-hint">Загружайте по Wi-Fi. Оставьте вкладку открытой до конца загрузки и добавьте её в закладки.</p>'+
 '<progress aria-label="Сохранение маршрута" value="0" max="100"></progress><p class="pack-status" role="status" aria-live="polite"></p>'+
 '<button type="button" class="pack-start">Загрузить всё</button><button type="button" class="pack-pause" hidden>Приостановить</button>'+
 '<a class="pack-home" hidden>Открыть сохранённый гид</a><button type="button" class="pack-remove" hidden>Удалить загрузку</button><div class="pack-confirm" hidden>Удалить материалы с устройства? Прогресс в журнале сохранится.<button type="button">Удалить</button><button type="button">Отмена</button></div>'
 :'<p>Откройте гид в отдельной вкладке и нажмите «Загрузить всё». Добавьте вкладку в закладки. Без интернета открывайте именно её.</p><a class="pack-home" target="_blank" rel="noopener">Открыть гид для загрузки ↗</a>');
 const homeLink=panel.querySelector('.pack-home');homeLink.href=(direct?canonical:link).href;
 let running=false,paused=false,controller,ready=false,stored=0;
 const toggles=anchors.map(slot=>slot.querySelector('button'));
 function expand(index){
  const open=panel.hidden||panel.parentElement!==anchors[index];
  toggles.forEach((b,i)=>b.setAttribute('aria-expanded',String(open&&i===index)));
  panel.hidden=!open;
  if(open){
   anchors[index].append(panel);
   if(direct&&!running)inspect();
  }
 }
 toggles.forEach((button,i)=>button.onclick=()=>expand(i));
 if(!direct)return;
 const by=q=>panel.querySelector(q);
 const bar=by('progress'),status=by('.pack-status'),start=by('.pack-start'),pause=by('.pack-pause'),remove=by('.pack-remove'),confirm=by('.pack-confirm');
 const supported=!!(isSecureContext&&navigator.serviceWorker&&window.caches&&window.AbortController);
 const absolute=p=>new URL(p,root).href;
 function show(message=''){
  const pct=Math.min(ready?100:99,Math.floor(stored*100/total));
  bar.value=pct;bar.hidden=!running&&!stored&&!ready;
  status.textContent=message||(ready?'Гид сохранён. Открывайте эту вкладку даже без интернета.':(stored||running? (running?'Загрузка':'Пауза')+' · '+pct+'% · '+(stored/1000000).toFixed(1)+' МБ':''));
  toggles.forEach(b=>{
   b.querySelector('span').textContent=ready?'Маршрут сохранён':running?'Загрузка · '+pct+'%':stored?'Продолжить загрузку':label;
   b.querySelector('small').textContent=ready?'✓':'≈ '+size+' МБ';
  });
  start.hidden=running||ready||!supported;pause.hidden=!running;pause.disabled=paused;
  start.textContent=stored?'Продолжить загрузку':'Загрузить всё';
  remove.hidden=running||!stored||!confirm.hidden;homeLink.hidden=!ready;
  by('.pack-hint').hidden=ready||!supported;
 }
 function state(keys){
  const set=new Set(keys.map(k=>k.url));
  stored=files.reduce((s,[p,b])=>s+(set.has(absolute(p))?b:0),0);
  return files.filter(([p])=>!set.has(absolute(p)));
 }
 async function inspect(){
  if(!supported)return show('Сохранение недоступно. Откройте гид в обычном браузере с поддержкой офлайн-режима.');
  try{
   if(!await caches.has(key))return;
   const cache=await caches.open(key),keys=await cache.keys();
   const reg=await navigator.serviceWorker.getRegistration(root.href);
   if(running)return;
   const todo=state(keys);
   ready=!!reg?.active&&!todo.length;show();
  }catch{show('Браузер ограничил доступ к памяти. Попробуйте обычную вкладку.')}
 }
 async function take(cache,[path,bytes]){
  const href=absolute(path);
  const c=new AbortController(),abort=()=>c.abort();
  const timer=setTimeout(abort,120000);
  controller.signal.addEventListener('abort',abort,{once:true});
  try{
   const r=await fetch(href,{cache:'reload',headers:{'X-Pech-Save':'58'},signal:c.signal});
   if(r.status!==200||r.type==='opaque'||r.redirected&&!r.url.startsWith(root.href))throw Error('missing');
   const type=r.headers.get('content-type')||'';
   if((path===''||path.endsWith('/'))!==type.includes('text/html'))throw Error('wrong type');
   if(/\.(m4a|mp4|glb|jpg|webp|png|ttf)$/.test(path)){
    const blob=await r.blob();
    if(blob.size!==bytes)throw Error('incomplete');
    const headers=new Headers(r.headers);headers.delete('Content-Encoding');headers.set('Content-Length',String(bytes));
    await cache.put(href,new Response(blob,{headers}));
   }else await cache.put(href,r);
   stored+=bytes;show()
  } finally {clearTimeout(timer);controller.signal.removeEventListener('abort',abort)}
 }
 async function save(){
  if(running||!supported)return;
  controller=new AbortController();paused=false;running=true;ready=false;
  confirm.hidden=true;show('Проверяем память устройства…');
  let message='';
  try{
   if(!navigator.onLine)throw Error('network');
   const reg=await navigator.serviceWorker.register(new URL('guide-sw.js',root),{scope:root.pathname,updateViaCache:'none'});
   await Promise.race([navigator.serviceWorker.ready,new Promise((_,reject)=>setTimeout(()=>reject(Error('worker')),18000))]);
   const cache=await caches.open(key),todo=state(await cache.keys());
   const info=await navigator.storage?.estimate?.().catch(()=>null);
   if(info?.quota&&info.quota-info.usage<total-stored)throw new DOMException('storage','QuotaExceededError');
   const missing=[];let quota=false;
   async function load(){
    while(!paused&&todo.length&&!quota&&navigator.onLine){
     const item=todo.shift();
     try{await take(cache,item)}
     catch(e){
      if(e.name==='QuotaExceededError'){quota=true;break}
      if(!paused)missing.push(item)
     }
    }
   }
   await Promise.all([load(),load()]);
   if(!paused&&!quota&&missing.length&&navigator.onLine){
    const retry=missing.splice(0);todo.push(...retry);await load();
   }
   const left=state(await cache.keys());
   if(quota)throw new DOMException('storage','QuotaExceededError');
   ready=left.length===0&&!!reg.active;
   if(!ready&&!paused)message=!navigator.onLine?'Связь прервалась. Продолжите, когда появится сеть.':'Осталось файлов — '+left.length+'. Нажмите «Продолжить загрузку».';
   if(ready){
    // Retire our previous route only after all assets of the new one were saved.
    for(const n of await caches.keys())if(n==='pech-route-42a'||n.startsWith('pech-route:'+root.pathname+':')&&/^\d+$/.test(n.split(':').pop())&&Number(n.split(':').pop())<58)await caches.delete(n);
   }
  }catch(e){
   message=e.name==='QuotaExceededError'?'Недостаточно места. Освободите память и продолжите.':!navigator.onLine?'Нет сети. Загрузка продолжится по нажатию после подключения.':'Браузер не смог сохранить маршрут. Проверьте соединение и доступ к памяти.';
  }finally{running=false;controller=null;show(message)}
 }
 function single(fn){
  if(!navigator.locks)return fn();
  return navigator.locks.request(key,{ifAvailable:true},lock=>lock?fn():show('Маршрут уже загружается в другой вкладке.'))
 }
 start.onclick=()=>single(save);
 pause.onclick=()=>{if(controller){paused=true;controller.abort();show('Останавливаем…')}};
 remove.onclick=()=>{confirm.hidden=false;show();confirm.querySelector('button:last-child').focus()};
 confirm.lastElementChild.onclick=()=>{confirm.hidden=true;show()};
 confirm.firstElementChild.onclick=()=>single(async()=>{
  try{await caches.delete(key);stored=0;ready=false;confirm.hidden=true;show('Загрузка удалена. Ваш журнал сохранён.')}
  catch{show('Не удалось удалить локальную копию.')}
 });
 show();inspect();
 if(location.hash==='#offline'){
  expand(0);
  const focus=()=>{if(document.getElementById('archive-start'))return setTimeout(focus,150);
   toggles[0].scrollIntoView({block:'center',behavior:'instant'});if(!start.hidden)start.focus({preventScroll:true})};
  setTimeout(focus,200)
 }
}

