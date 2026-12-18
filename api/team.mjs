import { createClient } from '@supabase/supabase-js';
import {normalizePhone} from '../scripts/whatsapp-order.mjs';
import {sameOrigin,consumeRateLimit} from '../server/security.mjs';

async function bodyOf(req) {
 if(req.body && typeof req.body==='object' && !Array.isArray(req.body))return req.body;
 let text='';
 if(typeof req.body==='string')text=req.body;
 else for await(const chunk of req){text+=chunk.toString();if(Buffer.byteLength(text)>16384)throw new Error('body');}
 if(Buffer.byteLength(text)>16384)throw new Error('body');
 const body=JSON.parse(text);if(!body||typeof body!=='object'||Array.isArray(body))throw new Error('body');return body;
}
// Staff rows are self-readable under RLS. Resolve other members through the
// administrator-only directory rather than widening direct table visibility.
async function staffMember(client,userId){
 const {data,error}=await client.rpc('admin_list_staff');
 return {error,data:Array.isArray(data)?data.find(member=>member.user_id.toLowerCase()===userId.toLowerCase()):null};
}
export function createTeamHandler({env=process.env,createClientFn=createClient,consumeLimit=consumeRateLimit}={}) {
 return async function handler(req,res){
  res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
  const errorMessages={AUTH_REQUIRED:'Entre na sua conta para acessar o painel.',ACCESS_DENIED:'Sua conta não tem permissão para esta ação.',VALIDATION:'Confira os dados informados e tente novamente.',NETWORK:'Não foi possível concluir a operação. Confira a conexão e tente novamente.',RATE_LIMITED:'Muitas tentativas. Aguarde um minuto e tente novamente.',ACCOUNT_EXISTS:'Não foi possível criar esta conta. Confira o e-mail ou consulte a equipe existente.',AUTH_UPDATED_ACCESS_FAILED:'Nome ou senha já atualizados, mas não foi possível alterar o acesso da conta. Recarregue a equipe e confira as permissões antes de tentar novamente.'};
  const cleanDetail=value=>{let text=String(value??'').trim();if(/secret|private|raw sql|\bsql\b|relation |column |constraint|violates|duplicate key|syntax error/i.test(text))return '';text=text.replace(/sb_(secret|publishable)_[A-Za-z0-9_-]+/gi,'[chave oculta]').replace(/eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g,'[token oculto]').replace(/\s+/g,' ');return text.length>320?text.slice(0,317)+'…':text;};
  const send=(status,code,data,extra={})=>{const payload=code?{error:{code,message:extra.message||errorMessages[code]||errorMessages.NETWORK,...(cleanDetail(extra.detail)?{detail:cleanDetail(extra.detail)}:{}),...(extra.sourceCode?{sourceCode:String(extra.sourceCode)}:{})}}:{data};if(typeof res.status==='function')return res.status(status).json(payload);res.statusCode=status;res.setHeader('Content-Type','application/json; charset=utf-8');res.end(JSON.stringify(payload));};
  const fromError=(error,fallbackStatus=500)=>{const denied=error?.code==='42501';const invalid=/^(22|23)/.test(String(error?.code||''))||error?.code==='P0001';return send(denied?403:invalid?400:fallbackStatus,denied?'ACCESS_DENIED':invalid?'VALIDATION':'NETWORK',null,{detail:error?.message,sourceCode:error?.code});};
  if(!['GET','POST','PATCH','DELETE'].includes(req.method)){res.setHeader('Allow','GET, POST, PATCH, DELETE');return send(405,'VALIDATION',null,{message:'Método não permitido nesta operação da equipe.',detail:'Método '+req.method});}
  if(!sameOrigin(req,{required:req.method!=='GET'}))return send(403,'ACCESS_DENIED',null,{message:'Origem da requisição não autorizada.'});
  const token=/^Bearer ([A-Za-z0-9._-]+)$/.exec(req.headers.authorization||'')?.[1];
  if(!token)return send(401,'AUTH_REQUIRED',null,{detail:'Sessão ausente ou expirada.'});
  if(!env.SUPABASE_URL||!env.SUPABASE_PUBLISHABLE_KEY)return send(503,'NETWORK',null,{message:'Configuração do servidor incompleta para a equipe.',detail:'SUPABASE_URL/SUPABASE_PUBLISHABLE_KEY ausente no ambiente.'});
  try{
   const client=createClientFn(env.SUPABASE_URL,env.SUPABASE_PUBLISHABLE_KEY,{auth:{persistSession:false,autoRefreshToken:false},global:{headers:{Authorization:'Bearer '+token}}});
   const user=await client.auth.getUser(token);
   if(user.error||!user.data?.user)return send(401,'AUTH_REQUIRED',null,{detail:user.error?.message,sourceCode:user.error?.code});
   const staff=await client.from('staff').select('role,active').eq('user_id',user.data.user.id).maybeSingle();
   if(staff.error)return fromError(staff.error);if(!staff.data?.active||staff.data.role!=='admin')return send(403,'ACCESS_DENIED',null,{detail:!staff.data?'Conta sem acesso de equipe.':!staff.data.active?'Conta inativa.':'Somente administradores gerenciam a equipe.'});
   if(env.SUPABASE_SERVICE_ROLE_KEY){
    const privilegedLimit=createClientFn(env.SUPABASE_URL,env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
    if(!await consumeLimit(privilegedLimit,req,env,'team',{limit:req.method==='GET'?120:30,windowSeconds:60,identity:user.data.user.id})){res.setHeader('Retry-After','60');return send(429,'RATE_LIMITED',null,{detail:'Limite de requisições da equipe atingido.'});}
   }
   if(req.method==='GET'){const result=await client.rpc('admin_list_staff');if(result.error)return fromError(result.error);const contacts=await client.from('staff_contacts').select('user_id,phone');if(contacts.error)return fromError(contacts.error);return send(200,null,result.data.map(member=>({...member,phone:contacts.data.find(c=>c.user_id===member.user_id)?.phone||''})));}
   let body;try{body=await bodyOf(req);}catch{return send(400,'VALIDATION',null,{message:'Corpo da requisição inválido ou grande demais.'});}
   if(req.method==='DELETE'){
    if(!/^[0-9a-f-]{36}$/i.test(body.userId||''))return send(400,'VALIDATION',null,{message:'Identificador da conta inválido.'});if(body.userId.toLowerCase()===user.data.user.id.toLowerCase())return send(400,'VALIDATION',null,{message:'Você não pode desativar a própria conta.'});
    const target=await staffMember(client,body.userId);
    if(target.error)return fromError(target.error,503);if(!target.data)return send(404,'VALIDATION',null,{message:'Conta não encontrada na equipe.'});
    // Preserve Auth identity and historical actors. The serialized RPC protects
    // the last active administrator and revokes all staff access through RLS.
    const changed=await client.rpc('admin_manage_staff',{p_user_id:body.userId,p_role:target.data.role,p_active:false});
    if(changed.error)return fromError(changed.error,400);
    return send(200,null,{deactivated:body.userId});
   }
   let phone;try{if(body.phone!==undefined&&body.phone!=='')phone=normalizePhone(body.phone);}catch{return send(400,'VALIDATION',null,{message:'WhatsApp comercial inválido. Confira o DDD e o número.'});}
   if(req.method==='PATCH'){
    if(!/^[0-9a-f-]{36}$/i.test(body.userId||''))return send(400,'VALIDATION',null,{message:'Identificador da conta inválido.'});if(!['admin','seller'].includes(body.role))return send(400,'VALIDATION',null,{message:'Papel inválido: escolha Vendedor ou Administrador.',detail:'Papel recebido: '+String(body.role??'(vazio)')});if(typeof body.active!=='boolean')return send(400,'VALIDATION',null,{message:'Situação da conta inválida.'});if(body.salesContact!==undefined&&typeof body.salesContact!=='boolean')return send(400,'VALIDATION',null,{message:'Contato de venda inválido: marque ou desmarque a opção.'});
    const newPassword=body.password===undefined||body.password===''?null:body.password;
    if(newPassword!==null&&(typeof newPassword!=='string'||newPassword.length<10||newPassword.length>72))return send(400,'VALIDATION',null,{message:'A nova senha precisa ter de 10 a 72 caracteres.'});
    let newName=body.fullName===undefined||body.fullName===''?null:typeof body.fullName==='string'?body.fullName.trim():'';
    if(newName!==null&&(newName.length<2||newName.length>100))return send(400,'VALIDATION',null,{message:'O nome precisa ter de 2 a 100 caracteres.'});
    if(body.userId.toLowerCase()===user.data.user.id.toLowerCase()&&(body.role!=='admin'||!body.active))return send(400,'VALIDATION',null,{message:'Você não pode remover o próprio acesso de administrador.'});
    const target=await staffMember(client,body.userId);
    if(target.error)return fromError(target.error,503);if(!target.data)return send(404,'VALIDATION',null,{message:'Conta não encontrada na equipe.'});
    // O formulário sempre envia o nome; nome igual não é troca de nome e não
    // pode bloquear a mudança de papel (ex.: promover vendedor a admin).
    if(newName!==null&&newName===String(target.data.full_name||'').trim())newName=null;
    let privileged;
    let previousName;
    if(newPassword!==null||newName!==null){
     const key=env.SUPABASE_SERVICE_ROLE_KEY;
     if(!key)return send(503,'NETWORK',null,{message:'Configuração do servidor incompleta para alterar nome ou senha.',detail:'SUPABASE_SERVICE_ROLE_KEY ausente no ambiente.'});
     privileged=createClientFn(env.SUPABASE_URL,key,{auth:{persistSession:false,autoRefreshToken:false}});
     if(newName!==null){
      const previous=await privileged.auth.admin.getUserById(body.userId);
      if(previous.error||!previous.data?.user)return send(500,'NETWORK',null,{message:'Não foi possível ler a conta no serviço de autenticação.',detail:previous.error?.message,sourceCode:previous.error?.code});
      previousName=previous.data.user.user_metadata?.full_name??null;
     }
     const attrs={};
     if(newPassword!==null)attrs.password=newPassword;
     if(newName!==null)attrs.user_metadata={full_name:newName};
     const updated=await privileged.auth.admin.updateUserById(body.userId,attrs);
     if(updated.error){
      const invalid=[400,404,422].includes(Number(updated.error.status));
      return send(invalid?400:500,invalid?'VALIDATION':'NETWORK',null,{message:invalid?'O serviço de autenticação recusou a alteração de nome ou senha.':'Falha no serviço de autenticação ao alterar nome ou senha.',detail:updated.error.message,sourceCode:updated.error.code});
     }
    }
    let result;
    try{
     result=await client.rpc(phone?'admin_manage_staff_contact':'admin_manage_staff',{p_user_id:body.userId,p_role:body.role,p_active:body.active,...(phone?{p_phone:phone}:{}),...(body.salesContact!==undefined?{p_sales_contact:body.salesContact}:{})});
    }catch(error){result={error:{code:'NETWORK',message:error?.message}};}
    if(result.error){
     let nameRestored=true;
     if(privileged&&newName!==null){
      try{
       const restored=await privileged.auth.admin.updateUserById(body.userId,{user_metadata:{full_name:previousName}});
       nameRestored=!restored.error;
      }catch{nameRestored=false;}
     }
     // A password cannot be recovered after Auth accepts it. Surface that partial
     // outcome so the administrator knows which credentials already took effect.
     if(privileged&&(newPassword!==null||!nameRestored))return send(409,'AUTH_UPDATED_ACCESS_FAILED',null,{detail:result.error.message,sourceCode:result.error.code});
     return fromError(result.error,400);
    }
    return send(200,null,result.data);
   }
   const name=typeof body.name==='string'?body.name.trim():'';
   const email=typeof body.email==='string'?body.email.trim().toLowerCase():'';
   const password=body.password;
   if(name.length<2||name.length>100)return send(400,'VALIDATION',null,{message:'O nome precisa ter de 2 a 100 caracteres.'});if(email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return send(400,'VALIDATION',null,{message:'E-mail inválido.'});if(typeof password!=='string'||password.length<10||password.length>72)return send(400,'VALIDATION',null,{message:'A senha temporária precisa ter de 10 a 72 caracteres.'});
   const key=env.SUPABASE_SERVICE_ROLE_KEY;
   if(!key)return send(503,'NETWORK',null,{message:'Configuração do servidor incompleta para criar contas.',detail:'SUPABASE_SERVICE_ROLE_KEY ausente no ambiente.'});
   const privileged=createClientFn(env.SUPABASE_URL,key,{auth:{persistSession:false,autoRefreshToken:false}});
   const created=await privileged.auth.admin.createUser({email,password,email_confirm:true,user_metadata:{full_name:name}});
   if(created.error||!created.data?.user)return send(409,'ACCOUNT_EXISTS',null,{detail:created.error?.message,sourceCode:created.error?.code});
   const assigned=await client.rpc(phone?'admin_manage_staff_contact':'admin_manage_staff',{p_user_id:created.data.user.id,p_role:'seller',p_active:true,...(phone?{p_phone:phone}:{})});
   if(assigned.error){await privileged.auth.admin.deleteUser(created.data.user.id);return fromError(assigned.error);}
   return send(201,null,assigned.data);
  }catch(error){return send(500,'NETWORK',null,{detail:error?.message,sourceCode:error?.code});}
 };
}
export default createTeamHandler();
