let pending, attempt=0, startedAt=0;
export const loadLimit=20000;
export async function ensureViewer(){
  if(customElements.get('model-viewer'))return;
  if(!pending||performance.now()-startedAt>=loadLimit){
    startedAt=performance.now();
    const gl=document.createElement('canvas').getContext('webgl2');
    if(!gl)throw Error('WebGL2');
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
