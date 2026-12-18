import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const js = readFileSync(new URL('../admin/painel-admin.js', import.meta.url), 'utf8');

test('cards têm editar pequeno ao lado de tamanho, código e estoque', () => {
  assert.equal((js.match(/quickEdit\('size'\)/g)||[]).length, 2);
  assert.equal((js.match(/quickEdit\('code'\)/g)||[]).length, 2);
  assert.equal((js.match(/quickEdit\('stock'\)/g)||[]).length, 2);
  assert.match(js, /data-quick-section=/);
  assert.match(js, /class="card-quick-edit" data-quick-section=/);
});

test('foto e nome do card não entram na edição; editar completo fica na engrenagem', () => {
  assert.doesNotMatch(js, /<a class="card-slide"/);
  assert.doesNotMatch(js, /<a class="product-name"/);
  assert.match(js, /<div class="card-slide" draggable="false">/);
  assert.match(js, /gearOptions=.*<a class="btn small" href=".*">Editar<\/a>/);
});

test('cada editar abre modal só da sua seção e salva pelo mesmo caminho', () => {
  assert.match(js, /const quickSectionBtn=event\.target\.closest\('\[data-quick-section\]'\);/);
  assert.match(js, /openQuickSection\(quickSectionBtn\.dataset\.quickId,quickSectionBtn\.dataset\.quickSection\)/);
  assert.match(js, /function openQuickSection\(id,section\)/);
  assert.match(js, /Tamanho e medidas/);
  assert.match(js, /measure\('width','Largura \(cm\)'\)/);
  assert.match(js, /name="sku"/);
  assert.match(js, /name="ean"/);
  assert.match(js, /name="stock"/);
  assert.match(js, /name="minimum"/);
  assert.match(js, /id="quicksectionform"/);
  assert.match(js, /backend\.saveListing\(draft\)/);
  assert.match(js, /Já existe outro anúncio com este código/);
  assert.match(js, /Ajustar estoque.*engrenagem do card/);
});
