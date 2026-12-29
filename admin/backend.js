import { createClient } from '@supabase/supabase-js';
import {normalizePhone} from '../scripts/whatsapp-order.mjs';
import { toProductModel, toProductPayload, duplicateProductModel } from './product-model.js';
import {validateTaxonomy,validateCollection,validateRegion,validateStoreSettings,validUuid} from './commercial-model.js';

const messages = {
  AUTH_REQUIRED: 'Entre na sua conta para acessar o painel.',
  ACCESS_DENIED: 'Sua conta não tem permissão para esta ação.',
  ACCOUNT_INACTIVE: 'Sua conta está temporariamente inativa para os anúncios do site. Fale com o administrador da loja para reativar seu acesso.',
  INVALID_CREDENTIALS: 'Nome ou senha incorretos. Confira os dados e tente novamente.',
  AMBIGUOUS_NAME: 'Há mais de uma conta com esse nome. Entre usando seu e-mail.',
  AUTH_UPDATED_ACCESS_FAILED: 'Nome ou senha já atualizados, mas não foi possível alterar o acesso da conta. Recarregue a equipe e confira as permissões antes de tentar novamente.',
  BRAND_IN_USE: 'Esta marca está vinculada a anúncios salvos ou publicados. Altere e publique os anúncios antes de excluir a marca.',
  CATEGORY_IN_USE: 'Esta categoria está vinculada a anúncios salvos ou publicados. Altere e publique os anúncios antes de excluir a categoria.',
  GROUP_IN_USE: 'Esta família está vinculada a anúncios salvos ou publicados. Desvincule e publique os anúncios antes de excluir a família.',
  DUPLICATION_INCOMPLETE: 'O rascunho duplicado foi criado, mas não foi possível copiar todas as fotos. Recarregue os anúncios e revise o novo rascunho antes de duplicar novamente.',
  VALIDATION: 'Confira os dados informados e tente novamente.',
  CONFLICT: 'O anúncio foi alterado. Recarregue os dados antes de salvar novamente.',
  NETWORK: 'Não foi possível concluir a operação. Confira a conexão e tente novamente.',
  RATE_LIMITED: 'Muitas tentativas de acesso. Aguarde alguns minutos e tente novamente.',
  ACCOUNT_EXISTS: 'Não foi possível criar esta conta. Confira o e-mail ou consulte a equipe existente.'
};
const errorTypes = {
  AUTH_REQUIRED: 'Erro de autenticação', ACCESS_DENIED: 'Erro de permissão', ACCOUNT_INACTIVE: 'Conta inativa',
  INVALID_CREDENTIALS: 'Erro de autenticação', AMBIGUOUS_NAME: 'Erro de autenticação',
  AUTH_UPDATED_ACCESS_FAILED: 'Erro parcial de atualização', BRAND_IN_USE: 'Erro de vínculo',
  CATEGORY_IN_USE: 'Erro de vínculo', GROUP_IN_USE: 'Erro de vínculo', DUPLICATION_INCOMPLETE: 'Erro parcial de duplicação',
  VALIDATION: 'Erro de validação', CONFLICT: 'Erro de conflito', NETWORK: 'Erro de rede/servidor',
  RATE_LIMITED: 'Limite de tentativas', ACCOUNT_EXISTS: 'Conta já existente'
};
// Fabiano pediu o tipo e a mensagem real do erro nas notificações do painel.
// O detalhe é sanitizado: sem tokens/chaves, sem details/hint crus do banco.
export function sanitizeErrorDetail(value) {
  let text = String(value ?? '').trim();
  if (!text || /^(team request failed|failed to fetch|load failed)$/i.test(text)) return '';
  if (/secret|private|raw sql|\bsql\b|relation |column |constraint|violates|duplicate key|syntax error/i.test(text)) return '';
  text = text.replace(/sb_(secret|publishable)_[A-Za-z0-9_-]+/gi, '[chave oculta]')
    .replace(/eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g, '[token oculto]')
    .replace(/Bearer\s+\S+/gi, 'Bearer [oculto]').replace(/\s+/g, ' ');
  return text.length > 320 ? text.slice(0, 317) + '…' : text;
}
export function describeError(error) {
  const code = messages[error?.code] ? error.code : 'NETWORK';
  const parts = [code];
  if (error?.sourceCode && String(error.sourceCode) !== code) parts.push('código ' + error.sourceCode);
  if (Number(error?.status)) parts.push('HTTP ' + Number(error.status));
  const detail = sanitizeErrorDetail(error?.detail);
  const base = sanitizeErrorDetail(error?.userMessage) || messages[code];
  return (errorTypes[code] || 'Erro') + ' (' + parts.join(' · ') + '): ' + base +
    (detail && detail !== base ? ' Detalhe: ' + detail : '');
}
const failure = (code, source) => {
  const safeCode = messages[code] ? code : 'NETWORK';
  const error = Object.assign(new Error(''), {
    code: safeCode,
    sourceCode: source?.sourceCode ?? (source?.code && String(source.code) !== safeCode ? String(source.code) : ''),
    status: Number(source?.status ?? source?.statusCode ?? 0) || 0,
    detail: sanitizeErrorDetail(source?.detail ?? source?.message),
    userMessage: sanitizeErrorDetail(source?.userMessage)
  });
  error.message = describeError(error);
  return error;
};
const productIdValid = value => typeof value === 'string' && /^[A-Za-z0-9_-]{1,100}$/.test(value);
const imageLifetime = 7200;
const productColumns = '*,product_images(position,url,alt_text),stock_movements(delta,reason,created_at),carousel_highlights(position)';

export function normalizeBackendError(error) {
  const code = String(error?.code ?? '');
  const status = Number(error?.status ?? error?.statusCode ?? 0);
  if (Object.hasOwn(messages, code)) return failure(code, error);
  if (code === '40001' || status === 409) return failure('CONFLICT', error);
  if (code === '42501' || status === 403) return failure('ACCESS_DENIED', error);
  if (status === 401 || /^(invalid_credentials|bad_jwt|session_not_found|refresh_token_not_found|refresh_token_already_used|user_not_found|reauthentication_needed)$/.test(code) || error?.name === 'AuthSessionMissingError') return failure('AUTH_REQUIRED', error);
  if (/^(22|23)/.test(code) || code === 'P0001' || status === 400 || status === 422 || /^validation_/.test(code)) return failure('VALIDATION', error);
  return failure('NETWORK', error);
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
      if (safe.code === 'AUTH_REQUIRED' || safe.code === 'ACCESS_DENIED' || safe.code === 'ACCOUNT_INACTIVE') clearPrivateData();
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
    if (staff && staff.active !== true && ['admin', 'seller'].includes(staff.role)) { clearPrivateData(); throw failure('ACCOUNT_INACTIVE'); }
    if (!staff || !['admin', 'seller'].includes(staff.role)) { clearPrivateData(); return null; }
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
    const result=await response.json().catch(()=>null);
    assertCurrent(generation);
    if(!response.ok)throw Object.assign(new Error(result?.error?.message||'A API da equipe não respondeu como esperado.'),{code:result?.error?.code||'NETWORK',status:response.status,detail:result?.error?.detail||'',sourceCode:result?.error?.sourceCode||'',userMessage:result?.error?.message||''});
    return result.data;
  }

  async function loadBrands() {
    if (!brandsLoaded) {
      const generation = authGeneration;
      const response = await client.from('brands').select('id,name,description,website,logo_url,active').order('name');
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
        {
          const response = await request('/api/staff-login', {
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
        if (typeof currentPassword !== 'string' || !currentPassword || typeof newPassword !== 'string' || newPassword.length < 10 || newPassword.length > 72) throw failure('VALIDATION');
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
        const groupResult=await client.from('product_groups').select('id,name,brand_id').order('name');
        assertCurrent(generation);if(groupResult.error)throw groupResult.error;
        return { products, brands: brands.map(brand => ({ ...brand })), categories: categories.map(category => ({ ...category })), groups:groupResult.data||[] };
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
      assertCurrent(generation);if(response.error)throw response.error;
      if(action!=='remove')return response.data;
      const paths=Array.isArray(response.data?.storagePaths)?response.data.storagePaths.filter(path=>typeof path==='string'&&targets.some(p=>path.startsWith(p.id+'/'))):[];
      let photosFailed=false;
      for(let i=0;i<paths.length;i+=100){const removed=await client.storage.from('armin-drafts').remove(paths.slice(i,i+100));if(removed.error)photosFailed=true;}
      for(const reference of signedImages.keys())if(targets.some(p=>reference.startsWith(`storage://armin-drafts/${p.id}/`)))signedImages.delete(reference);
      return {ids:response.data?.ids??targets.map(p=>p.id),photosRemoved:paths.length,photosFailed};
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

    loadBrands(){return run(async()=>{await requireIdentity();brandsLoaded=false;return loadBrands();});},
    loadCategories(){return run(async()=>{await requireIdentity();categoriesLoaded=false;return loadCategories();});},
    createBrand(data){return this.saveBrand(data);},
    saveBrand(data){return run(async()=>{
      await requireIdentity();const generation=authGeneration,payload=validateTaxonomy(data,'brand');
      const response=await client.rpc('staff_save_brand',{p_brand:payload});assertCurrent(generation);if(response.error)throw response.error;
      brandsLoaded=false;await loadBrands();return {brand:response.data,brands:brands.map(item=>({...item}))};
    });},
    deleteBrand(id){return run(async()=>{
      await requireIdentity();const generation=authGeneration,brandId=Number(id);if(!Number.isSafeInteger(brandId)||brandId<1)throw failure('VALIDATION');
      const response=await client.rpc('staff_delete_brand',{p_id:brandId});assertCurrent(generation);if(response.error?.code==='23503')throw failure('BRAND_IN_USE');if(response.error)throw response.error;
      brandsLoaded=false;await loadBrands();return {brands:brands.map(item=>({...item}))};
    });},
    createCategory(data){return this.saveCategory(data);},
    saveCategory(data){return run(async()=>{
      await requireIdentity();const generation=authGeneration,payload=validateTaxonomy(data,'category');
      const response=await client.rpc('staff_save_category',{p_category:payload});assertCurrent(generation);if(response.error)throw response.error;
      categoriesLoaded=false;await loadCategories();return {category:response.data,categories:categories.map(item=>({...item}))};
    });},
    deleteCategory(id){return run(async()=>{
      await requireIdentity();const generation=authGeneration,categoryId=Number(id);if(!Number.isSafeInteger(categoryId)||categoryId<1)throw failure('VALIDATION');
      const response=await client.rpc('staff_delete_category',{p_id:categoryId});assertCurrent(generation);if(response.error?.code==='23503')throw failure('CATEGORY_IN_USE');if(response.error)throw response.error;
      categoriesLoaded=false;await loadCategories();return {categories:categories.map(item=>({...item}))};
    });},
    loadGroups(){return run(async()=>{await requireIdentity();const generation=authGeneration;const response=await client.from('product_groups').select('id,name,brand_id,created_at,updated_at').order('name');assertCurrent(generation);if(response.error)throw response.error;return response.data||[];});},
    saveGroup(data){return run(async()=>{await requireIdentity();const generation=authGeneration;const name=String(data.name||'').trim();if(!name||name.length>150||(data.id&&!validUuid(data.id)))throw failure('VALIDATION');const brandId=Number(data.brand_id);if(!Number.isSafeInteger(brandId)||brandId<1)throw failure('VALIDATION');const response=await client.rpc('staff_save_product_group',{p_group:{...(data.id?{id:data.id}:{}),name,brand_id:brandId}});assertCurrent(generation);if(response.error)throw response.error;return response.data;});},
    duplicateProduct(source,{keepFamily=true,copyPrice=true}={}){return run(async()=>{
      await requireIdentity();const generation=authGeneration;
      // Reload before copying; only canonical images belonging to the reviewed source are accepted.
      const original=await getProduct(source.id);const copy=duplicateProductModel(original,crypto.randomUUID(),{keepFamily,copyPrice});
      let response=await client.rpc('staff_save_listing',{...toProductPayload(copy,await loadBrands()),p_stock:0,p_publish:false});assertCurrent(generation);if(response.error)throw response.error;
      const draft=await getProduct(copy.id),images=[];
      try{
        for(const reference of original.images){
          if(reference.startsWith('storage://')){
            const path=storagePath(reference);if(!path.startsWith(original.id+'/'))throw failure('VALIDATION');
            const extension=path.split('.').pop(),target=copy.id+'/'+crypto.randomUUID()+'.'+extension;
            const copied=await client.storage.from('armin-drafts').copy(path,target);assertCurrent(generation);if(copied.error)throw copied.error;
            images.push('storage://armin-drafts/'+target);
          }else if(reference==='/fallback.svg'||/^\/(?:catalogo\/[A-Za-z0-9_-]+|produtos-reais\/[a-z0-9/_-]+)\.svg$/.test(reference)){images.push(reference);}
          else{const url=new URL(reference);if(url.protocol!=='https:'||url.username||url.password||/\/storage\/v1\/object\/(sign|authenticated)\//i.test(url.pathname))throw failure('VALIDATION');images.push(url.href);}
        }
        draft.images=images;response=await client.rpc('staff_save_listing',{...toProductPayload(draft,await loadBrands()),p_stock:0,p_publish:false});assertCurrent(generation);if(response.error)throw response.error;
        return getProduct(copy.id);
      }catch(error){const safe=normalizeBackendError(error);if(['AUTH_REQUIRED','ACCESS_DENIED'].includes(safe.code))throw safe;throw failure('DUPLICATION_INCOMPLETE');}
    });},
    deleteGroup(id){return run(async()=>{await requireIdentity();const generation=authGeneration;if(!validUuid(id))throw failure('VALIDATION');const response=await client.rpc('staff_delete_product_group',{p_id:id});assertCurrent(generation);if(response.error?.code==='23503')throw failure('GROUP_IN_USE');if(response.error)throw response.error;return response.data;});},
    deleteCollection(id){return run(async()=>{await requireIdentity();const generation=authGeneration;if(!validUuid(id))throw failure('VALIDATION');const response=await client.rpc('staff_delete_collection',{p_id:id});assertCurrent(generation);if(response.error)throw response.error;return response.data;});},
    deleteDeliveryRegion(id){return run(async()=>{await requireIdentity('admin');const generation=authGeneration;if(!validUuid(id))throw failure('VALIDATION');const response=await client.rpc('admin_delete_delivery_region',{p_id:id});assertCurrent(generation);if(response.error)throw response.error;return response.data;});},
    deactivateCollection(id){return run(async()=>{await requireIdentity();const generation=authGeneration;if(!validUuid(id))throw failure('VALIDATION');const response=await client.rpc('staff_deactivate_collection',{p_id:id});assertCurrent(generation);if(response.error)throw response.error;return response.data;});},
    loadCollections(){return run(async()=>{await requireIdentity();const generation=authGeneration;const response=await client.from('catalog_collections').select('id,public_token,title,created_by,created_at,expires_at,active,catalog_collection_items(product_id,position)').order('created_at',{ascending:false});assertCurrent(generation);if(response.error)throw response.error;return response.data||[];});},
    saveCollection(data,ids){return run(async()=>{await requireIdentity();const generation=authGeneration,payload=validateCollection(data,ids);const response=await client.rpc('staff_save_collection',{p_collection:payload,p_product_ids:ids});assertCurrent(generation);if(response.error)throw response.error;return response.data;});},
    loadDeliveryRegions(){return run(async()=>{await requireIdentity();const generation=authGeneration;const response=await client.from('delivery_regions').select('*').order('position').order('municipality');assertCurrent(generation);if(response.error)throw response.error;return response.data||[];});},
    saveDeliveryRegion(data){return run(async()=>{await requireIdentity('admin');const generation=authGeneration;const response=await client.rpc('admin_save_delivery_region',{p_region:validateRegion(data)});assertCurrent(generation);if(response.error)throw response.error;return response.data;});},
    loadStoreSettings(){return run(async()=>{await requireIdentity('admin');const generation=authGeneration;const response=await client.from('store_settings').select('*').eq('id',true).maybeSingle();assertCurrent(generation);if(response.error)throw response.error;return response.data||{};});},
    saveStoreSettings(data){return run(async()=>{await requireIdentity('admin');const generation=authGeneration;const response=await client.rpc('admin_save_store_settings',{p_settings:validateStoreSettings(data)});assertCurrent(generation);if(response.error)throw response.error;return response.data;});},
    uploadCarouselImage(file) {
      return run(async () => {
        await requireIdentity();
        const generation = authGeneration;
        const extension = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[file?.type];
        if (!extension || typeof file?.size !== 'number' || file.size <= 0 || file.size > 8 * 1024 * 1024 || typeof file.arrayBuffer !== 'function') throw failure('VALIDATION');
        const path = `carrossel/${crypto.randomUUID()}.${extension}`;
        const response = await client.storage.from('armin-products').upload(path, file, { upsert: false, contentType: file.type, cacheControl: '31536000' });
        assertCurrent(generation);
        if (response.error) throw response.error;
        const { data } = client.storage.from('armin-products').getPublicUrl(path);
        if (!data?.publicUrl) throw failure('NETWORK');
        return data.publicUrl;
      });
    },

    loadHomeCarousel(){return run(async()=>{await requireIdentity();const generation=authGeneration;const response=await client.from('store_settings').select('home_carousel_slides').eq('id',true).maybeSingle();assertCurrent(generation);if(response.error)throw response.error;return Array.isArray(response.data?.home_carousel_slides)?response.data.home_carousel_slides:[];});},
    saveHomeCarousel(slides,productIds){return run(async()=>{await requireIdentity();const generation=authGeneration;const response=await client.rpc('staff_save_home_carousel',{p_slides:slides,p_product_ids:productIds});assertCurrent(generation);if(response.error)throw response.error;return response.data;});},
    loadStatistics(days=30){return run(async()=>{await requireIdentity('admin');const generation=authGeneration;if(![7,30,90].includes(days))throw failure('VALIDATION');const response=await client.rpc('admin_catalog_statistics',{p_days:days});assertCurrent(generation);if(response.error)throw response.error;return response.data||{};});},
    loadPublicProducts(){return run(async()=>{await requireIdentity();const generation=authGeneration;const response=await client.from('catalog_showcase').select('id,name,brand,size,price,old,available,img,images,product_group_id,cat,carousel_position,description,comfort,type,sku').order('name');assertCurrent(generation);if(response.error)throw response.error;return response.data||[];});},
    // Avaliacoes de clientes: toda a equipe ativa ve todas (RLS is_staff).
    loadFeedback(){return run(async()=>{await requireIdentity();const generation=authGeneration;const response=await client.from('customer_feedback').select('id,rating,reasons,comment,person_kind,person_name,person_role,customer_name,customer_phone,contact_consent,status,assigned_to,resolved_by,resolved_at,source,publish_consent,published_at,publication_removed_at,created_at').order('created_at',{ascending:false}).limit(500);assertCurrent(generation);if(response.error)throw response.error;return response.data||[];});},
    updateFeedback(id,status,assignMe=false){return run(async()=>{await requireIdentity();const generation=authGeneration;if(!validUuid(id)||!['nova','vista','resolvida'].includes(status))throw failure('VALIDATION');const response=await client.rpc('staff_update_feedback',{p_id:id,p_status:status,p_assign_me:assignMe===true});assertCurrent(generation);if(response.error)throw response.error;return response.data;});},
    setFeedbackPublished(id,published){return run(async()=>{await requireIdentity();const generation=authGeneration;if(!validUuid(id)||typeof published!=='boolean')throw failure('VALIDATION');const response=await client.rpc('staff_set_feedback_published',{p_id:id,p_published:published});assertCurrent(generation);if(response.error)throw response.error;return response.data;});},
    countNewFeedback(since){return run(async()=>{await requireIdentity();const generation=authGeneration;let query=client.from('customer_feedback').select('id',{count:'exact',head:true}).eq('status','nova');if(since)query=query.gt('created_at',since);const response=await query;assertCurrent(generation);if(response.error)throw response.error;return response.count||0;});},
    loadFeedbackPeople(){return run(async()=>{await requireIdentity();const generation=authGeneration;const response=await client.from('feedback_people').select('id,name,role,active,sort_order,created_at').order('sort_order').order('name');assertCurrent(generation);if(response.error)throw response.error;return response.data||[];});},
    deleteFeedbackPerson(id){return run(async()=>{await requireIdentity('admin');const generation=authGeneration;if(!validUuid(id))throw failure('VALIDATION');const response=await client.rpc('admin_delete_feedback_person',{p_id:id});assertCurrent(generation);if(response.error)throw response.error;return response.data;});},
    saveFeedbackPerson(data){return run(async()=>{await requireIdentity('admin');const generation=authGeneration;const name=String(data?.name||'').trim();if(name.length<2||name.length>100||!['vendedor','vendedor_interno','motorista','ajudante','ajudante_interno'].includes(data?.role)||(data.id&&!validUuid(data.id)))throw failure('VALIDATION');const sortOrder=Number(data.sort_order??0);if(!Number.isSafeInteger(sortOrder)||sortOrder<0||sortOrder>999)throw failure('VALIDATION');const response=await client.rpc('admin_save_feedback_person',{p_person:{...(data.id?{id:data.id}:{}),name,role:data.role,active:data.active!==false,sort_order:sortOrder}});assertCurrent(generation);if(response.error)throw response.error;return response.data;});},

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
