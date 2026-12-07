# Supabase: configuração e manutenção

Estado aplicado e testes reais em 7 de dezembro de 2026: [relatório do painel](../docs/ADMIN_SUPABASE.md).

O projeto dedicado confirmado é **ArminColchoes**, ref `nvtnutpsgkqrgdvzosxh`. A CLI oficial está fixada em `3.5.0`; o link local fica em `supabase/.temp/`, ignorado pelo Git. As seis migrations locais já constam do histórico remoto. Não é necessário aplicar novamente nem recriar o admin.

## Ambiente

Na raiz do projeto, mantenha o `.env` ignorado:

- `SUPABASE_PROJECT_REF` e `SUPABASE_URL`: destino dedicado, sempre correspondentes.
- `SUPABASE_ACCESS_TOKEN`: somente ferramentas administrativas locais.
- `SUPABASE_DB_PASSWORD`: conexão direta, nunca frontend.
- `SUPABASE_PUBLISHABLE_KEY` (ou anon): única chave permitida no painel.
- `ARMIN_ADMIN_BACKEND=supabase`: ativa o painel autenticado; o padrão é `demo`.

O servidor e o build leem o `.env`, mas só exportam URL e chave pública por allowlist. Variáveis já presentes no processo têm prioridade. Nunca imprima o arquivo nem passe senhas em argumentos do terminal. Chave de serviço não é necessária para o frontend ou para o uso diário do painel.

A senha de conexão direta fornecida não autenticou. A aplicação foi feita com login temporário obtido pelo token de acesso da CLI, deixando `SUPABASE_DB_PASSWORD` vazio no ambiente do subprocesso, sem alterar a senha remota. Corrija a credencial local antes de usar uma conexão direta. Não confundir senha do banco com senha da conta admin.

## Histórico aplicado

1. `20261207000000_secure_defaults.sql` — privilégios padrão restritos antes da criação das tabelas.
2. `20261207000100_schema.sql` — original.
3. `20261207000200_security.sql` — original.
4. `20261207000300_stock_storage.sql` — original.
5. `20261207000400_demo_catalog.sql` — original, 64 rascunhos.
6. `20261207000500_admin_management.sql` — edição transacional, exclusão lógica, restauração, concorrência e Storage restrito.

## Alterações futuras autorizadas

Carregue somente as credenciais necessárias no ambiente do subprocesso e confira o destino antes de operar. Os comandos da CLI v3 são:

```powershell
npx --no-install supabase --version
npx --no-install supabase migration list --remote
npx --no-install supabase db push --dry-run --remote --skip-vault
```

Somente após conferir projeto, histórico, SQL e dry-run, aplique uma migration nova autorizada com `npx --no-install supabase db push --remote --skip-vault`. Não use `--include-all`, reparo automático de histórico, `--include-seed`, `config push` ou reset remoto. Não remova/reescreva migrations aplicadas. Divergências exigem investigação.

## Validação

`supabase/tests/verify_schema.sql` contém consultas de inventário. `supabase/tests/admin_security.sql` executa assertions de privilégios, roles, payloads, Storage, conflitos e transações com rollback. Pode ser usado com `psql -v ON_ERROR_STOP=1 -v admin_uuid=UUID_DO_ADMIN -f supabase/tests/admin_security.sql` por uma conexão administrativa autorizada. Sem `admin_uuid`, cria também uma fixture administrativa dentro do rollback. Claims SQL simuladas não substituem testes HTTP com o JWT real; login admin e chamadas anônimas foram testados separadamente.

Esperado após os testes: 64 demonstrativos ativos, todos rascunhos, sete marcas, seis sem estoque e zero itens em `catalog_public`. Dois anúncios fictícios de validação foram arquivados logicamente; não são produtos reais.

O admin já existe. `supabase/manual/primeiro_admin.sql` permanece como referência original, sem necessidade de reexecução. Alterar permissões da equipe deve ser uma ação administrativa explícita; nunca atribuir papéis a partir de metadados editáveis de cadastro.

Publicação, vitrine dinâmica e pagamentos continuam em etapas futuras. O bucket `armin-drafts` é privado, e uploads do painel no bucket público `armin-products` estão negados.

Referências oficiais: [CLI](https://supabase.com/docs/guides/local-development/cli/getting-started), [destino remoto](https://supabase.com/docs/guides/local-development/local-and-hosted-projects), [grants e API](https://supabase.com/docs/guides/api/securing-your-api).
