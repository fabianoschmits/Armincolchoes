import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {listingSection,matchesListingSection,listingActions} from '../admin/listing-state.js';

test('Anúncios da loja includes every announced listing, with or without stock',()=>{
 const withStock={listingState:'announced',stock:3};
 const zeroStock={listingState:'announced',stock:0};
 assert.equal(listingSection(withStock),'announced');
 assert.equal(listingSection(zeroStock),'zero');
 assert.equal(matchesListingSection(withStock,'announced-all'),true);
 assert.equal(matchesListingSection(zeroStock,'announced-all'),true,'announced zero-stock must not disappear from Anúncios');
 assert.equal(matchesListingSection({listingState:'draft',stock:3},'announced-all'),false);
 assert.equal(matchesListingSection({listingState:'paused',stock:3},'announced-all'),false);
 assert.equal(matchesListingSection({...withStock,deletedAt:'2026-12-15'},'announced-all'),false);
 assert.equal(matchesListingSection({...withStock,catalogRemovedAt:'2026-12-15'},'announced-all'),false);
 assert.deepEqual(listingActions('announced-all'),['pause','draft','delete']);
});

test('panel list is findable: alphabetical, SKU on card, family in search, 24 per page',async()=>{
 const source=await readFile(new URL('../admin/painel-admin.js',import.meta.url),'utf8');
 assert.match(source,/routeSections=\{anuncios:'announced-all'/);
 assert.match(source,/groupName\(p\)/);
 assert.match(source,/list\.length \/ 24/);
 assert.match(source,/SKU: '\+esc\(p\.sku/);
});
