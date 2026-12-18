import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {listingSection,matchesListingSection,listingActions} from '../admin/listing-state.js';

test('Anúncios da loja includes every announced listing, with or without stock',()=>{
 const withStock={listingState:'announced',stock:3};
 const zeroStock={listingState:'announced',stock:0};
 assert.equal(listingSection(withStock),'announced');
 assert.equal(listingSection(zeroStock),'announced');
 assert.equal(matchesListingSection(withStock,'announced-all'),true);
 assert.equal(matchesListingSection(zeroStock,'announced-all'),true,'announced zero-stock must not disappear from Anúncios');
 assert.equal(matchesListingSection({listingState:'draft',stock:3},'announced-all'),false);
 assert.equal(matchesListingSection({listingState:'paused',stock:3},'announced-all'),false);
 assert.equal(matchesListingSection({...withStock,deletedAt:'2026-12-15'},'announced-all'),false);
 assert.equal(matchesListingSection({...withStock,catalogRemovedAt:'2026-12-15'},'announced-all'),false);
 assert.deepEqual(listingActions('announced-all'),['pause','draft','delete']);
});

test('panel card shows size with measures and code labelled Código, never SKU',async()=>{
 const source=await readFile(new URL('../admin/painel-admin.js',import.meta.url),'utf8');
 assert.match(source,/routeSections=\{anuncios:'announced-all'/);
 assert.match(source,/groupName\(p\)/);
 assert.match(source,/list\.length \/ 24/);
 assert.match(source,/Tamanho: '\+esc\(productSizeLabel\(p\)\)/);
 assert.match(source,/Código: '\+esc\(p\.sku/);
 assert.match(source,/placeholder="Nome, marca ou código"/);
 assert.match(source,/field\('sku','Código'\)/);
 assert.doesNotMatch(source,/SKU/);
});

import {matchesProductSearch} from '../admin/listing-state.js';
test('panel search finds real products by name, code, accent/case-insensitive, any term order',()=>{
 const lazzari={name:'Colchão Lazzari com Pillow',brand:'Gazin',size:'King',color:'Cinza',sku:'21691'};
 const newVip={name:'Colchão New Vip com Pillow',brand:'Gazin',size:'Casal',color:'Bege',sku:'21928'};
 const frankfurt={name:'Colchão Frankfurt SoftGel com Pillow',brand:'Inducol',size:'Casal',color:'',sku:'19250'};
 const opala={name:'Colchão Opala',brand:'Gazin',size:'Casal',color:'',sku:'12345'};
 for(const [product,q] of [[lazzari,'Lazzari'],[lazzari,'lazz'],[lazzari,'Gazin Lazzari'],[lazzari,'colchao cinza'],[lazzari,'21691'],[newVip,'new vip'],[newVip,'VIP bege'],[newVip,'21928'],[frankfurt,'frankfurt softgel'],[frankfurt,'Inducol Frankfurt'],[opala,'OPALA'],[opala,'opala casal']])
  assert.equal(matchesProductSearch(product,q,'Família teste'),true,q);
 assert.equal(matchesProductSearch(lazzari,'frankfurt'),false);
 assert.equal(matchesProductSearch(lazzari,''),true);
});
test('panel search is live while typing, not only on submit',async()=>{
 const source=await readFile(new URL('../admin/painel-admin.js',import.meta.url),'utf8');
 assert.match(source,/event\.target\.id==='query'/);
 assert.match(source,/matchesProductSearch\(p, query, groupName\(p\)\)/);
});
