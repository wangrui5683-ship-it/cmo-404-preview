import {bindGestures} from './gestures.mjs';
// Adapted from parking-preview/dist/board.js (POI details workspace).
import {installPreviewMenu} from './poi-preview-menu.js';
import {finalFlow,cardsFor,buildSurface,mount,popupWidth} from './membership-states.js';
export function initBoard(root){
  const viewport = root.querySelector('#viewport'), canvas = root.querySelector('#canvas');
  const canvasSpace=root.querySelector('#canvas-space');
  // Old bookmarks keep their board, example and view in the final design.
  const url=new URL(location.href);
  const params=url.searchParams;
  if(params.has('flow') && params.get('flow')!==finalFlow){
    params.set('flow',finalFlow);
    history.replaceState(history.state,'',url);
  }
  const previewTab=root.querySelector('#exit'), boardTab=root.querySelector('#board-tab');
  const player=root.querySelector('#live-preview');
  installPreviewMenu([], {root,resolve(node,event){
    const f=node.closest('.example')?.querySelector('iframe');
    if(!f?.hit || !f.contentDocument || !f.contentWindow.renderReview)return;
    const rect=f.getBoundingClientRect();
    return f.hit((event.clientX-rect.left)/scale,(event.clientY-rect.top)/scale);
  }});
  const tools=document.createElement("div");
    tools.className = 'poi-state-tools';
    tools.hidden = true;
    tools.innerHTML = '<span>右键模块切换状态</span><button type="button" aria-haspopup="menu" aria-expanded="false"><svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="2.5" y="2.5" width="6" height="6" rx="1.3"/><rect x="11.5" y="2.5" width="6" height="6" rx="1.3"/><rect x="2.5" y="11.5" width="6" height="6" rx="1.3"/><rect x="11.5" y="11.5" width="6" height="6" rx="1.3"/></svg>模块状态<b hidden></b></button>';
    root.querySelector('.bar').append(tools);
    const toggle = tools.querySelector('button'), count = tools.querySelector('b');
    player.addEventListener('poi-state-status', ({detail}) => {
      tools.hidden = false;
      count.hidden = !detail.count;
      count.textContent = detail.count;
      toggle.setAttribute('aria-expanded', String(detail.open));
      if (detail.restoreFocus) toggle.focus({preventScroll:true});
    });
    toggle.onclick = () => player.contentDocument.dispatchEvent(new Event('poi-state-toggle'));
    root.addEventListener('pointerdown', event => {
      if (!tools.hidden && !toggle.contains(event.target)) {
        player.contentDocument?.dispatchEvent(new Event('poi-state-close'));
      }
    });
    player.addEventListener('poi-state-leave', () => { tools.hidden = true; });
  const levels = [.1,.15,.2,.25,1/3,.5,.75,1,1.25,1.5,2];
  let scale = 1/3, playing = null, selected = null;

  const barPlay=root.querySelector('#play-current');
  const rows=new Map(), cards=new Map();
  function select(card,highlight=true){
    selected?.removeAttribute('aria-current');
    selected=card;
    if(highlight)card.setAttribute('aria-current','true');
    barPlay.title='Play · '+card.info.title;
    barPlay.dataset.target=card.id;
  }
  let canvasInset=0,topInset=0,locked=null,align=null;
  function sizeScrollArea(){
    if(!canvas.offsetWidth||playing)return;
    const width=Math.ceil(canvas.offsetWidth*scale);
    const room=Math.max(viewport.clientWidth/2,48);
    canvasInset=Math.round(Math.max(0,(viewport.clientWidth-width)/2)+room);
    canvas.style.left=canvasInset+'px';
    canvasSpace.style.width=width+2*canvasInset+'px';
    // Allow a downward drag from the first row. Keep the last row visible
    // at the opposite limit, while still allowing a mobile deep link.
    const h=viewport.clientHeight;
    topInset=Math.round(h/2);
    const last=rows.get('mobile');
    const bottom=Math.max(topInset,h-(canvas.offsetHeight-last.offsetTop)*scale-18);
    canvas.style.top=topInset+'px';
    canvasSpace.style.height=Math.ceil(topInset+canvas.offsetHeight*scale+bottom)+'px';
  }
  function zoom(value,x=viewport.clientWidth/2,y=viewport.clientHeight/2) {
    const prev = scale, left = viewport.scrollLeft - canvasInset, top = viewport.scrollTop - topInset;
    scale = Math.min(2,Math.max(.1,value));
    canvas.style.setProperty('--s',scale);
    sizeScrollArea();
    viewport.scrollTo(canvasInset+(left+x)*scale/prev-x,topInset+(top+y)*scale/prev-y);
    root.querySelector('#scale').textContent = Math.round(scale*100)+'%';
    root.querySelector('#minus').disabled = scale<=.1;
    root.querySelector('#plus').disabled = scale>=2;
  }
  root.querySelector('#minus').onclick = () => zoom(levels.findLast(n=>n<scale-.001)??.1);
  root.querySelector('#plus').onclick = () => zoom(levels.find(n=>n>scale+.001)??2);
  function centerDemo(){
    if (!selected || !viewport.clientWidth) return;
    const row = selected.closest('.poi-board-row');
    const target = row && row.offsetWidth * scale <= viewport.clientWidth ? row : selected;
    const rect = target.getBoundingClientRect(), view = viewport.getBoundingClientRect();
    viewport.scrollLeft += rect.left + rect.width / 2 - view.left - viewport.clientWidth / 2;

  }
  function locate(target,top){
    const rect=target.getBoundingClientRect(),view=viewport.getBoundingClientRect();
    viewport.scrollLeft+=rect.left+rect.width/2-view.left-viewport.clientWidth/2;
    if(top!==null)viewport.scrollTop+=rect.top-view.top-top;
    lock();
  }
  function lock(){locked=[viewport.scrollLeft,viewport.scrollTop]}
  function fit(){
    zoom((viewport.clientWidth-48)/selected.offsetWidth);
    centerDemo();
    if(selected.info.kind==='desktop')viewport.scrollTop=topInset;
    else viewport.scrollTop+=selected.getBoundingClientRect().top-viewport.getBoundingClientRect().top-18;
    lock();
  }
  root.querySelector('#fit').onclick=fit;
  function boardCardAt(event){
    const card=event.target.closest('article.card');
    if(card?.info.kind==='module'&&!event.target.closest('header,.example'))return null;
    return card;
  }
  function pickBoardCard(card){
    if(card)select(card);
    else selected.removeAttribute('aria-current');
  }
  const resetHand=bindGestures({root,viewport,zoom,getScale:()=>scale,isPlaying:()=>playing,boardCardAt,pickBoardCard});
  function autoTarget(){
    if(playing||align)return;
    if(locked&&Math.abs(locked[0]-viewport.scrollLeft)<1&&Math.abs(locked[1]-viewport.scrollTop)<1)return;
    locked=null;
    const view=viewport.getBoundingClientRect();
    const x=view.left+viewport.clientWidth/2,y=view.top+Math.min(150,viewport.clientHeight/4);
    const modules=rows.get('module'),phones=rows.get('mobile');
    const row=phones.getBoundingClientRect().top<=y?phones:modules.getBoundingClientRect().top<=y?modules:rows.get('desktop');
    function distance(el){const r=el.getBoundingClientRect();return Math.abs(r.left+r.width/2-x)}
    const nearest=[...row.children].reduce((a,b)=>distance(a)<=distance(b)+1?a:b);
    if(nearest!==selected)select(nearest,selected.hasAttribute('aria-current'));
  }
  viewport.addEventListener('scroll',autoTarget,{passive:true});
  let saved;
  function play(card){
    if(playing||!card)return;
    resetHand();
    saved={left:viewport.scrollLeft-canvasInset,top:viewport.scrollTop-topInset,highlight:card!==selected||card.hasAttribute('aria-current')};
    select(card,saved.highlight);
    playing=card;tools.hidden=true;
    const info=card.info;
    player.title='页面预览 · '+info.title;
    player.toggleAttribute('data-mobile',info.kind==='mobile');
    player.toggleAttribute('data-module',info.kind==='module');
    player.style.setProperty('--minimum',Math.max(810,popupWidth)+'px');
    player.parentElement.classList.toggle('phone-preview',info.kind==='mobile');
    player.src='player.html?'+new URLSearchParams({player:1,flow:finalFlow,id:card.id});
    root.host.classList.add('playing');
    viewport.hidden=true;player.hidden=false;
    boardTab.removeAttribute('aria-current');previewTab.setAttribute('aria-current','page');
    player.focus({preventScroll:true});
  }
  function back(){
    if(!playing)return;
    player.removeAttribute('src');player.hidden=true;tools.hidden=true;
    root.host.classList.remove('playing');
    viewport.hidden=false;playing=null;
    previewTab.removeAttribute('aria-current');boardTab.setAttribute('aria-current','page');
    sizeScrollArea();viewport.scrollTo(saved.left+canvasInset,saved.top+topInset);lock();
    selected.querySelector('.play').focus({preventScroll:true});
  }
  player.addEventListener('return-to-board',back);
  barPlay.onclick=previewTab.onclick=()=>play(selected);
  boardTab.onclick=back;
  const observer=new IntersectionObserver(entries=>{
    for(const {target,isIntersecting} of entries){
      if(!isIntersecting)continue;
      observer.unobserve(target);
      mount(target,target.closest('article').info,false);
    }
  },{root:viewport,rootMargin:'300px'});
  for(const info of cardsFor()){
    if(!rows.has(info.kind)){
      const row=document.createElement('div');
      row.className='poi-board-row'+(info.kind==='mobile'?' phone-pages':'');
      row.dataset.row=info.kind;rows.set(info.kind,row);canvas.append(row);
    }
    const card=document.createElement('article');
    card.className='card';card.id=info.id;card.info=info;card.dataset.kind=info.kind;
    card.style.setProperty('--w',info.width+'px');
    const header=document.createElement('header');
    header.innerHTML='<h3></h3><button class="play" type="button"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2l10 6-10 6z"/></svg>Play</button>';
    header.querySelector('h3').textContent=info.heading||info.title;
    if(info.caption){
      const caption=document.createElement('span');
      caption.textContent=info.caption;
      header.firstChild.after(caption);
    }
    const btn=header.querySelector('button');
    btn.setAttribute('aria-label','Play · '+info.title);
    btn.onclick=()=>play(card);
    card.append(header,buildSurface(info));
    rows.get(info.kind).append(card);cards.set(info.id,card);
    card.querySelectorAll('iframe').forEach(f=>observer.observe(f));
  }
  function initial(){
    const id=params.get('preview'),example=params.get('example');
    const row=rows.get(id)||rows.get('desktop');
    const target=cards.get(id);
    // Respect the reference zoom limits even for a narrow window.

    if(!target){
      select(row.firstElementChild,false);
      zoom(Math.min(1,(viewport.clientWidth-48)/row.offsetWidth),0,0);
      locate(row,row===rows.get('desktop')?null:80);
      if(row===rows.get('desktop')){viewport.scrollTop=topInset;lock()}
      return;
    }
    select(target,false);
    const item=example&&[...target.querySelectorAll('[data-example]')].find(el=>el.dataset.example===example);
    if(item){
      zoom(Math.min(1,(viewport.clientWidth-48)/(target.id==='art'?480:target.offsetWidth),(viewport.clientHeight-50)/780),0,0);
      locate(item,42);
    }else fit();
  }
  align=initial;
  const manual=new AbortController();
  function release(){align=null;manual.abort()}
  for(const type of ['pointerdown','keydown','wheel','touchstart']){
    window.addEventListener(type,release,{capture:true,passive:true,signal:manual.signal});
  }
  const observerSize=new ResizeObserver(()=>{
    if(playing)return;
    const left=viewport.scrollLeft-canvasInset,top=viewport.scrollTop-topInset;
    sizeScrollArea();
    if(align)align();
    else if(Math.abs(viewport.scrollLeft-left-canvasInset)>1||Math.abs(viewport.scrollTop-top-topInset)>1){
      viewport.scrollTo(left+canvasInset,top+topInset);lock();
    }
  });
  observerSize.observe(canvas);observerSize.observe(viewport);
  initial();
  if(params.get('view')==='preview'){release();play(selected)}
}
