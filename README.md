# Armincolchoes · Eletro Armin

Uma experiência digital de descoberta e gestão de colchões, com a identidade da Eletro Armin: tradição, conforto e atendimento próximo.

**[Conheça a loja](https://armincolchoes.vercel.app)** · **[Painel de gestão](https://armincolchoes.vercel.app/painel)** — acesso restrito à equipe autorizada.

## Catálogo e atendimento

O projeto conecta a escolha do colchão ao atendimento da Eletro Armin. O cliente consulta o catálogo, reúne os produtos no carrinho e prepara uma mensagem para o WhatsApp de um vendedor. A disponibilidade, o valor final, a entrega e o pagamento são confirmados nessa conversa.

O catálogo inicial reúne **64 produtos de sete marcas**. A equipe pode editar e retirar anúncios, mantendo o histórico. A quantidade visível acompanha a gestão do catálogo.

## A experiência da loja

- Catálogo com pesquisa, filtros por características, marcas, ofertas e disponibilidade.
- Carrosséis, galerias de imagens e páginas de detalhes dos produtos.
- Guia de colchões, comparação de modelos e favoritos.
- Carrinho e preparação de pedidos para envio ao vendedor pelo WhatsApp.
- Escolha de Pix, dinheiro ou cartão de 1 a 12 vezes, com aviso de possível acréscimo acima de 6 vezes.
- Endereço de entrega opcional, com frete e prazo combinados com o vendedor.
- Cobertura de entrega em 13 cidades, com fretes sugeridos para área urbana e interior. A tabela aparece na ajuda e pode ser expandida no pedido; os valores estão sujeitos a alterações e não são somados automaticamente ao subtotal.
- Conteúdo sobre conforto, conservação e boas práticas.
- Layout adaptado ao desktop e ao celular, preservando logotipo, cores, tipografia e animações da marca.
- Retorno aos produtos e páginas com pesquisa, filtros e posição de rolagem preservados na sessão do navegador.

O cliente escolhe um vendedor ativo e informa os detalhes do pedido. O botão abre o WhatsApp com a mensagem pronta, incluindo produtos, quantidades, valores e parcelas. É necessário tocar em enviar no WhatsApp para encaminhar a mensagem. O site não processa cartões nem confirma pagamentos ou reservas automaticamente. O carrinho permanece disponível, pois abrir a conversa não comprova o envio do pedido.

## Como funciona a gestão

O painel em `/painel` utiliza autenticação do Supabase, com entrada por nome ou e-mail. Quando há nomes repetidos, o acesso usa o e-mail. Administradores e vendedores podem cadastrar e editar produtos, marcas e categorias, organizar fotos, escolher destaques do carrossel, ajustar estoque dentro da edição, publicar anúncios e removê-los individualmente ou por seleção em lote. Os preços aceitam valores como `1599` e `1.599,90`, com apresentação no formato brasileiro.

**Salvar rascunho** preserva as alterações sem substituir a versão já publicada. **Revisar e publicar** abre a página completa do produto em um modal, usando a mesma apresentação da loja. A vitrine só recebe a nova versão após a confirmação em **Publicar agora**. Novos produtos publicados aparecem no catálogo e na seção de novidades da página inicial.

O círculo com as iniciais no cabeçalho abre as opções da conta. Cada integrante pode editar o nome e o WhatsApp comercial do próprio perfil e acessar a página **Trocar senha**, informando a senha atual. O WhatsApp recebe máscara com DDD durante a digitação; contas sem número são direcionadas ao perfil no primeiro acesso. Administradores também encontram os atalhos para gerenciar a equipe e criar vendedores.

Na seção **Equipe**, somente administradores podem criar contas de vendedores, editar nomes e números comerciais, redefinir senhas, promover vendedores a administradores, ativar ou desativar acessos e excluir contas. Essas alterações são verificadas no servidor e registradas para auditoria; ninguém pode promover a própria conta ou remover o próprio acesso administrativo. Apenas vendedores ativos com WhatsApp cadastrado ficam disponíveis para pedidos; a lista pública não expõe e-mails, permissões ou credenciais.

Ao abrir um anúncio e voltar, ou salvar sua edição, o painel recupera a pesquisa, os filtros, a página e a posição anterior da lista. Esse contexto é separado por conta e guardado na sessão do navegador.

Os grupos **Anunciados**, **Rascunhos**, **Pausados**, **Sem estoque** e **Excluídos** têm contadores e critérios separados. Anunciados são os produtos da vitrine com estoque; Sem estoque reúne os anúncios da vitrine aguardando reposição. Rascunhos e pausados ficam privados. Uma alteração ainda não publicada aparece como aviso no anúncio, sem duplicá-lo em Rascunhos.

O botão **Selecionar** ativa as caixas de seleção e as ações em lote da página atual. Pausar, mover para rascunho, excluir, restaurar e remover da lixeira exigem confirmação com os produtos envolvidos. Restaurar retorna a um rascunho privado; voltar à vitrine exige revisão e publicação individual. Remover da lixeira encerra a gestão desse registro, preservando sua auditoria e histórico de estoque.

A exclusão retira o anúncio da vitrine e o move para Excluídos, preservando os registros para auditoria. Edição comercial, estoque e mudanças de estado em lote usam operações transacionais, com proteção contra sobrescrita concorrente e saldo negativo. A prévia completa exibe somente o produto, incluindo fotos, descrição, preço, materiais e características.

A vitrine consulta somente as versões públicas revisadas e os anúncios autorizados, sem acesso às tabelas internas ou às quantidades exatas de estoque. As fotos armazenadas de forma privada só são entregues ao visitante quando pertencem à versão pública atual. Novos cadastros permanecem privados até a confirmação da publicação.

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
