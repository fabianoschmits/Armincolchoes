# Novo painel Eletro Armin (teste)

Painel alternativo em `/painel-teste`, com design e organização novos no padrão shadcn/ui (sidebar, cards, data tables, badges, diálogos e formulários em etapas), cores neutras e layout responsivo para celular e desktop.

Referências de padrão: shadcn/ui `dashboard-01`, `satnaing/shadcn-admin` e `Kiranism/next-shadcn-dashboard-starter`. Nenhum código de template foi copiado; a interface foi construída para os requisitos reais da loja.

## Funções reais (mesmo backend do painel atual)

- Login por nome/e-mail e senha, perfil e troca de senha
- Início com panorama e atenção de estoque
- Anúncios: busca, filtros, seleção em massa, duplicar, compartilhar, pausar/rascunho/excluir/restaurar e exclusão permanente (admin)
- Novo/editar anúncio em 5 etapas: produto, características, preço/estoque, fotos (upload/URL/ordem/capa) e destaque/revisão, com prévia ao vivo
- Estoque com movimentação (venda, reposição, ajuste) e histórico
- Marcas, categorias e famílias (criar/editar/excluir)
- Catálogos personalizados (criar/editar/compartilhar/desativar/excluir, ordem dos produtos)
- TV da vitrine: tema, comemorativo, seleção/ordem, tempos, frases editáveis e prévia ao vivo
- Entregas e fretes (consulta para vendedores; edição para admin)
- Estatísticas, configurações da loja, equipe e logs/auditoria (admin)

O painel atual em `/painel` não é alterado. Este teste usa as mesmas contas, permissões, APIs e banco de dados reais — alterações feitas aqui valem de verdade.
