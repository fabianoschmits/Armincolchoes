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

O painel em `/painel` utiliza autenticação do Supabase. Administradores e vendedores podem cadastrar e editar produtos, organizar fotos, ajustar estoque dentro da edição, publicar anúncios e removê-los individualmente ou por seleção em lote. Os preços aceitam valores como `1599` e `1.599,90`, com apresentação no formato brasileiro.

**Salvar rascunho** preserva as alterações sem substituir a versão já publicada. **Revisar e publicar** abre a página completa do produto em um modal, usando a mesma apresentação da loja. A vitrine só recebe a nova versão após a confirmação em **Publicar agora**. Novos produtos publicados aparecem no catálogo e na seção de novidades da página inicial.

O círculo com as iniciais no cabeçalho abre as opções da conta. Cada integrante pode editar o nome do próprio perfil e acessar a página **Trocar senha**, informando a senha atual. Administradores também encontram os atalhos para gerenciar a equipe e criar vendedores.

Na seção **Equipe**, somente administradores podem criar contas de vendedores, promover vendedores a administradores e ativar ou desativar acessos. Essas alterações são verificadas no servidor e registradas para auditoria; ninguém pode promover a própria conta ou remover o próprio acesso administrativo.

Ao abrir um anúncio e voltar, ou salvar sua edição, o painel recupera a pesquisa, os filtros, a página e a posição anterior da lista. Esse contexto é separado por conta e guardado na sessão do navegador.

Os grupos **Anunciados**, **Rascunhos**, **Pausados**, **Sem estoque** e **Excluídos** têm contadores e critérios separados. Anunciados são os produtos da vitrine com estoque; Sem estoque reúne os anúncios da vitrine aguardando reposição. Rascunhos e pausados ficam privados. Uma alteração ainda não publicada aparece como aviso no anúncio, sem duplicá-lo em Rascunhos.

O botão **Selecionar** ativa as caixas de seleção e as ações em lote da página atual. Pausar, mover para rascunho, excluir, restaurar e remover da lixeira exigem confirmação com os produtos envolvidos. Restaurar retorna a um rascunho privado; voltar à vitrine exige revisão e publicação individual. Remover da lixeira encerra a gestão desse registro, preservando sua auditoria e histórico de estoque.

A exclusão retira o anúncio da vitrine e o move para Excluídos, preservando os registros para auditoria. Edição comercial, estoque e mudanças de estado em lote usam operações transacionais, com proteção contra sobrescrita concorrente e saldo negativo. A prévia completa exibe somente o produto, incluindo fotos, descrição, preço, materiais e características.

A vitrine consulta somente as versões públicas revisadas e os exemplos autorizados, sem acesso às tabelas internas ou às quantidades exatas de estoque. As fotos armazenadas de forma privada só são entregues ao visitante quando pertencem à versão pública atual. Novos cadastros permanecem privados até a confirmação da publicação. O checkout continua demonstrativo, mesmo em anúncios publicados.

## Auditoria da equipe

A página **Logs e auditoria** é exclusiva dos administradores. A partir da ativação dessa função, registra cadastros, salvamentos, publicações, ajustes de preços e estoque e exclusões, com responsável, horário e comparação dos campos alterados. Há filtros por pessoa, atividade e período, além de paginação.

A aba **Logins e sessões** mostra o horário de entrada, o último contato com o painel, a saída confirmada e a duração observada da sessão. Fechar o navegador ou perder a conexão não equivale a uma saída confirmada. Esses registros não medem trabalho contínuo nem monitoram as páginas visitadas.

## Tecnologia e cuidado com os dados

A interface utiliza HTML, CSS e JavaScript, com hospedagem na Vercel. Supabase fornece autenticação, PostgreSQL, políticas RLS e Storage. O projeto mantém testes direcionados ao catálogo, permissões, edição, estoque e exclusão.

O navegador recebe apenas a configuração pública necessária. Senhas, tokens administrativos, credenciais do banco, arquivos de ambiente, caches e registros de teste não fazem parte da publicação.

## Repositório público, código proprietário

**Este repositório é público para apresentação do projeto, mas não é open source.** O código não é distribuído sob licença de código aberto. Sua disponibilidade pública não concede uma licença para copiar, redistribuir, comercializar ou reutilizar o projeto; usos adicionais dependem de autorização dos titulares.

Marcas, fotografias, fontes e outros materiais de terceiros permanecem sujeitos aos direitos e condições de seus respectivos titulares.

Este README apresenta o produto e seu funcionamento; não é um guia de instalação ou distribuição.
