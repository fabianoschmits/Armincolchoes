import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {mobileViewportHtml} from '../scripts/mobile-viewport.mjs';
for(const page of ['index','painel'])test(page+' permits manual zoom and prevents iOS field auto-zoom without changing original content',async()=>{
 const original=await readFile(new URL('../site/'+page+'.html',import.meta.url),'utf8');
 const html=mobileViewportHtml(original);
 assert.match(html,/name="viewport" content="width=device-width,initial-scale=1"/);
 assert.equal((html.match(/name="viewport"/g)||[]).length,1);
 assert.doesNotMatch(html,/maximum-scale|minimum-scale|user-scalable=no|touch-action:pan-x pan-y/);
 assert.match(html,/@media[^}]+input,select,textarea,\[contenteditable\][^}]+font-size:max\(16px,1rem\)!important/);
 assert.equal(html.slice(html.indexOf('<body>')),original.slice(original.indexOf('<body>')));
 assert.equal(mobileViewportHtml(html),html);
});
