// Pointer capture, Space hand and wheel rules from the reference board.
export function bindGestures({root,viewport,zoom,getScale,isPlaying,boardCardAt,pickBoardCard,window=globalThis.window,document=window.document}){
  viewport.addEventListener('wheel',e=>{
    if(isPlaying())return;
    if(e.shiftKey && !e.ctrlKey && !e.metaKey && !e.deltaX && e.deltaY){
      e.preventDefault();
      viewport.scrollLeft += e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? viewport.clientWidth : 1);
      return;
    }
    if(!(e.ctrlKey||e.metaKey))return;
    e.preventDefault();zoom(getScale()*Math.exp(-e.deltaY*.008),e.clientX-viewport.getBoundingClientRect().left,e.clientY-viewport.getBoundingClientRect().top);
  },{passive:false});

  let drag=null;
  const boardDialog = document;
  function resetHand() {
    delete viewport.dataset.hand;
    if (drag && viewport.hasPointerCapture(drag.id)) viewport.releasePointerCapture(drag.id);
    drag=null;
    delete viewport.dataset.dragging;
  }
  boardDialog.addEventListener('keydown',event=>{
    if (isPlaying() || event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return;
    const direction = {ArrowUp:-1,ArrowDown:1,PageUp:-1,PageDown:1}[event.code];
    if (!direction && event.code!=='Space') return;
    const target = event.composedPath()[0];
    if (target.isContentEditable || target.closest('input,textarea,select,[role="menu"]') || !root.querySelector('#poi-preview-menu').hidden) return;
    event.preventDefault();
    if (direction) {
      const step = event.code.startsWith('Page') ? Math.round(viewport.clientHeight*.9) : 48;
      viewport.scrollTop += direction*step;
      return;
    }
    viewport.dataset.hand='';
  },true);
  window.addEventListener('keyup',event=>{
    if (event.code==='Space') delete viewport.dataset.hand;
  },true);
  window.addEventListener('blur',resetHand);
  viewport.addEventListener('pointerdown',event=>{
    if(isPlaying() || event.pointerType!=='mouse' || event.button!==0)return;
    const hand=viewport.hasAttribute('data-hand');
    if(!hand&&event.target.closest('button,summary,select,input,textarea,[contenteditable]'))return;
    if(hand){
      event.preventDefault();
      viewport.dataset.dragging='';
    }
    drag={id:event.pointerId,x:event.clientX,y:event.clientY,left:viewport.scrollLeft,top:viewport.scrollTop,card:hand ? null : boardCardAt(event)};
    viewport.setPointerCapture(event.pointerId);
  });
  viewport.addEventListener('pointermove',event=>{
    if(!drag||event.pointerId!==drag.id)return;
    const dx=event.clientX-drag.x,dy=event.clientY-drag.y;
    if(Math.max(Math.abs(dx),Math.abs(dy))>4)viewport.dataset.dragging='';
    if(viewport.hasAttribute('data-dragging'))viewport.scrollTo(drag.left-dx,drag.top-dy);
  });
  viewport.addEventListener('pointerup',event=>{
    if(drag && drag.id===event.pointerId && !viewport.hasAttribute('data-dragging'))pickBoardCard(drag.card,event);
  });
  viewport.addEventListener('lostpointercapture',()=>{drag=null;delete viewport.dataset.dragging});
  return resetHand;
}
