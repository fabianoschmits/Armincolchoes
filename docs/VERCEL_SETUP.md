# Vercel: estado atual e integração futura

Atualização: o painel local agora pode usar Supabase Auth e banco real com `ARMIN_ADMIN_BACKEND=supabase`; consulte [ADMIN_SUPABASE.md](ADMIN_SUPABASE.md). Isso foi autorizado e validado separadamente, sem deployment na Vercel. O restante deste documento registra a preparação inicial e o processo de deploy ainda pendente. No modo remoto, o build gera 47 arquivos públicos; no modo demo, os 44 originais.

## Estado confirmado em 7 de dezembro de 2026

- Projeto existente: `armincolchoes` (`prj_OcQAim6m95cM298ZUO72ycYmZony`).
- Equipe: `team_URe2ZDESVAjHW8A1Ef2yr8Iw`.
- Produção: [armincolchoes.vercel.app](https://armincolchoes.vercel.app), apontando para `dpl_9ZMMNna2AMy14Ka79VPWaZVhVxCH`, com estado `READY` e ambiente `production`.
- Nesta preparação não vinculamos o projeto local ao Vercel, não conectamos o GitHub e não criamos deployment. O alias de produção foi preservado.
- Repositório previsto para a integração: `fabianoschmits/Armincolchoes`, privado, branch `main`. Confirmar sua existência e conteúdo antes de conectar.

## Configuração de build

| Campo | Valor |
| --- | --- |
| Framework Preset | Other (`framework: null`) |
| Root Directory | Raiz do repositório |
| Build Command | `npm run build` |
| Output Directory | `dist` |
| Configuração | `vercel.json` na raiz |

Preservar `cleanUrls: true`, que permite abrir `/painel`, e o cabeçalho global `X-Robots-Tag: noindex, nofollow` enquanto o projeto for demonstrativo. Preservar as rotas por hash da loja e do painel.

O build copia `site/` para `dist/` e exclui `site/vercel.json`. O resultado esperado contém 44 arquivos públicos. `docs/`, migrations, testes SQL, `.env`, tokens e senhas devem permanecer fora de `dist/`. Não configurar a raiz do repositório como diretório público.

## Sequência para uma integração autorizada

1. Confirmar autorização para mudar o fluxo de deploy do projeto existente. A preparação local não autoriza conectar o repositório nem substituir a produção.
2. Confirmar o repositório privado, a branch `main` e o commit que será testado. Executar `npm run verify` e `npm run build`; conferir o conteúdo público de `dist/`.
3. Preparar uma preview separada, com controle explícito do ambiente e sem alterar o alias de produção. Não conectar `main` antes desse controle: a conexão Git pode iniciar automaticamente um deploy de produção.
4. Testar a preview em desktop e mobile: home, carrossel, marcas, pesquisa/filtros, guia, ofertas e indisponíveis, favoritos, carrinho, comparação, produto/fotos, Boas práticas/checklist e painel.
5. No painel, testar indicadores, criação/edição de rascunhos, estoque com o botão Aplicar e reposição com novo preço. Confirmar que alterações locais do painel não afetam o catálogo público. Usar apenas dados fictícios.
6. Registrar a URL da preview, o commit testado e os resultados. Corrigir problemas na preview antes de propor a mudança de produção.
7. Após autorização para a conexão GitHub, aplicar os valores de build acima ao projeto `armincolchoes` e conferir o comportamento de deploy das branches. Não criar outro projeto por engano.
8. Alterar/promover a produção e seu alias somente com autorização específica, identificando o deployment validado. Conferir `/` e `/painel` após a mudança e manter registrado o deployment anterior para eventual retorno.

## Credenciais e próximas fases

Nenhuma credencial Vercel precisa ser preenchida neste passo. Quando uma operação futura exigir acesso, usar a conta conectada ou autenticação oficial, sem gravar tokens no repositório ou em documentação.

O painel local já possui login real e gestão de rascunhos no Supabase. A produção existente permanece demonstrativa. Publicação de anúncios, vitrine dinâmica, checkout e pagamentos dependem de fases futuras. Chaves de serviço e senhas nunca devem ser incluídas no frontend ou no build público.
