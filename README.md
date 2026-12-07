# Armincolchoes
Exportação da versão publicada em 07/12/2026 em https://armincolchoes.vercel.app, deployment dpl_9ZMMNna2AMy14Ka79VPWaZVhVxCH.
## Rodar no desktop
Requer Node.js 20+. Extraia o ZIP em C:\MeusProjetos\Armincolchoes (uma única pasta). Abra o terminal na raiz.
- npm run verify — confere SHA-1 e tamanho dos 45 arquivos de produção.
- npm run dev — loja http://localhost:4173 e painel http://localhost:4173/painel.
- npm run build — gera dist/ com somente arquivos públicos para Vercel.
## Estrutura
- site/: snapshot fiel dos 45 arquivos de origem, incluindo JS/CSS/HTML, 34 ilustrações de produtos, logo, fallback e marca local; 64 itens, 7 marcas, 6 indisponíveis.
- manifest-source.json: hashes e tamanhos de todos os arquivos do snapshot. Todos foram comparados com o deployment de origem antes da montagem.
- supabase/migrations/: quatro migrations novas: schema, RLS, estoque/storage e catálogo demonstrativo.
- .env.example: modelo sem segredos. Copie como .env local; o .gitignore bloqueia o envio de credenciais.
- PROMPT_CODEX.md: instruções para o Codex.
- docs/DESIGN_SYSTEM.md: regras visuais do projeto.
- scripts/: servidor local, build e verificação.
## Limites
O snapshot é idêntico aos arquivos de origem; imagens e fontes externas continuam com suas URLs originais. Não há cópia binária das imagens de terceiros no ZIP; assets-external.json lista as referências e npm run assets:cache é opcional, sujeito a disponibilidade e direitos de uso. O cache não altera a loja. As nove ilustrações de Boas práticas estão no JS original.
O painel continua demonstrativo, sem login obrigatório, alterações em localStorage e sem publicar. Nenhum dado particular do navegador foi exportado. Não há credenciais, pagamento real ou Supabase conectado. As migrations novas são preparadas, mas ainda precisam ser aplicadas e testadas em um projeto Supabase dedicado.
Não publique a versão demonstrativa como loja comercial real. Confirme imagens, marcas, dados, preços, estoque, LGPD, autenticação, permissões e checkout.
