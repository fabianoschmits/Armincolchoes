# Armincolchoes · Eletro Armin

Uma experiência digital de descoberta e gestão de colchões, com a identidade da Eletro Armin: tradição, conforto e atendimento próximo.

**[Conheça a loja](https://armincolchoes.vercel.app)** · **[Painel de gestão](https://armincolchoes.vercel.app/painel)** — acesso restrito à equipe autorizada.

## Uma demonstração completa

O projeto apresenta a jornada de uma loja de colchões, da escolha do produto à gestão do catálogo. A versão on-line utiliza dados demonstrativos para mostrar as funcionalidades; modelos, imagens, preços, quantidades, ofertas e informações comerciais de exemplo não representam uma oferta de venda confirmada.

O catálogo inicial reúne **64 produtos de sete marcas**. Os exemplos podem ser editados ou retirados gradualmente pelo administrador, mantendo o histórico. A quantidade visível acompanha a gestão do catálogo e poderá mudar ao longo da evolução do projeto.

## A experiência da loja

- Catálogo com pesquisa, filtros por características, marcas, ofertas e disponibilidade.
- Carrosséis, galerias de imagens e páginas de detalhes dos produtos.
- Guia de colchões, comparação de modelos e favoritos.
- Carrinho, cálculo demonstrativo de entrega e pedidos simulados.
- Conteúdo sobre conforto, conservação e boas práticas.
- Layout adaptado ao desktop e ao celular, preservando logotipo, cores, tipografia e animações da marca.
- Retorno aos produtos e páginas com pesquisa, filtros e posição de rolagem preservados na sessão do navegador.

**O checkout é demonstrativo. Não há cobrança, processamento de cartão ou confirmação de venda real.** Favoritos, carrinho e pedidos de teste são mantidos no próprio navegador; não constituem pedidos comerciais enviados à loja.

## Como funciona a gestão

O painel em `/painel` utiliza autenticação do Supabase. Administradores e vendedores têm a mesma liberdade para cadastrar e editar produtos, organizar fotos, movimentar estoque e remover anúncios individualmente ou por seleção em lote.

O círculo com as iniciais no cabeçalho abre as opções da conta. Cada integrante pode editar o nome do próprio perfil e acessar a página **Trocar senha**, informando a senha atual. Administradores também encontram os atalhos para gerenciar a equipe e criar vendedores.

Na seção **Equipe**, somente administradores podem criar contas de vendedores, promover vendedores a administradores e ativar ou desativar acessos. Essas alterações são verificadas no servidor e registradas para auditoria; ninguém pode promover a própria conta ou remover o próprio acesso administrativo.

Ao abrir um anúncio e voltar, ou salvar sua edição, o painel recupera a pesquisa, os filtros, a página e a posição anterior da lista. Esse contexto é separado por conta e guardado na sessão do navegador.

A exclusão retira o anúncio das listas e da vitrine demonstrativa, preservando os registros para auditoria. Edição comercial e estoque usam operações transacionais, com proteção contra sobrescrita concorrente e saldo negativo. A seleção é limitada à página atual e exige confirmação antes da exclusão.

A vitrine consulta uma projeção pública dos exemplos, sem acesso às tabelas internas, quantidades exatas de estoque ou fotos privadas. Cadastros reais novos permanecem como rascunhos privados; publicação comercial e pagamentos serão liberados em uma etapa própria.

## Tecnologia e cuidado com os dados

A interface utiliza HTML, CSS e JavaScript, com hospedagem na Vercel. Supabase fornece autenticação, PostgreSQL, políticas RLS e Storage. O projeto mantém testes direcionados ao catálogo, permissões, edição, estoque e exclusão.

O navegador recebe apenas a configuração pública necessária. Senhas, tokens administrativos, credenciais do banco, arquivos de ambiente, caches e registros de teste não fazem parte da publicação.

## Repositório público, código proprietário

**Este repositório é público para apresentação do projeto, mas não é open source.** O código não é distribuído sob licença de código aberto. Sua disponibilidade pública não concede uma licença para copiar, redistribuir, comercializar ou reutilizar o projeto; usos adicionais dependem de autorização dos titulares.

Marcas, fotografias, fontes e outros materiais de terceiros permanecem sujeitos aos direitos e condições de seus respectivos titulares.

Este README apresenta o produto e seu funcionamento; não é um guia de instalação ou distribuição.
