import {createClient} from '@supabase/supabase-js';
import {readJsonBody,sameOrigin,jsonReply,consumeRateLimit,consumeBucketLimit,requestAddress} from '../server/security.mjs';

// "Como foi pra voce?" — avaliacao do cliente, sem premios.
// GET: pessoas que o cliente pode escolher (opcional; so a loja tambem vale).
// POST: envia a avaliacao. O convite para avaliar no Google e igual para
// todas as notas e fica na pagina, depois do envio.
const ratings=new Set([1,2,4,5]);
const reasons=new Set(['Atendimento','Produto','Preço e condições','Entrega','Montagem','Prazo','Pós-venda','Outro']);
const sources=new Set(['site','balcao','entrega','whatsapp']);
const personKey=/^(staff|profile):[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function validateFeedback(body){
 if(!body||typeof body!=='object'||Array.isArray(body))return null;
 const allowed=['rating','reasons','comment','person_key','customer_name','customer_phone','contact_consent','publish_consent','source','anonymous','website'];
 if(Object.keys(body).some(key=>!allowed.includes(key)))return null;
 // Honeypot: campo invisivel que so robo preenche.
 if(body.website!==undefined&&body.website!=='')return null;
 if(body.anonymous!==undefined&&typeof body.anonymous!=='boolean')return null;
 const anonymous=body.anonymous===true;
 if(!ratings.has(body.rating))return null;
 const picked=body.reasons??[];
 if(!Array.isArray(picked)||picked.length>8||picked.some(reason=>!reasons.has(reason)))return null;
 const text=(value,max)=>typeof value==='string'&&value.length<=max?value.trim():null;
 const clean=value=>value.replace(/<[^>]*>/g,'').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g,'').replace(/\s+/g,' ').trim();
 const commentRaw=text(body.comment??'',500);
 const comment=commentRaw===null?null:clean(commentRaw);
 const nameRaw=text(body.customer_name??'',100);
 const name=nameRaw===null?null:clean(nameRaw);
 const phone=text(body.customer_phone??'',30);
 if(comment===null||name===null||phone===null)return null;
 if(/https?:\/\/|www\.|<script|javascript:/i.test(comment+' '+name))return null;
 if(body.contact_consent!==undefined&&typeof body.contact_consent!=='boolean')return null;
 if(body.publish_consent!==undefined&&typeof body.publish_consent!=='boolean')return null;
 const consent=body.contact_consent===true;
 if(body.person_key!==undefined&&body.person_key!==''&&!personKey.test(body.person_key))return null;
 const source=body.source??'site';
 if(!sources.has(source))return null;
 return {
  rating:body.rating,
  reasons:[...new Set(picked)],
  comment,
  person_key:body.person_key||'',
  customer_name:anonymous?'':name,
  customer_phone:!anonymous&&consent?phone:'',
  contact_consent:!anonymous&&consent,
  publish_consent:body.publish_consent===true,
  source
 };
}

export function createFeedbackHandler({env=process.env,createClientFn=createClient,consumeLimit=consumeRateLimit,consumeBucket=consumeBucketLimit}={}){
 return async(req,res)=>{
  res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
  const reply=(status,payload)=>jsonReply(res,status,payload);
  if(!['GET','POST'].includes(req.method)){res.setHeader('Allow','GET, POST');return reply(405,{error:{code:'VALIDATION'}});}
  if(!sameOrigin(req,{required:req.method==='POST'}))return reply(403,{error:{code:'ACCESS_DENIED'}});
  if(!env.SUPABASE_URL||!env.SUPABASE_SERVICE_ROLE_KEY)return reply(503,{error:{code:'NETWORK'}});
  try{
   const client=createClientFn(env.SUPABASE_URL,env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
   if(req.method==='GET'){
    const query=new URL(req.url||'/api/feedback','https://loja.example').searchParams;
    if(query.get('public')==='1'){
     if(!await consumeLimit(client,req,env,'feedback-public',{limit:120,windowSeconds:60}))return reply(429,{error:{code:'RATE_LIMITED'}});
     const limit=Math.min(100,Math.max(1,Number(query.get('limit'))||50));
     const result=await client.rpc('feedback_public_list',{p_limit:limit});
     if(result.error||!result.data||typeof result.data!=='object')return reply(503,{error:{code:'NETWORK'}});
     const reviews=(Array.isArray(result.data.reviews)?result.data.reviews:[]).map(item=>({
      rating:item.rating,reasons:Array.isArray(item.reasons)?item.reasons:[],comment:String(item.comment||''),
      customer_name:String(item.customer_name||'Cliente da Eletro Armin'),
      person_name:String(item.person_name||''),person_role:item.person_role||null,created_at:item.created_at
     }));
     return reply(200,{data:{average:Number(result.data.average)||null,count:Number(result.data.count)||0,reviews}});
    }
    if(!await consumeLimit(client,req,env,'feedback-people',{limit:60,windowSeconds:60}))return reply(429,{error:{code:'RATE_LIMITED'}});
    const result=await client.rpc('feedback_people_public');
    if(result.error||!Array.isArray(result.data))return reply(503,{error:{code:'NETWORK'}});
    const people=result.data
     .filter(person=>personKey.test(person?.key||'')&&typeof person.name==='string'&&['vendedor','vendedor_interno','motorista','ajudante','ajudante_interno'].includes(person.role))
     .map(({key,name,role})=>({key,name,role}));
    return reply(200,{data:{people}});
   }
   let body;try{body=await readJsonBody(req,8192);}catch{return reply(400,{error:{code:'VALIDATION'}});}
   const feedback=validateFeedback(body);
   if(!feedback)return reply(400,{error:{code:'VALIDATION'}});
   // Antiataque em camadas, sem travar cliente de verdade:
   // no maximo 3 avaliacoes por hora e 6 por dia do mesmo endereco;
   // o mesmo comentario nao entra duas vezes no dia; e ninguem consegue
   // mirar muitas avaliacoes na mesma pessoa (ou so na loja) no mesmo dia.
   if(!await consumeLimit(client,req,env,'feedback-submit',{limit:3,windowSeconds:3600}))return reply(429,{error:{code:'RATE_LIMITED'}});
   if(!await consumeLimit(client,req,env,'feedback-submit-day',{limit:6,windowSeconds:86400}))return reply(429,{error:{code:'RATE_LIMITED'}});
   const target=requestAddress(req)+':'+(feedback.person_key||'loja');
   if(!await consumeBucket(client,env,'feedback-target',target,{limit:2,windowSeconds:86400}))return reply(429,{error:{code:'RATE_LIMITED'}});
   const normalized=feedback.comment.toLowerCase().replace(/\s+/g,' ').trim();
   if(normalized.length>=8&&!await consumeBucket(client,env,'feedback-duplicate',feedback.rating+':'+feedback.person_key+':'+normalized,{limit:1,windowSeconds:86400}))return reply(429,{error:{code:'RATE_LIMITED'}});
   const result=await client.rpc('submit_customer_feedback',{p_feedback:feedback});
   if(result.error)return reply(result.error.code==='22023'?400:503,{error:{code:result.error.code==='22023'?'VALIDATION':'NETWORK'}});
   return reply(201,{data:{ok:true}});
  }catch{return reply(503,{error:{code:'NETWORK'}});}
 };
}
export default createFeedbackHandler();
