// Fail-closed em produção: sem configuração Supabase completa o build
// falha, em vez de publicar a vitrine vazia/snapshot ou o painel sem
// controlador. Fora de produção (dev local) os modos snapshot/demo
// continuam disponíveis — mas já sem produtos fake no código.
export function isProductionEnv(env = {}) {
  return env.VERCEL_ENV === 'production' || env.NODE_ENV === 'production';
}

export function assertProductionConfig(env, { admin, storefront } = {}) {
  if (!isProductionEnv(env)) return;
  const missing = [];
  if (!storefront?.supabaseUrl || !storefront?.supabasePublishableKey) {
    missing.push('vitrine Supabase (ARMIN_STOREFRONT_BACKEND=supabase-demo, SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY)');
  }
  if (admin?.adminMode !== 'supabase') {
    missing.push('painel Supabase (ARMIN_ADMIN_BACKEND=supabase)');
  }
  if (missing.length) {
    throw new Error(
      'Build de produção sem configuração Supabase: falta ' + missing.join(' e ') +
      '. Configure as variáveis de ambiente; nada foi publicado.',
    );
  }
}
