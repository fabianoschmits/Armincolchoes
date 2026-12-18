# Armincolchoes · Eletro Armin

Catálogo digital comercial da loja física Eletro Armin, em Venâncio Aires. O cliente conhece os produtos, compara modelos, monta uma seleção e solicita um orçamento pelo WhatsApp de um vendedor.

**[Acessar o catálogo](https://www.eletroarmincolchoes.com.br)** · **[Painel da equipe](https://www.eletroarmincolchoes.com.br/painel)**

## Como funciona

O catálogo apresenta fotos, características, medidas, preços e disponibilidade. Pesquisa, filtros combinados, guia de colchões, favoritos e comparação ajudam na escolha. Ao voltar de um produto, a sessão do navegador preserva filtros e posição de rolagem.

Em **Meu carrinho**, o cliente ajusta as quantidades e escolhe **Solicitar orçamento**. Informa o vendedor e a preferência por Pix, dinheiro ou cartão. O parcelamento divulgado é de até **10x sem juros** (fonte única em `scripts/payment-plan.mjs`): se o anúncio ou as configurações da loja definirem um limite menor, vale o menor dos dois, na vitrine, na TV, no SEO e na mensagem do WhatsApp. Não há seletor de parcelas no checkout; as condições finais são confirmadas pelo vendedor.

A mensagem preparada para o WhatsApp representa uma solicitação de orçamento. Antes de gerá-la, o site consulta novamente o vendedor, os preços, a disponibilidade e as condições de entrega. A seleção permanece no navegador ao abrir a conversa. O cliente confirma o envio no próprio WhatsApp.

O projeto não processa pagamentos, não confirma vendas ou reservas e não altera o estoque por contatos recebidos. Não há cadastro obrigatório de clientes nem coleta de dados de cartão.

## Produtos e variações

A equipe cadastra e edita anúncios, organiza fotografias, ajusta estoque e revisa a página completa antes de publicar. **Salvar rascunho** mantém a versão pública anterior; **Revisar e publicar** exige confirmação para atualizar a vitrine.

Famílias permitem reunir tamanhos ou características de um mesmo modelo. Cada variação conserva ID, SKU, EAN, fotos, preço, estoque e histórico próprios. Os vínculos são definidos pela equipe; não há agrupamento automático por semelhança de nomes. O catálogo agrupa a apresentação, enquanto a página do produto permite trocar a variação e acessar seu link específico.

**Duplicar anúncio** cria um rascunho independente, com estoque zero e sem SKU, EAN, publicação, promoção ou destaque no carrossel. A família e o preço podem ser mantidos como referência. Fotografias privadas são copiadas para o novo anúncio.

Marcas e categorias são gerenciadas no painel, com situação ativa ou inativa. Marcas ativas aparecem nos filtros e no carrossel com seus logotipos cadastrados e imagens locais de apoio. Cadastros utilizados por produtos ou versões publicadas são protegidos contra exclusões; renomeações de categorias preservam as referências.

Os grupos **Anunciados**, **Rascunhos**, **Pausados**, **Sem estoque** e **Excluídos** mantêm critérios separados. O botão **Selecionar** habilita ações em lote, com confirmação. Restaurar um anúncio retorna a um rascunho privado.

## Compartilhamento e catálogos personalizados

Produtos publicados possuem links em `/p/{id}`, com nome, marca, tamanho, imagem pública e preço quando disponível. Há opções para compartilhar pelo dispositivo, WhatsApp, copiar link e compartilhar a fotografia quando o aparelho permitir. A apresentação das prévias depende do aplicativo utilizado.

Vendedores podem criar **Catálogos personalizados** com até 30 produtos publicados, definir título, ordem e validade e compartilhar o link. O prazo padrão é de 30 dias. Cada vendedor gerencia suas próprias coleções; administradores podem gerenciar todas.

Os links usam tokens aleatórios e deixam de funcionar quando desativados ou expirados. Preços e disponibilidade acompanham o catálogo atual; anúncios retirados da vitrine desaparecem das coleções públicas. O visitante pode adicionar os produtos à seleção individualmente ou em conjunto.

## Entregas e condições da loja

A cobertura inicial reúne 13 cidades, com valores separados para área urbana e interior. Somente Venâncio Aires possui tarifas inicialmente confirmadas; as demais permanecem como sugestões até aprovação administrativa.

A tabela pode ser consultada na ajuda e expandida na solicitação de orçamento. Cidade e região permitem apresentar o **frete estimado separadamente** do valor dos produtos e incluí-lo na mensagem do WhatsApp. Para localidades ou tarifas desconhecidas, a orientação é consultar o vendedor. Retirada na loja não tem cobrança de frete. Valores e prazos são confirmados no atendimento.

Em **Entregas e fretes**, administradores cadastram cidades, ajustam tarifas, observações e atendimento; vendedores consultam as informações. Em **Configurações da loja**, administradores mantêm telefone, endereço, horários, condições comerciais, o máximo de parcelas divulgado (padrão 10x sem juros) e informações de retirada e entrega.

## Equipe, segurança e auditoria

O painel utiliza autenticação do Supabase, com entrada por nome ou e-mail. Senhas novas exigem pelo menos oito caracteres. O acesso possui limitação persistente de tentativas, com expiração do bloqueio. As senhas existentes não são alteradas automaticamente.

Administradores gerenciam vendedores, nomes, WhatsApp comercial e permissões. Quem aparece como contato de venda para os clientes é uma marcação própria da conta (Equipe → Gerenciar conta), independente do papel: uma administradora que também vende pode aparecer, e um administrador sem a marcação não aparece. A desativação preserva a identidade histórica da conta. O sistema protege contra autoexclusão e remoção do último administrador ativo. A equipe pode editar o próprio perfil e trocar a senha informando a atual.

**Logs e auditoria** registram alterações em produtos, estoque, publicação, marcas, categorias, famílias, regiões, configurações e catálogos, com responsável e comparação dos dados. Logins e sessões registram duração observada e saída confirmada, sem representar trabalho contínuo ou monitorar navegação.

RLS, verificações no servidor, referências de fotos privadas e tokens de concorrência protegem os dados administrativos. A vitrine e os links de compartilhamento consultam somente informações públicas autorizadas. Senhas, credenciais, tokens administrativos e arquivos de ambiente não fazem parte do repositório ou da publicação.

## Estatísticas de interesse

As estatísticas opcionais dependem da autorização do visitante nas preferências de privacidade. Prévias administrativas não geram eventos. Não são registrados dados pessoais de clientes, IP bruto, localização precisa ou informações de contato.

Administradores consultam períodos de 7, 30 e 90 dias, com visualizações, favoritos, adições à seleção, compartilhamentos, acessos a catálogos e contatos iniciados por vendedor. Cliques no WhatsApp não são tratados como mensagens enviadas, vendas ou faturamento.

Os eventos possuem validação, deduplicação, limitação persistente de requisições e retenção de 90 dias, com limpeza diária agendada. A leitura dos registros não é pública.

## Projeto e identidade

HTML, CSS e JavaScript mantêm a identidade da Eletro Armin, com hospedagem na Vercel e Supabase para PostgreSQL, autenticação e Storage. O projeto preserva os modos snapshot e Supabase, o histórico de migrations, o carrossel institucional e os fluxos de revisão de publicação.

A verificação de integridade registra as alterações autorizadas e preserva o manifesto da versão de referência em `manifest-source.original.json`. O projeto permanece com indicação `noindex` até autorização de lançamento.

## Repositório público, código proprietário

**Este repositório é público para apresentação do projeto, mas não é open source.** Sua disponibilidade pública não concede licença para copiar, redistribuir, comercializar ou reutilizar o código. Outros usos dependem da autorização dos titulares.

Marcas, fotografias, fontes e materiais de terceiros permanecem sujeitos aos direitos de seus respectivos titulares. Este README apresenta o produto; não é um guia de instalação ou distribuição.

## Temas: principal e comemorativo

Em Configurações da loja, o admin escolhe o tema principal (Tema clássico ou Tema
azul, este com fundo fixo ou variando sutilmente) e, separado, o tema
comemorativo sobreposto (`theme_celebration`: `nenhum` é o padrão sem
decoração; `natal` é a comemoração atual). O comemorativo fica por cima de
qualquer tema principal, sem substituí-lo, e novas comemorações (fim de ano,
Páscoa etc.) entram como novos valores dessa mesma opção. Festões verdes com pisca-pisca usam a biblioteca
[christmas-lights](https://github.com/ZachrissonDev/christmas-lights)
(MIT, © czachrisson), vendorizada em `site/natal/christmas-lights.js` com a
licença em `site/natal/LICENSE-christmas-lights.txt`; guirlanda, ramo,
festão e cordão de lâmpadas são vetores próprios em `site/natal/*.svg`.
