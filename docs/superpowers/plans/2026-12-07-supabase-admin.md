# Supabase Admin Implementation Plan

> **For agentic workers:** Use subagent-driven-development for independent database, data adapter and panel tasks; root owns integration and verification. Steps use checkboxes for tracking.

**Goal:** Banco aplicado e painel autenticado para gestão segura de anúncios e exclusão em lote.

**Architecture:** Snapshot preservado, controlador administrativo separado e ativado por flag. Supabase Auth e RLS autorizam cada operação; RPCs gravam produto/fotos e exclusão de forma transacional.

**Tech Stack:** Node >=22, JavaScript, Supabase JS 2.120.0, esbuild 0.28.2, PostgreSQL/Supabase CLI 3.5.0.

**Spec:** `docs/superpowers/specs/2026-12-07-supabase-admin-design.md`.

## Global Constraints

- Preservar os 45 arquivos de site/ e a identidade visual; sem faixas laterais decorativas.
- Não publicar demos, não implementar pagamentos e não alterar produção Vercel.
- Apenas URL e chave publishable no navegador; segredos não são versionados.
- Aplicar somente no projeto dedicado confirmado, após histórico e dry-run, sem reset.

## Review Focus

- Sessão inválida/inativa deve negar acesso e limpar dados.
- Timeout de estoque não deve causar repetição automática da movimentação.
- Concorrência deve preservar alterações de outro usuário e acusar conflito.
- Seleção em outra página/filtro deve ser limpa, impedindo exclusão invisível.
- Fotos privadas devem persistir referência canônica, nunca signed URL expirada.

## Task 1 — Banco e RLS

Files: novas migrations 20261207000000 e 20261207000500, `supabase/tests/admin_security.sql`.

Interfaces: admin_save_product(jsonb,jsonb,timestamptz), admin_soft_delete_products(text[],text), admin_restore_products(text[]), adjust_stock existente.

- [x] Escrever testes de privilégios, payload protegido, conflitos, lotes inválidos e exclusão/estoque em transação com rollback.
- [x] Conferir que falham antes da migration nova em ambiente dedicado.
- [x] Implementar defaults seguros, policies, funções e Storage sem alterar SQL original.
- [x] Conferir histórico e dry-run; aplicar e executar testes negativos/positivos.

## Task 2 — Adapter de dados

Files: `admin/backend.js`, `admin/product-model.js`, testes Node correspondentes.

Interfaces: createAdminBackend(config) retorna getIdentity/signIn/signOut/changePassword/load/saveProduct/adjustStock/deleteProducts/uploadImage/imageUrl/subscribe. Modelo mantém nomes usados pelo painel e updatedAt/status/isDemo; imagens são referências canônicas.

- [x] Testar conversão nulos, campos protegidos, datas, imagens e erros antes de implementar.
- [x] Implementar SDK com papel obtido de staff, RPCs e uploads privados.
- [x] Validar testes Node e chamadas reais com usuário admin provisionado.

## Task 3 — Controlador do painel

Files: `admin/painel-admin.js`, `admin/painel-admin.css`, testes de seleção/estado.

Interfaces: consome adapter e window.ARMIN_ADMIN_CONFIG; shell e catálogo auxiliar do snapshot.

- [x] Escrever teste de seleção limpa por contexto e confirmação sem mutação.
- [x] Adaptar telas existentes para cache remoto autenticado e eventos assíncronos, sem duplicar handlers do demo.
- [x] Adicionar login, sair, troca de senha, seleção da página, exclusão individual/lote e confirmação.
- [x] Testar desktop/mobile, campos após erro, estoque e recarga de dados.

## Task 4 — Build e configuração

Files: scripts de configuração/build/servidor, package/lock, `.env.example`, testes de configuração.

- [x] Testar allowlist pública, rejeição de service role em chave pública e injeção somente por flag.
- [x] Implementar bundle local e adaptação da resposta HTML sem modificar snapshot.
- [x] Gerar apenas configuração pública, manter modo demo e validar dist sem segredos.
- [x] Executar verify, testes Node, build, testes HTTP e revisão independente.

## Task 5 — Provisionamento e entrega

- [x] Criar admin no Auth sem gravar senha e conceder papel por operação privilegiada.
- [x] Testar login real, RLS e fluxo UI; usar apenas produtos de teste e exclusão recuperável.
- [x] Registrar evidências/resultados, fazer commit na branch e conferir produção preservada.

**Evidências finais:** 29 testes Node; assertions SQL remotas com rollback; testes HTTP anônimos; UI desktop/mobile com dois rascunhos de teste arquivados; verify dos 45 arquivos originais; builds demo/remote; scan dos segredos configurados; relatório em `docs/ADMIN_SUPABASE.md`. Commit e push serão registrados na resposta de entrega.
