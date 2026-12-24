// Same isolated review toolbar and mounting sequence as the reference board-scenes.js.
import {initBoard} from './board.js';
const host=document.querySelector('#review');
const root=host.attachShadow({mode:'open'});
root.append(document.querySelector('template').content.cloneNode(true));
await Promise.all([...root.querySelectorAll('link')].map(link=>link.sheet||new Promise(resolve=>link.onload=link.onerror=resolve)));
initBoard(root);
