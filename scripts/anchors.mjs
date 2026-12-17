// Âncoras do build: toda substituição textual sobre o código-fonte da
// vitrine precisa casar. Se a âncora sumir (refatoração, texto alterado),
// o build falha em vez de publicar silenciosamente a versão antiga —
// foi assim que o resíduo "Entrega simulada" sobreviveu no gerado.
export function mustReplace(source, search, replacement, label) {
  const out = source.replace(search, replacement);
  if (out === source) throw new Error(`Âncora do build não encontrada: ${label}`);
  return out;
}

export function mustReplaceAll(source, search, replacement, label) {
  const out = source.replaceAll(search, replacement);
  if (out === source) throw new Error(`Âncora do build não encontrada: ${label}`);
  return out;
}

// Resíduos que nunca podem chegar ao código publicado: produtos demo,
// entrega simulada e hotlinks de terceiros da home.
export const BANNED_RESIDUE = [
  'Entrega simulada',
  'simulada',
  'Total simulado',
  'DEMO-',
  'demo-',
  'demonstrativ',
  'dados fictícios',
  'hoomy.com.br',
  'images.tcdn.com.br',
  'madeiramadeira',
  'matrackiraly',
  '/catalogo/linha-',
  '/catalogo/detalhe-',
  'painel-data',
];

export function assertNoResidue(code, label = 'código gerado') {
  for (const banned of BANNED_RESIDUE) {
    if (code.includes(banned)) {
      throw new Error(`Resíduo proibido (${banned}) presente em ${label}; build interrompido.`);
    }
  }
  return code;
}
