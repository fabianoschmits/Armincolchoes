import test from 'node:test';
import assert from 'node:assert/strict';
import { createAdminBackend, normalizeBackendError } from '../admin/backend.js';

const config = { adminMode: 'supabase', supabaseUrl: 'https://example.supabase.co', supabasePublishableKey: 'sb_publishable_test' };

// Only the SDK boundary is replaced: the real adapter must authorize, map, and build every request.
function fixture(overrides = {}) {
  const state = {
    user: { id: 'u1', email: 'staff@example.test', user_metadata: { full_name: 'Pessoa', role: 'admin' } },
    staff: { user_id: 'u1', role: 'admin', active: true },
    brands: [{ id: 7, name: 'Inducol', active: true }],
    products: [{ id: 'p1', name: 'Anúncio', brand_id: 7, stock: 2, price: 100, updated_at: '2026-12-07T12:00:00.123456Z', product_images: [], stock_movements: [], deleted_at: null }],
    requests: [], rpcError: null, signsOut: 0, signOutOptions: [], authCallback: null, insideAuthCallback: false,
    ...overrides
  };
  const client = {
    auth: {
      async getUser() { state.requests.push({ kind: 'getUser' }); return { data: { user: state.user }, error: state.userError ?? null }; },
      async signInWithPassword(credentials) { state.requests.push({ kind: 'signIn', credentials }); return { data: { user: state.user }, error: state.signInError ?? null }; },
      async updateUser(attributes) { state.requests.push({ kind: 'updateUser', attributes }); return { data: { user: state.user }, error: null }; },
      async setSession(tokens){state.requests.push({kind:'setSession',tokens});return {data:{session:tokens},error:null};},
      async signOut(options) { state.signsOut++; state.signOutOptions.push(options); return { error: state.signOutError ?? null }; },
      onAuthStateChange(callback) { state.authCallback = callback; return { data: { subscription: { unsubscribe() { state.authCallback = null; } } } }; }
    },
    from(table) {
      const request = { kind: 'read', table, filters: [] };
      state.requests.push(request);
      const query = {
        select(columns) { request.columns = columns; return query; },
        eq(column, value) { request.filters.push(['eq', column, value]); return query; },
        is(column, value) { request.filters.push(['is', column, value]); return query; },
        order() { return query; },
        maybeSingle() { request.single = true; return query; },
        single() { request.single = true; return query; },
        then(resolve, reject) {
          let rows = table === 'staff' ? (state.staff ? [state.staff] : []) : state[table] ?? [];
          rows = rows.filter(row => request.filters.every(([, column, value]) => row[column] === value));
          if (table === 'products' && state.productReadGate) {
            state.productReadStarted?.();
            return state.productReadGate.then(() => ({ data: request.single ? rows[0] ?? null : rows, error: null })).then(resolve, reject);
          }
          return Promise.resolve({ data: request.single ? rows[0] ?? null : rows, error: state.readError ?? null }).then(resolve, reject);
        }
      };
      return query;
    },
    async rpc(name, args) {
      state.requests.push({ kind: 'rpc', name, args });
      if (state.rpcError) return { data: null, error: state.rpcError };
      if (name === 'adjust_stock') state.products[0] = { ...state.products[0], stock: state.products[0].stock + args.p_delta };
      if (name === 'admin_save_product') state.products[0] = { ...state.products[0], ...args.p_product };
      if(name==='staff_save_listing'){
        const index=state.products.findIndex(row=>row.id===args.p_product.id);
        const row={...args.p_product,stock:args.p_stock,status:'draft',listing_state:'draft',deleted_at:null,updated_at:'2026-12-09T12:00:00Z',product_images:args.p_images.map((url,position)=>({url,position})),stock_movements:[]};
        if(index<0)state.products.push(row);else state.products[index]={...state.products[index],...row};
      }
      return { data: name === 'admin_soft_delete_products' ? args.p_product_ids.map(id => ({ product_id: id, deleted_at: '2026-12-07T15:00:00Z' })) : state.products[0], error: null };
    },
    storage: {
      from(bucket) {
        return {
          async upload(path, file, options) { state.requests.push({ kind: 'upload', bucket, path, size: file.size, options }); return { data: { path }, error: state.storageError ?? null }; },
          async copy(source,target){state.requests.push({kind:'copyImage',bucket,source,target});return {data:{path:target},error:state.copyError??null};},
          async createSignedUrl(path, expiresIn) { state.requests.push({ kind: 'signImage', bucket, path, expiresIn }); return { data: { signedUrl: `https://example.test/signed/${path}` }, error: state.storageError ?? null }; }
        };
      }
    }
  };
  const request=async(url,options)=>{state.requests.push({kind:'request',url,body:JSON.parse(options.body)});return {ok:true,async json(){return {data:{access_token:'access',refresh_token:'refresh'}};}};};
  return { state, backend: createAdminBackend(config, { client,request }) };
}

test('identity comes from verified user and active staff, never the role in metadata', async () => {
  const { backend, state } = fixture({ staff: { user_id: 'u1', role: 'seller', active: true } });
  assert.deepEqual(await backend.getIdentity(), { id: 'u1', email: 'staff@example.test', fullName: 'Pessoa', role: 'seller',phone:'' });
  assert.ok(state.requests.some(r => r.kind === 'getUser'));
  state.staff.active = false;
  assert.equal(await backend.getIdentity(), null);
  await assert.rejects(backend.signIn('staff@example.test', 'test-password'), { code: 'ACCESS_DENIED' });
  assert.ok(state.signsOut > 0);
});

test('both email and name login pass through the persistently limited staff endpoint',async()=>{
 const {backend,state}=fixture();await backend.signIn('staff@example.test','password');await backend.signIn('Pessoa','password');
 assert.deepEqual(state.requests.filter(row=>row.kind==='request').map(row=>[row.url,row.body.name]),[['/api/staff-login','staff@example.test'],['/api/staff-login','Pessoa']]);
 assert.equal(state.requests.filter(row=>row.kind==='signIn').length,0);assert.equal(state.requests.filter(row=>row.kind==='setSession').length,2);
});

test('duplication copies private images to the new id after creating a stock-zero draft',async()=>{
 const reference='storage://armin-drafts/p1/837dd734-38a5-4c4d-8b41-124b60e9ddff.png';
 const {backend,state}=fixture();state.products[0].product_images=[{position:0,url:reference}];
 const copy=await backend.duplicateProduct({id:'p1'});
 assert.notEqual(copy.id,'p1');assert.equal(copy.stock,0);assert.equal(copy.status,'draft');assert.equal(copy.sku,'');
 const storage=state.requests.find(row=>row.kind==='copyImage');assert.equal(storage.source,reference.replace('storage://armin-drafts/',''));assert.ok(storage.target.startsWith(copy.id+'/'));
 assert.deepEqual(copy.images,['storage://armin-drafts/'+storage.target]);assert.ok(!copy.images.includes(reference));
 const writes=state.requests.filter(row=>row.name==='staff_save_listing');assert.equal(writes.length,2);assert.equal(writes[0].args.p_images.length,0);assert.ok(writes.every(row=>row.args.p_stock===0&&row.args.p_publish===false));
});

test('duplication fails closed on private copy errors and never binds the old id image',async()=>{
 const {backend,state}=fixture({copyError:{status:500}});state.products[0].product_images=[{position:0,url:'storage://armin-drafts/p1/837dd734-38a5-4c4d-8b41-124b60e9ddff.png'}];
 await assert.rejects(backend.duplicateProduct({id:'p1'}),/rascunho duplicado foi criado/);
 assert.equal(state.products.length,2);assert.deepEqual(state.products[1].product_images,[]);assert.equal(state.requests.filter(row=>row.name==='staff_save_listing').length,1);
});

test('new management writes validate payloads and restrict delivery, settings and statistics to admins',async()=>{
 const {backend,state}=fixture({staff:{user_id:'u1',role:'seller',active:true}});
 await assert.rejects(backend.saveBrand({name:'Marca',website:'javascript:alert(1)'}),{code:'VALIDATION'});
 await assert.rejects(backend.saveCategory({name:''}),{code:'VALIDATION'});
 await assert.rejects(backend.saveDeliveryRegion({municipality:'Cidade',urban_price:60,rural_price:85}),{code:'ACCESS_DENIED'});
 await assert.rejects(backend.saveStoreSettings({max_installments:12}),{code:'ACCESS_DENIED'});
 await assert.rejects(backend.loadStatistics(30),{code:'ACCESS_DENIED'});
 await assert.rejects(backend.saveCollection({title:'Catálogo'},Array.from({length:31},(_,i)=>'p'+i)),{code:'VALIDATION'});
 assert.equal(state.requests.filter(row=>row.kind==='rpc').length,0);
});

test('family writes require a positive brand id before calling the RPC',async()=>{
 const {backend,state}=fixture();
 for(const brand_id of [null,'',0,-1,'invalid'])await assert.rejects(backend.saveGroup({name:'Família',brand_id}),{code:'VALIDATION'});
 assert.equal(state.requests.filter(row=>row.name==='staff_save_product_group').length,0);
 await backend.saveGroup({name:'Família',brand_id:'7'});assert.equal(state.requests.find(row=>row.name==='staff_save_product_group').args.p_group.brand_id,7);
});

test('deactivating a catalog uses the ownership-checked RPC without requiring public product ids',async()=>{
 const {backend,state}=fixture({staff:{user_id:'u1',role:'seller',active:true}}),id='f34c361e-8b5c-46a2-a1cf-5815562aba80';
 await backend.deactivateCollection(id);
 assert.deepEqual(state.requests.find(row=>row.name==='staff_deactivate_collection').args,{p_id:id});
 await assert.rejects(backend.deactivateCollection('invalid'),{code:'VALIDATION'});
 assert.equal(state.requests.filter(row=>row.name==='staff_save_collection').length,0);
});

test('lifecycle transitions pass exact reviewed versions and reject duplicates or publication bypass',async()=>{
 const {backend,state}=fixture({staff:{user_id:'u1',role:'seller',active:true}});
 await backend.transitionListings([{id:'p1',updatedAt:'2026-12-07T12:00:00.123456Z'}],'pause');
 assert.deepEqual(state.requests.find(r=>r.name==='staff_transition_listings').args,{p_targets:[{id:'p1',updatedAt:'2026-12-07T12:00:00.123456Z'}],p_action:'pause'});
 await assert.rejects(backend.transitionListings([{id:'p1',updatedAt:'2026-12-07T12:00:00Z'}],'publish'),{code:'VALIDATION'});
 await assert.rejects(backend.transitionListings([{id:'p1'},{id:'p1'}],'delete'),{code:'VALIDATION'});
});

test('trash is opt-in for management reads and removed records never return',async()=>{
 const {backend,state}=fixture();
 state.products.push({id:'trash',deleted_at:'2026-12-08T10:00:00Z',catalog_removed_at:null});
 state.products.push({id:'removed',deleted_at:'2026-12-08T10:00:00Z',catalog_removed_at:'2026-12-08T11:00:00Z'});
 assert.deepEqual((await backend.load()).products.map(p=>p.id),['p1']);
 assert.deepEqual((await backend.load({includeDeleted:true})).products.map(p=>p.id),['p1','trash']);
});

test('no user returns null and management reads require authentication', async () => {
  const { backend, state } = fixture({ user: null });
  assert.equal(await backend.getIdentity(), null);
  await assert.rejects(backend.load(), { code: 'AUTH_REQUIRED' });
  assert.equal(state.requests.filter(r => r.table === 'products').length, 0);
});

test('load excludes deleted rows and signs private images without changing canonical references', async () => {
  const ref = 'storage://armin-drafts/p1/837dd734-38a5-4c4d-8b41-124b60e9ddff.png';
  const { backend, state } = fixture();
  state.products[0].product_images = [{ position: 0, url: ref }];
  state.products.push({ id: 'deleted', deleted_at: '2026-12-06T00:00:00Z' });
  const result = await backend.load();
  assert.deepEqual(result.products.map(p => p.id), ['p1']);
  assert.equal(result.products[0].brand, 'Inducol');
  assert.equal(result.products[0].images[0], ref);
  assert.equal(backend.imageUrl(ref), 'https://example.test/signed/p1/837dd734-38a5-4c4d-8b41-124b60e9ddff.png');
  assert.equal(backend.imageUrl('/catalogo/linha-0.svg'), '/catalogo/linha-0.svg');
  const sign = state.requests.find(r => r.kind === 'signImage');
  assert.equal(sign.bucket, 'armin-drafts');
  assert.ok(sign.expiresIn >= 3600);
  await backend.signOut();
  assert.equal(backend.imageUrl(ref), '/fallback.svg');
});

test('seller can manage products, photos and stock but cannot manage team accounts', async () => {
  const { backend, state } = fixture({ staff: { user_id: 'u1', role: 'seller', active: true } });
  const product=(await backend.load()).products[0];
  await backend.saveProduct({...product,name:'Produto do vendedor'});
  await backend.deleteProducts(['p1']);
  await backend.uploadImage('p1', new Blob(['photo'], { type: 'image/png' }));
  await assert.rejects(backend.loadTeam(), { code: 'ACCESS_DENIED' });
  assert.ok(state.requests.some(r=>r.name==='admin_save_product'));
  assert.equal((await backend.adjustStock('p1', -1, 'Venda')).stock, 1);
});

test('a read started before logout cannot return private products or refill image cache', async () => {
  let release;
  let markStarted;
  const gate = new Promise(resolve => { release = resolve; });
  const started = new Promise(resolve => { markStarted = resolve; });
  const { backend, state } = fixture({ productReadGate: gate, productReadStarted: markStarted });
  const ref = 'storage://armin-drafts/p1/837dd734-38a5-4c4d-8b41-124b60e9ddff.png';
  state.products[0].product_images = [{ position: 0, url: ref }];
  const pending = backend.load();
  await started;
  await backend.signOut();
  release();
  await assert.rejects(pending, { code: 'AUTH_REQUIRED' });
  assert.equal(backend.imageUrl(ref), '/fallback.svg');
});

test('save uses transactional commercial payload and refetches the persisted model', async () => {
  const { backend, state } = fixture();
  const result = await backend.saveProduct({ id: 'p1', name: 'Novo nome', brand: 'Inducol', stock: 999, status: 'published', isDemo: false, updatedAt: '2026-12-07T12:00:00.123456Z', images: ['/catalogo/linha-0.svg'] });
  const request = state.requests.find(r => r.kind === 'rpc');
  assert.equal(request.name, 'admin_save_product');
  assert.equal(request.args.p_product.brand_id, 7);
  assert.equal(Object.hasOwn(request.args.p_product, 'stock'), false);
  assert.equal(Object.hasOwn(request.args.p_product, 'status'), false);
  assert.equal(Object.hasOwn(request.args.p_product, 'is_demo'), false);
  assert.deepEqual(request.args.p_images, ['/catalogo/linha-0.svg']);
  assert.equal(request.args.p_expected_updated_at, '2026-12-07T12:00:00.123456Z');
  assert.equal(result.name, 'Novo nome');
  assert.equal(result.stock, 2);
});

test('RPC conflicts are safe errors and stock network failures are not retried', async () => {
  const { backend, state } = fixture({ rpcError: { code: '40001', message: 'raw SQL secret details' } });
  await assert.rejects(backend.saveProduct({ id: 'p1' }), error => error.code === 'CONFLICT' && !error.message.includes('secret'));
  state.rpcError = { message: 'Failed to fetch raw SQL secret details' };
  await assert.rejects(backend.adjustStock('p1', 1, 'Reposição', 199), error => error.code === 'NETWORK' && /Recarregue o estoque/.test(error.message));
  assert.equal(state.requests.filter(r => r.kind === 'rpc' && r.name === 'adjust_stock').length, 1);
});

test('delete returns only confirmed ids and rejects invalid batch before any RPC', async () => {
  const { backend, state } = fixture();
  await assert.rejects(backend.deleteProducts([]), { code: 'VALIDATION' });
  assert.deepEqual(await backend.deleteProducts(['p1', 'p2']), ['p1', 'p2']);
  const request = state.requests.find(r => r.kind === 'rpc');
  assert.equal(request.name, 'admin_soft_delete_products');
  assert.deepEqual(request.args.p_product_ids, ['p1', 'p2']);
  assert.ok(request.args.p_reason.length > 0);
});

test('deleting one product keeps signed photos for surviving products', async () => {
  const deletedRef = 'storage://armin-drafts/p1/837dd734-38a5-4c4d-8b41-124b60e9ddff.png';
  const survivingRef = 'storage://armin-drafts/p2/57911c59-112c-4375-a5bd-561282bb6e7a.webp';
  const { backend, state } = fixture();
  state.products[0].product_images = [{ position: 0, url: deletedRef }];
  state.products.push({ id: 'p2', name: 'Outro anúncio', brand_id: 7, stock: 1, price: 120, deleted_at: null, product_images: [{ position: 0, url: survivingRef }], stock_movements: [] });
  await backend.load();
  assert.equal(backend.imageUrl(survivingRef), 'https://example.test/signed/p2/57911c59-112c-4375-a5bd-561282bb6e7a.webp');
  await backend.deleteProducts(['p1']);
  assert.equal(backend.imageUrl(deletedRef), '/fallback.svg');
  assert.equal(backend.imageUrl(survivingRef), 'https://example.test/signed/p2/57911c59-112c-4375-a5bd-561282bb6e7a.webp');
});

test('logout targets only this device and clears private cache even when revocation fails', async () => {
  const ref = 'storage://armin-drafts/p1/837dd734-38a5-4c4d-8b41-124b60e9ddff.png';
  const { backend, state } = fixture();
  state.products[0].product_images = [{ position: 0, url: ref }];
  await backend.load();
  state.signOutError = { message: 'Failed to fetch sensitive detail' };
  await assert.rejects(backend.signOut(), { code: 'NETWORK' });
  assert.deepEqual(state.signOutOptions, [{ scope: 'local' }]);
  assert.equal(backend.imageUrl(ref), '/fallback.svg');
});

test('uploads validate MIME, size and existing product then return a canonical private reference', async () => {
  const { backend, state } = fixture();
  await assert.rejects(backend.uploadImage('p1', new Blob(['x'], { type: 'image/svg+xml' })), { code: 'VALIDATION' });
  await assert.rejects(backend.uploadImage('p1', new Blob([new Uint8Array(8388609)], { type: 'image/png' })), { code: 'VALIDATION' });
  await assert.rejects(backend.uploadImage('missing', new Blob(['x'], { type: 'image/png' })), { code: 'VALIDATION' });
  assert.equal(state.requests.filter(r => r.kind === 'upload').length, 0);
  const ref = await backend.uploadImage('p1', new Blob(['photo'], { type: 'image/jpeg' }));
  assert.match(ref, /^storage:\/\/armin-drafts\/p1\/[0-9a-f-]{36}\.jpg$/);
  const request = state.requests.find(r => r.kind === 'upload');
  assert.equal(request.bucket, 'armin-drafts');
  assert.equal(request.options.upsert, false);
  assert.equal(backend.imageUrl(ref).startsWith('https://'), true);
});

test('password change reauthenticates the current account before updateUser', async () => {
  const { backend, state } = fixture();
  await backend.changePassword('old-password', 'new-password-123');
  const authRequests = state.requests.filter(r => ['signIn', 'updateUser'].includes(r.kind));
  assert.deepEqual(authRequests.map(r => r.kind), ['signIn', 'updateUser']);
  assert.equal(authRequests[0].credentials.email, 'staff@example.test');
  assert.equal(authRequests[0].credentials.password, 'old-password');
  assert.deepEqual(authRequests[1].attributes, { password: 'new-password-123' });
  await assert.rejects(backend.changePassword('old-password', 'short123'), { code: 'VALIDATION' }, 'own password minimum is 10');
  state.signInError = { code: 'invalid_credentials', message: 'sensitive' };
  await assert.rejects(backend.changePassword('wrong', 'new-password-456'), { code: 'AUTH_REQUIRED' });
  assert.equal(state.requests.filter(r => r.kind === 'updateUser').length, 1);
});

test('auth subscribers run outside the SDK callback and can unsubscribe pending events', async () => {
  const { backend, state } = fixture();
  const events = [];
  const unsubscribe = backend.subscribe(event => { assert.equal(state.insideAuthCallback, false); events.push(event); });
  state.insideAuthCallback = true;
  state.authCallback('SIGNED_OUT', null);
  state.insideAuthCallback = false;
  assert.deepEqual(events, []);
  await new Promise(resolve => setTimeout(resolve, 10));
  assert.deepEqual(events, ['SIGNED_OUT']);
  state.authCallback('SIGNED_IN', { user: state.user });
  unsubscribe();
  await new Promise(resolve => setTimeout(resolve, 10));
  assert.deepEqual(events, ['SIGNED_OUT']);
});

test('duplication copies private images under the new id and safely reuses local public artwork',async()=>{
 const original={id:'p1',name:'Modelo',brand_id:7,price:100,stock:2,updated_at:'2026-12-07T12:00:00Z',deleted_at:null,product_images:[{position:0,url:'storage://armin-drafts/p1/12345678-1234-4234-8234-123456789abc.jpg'},{position:1,url:'/fallback.svg'}],stock_movements:[]};
 const {backend,state}=fixture({products:[original]});
 const duplicate=await backend.duplicateProduct({id:'p1'});
 assert.notEqual(duplicate.id,'p1');assert.equal(duplicate.stock,0);assert.equal(duplicate.status,'draft');
 assert.ok(duplicate.images[0].startsWith('storage://armin-drafts/'+duplicate.id+'/'));assert.equal(duplicate.images[1],'/fallback.svg');
 const copied=state.requests.find(r=>r.kind==='copyImage');assert.equal(copied.source,'p1/12345678-1234-4234-8234-123456789abc.jpg');assert.ok(copied.target.startsWith(duplicate.id+'/'));
 assert.equal(original.stock,2);
});

test('error mapping shows type, code and real detail without leaking secrets or raw details', () => {
  for (const [error, code] of [[{ code: '42501' }, 'ACCESS_DENIED'], [{ code: '23505' }, 'VALIDATION'], [{ code: '22023' }, 'VALIDATION'], [{ status: 401 }, 'AUTH_REQUIRED'], [{ message: 'Failed to fetch' }, 'NETWORK'], [{ code: '40001' }, 'CONFLICT']]) {
    const mapped = normalizeBackendError({ ...error, details: 'SQL private values' });
    assert.equal(mapped.code, code);
    assert.equal(mapped.message.includes('private'), false);
    assert.match(mapped.message, /Erro|Conta|Limite/);
    assert.ok(mapped.message.includes(code));
  }
  const real = normalizeBackendError({ code: '22023', message: 'Mantenha pelo menos um administrador ativo' });
  assert.match(real.message, /Erro de validação \(VALIDATION · código 22023\)/);
  assert.match(real.message, /Detalhe: Mantenha pelo menos um administrador ativo/);
  const secret = normalizeBackendError({ code: 'NETWORK', status: 503, detail: 'falha sb_secret_abc123456789' });
  assert.match(secret.message, /HTTP 503/);
  assert.equal(secret.message.includes('sb_secret_abc'), false);
});
test('name login errors and partial account updates provide actionable messages',()=>{
 assert.match(normalizeBackendError({code:'INVALID_CREDENTIALS'}).message,/nome|senha/i);
 assert.match(normalizeBackendError({code:'AMBIGUOUS_NAME'}).message,/e-mail/i);
 assert.match(normalizeBackendError({code:'AUTH_UPDATED_ACCESS_FAILED'}).message,/atualizad|alterad/i);
});

test('profile updates only the verified staff name, never role or e-mail', async () => {
 const {backend,state}=fixture();
 await backend.updateProfile({fullName:'  Fabiano Schmits  ',phone:'(51) 99999-1234',role:'admin',email:'other@example.test'});
 assert.deepEqual(state.requests.find(r=>r.name==='staff_save_contact').args,{p_phone:'5551999991234'});
 assert.deepEqual(state.requests.find(r=>r.kind==='updateUser').attributes,{data:{full_name:'Fabiano Schmits'}});
 const denied=fixture({staff:{user_id:'u1',role:'seller',active:false}});
 await assert.rejects(denied.backend.updateProfile({fullName:'Pessoa'}));
 assert.equal(denied.state.requests.some(r=>r.kind==='updateUser'),false);
 await assert.rejects(backend.updateProfile({fullName:'x'}));
});

test('atomic listing save carries desired stock and explicit publication separately from commercial fields', async()=>{
 const {backend,state}=fixture();
 const product=(await backend.load()).products[0];product.price='1.599,90';product.stock=4;
 await backend.saveListing(product,{publish:true});
 const call=state.requests.find(r=>r.kind==='rpc'&&r.name==='staff_save_listing');
 assert.equal(call.args.p_product.price,1599.9);assert.equal(call.args.p_stock,4);assert.equal(call.args.p_publish,true);
 assert.equal(call.args.p_product.status,undefined);assert.equal(call.args.p_product.stock,undefined);
 await assert.rejects(backend.saveListing({...product,stock:-1}));
 await assert.rejects(backend.saveListing({...product,stock:1.5}));
});
test('audit is admin-only and session tracking cannot supply another user or timestamp',async()=>{
 const admin=fixture();await admin.backend.loadAudit({kind:'sessions',page:2});
 const call=admin.state.requests.find(r=>r.kind==='rpc'&&r.name==='admin_audit_page');assert.equal(call.args.p_offset,50);
 const seller=fixture({staff:{user_id:'u1',role:'seller',active:true}});await assert.rejects(seller.backend.loadAudit({kind:'products'}));
 assert.equal(seller.state.requests.some(r=>r.name==='admin_audit_page'),false);
 await seller.backend.touchSession(false);const touch=seller.state.requests.find(r=>r.name==='staff_session_touch');assert.deepEqual(touch.args,{p_end:false});
});
