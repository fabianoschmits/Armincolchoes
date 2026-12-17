import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const panel = await readFile(new URL('../admin/painel-admin.js', import.meta.url), 'utf8');

test('confirmacao de papel nao chama operation aninhada', () => {
  // O handler do confirmform ja envolve pending.run em operation(); se o
  // salvamento chamasse operation() de novo, mutationBusy faria retornar
  // na hora e a promocao a admin nunca chegaria a API.
  assert.match(panel, /run:async isActive=>\{await save\(isActive\);\}/);
  assert.match(panel, /if\(confirmedIsActive\)await task\(confirmedIsActive\);/);
  assert.doesNotMatch(panel, /run:async\(\)=>\{dialog\.close\(\);await save\(\);\}/);
});

test('confirmacao de nome repetido nao chama operation aninhada', () => {
  assert.match(panel, /run:async isActive=>\{await create\(isActive\);\}/);
  assert.doesNotMatch(panel, /run:async\(\)=>\{dialog\.close\(\);await create\(\);\}/);
});
