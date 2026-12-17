import test from 'node:test';
import assert from 'node:assert/strict';
import {listingSection, listingActions} from '../admin/listing-state.js';
test('commercial sections are exclusive and reviewed demos are announced rather than drafts',()=>{
 const demo={status:'draft',listingState:'announced',isDemo:true,stock:3,publicationSnapshot:{product:{}}};
 assert.equal(listingSection(demo),'announced');
 assert.equal(listingSection({...demo,stock:0}),'zero');
 assert.equal(listingSection({...demo,listingState:'draft'}),'draft');
 assert.equal(listingSection({...demo,listingState:'paused'}),'paused');
 assert.equal(listingSection({...demo,deletedAt:'2026-12-08'}),'deleted');
 assert.equal(listingSection({...demo,deletedAt:'2026-12-08',catalogRemovedAt:'2026-12-08'}),'removed');
});
test('trash can only restore to a private draft or remove; returning to sales requires individual review',()=>{
 assert.deepEqual(listingActions('deleted'),['restore'],'default is not admin: permanent delete needs explicit admin');
 assert.deepEqual(listingActions('deleted',true),['restore','remove']);
 assert.deepEqual(listingActions('deleted',false),['restore']);
 assert.deepEqual(listingActions('announced'),['pause','draft','delete']);
 assert.deepEqual(listingActions('zero'),['pause','draft','delete']);
 assert.deepEqual(listingActions('paused'),['draft','delete']);
 assert.deepEqual(listingActions('draft'),['delete']);
 assert.deepEqual(listingActions('removed'),[]);
});
