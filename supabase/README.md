# Supabase
Migrations novas, preparadas para o projeto Armincolchoes, não existentes no protótipo publicado.
1. Crie um projeto Supabase dedicado e confirme o project ref. Preencha .env localmente.
2. Instale/execute a Supabase CLI oficial. Se necessário, rode supabase init uma vez, sem sobrescrever migrations.
3. Faça login/link no projeto correto com supabase link --project-ref SEU_PROJECT_REF.
4. Consulte supabase migration list e supabase db push --dry-run. Confira que somente as quatro migrations do pacote serão aplicadas.
5. Aplique supabase db push. Não use db reset em banco remoto nem aplique DROP para resolver divergências.
6. Execute as consultas em tests/verify_schema.sql. As migrations ainda não foram executadas contra um Postgres/Supabase real.
7. Crie o primeiro usuário pelo Auth e conceda papel via manual/primeiro_admin.sql, com UUID real.
8. O frontend original NÃO usa o Supabase. Integre posteriormente com autorização, em branch separada. Não ativar pagamentos/publicação sem validação e decisão do proprietário.
9. View catalog_public é a única leitura pública dos produtos; quantidade e preço sem estoque ficam ocultos. Admin usa RPC adjust_stock para retirada/reposição. O preço anterior interno pode permanecer para histórico.
10. O seed marca os dados como draft/is_demo; a restrição impede publicação de produtos fictícios. Somente após confirmar dados reais deve existir um fluxo de publicação autorizado, em outra migration/backend.
11. Storage privado para rascunhos; bucket armin-products é público, portanto não coloque fotos privadas ou não autorizadas nele.
