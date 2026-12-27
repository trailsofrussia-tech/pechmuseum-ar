import {preview42} from './journey.js?v=42';
import {ensureViewer,showPoster,createRetry} from './viewer-support.js';
export function createModelCollection({zone,prefix,title,eyebrow,models,assetDirectory,filePrefix,orbit='0deg 75deg auto',localURL,createHotspots,after=document.getElementById('experience')}) {
  const section=document.createElement('section');
  section.className='model-collection '+(zone==='glinobitnaya'?'glinobitnaya-collection':prefix+'-collection');
  section.hidden=true;
  section.setAttribute('aria-labelledby',prefix+'-collection-title');
  section.innerHTML=`
    <header class="glina-collection-heading"><span>${eyebrow}</span><h2 id="${prefix}-collection-title">${title}</h2></header>
    <label class="glina-model-label" for="${prefix}-model-select">${zone==='belaya'?'Выберите блюдо':prefix==='stages'?'Выберите этап':prefix==='bruniquel'?'Выберите проекцию':'Выберите 3D-модель'}</label>
    <select id="${prefix}-model-select" class="glina-model-select"></select>
    <div class="viewer-panel ${prefix}-viewer-panel" aria-label="${title}">
      <div class="viewer-top"><span class="viewer-chip" id="${prefix}-model-title"></span><button type="button" class="icon-button" id="${prefix}-reset" aria-label="Вернуть исходный ракурс дополнительной модели"><svg aria-hidden="true"><use href="#i-reset"/></svg></button></div>
      <model-viewer id="${prefix}-viewer" camera-controls touch-action="pan-y" ar ar-modes="webxr scene-viewer quick-look" camera-orbit="${orbit}" camera-target="auto auto auto" field-of-view="33deg" min-camera-orbit="auto 10deg auto" max-camera-orbit="auto 170deg auto" shadow-intensity="1" shadow-softness="1" exposure="1.1" environment-image="neutral" interaction-prompt="none" loading="eager" reveal="auto">
        <button slot="ar-button" class="native-ar" tabindex="-1" aria-hidden="true">Открыть AR</button>
        <div slot="progress-bar" class="model-loading"><span id="${prefix}-loading">Готовим 3D-модель…</span><progress id="${prefix}-progress" max="1" value="0"></progress></div>
      </model-viewer>
      <div class="viewer-error" id="${prefix}-error" hidden><strong>Не удалось открыть 3D-модель</strong><p>Проверьте соединение и повторите загрузку.</p><button type="button" class="button secondary" id="${prefix}-retry">Повторить загрузку</button></div>
    </div>
    <p class="glina-load-status" id="${prefix}-load-status" role="status" aria-live="polite"></p>
    <button type="button" class="button primary glina-ar" id="${prefix}-ar" disabled><svg aria-hidden="true"><use href="#i-ar"/></svg><span>Посмотреть в пространстве</span><svg class="end-icon" aria-hidden="true"><use href="#i-arrow"/></svg></button>`;
  after.after(section);
  const find=id=>section.querySelector('#'+prefix+'-'+id);
  const viewer=find('viewer'),select=find('model-select'),ar=find('ar'),reset=find('reset');
  const hotspots=createHotspots?.(viewer,{idPrefix:prefix+'-exhibit-note'});
  select.replaceChildren(...models.map((model,i)=>{
    const option=document.createElement('option');option.value=model.id;option.textContent=String(i+1).padStart(2,'0')+' · '+model.title;return option;
  }));
  let active=false,visible=false,started=false,selected=models[0],request=0,ready=false;
  const retries=new Map();
  const observer=new IntersectionObserver(entries=>{
    visible=entries.some(entry=>entry.isIntersecting);if(visible&&active&&!started)load();
  },{rootMargin:'160px'});
  observer.observe(section);
  function updateTitle(){find('model-title').textContent=selected.title;viewer.setAttribute('alt',selected.title);viewer.setAttribute('aria-label',selected.title);}
  function resetCamera(){viewer.cameraOrbit=selected.orbit||orbit;viewer.cameraTarget='auto auto auto';viewer.jumpCameraToGoal?.();}
  const retryPlan=createRetry();
  let modelURL;
  function fallback(arOnly=false,error){
    if(!active||!modelURL)return;
    if(!arOnly){
      request++;
      hotspots?.reset();
      ready=false;
      ar.disabled=reset.disabled=true;
      if(customElements.get('model-viewer'))viewer.src=null;viewer.removeAttribute('src');
      viewer.removeAttribute('loaded');
      find('load-status').textContent=selected.title;
    }
    showPoster(find('error'),modelURL,selected.title,arOnly);
    if(!arOnly)retryPlan.schedule(find('error'),()=>load(true),error);
    if(arOnly)find('error').scrollIntoView({block:'nearest'});
  }
  async function load(force=false){
    if(force)retries.set(selected.id,Date.now());
    const retry=retries.get(selected.id);
    const src=localURL(assetDirectory+'/'+filePrefix+'-'+selected.id+'-v'+(selected.version||1)+'.glb')+(retry?'?retry='+retry:'');
    if(!force&&started&&viewer.src===src){if(viewer.loaded)onLoad();return;}
    const token=++request;hotspots?.reset();started=true;ready=false;ar.disabled=true;reset.disabled=true;find('error').hidden=true;
    find('load-status').textContent='Загружается: '+selected.title;find('progress').value=0;find('loading').textContent='Готовим 3D-модель…';updateTitle();
    modelURL=src;
    retryPlan.cancel(!force);
    try{
      if(preview42(viewer,src)){viewer.removeAttribute('src');return;}
      await ensureViewer();
      if(token!==request||!active)return;
      resetCamera();
      if(!force&&viewer.src===src&&viewer.loaded){onLoad();return;}
      viewer.removeAttribute('loaded');viewer.src=src;
      await viewer.updateComplete;
      if(token===request&&active&&!ready&&viewer.loaded&&viewer.src===src)onLoad();
    }catch(error){if(token===request)fallback(false,error)}
  }
  function onLoad(){
    if(!active||viewer.src!==modelURL||!viewer.loaded||ready)return;
    retryPlan.cancel();
    viewer.setAttribute('loaded','');ready=true;ar.disabled=false;reset.disabled=false;find('error').hidden=true;
    find('load-status').textContent=selected.title+' · 3D-модель загружена';resetCamera();hotspots?.show(zone,selected.id);
  }
  viewer.addEventListener('load',onLoad);
  viewer.addEventListener('progress',event=>{find('progress').value=event.detail.totalProgress;find('loading').textContent='Загрузка 3D · '+Math.round(event.detail.totalProgress*100)+'%';});
  viewer.addEventListener('error',()=>{if(viewer.src===modelURL)fallback()});
  viewer.addEventListener('ar-status',event=>{if(ready&&event.detail.status==='failed')fallback(true);});
  select.addEventListener('change',()=>{selected=models.find(model=>model.id===select.value)||models[0];load();});
  reset.addEventListener('click',resetCamera);find('retry').addEventListener('click',()=>load(true));
  ar.addEventListener('click',async()=>{if(!ready)return;if(!viewer.canActivateAR){fallback(true);return;}try{await viewer.activateAR();}catch{fallback(true);}});
  updateTitle();
  return {sync(scene){
    const next=scene===zone;if(active===next)return;active=next;section.hidden=!next;
    if(next){if(visible)load();}
    else{retryPlan.cancel();visible=false;observer.unobserve(section);observer.observe(section);request++;started=false;ready=false;ar.disabled=true;hotspots?.reset();if(customElements.get('model-viewer'))viewer.src=null;viewer.removeAttribute('src');viewer.removeAttribute('loaded');}
  }};
}
