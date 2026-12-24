// One player, one set of temporary overrides. No state is written to the URL
// or shared with the board, another POI or the site's own controls.
export function installPreviewMenu(modules, board) {
  const frame = window.frameElement;
  const root = board?.root || document;
  const overrides = new Map();
  const menu = document.createElement('div');
  menu.id = 'poi-preview-menu';
  menu.lang = 'zh-CN';
  menu.hidden = true;
  menu.setAttribute('role','menu');
  (board?.root || document.body).append(menu);
  let hovered, active, anchor, returnFocus;
  const visible = node => node?.isConnected && node.getClientRects().length > 0;
  const blocked = () => [...root.querySelectorAll('dialog[open], [aria-modal="true"]:not([aria-hidden="true"])')].some(visible);
  const status = (restoreFocus=false) => frame?.dispatchEvent(new CustomEvent('poi-state-status', {
    detail:{count:overrides.size, open:!menu.hidden, restoreFocus}
  }));
  const label = item => item.items.find(([id]) => id === overrides.get(item))?.[1];

  function identify(node, event) {
    if (board) return board.resolve(node, event);
    if (!node || node.closest('input, textarea, select, [contenteditable], dialog, #poi-preview-menu')) return;
    // Prefer a nested module (e.g. the map inside the gallery).
    let hit;
    for (const mod of modules) {
      const target = mod.target();
      if (target?.contains(node) && (!hit || hit.target().contains(target))) hit = mod;
    }
    return hit;
  }
  function highlight(item) {
    const next = item?.target();
    if (hovered === next) return;
    hovered?.removeAttribute('data-preview-hover');
    hovered = next;
    hovered?.setAttribute('data-preview-hover','');
  }
  function close(restore=false) {
    highlight(null);
    if (menu.hidden) return;
    menu.hidden = true;
    menu.replaceChildren();
    active = null;
    if (restore && returnFocus?.isConnected) returnFocus.focus({preventScroll:true});
    status(restore && anchor.toolbar);
  }
  function apply(item,id,fromMenu=true) {
    const target = item.target();
    const rect = target?.getBoundingClientRect();
    const jump = !visible(target) || rect.bottom < 40 || rect.top > innerHeight - 60;
    const y = window.scrollY;
    close();
    item.apply(id);
    if (item.transient) return;
    if (id === 'default') overrides.delete(item);
    else overrides.set(item,id);
    status();
    if (board) return;
    const next = item.target();
    if (!visible(next)) return;
    // Keep a local switch in place, including when an editor takes focus.
    // The toolbar also lets a reviewer reveal a normally absent module.
    const top = next.getBoundingClientRect().top;
    if (jump || next.getBoundingClientRect().bottom < 40 || (fromMenu && anchor.toolbar && (top < -40 || top > innerHeight * .55))) {
      window.scrollBy({top:top - 36, behavior:'instant'});
    } else if (window.scrollY !== y) {
      window.scrollTo({top:y, behavior:'instant'});
    }
  }
  function reset() {
    close();
    for (const mod of overrides.keys()) mod.apply('default');
    overrides.clear();
    status();
  }
  function element(tag, parent, text) {
    const el = document.createElement(tag);
    if (text) el.textContent = text;
    parent.append(el);
    return el;
  }
  function row(parent, title, detail, cb, checked) {
    const button = element('button',parent);
    button.type = 'button';
    button.tabIndex = -1;
    button.setAttribute('role',checked === undefined ? 'menuitem' : 'menuitemradio');
    if (checked !== undefined) button.setAttribute('aria-checked',String(checked));
    element('span',button,title);
    if (detail) element('small',button,detail);
    button.onclick = cb;
    return button;
  }
  function open(item,point) {
    if (blocked()) return;
    if (point) {
      anchor = point;
      returnFocus = point.toolbar ? null : root.activeElement;
    }
    active = item;
    highlight(item);
    menu.replaceChildren();
    menu.hidden = false;
    const title = item ? item.title : '模块状态';
    menu.setAttribute('aria-label',title);
    const head = element('header',menu);
    element('strong',head,title);
    element('small',head,item ? item.items.length+' 种示例' : '选择模块');
    const list = element('div',menu);
    if (item) {
      const selected = overrides.get(item) || 'default';
      if (!item.transient) {
        row(list,'原始状态',null,() => apply(item,'default'),selected === 'default');
      }
      for (const [id,name,note] of item.items) {
        const button = row(list,name,note,() => apply(item,id),item.transient ? undefined : id === selected);
        button.dataset.state = id;
      }
    } else {
      for (const mod of modules) {
        const note = label(mod) || (!visible(mod.target()) ? '当前隐藏' : '');
        const button = row(list,mod.title,note,() => open(mod));
        button.dataset.module = mod.key;
        button.setAttribute('aria-haspopup','menu');
        button.classList.toggle('changed',overrides.has(mod));
      }
    }
    if (!board && (item || overrides.size)) {
      const foot = element('footer',menu);
      if (item) row(foot,'全部模块',null,() => open(null)).className = 'all-modules';
      if (overrides.size) row(foot,'全部还原',null,reset);
    }
    const {offsetWidth:w,offsetHeight:h} = menu;
    const x = anchor.toolbar ? innerWidth-w-18 : anchor.x+8+w > innerWidth-10 ? anchor.x-w-8 : anchor.x+8;
    menu.style.left = Math.max(8,Math.min(x,innerWidth-w-8))+'px';
    menu.style.top = Math.max(8,Math.min(anchor.y+6,innerHeight-h-8))+'px';
    const selected = list.querySelector('[aria-checked="true"]') || list.firstElementChild;
    selected.focus({preventScroll:true});
    list.scrollTop = Math.max(0,selected.offsetTop-list.clientHeight/2);
    status();
  }

  root.addEventListener(board ? 'pointermove' : 'pointerover', e => {
    if (e.pointerType === 'mouse' && menu.hidden && !e.buttons) highlight(identify(e.target,e));
  });
  document.documentElement.addEventListener('pointerleave', () => { if (menu.hidden) highlight(null); });
  root.addEventListener('contextmenu', e => {
    if (menu.contains(e.target)) { e.preventDefault(); return; }
    const item = identify(e.target,e);
    if (!item || e.altKey || blocked()) return close();
    e.preventDefault();
    e.stopPropagation();
    open(item,{x:e.clientX,y:e.clientY});
  },true);
  root.addEventListener('pointerdown',e => {
    if (!menu.contains(e.target)) close();
  },true);
  root.addEventListener('keydown',e => {
    if (menu.hidden) {
      if (e.key !== 'ContextMenu' && !(e.shiftKey && e.key === 'F10')) return;
      const item = identify(e.target,e);
      if (!item || blocked()) return;
      const {left,bottom} = e.target.getBoundingClientRect();
      e.preventDefault();
      open(item,{x:left,y:bottom});
      return;
    }
    if (e.key === 'Tab') return close(true);
    if (!['Escape','ArrowDown','ArrowUp','ArrowLeft','ArrowRight','Home','End'].includes(e.key)) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.key === 'Escape') return close(true);
    if (e.key === 'ArrowLeft') return active && !board ? open(null) : close(true);
    if (e.key === 'ArrowRight') return !active && root.activeElement.closest('[data-module]')?.click();
    const buttons = [...menu.querySelectorAll('button')];
    const i = buttons.indexOf(root.activeElement);
    const next = e.key==='Home' ? 0 : e.key==='End' ? buttons.length-1 : (i+(e.key==='ArrowUp'?-1:1)+buttons.length)%buttons.length;
    buttons[next].focus({preventScroll:true});
    buttons[next].scrollIntoView({block:'nearest',behavior:'instant'});
  },true);
  root.addEventListener('scroll', e => { if (!menu.contains(e.target)) close(); },true);
  window.addEventListener('resize', () => close());
  root.addEventListener('poi-state-close',() => close());
  root.addEventListener('poi-state-toggle',() => menu.hidden ? open(null,{toolbar:true,y:2}) : close());
  window.addEventListener('pagehide',() => frame?.dispatchEvent(new Event('poi-state-leave')));
  status();
  if (board) return {forget(items) {
    if (items?.includes(active)) close();
    items?.forEach(item=>overrides.delete(item));
  }};
  const byKey = new Map(modules.map(item => [item.key,item]));
  return {
    openFor:(item,x,y) => open(item,{x,y}),
    selected:key => overrides.get(byKey.get(key)),
    select:(key,id) => apply(byKey.get(key),id,false)
  };
}
