export const FOOD_MODELS = [
  {id:'baked-onions',title:'Запечённый лук'},
  {id:'barley-porridge',title:'Перловая каша'},
  {id:'berry-pie',title:'Ягодный пирог'},
  {id:'cabbage-soup',title:'Щи в глиняном горшке'},
  {id:'pot-porridge',title:'Каша в глиняном горшке'},
  {id:'roast-meat',title:'Жаркое в горшке'},
  {id:'pork-knuckle',title:'Запечённая свиная рулька'},
  {id:'roasted-duck',title:'Запечённая утка'},
  {id:'rye-bread',title:'Ржаной хлеб'},
];

// Short exhibit narratives, not facsimile recipes for a specific period or region.
const RECIPES={
  'baked-onions':[
    'Лук, соль, конопляное или льняное масло.',
    'Целые луковицы в шелухе укладывали в глиняную посуду.',
    'Оставляли в печи, пока сердцевина не становилась мягкой.',
    'Снимали шелуху, солили и поливали маслом.'],
  'barley-porridge':[
    'Перловая крупа, вода, соль, сливочное масло.',
    'Крупу промывали и замачивали с вечера.',
    'Утром заливали свежей водой, солили и ставили горшок в печь.',
    'Когда вода впитывалась, добавляли масло и оставляли кашу упревать под крышкой.'],
  'berry-pie':[
    'Ржаная мука, простокваша, соль, брусника, мёд.',
    'Из муки, простокваши и соли замешивали тесто и тонко раскатывали.',
    'Рассыпали ягоды по лепёшке, а края защипывали складками.',
    'Пекли на горячем поду. К готовому пирогу подавали мёд.'],
  'cabbage-soup':[
    'Квашеная капуста, говядина, лук, масло, мука, перец, соль, вода.',
    'Мясо заливали водой и варили бульон, снимая пену.',
    'Капусту рубили, прогревали с луком в масле и заправляли мукой.',
    'Заливали бульоном, перчили, солили и томили в печи до мягкости.'],
  'pot-porridge':[
    'Гречневая крупа, вода, соль, топлёное масло.',
    'Крупу перебирали и слегка подсушивали.',
    'Всыпали в горшок чуть больше чем до половины. Клали масло и соль.',
    'Заливали кипятком вровень с крупой. Накрывали горшок и ставили в горячую печь.'],
  'roast-meat':[
    'Говядина, шпик, лук, морковь, перец, соль, вино, вода.',
    'На дно горшка клали ломтики шпика, лук, морковь и перец.',
    'Сверху укладывали посоленную говядину и подливали немного вина.',
    'Тушили на слабом жару. Понемногу подливали воду и поворачивали мясо, чтобы оно зарумянилось.'],
  'pork-knuckle':[
    'Свиная голяшка, лук, чеснок, соль, вода.',
    'Голяшку натирали солью и чесноком.',
    'Клали на нарезанный лук, подливали воду и долго томили под крышкой.',
    'Когда мясо легко отходило от кости, крышку снимали и давали коже подрумяниться.'],
  'roasted-duck':[
    'Утка, соль, мука, бульон, тёртая сухая булка.',
    'Утку солили и слегка присыпали мукой.',
    'Укладывали в жаровню, подливали несколько ложек бульона и ставили в печь.',
    'Поливали утку её собственным соком. Для корочки посыпали хлебными крошками.'],
  'rye-bread':[
    'Ржаная мука, хлебная закваска, вода, соль.',
    'С вечера разводили закваску тёплой водой, подмешивали муку и оставляли в квашне.',
    'Утром добавляли соль и остальную муку. Вымешивали тесто, формовали каравай и давали ему подняться.',
    'Под выметали. Каравай с лопаты сажали прямо на горячие кирпичи и пекли на убывающем жару.']
};

export function createFoodCollection({createCollection,...options}) {
  const collection=createCollection({...options,zone:'belaya',prefix:'food',title:'Что готовили в печи',eyebrow:'04 / Еда из печи',models:FOOD_MODELS,assetDirectory:'assets/food-collection',filePrefix:'food',orbit:'30deg 58deg 118%',after:document.querySelector('.doll-description')});
  const select=document.querySelector('#food-model-select'),panel=document.querySelector('.food-viewer-panel');
  panel.querySelector('model-viewer').setAttribute('max-camera-orbit','auto 170deg 165%');
  const pair=document.createElement('div'),recipe=document.createElement('section');
  pair.className='food-pair';
  panel.before(pair);
  pair.append(panel,recipe);
  recipe.className='recipe-card';
  recipe.setAttribute('aria-label','Рецепт выбранного блюда');
  recipe.tabIndex=0;
  recipe.innerHTML='<h3>Ингредиенты</h3><p></p><h3>Как готовили</h3><ol></ol>';
  const note=document.createElement('small');
  note.className='recipe-note';
  note.textContent='Рецепты восстановлены в общих чертах. В каждой местности готовили по-своему.';
  pair.after(note);
  function showRecipe(){
    const [ingredients,...steps]=RECIPES[select.value];
    recipe.setAttribute('aria-label','Рецепт. '+FOOD_MODELS.find(m=>m.id===select.value).title);
    recipe.querySelector('p').textContent=ingredients;
    recipe.querySelector('ol').replaceChildren(...steps.map(step=>{
      const li=document.createElement('li');li.textContent=step;return li;
    }));
    recipe.scrollTop=0;
  }
  select.addEventListener('change',showRecipe);
  showRecipe();
  return collection;
}
