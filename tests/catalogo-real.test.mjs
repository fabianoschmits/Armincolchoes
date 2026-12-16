import test from 'node:test';import assert from 'node:assert/strict';import {readFile,readdir} from 'node:fs/promises';
import {normalizeCatalog} from '../scripts/storefront.mjs';
test('real catalog migration: 91 SKUs, A1 prices, W/S/P terms without values, demo deleted',async()=>{
 const sql=await readFile(new URL('../supabase/migrations/20261215000500_catalogo_real.sql',import.meta.url),'utf8');
 const data=JSON.parse(sql.match(/\$json\$([\s\S]*?)\$json\$/)[1]);
 assert.equal(data.length,91);
 assert.equal(data.reduce((a,p)=>a+p.stock,0),547);
 assert.ok(data.every(p=>p.price>1&&p.sku));
 assert.ok(data.every(p=>!/R\$/.test(p.payment_terms)));
 assert.equal(data.filter(p=>p.payment_terms.includes('entrada + 9')).length,19);
 assert.match(sql,/delete from public\.products where is_demo/);
 assert.ok(!data.some(p=>['21691','21692','21928','19250','21616','19542','21587'].includes(p.sku)),'refused refs excluded');
 const manifest=JSON.parse(await readFile(new URL('../site/produtos-reais/manifest.json',import.meta.url),'utf8'));
 const fotos=[...new Set(Object.values(manifest.galeria_por_sku).flat())];
 assert.equal(fotos.length,241); // 162 padronizadas (81 SKUs x quarto+fundo) + 79 fotos reais de detalhe
 assert.equal(Object.values(manifest.galeria_por_sku).filter(g=>g.length).length,81);
 for(const url of fotos){const file=await readFile(new URL('../site'+url,import.meta.url),'utf8');assert.match(file,/data:image\/jpeg;base64,/);}
 const rows=data.map(p=>({id:p.id,name:p.name,brand:p.brand,cat:p.category,type:p.technology,size:p.size,comfort:p.comfort,available:true,price:p.price,payment_terms:p.payment_terms,img:p.images[0]||'/fallback.svg',images:p.images}));
 const normalized=normalizeCatalog(rows);
 assert.equal(normalized.filter(p=>p.img.startsWith('/produtos-reais/')).length,70);
 assert.ok(normalized.every(p=>p.images.length<=4));
 assert.ok(normalized.every(p=>p.paymentTerms.includes('a combinar com o vendedor')));
});
test('reference photos published and only real brands listed',async()=>{
 const manifest=JSON.parse(await readFile(new URL('../site/produtos-reais/manifest.json',import.meta.url),'utf8'));
 const refs=[...new Set(Object.values(manifest.referencias_por_sku).flat())];
 assert.equal(refs.length,14);
 for(const url of refs){const file=await readFile(new URL('../site'+url,import.meta.url),'utf8');assert.match(file,/data:image\/jpeg;base64,/);}
 assert.equal(Object.values(manifest.galeria_por_sku).filter(g=>g.length).length,81);
 const app=await readFile(new URL('../site/app.js',import.meta.url),'utf8');
 const brandList=app.match(/const brandList=(\[.*?\]);/)[1];
 for(const name of ['Anjos','Gazin','Inducol','King Koil','Pikolin','Probom'])assert.ok(brandList.includes('"'+name+'"'),name);
 for(const name of ['Castor','Ecoflex','Herval','Ortobom'])assert.ok(!brandList.includes(name),name);
 const sql=await readFile(new URL('../supabase/migrations/20261215000700_fotos_referencias_marcas.sql',import.meta.url),'utf8');
 assert.match(sql,/update public\.brands set active=false/);
});

test('5 referencias do print: preco a combinar, sku visivel, sem 19542/21587',async()=>{
 const sql=await readFile(new URL('../supabase/migrations/20261215000800_cinco_referencias.sql',import.meta.url),'utf8');
 const data=JSON.parse(sql.match(/\$json\$([\s\S]*?)\$json\$/)[1]);
 assert.deepEqual(data.map(p=>p.sku).sort(),['19250','21616','21691','21692','21928']);
 assert.ok(data.every(p=>p.price===1&&p.images.length>=1&&p.features.includes(p.sku)));
 const rows=data.map(p=>({id:p.id,sku:p.sku,name:p.name,brand:p.brand,cat:p.category,type:p.technology,size:p.size,comfort:p.comfort,available:true,price:p.price,payment_terms:p.payment_terms,img:p.images[0],images:p.images}));
 const normalized=normalizeCatalog(rows);
 assert.ok(normalized.every(p=>p.available&&p.priceOnRequest&&p.price===0&&p.sku));
});
