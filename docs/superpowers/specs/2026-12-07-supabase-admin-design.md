# Administração de anúncios com Supabase

## Escopo solicitado

Aplicar o banco dedicado ArminColchoes, criar o administrador Fabiano Schmits com o e-mail informado pelo proprietário, autenticar o painel e permitir cadastro, edição, fotos, estoque e seleção para excluir anúncios. Preservar o visual, o catálogo demonstrativo da loja e a produção Vercel. Senhas e chaves secretas não entram no código, documentação ou build.

## Arquitetura

Os 45 arquivos do snapshot permanecem intactos. Uma implementação administrativa em `admin/` reutiliza as telas e classes CSS existentes. Servidor e build selecionam esse controlador somente com `ARMIN_ADMIN_BACKEND=supabase`; sem a flag, continuam entregando o painel demonstrativo original. Não há fallback para dados demo quando o backend real falha.

A configuração do navegador contém somente modo, URL Supabase e chave publishable. Supabase JS 2.120.0 gerencia login, sessão e renovação; esbuild 0.28.2 gera bundle local. Runtime Node >=22. O cliente usa o JWT do usuário, nunca service role. Papéis são consultados em `staff`, sem confiar em user_metadata.

## Banco e autorização

Projeto confirmado: `ArminColchoes`, ref `nvtnutpsgkqrgdvzosxh`, região `sa-east-1`; schema public vazio no preflight. Migrations originais preservadas. Uma migration anterior retira concessões automáticas antes da criação das tabelas. Uma migration posterior restringe escrita, adiciona gravação transacional e exclusão lógica. Conferir link, histórico e dry-run antes de aplicar, sem reset remoto.

Admin cria e edita anúncios e fotos; staff ativo lê gestão e ajusta estoque por RPC. Seller não edita anúncios nem exclui. Cliente e anon não leem tabelas internas nem chamam operações de gestão. Papéis não podem ser atribuídos pelo navegador. Demos continuam draft/is_demo, sem publicação ou checkout real.

Gravação `admin_save_product(p_product jsonb, p_images jsonb, p_expected_updated_at timestamptz)` permite somente campos comerciais, usa updated_at para concorrência e grava fotos na mesma transação. Estoque, publicação, flags demo e metadados de exclusão não são aceitos nesse payload. `adjust_stock` mantém locks e histórico e rejeita produto excluído.

Exclusão `admin_soft_delete_products(p_product_ids text[], p_reason text)` exige admin, valida lote inteiro e registra deleted_at/deleted_by/deletion_reason. Não apaga registros, fotos ou histórico, nem altera status draft. Leituras operacionais e catálogo ignoram excluídos. Restauração administrativa pode limpar esses metadados por RPC, sem publicação.

Uploads do navegador somente em armin-drafts privado, com caminho product_id/uuid.ext, JPEG/PNG/WebP até 8 MiB. Referência persistida storage://armin-drafts/path; URLs assinadas são temporárias e não são gravadas no catálogo. Bucket público não recebe escrita do navegador nesta fase.

## Painel

Login no shell original; identificação do usuário, sair e troca de senha. Sem cadastro público. O painel carrega dados reais antes de renderizar e limpa memória na saída. Formulários mantêm dados em caso de erro, impedem submissão duplicada e apresentam erros acessíveis.

Seleção individual nos cards, selecionar todos da página de até 12 itens, contador e botão Excluir selecionados. Troca de página/filtro/rota limpa seleção. Confirmação mostra quantidade e nomes; cancelar não altera dados. Cards só desaparecem após confirmação do banco. Sem faixas laterais decorativas.

## Critérios de conclusão

Migrations aplicadas com histórico conferido; 64 demos ativos draft/is_demo e view pública vazia. Admin criado e login testado. Testes de RLS para anon, cliente, seller, admin e staff inativo; gravação, concorrência, estoque negativo, exclusão atômica e Storage. Testes UI desktop/mobile para login, edição, persistência, seleção, cancelamento, exclusão e logout. Verify mantém 45 hashes; build não inclui segredos. Produção Vercel permanece inalterada e a entrega fica em branch separada.
