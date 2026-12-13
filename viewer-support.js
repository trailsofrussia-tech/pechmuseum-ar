let pending, attempt=0;
export async function ensureViewer(){
  if(customElements.get('model-viewer'))return;
  if(!pending){
    const gl=document.createElement('canvas').getContext('webgl2');
    if(!gl)throw new DOMException('WebGL2','WebGLUnavailable');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    const url=new URL('./vendor/model-viewer.min.js',import.meta.url);
    if(attempt++)url.searchParams.set('retry',attempt);
    const request=import(url.href).then(()=>{
      if(!customElements.get('model-viewer'))throw Error('model-viewer');
    }).catch(error=>{if(pending===request)pending=null;throw error});
    pending=request;
  }
  return pending;
}
export function showPoster(box,src,title,ar=false){
  const button=box.querySelector('button');
  const img=new Image(),message=document.createElement('p');
  img.alt=title;
  img.src=src.endsWith('.webp')?src:new URL('./assets/posters/'+src.split('/').pop().split('?')[0].replace(/\.glb$/,'.jpg'),import.meta.url).href;
  message.textContent='3D недоступно на этом устройстве. Вы можете рассмотреть изображение модели или выбрать другой раздел.';
  message.setAttribute('role','status');
  if(ar)message.textContent='Режим AR недоступен. Модель можно вращать и приближать на странице.';
  button.textContent='Попробовать загрузить снова';
  box.replaceChildren(img,message,button);
  if(ar){
    const back=document.createElement('button');
    back.className='button secondary';
    back.textContent='Вернуться к 3D на странице';
    back.onclick=()=>{box.hidden=true};
    box.append(back);
  }
  box.hidden=false;
}

// Never abort a slow download. Retry failed requests while their scene is active.
export function createRetry(){
  let timer=0, failures=0, resume=null;
  function cancel(reset=true){
    clearTimeout(timer);
    window.removeEventListener('online',wake);
    document.removeEventListener('visibilitychange',wake);
    resume=null;
    if(reset)failures=0;
  }
  function wake(){
    if(!resume||document.hidden||!navigator.onLine)return;
    const run=resume;
    cancel(false);
    run();
  }
  function schedule(box,run,error){
    cancel(false);
    if(error?.name==='WebGLUnavailable')return;
    resume=run;
    const delay=Math.min(60,3*2**Math.min(5,failures++));
    box.querySelector('p').textContent=navigator.onLine
      ? 'Не удалось загрузить модель. Повторим попытку автоматически.'
      : 'Нет подключения. Загрузка возобновится, когда появится сеть.';
    window.addEventListener('online',wake);
    timer=setTimeout(()=>{
      if(document.hidden)document.addEventListener('visibilitychange',wake);
      else wake();
    },delay*1000);
  }
  return {cancel,schedule};
}
