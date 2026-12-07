# Preparação e aplicação do Supabase

Runbook complementar ao README original. A CLI oficial está fixada em `3.5.0` no projeto, com lockfile, e `supabase/config.jsonc` foi gerado por `supabase init`. Isso prepara arquivos locais; nenhuma migration ou verificação foi executada em banco real.

Preserve os 45 arquivos de `site/` byte a byte e as quatro migrations existentes. Execute os comandos na raiz `C:\MeusProjetos\armincolchoes`. A loja e o painel continuam demonstrativos e desconectados do Supabase; esta etapa não habilita autenticação, publicação ou pagamentos.

## Credenciais e destino

Preencha o `.env` local, sem versioná-lo nem copiar valores para documentação ou logs:

- `SUPABASE_PROJECT_REF`: ref do projeto dedicado, conferido no Dashboard.
- `SUPABASE_URL`: URL desse mesmo projeto, também conferida no Dashboard.
- `SUPABASE_ACCESS_TOKEN`: token pessoal ou com escopo suficiente para a CLI.
- `SUPABASE_DB_PASSWORD`: senha do banco desse projeto dedicado.

As chaves publishable/anon só serão necessárias na integração futura. `SUPABASE_SERVICE_ROLE_KEY` não é necessária para aplicar as migrations e nunca deve entrar no navegador. `project_id: "armincolchoes"` no config identifica a instalação local; não confirma o ref remoto.

A documentação da CLI v3 informa que ela consulta arquivos `.env*` de `supabase/` e depois da raiz; variáveis já exportadas no processo têm prioridade. Isso não exporta o `.env` para o PowerShell. A leitura das credenciais pelo projeto ainda não foi validada com valores reais. Para execução assistida, o Codex deve carregar somente as variáveis necessárias no ambiente do subprocesso, sem exibir valores ou passá-los como argumentos. Não é necessário depender de `npx --node-options=--env-file=.env`; esse atalho não foi validado nesta preparação.

Antes de qualquer acesso remoto, confirme nome, organização, ref e URL do projeto dedicado. Confira se há variáveis exportadas ou arquivos `.env.local`/`supabase/.env*` apontando para outro projeto; `SUPABASE_PROJECT_ID` pode substituir o destino salvo pelo link. O banco deve estar vazio de dados de aplicação, sem tabelas, funções, policies ou buckets conflitantes. Objetos padrão do Supabase podem existir. Não aplique este pacote sobre uma loja ou projeto já utilizado.

## Conferência e aplicação

Os comandos abaixo são instruções para depois do preenchimento e confirmação do destino; ainda não foram executados contra um projeto remoto. Substitua `SEU_PROJECT_REF_CONFIRMADO` pelo ref conferido, que não é uma senha.

```powershell
npx --no-install supabase --version
npx --no-install supabase link --project-ref SEU_PROJECT_REF_CONFIRMADO
npx --no-install supabase migration list --remote
npx --no-install supabase db push --dry-run --remote --skip-vault
```

Confira o destino exibido pela CLI, o histórico remoto e a ausência de divergências. Em projeto novo, somente estas quatro migrations devem estar pendentes:

1. `20261207000100_schema.sql`
2. `20261207000200_security.sql`
3. `20261207000300_stock_storage.sql`
4. `20261207000400_demo_catalog.sql`

O dry-run mostra o plano; não prova que o SQL ou as políticas funcionarão. Se houver histórico inesperado, colisões ou configuração de buckets diferente, pare e investigue sem reparar histórico ou sobrescrever objetos automaticamente. Depois de conferir o plano e o destino, aplique:

```powershell
npx --no-install supabase db push --remote --skip-vault
```

`--skip-vault` evita atualização de segredos do Vault a partir do config. A CLI v3 solicita consentimento para alterações remotas; em execução por agente/sem terminal, pode exigir `--yes`. Use-o somente quando a aplicação estiver autorizada e o destino e o dry-run tiverem sido conferidos. Não persista confirmação automática nem `SUPABASE_YES` no `.env`. Não use `db reset` remoto, `DROP`, `--include-all`, reparo do histórico ou comandos em outros projetos para contornar divergências.

Não use `--include-seed`: os 64 produtos demonstrativos já fazem parte da quarta migration, como `draft/is_demo=true`. A configuração local usa `db.seed.enabled=false` e `api.auto_expose_new_tables=false`, para evitar seed adicional e exigir grants explícitos. Essas opções locais não alteram os defaults do banco remoto. Não execute `config push` nem vincule a produção nesta etapa.

## Validação pendente e integração futura

Após aplicar, execute as consultas de leitura em `supabase/tests/verify_schema.sql` no banco dedicado. Esperado em banco novo: 64 rascunhos demo, 6 sem estoque, 7 marcas e 0 produtos em `catalog_public`. Confira também grants por coluna, funções, policies e os dois buckets. As consultas atuais não contêm assertions nem substituem testes com anon, cliente, vendedor e admin.

Antes de integrar, valide negações de acesso, isolamento dos dados de clientes, impossibilidade de autopromoção/publicação/alteração direta de estoque e a transação de `adjust_stock`, incluindo reposição de estoque zerado e concorrência. Crie o usuário pelo Auth e só então atribua o primeiro admin com o UUID real, seguindo `supabase/manual/primeiro_admin.sql`.

A auditoria estática identificou cuidados para essa fase:

- Schema e RLS são confirmados em migrations separadas. Se o projeto ainda conceder acesso automático a novas tabelas, uma falha na segunda migration pode deixar as tabelas da primeira expostas. Confira os defaults e prefira proteção na própria transação de criação antes de liberar uso real.
- Admin e vendedor compartilham os poderes de staff previstos hoje. Todo staff pode gravar em `armin-products`, que é público; não há validação de vínculo com produto publicado. Mantenha material privado em `armin-drafts` e defina o fluxo autorizado de publicação antes de permitir uploads reais.
- Os defaults de projetos novos podem retirar grants da `service_role`; ignorar RLS não concede privilégios de tabela. Verifique e conceda apenas o necessário ao futuro backend.

Nenhum desses pontos exige alterar `site/`. A aplicação real das migrations, os testes de RLS/Storage/RPC e qualquer integração permanecem pendentes.

Referências oficiais: [instalação da CLI](https://supabase.com/docs/guides/local-development/cli/getting-started), [destino remoto e precedência de configuração](https://supabase.com/docs/guides/local-development/local-and-hosted-projects), [grants e exposição da API](https://supabase.com/docs/guides/api/securing-your-api).
