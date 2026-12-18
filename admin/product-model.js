import {parseMoney} from './money.js';
// Image references and concurrency tokens stay canonical; presentation URLs are separate.
const optionalText = value => value == null || String(value).trim() === '' ? null : String(value);
const displayNumber = value => value == null ? '' : Number(value);
const textFields = {
  type: 'technology', size: 'size', comfort: 'comfort', sku: 'sku', ean: 'ean',
  description: 'description', features: 'features', materials: 'materials', density: 'density',
  color: 'color', warranty: 'warranty', sourceUrl: 'source_url'
};
const numberFields = { width: 'width_cm', length: 'length_cm', height: 'height_cm', weight: 'weight_per_person_kg', price: 'price', old: 'old_price' };

function invalid(message = 'Confira os dados do anúncio.') {
  return Object.assign(new Error(message), { code: 'VALIDATION' });
}

function numberValue(value, { integer = false, minimum = 0, exclusive = false, maximum = Infinity, fallback = null } = {}) {
  if (value == null || value === '') return fallback;
  if (typeof value === 'boolean' || (typeof value === 'string' && !value.trim())) throw invalid('Informe um número válido.');
  const result = Number(value);
  if (!Number.isFinite(result) || (integer && !Number.isSafeInteger(result)) || (exclusive ? result <= minimum : result < minimum) || result > maximum) throw invalid('Informe um número válido.');
  return result;
}

function offerDate(value) {
  if (value == null || value === '') return null;
  if (typeof value !== 'string') throw invalid('Informe uma data válida.');
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const date = new Date(`${value}T00:00:00.000Z`);
    if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) throw invalid('Informe uma data válida.');
    return date.toISOString();
  }
  // Explicit timezone prevents the browser's local timezone changing a persisted date.
  if (!/(?:Z|[+-]\d{2}:\d{2})$/i.test(value) || !Number.isFinite(Date.parse(value))) throw invalid('Informe uma data válida.');
  return new Date(value).toISOString();
}

function displayDate(value) {
  return value && Number.isFinite(Date.parse(value)) ? new Date(value).toISOString().slice(0, 10) : '';
}

export function toProductModel(row, brands = []) {
  const brand = brands.find(item => String(item.id) === String(row.brand_id));
  const model = {
    id: row.id, name: row.name ?? '', brand: brand?.name ?? '', brandId: row.brand_id ?? null,
    productGroupId: row.product_group_id ?? null,
    cat: row.category ?? 'Colchões', stock: Number(row.stock ?? 0), minimum: Number(row.minimum_stock ?? 1),
    installments: Number(row.installments ?? 10), interestFree: row.interest_free ?? true, featured: row.featured ?? false,
    offerStart: displayDate(row.offer_start), offerEnd: displayDate(row.offer_end),
    carouselPosition: Array.isArray(row.carousel_highlights) ? (row.carousel_highlights[0]?.position ?? null) : (row.carousel_highlights?.position ?? row.carousel_position ?? null),
    draftCarouselPosition: row.draft_carousel_position ?? null,
    updatedAt: row.updated_at ?? null, createdAt: row.created_at ?? null,
    status: row.status ?? 'draft', isDemo: row.is_demo ?? false, deletedAt: row.deleted_at ?? null,
    listingState:row.listing_state??(row.status==='published'?'announced':'draft'),catalogRemovedAt:row.catalog_removed_at??null,
    publishedAt:row.published_at??null, publicationSnapshot:row.published_snapshot??null,
    images: [...(row.product_images ?? [])].sort((a, b) => a.position - b.position).map(image => image.url),
    history: [...(row.stock_movements ?? [])].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
      .map(movement => ({ delta: Number(movement.delta), reason: movement.reason ?? '', date: movement.created_at }))
  };
  for (const [field, column] of Object.entries(textFields)) model[field] = row[column] ?? '';
  for (const [field, column] of Object.entries(numberFields)) model[field] = displayNumber(row[column]);
  return model;
}

export function previewProductRow(model,resolveImage=value=>value,now=Date.now()){
 const p=toProductPayload(model,[{id:model.brandId??1,name:model.brand}]).p_product;
 const old=(!p.offer_start||Date.parse(p.offer_start)<=now)&&(!p.offer_end||Date.parse(p.offer_end)>now)?p.old_price:null;
 return {...p,id:model.id,brand:model.brand,cat:model.cat,type:model.type,old,available:model.stock>0,
  images:model.images.map(resolveImage),img:resolveImage(model.images[0]||'/fallback.svg')};
}

export function hasUnpublishedChanges(model,brands=[]){
 const snapshot=model.publicationSnapshot;
 if(!snapshot)return true;
 try{
  const payload=toProductPayload(model,brands).p_product;
  return Object.entries(payload).some(([key,value])=>{
   // Snapshots antigos podem não ter campos criados depois (ex.: ean, warranty):
   // campo ausente equivale a vazio, não é alteração não publicada.
   const old=snapshot.product?.[key]??null;
   return ['offer_start','offer_end'].includes(key)&&old&&value?Date.parse(old)!==Date.parse(value):JSON.stringify(old)!==JSON.stringify(value);
  })||JSON.stringify(snapshot.images)!==JSON.stringify(model.images)||snapshot.product?.stock!==model.stock||(model.draftCarouselPosition??null)!==(model.carouselPosition??null);
 }catch{return true;}
}

export function toProductPayload(model, brands = []) {
  if (!model || typeof model !== 'object' || !/^[A-Za-z0-9_-]{1,100}$/.test(model.id ?? '')) throw invalid('Identificador de anúncio inválido.');
  const brand = model.brand ? brands.find(item => item.name === model.brand) : null;
  if (model.brand && !brand) throw invalid('Selecione uma marca cadastrada.');
  const product = {
    id: model.id, name: String(model.name ?? ''), category: String(model.cat || 'Colchões'), brand_id: brand?.id ?? null,
    product_group_id: model.productGroupId || null,
    minimum_stock: numberValue(model.minimum, { integer: true, fallback: 1 }),
    installments: numberValue(model.installments, { integer: true, minimum: 1, maximum: 24, fallback: 10 }),
    interest_free: model.interestFree ?? true, featured: model.featured ?? false,
    offer_start: offerDate(model.offerStart), offer_end: offerDate(model.offerEnd),
    draft_carousel_position: model.draftCarouselPosition == null || model.draftCarouselPosition === '' ? null : numberValue(model.draftCarouselPosition, { integer: true, minimum: 1 })
  };
  if(product.product_group_id&&!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(product.product_group_id))throw invalid('Selecione uma família cadastrada.');
  for (const [field, column] of Object.entries(textFields)) product[column] = optionalText(model[field]);
  for (const [field, column] of Object.entries(numberFields)) product[column] = numberValue(['price','old'].includes(field)?parseMoney(model[field]):model[field], { exclusive: true });
  if (product.old_price != null && (product.price == null || product.old_price <= product.price)) throw invalid('O preço anterior deve ser maior que o preço de venda.');
  if (product.offer_start && product.offer_end && product.offer_end <= product.offer_start) throw invalid('O fim da oferta deve ser posterior ao início.');
  const images = model.images ?? [];
  if (!Array.isArray(images) || images.some(value => typeof value !== 'string' || /\/storage\/v1\/object\/sign\//i.test(value))) throw invalid('Use referências permanentes para as fotos.');
  const expected = model.updatedAt || null;
  if (expected && (!/(?:Z|[+-]\d{2}:\d{2})$/i.test(expected) || !Number.isFinite(Date.parse(expected)))) throw invalid('Versão do anúncio inválida.');
  return { p_product: product, p_images: [...images], p_expected_updated_at: expected };
}

export function duplicateProductModel(source,id,{keepFamily=true,copyPrice=true}={}){
 const copy=structuredClone(source);
 return {...copy,id,productGroupId:keepFamily?copy.productGroupId??null:null,sku:'',ean:'',price:copyPrice?copy.price:'',old:'',stock:0,images:[],history:[],status:'draft',listingState:'draft',isDemo:false,deletedAt:null,catalogRemovedAt:null,createdAt:null,updatedAt:null,publishedAt:null,publicationSnapshot:null,featured:false,offerStart:'',offerEnd:'',carouselPosition:null,draftCarouselPosition:null};
}
