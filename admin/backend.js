import { createClient } from '@supabase/supabase-js';
import {normalizePhone} from '../scripts/whatsapp-order.mjs';
import { toProductModel, toProductPayload } from './product-model.js';

const messages = {
  AUTH_REQUIRED: 'Entre na sua conta para acessar o painel.',
  ACCESS_DENIED: 'Sua conta não tem permissão para esta ação.',
  INVALID_CREDENTIALS: 'Nome ou senha incorretos. Confira os dados e tente novamente.',
  AMBIGUOUS_NAME: 'Há mais de uma conta com esse nome. Entre usando seu e-mail.',
  AUTH_UPDATED_ACCESS_FAILED: 'Nome ou senha já atualizados, mas não foi possível alterar o acesso da conta. Recarregue a equipe e confira as permissões antes de tentar novamente.',
  BRAND_IN_USE: 'Esta marca está vinculada a anúncios salvos ou publicados. Altere e publique os anúncios antes de excluir a marca.',
  VALIDATION: 'Confira os dados informados e tente novamente.',
  CONFLICT: 'O anúncio foi alterado. Recarregue os dados antes de salvar novamente.',
  NETWORK: 'Não foi possível concluir a operação. Confira a conexão e tente novamente.',
  ACCOUNT_EXISTS: 'Não foi possível criar esta conta. Confira o e-mail ou consulte a equipe existente.'
};
const failure = code => Object.assign(new Error(messages[code]), { code });
const productIdValid = value => typeof value === 'string' && /^[A-Za-z0-9_-]{1,100}$/.test(value);
const imageLifetime = 7200;
const productColumns = '*,product_images(position,url,alt_text),stock_movements(delta,reason,created_at),carousel_highlights(position)';

export function normalizeBackendError(error) {
  const code = String(error?.code ?? '');
  const status = Number(error?.status ?? error?.statusCode ?? 0);
  if (Object.hasOwn(messages, code)) return failure(code);
  if (code === '40001' || status === 409) return failure('CONFLICT');
  if (code === '42501' || status === 403) return failure('ACCESS_DENIED');
  if (status === 401 || /^(invalid_credentials|bad_jwt|session_not_found|refresh_token_not_found|refresh_token_already_used|user_not_found|reauthentication_needed)$/.test(code) || error?.name === 'AuthSessionMissingError') return failure('AUTH_REQUIRED');
  if (/^(22|23)/.test(code) || code === 'P0001' || status === 400 || status === 422 || /^validation_/.test(code)) return failure('VALIDATION');
  return failure('NETWORK');
}

// A supplied client lets callers isolate the network boundary; production uses the bundled SDK.
export function createAdminBackend(config, { client: suppliedClient, request = fetch } = {}) {
  if (config?.adminMode !== 'supabase' || !config.supabaseUrl || !config.supabasePublishableKey || /^sb_secret_/i.test(config.supabasePublishableKey)) throw failure('VALIDATION');
  const client = suppliedClient ?? createClient(config.supabaseUrl, config.supabasePublishableKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false }
  });
  let brands = [];
  let brandsLoaded = false;
  let categories = [];
  let categoriesLoaded = false;
  let cacheUserId = null;
  let authGeneration = 0;
  const signedImages = new Map();

  function clearPrivateData() {
    authGeneration++;
    brands = [];
    brandsLoaded = false;
    categories = [];
    categoriesLoaded = false;
    cacheUserId = null;
    signedImages.clear();
  }

  function assertCurrent(generation) {
    if (generation !== authGeneration) throw failure('AUTH_REQUIRED');
  }

  async function run(operation) {
    try { return await operation(); }
    catch (error) {
      const safe = normalizeBackendError(error);
      if (safe.code === 'AUTH_REQUIRED' || safe.code === 'ACCESS_DENIED') clearPrivateData();
      throw safe;
    }
  }

  async function readIdentity() {
    const generation = authGeneration;
    const response = await client.auth.getUser();
    assertCurrent(generation);
    if (response.error) {
      if (normalizeBackendError(response.error).code === 'AUTH_REQUIRED') { clearPrivateData(); return null; }
      throw response.error;
    }
    const user = response.data?.user;
    if (!user) { clearPrivateData(); return null; }
    if (cacheUserId && cacheUserId !== user.id) { clearPrivateData(); throw failure('AUTH_REQUIRED'); }
    const staffResult = await client.from('staff').select('user_id,role,active').eq('user_id', user.id).maybeSingle();
    assertCurrent(generation);
    if (staffResult.error) throw staffResult.error;
    const staff = staffResult.data;
    if (!staff || staff.active !== true || !['admin', 'seller'].includes(staff.role)) { clearPrivateData(); return null; }
    cacheUserId = user.id;
    const contact=await client.from('staff_contacts').select('phone').eq('user_id',user.id).maybeSingle();
    assertCurrent(generation);if(contact.error)throw contact.error;
    return { id: user.id, email: user.email ?? '', fullName: String(user.user_metadata?.full_name ?? user.user_metadata?.name ?? ''), role: staff.role,phone:contact.data?.phone||'' };
  }

  async function requireIdentity(role) {
    const identity = await readIdentity();
    if (!identity) throw failure('AUTH_REQUIRED');
    if (role && identity.role !== role) throw failure('ACCESS_DENIED');
    return identity;
  }

  async function teamRequest(method,body) {
    await requireIdentity('admin');
    const generation=authGeneration;
    const session=await client.auth.getSession();
    assertCurrent(generation);
    if(session.error||!session.data?.session?.access_token)throw failure('AUTH_REQUIRED');
    const response=await request('/api/team',{method,headers:{Authorization:'Bearer '+session.data.session.access_token,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});
    const result=await response.json();
    assertCurrent(generation);
    if(!response.ok)throw Object.assign(new Error('Team request failed'),{code:result.error?.code,status:response.status});
    return result.data;
  }

  async function loadBrands() {
    if (!brandsLoaded) {
      const generation = authGeneration;
      const response = await client.from('brands').select('id,name,website,logo_url,active').order('name');
      assertCurrent(generation);
      if (response.error) throw response.error;
      brands = response.data ?? [];
      brandsLoaded = true;
    }
    return brands;
  }

  async function loadCategories() {
    if (!categoriesLoaded) {
      const generation = authGeneration;
      const response = await client.from('categories').select('id,name,description,active').order('name');
      assertCurrent(generation);
      if (response.error) throw response.error;
      categories = response.data ?? [];
      categoriesLoaded = true;
    }
    return categories;
  }

  function storagePath(reference) {
    const match = typeof reference === 'string' && /^storage:\/\/armin-drafts\/([A-Za-z0-9_-]{1,100}\/[0-9a-f-]{36}\.(?:jpe?g|png|webp))$/i.exec(reference);
    if (!match) throw failure('VALIDATION');
    return match[1];
  }

  async function signImage(reference) {
    const cached = signedImages.get(reference);
    if (cached && cached.expiresAt > Date.now()) return cached.url;
    const path = storagePath(reference);
    const generation = authGeneration;
    const response = await client.storage.from('armin-drafts').createSignedUrl(path, imageLifetime);
    assertCurrent(generation);
    if (response.error) throw response.error;
    if (!response.data?.signedUrl) throw failure('NETWORK');
    signedImages.set(reference, { url: response.data.signedUrl, expiresAt: Date.now() + (imageLifetime - 60) * 1000 });
    return response.data.signedUrl;
  }

  async function modelFromRow(row) {
    const product = toProductModel(row, await loadBrands());
    await Promise.all(product.images.filter(reference => reference.startsWith('storage://')).map(signImage));
    return product;
  }

  async function getProduct(id) {
    const generation = authGeneration;
    const response = await client.from('products').select(productColumns).eq('id', id).is('deleted_at', null).maybeSingle();
    assertCurrent(generation);
    if (response.error) throw response.error;
    if (!response.data || response.data.deleted_at) throw failure('VALIDATION');
    const product = await modelFromRow(response.data);
    assertCurrent(generation);
    return product;
  }

  return {
    getIdentity() { return run(readIdentity); },

    signIn(identifier, password) {
      return run(async () => {
        if (typeof identifier !== 'string' || !identifier.trim() || typeof password !== 'string' || !password) throw failure('VALIDATION');
        const value = identifier.trim();
        if (value.includes('@')) {
          const response = await client.auth.signInWithPassword({ email: value, password });
          if (response.error) throw response.error;
        } else {
          const response = await fetch('/api/staff-login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: value, password })
          });
          const payload = await response.json().catch(() => ({}));
          if (!response.ok || !payload?.data?.access_token || !payload?.data?.refresh_token) {
            throw failure(payload?.error?.code || 'INVALID_CREDENTIALS');
          }
          const session = await client.auth.setSession({
            access_token: payload.data.access_token,
            refresh_token: payload.data.refresh_token
          });
          if (session.error) throw session.error;
        }
        let identity;
        try { identity = await readIdentity(); }
        catch (error) { clearPrivateData(); await client.auth.signOut({ scope: 'local' }).catch(() => {}); throw error; }
        if (!identity) { clearPrivateData(); await client.auth.signOut({ scope: 'local' }).catch(() => {}); throw failure('ACCESS_DENIED'); }
        return identity;
      });
    },

    signOut() {
      clearPrivateData();
      return run(async () => { const response = await client.auth.signOut({ scope: 'local' }); if (response.error) throw response.error; });
    },

    updateProfile({fullName,phone} = {}) {
      return run(async () => {
        await requireIdentity();
        const generation=authGeneration;
        if(typeof fullName!=='string'||fullName.trim().length<2||fullName.trim().length>100)throw failure('VALIDATION');
        let normalized;try{normalized=normalizePhone(phone);}catch{throw failure('VALIDATION');}
        const contact=await client.rpc('staff_save_contact',{p_phone:normalized});
        assertCurrent(generation);if(contact.error)throw contact.error;
        const response=await client.auth.updateUser({data:{full_name:fullName.trim()}});
        assertCurrent(generation);
        if(response.error)throw response.error;
        return readIdentity();
      });
    },

    changePassword(currentPassword, newPassword) {
      return run(async () => {
        const identity = await requireIdentity();
        const generation = authGeneration;
        if (typeof currentPassword !== 'string' || !currentPassword || typeof newPassword !== 'string' || newPassword.length < 1 || newPassword.length > 72) throw failure('VALIDATION');
        const auth = await client.auth.signInWithPassword({ email: identity.email, password: currentPassword });
        assertCurrent(generation);
        if (auth.error) throw auth.error;
        const verified = await requireIdentity();
        if (verified.id !== identity.id) throw failure('ACCESS_DENIED');
        const response = await client.auth.updateUser({ password: newPassword });
        if (response.error) throw response.error;
      });
    },

    load({includeDeleted=false}={}) {
      return run(async () => {
        await requireIdentity();
        const generation = authGeneration;
        await loadBrands();
        await loadCategories();
        let query=client.from('products').select(productColumns);
        if(!includeDeleted)query=query.is('deleted_at',null);
        const response = await query.order('created_at', { ascending: false });
        assertCurrent(generation);
        if (response.error) throw response.error;
        const products = await Promise.all((response.data ?? []).filter(row => !row.catalog_removed_at&&(includeDeleted||!row.deleted_at)).map(modelFromRow));
        assertCurrent(generation);
        return { products, brands: brands.map(brand => ({ ...brand })), categories: categories.map(category => ({ ...category })) };
      });
    },

    saveProduct(product) {
      return run(async () => {
        await requireIdentity();
        const generation = authGeneration;
        const args = toProductPayload(product, await loadBrands());
        const response = await client.rpc('admin_save_product', args);
        assertCurrent(generation);
        if (response.error) throw response.error;
        return getProduct(args.p_product.id);
      });
    },

    transitionListings(targets,action){return run(async()=>{
      await requireIdentity();const generation=authGeneration;
      if(!['pause','draft','delete','restore','remove'].includes(action)||!Array.isArray(targets)||!targets.length||targets.length>100||new Set(targets.map(p=>p.id)).size!==targets.length||targets.some(p=>!productIdValid(p.id)||typeof p.updatedAt!=='string'||!Number.isFinite(Date.parse(p.updatedAt))))throw failure('VALIDATION');
      const response=await client.rpc('staff_transition_listings',{p_targets:targets.map(p=>({id:p.id,updatedAt:p.updatedAt})),p_action:action});
      assertCurrent(generation);if(response.error)throw response.error;return response.data;
    });},

    saveListing(product,{publish=false}={}) {
      return run(async()=>{
        await requireIdentity();const generation=authGeneration;
        if(!Number.isSafeInteger(product.stock)||product.stock<0||product.stock>1000000||typeof publish!=='boolean')throw failure('VALIDATION');
        const args=toProductPayload(product,await loadBrands());
        const response=await client.rpc('staff_save_listing',{...args,p_stock:product.stock,p_publish:publish});
        assertCurrent(generation);if(response.error)throw response.error;
        return getProduct(product.id);
      });
    },

    touchSession(end=false){return run(async()=>{await requireIdentity();const response=await client.rpc('staff_session_touch',{p_end:end===true});if(response.error)throw response.error;});},
    loadAudit({kind='products',actor=null,action=null,from=null,until=null,page=1}={}){
      return run(async()=>{await requireIdentity('admin');const generation=authGeneration;
        if(!['products','sessions'].includes(kind)||!Number.isSafeInteger(page)||page<1)throw failure('VALIDATION');
        const response=await client.rpc('admin_audit_page',{p_kind:kind,p_actor:actor||null,p_action:action||null,p_from:from||null,p_until:until||null,p_offset:(page-1)*50,p_limit:50});
        assertCurrent(generation);if(response.error)throw response.error;return response.data;
      });
    },

    adjustStock(id, delta, reason, newPrice = null) {
      return run(async () => {
        await requireIdentity();
        const generation = authGeneration;
        if (!productIdValid(id) || !Number.isSafeInteger(delta) || delta === 0 || typeof reason !== 'string' || !reason.trim() || reason.length > 300 || (newPrice != null && (typeof newPrice !== 'number' || !Number.isFinite(newPrice) || newPrice <= 0))) throw failure('VALIDATION');
        const response = await client.rpc('adjust_stock', { p_product_id: id, p_delta: delta, p_reason: reason.trim(), p_new_price: newPrice });
        assertCurrent(generation);
        if (response.error) throw response.error;
        // Never retry a stock write: an interrupted response may have committed successfully.
        return getProduct(id);
      }).catch(error => {
        if (error.code === 'NETWORK') error.message = 'Não foi possível confirmar a movimentação. Recarregue o estoque antes de registrar outra movimentação.';
        throw error;
      });
    },

    deleteProducts(ids) {
      return run(async () => {
        await requireIdentity();
        const generation = authGeneration;
        if (!Array.isArray(ids) || ids.length === 0 || ids.length > 100 || ids.some(id => !productIdValid(id)) || new Set(ids).size !== ids.length) throw failure('VALIDATION');
        const response = await client.rpc('admin_soft_delete_products', { p_product_ids: [...ids], p_reason: 'Exclusão solicitada pelo painel administrativo' });
        assertCurrent(generation);
        if (response.error) throw response.error;
        const deleted = Array.isArray(response.data) ? response.data.filter(row => row.deleted_at && ids.includes(row.product_id)).map(row => row.product_id) : [];
        if (deleted.length !== ids.length || new Set(deleted).size !== ids.length) throw failure('NETWORK');
        for (const reference of signedImages.keys()) {
          if (deleted.some(id => reference.startsWith(`storage://armin-drafts/${id}/`))) signedImages.delete(reference);
        }
        return deleted;
      });
    },

    uploadImage(productId, file) {
      return run(async () => {
        await requireIdentity();
        const generation = authGeneration;
        const extension = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[file?.type];
        if (!productIdValid(productId) || !extension || typeof file?.size !== 'number' || file.size <= 0 || file.size > 8 * 1024 * 1024 || typeof file.arrayBuffer !== 'function') throw failure('VALIDATION');
        await getProduct(productId);
        const path = `${productId}/${crypto.randomUUID()}.${extension}`;
        const response = await client.storage.from('armin-drafts').upload(path, file, { upsert: false, contentType: file.type, cacheControl: '3600' });
        assertCurrent(generation);
        if (response.error) throw response.error;
        const reference = `storage://armin-drafts/${path}`;
        await signImage(reference);
        return reference;
      });
    },

    loadTeam() { return run(()=>teamRequest('GET')); },
    createStaff(data) { return run(()=>teamRequest('POST',data)); },
    updateStaff(data) { return run(()=>teamRequest('PATCH',data)); },
    deleteStaff(userId) { return run(()=>teamRequest('DELETE',{userId})); },

    createBrand({ name, website = '', logoUrl = '' } = {}) {
      return run(async () => {
        await requireIdentity();
        const generation = authGeneration;
        const cleanName = String(name || '').trim();
        if (!cleanName) throw failure('VALIDATION');
        const payload = {
          name: cleanName,
          website: String(website || '').trim() || null,
          logo_url: String(logoUrl || '').trim() || null,
          active: true
        };
        const response = await client.from('brands').insert(payload).select('id,name,website,logo_url,active').single();
        assertCurrent(generation);
        if (response.error) throw response.error;
        brandsLoaded = false;
        await loadBrands();
        return { brand: response.data, brands: brands.map(brand => ({ ...brand })) };
      });
    },

    deleteBrand(id) {
      return run(async () => {
        await requireIdentity();
        const generation = authGeneration;
        const brandId = Number(id);
        if (!Number.isInteger(brandId) || brandId <= 0) throw failure('VALIDATION');
        const response = await client.from('brands').delete().eq('id', brandId);
        assertCurrent(generation);
        if(response.error?.code==='23503')throw failure('BRAND_IN_USE');
        if (response.error) throw response.error;
        brandsLoaded = false;
        await loadBrands();
        return { brands: brands.map(brand => ({ ...brand })) };
      });
    },

    createCategory({ name, description = '' } = {}) {
      return run(async () => {
        await requireIdentity();
        const generation = authGeneration;
        const cleanName = String(name || '').trim();
        if (!cleanName) throw failure('VALIDATION');
        const payload = {
          name: cleanName,
          description: String(description || '').trim() || null,
          active: true
        };
        const response = await client.from('categories').insert(payload).select('id,name,description,active').single();
        assertCurrent(generation);
        if (response.error) throw response.error;
        categoriesLoaded = false;
        await loadCategories();
        return { category: response.data, categories: categories.map(category => ({ ...category })) };
      });
    },

    deleteCategory(id) {
      return run(async () => {
        await requireIdentity();
        const generation = authGeneration;
        const categoryId = Number(id);
        if (!Number.isInteger(categoryId) || categoryId <= 0) throw failure('VALIDATION');
        const response = await client.from('categories').delete().eq('id', categoryId);
        assertCurrent(generation);
        if (response.error) throw response.error;
        categoriesLoaded = false;
        await loadCategories();
        return { categories: categories.map(category => ({ ...category })) };
      });
    },

    imageUrl(reference) {
      if (typeof reference !== 'string') return '/fallback.svg';
      if (!reference.startsWith('storage://')) return reference;
      const cached = signedImages.get(reference);
      return cached && cached.expiresAt > Date.now() ? cached.url : '/fallback.svg';
    },

    subscribe(callback) {
      if (typeof callback !== 'function') throw failure('VALIDATION');
      const pending = new Set();
      let active = true;
      const { data } = client.auth.onAuthStateChange((event, session) => {
        if (!session?.user || (cacheUserId && session.user.id !== cacheUserId)) clearPrivateData();
        // Supabase holds its Auth lock during this callback. UI work may call Auth again.
        const timer = setTimeout(() => { pending.delete(timer); if (active) callback(event); }, 0);
        pending.add(timer);
      });
      return () => {
        active = false;
        for (const timer of pending) clearTimeout(timer);
        pending.clear();
        data.subscription.unsubscribe();
      };
    }
  };
}
