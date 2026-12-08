import {normalizePhone} from '../scripts/whatsapp-order.mjs';

const invalid=message=>Object.assign(new Error(message||'Confira os dados informados.'),{code:'VALIDATION'});
const text=(value,max,required=false)=>{const result=String(value??'').trim();if(result.length>max||(required&&!result)||/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(result))throw invalid();return result;};
const number=(value,min,max,integer=false)=>{const n=Number(value);if(!Number.isFinite(n)||n<min||n>max||(integer&&!Number.isSafeInteger(n)))throw invalid();return n;};
export const validUuid=value=>typeof value==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
export function safeExternalUrl(value){
 if(value==null||String(value).trim()==='')return null;
 try{const url=new URL(String(value).trim());if(url.protocol!=='https:'||url.username||url.password)throw invalid();return url.href;}catch{throw invalid('Informe um endereço HTTPS válido, sem credenciais.');}
}
export function validateTaxonomy(data={},kind){
 const result={name:text(data.name,100,true),description:text(data.description,2000)||null,active:data.active!==false};
 if(data.id!=null)result.id=number(data.id,1,Number.MAX_SAFE_INTEGER,true);
 if(kind==='brand'){result.website=safeExternalUrl(data.website);result.logo_url=safeExternalUrl(data.logo_url??data.logoUrl);}
 return result;
}
export function validateCollection(data={},ids=[]){
 if(!Array.isArray(ids)||!ids.length||ids.length>30||new Set(ids).size!==ids.length||ids.some(id=>typeof id!=='string'||!/^[A-Za-z0-9_-]{1,100}$/.test(id)))throw invalid('Escolha de 1 a 30 produtos diferentes.');
 const result={title:text(data.title,150,true),active:data.active!==false};
 if(data.id!=null){if(!validUuid(data.id))throw invalid();result.id=data.id;}
 const expires=data.expires_at||new Date(Date.now()+30*86400000).toISOString();
 if(!Number.isFinite(Date.parse(expires)))throw invalid('Informe uma validade válida.');
 result.expires_at=new Date(expires).toISOString();return result;
}
export function validateRegion(data={}){
 const result={municipality:text(data.municipality,150,true),ibge_code:text(data.ibge_code,7)||null,urban_price:data.urban_price===''||data.urban_price==null?null:number(data.urban_price,0,100000),rural_price:data.rural_price===''||data.rural_price==null?null:number(data.rural_price,0,100000),active:data.active!==false,confirmed:data.confirmed===true,notes:text(data.notes,2000)||null,position:number(data.position??0,0,100000,true)};
 if(result.ibge_code&&!/^\d{7}$/.test(result.ibge_code))throw invalid('Código IBGE deve ter sete dígitos.');
 if(data.id!=null){if(!validUuid(data.id))throw invalid();result.id=data.id;}return result;
}
export function validateStoreSettings(data={}){
 const result={};for(const key of ['address','hours','commercial_terms','surcharge_notice','pickup_info','delivery_info'])result[key]=text(data[key],4000)||null;
 result.phone=data.phone?normalizePhone(data.phone):null;
 result.max_installments=number(data.max_installments??12,1,12,true);return result;
}
