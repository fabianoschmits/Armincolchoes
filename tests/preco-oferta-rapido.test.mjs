import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const js = readFileSync(new URL('../admin/painel-admin.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../admin/painel-admin.css', import.meta.url), 'utf8');

test('editar pequeno ao lado do preço abre modal só de preço e oferta', () => {
  assert.match(js, /class="card-quick-edit" data-quick-price=/);
  assert.equal((js.match(/money\(p\.price\)\+quickPrice/g) || []).length, 2);
  assert.match(js, /function openQuickPrice\(id\)/);
  assert.match(js, /id="quickpriceform"/);
  assert.match(js, /Salvar preço e oferta/);
  assert.match(js, /backend\.saveListing\(draft\)/);
  assert.match(css, /\.card-quick-edit\{[^}]*font:500 10\.5px/);
});

test('preço anterior e oferta programada têm ícone com toast explicativo', () => {
  assert.match(js, /fieldHelpButton\('old','preço anterior'\)/);
  assert.match(js, /valor mais alto de antes da oferta/);
  assert.match(js, /mostra esse valor riscado/);
  assert.match(js, /Iniciar oferta programada/);
  assert.match(js, /fieldHelpButton\('offerStart','iniciar oferta programada'\)/);
  assert.match(js, /data-field-help/);
  assert.match(js, /showFieldHelp\(helpBtn\)/);
  assert.match(js, /field-help-toast/);
  assert.match(js, /closeFieldHelp\(\)/);
  assert.match(css, /\.field-help\{/);
});

test('parcelas no padrão do site 10x sem juros, bloqueado com Editar lateral', () => {
  assert.match(js, /Número de parcelas/);
  assert.match(js, /name="installments"[^>]*max="10"[^>]*value="10" readonly/);
  assert.match(js, /data-unlock-installments[^>]*>Editar<\/button>/);
  assert.match(js, /Padrão do site: 10x sem juros, bloqueado/);
  assert.doesNotMatch(js, /value="12" readonly/);
  assert.match(css, /\.installments-edit\{position:absolute;[^}]*right:6px/);
});

test('editor completo usa a mesma seção de preços e ofertas', () => {
  assert.match(js, /priceOfferFields\(current,'editor'\)/);
  assert.match(js, /priceOfferFields\(product,'quick'\)/);
});

test('toast de ajuda fica ao lado do ícone e fecha clicando fora', () => {
  assert.match(js, /rect\.right\+10/);
  assert.match(js, /!event\.target\.closest\('\.field-help-toast,\[data-field-help\]'\)/);
  assert.match(css, /\.field-help-toast\{position:fixed/);
});
