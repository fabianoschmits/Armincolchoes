// Fonte única do parcelamento divulgado (decisão do Fabiano: 10x sem juros
// em todo o site e na TV). Parcelas legadas gravadas no anúncio
// (installments/interest_free, ex.: 5x/9x do cadastro antigo) NÃO reduzem o
// divulgado; só o teto da loja (Configurações: max_installments) pode
// reduzir. Sem configuração, vale o padrão de 10x sem juros.
// Funções puras e serializáveis: são injetadas na vitrine, na TV e no
// checkout do WhatsApp, e importadas pelo SEO.
export const DEFAULT_INSTALLMENTS = 10;

export function effectiveInstallments(product, storeMax) {
  const fromStore = Number(storeMax);
  return Number.isInteger(fromStore) && fromStore >= 1
    ? Math.min(fromStore, DEFAULT_INSTALLMENTS) : DEFAULT_INSTALLMENTS;
}

export function interestFree(product) {
  return true;
}

export function paymentPlanLabel(product, storeMax) {
  const price = Number(product?.price);
  if (!product || product.available === false || product.priceOnRequest || !Number.isFinite(price) || price <= 1) return '';
  const count = effectiveInstallments(product, storeMax);
  const value = (price / count).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  return 'ou ' + count + 'x de ' + value + ' sem juros';
}

// Texto geral da loja (ajuda, checkout, FAQ): teto divulgado sem produto.
export function paymentTermsLabel(storeMax) {
  const fromStore = Number(storeMax);
  const limit = Number.isInteger(fromStore) && fromStore >= 1
    ? Math.min(fromStore, DEFAULT_INSTALLMENTS) : DEFAULT_INSTALLMENTS;
  return 'até ' + limit + 'x sem juros';
}

// Carrinho do WhatsApp: vale o parcelamento da loja (10x sem juros).
export function cartPaymentLabel(items, storeMax) {
  const priced = (items || []).map((item) => item?.product).filter((p) => p && Number(p.price) > 1 && !p.priceOnRequest);
  if (!priced.length) return 'Cartão — condições a combinar com o vendedor';
  const count = Math.min(...priced.map((p) => effectiveInstallments(p, storeMax)));
  const free = priced.every((p) => interestFree(p));
  return 'Cartão — parcelamento em até ' + count + 'x' + (free ? ' sem juros' : '') + ', a confirmar com o vendedor';
}
