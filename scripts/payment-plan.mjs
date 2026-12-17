// Fonte única do parcelamento divulgado (decisão do Fabiano: 10x sem juros).
// O anúncio (painel: installments/interest_free) e a loja (Configurações:
// max_installments) podem reduzir o divulgado; nunca prometemos acima do
// menor dos dois. Sem configuração, vale o padrão de 10x sem juros.
// Funções puras e serializáveis: são injetadas na vitrine, na TV e no
// checkout do WhatsApp, e importadas pelo SEO.
export const DEFAULT_INSTALLMENTS = 10;

export function effectiveInstallments(product, storeMax) {
  const fromProduct = Number(product?.installments);
  const productLimit = Number.isInteger(fromProduct) && fromProduct >= 1 && fromProduct <= 24
    ? fromProduct : DEFAULT_INSTALLMENTS;
  const fromStore = Number(storeMax);
  const storeLimit = Number.isInteger(fromStore) && fromStore >= 1 && fromStore <= 12
    ? fromStore : DEFAULT_INSTALLMENTS;
  return Math.min(productLimit, storeLimit);
}

export function interestFree(product) {
  return product?.interestFree !== false && product?.interest_free !== false;
}

export function paymentPlanLabel(product, storeMax) {
  const price = Number(product?.price);
  if (!product || product.available === false || product.priceOnRequest || !Number.isFinite(price) || price <= 1) return '';
  const count = effectiveInstallments(product, storeMax);
  const value = (price / count).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  return 'ou ' + count + 'x de ' + value + (interestFree(product) ? ' sem juros' : ' no cartão');
}

// Texto geral da loja (ajuda, checkout, FAQ): teto divulgado sem produto.
export function paymentTermsLabel(storeMax) {
  const fromStore = Number(storeMax);
  const limit = Number.isInteger(fromStore) && fromStore >= 1 && fromStore <= 12
    ? fromStore : DEFAULT_INSTALLMENTS;
  return 'até ' + limit + 'x sem juros';
}

// Carrinho do WhatsApp: vale o menor parcelamento entre os itens com preço;
// "sem juros" só quando todos os itens são sem juros.
export function cartPaymentLabel(items, storeMax) {
  const priced = (items || []).map((item) => item?.product).filter((p) => p && Number(p.price) > 1 && !p.priceOnRequest);
  if (!priced.length) return 'Cartão — condições a combinar com o vendedor';
  const count = Math.min(...priced.map((p) => effectiveInstallments(p, storeMax)));
  const free = priced.every((p) => interestFree(p));
  return 'Cartão — parcelamento em até ' + count + 'x' + (free ? ' sem juros' : '') + ', a confirmar com o vendedor';
}
