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
  assert.match(tv,/r\.cat==='Camas box'/);assert.match(tv,/REFRESH_MS=60000/);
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
  assert.match(tv,/store_settings_public\?select=tv_mode,tv_product_ids,tv_seconds,tv_theme,tv_celebration/);
  assert.match(tv,/tv_mode!=='selecionados'/);
});
test('TV: temas azul/padrao, comemorativo fixo, 10x menor',()=>{
  assert.match(tv,/data-tv-theme="padrao"/);assert.match(tv,/Playfair Display/);
  assert.match(tv,/data-tv-celebration="natal"/);assert.match(tv,/class="celebration"/);
  assert.match(tv,/\.installments\{margin-top:1\.2vh;font-size:clamp\(18px,1\.9vw,36px\)/);
});
test('TV Natal: faixas reservadas sem texto por baixo, pisca aleatorio individual',()=>{
  assert.match(tv,/data-tv-celebration="natal"\] \.stage\{padding-top:8\.2vh;padding-bottom:6\.4vh\}/);
  assert.match(tv,/\.celebration\{[^}]*z-index:1/);
  assert.match(tv,/className='bulb'/);assert.match(tv,/Math\.random\(\)\*1\.7/);
  assert.match(tv,/@keyframes twinkle/);
});
