// Páginas SEO/IA dinâmicas: /produto, /marca, /categoria,
// /catalogo-completo, /perguntas-frequentes e /sitemap.xml lendo o
// catálogo (Supabase catalog_showcase) ao vivo a cada requisição.
// Edição ou exclusão no painel reflete aqui sem novo deploy; produto
// que saiu do catálogo responde 404 e some do sitemap.
import { fetchCatalogLive, renderSeoRoute, renderNotFoundPage } from '../scripts/seo.mjs';

const TYPES = new Set(['produto', 'marca', 'categoria', 'catalogo', 'faq', 'sitemap', 'local']);

export function createSeoHandler({ env = process.env, fetchCatalogFn = fetchCatalogLive } = {}) {
  return async (req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (!['GET', 'HEAD'].includes(req.method)) {
      res.statusCode = 405;
      res.setHeader('Allow', 'GET, HEAD');
      res.end();
      return;
    }
    const url = new URL(req.url, 'http://localhost');
    const type = req.query?.type || url.searchParams.get('type');
    const slug = req.query?.slug || url.searchParams.get('slug') || '';
    if (!TYPES.has(type) || (['produto', 'marca', 'categoria'].includes(type) && !/^[a-z0-9-]{1,200}$/.test(slug))) {
      res.statusCode = 404;
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.end(req.method === 'HEAD' ? undefined : renderNotFoundPage());
      return;
    }
    try {
      const products = await fetchCatalogFn(env);
      const { status, contentType, body } = renderSeoRoute(type, slug, products);
      res.statusCode = status;
      res.setHeader('Content-Type', contentType);
      // Cache curto de CDN: reflete o painel em até ~1 minuto sem
      // martelar o banco a cada robô.
      res.setHeader('Cache-Control', status === 200
        ? 'public, max-age=0, s-maxage=60, stale-while-revalidate=300'
        : 'public, max-age=0, s-maxage=30');
      res.end(req.method === 'HEAD' ? undefined : body);
    } catch {
      // Banco indisponível: 503 honesto em vez de catálogo velho.
      res.statusCode = 503;
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Retry-After', '120');
      res.end(req.method === 'HEAD' ? undefined
        : '<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="robots" content="noindex"><title>Eletro Armin</title><p>Catálogo temporariamente indisponível. Tente novamente em instantes.</p></html>');
    }
  };
}

export default createSeoHandler();
