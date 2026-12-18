import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const css=await readFile(new URL('../admin/painel-admin.css',import.meta.url),'utf8');
const js=await readFile(new URL('../admin/painel-admin.js',import.meta.url),'utf8');
test('card photo does not trap vertical page scroll',()=>{
 const track=css.match(/\.card-track\{[^}]+\}/)?.[0]||'';
 assert.match(track,/touch-action:pan-y/);
 assert.match(track,/overflow:hidden/);
 assert.doesNotMatch(track,/overflow-x:auto|scroll-snap|overscroll-behavior/);
 assert.match(css,/\.card-slide\{[^}]*-webkit-user-drag:none/);
});
test('horizontal swipe only when clearly lateral, click still edits',()=>{
 assert.match(js,/Math\.abs\(dx\)>Math\.abs\(dy\)\*1\.4\?'x':'y'/);
 assert.match(js,/if\(s\.lock==='y'\)\{cardSwipe=null;return;\}/);
 assert.match(js,/draggable="false"/);
 assert.match(js,/suppressClick/);
 assert.match(js,/function setCardPhoto\(track,index/);
});
