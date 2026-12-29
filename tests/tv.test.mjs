import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const tv=await readFile(new URL('../site/tv.html',import.meta.url),'utf8');
const build=await readFile(new URL('../scripts/build.mjs',import.meta.url),'utf8');
const index=await readFile(new URL('../site/index.html',import.meta.url),'utf8');
test('TV: sem link no site, noindex, tela cheia',()=>{
  assert.match(tv,/noindex,nofollow/);assert.match(tv,/requestFullscreen/);
  assert.doesNotMatch(index,/href="\/tv"/);
});
test('TV: so conjuntos completos, atualiza sozinha sem recarregar',()=>{
  assert.match(tv,/r\.cat==='Camas box'/);assert.match(tv,/REFRESH_MS=30000/);
  assert.match(tv,/setInterval/);assert.doesNotMatch(tv,/location\.reload/);
});
test('TV: promocao riscada com destaque e animacoes variadas',()=>{
  assert.match(tv,/<s>/);assert.match(tv,/Você economiza/);assert.match(tv,/\.promo \.price/);
  for(const n of [0,1,2,3,4])assert.match(tv,new RegExp('anim-'+n));
});
test('TV: sem foto cadastrada (fallback/mock) nao aparece',()=>{
  assert.match(tv,/v==='\/fallback\.svg'/);assert.match(tv,/if\(!img\)return null/);
  assert.doesNotMatch(tv,/img:images\[0\]\|\|validImage\(r\.img\)\|\|'\/fallback\.svg'/);
});
test('TV: config publica injetada no build',()=>{assert.match(build,/ARMIN_TV_CONFIG/)});

test('TV: admin gerencia selecao, ordem e tempo',()=>{
  assert.match(tv,/store_settings_public\?select=tv_mode,tv_product_ids,tv_seconds,tv_theme,tv_celebration,tv_messages,tv_message_seconds,tv_message_every,max_installments/);
  assert.match(tv,/tv_mode!=='selecionados'/);
});
test('TV: temas azul/padrao, comemorativo fixo, 10x menor',()=>{
  assert.match(tv,/data-tv-theme="padrao"/);assert.match(tv,/Playfair Display/);
  assert.match(tv,/data-tv-celebration="natal"/);assert.match(tv,/class="celebration"/);
  assert.match(tv,/\.installments\{margin-top:1vh;font-size:clamp\(15px,min\(1\.9vw,4\.2vh\),36px\)/);
});
test('TV Natal: faixas reservadas sem texto por baixo, pisca de antes forte aleatorio',()=>{
  assert.match(tv,/--lights-h:clamp\(40px,8\.6vh,92px\)/);assert.doesNotMatch(tv,/garland|festao/);
  assert.match(tv,/data-tv-celebration="natal"\] \.stage\{padding-top:calc\(var\(--lights-h\) \+ \.6vh\)\}/);
  assert.match(tv,/\.celebration \.lights\{[^}]*height:var\(--lights-h\)/);
  assert.match(tv,/\.glow\{[^}]*height:calc\(var\(--lights-h\) \+ 44px\)[^}]*auto var\(--lights-h\)/);
  assert.doesNotMatch(tv,/min-height:(48|34)px/);
  assert.match(tv,/pisca-tv\.svg/);assert.match(tv,/className='glow'/);
  assert.match(tv,/@keyframes piscaGlow/);
});
test('TV horizontal: preenche a tela, sem branco lateral, preco visivel',()=>{
  assert.match(tv,/viewport-fit=cover/);
  assert.match(tv,/\.stage\{[^}]*width:100dvw/);
  assert.match(tv,/env\(safe-area-inset-left\)/);
  assert.match(tv,/max-height:620px/);
});
test('TV: previa ao vivo no admin antes de salvar',async()=>{
  assert.match(tv,/preview.*===?'1'|preview\)==='1'/);
  assert.match(tv,/armin-tv-preview/);assert.match(tv,/armin-tv-preview-ready/);
  assert.match(tv,/body\.preview #fullscreen\{display:none\}/);
  const commercial=await readFile(new URL('../admin/commercial.js',import.meta.url),'utf8');
  assert.match(commercial,/id="tv-preview-frame" src="\/tv\?preview=1"/);
  assert.match(commercial,/sendTvPreview/);assert.match(commercial,/tv_product_ids:\[\.\.\.tvOrdered\]/);
  const css=await readFile(new URL('../admin/painel-admin.css',import.meta.url),'utf8');
  assert.match(css,/\.tv-preview\{aspect-ratio:16\/9/);
});
test('TV layout: frase maior a direita, logo original no canto esquerdo sem sobrepor a foto',()=>{
  assert.match(tv,/header\{position:relative;display:grid;grid-template-columns:auto 1fr/);
  assert.match(tv,/header img\{height:min\(60px,8\.5vh\);width:auto\}/);assert.match(tv,/src=\"\/eletro-armin-logo-horizontal\.svg\"/);
  assert.doesNotMatch(tv,/header img\{[^}]*(104px|translateY|drop-shadow)/);
  assert.match(tv,/\.headline\{justify-self:end;margin-right:1\.8vw[^}]*font-size:clamp\(20px,min\(3\.4vw,7\.4vh\),58px\)[^}]*text-align:right/);
  assert.match(tv,/\.badge\{position:absolute;bottom:24px;left:24px/);
});
test('TV: fila nova entra na troca, sem interromper o atual nem recarregar',()=>{
  assert.match(tv,/pendingProducts=fresh/);
  assert.match(tv,/if\(pendingProducts\)\{[\s\S]*?products=pendingProducts/);
  assert.doesNotMatch(tv,/render\(products\[index\]\)\}else show/);
  assert.match(tv,/addEventListener\('online'/);
  assert.match(tv,/Math\.min\(60000,5000\*Math\.pow/);
  assert.match(tv,/currentDuration\+15000/);
});
test('TV: mensagens elegantes da loja entre anuncios, pouco frequentes',()=>{
  assert.match(tv,/A qualidade é o nosso melhor produto/);
  assert.match(tv,/Um andar inteiro/);
  assert.match(tv,/Dormir bem é qualidade de vida/);
  assert.match(tv,/Pra escolher, tem que ver/);
  assert.match(tv,/scheduleNextMessage/);assert.match(tv,/tv_message_every/);assert.match(tv,/messageSeconds\(\)\*1000/);
  assert.match(tv,/adsSinceMessage>=nextMessageAfter/);
  assert.match(tv,/class="interstitial slide"/);
  assert.match(tv,/messageNextIndex=i/);
  assert.match(tv,/show\(messageNextIndex\)/);
});
test('TV: mensagem segue temas e Natal so no comemorativo',()=>{
  assert.match(tv,/data-tv-theme="padrao"\] \.interstitial/);
  assert.match(tv,/data-tv-celebration="natal"\] \.interstitial/);
  assert.match(tv,/Natal, Doce Lar/);
  assert.match(tv,/m\.celebration!=='natal'\|\|natal/);
  assert.match(tv,/body\.showing-message \.headline\{opacity:0\}/);
});

test('TV frases: admin edita/cria/exclui/ativa, tempo e frequencia',async()=>{
  const commercial=await readFile(new URL('../admin/commercial.js',import.meta.url),'utf8');
  assert.match(commercial,/Frases entre os anúncios/);
  assert.match(commercial,/tv-message-new/);assert.match(commercial,/tv-message-delete/);
  assert.match(commercial,/data-tv-message-field="active"/);
  assert.match(commercial,/tv_message_every/);assert.match(commercial,/tv_message_seconds/);
  const model=await readFile(new URL('../admin/commercial-model.js',import.meta.url),'utf8');
  assert.match(model,/result\.tv_messages=/);assert.match(model,/tv_message_seconds/);
  const migration=await readFile(new URL('../supabase/migrations/20261217000200_tv_frases.sql',import.meta.url),'utf8');
  assert.match(migration,/tv_messages jsonb/);assert.match(migration,/A qualidade é o nosso melhor produto/);
  assert.match(tv,/messagePool\(\)\.length/);
});
