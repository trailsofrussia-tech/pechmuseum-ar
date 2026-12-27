// Each exercise is independent of WebGL. All illustrations are local.
const titles=['Ключ архива','Следы присутствия','Испытание глины','Восстановление печи','Обед из печи','Лабиринт тепла','Последний запас тепла','Клеймо мастера']
const hints=['Освойте три команды архива.','Найдите три участка и сравните две проекции.','Соберите смесь и испытайте образец.','Восстановите кладку по четырём проекциям.','Распределите блюда по мере остывания печи.','Поверните каналы, чтобы соединить топку и трубу.','Продержитесь шесть тактов с тремя порциями топлива.','Опознайте инструменты и оставьте свой оттиск.']
const shuffle=items=>{const a=items.slice();for(let i=a.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function save(canvas,name){
 const link=document.createElement('a');link.download=name+'.png';link.href=canvas.toDataURL();link.click()
}
export function souvenir(number,mark){
 const c=document.createElement('canvas');c.width=960;c.height=620;c.style.width='100%';c.setAttribute('role','img');c.setAttribute('aria-label',mark?'Кирпич с клеймом '+mark:'Свидетельство экспедиции '+number)
 const g=c.getContext('2d');g.fillStyle=mark?'#924934':'#191b20';g.fillRect(0,0,960,620)
 g.strokeStyle=g.fillStyle='#edc99c';g.lineWidth=2;g.strokeRect(26,26,908,568);g.textAlign='center'
 const line=(t,y,s)=>{g.font=s+'px "Science Gothic",sans-serif';g.fillText(t,480,y,820)}
 line('МУЗЕЙ ПЕЧИ    /    МУРОМ',95,27)
 if(mark){g.shadowColor='#461817';g.shadowOffsetY=8;line(mark,346,146);g.shadowOffsetY=0}
 else{line('Архив огня',250,84);line('Восстановлено 8 из 8 фрагментов',340,34)
 for(let i=0;i<8;i++){g.beginPath();g.arc(270+i*60,415,12,0,Math.PI*2);g.fill()}}
 line('Экспедиция № '+number,528,30)
 return [c,()=>save(c,mark?'Клеймо':'Архив огня')]
}
export function mission(root,index,number,finish){
 const el=(s)=>root.querySelector(s)
 const poster=id=>new URL('assets/posters/'+id+'.jpg',import.meta.url).href
 root.innerHTML='<small>Задание экспедиции</small><h2>'+titles[index]+'</h2><p>'+hints[index]+'</p><button class="begin">Начать исследование</button><div class="lab"></div><p class="result" role="status"></p><div class="more"></div>'
 const lab=el('.lab'),result=el('.result'),more=el('.more'),begin=el('.begin')
 function button(text,run,where=lab){const b=document.createElement('button');b.type='button';b.textContent=text;b.onclick=run;where.append(b);return b}
 const msg=t=>result.textContent=t
 let complete=false
 function win(t){msg(t);if(!complete){finish();complete=true}more.replaceChildren();button('Пройти ещё раз',start,more)}
 function page(t){msg('');lab.replaceChildren();let p=document.createElement('p');p.textContent=t;lab.append(p)}
 function quiz(rows,done){
 let k=0
 function ask(){
 const [question,yes,no,hint]=rows[k];page((k+1)+' / '+rows.length+'   '+question)
 for(const label of shuffle([yes,...no]))button(label,()=>{
 if(label!==yes){msg(hint);return}
 if(++k===rows.length)done();else ask()
 })}
 ask()
 }
 function archive(){quiz([
 ['Как рассмотреть объект с другой стороны?','Повернуть проекцию',['Открыть текст','Скрыть метки'],'Проведите пальцем по модели.'],
 ['Как узнать, что за деталь перед вами?','Нажать на метку',['Вернуть ракурс','Поставить запись на паузу'],'У каждого маркера есть своя заметка.'],
 ['Как продолжить без звука?','Читать текст',['Ускорить запись','Сменить ракурс'],'У аудиозаметок есть расшифровки.']
 ],()=>{page('Ключ принят');win('Вход открыт. Выберите любой раздел маршрута.')})}
 function cave(){
 page('Исследуйте три зоны схемы. Метки задания условны.')
 let map=document.createElement('div');map.className='cave';map.style.backgroundImage='url("'+poster('bruniquel-terrain-v2')+'")';lab.append(map)
 let seen=0
 ;[[36,32,'Видны обломки сталагмитов.'],[52,50,'Часть фрагментов образует кольца.'],[68,67,'На некоторых участках обнаружены следы огня.']].forEach(([x,y,h],i)=>{
 const b=button(i+1,()=>{b.disabled=true;msg(h);if(++seen===3)button('Сравнить с диорамой',()=>{
 page('Какое заключение подтверждает расположение фрагментов?')
 lab.insertAdjacentHTML('beforeend','<img alt="Диорама пещеры" src="'+poster('bruniquel-diorama-v1')+'">')
 button('Здесь точно было жилище',()=>msg('Назначение сооружений остаётся предметом исследования.'))
 button('Обломки укладывали намеренно',()=>{page('Гипотеза принята');win('Кольца из обломков указывают на работу людей. Для чего их сложили, пока неизвестно.')})
 })},map);b.style.left=x+'%';b.style.top=y+'%'})
 }
 function clay(){
 page('Учебная модель. Для пластичности подберите две доли связующего на долю наполнителя и одну меру воды. Это условная шкала.')
 lab.insertAdjacentHTML('beforeend','<div class="sample"></div>')
 ;['Глина','Песок','Вода'].forEach((t,i)=>{
 let l=document.createElement('label');l.innerHTML=t+' <output>3</output><input type="range" min="1" max="4" value="3">'
 l.oninput=e=>{l.querySelector('output').value=e.target.value;el('.sample').className='sample'};lab.append(l)})
 button('Испытать нагревом',()=>{
 const [a,b,c]=[...lab.querySelectorAll('input')].map(e=>+e.value)
 if(c!==1||a!==2*b){el('.sample').classList.add('crack');msg(c>1?'Слишком много воды. Уменьшите её долю.':a>2*b?'Образец треснул. Добавьте песок.':'Образец крошится. Увеличьте долю глины.');return}
 page('Теперь уплотните смесь тремя ударами песта.');lab.insertAdjacentHTML('beforeend','<div class="sample"></div>')
 let n=0;let hit=button('Ударить пестом · 0/3',()=>{navigator.vibrate?.(18);el('.sample').style.transform='scaleY('+(1-++n*.1)+')';hit.textContent='Ударить пестом · '+n+'/3';if(n===3){hit.disabled=true;win('Образец устойчив. Трамбовка помогает уплотнить глину.')}})
 })
 }
 function build(){
 const names=['Основание','Каменная засыпка','Форма свода','Стены и устье']
 const ids=['base','stone','vault','arch'];let k=0;page('Что появилось первым? Выбирайте проекции по порядку.')
 const grid=document.createElement('div');grid.className='parts';lab.append(grid)
 for(let i of shuffle([0,1,2,3])){
 const b=button(names[i],()=>{if(i!==k){msg('Проверьте, на что будет опираться эта часть.');return}
 b.disabled=true;b.append(' ✓');k++;msg('Верно · '+k+' / 4')
 if(k===4){const sel=document.querySelector('#stages-model-select');sel.value='arch';sel.dispatchEvent(new Event('change'));button('Проследить путь дыма',()=>quiz([['У курной печи нет трубы. Куда дым попадает сначала?','В избу, под потолок',['Сразу под пол','Сразу в трубу'],'Посмотрите на пространство над устьем.']],()=>{page('Устье → изба → дымовое отверстие');win('Печь восстановлена. В этой реконструкции дым выходит через отверстие в потолке.') }))}
 else {lab.querySelector('p').textContent='Что дальше?';let sel=document.querySelector('#stages-model-select');if(sel){sel.value=ids[k-1];sel.dispatchEvent(new Event('change'))}}
 },grid)
 b.insertAdjacentHTML('afterbegin','<img alt="" src="'+poster('stages-'+ids[i]+'-v1')+'">')}
 }
 function meal(){
 const dishes=[['Утка','roasted-duck',0],['Хлеб','rye-bread',0],['Пирог','berry-pie',1],['Щи','cabbage-soup',2],['Каша','barley-porridge',2]]
 let k=0
 function show(){let [t,id,s]=dishes[k];page((k+1)+' / 5 · '+t+'. '+['Нужен сильный жар для корочки.','Сильный жар для выпечки.','Берегите нежную начинку, выберите средний жар.','Оставьте щи томиться.','Каша дойдёт на остаточном тепле.'][k])
 lab.insertAdjacentHTML('beforeend','<img src="'+poster('food-'+id+'-v1')+'" alt="'+t+'">')
 ;['После топки','Когда жар спадёт','На остаточном тепле'].forEach((x,i)=>button(x,()=>{if(i!==s){msg(i<s?'Слишком жарко. Дайте печи остыть.':'Жара уже мало. Выберите более ранний этап.');return}
 if(++k<5)show();else{page('Обед готов');win('Так можно использовать тепло одной топки в несколько приёмов. Это один из возможных сценариев.')}}))}
 show()
 }

 function flue(){
 page('Вход снизу слева, выход сверху справа. Нажмите на плитку, чтобы повернуть канал. Соедините все шесть участков.')
 const target=[['┌','┐','┘','└'],['┐','┘','└','┌'],['│','─'],['│','─'],['└','┌','┐','┘'],['┘','└','┌','┐']]
 lab.insertAdjacentHTML('beforeend','<small style="text-align:right">Труба ↑</small><div class="pipes"></div><small>↑ Топка</small>')
 let state=[1,2,1,1,3,2],grid=el('.pipes')
 target.forEach((v,i)=>{
 const b=button('',()=>{state[i]=(state[i]+1)%v.length;describe();msg('');for(const tile of grid.children)tile.classList.remove('hot')},grid)
 function describe(){
 const char=v[state[i]]
 const points={'┌':'M50 100V50H100','┐':'M0 50H50V100','└':'M50 0V50H100','┘':'M0 50H50V0','│':'M50 0V100','─':'M0 50H100'}
 b.innerHTML='<svg viewBox="0 0 100 100" aria-hidden="true" preserveAspectRatio="none"><path fill="none" stroke="currentColor" stroke-width="9" stroke-linejoin="round" d="'+points[char]+'"/></svg>'
 b.setAttribute('aria-label','Канал '+(i+1)+' · '+({'┌':'вниз и вправо','┐':'вниз и влево','┘':'вверх и влево','└':'вверх и вправо','│':'вертикально','─':'горизонтально'})[char])}
 describe()})
 button('Проверить поток',()=>{
 let blocked=false
 for(const [k,i] of [3,0,1,4,5,2].entries()){
 blocked ||= state[i]!==0;let b=grid.children[i];b.style.transitionDelay=k*90+'ms';b.classList.toggle('hot',!blocked)}
 if(blocked){msg('Поток остановился. Проверьте первый тёмный участок от топки.');return}
 for(let b of grid.children)b.disabled=true
 win('Канал собран. На пути к трубе горячие газы отдают часть тепла стенкам печи.')
 button('Бонус · восстановить изразец',()=>{page('Соберите симметричный узор. Восстановите нижний ряд как отражение верхнего.')
 lab.insertAdjacentHTML('beforeend','<div class="tiles">◢ ◇ ◣</div>')
 let row='';for(let t of ['◤','◥','◇'])button(t,()=>{row+=t;msg(row);if(row.length===3){if(row==='◥◇◤'){page('◢ ◇ ◣　/　◥ ◇ ◤');win('Орнамент восстановлен.')}else{msg('Сравните левый и правый углы. Попробуйте ещё раз.');row=''}}})
 },more)
 })
 }
 function fuel(){
 page('Тепло должно оставаться в пределах 1–5 делений. Каждый ход отнимает 2, порция даёт 4. Учебная модель.')
 let heat=3,stock=3,n=0,history=[3]
 lab.insertAdjacentHTML('beforeend','<div class="levels"></div><output></output>')
 function draw(){el('.levels').innerHTML=history.map(t=>'<i style="height:'+Math.max(4,t*14)+'%"></i>').join('');el('output').textContent='Такт '+n+'/6 · тепло '+heat+' · запас '+stock}
 function turn(add){if(add&&!stock)return;stock-=add;heat+=4*add-2;history.push(heat);n++;draw()
 if(heat<1||heat>5||n===6){lab.querySelectorAll('button').forEach(b=>b.disabled=true)
 if(heat<1||heat>5){msg(heat<1?'Мастерская остыла.':'Условный предел превышен.');button('Начать заново',fuel);return}
 lab.insertAdjacentHTML('beforeend','<svg viewBox="0 0 280 90" role="img" aria-label="Условное остывание металла и кирпича"><path d="M5 8Q50 78 265 82" stroke="#f69967" fill="none" stroke-width="3"/><path d="M5 8Q155 14 265 52" stroke="#c7dce2" fill="none" stroke-width="3"/></svg>')
 win('Шесть тактов пройдены. В этой схеме тонкий металл (рыжая линия) остывает быстрее массивной кладки (светлая линия).')}}
 draw();button('Добавить порцию',()=>turn(1));button('Пропустить такт',()=>turn(0))
 }
 function stamp(){
 const tasks=[['wooden-mold','Придать кирпичу форму'],['metal-stamp','Оставить оттиск'],['damper','Закрыть устье']]
 let i=0
 function ask(){page('Выберите предмет, чтобы выполнить действие «'+tasks[i][1]+'».');let group=document.createElement('div');group.className='parts';lab.append(group)
 for(let [key] of shuffle(tasks)){const b=button('',()=>{if(key!==tasks[i][0])return msg('Рассмотрите форму предмета ещё раз.');if(++i<3)ask();else mark()},group)
 b.innerHTML='<img alt="" src="'+poster('ugol-pechnika-'+key+'-v1')+'">'+({'wooden-mold':'Форма','metal-stamp':'Клеймо',damper:'Заслонка'})[key]}}
 function mark(){page('Выберите знак мастера и сделайте оттиск.')
 for(let s of ['ЖП','МР','ОГ'])button(s,()=>{page('Ваш кирпич');let [c,download]=souvenir(number,s);lab.append(c);button('Сохранить кирпич',download);win('Инструменты опознаны. Клеймо мастера готово.')})}
 ask()
 }
 function start(){begin.hidden=true;more.replaceChildren();[archive,cave,clay,build,meal,flue,fuel,stamp][index]()}
 begin.onclick=start
}

