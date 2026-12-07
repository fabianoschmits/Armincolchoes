# Importação e validação do Armincolchoes

Em 7 de dezembro de 2026, o projeto foi preparado em `C:\MeusProjetos\armincolchoes`, preservando o snapshot publicado e sem criar outra pasta Armincolchoes. Não houve alteração de layout, identidade, animações ou comportamento do frontend.

## Arquivos e configuração

- Todos os 65 arquivos do ZIP estão presentes. A comparação SHA-256 com o arquivo original encontrou mudanças somente em `package.json` (CLI Supabase) e `.gitignore` (exclusão do ZIP redundante). O ZIP permanece localmente.
- Os 45 arquivos de `site/` continuam idênticos ao manifesto, incluindo logo, CSS, HTML, JavaScript, catálogo e ilustrações. As quatro migrations SQL e os documentos originais também foram preservados.
- A comparação HTTP confirmou os 44 arquivos públicos idênticos à produção. `site/vercel.json` não é servido pela Vercel e permanece preservado localmente.
- Adicionados `package-lock.json`, `.gitattributes`, configuração local Supabase, este relatório, instruções complementares e três capturas em `docs/validation/`.
- `.gitattributes` impede conversão dos finais de linha de `site/` em outros computadores. `.env`, `node_modules/`, `dist/`, caches e dados temporários da CLI ficam fora do Git.
- A raiz mantém `site/`, `scripts/`, `docs/` e `supabase/`. O build gera `dist/` com 44 arquivos públicos; migrations, documentação e credenciais ficam fora da distribuição.

## Verificações executadas

Ambiente: Node.js 22.17.0, npm 11.7.0 e Supabase CLI 3.5.0 fixada como dependência de desenvolvimento. Navegador Chromium, desktop de 1280 px e viewport móvel de 390 × 844 px; não foi usado aparelho físico.

| Verificação | Resultado observado |
| --- | --- |
| `npm run verify` | 45 hashes e tamanhos corretos; JavaScript válido; 64 produtos, sete marcas e seis indisponíveis. |
| `npm run dev` | Servidor em `127.0.0.1:4173`; loja e `/painel` responderam com HTTP 200. |
| `npm run build` | Concluído; 44 arquivos em `dist/`, sem `.env`, SQL, docs ou scripts de manutenção. |
| `npm audit` | Zero vulnerabilidades reportadas nas dependências instaladas. |
| `supabase config validate` | Configuração local válida, sem erros ou avisos; nenhum remoto vinculado. |
| Home e marcas | Logo e imagem principal carregaram; seleção da oferta funcionou; avanço e retorno do carrossel de sete marcas funcionaram. |
| Catálogo e filtros | Grade com 64 itens; pesquisa Wellness retornou cinco; marca Herval retornou sete; tamanho Queen retornou 19; ofertas retornaram 25. |
| Favoritos, carrinho e comparação | Favorito persistiu após recarregar; carrinho atualizou quantidade e totais; comparação exibiu os dois produtos escolhidos. |
| Produto e fotos | Segunda foto local carregou; produto indisponível exibiu aviso sem compra ou preço principal. |
| Guia | Tela e contagens iniciais carregam; seleção de tamanho reproduziu a falha preexistente descrita abaixo. |
| Boas práticas | Nove cuidados e seis itens de checklist; marcação persistiu após recarregar; reinício desmarcou a lista. |
| Painel | Indicadores iniciais 64/58/6/0; criação e edição de rascunho persistiram após recarregar; publicação permaneceu desativada. |
| Estoque | Retirada com Aplicar passou saldo de 1 para 0 e ocultou preço no painel; reposição com preço R$ 2.890 restaurou saldo 1; tentativa de retirada de 2 com saldo 1 desativou Aplicar. |
| Isolamento do modo demo | Alteração do estoque no painel não removeu a compra de Wellness no catálogo público. Dados do painel continuam locais. |
| Responsividade | Home, menu, grade/filtros/ofertas e editor do painel funcionaram no viewport de 390 px, sem rolagem horizontal nas telas inspecionadas. |
| Console | Sem erros ou avisos nas duas abas de validação. |
| Segurança do servidor | `.env`, travessia de diretórios, migrations, docs e manifesto retornaram 404; POST retornou 405. Servidor restrito ao loopback. |

As URLs de imagens e fontes externas permanecem originais; não houve download integral nem garantia de disponibilidade de todos os recursos de terceiros.

Os testes usaram dados fictícios no navegador local. Permanecem nesse navegador um rascunho identificado como “Validação local — rascunho editado” e o histórico de retirada/reposição de Wellness. Nada foi publicado ou enviado ao banco. Nenhum pedido ou pagamento foi concluído.

## Pendências preexistentes preservadas

1. **Guia de colchões:** `options()` não define `value` explícito; `updateGuide()` acrescenta a contagem ao texto da opção. Ao selecionar “Queen (19)”, o valor deixa de ser “Queen” e o resultado passa a zero. Causa localizada em `site/app.js`, linhas 43 e 54–59. O filtro normal do catálogo funciona. Correção futura precisa ser autorizada para alterar o snapshot.
2. **Frete demonstrativo:** CEP 95800-000 calcula R$ 29 no carrinho, mas entrega no checkout soma R$ 79. Com subtotal R$ 2.890, os totais observados foram R$ 2.919 e R$ 2.969. Causa em `site/app.js`, linhas 79–80. Nenhuma compra foi concluída.

## Supabase

Por decisão do proprietário, continuar sem aplicar o banco nesta etapa. `.env` foi criado a partir do modelo, sem credenciais preenchidas pelo agente. CLI e `supabase/config.jsonc` estão prontos; exposição automática de novas tabelas e seed adicional foram desativados na configuração **local**. Isso não modifica as opções de um projeto remoto.

As quatro migrations foram analisadas estaticamente. O seed contém 64 IDs únicos, sete marcas, seis produtos sem estoque e todos os produtos como `draft/is_demo=true`; a constraint impede publicação dos demonstrativos. A view pública deve iniciar vazia em um banco novo.

Não foram executados link, histórico remoto, dry-run, aplicação SQL ou testes reais de RLS, permissões, funções e Storage. O próximo procedimento está em [supabase/SETUP.md](../supabase/SETUP.md).

Antes de uso real, validar a proteção entre as migrations de schema e RLS, os grants efetivos e a escrita de staff no bucket público. As consultas originais de verificação não substituem testes com anon, cliente e vendedor. O frontend continua sem Supabase, login real ou pagamentos.

## GitHub e Vercel

Conta conectada conferida: `fabianoschmits`. O repositório não existia e foi criado como privado: [fabianoschmits/Armincolchoes](https://github.com/fabianoschmits/Armincolchoes), branch local `main`, remoto HTTPS sem token na URL. O commit desta importação pode ser identificado por `git log -1`; o hash e a confirmação do push são informados na entrega da conversa.

Projeto Vercel preservado: `armincolchoes`, ID `prj_OcQAim6m95cM298ZUO72ycYmZony`. O alias `armincolchoes.vercel.app` apontava para o deployment original `dpl_9ZMMNna2AMy14Ka79VPWaZVhVxCH`, READY/production. Nenhum deployment, conexão GitHub ou alteração de configuração remota foi realizado nesta importação.

Integração futura preparada em [VERCEL_SETUP.md](VERCEL_SETUP.md): build `npm run build`, saída `dist`, `cleanUrls`, `/painel` e `noindex` preservados. Preview e mudança do fluxo de deploy permanecem para a etapa autorizada; produção exige validação da preview e autorização do proprietário.

## Evidências visuais

- [Loja desktop](validation/loja-desktop.jpg)
- [Loja no viewport móvel](validation/loja-mobile.jpg)
- [Editor do painel no viewport móvel](validation/painel-mobile.jpg)
