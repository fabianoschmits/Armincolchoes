import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const js = readFileSync(new URL('../admin/painel-admin.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../admin/painel-admin.css', import.meta.url), 'utf8');

test('ajuda contextual cobre páginas e modais dos vendedores', () => {
  assert.match(js, /function decorateHelpIcons\(root=document\)/);
  assert.match(js, /querySelectorAll\('label,\.admin-product \.stockline small'\)/);
  assert.doesNotMatch(js, /querySelectorAll\('label,legend,h1,h2,h3,summary,th,dt/);
  assert.match(js, /new MutationObserver/);
  assert.match(js, /scheduleHelpDecoration\(\)/);
  for (const key of [
    'code','ean','density','family','carousel','minimumStock','stockMovement',
    'unpublished','draft','archived','deleted','createCatalog','role','salesContact',
    'catalogValidity','deliveryRegion','freight','installmentsLimit','mainTheme',
    'celebrationTheme','tvMode','tvPhrases','statsContacts','auditLog'
  ]) assert.match(js, new RegExp(`\\b${key}:`), key);
});

test('ícone fica ao lado e toast fecha clicando fora', () => {
  assert.match(js, /button\.className='field-help'/);
  assert.match(js, /rect\.right\+10/);
  assert.match(js, /toast\.classList\.add\('left'\)/);
  assert.match(js, /toast\.classList\.add\('below'\)/);
  assert.match(js, /!event\.target\.closest\('\.field-help-toast,\[data-field-help\]'\)/);
  assert.match(js, /event\.stopPropagation\(\);showFieldHelp\(helpBtn\)/);
  assert.match(css, /\.field-help\{margin-left:6px/);
  assert.match(css, /\.field-help-toast\.left:after/);
});

test('não duplica ícone em rótulo aninhado', () => {
  assert.match(js, /closest\('#side,\.card-gear,\.field-help-toast,\[data-help-decorated\]'\)/);
  assert.match(js, /element\.querySelector\('\.field-help'\)/);
});

test('sem repetir na mesma página, sem títulos, só onde há ação', () => {
  // Uma explicação por tela/modal, contando também o ícone fixo no HTML.
  assert.match(js, /const scope=element\.closest\('dialog'\)\|\|document/);
  assert.match(js, /scope\.querySelectorAll\('\[data-field-help="'\+key\+'"\]'\)/);
  assert.match(js, /existing\.some\(icon=>scope!==document\|\|!icon\.closest\('dialog'\)\)/);
  // Só rótulo ligado a campo/opção acionável.
  assert.match(js, /element\.querySelector\('input,select,textarea'\)/);
  assert.match(js, /if\(!deletedCard&&!actionable\)return/);
  // Exceção: rodapé dos cards excluídos pode manter o ícone em cada card.
  assert.match(js, /const deletedCard=key==='deleted'&&element\.matches\('\.admin-product \.stockline small'\)/);
  assert.match(js, /if\(!deletedCard\)\{/);
  // Nenhum estilo de ícone em título.
  assert.doesNotMatch(css, /h1>\.field-help|h2>\.field-help|h3>\.field-help/);
});
