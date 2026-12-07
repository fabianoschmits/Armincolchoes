# Painel e Supabase — 7 de dezembro de 2026

O painel local foi conectado ao projeto dedicado **ArminColchoes**, ref `nvtnutpsgkqrgdvzosxh`, região `sa-east-1`. O usuário **Fabiano Schmits**, `schmitsfabiano@outlook.com`, foi criado no Supabase Auth e recebeu papel `admin` ativo na tabela `staff`. A senha temporária solicitada não está neste documento nem no repositório. O painel oferece **Trocar senha**.

## Uso e estrutura

Na raiz `C:\MeusProjetos\armincolchoes`, use Node.js 22+ e `npm ci`. O `.env` local já configura `ARMIN_ADMIN_BACKEND=supabase`, URL, ref e chave pública do projeto. Execute `npm run dev` e abra `http://localhost:4173/painel`. Não compartilhe o `.env`.

- `site/`: os 45 arquivos originais permanecem idênticos aos hashes do manifest; logotipo, CSS, fontes, animações e catálogo da loja foram preservados.
- `admin/`: controlador do painel, estilos complementares, adapter autenticado, modelo e seleção. As telas usam o shell e os estilos originais, sem faixas laterais decorativas.
- `scripts/admin-config.mjs` e `admin-assets.mjs`: configuração pública com allowlist e bundle local do SDK. Somente o HTML gerado do painel recebe o novo controlador; o snapshot não é editado.
- `supabase/migrations/`: seis migrations aplicadas e sincronizadas com o histórico remoto.
- `tests/` e `supabase/tests/admin_security.sql`: testes direcionados do fluxo e da segurança.
- `docs/validation/admin-supabase-desktop.jpg` e `admin-supabase-mobile.jpg`: evidências do painel real.

Sem a flag ou com `ARMIN_ADMIN_BACKEND=demo`, o build mantém os 44 arquivos públicos originais. No modo `supabase`, são 47 arquivos públicos: o painel gerado e três assets administrativos. Ambos preservam `/painel` e as rotas por hash. SQL, documentação, `.env`, senha do banco e token pessoal ficam fora de `dist/`.

## Funcionalidades e limites

O admin pode criar e editar os dados comerciais, preços, características, SEO e fotos; registrar vendas/reposições; excluir anúncios individualmente ou selecionando os itens da página. A confirmação mostra os nomes. Cancelar não altera os dados. Trocar página, filtro ou seção limpa a seleção.

A exclusão é lógica e transacional: sai das listas de gestão, preservando produto, autoria, motivo, fotos e histórico de estoque. O RPC `admin_restore_products(text[])` permite restauração por admin autenticado; ainda não há uma tela de lixeira. Alterações comerciais concorrentes exigem a versão `updated_at` lida e falham com conflito em vez de sobrescrever outra edição. Estoque usa RPC com bloqueio de linha; uma falha de rede não repete a movimentação automaticamente.

Os **64 produtos demonstrativos**, das **sete marcas**, permanecem como `draft/is_demo=true`. Há 58 com estoque e seis sem estoque. O catálogo público do banco tem **zero** itens. A loja publicada continua mostrando o snapshot original: a integração da vitrine, publicação real e pagamentos são etapas futuras. O painel não oferece publicação habilitada.

## Banco e segurança verificados

Antes da aplicação foram confirmados nome/ref/organização/URL, banco sem tabelas de aplicação, histórico e dry-run. As quatro migrations originais foram preservadas. Foram acrescentadas `20261207000000_secure_defaults.sql` e `20261207000500_admin_management.sql`, sem reset remoto ou remoção de dados existentes.

As nove tabelas de aplicação estão com RLS. O papel vem de `staff` ativo, nunca dos metadados editáveis do usuário. Cliente/anônimo não podem gerir anúncios ou promover a própria conta; vendedor pode ler produtos ativos e movimentar estoque, enquanto edição comercial, exclusão e upload exigem admin. Não há escrita direta de anúncios/fotos pelo navegador: RPCs validam campos e executam transações. Status, flags demo, quantidade e metadados de exclusão não entram no payload comercial.

Fotos enviadas vão para `armin-drafts`, privado, com caminho vinculado a produto existente, MIME JPEG/PNG/WebP e limite de 8 MiB. O banco guarda `storage://...`; a sessão autorizada recebe URL assinada temporária. Escrita pelo navegador no bucket público `armin-products` foi negada. Somente chave publishable/anon e URL chegam ao frontend; chaves privilegiadas não são embutidas. Sair limpa o cache privado mesmo quando a revogação de sessão não pode ser confirmada por falha de conexão.

## Resultados

| Verificação | Resultado |
| --- | --- |
| `npm run verify` | 45 arquivos originais idênticos; 64 produtos, sete marcas, seis indisponíveis |
| `npm test` | 29 testes aprovados |
| `npm run build` | Build Supabase aprovado; modo demo também conferido separadamente |
| SQL remoto com rollback | Assertions de anônimo, cliente, vendedor, admin e inativo aprovadas; grants, RLS, Storage, conflitos e transações |
| API anônima real | Leitura privada, gravação e exclusão negadas com `42501`; catálogo público vazio e fotos privadas invisíveis |
| Navegador desktop | Login, novo anúncio, edição persistente após recarga, upload privado com imagem carregada, reposição, retirada, bloqueio de saldo negativo, seleção, cancelamento e exclusão em lote aprovados |
| Navegador 390 × 844 | Navegação entre anúncios/estoque, seleção e disposição sem transbordamento horizontal aprovadas |
| Falhas de rede | Mensagem e nova tentativa permanecem ao navegar; recuperação aprovada; saída offline limpa dados e novo login funciona |
| Preservação da produção | Alias da Vercel continua no deployment original `dpl_9ZMMNna2AMy14Ka79VPWaZVhVxCH` |

Foram criados somente dois rascunhos fictícios para o teste de UI. Ambos foram excluídos logicamente pela seleção em lote. Permanecem arquivados para auditoria, com duas movimentações e uma foto privada de teste. Os 64 demonstrativos continuam ativos no painel e inalterados. Os usuários e dados das assertions SQL foram revertidos com rollback.

## GitHub, Vercel e pendências

Repositório privado: [fabianoschmits/Armincolchoes](https://github.com/fabianoschmits/Armincolchoes). Esta implementação fica na branch `feat/supabase-admin`, com commit e push após a verificação final. A branch `main` mantém a importação inicial. Nenhuma preview, conexão Git ou promoção de produção foi realizada nesta etapa.

Falta o usuário trocar a senha temporária pelo painel. Para disponibilizar o painel na Vercel, ainda será necessário autorizar e validar uma preview com as variáveis públicas e a flag apropriadas, antes de qualquer mudança de produção. Não enviar tokens de acesso, senha do banco ou chave de serviço para variáveis do frontend.

A senha de conexão direta ao banco preenchida no `.env` não foi aceita pelo servidor. Isso não impediu a aplicação ou os testes: a CLI usou login temporário obtido pelo token de acesso autorizado. A senha existente não foi alterada; confira-a no Supabase antes de precisar de conexão direta com `psql`. Não executar reset para resolver credenciais.

Os problemas preexistentes do guia (valor da opção com contagem) e da diferença de frete entre carrinho/checkout continuam documentados em `IMPORTACAO.md`; não fazem parte da integração administrativa.
