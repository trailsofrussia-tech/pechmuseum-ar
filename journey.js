import {mission,souvenir} from './missions.js?v=42'
// Independent switches. Keep stored progress and the original activities available.
export const FEATURES=Object.freeze({games:false,settings:false})
const by=id=>document.getElementById(id)
const store=new Map()
function read(key,def=null){try{return JSON.parse(localStorage.getItem(key))??store.get(key)??def}catch{return store.get(key)??def}}
function write(key,val){store.set(key,val);try{localStorage.setItem(key,JSON.stringify(val))}catch{}}
function insert(target,position,html){target.insertAdjacentHTML(position,html)}
const standalone=window.self===window.top
const params=new URLSearchParams(location.search)
const museum='https://pechmuseum.ru'
const api=location.hostname.endsWith('github.io')?null:new URL('/route-api',location.origin)
const parentGuide=window.parent!==window
function send(type,data){if(parentGuide)parent.postMessage({type:'pech-ar:'+type,...data},museum)}
const selected=params.get('ticket')||new URLSearchParams(location.hash.slice(1)).get('ticket')
const ticket=/^[a-f0-9]{32}$/.test(selected||'')?selected:read('pech:ticket')
if(ticket)write('pech:ticket',ticket)
const browser=read('pech:browser')||crypto.randomUUID()
write('pech:browser',browser)
const id=ticket||browser,number=read('pech:card:'+id)||crypto.randomUUID().slice(0,8).toUpperCase();write('pech:card:'+id,number)
const key='guide42:'+id+':' + (params.get('via')==='test'?'test:':'')
const source=['qr','nfc','test'].includes(params.get('via'))?params.get('via'):read(key+'via',ticket?'qr':'web')
write(key+'via',source)
const methodNames={audio:'Аудиозапись',model:'Исследование 3D',text:'Чтение',game:'Задание',scan:'Сканирование'}
const queueKey=key+'queue'
let syncing=false
async function flush(){
 if(syncing||!api)return
 const batch=read(queueKey,[]).slice(0,50)
 if(!batch.length)return
 syncing=true
 try{
 const response=await fetch(api,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id,batch}),signal:AbortSignal.timeout(9000)})
 if(!response.ok){if(response.status===403)by("cache42").textContent="Билет не подтверждён сервером. Прогресс хранится на этом устройстве.";return}
 const report=await response.json()
 const sent=new Set(batch.map(b=>b.eventId));write(queueKey,read(queueKey,[]).filter(b=>!sent.has(b.eventId)))
 for(const row of report.records)if(!read(key+row.zone))write(key+row.zone,row)
 window.dispatchEvent(new Event('route-sync'))
 }catch{}finally{syncing=false}
}
function record(action,zone,reason='',value=0){
 const e={action,zone,reason,value:Math.round(value)||0,source,time:Date.now(),eventId:crypto.randomUUID()}
 if(api){const q=read(queueKey,[]);q.push(e);write(queueKey,q);flush()}
 if(source!=='test')send('metric',{action,zone,reason,value:e.value,source})
}
if(api){addEventListener('online',flush);setInterval(flush,5000)}
export function createJourney(zones,go,insignia,durations){
 const nav=document.querySelector('.zone-navigation'),feedback=document.querySelector('.visitor-feedback')
 insert(nav,'afterend','<section id="journey"><button id="route-map" aria-expanded="false" aria-controls="passport43"><span class="journal-name">Журнал экспедитора</span><strong id="score"></strong><span id="journal-rank"></span><span id="dots" aria-hidden="true"></span><span aria-hidden="true" class="chevron">⌄</span></button><section hidden id="passport43" aria-label="Журнал экспедитора"></section><button id="challenge">К заданию ↓</button><details id="settings42"><summary>Настройки</summary><label><input id="lite42" type="checkbox"> Только изображения</label><p>Без 3D и AR. Задания и тексты остаются доступны.</p><button id="offline42">Сохранить маршрут без 3D</button><p id="cache42" role="status"></p></details></section>')
 insert(feedback,'beforebegin','<section class="quest" id="quest"></section><section id="route-end"><p id="award" role="status"></p><button id="continue42"></button><div id="diploma"></div></section>')
 by('settings42').hidden=!FEATURES.settings
 by('challenge').hidden=by('quest').hidden=by('award').hidden=by('diploma').hidden=!FEATURES.games
 document.body.classList.toggle('reading-route',!FEATURES.games)
 modes()
 const audio=by('exhibit-audio'),note=by('audio-note'),box=by('quest'),score=by('score')
 let z,index,activeMs,lastAction,kinds,paragraphs,reading,startTime,lastRead,restored=false,played=[],completed=false,visited=new Set()
 const done=zone=>read(key+zone.id)
 const count=()=>zones.filter(done).length
 const top=()=>{by('main').scrollIntoView({block:'start',behavior:'instant'});send('top',{})}
 
 const next=()=>zones.slice(index+1).concat(zones.slice(0,index+1)).find(x=>!done(x)&&x.id!==z.id)
 function refresh(){
 if(!z)return
 const n=count(),hit=done(z)
 score.textContent=n+' / 8'
 drawPassport(n)
 if(!FEATURES.games){
   by('continue42').textContent='Далее · '+zones[(index+1)%zones.length].title+' →'
   return
 }
 const fallback=index===0?'Прослушайте вступление, прочитайте текст или пройдите задание.':'Выполните задание или изучите раздел в удобном формате.'
 by('award').textContent=hit?'✓ Фрагмент восстановлен · '+(methodNames[hit.reason]||'Экспедиция'):fallback
 const target=next()
 by('continue42').hidden=!target&&!!hit
 by('continue42').textContent=target?'Далее · '+target.title+' →':'Вернуться к заданию ↑'
 const diploma=by('diploma')
 if(n===8&&!diploma.children.length){
 diploma.innerHTML='<h2>Архив восстановлен</h2><p>Экспедитор, восемь фрагментов снова вместе. От камней очага до клейма мастера вы проследили, как люди учились сохранять тепло. Какая печь запомнилась вам больше всего?</p><button id="listenEnd">Озвучить финал</button>'
 narrate(by('listenEnd'),diploma.querySelector('p').textContent)
 const [c,save]=souvenir(number);diploma.append(c)
 insert(diploma,'beforeend','<button id="save42">Сохранить свидетельство</button>');by('save42').onclick=save
 if(navigator.share){insert(diploma,'beforeend','<button id="share42">Поделиться</button>');by('share42').onclick=()=>c.toBlob(blob=>{const files=[new File([blob],'archive.png',{type:'image/png'})];navigator.share(navigator.canShare?.({files})?{files}:{title:'Архив огня',url:museum+'/zhivaya-pech-ar?scene=archive-fire'}).catch(()=>{})})}
 }
 }
 function qualify(reason,value){
 if(done(z))return
 write(key+z.id,{zone:z.id,reason,value,time:Date.now()})
 record('section_qualified',z.id,reason,value);refresh()
 if(count()===8)record('expedition_complete',z.id)
 }
 if(FEATURES.games)insert(by('route-end'),'afterbegin','<details class="rules42"><summary>Как получить фрагмент?</summary><p>Достаточно одного способа. Завершите задание, прослушайте 90% записи или изучите 80% текста за 30 секунд и дольше. В 3D исследуйте объект 20 секунд, например вращайте его и открывайте метки. В белой печи можно найти все пять узлов сканера.</p><p>Каждый из восьми разделов учитывается один раз. В конце вас ждёт свидетельство.</p></details>')
 const passport=by('passport43'),trigger=by('route-map')
 const ranks=[[0,'Новобранец'],[1,'Наблюдатель'],[3,'Исследователь'],[5,'Экспедитор'],[8,'Хранитель архива']]
 const emblem='<svg viewBox="0 0 100 100" width="72" height="72" fill="none" stroke="currentColor" aria-hidden="true"><circle cx="50" cy="50" r="44" stroke-dasharray="1 4.12" stroke-width="4"/><path d="M50 11 84 30V70L50 89 16 70V30Z M50 15V22 M50 78V85 M18 50H25 M75 50H82"/><path fill="currentColor" stroke="none" fill-rule="evenodd" d="M48 23C55 43 23 48 36 66Q50 81 64 66Q76 56 63 39Q64 49 58 51Q62 34 48 23 M50 49Q52 55 56 60A7 7 0 1 1 44 60Z"/></svg>'
 // Opening a stop never counts as a qualified visit.
 function stopStatus(zone,i){
   const entry=done(zone)
   if(entry)return '✓ '+({audio:'Прослушано',model:'Изучено в 3D',text:'Прочитано',scan:'Просканировано',game:'Изучено'}[entry.reason]||'Изучено')
   const percent=read(key+'heard:'+zone.id,0)
   if(percent>0)return 'Аудио · '+percent+'%'
   if(i===index)return 'Сейчас здесь'
   return read(key+'opened:'+zone.id)?'Открыто':'Не открыто'
 }
 function listenInfo(){
   const latest=read(key+'latestPlay57','')
   const info=zones.map((x,i)=>{
     const elapsed=read(key+'played:'+x.id,[]).reduce((s,[a,b])=>s+Math.max(0,b-a),0)
     const duration=durations[i],resume=read(key+'resume:'+x.id,0)
     return {zone:x,seconds:elapsed>=duration*.99?0:Math.max(0,duration-elapsed),resume:resume>1&&resume<duration-1?resume:0}
   })
   const seconds=Math.round(info.reduce((s,x)=>s+x.seconds,0))
   const unfinished=info.filter(x=>x.resume&&x.seconds)
   const target=unfinished.find(x=>x.zone.id===latest)||unfinished.find(x=>x.zone===z)||unfinished[0]||
     info.find(x=>!done(x.zone))||info.find(x=>x.seconds)
   return {seconds,target}
 }
 function listening(){
   const {seconds,target}=listenInfo()
   const stamp=sec=>Math.floor(sec/60)+':'+String(Math.floor(sec%60)).padStart(2,'0')
   const writeLine=(selector,value)=>{
    const el=passport.querySelector(selector)
    if(el&&el.textContent!==value)el.textContent=value
   }
   writeLine('.remaining57',seconds?'Осталось слушать · '+stamp(seconds):'Все записи прослушаны')
   writeLine('.resume57 span',target?'Продолжить экспедицию':'Вернуться в архив')
   writeLine('.resume57 small',target?target.zone.title+(target.resume?' · с '+stamp(target.resume):'')+' →':'Архив огня →')
 }


 function drawPassport(n){
   const [,title]=ranks.filter(([v])=>v<=n).pop()
   const nextRank=ranks.find(([v])=>v>n)
   const left=nextRank?nextRank[0]-n:0
   by('journal-rank').textContent=title
   trigger.setAttribute('aria-label','Журнал экспедитора. '+title+'. Изучено '+n+' из 8. Сейчас здесь — '+z.title)
   by('dots').innerHTML=zones.map((x,i)=>'<i class="'+(done(x)?'achieved ':'')+(i===index?'here':'')+'"></i>').join('')
   document.querySelectorAll('[data-scene]').forEach(a=>a.classList.toggle('achieved',!!read(key+a.dataset.scene)))
   if(!passport.children.length){
     passport.innerHTML='<header>'+emblem+'<div><small>ЭКСПЕДИЦИЯ № <span></span></small><h2></h2></div></header>'+
       '<p class="next-stage"></p><p class="remaining57"></p><button class="resume57" type="button"><span></span><small></small></button><nav class="stamps" aria-label="Разделы выставки">'+zones.map((x,i)=>
       '<button type="button" data-stop="'+i+'"><span class="stop-id">'+insignia(i)+'<span>'+x.number+'</span></span><span class="stop-title">'+x.title+'</span><small></small></button>').join('')+
       '</nav><button type="button" class="leave">Свернуть журнал ↑</button>'
     passport.querySelector('header span').textContent=number
   }
   passport.querySelector('h2').textContent=title
   passport.querySelector('.next-stage').textContent=nextRank?
     'До звания «'+nextRank[1]+'» '+(left===1?'остался один раздел.':'осталось '+left+' раздела.'):
     'Все восемь разделов изучены. Архив огня восстановлен.'
   passport.querySelectorAll('[data-stop]').forEach((b,i)=>{
     const x=zones[i]
     b.classList.toggle('collected',!!done(x))
     if(i===index)b.setAttribute('aria-current','page')
     else b.removeAttribute('aria-current')
     b.querySelector('small').textContent=stopStatus(x,i)
   })
   listening()
   const leave=passport.querySelector('.leave')
   leave.textContent=FEATURES.games&&n===8?'Открыть свидетельство':'Свернуть журнал ↑'
 }


 const setJournal=open=>{
   passport.hidden=!open
   trigger.setAttribute('aria-expanded',String(open))
   if(open)by('settings42').open=false
 }
 document.body.classList.add('expedition-journal')
 setJournal(sessionOpen())
 function sessionOpen(){try{return sessionStorage.getItem('pech:journal')==='open'}catch{return false}}
 trigger.onclick=()=>{
   if(passport.hidden)drawPassport(count())
   setJournal(passport.hidden)
   try{sessionStorage.setItem('pech:journal',passport.hidden?'closed':'open')}catch{}
 }
 passport.onclick=e=>{
   const button=e.target.closest('button')
   if(!button||!button.matches('[data-stop],.leave,.resume57'))return
   if(button.matches('.resume57')){
    const next=listenInfo().target
    trigger.click()
    const to=next?.zone||zones[0]
    if(z!==to)go(to.id)
    top()
    by('audio-guide-toggle').focus({preventScroll:true})
    if(next?.resume&&audio.paused)by('audio-guide-toggle').click()
    return
   }
   trigger.click()
   trigger.focus({preventScroll:true})
   if(button.dataset.stop!==undefined){go(zones[+button.dataset.stop].id);top()}
   else if(FEATURES.games&&count()===8)by('diploma').scrollIntoView()
   else trigger.scrollIntoView({block:'nearest'})
 }
 by('journey').addEventListener('keydown',e=>{if(e.key==='Escape'&&!passport.hidden){trigger.click();trigger.focus()}})

 by('challenge').onclick=()=>box.scrollIntoView({block:'start'})
 by('continue42').onclick=()=>{let target=FEATURES.games?next():zones[(index+1)%zones.length];if(target){go(target.id);top()}else box.scrollIntoView()}
 addEventListener('storage',refresh);addEventListener('route-sync',refresh)
 by('zone-select').addEventListener('change',top)
 document.addEventListener('click',e=>{if(e.target.closest('[data-scene]'))requestAnimationFrame(top)})
 function narrate(button,text){
 if(!window.speechSynthesis){button.hidden=true;return}
 const label=button.textContent
 button.onclick=()=>{speechSynthesis.cancel();if(button.dataset.talking){delete button.dataset.talking;button.textContent=label;return}
 audio.pause();let u=new SpeechSynthesisUtterance(text);u.lang='ru-RU';button.dataset.talking='1';button.textContent='Остановить чтение'
 u.onend=u.onerror=()=>{delete button.dataset.talking;button.textContent=label};speechSynthesis.speak(u)}
 }
 function sync(zone){
 if(zone.id===z?.id)return
 if(z)sample()
 window.speechSynthesis?.cancel()
 feedback.open=false;write(key+'opened:'+zone.id,true)
 z=zone;index=zones.indexOf(z);activeMs=reading=lastAction=0;kinds=new Set();paragraphs=new Set();startTime=performance.now();lastRead=performance.now()
 restored=completed=false;played=read(key+'played:'+z.id,[])
 by('dock42').hidden=true
 by('extra42')?.remove()
 if(['kurnaya','ugol-pechnika'].includes(z.id)){
 const words=index===3?['Экспедитор, посмотрите на пространство между устьем печи и потолком. У курной печи нет трубы, соединённой с топкой. Во время топки дым поднимается в избу и собирается наверху.','В доме Елизарова сохранились следы отверстия в потолке. Через него дым мог выходить наружу. При восстановлении дома музейным специалистам пришлось искать подсказки в других постройках.','Рассмотрите полки вдоль стен. А теперь спуститесь к четырём проекциям. Попробуйте определить, что появилось раньше — каменная засыпка или форма свода.']:['Экспедитор, перед вами две печи. Сравните их очертания. В разрезе можно проследить, куда уходит дым и каким путём тепло передаётся кирпичу.','Теперь откройте коллекцию инструментов. Деревянная форма задаёт очертания будущего кирпича. Клеймо оставляет на нём знак. Заслонка пригодится уже после кладки.','Представьте, что ваш кирпич нашли через сто лет. Какой знак помог бы узнать, кто его сделал? В мастерской ниже можно оставить оттиск и сохранить его на память.']
 if(!FEATURES.games&&index===7)words[2]='Представьте, что ваш кирпич нашли через сто лет. Какой знак помог бы узнать, кто его сделал?'
 insert(by('guide-head'),'beforeend','<div id="extra42"><details><summary>Текст</summary>'+words.map(w=>'<p>'+w+'</p>').join('')+'</details></div>')
 }
 if(FEATURES.games)mission(box,index,number,()=>{record('game_complete',z.id);qualify('game',1)})
 if(!visited.size)record('guide_start',z.id)
 changedModel=false;visited.add(z.id);record('section_open',z.id);refresh()
 }
 addEventListener('scan-complete',()=>{if(z.id==='belaya')qualify('scan',5)})
 // The union of played ranges survives pauses, reloads and backwards seeks.
 function sample(){
 if(!z||!restored||!Number.isFinite(audio.duration)||audio.duration<=0)return
 let all=played.slice()
 for(let i=0;i<audio.played.length;i++)all.push([audio.played.start(i),audio.played.end(i)])
 played=[]
 for(let pair of all.sort((a,b)=>a[0]-b[0])){
 let prev=played.at(-1);if(prev&&pair[0]<=prev[1])prev[1]=Math.max(prev[1],pair[1]);else played.push(pair.slice())}
 write(key+'played:'+z.id,played)
 const ratio=played.reduce((s,[a,b])=>s+b-a,0)/audio.duration
 let quarter=Math.floor(ratio*4)
 if(quarter>lastQuarter){lastQuarter=quarter;record('audio_progress',z.id,'',quarter*25)}
 const percent=Math.min(100,Math.floor(ratio*100))
 if(percent>0&&read(key+'heard:'+z.id,0)!==percent&&!done(z)){
   write(key+'heard:'+z.id,percent)
   if(!passport.hidden)passport.querySelector('[data-stop="'+index+'"] small').textContent=stopStatus(z,index)
 }
 if(ratio>=.9)qualify('audio',ratio*100)
 if(ratio>=.99&&!completed){completed=true;record('audio_complete',z.id,'',ratio*100)}
 write(key+'resume:'+z.id,audio.ended?0:audio.currentTime)
 if(!passport.hidden)listening()
 }
 audio.addEventListener('loadedmetadata',()=>{let t=read(key+'resume:'+z.id,0);if(!restored&&t>1&&t<audio.duration-1)audio.currentTime=t;restored=true})
 let lastQuarter=0
 audio.addEventListener('emptied',()=>{lastQuarter=0})
 audio.addEventListener('pause',()=>{if(restored&&!audio.ended&&audio.currentTime>0)record('audio_pause',z.id,'',audio.currentTime)})
 audio.addEventListener('timeupdate',sample);audio.addEventListener('ended',sample)
 audio.addEventListener('playing',()=>{
 if(z)write(key+'latestPlay57',z.id)
 const conn=navigator.connection
 if(conn&&!conn.saveData&&conn.effectiveType==='4g'&&conn.downlink>=5&&!read('pech:lite',false)&&!read('pech:hq',false)){
 const f=['kamenka-mobile-v1','glinobitnaya-mobile-v1','kurnaya-mobile-v2','belaya-folk-fabric-v2','gollandka-mobile-v1','burzhuyka-mobile-v1','ugol-pechnika-mobile-v1'][index]
 const from=z
 setTimeout(()=>{if(f&&from===z&&!audio.paused&&!document.hidden&&!document.querySelector('model-viewer[src]:not([loaded])')){
 const hint=document.createElement('link');hint.rel='prefetch';hint.href=new URL('assets/fast/'+f+'.glb',import.meta.url);document.head.append(hint)
 }},10000)}
 window.speechSynthesis?.cancel();if(!audio.dataset.started){record('audio_start',z.id);audio.dataset.started='1'}})
 audio.addEventListener('emptied',()=>delete audio.dataset.started)
 insert(document.body,'beforeend','<aside id="dock42" hidden><button aria-label="Назад на 10 секунд">−10</button><button aria-label="Вперёд на 10 секунд">+10</button><button aria-label="Скорость воспроизведения">1×</button></aside>')
 const dock=by('dock42'),[back,forward,rate]=dock.querySelectorAll('button')
 by('audio-track-controls').append(dock)
 back.onclick=()=>audio.currentTime=Math.max(0,audio.currentTime-10)
 forward.onclick=()=>audio.currentTime=Math.min(audio.duration,audio.currentTime+10)
 const rates=[1,1.25,1.5,2,.75]
 rate.onclick=()=>{audio.playbackRate=rates[(rates.indexOf(audio.playbackRate)+1)%rates.length];audio.defaultPlaybackRate=audio.playbackRate;rate.textContent=audio.playbackRate+'×'}
 let start=0,end=innerHeight
 addEventListener('message',e=>{if(e.source===parent&&e.origin===museum&&e.data?.type==='pech-ar:viewport'){start=e.data.start;end=e.data.end;}})
 function visible(e){
 if(!e?.getClientRects().length||document.hidden)return false
 let r=e.getBoundingClientRect(),a=parentGuide?start:0,b=parentGuide?end:innerHeight
 return Math.min(r.bottom,b)-Math.max(r.top,a)>=Math.min(80,r.height*.5)}
 function action(kind,v){
 if(!v?.loaded||!visible(v))return
 kinds.add(kind);lastAction=performance.now()
 }
 const cameras=new WeakMap(),loads=new WeakMap()
 const watch=new MutationObserver(changes=>{for(let m of changes){if(m.target.localName==='model-viewer'&&m.target.hasAttribute('src'))loads.set(m.target,performance.now())}})
 watch.observe(document.body,{subtree:true,attributes:true,attributeFilter:['src']})
 let changedModel=false
 document.addEventListener('change',e=>{if(e.target.matches('.glina-model-select')&&e.target.closest('section')?.getClientRects().length)changedModel=true},true)
 document.addEventListener('camera-change',e=>{
 let v=e.target;if(e.detail?.source!=='user-interaction'||!v.getCameraOrbit)return
 let o=v.getCameraOrbit(),p=cameras.get(v);cameras.set(v,o)
 if(p&&Math.abs(o.radius-p.radius)>.001)action('zoom',v)
 if(p&&Math.abs(o.theta-p.theta)+Math.abs(o.phi-p.phi)>.001)action('rotate',v)
 },true)
 document.addEventListener('click',e=>{const pin=e.target.closest('.exhibit-hotspot')
 if(pin&&e.isTrusted){action('pin-'+pin.slot,pin.closest('model-viewer'));record('hotspot_open',z.id)}
 },true)
 document.addEventListener('ar-status',e=>{if(e.detail?.status==='session-started')record('ar_start',z.id)},true)
 document.addEventListener('load',e=>{if(e.target.localName==='model-viewer'&&e.target.loaded){record('model_loaded',z.id,'',performance.now()-(loads.get(e.target)??startTime));if(changedModel&&e.target.id!=='viewer'){action('switch',e.target);changedModel=false}cameras.set(e.target,e.target.getCameraOrbit())}},true)
 document.addEventListener('error',e=>{if(e.target.localName==='model-viewer')record('model_error',z.id)},true)
 setInterval(()=>{
 if(!z)return
 let now=performance.now(),dt=Math.min(500,now-lastRead);lastRead=now
 if(lastAction&&now-lastAction<3000&&[...document.querySelectorAll('model-viewer')].some(v=>v.loaded&&visible(v)))activeMs+=dt
 if(activeMs>=20000&&kinds.size>=2)qualify('model',activeMs/1000)
 const ps=[...document.querySelectorAll('#audio-note > p')].filter(p=>p.getClientRects().length)
 let seen=false
 ps.forEach((p,i)=>{if(visible(p)){paragraphs.add(i);seen=true}})
 if(seen)reading+=dt
 if(ps.length&&reading>=30000&&paragraphs.size>=ps.length*.8)qualify('text',reading/1000)
 dock.hidden=!audio.getAttribute('src')||!Number.isFinite(audio.duration)||audio.ended||!!document.querySelector('dialog[open]')||!!audio.error
 if(!dock.hidden){
 const texts=[...note.querySelectorAll(':scope > p')]
 if(!note.hidden&&texts.length){
 let remaining=audio.currentTime/audio.duration*texts.reduce((n,p)=>n+p.textContent.length,0)
 for(const p of texts){const current=remaining>=0&&remaining<p.textContent.length;p.classList.toggle('reading42',current);remaining-=p.textContent.length}
 }
 }
 },300)
 return {sync,sample}
}


export function preview42(view,url){
 const jpg=new URL('assets/posters/'+url.split('/').pop().split('?')[0].replace('.glb','.jpg'),import.meta.url).href
 view.style.setProperty('--still','url("'+jpg+'")')
 if(read('pech:lite',false)){view.setAttribute('poster',jpg);view.setAttribute('aria-label','Изображение · '+(view.alt||'экспонат'));return true}
 view.removeAttribute('poster');return false
}
function modes(){
 document.body.classList.toggle('lite42',read('pech:lite',false))
}
export function fastURL(url){
 if(!url.endsWith('.glb')||read('pech:hq',false))return url
 return new URL('assets/fast/'+url.split('/').pop(),import.meta.url).href
}

