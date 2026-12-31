const pack='pech-route-42a',root=self.registration.scope
const link=s=>new URL(s,root).href
const fileList=["archive-seal.png","assets/video/kamenka-fire-v1.jpg","assets/video/kamenka-fire-v1.mp4","assets/video/glinobitnaya-clay-v1.jpg","assets/video/glinobitnaya-clay-v1.mp4","assets/video/gollandka-flues-v1.jpg","assets/video/gollandka-flues-v1.mp4","assets/video/belaya-chimney-v4.jpg","assets/video/belaya-chimney-v4.mp4","assets/video/archive-instruction-v8.jpg","assets/video/archive-instruction-v8.mp4","","archive-fire/","kamenka/","glinobitnaya/","kurnaya/","belaya/","gollandka/","burzhuyka/","ugol-pechnika/","app.js","archive-instruction.js","belaya-scan.js","burzhuyka-collection.js","embed-bridge.js","exhibit-audio.js","exhibit-hotspots.js","food-collection.js","glinobitnaya-collection.js","graphite.css","journey.js","literata-400.ttf","missions.js","model-collection.js","scene-data.js","science-gothic-500.ttf","styles.css","viewer-support.js","zones.js","vendor/qr-local.js","assets/mark.svg","assets/posters/belaya-folk-fabric-v2.jpg","assets/posters/belaya-kerchief-v2.jpg","assets/posters/belaya-layered-fabric-v2.jpg","assets/posters/belaya-many-hands-v2.jpg","assets/posters/belaya-straw-v2.jpg","assets/posters/belaya-yarn-v2.jpg","assets/posters/bruniquel-diorama-v1.jpg","assets/posters/bruniquel-terrain-v1.jpg","assets/posters/bruniquel-terrain-v2.jpg","assets/posters/burzhuyka-brazier-v1.jpg","assets/posters/burzhuyka-cone-v1.jpg","assets/posters/burzhuyka-milk-can-v1.jpg","assets/posters/burzhuyka-mobile-v1.jpg","assets/posters/burzhuyka-rim-v1.jpg","assets/posters/burzhuyka-rocket-v1.jpg","assets/posters/burzhuyka-rusty-v1.jpg","assets/posters/burzhuyka-tin-can-v1.jpg","assets/posters/food-baked-onions-v1.jpg","assets/posters/food-barley-porridge-v1.jpg","assets/posters/food-berry-pie-v1.jpg","assets/posters/food-cabbage-soup-v1.jpg","assets/posters/food-pork-knuckle-v1.jpg","assets/posters/food-pot-porridge-v1.jpg","assets/posters/food-roast-meat-v1.jpg","assets/posters/food-roasted-duck-v1.jpg","assets/posters/food-rye-bread-v1.jpg","assets/posters/glinobitnaya-clay-oven-v1.jpg","assets/posters/glinobitnaya-mobile-v1.jpg","assets/posters/glinobitnaya-muroma-ornaments-v1.jpg","assets/posters/glinobitnaya-neck-ornament-v1.jpg","assets/posters/glinobitnaya-slavic-figures-v1.jpg","assets/posters/gollandka-mobile-v1.jpg","assets/posters/kamenka-mobile-v1.jpg","assets/posters/kurnaya-mobile-v2.jpg","assets/posters/stages-arch-v1.jpg","assets/posters/stages-base-v1.jpg","assets/posters/stages-stone-v1.jpg","assets/posters/stages-vault-v1.jpg","assets/posters/ugol-pechnika-damper-v1.jpg","assets/posters/ugol-pechnika-metal-stamp-v1.jpg","assets/posters/ugol-pechnika-mobile-v1.jpg","assets/posters/ugol-pechnika-wooden-mold-v1.jpg","assets/audio/archive-fire-audioguide-v1.m4a","assets/audio/belaya-audioguide-v2.m4a","assets/audio/burzhuyka-audioguide-v3.m4a","assets/audio/glinobitnaya-audioguide-v2.m4a","assets/audio/gollandka-audioguide-v1.m4a","assets/audio/kamenka-audioguide-v2.m4a","assets/audio/kurnaya-audioguide-v1.m4a","assets/belaya-scan/belaya-scan-cutaway-v1.webp","assets/belaya-scan/belaya-scan-exterior-v1.webp"]
self.addEventListener('install',()=>self.skipWaiting())
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()))
self.addEventListener('message',e=>{
 if(e.data!=='pack')return
 e.waitUntil((async()=>{
 const port=e.ports[0],cache=await caches.open(pack);let n=0,miss=0
 for(const file of fileList){
 try{let url=link(file),r=await fetch(url,{cache:'reload'});if(!r.ok||r.status===206)throw Error();await cache.put(url,r)}
 catch{miss++}
 port.postMessage({text:'Сохранение · '+(++n)+' / '+fileList.length})}
 port.postMessage({done:true,text:miss?'Недоступно файлов: '+miss+'. Повторите сохранение при устойчивом соединении.':'Маршрут сохранён. Открывайте прямую ссылку в этом браузере. Без сети доступны задания, изображения, тексты и записи.'})
 })())
})
async function match(req,url){
 const cache=await caches.open(pack),cached=await cache.match(url.origin+url.pathname)
 if(cached){
 const range=req.headers.get('range')?.match(/^bytes=(\d+)-(\d*)$/)
 if(!range)return cached
 const blob=await cached.blob(),from=+range[1],to=range[2]?Math.min(+range[2],blob.size-1):blob.size-1
 if(from>to)return new Response(null,{status:416})
 return new Response(blob.slice(from,to+1),{status:206,headers:{'Content-Range':'bytes '+from+'-'+to+'/'+blob.size,'Content-Type':blob.type,'Accept-Ranges':'bytes','Content-Length':to-from+1}})
 }
 return fetch(req)
}
self.addEventListener('fetch',e=>{
 const req=e.request,u=new URL(req.url)
 if(req.method!=='GET'||!req.url.startsWith(root)||u.searchParams.has('retry'))return
 const rel=u.pathname.slice(new URL(root).pathname.length)
 if(!fileList.includes(rel)&&!rel.startsWith('assets/fast/'))return
 if(req.mode==='navigate'||/\.(css|js)$/.test(rel)){
 e.respondWith(fetch(req).catch(()=>match(req,u)));return
 }
 if(rel.startsWith('assets/fast/')){
 e.respondWith((async()=>{const cache=await caches.open(pack),hit=await cache.match(req);if(hit)return hit
 const r=await fetch(req);if(r.status===200)try{await cache.put(req,r.clone())}catch{}return r})())
 }else e.respondWith(match(req,u))
})

