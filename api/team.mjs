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
  const send=(status,code,data)=>{const payload=code?{error:{code}}:{data};if(typeof res.status==='function')return res.status(status).json(payload);res.statusCode=status;res.setHeader('Content-Type','application/json; charset=utf-8');res.end(JSON.stringify(payload));};
  if(!['GET','POST','PATCH','DELETE'].includes(req.method)){res.setHeader('Allow','GET, POST, PATCH, DELETE');return send(405,'VALIDATION');}
  if(!sameOrigin(req,{required:req.method!=='GET'}))return send(403,'ACCESS_DENIED');
  const token=/^Bearer ([A-Za-z0-9._-]+)$/.exec(req.headers.authorization||'')?.[1];
  if(!token)return send(401,'AUTH_REQUIRED');
  if(!env.SUPABASE_URL||!env.SUPABASE_PUBLISHABLE_KEY)return send(503,'NETWORK');
  try{
   const client=createClientFn(env.SUPABASE_URL,env.SUPABASE_PUBLISHABLE_KEY,{auth:{persistSession:false,autoRefreshToken:false},global:{headers:{Authorization:'Bearer '+token}}});
   const user=await client.auth.getUser(token);
   if(user.error||!user.data?.user)return send(401,'AUTH_REQUIRED');
   const staff=await client.from('staff').select('role,active').eq('user_id',user.data.user.id).maybeSingle();
   if(staff.error||!staff.data?.active||staff.data.role!=='admin')return send(403,'ACCESS_DENIED');
   if(env.SUPABASE_SERVICE_ROLE_KEY){
    const privilegedLimit=createClientFn(env.SUPABASE_URL,env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
    if(!await consumeLimit(privilegedLimit,req,env,'team',{limit:req.method==='GET'?120:30,windowSeconds:60,identity:user.data.user.id})){res.setHeader('Retry-After','60');return send(429,'RATE_LIMITED');}
   }
   if(req.method==='GET'){const result=await client.rpc('admin_list_staff');if(result.error)return send(result.error.code==='42501'?403:500,result.error.code==='42501'?'ACCESS_DENIED':'NETWORK');const contacts=await client.from('staff_contacts').select('user_id,phone');if(contacts.error)return send(500,'NETWORK');return send(200,null,result.data.map(member=>({...member,phone:contacts.data.find(c=>c.user_id===member.user_id)?.phone||''})));}
   let body;try{body=await bodyOf(req);}catch{return send(400,'VALIDATION');}
   if(req.method==='DELETE'){
    if(!/^[0-9a-f-]{36}$/i.test(body.userId||'')||body.userId.toLowerCase()===user.data.user.id.toLowerCase())return send(400,'VALIDATION');
    const target=await staffMember(client,body.userId);
    if(target.error)return send(503,'NETWORK');if(!target.data)return send(404,'VALIDATION');
    // Preserve Auth identity and historical actors. The serialized RPC protects
    // the last active administrator and revokes all staff access through RLS.
    const changed=await client.rpc('admin_manage_staff',{p_user_id:body.userId,p_role:target.data.role,p_active:false});
    if(changed.error)return send(changed.error.code==='42501'?403:400,changed.error.code==='42501'?'ACCESS_DENIED':'VALIDATION');
    return send(200,null,{deactivated:body.userId});
   }
   let phone;try{if(body.phone!==undefined&&body.phone!=='')phone=normalizePhone(body.phone);}catch{return send(400,'VALIDATION');}
   if(req.method==='PATCH'){
    if(!/^[0-9a-f-]{36}$/i.test(body.userId||'')||!['admin','seller'].includes(body.role)||typeof body.active!=='boolean')return send(400,'VALIDATION');
    const newPassword=body.password===undefined||body.password===''?null:body.password;
    if(newPassword!==null&&(typeof newPassword!=='string'||newPassword.length<10||newPassword.length>72))return send(400,'VALIDATION');
    const newName=body.fullName===undefined||body.fullName===''?null:typeof body.fullName==='string'?body.fullName.trim():'';
    if(newName!==null&&(newName.length<2||newName.length>100))return send(400,'VALIDATION');
    if(body.userId.toLowerCase()===user.data.user.id.toLowerCase()&&(body.role!=='admin'||!body.active))return send(400,'VALIDATION');
    const target=await staffMember(client,body.userId);
    if(target.error)return send(503,'NETWORK');if(!target.data)return send(404,'VALIDATION');
    let privileged;
    let previousName;
    if(newPassword!==null||newName!==null){
     const key=env.SUPABASE_SERVICE_ROLE_KEY;
     if(!key)return send(503,'NETWORK');
     privileged=createClientFn(env.SUPABASE_URL,key,{auth:{persistSession:false,autoRefreshToken:false}});
     if(newName!==null){
      const previous=await privileged.auth.admin.getUserById(body.userId);
      if(previous.error||!previous.data?.user)return send(500,'NETWORK');
      previousName=previous.data.user.user_metadata?.full_name??null;
     }
     const attrs={};
     if(newPassword!==null)attrs.password=newPassword;
     if(newName!==null)attrs.user_metadata={full_name:newName};
     const updated=await privileged.auth.admin.updateUserById(body.userId,attrs);
     if(updated.error){
      const invalid=[400,404,422].includes(Number(updated.error.status));
      return send(invalid?400:500,invalid?'VALIDATION':'NETWORK');
     }
    }
    let result;
    try{
     result=await client.rpc(phone?'admin_manage_staff_contact':'admin_manage_staff',{p_user_id:body.userId,p_role:body.role,p_active:body.active,...(phone?{p_phone:phone}:{})});
    }catch{result={error:{code:'NETWORK'}};}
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
     if(privileged&&(newPassword!==null||!nameRestored))return send(409,'AUTH_UPDATED_ACCESS_FAILED');
     if(result.error.code==='NETWORK')return send(500,'NETWORK');
     return send(result.error.code==='42501'?403:400,result.error.code==='42501'?'ACCESS_DENIED':'VALIDATION');
    }
    return send(200,null,result.data);
   }
   const name=typeof body.name==='string'?body.name.trim():'';
   const email=typeof body.email==='string'?body.email.trim().toLowerCase():'';
   const password=body.password;
   if(name.length<2||name.length>100||email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||typeof password!=='string'||password.length<10||password.length>72)return send(400,'VALIDATION');
   const key=env.SUPABASE_SERVICE_ROLE_KEY;
   if(!key)return send(503,'NETWORK');
   const privileged=createClientFn(env.SUPABASE_URL,key,{auth:{persistSession:false,autoRefreshToken:false}});
   const created=await privileged.auth.admin.createUser({email,password,email_confirm:true,user_metadata:{full_name:name}});
   if(created.error||!created.data?.user)return send(409,'ACCOUNT_EXISTS');
   const assigned=await client.rpc(phone?'admin_manage_staff_contact':'admin_manage_staff',{p_user_id:created.data.user.id,p_role:'seller',p_active:true,...(phone?{p_phone:phone}:{})});
   if(assigned.error){await privileged.auth.admin.deleteUser(created.data.user.id);return send(assigned.error.code==='42501'?403:500,assigned.error.code==='42501'?'ACCESS_DENIED':'NETWORK');}
   return send(201,null,assigned.data);
  }catch{return send(500,'NETWORK');}
 };
}
export default createTeamHandler();
