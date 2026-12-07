import test from 'node:test';
import assert from 'node:assert/strict';
import { createPageSelection } from '../admin/selection.js';

test('individual selection updates the page checkbox without selecting hidden products', () => {
  const selection = createPageSelection();
  selection.setContext('anuncios:1', ['a', 'b']);
  selection.toggle('a', true);
  selection.toggle('hidden', true);
  assert.deepEqual(selection.snapshot(), { ids: ['a'], count: 1, checked: false, indeterminate: true });
});

test('select all selects only unique IDs on the current page and can clear them', () => {
  const selection = createPageSelection();
  selection.setContext('anuncios:1', ['a', 'b', 'a']);
  selection.togglePage(true);
  assert.deepEqual(selection.snapshot(), { ids: ['a', 'b'], count: 2, checked: true, indeterminate: false });
  selection.togglePage(false);
  assert.deepEqual(selection.snapshot(), { ids: [], count: 0, checked: false, indeterminate: false });
});

test('changing page, filter or route clears selection instead of keeping invisible targets', () => {
  for (const next of ['anuncios:2', 'anuncios:1:marca=Herval', 'estoque:1']) {
    const selection = createPageSelection();
    selection.setContext('anuncios:1', ['a', 'b']);
    selection.togglePage(true);
    assert.equal(selection.snapshot().count, 2);
    selection.setContext(next, ['a', 'b']);
    assert.equal(selection.snapshot().count, 0, next);
  }
});

test('refreshing the same page removes targets that are no longer visible', () => {
  const selection = createPageSelection();
  selection.setContext('anuncios:1', ['a', 'b']);
  selection.togglePage(true);
  selection.setContext('anuncios:1', ['b']);
  assert.deepEqual(selection.snapshot().ids, ['b']);
});

test('opening or cancelling confirmation does not mutate products or selection', () => {
  const products = [{ id: 'a', name: 'Colchão A' }, { id: 'b', name: 'Colchão B' }];
  const selection = createPageSelection();
  selection.setContext('anuncios:1', ['a', 'b']);
  selection.toggle('b', true);
  const confirmation = selection.confirmation(products);
  assert.deepEqual(confirmation, [{ id: 'b', name: 'Colchão B' }]);
  confirmation[0].name = 'Changed outside';
  confirmation.length = 0;
  assert.deepEqual(products, [{ id: 'a', name: 'Colchão A' }, { id: 'b', name: 'Colchão B' }]);
  assert.deepEqual(selection.snapshot().ids, ['b']);
});

test('only IDs acknowledged as deleted are removed from selection', () => {
  const selection = createPageSelection();
  selection.setContext('anuncios:1', ['a', 'b']);
  selection.togglePage(true);
  selection.remove(['a']);
  assert.deepEqual(selection.snapshot().ids, ['b']);
});

test('empty pages never report select all as checked and snapshots cannot change selection', () => {
  const selection = createPageSelection();
  selection.setContext('empty', []);
  selection.togglePage(true);
  assert.equal(selection.snapshot().checked, false);
  selection.setContext('anuncios:1', ['a']);
  selection.toggle('a', true);
  selection.snapshot().ids.push('hidden');
  assert.deepEqual(selection.snapshot().ids, ['a']);
});
