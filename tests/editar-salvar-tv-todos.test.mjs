import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const commercial=await readFile(new URL('../admin/commercial.js',import.meta.url),'utf8');
const painel=await readFile(new URL('../admin/painel-admin.js',import.meta.url),'utf8');
const css=await readFile(new URL('../admin/painel-admin.css',import.meta.url),'utf8');
const tv=await readFile(new URL('../site/tv.html',import.meta.url),'utf8');
const migration=await readFile(new URL('../supabase/migrations/20261217000800_tv_todos_produtos.sql',import.meta.url),'utf8');
test('Editar nao seleciona campo automaticamente',()=>{
  assert.doesNotMatch(commercial,/data-settings-fields\] input.*focus/);
  assert.doesNotMatch(painel,/form\.elements\.fullName\?\.focus/);
});
test('Editar/Salvar fixos embaixo',()=>{
  assert.match(css,/\.settings-actions\{position:sticky;bottom:0/);
  assert.match(css,/\.editor-actionbar\{top:auto;bottom:0/);
});
test('TV Todos os produtos do site aleatorio',()=>{
  assert.match(commercial,/\['todos-produtos','Todos os produtos do site'\]/);
  assert.match(tv,/tv_mode==='todos-produtos'/);
  assert.match(tv,/normalize\(rows,true\)/);
  assert.match(tv,/Math\.random\(\)\*\(i\+1\)/);
  assert.match(migration,/todos-produtos/);
});
