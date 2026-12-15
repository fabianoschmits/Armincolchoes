import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { buildStorefront } from '../scripts/storefront.mjs';

const generated=async()=>{
 const source=await readFile(new URL('../site/app.js',import.meta.url),'utf8');
 return buildStorefront(source,{supabaseUrl:'https://abcdefghijklmnopqrst.supabase.co',supabasePublishableKey:'sb_publishable_test'});
};

test('carrinho: nenhum texto visível de seleção como carrinho',async()=>{
 const out=await generated();new vm.Script(out);
 for(const bad of ['Adicionar à seleção','Minha seleção','Sua seleção','Resumo da seleção','Enviar seleção','adicionados à seleção','Adicionar todos à seleção'])
  assert.ok(!out.includes(bad),bad);
 for(const good of ['Adicionar ao carrinho','Meu carrinho','Seu carrinho está vazio','Produto adicionado ao carrinho','Enviar carrinho pelo WhatsApp'])
  assert.ok(out.includes(good),good);
 // Chaves de dados salvos do visitante continuam as mesmas (compatibilidade).
 assert.ok(out.includes("store('cart'")||out.includes('store("cart"')||out.includes("save('cart'"));
});

test('comparar: botão sem estado grudado, barra flutuante e página própria',async()=>{
 const out=await generated();
 assert.ok(!out.includes('data-compare='),'checkbox de comparar removido');
 assert.ok(out.includes('data-action="compare-add"'));
 assert.ok(out.includes('compare-float'));
 assert.ok(out.includes('Comparar agora'));
 assert.ok(out.includes('compare-picker-select'));
 assert.ok(out.includes('Limpar comparação'));
 assert.ok(out.includes('Remover da comparação'));
 assert.ok(out.includes('Você pode comparar até 3 produtos'));
});

test('hero mobile: altura do enquadramento original, sem espremer a foto',async()=>{
 const css=await readFile(new URL('../site/style.css',import.meta.url),'utf8');
 assert.ok(!css.includes('.herocarousel .hero{height:335px'),'altura que cortava foto/selo removida');
 assert.match(css,/\.herocarousel \.hero\{height:546px;min-height:546px;max-height:546px;grid-template-rows:minmax\(316px,1fr\) 230px\}/);
 assert.match(css,/\.herocarousel \.hero\{height:510px/);
});

test('carrossel: fonte encolhe para caber, sem cortar título',async()=>{
 const out=await generated();
 assert.ok(out.includes('function fitHeroText'));
 assert.ok(out.includes('fitHeroText();scheduleSlide()'));
 const css=await readFile(new URL('../site/style.css',import.meta.url),'utf8');
 assert.match(css,/\.herocarousel \.hero h1\{min-height:2\.24em\}/);
});
