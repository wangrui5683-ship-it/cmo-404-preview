// Page names follow Amanda’s Page selector. Traffic has its own Section selector.
export const finalFlow='standard';
export const popupWidth=816;
const scenes=[
 ['routes',[['saved','Account Portal'],['blog','Blog'],['general','Other pages']]],
 ['stop',[['stop','Truck Stops']]],
 ['wash',[['wash','Truck Wash']],'stop'],
 ['tires',[['tires','Truck Tires']],'stop'],
 ['traffic',[['traffic','Traffic'],['traffic511','511'],['cameras','Cameras']]],
 ['fuel',[['fuel','Fuel']]],
 ['toll',[['toll','Tolls']]],
 ['park',[['park','Parking']]],
 ['dispatch',[['dispatch','Dispatch']]]
];
export const groups=scenes.map(([key,pages,artKey=key])=>{
 const names=pages.map(([,name])=>name);
 const title=key==='traffic'?names[0]:names.join(' / ');
 const note=key==='traffic'?names.slice(1).join(' / '):key==='dispatch'?'仅手动演示':'';
 return [key,title,pages,note,artKey];
});
const offerStates={trial:'7 天免费试用',plans:'已登录',guest:'访客'};
// These pages reuse Dispatch for fleet accounts only. Keep them out of the page switcher.
const fleetNote='Truck Stops / Traffic（仅限 Free · My Drivers 车队账户）';
function pagesFor(pages,offer){
 return offer==='guest'?pages.filter(([id])=>id!=='saved'):pages;
}
function offerLabels(key,offer){
 const [,title,pages]=groups.find(([id])=>id===key);
 const heading=key==='routes'?pagesFor(pages,offer).map(([,name])=>name).join(' / '):title;
 return {heading,annotation:key==='dispatch'&&offer!=='guest'?fleetNote:''};
}
function renderHeading(caption,index,title,annotation){
 caption.textContent=String(index+1).padStart(2,'0')+'　'+title;
 if(annotation){
  const hint=document.createElement('small');
  hint.textContent='　'+annotation;
  caption.append(hint);
 }
}
// Distinct popup copy can share a single example in the illustration gallery.
function illustrationExamples(){
 const illustrations=new Map();
 for(const [,label,,,artKey] of groups){
  const shared=illustrations.get(artKey);
  if(shared)shared.label+=' / '+label;
  else illustrations.set(artKey,{id:artKey,key:artKey,label,offer:'trial',art:true});
 }
 return [...illustrations.values()];
}
export const offers=Object.entries(offerStates).map(([id,state])=>[id,id==='trial'?state:'See Plans · '+state]);
export function cardsFor(){
 const flow=finalFlow;
 const result=[];
 for(const kind of ['desktop','module','mobile']){
  for(const [key,title,,note] of groups){
   const id=kind==='module'?key:kind+'-'+key;
   const width=kind==='mobile'?390:kind==='desktop'?1920:popupWidth+96;
   const name=kind==='mobile'?'Mobile':kind==='desktop'?'Desktop':'组件状态';
   const size=kind==='mobile'?'390 × 844':kind==='desktop'?'1920 × 1080':'';
   let caption=[name,size,note].filter(Boolean).join(' · ');
   if(key==='dispatch'&&kind!=='module'){
    caption+=kind==='mobile'?'\n'+fleetNote:'　'+fleetNote;
   }
   const examples=kind==='module'?offers.map(([offer,label])=>{
    const {heading,annotation}=offerLabels(key,offer);
    return {id:offer,label,key,offer,heading:heading+' · '+offerStates[offer],annotation};
   }):[{key,offer:'trial'}];
   result.push({id,kind,key,width,title:name+' · '+title,heading:title,caption,examples,flow});
  }
  if(kind==='module')result.push({id:'art',kind,flow,width:1360,title:'组件状态 · 循环插图',
   examples:illustrationExamples()});
 }
 return result;
}
export function buildSurface(card,player=false){
 const surface=document.createElement('div');
 surface.className='surface '+card.kind;
 card.examples.forEach((example,i)=>{
  const box=document.createElement('div');
  box.className='example';
  const title=example.heading||example.label||card.title;
  if(example.id){
   box.dataset.example=example.id;
   const caption=document.createElement('h4');
   renderHeading(caption,i,title,example.annotation);
   box.append(caption);
  }
  const frame=document.createElement('iframe');
  if(example.art)frame.dataset.art="";
  frame.title=title;
  frame.width=card.kind==='desktop'?1920:card.kind==='mobile'?390:popupWidth;
  frame.height=card.kind==='desktop'?1080:card.kind==='mobile'?844:420;
  frame.tabIndex=player?0:-1;
  const q=new URLSearchParams({[player?'player':'artboard']:1,scene:example.key,offer:example.offer,kind:example.art?'art':card.kind});
  frame.dataset.src='scene-'+card.flow+'.html?'+q;
  box.append(frame);surface.append(box);
 });
 return surface;
}
const templates=new Map();
export function mount(frame,card,player,onReady){
 if(frame.hasAttribute('src'))return;
 const example=card.examples.find(e=>e.id===frame.parentElement.dataset.example);
 const [,,pages]=groups.find(([key])=>key===example.key);
 const state={offer:example.offer,page:pages[0][0],motion:'loop'};
 const target=()=>frame;
 const modules=[];
 function syncLabels(){
  const {heading,annotation}=offerLabels(example.key,state.offer);
  const title=heading+' · '+offerStates[state.offer];
  const caption=frame.parentElement.querySelector('h4');
  if(caption){
   renderHeading(caption,card.examples.indexOf(example),title,annotation);
   frame.title=title;
  }else{
   const header=frame.closest('article')?.querySelector('header');
   frame.title=card.title.replace(card.heading,heading);
   if(!header)return;
   header.querySelector('h3').textContent=heading;
   header.querySelector('.play').setAttribute('aria-label','Play · '+frame.title);
   const detail=header.querySelector('span');
   const base=card.caption.split(fleetNote)[0].trimEnd();
   detail.textContent=[base,state.offer===example.offer?'':offerStates[state.offer]].filter(Boolean).join(' · ')
    +(annotation?(card.kind==='mobile'?'\n':'　')+annotation:'');
  }
 }
 function render(change){
  // Preserve the selected signed-in page so restoring the offer restores it too.
  const available=pagesFor(pages,state.offer);
  const page=available.some(([id])=>id===state.page)?state.page:available[0][0];
  frame.contentWindow.renderReview({...state,page},change);
 }
 function register(name,label,items,initial){
  modules.push({key:(example.id||card.id)+'-'+name,name,target,
   get title(){
    const prefix=example.art?example.label:example.id?offers.find(([id])=>id===state.offer)[1]:'';
    return prefix?prefix+' · '+label:label;
   },
   get items(){return name==='page'?pagesFor(items,state.offer):items},
   apply(id){
   state[name]=id==='default'?initial:id;
   if(name==='offer')syncLabels();
   render(name);
  }});
 }
 if(!example.art)register('offer','按钮文案',offers,state.offer);
 register('motion','插图动效',[['loop','循环播放'],['once','播放一次'],['still','静态结果']],state.motion);
 if(card.kind!=='module'&&pages.length>1)register('page','页面场景',pages,state.page);
 frame.modules=modules;
 frame.addEventListener('reopen-offer',()=>render());
 frame.hit=(x,y)=>{
  const node=frame.contentDocument?.elementFromPoint(x,y);
  if(!node||node.closest('input,textarea,select,[contenteditable],dialog:not(#modal)'))return;
  const name=node.closest('.demo')?'motion':node.closest('.copy')?'offer':'page';
  return modules.find(m=>m.name===name)||modules[0];
 };
 frame.onload=()=>{
  if(!frame.isConnected)return;
  const win=frame.contentWindow,doc=frame.contentDocument;
  if(!doc||!win.renderReview)return;
  render();
  if(card.kind==='mobile'){
   // The iframe is the phone viewport. Its sheet adapts inside it.
   onReady?.(frame);
   return;
  }
  const modal=doc.querySelector('#modal');
  function measure(){
   if(!modal.open)return;
   const full=Math.ceil(modal.getBoundingClientRect().height);
   const height=card.kind==='module'?(example.art?doc.querySelector('.demo').offsetHeight:full):
    Math.max(1080,full,doc.querySelector('main').getBoundingClientRect().bottom);
   if(player&&card.kind==='desktop')frame.style.minHeight=full+'px';
   else frame.style.height=Math.ceil(height)+'px';
  }
  const resize=new ResizeObserver(measure);
  resize.observe(modal);resize.observe(doc.querySelector('main'));
  doc.fonts.ready.then(measure);measure();
  onReady?.(frame);
 };
 // All boards share the same template bytes but get their own DOM and state.
 if(player)frame.src=frame.dataset.src;
 else {
  const file=frame.dataset.src.split('?')[0];
  if(!templates.has(file))templates.set(file,fetch(file,{cache:'no-cache'}).then(res=>{
   if(!res.ok)throw Error(file+' '+res.status);
   return res.text();
  }));
  templates.get(file).then(html=>{
   if(frame.isConnected)frame.srcdoc=html;
  }).catch(()=>{frame.src=frame.dataset.src});
 }
}
