import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { paymentPlanLabel, paymentTermsLabel, effectiveInstallments } from '../scripts/payment-plan.mjs';
import { validateStoreSettings } from '../admin/commercial-model.js';

test('parcelamento nunca passa de 10x sem juros, mesmo com teto antigo 12', () => {
  assert.equal(effectiveInstallments({}, 12), 10);
  assert.match(paymentPlanLabel({ price: 1000 }, 12), /ou 10x de R\$\s100,00 sem juros/);
  assert.equal(paymentTermsLabel(12), 'até 10x sem juros');
  assert.equal(paymentTermsLabel(6), 'até 6x sem juros');
  assert.throws(() => validateStoreSettings({ max_installments: 11 }));
  assert.equal(validateStoreSettings({ max_installments: 10 }).max_installments, 10);
});

test('login mostra Entrando, desabilita envio e erro de credenciais fica visivel', async () => {
  const js = await readFile(new URL('../admin/painel-admin.js', import.meta.url), 'utf8');
  assert.match(js, /data-login-submit/);
  assert.match(js, /Entrando… conferindo suas credenciais/);
  assert.match(js, /login-spinner/);
  assert.match(js, /Credenciais erradas: nome ou senha incorretos/);
  assert.doesNotMatch(js, /const button = form\.querySelector\('button'\);/);
});

test('frases da TV recolhidas: so a primeira, expandir mostra todas sem perder ocultas', async () => {
  const js = await readFile(new URL('../admin/commercial.js', import.meta.url), 'utf8');
  assert.match(js, /tvMessagesExpanded\?tvMessages:tvMessages\.slice\(0,1\)/);
  assert.match(js, /tv-messages-toggle/);
  assert.match(js, /edited\.concat\(tvMessages\.slice\(edited\.length\)\)/);
  assert.match(js, /Parcelamento sem juros — máximo de parcelas \(até 10x\)/);
});
