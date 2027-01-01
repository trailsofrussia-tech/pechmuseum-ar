// Static museum route. Only an explicit save writes files, the former pack stays usable until then.
const root=self.registration.scope, prefix='pech-route:'+new URL(root).pathname+':';
const pack=prefix+'57', fileList=["","app.js","archive-fire/","archive-instruction.js","archive-seal.png","assets/belaya-scan/belaya-scan-cutaway-v1.webp","assets/belaya-scan/belaya-scan-exterior-v1.webp","assets/mark.svg","assets/posters/belaya-folk-fabric-v2.jpg","assets/posters/belaya-kerchief-v2.jpg","assets/posters/belaya-layered-fabric-v2.jpg","assets/posters/belaya-many-hands-v2.jpg","assets/posters/belaya-straw-v2.jpg","assets/posters/belaya-yarn-v2.jpg","assets/posters/bruniquel-diorama-v1.jpg","assets/posters/bruniquel-terrain-v1.jpg","assets/posters/bruniquel-terrain-v2.jpg","assets/posters/burzhuyka-brazier-v1.jpg","assets/posters/burzhuyka-cone-v1.jpg","assets/posters/burzhuyka-milk-can-v1.jpg","assets/posters/burzhuyka-mobile-v1.jpg","assets/posters/burzhuyka-rim-v1.jpg","assets/posters/burzhuyka-rocket-v1.jpg","assets/posters/burzhuyka-rusty-v1.jpg","assets/posters/burzhuyka-tin-can-v1.jpg","assets/posters/food-baked-onions-v1.jpg","assets/posters/food-barley-porridge-v1.jpg","assets/posters/food-berry-pie-v1.jpg","assets/posters/food-cabbage-soup-v1.jpg","assets/posters/food-pork-knuckle-v1.jpg","assets/posters/food-pot-porridge-v1.jpg","assets/posters/food-roast-meat-v1.jpg","assets/posters/food-roasted-duck-v1.jpg","assets/posters/food-rye-bread-v1.jpg","assets/posters/glinobitnaya-clay-oven-v1.jpg","assets/posters/glinobitnaya-mobile-v1.jpg","assets/posters/glinobitnaya-muroma-ornaments-v1.jpg","assets/posters/glinobitnaya-neck-ornament-v1.jpg","assets/posters/glinobitnaya-slavic-figures-v1.jpg","assets/posters/gollandka-mobile-v1.jpg","assets/posters/kamenka-mobile-v1.jpg","assets/posters/kurnaya-mobile-v2.jpg","assets/posters/stages-arch-v1.jpg","assets/posters/stages-base-v1.jpg","assets/posters/stages-stone-v1.jpg","assets/posters/stages-vault-v1.jpg","assets/posters/ugol-pechnika-damper-v1.jpg","assets/posters/ugol-pechnika-metal-stamp-v1.jpg","assets/posters/ugol-pechnika-mobile-v1.jpg","assets/posters/ugol-pechnika-wooden-mold-v1.jpg","assets/video/archive-instruction-v8.jpg","assets/video/belaya-chimney-v4.jpg","assets/video/burzhuyka-city-v1.jpg","assets/video/glinobitnaya-clay-v1.jpg","assets/video/gollandka-flues-v1.jpg","assets/video/kamenka-fire-v1.jpg","assets/video/kurnaya-bath-v1.jpg","assets/video/ugol-pechnika-brick-v1.jpg","belaya-scan.js","belaya/","burzhuyka-collection.js","burzhuyka/","embed-bridge.js","exhibit-audio.js","exhibit-hotspots.js","food-collection.js","glinobitnaya-collection.js","glinobitnaya/","gollandka/","graphite.css","journey.js","kamenka/","kurnaya/","literata-400.ttf","missions.js","model-collection.js","scene-data.js","science-gothic-500.ttf","styles.css","ugol-pechnika/","vendor/model-viewer.min.js","vendor/qr-local.js","viewer-support.js","zones.js","assets/audio/archive-fire-audioguide-v1.m4a","assets/audio/belaya-audioguide-v2.m4a","assets/audio/burzhuyka-audioguide-v3.m4a","assets/audio/glinobitnaya-audioguide-v2.m4a","assets/audio/gollandka-audioguide-v1.m4a","assets/audio/kamenka-audioguide-v2.m4a","assets/audio/kurnaya-audioguide-v1.m4a","assets/audio/ugol-pechnika-audioguide-v1.m4a","assets/fast/belaya-folk-fabric-v2.glb","assets/fast/belaya-kerchief-v2.glb","assets/fast/belaya-layered-fabric-v2.glb","assets/fast/belaya-many-hands-v2.glb","assets/fast/belaya-scan-cutaway-v1.glb","assets/fast/belaya-scan-exterior-v1.glb","assets/fast/belaya-straw-v2.glb","assets/fast/belaya-yarn-v2.glb","assets/fast/bruniquel-diorama-v1.glb","assets/fast/bruniquel-terrain-v2.glb","assets/fast/burzhuyka-brazier-v1.glb","assets/fast/burzhuyka-cone-v1.glb","assets/fast/burzhuyka-milk-can-v1.glb","assets/fast/burzhuyka-mobile-v1.glb","assets/fast/burzhuyka-rim-v1.glb","assets/fast/burzhuyka-rocket-v1.glb","assets/fast/burzhuyka-rusty-v1.glb","assets/fast/burzhuyka-tin-can-v1.glb","assets/fast/food-baked-onions-v1.glb","assets/fast/food-barley-porridge-v1.glb","assets/fast/food-berry-pie-v1.glb","assets/fast/food-cabbage-soup-v1.glb","assets/fast/food-pork-knuckle-v1.glb","assets/fast/food-pot-porridge-v1.glb","assets/fast/food-roast-meat-v1.glb","assets/fast/food-roasted-duck-v1.glb","assets/fast/food-rye-bread-v1.glb","assets/fast/glinobitnaya-clay-oven-v1.glb","assets/fast/glinobitnaya-mobile-v1.glb","assets/fast/glinobitnaya-muroma-ornaments-v1.glb","assets/fast/glinobitnaya-neck-ornament-v1.glb","assets/fast/glinobitnaya-slavic-figures-v1.glb","assets/fast/gollandka-mobile-v1.glb","assets/fast/kamenka-mobile-v1.glb","assets/fast/kurnaya-mobile-v2.glb","assets/fast/stages-arch-v1.glb","assets/fast/stages-base-v1.glb","assets/fast/stages-stone-v1.glb","assets/fast/stages-vault-v1.glb","assets/fast/ugol-pechnika-damper-v1.glb","assets/fast/ugol-pechnika-metal-stamp-v1.glb","assets/fast/ugol-pechnika-mobile-v1.glb","assets/fast/ugol-pechnika-wooden-mold-v1.glb","assets/video/archive-instruction-v8.mp4","assets/video/belaya-chimney-v4.mp4","assets/video/burzhuyka-city-v1.mp4","assets/video/glinobitnaya-clay-v1.mp4","assets/video/gollandka-flues-v1.mp4","assets/video/kamenka-fire-v1.mp4","assets/video/kurnaya-bath-v1.mp4","assets/video/ugol-pechnika-brick-v1.mp4"], allowed=new Set(fileList);
const url=path=>new URL(path,root).href;
self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
// A hotel or museum Wi-Fi connection may be online without a usable upstream.
async function offlineResponse(request,path){
 const key=url(path);
 let hit=await caches.match(key,{cacheName:pack});
 if(!hit){
  const names=(await caches.keys()).filter(n=>(n.startsWith(prefix)||n==='pech-route-42a')&&n!==pack);
  for(const name of names.reverse()){
   hit=await caches.match(key,{cacheName:name});
   if(hit)break;
  }
 }
 if(!hit)return;
 const header=request.headers.get('range');
 if(!header)return hit;
 const match=/^bytes=(\d*)-(\d*)$/i.exec(header);
 if(!match||(!match[1]&&!match[2]))return hit;
 const blob=await hit.blob(),size=blob.size;
 const start=match[1]?Number(match[1]):Math.max(0,size-Number(match[2]));
 const end=match[1]&&match[2]?Math.min(size-1,Number(match[2])):size-1;
 if(start>end||start>=size)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+size}});
 return new Response(blob.slice(start,end+1),{status:206,headers:{'Content-Type':blob.type,'Accept-Ranges':'bytes','Content-Range':'bytes '+start+'-'+end+'/'+size,'Content-Length':String(end-start+1)}});
}
self.addEventListener('fetch',e=>{
 const req=e.request;
 if(req.method!=='GET'||!req.url.startsWith(root)||req.headers.get('X-Pech-Save')==='57')return;
 let path=new URL(req.url).pathname.slice(new URL(root).pathname.length);
 if(path.endsWith('/index.html')||path==='index.html')path=path.slice(0,-10);
 if(!allowed.has(path)){
  if(allowed.has(path+'/'))path+='/';
  else if(path.endsWith('.glb')&&allowed.has('assets/fast/'+path.split('/').pop())){
   // A previous high-detail preference must not prevent the saved model from opening.
   const mobile='assets/fast/'+path.split('/').pop();
   e.respondWith(fetch(req).then(async r=>r.ok?r:(await offlineResponse(req,mobile)||r)).catch(async()=>await offlineResponse(req,mobile)||Response.error()));return;
  }else return;
 }
 e.respondWith((async()=>{
  const existing=await offlineResponse(req,path).catch(()=>null);
  if(!existing)return fetch(req);
  if(req.mode==='navigate'||/\.(?:css|js)$/.test(path)){
   try{
    const live=await Promise.race([fetch(req),new Promise(resolve=>setTimeout(()=>resolve(null),2300))]);
    if(live?.ok)return live;
   }catch{}
  }
  return existing;
 })());
});

