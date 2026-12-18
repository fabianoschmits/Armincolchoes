import {normalizePhone} from '../scripts/whatsapp-order.mjs';

const invalid=message=>Object.assign(new Error(message||'Confira os dados informados.'),{code:'VALIDATION'});
const text=(value,max,required=false)=>{const result=String(value??'').trim();if(result.length>max||(required&&!result)||/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(result))throw invalid();return result;};
const number=(value,min,max,integer=false)=>{const n=Number(value);if(!Number.isFinite(n)||n<min||n>max||(integer&&!Number.isSafeInteger(n)))throw invalid();return n;};
export const validUuid=value=>typeof value==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
export function safeExternalUrl(value){
 if(value==null||String(value).trim()==='')return null;
 try{const input=String(value).trim();if(input.length>2048||/[\s<>"\\]/.test(input))throw invalid();const url=new URL(input);if(url.protocol!=='https:'||url.username||url.password)throw invalid();return url.href;}catch{throw invalid('Informe um endereço HTTPS válido, sem credenciais, com até 2.048 caracteres.');}
}
function safeBrandLogo(value){
 const input=String(value??'').trim();
 if(input.startsWith('/')){
  if(input.length<=2048&&/^\/marcas\/[A-Za-z0-9_-][A-Za-z0-9_.-]*$/.test(input))return input;
  throw invalid('Use uma URL HTTPS ou um arquivo em /marcas/, sem subpastas.');
 }
 return safeExternalUrl(input);
}
export function validateTaxonomy(data={},kind){
 const result={name:text(data.name,100,true),description:text(data.description,2000)||null,active:data.active!==false};
 if(data.id!=null)result.id=number(data.id,1,Number.MAX_SAFE_INTEGER,true);
 if(kind==='brand'){result.website=safeExternalUrl(data.website);result.logo_url=safeBrandLogo(data.logo_url??data.logoUrl);}
 return result;
}
const day=86400000,collectionZone='America/Sao_Paulo';
export function collectionLocalDate(value=Date.now()){
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:collectionZone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(value));
 return ['year','month','day'].map(key=>parts.find(part=>part.type===key).value).join('-');
}
function collectionDayEnd(value){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(value))throw invalid('Informe uma validade válida.');
 const utc=Date.parse(value+'T23:59:59.999Z');
 if(!Number.isFinite(utc)||new Date(utc).toISOString().slice(0,10)!==value)throw invalid('Informe uma validade válida.');
 const offset=new Intl.DateTimeFormat('en-US',{timeZone:collectionZone,timeZoneName:'shortOffset'}).formatToParts(new Date(utc)).find(part=>part.type==='timeZoneName').value;
 const match=/^GMT(?:([+-])(\d{1,2})(?::(\d{2}))?)?$/.exec(offset);
 if(!match)throw invalid('Não foi possível calcular a validade.');
 const minutes=match[1]?(Number(match[2])*60+Number(match[3]||0))*(match[1]==='-'?-1:1):0;
 return utc-minutes*60000;
}
export function collectionDateLimits(now=Date.now()){
 // The last selectable day must finish before the SQL horizon of 366 days.
 return {min:collectionLocalDate(now),max:collectionLocalDate(now+365*day)};
}
export function filterCommercialRecords(items,{query='',status='all'}={},now=Date.now()){
 const normalize=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR');
 const term=normalize(query).trim();
 return items.filter(item=>{
  const expired=item.expires_at!=null&&Date.parse(item.expires_at)<=now;
  const matchesStatus=status==='all'||status==='active'&&(item.active!==false&&!expired)||status==='inactive'&&item.active===false||status==='expired'&&(item.active!==false&&expired)||status==='confirmed'&&item.confirmed===true||status==='suggested'&&item.confirmed!==true;
  return matchesStatus&&(!term||normalize([item.name,item.title,item.municipality,item.description,item.brand_name,item.website,item.notes].filter(Boolean).join(' ')).includes(term));
 });
}
export function validateCollection(data={},ids=[],now=Date.now()){
 if(!Array.isArray(ids)||!ids.length||ids.length>30||new Set(ids).size!==ids.length||ids.some(id=>typeof id!=='string'||!/^[A-Za-z0-9_-]{1,100}$/.test(id)))throw invalid('Escolha de 1 a 30 produtos diferentes.');
 const result={title:text(data.title,150,true),active:data.active!==false};
 if(data.id!=null){if(!validUuid(data.id))throw invalid();result.id=data.id;}
 const expires=String(data.expires_at||collectionLocalDate(now+30*day));
 const expiry=/^\d{4}-\d{2}-\d{2}$/.test(expires)?collectionDayEnd(expires):Date.parse(expires);
 if(!Number.isFinite(expiry))throw invalid('Informe uma validade válida.');
 if(result.active&&expiry<=now)throw invalid('Escolha uma validade futura para ativar o catálogo.');
 if(expiry>now+366*day)throw invalid('A validade pode ser de até 366 dias.');
 result.expires_at=new Date(expiry).toISOString();return result;
}
export function validateRegion(data={}){
 const result={municipality:text(data.municipality,120,true),ibge_code:text(data.ibge_code,7)||null,urban_price:data.urban_price===''||data.urban_price==null?null:number(data.urban_price,0,999999.99),rural_price:data.rural_price===''||data.rural_price==null?null:number(data.rural_price,0,999999.99),active:data.active!==false,confirmed:data.confirmed===true,notes:text(data.notes,2000)||null,position:number(data.position??0,0,10000,true)};
 if(result.ibge_code&&!/^\d{7}$/.test(result.ibge_code))throw invalid('Código IBGE deve ter sete dígitos.');
 if(data.id!=null){if(!validUuid(data.id))throw invalid();result.id=data.id;}return result;
}
export function validateStoreSettings(data={}){
 const result={};for(const [key,max] of Object.entries({address:1000,hours:1000,commercial_terms:4000,surcharge_notice:1000,pickup_info:2000,delivery_info:2000}))result[key]=text(data[key],max)||null;
 result.phone=data.phone?normalizePhone(data.phone):null;
 result.max_installments=number(data.max_installments??10,1,12,true);
 result.theme=['atual','azul-posts'].includes(data.theme)?data.theme:'atual';
 result.theme_background=['fixo','variando'].includes(data.theme_background)?data.theme_background:'variando';
 result.theme_celebration=['nenhum','natal'].includes(data.theme_celebration)?data.theme_celebration:((data.theme_christmas===true||data.theme_christmas==='ligado'||data.theme_christmas==='true')?'natal':'nenhum');
 result.theme_christmas=result.theme_celebration==='natal';
 result.tv_mode=['selecionados','todos-produtos'].includes(data.tv_mode)?data.tv_mode:'todos';
 const tvIds=Array.isArray(data.tv_product_ids)?data.tv_product_ids:[];
 if(tvIds.length>100||tvIds.some(id=>typeof id!=='string'||!/^[A-Za-z0-9_-]{1,100}$/.test(id)))throw invalid('Seleção da TV inválida.');
 result.tv_product_ids=[...new Set(tvIds)];
 result.tv_seconds=number(data.tv_seconds??9,4,60,true);
 result.tv_theme=data.tv_theme==='padrao'?'padrao':'azul';
 result.tv_celebration=['nenhum','natal'].includes(data.tv_celebration)?data.tv_celebration:'nenhum';
 const tvMessages=Array.isArray(data.tv_messages)?data.tv_messages:[];
 if(tvMessages.length>30)throw invalid('A TV aceita até 30 frases.');
 result.tv_messages=tvMessages.map(item=>{if(!item||typeof item!=='object'||Array.isArray(item))throw invalid('Frase da TV inválida.');
  return{eyebrow:text(item.eyebrow,60),title:text(item.title,160,true),support:text(item.support,200),active:item.active!==false,celebration:item.celebration==='natal'?'natal':'sempre'};});
 result.tv_message_seconds=number(data.tv_message_seconds??7,3,30,true);
 result.tv_message_every=number(data.tv_message_every??5,1,30,true);return result;
}
