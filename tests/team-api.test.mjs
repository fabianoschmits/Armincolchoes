import test from 'node:test';
import assert from 'node:assert/strict';
import { createTeamHandler } from '../api/team.mjs';
function fixture(role='admin', options={}) {
 const state={created:[],removed:[],rpc:[],directoryReads:0,authUpdates:[],access:{role:'seller',active:true},authUser:{id:'11111111-1111-4111-8111-111111111111',user_metadata:{full_name:'Nome anterior',other:'preserved'}}};
 const client={auth:{getUser:async()=>({data:{user:{id:options.actorId||'current'}},error:null})},from(){let target;const q={select:()=>q,eq:(_column,value)=>{target=value;return q;},maybeSingle:async()=>({data:target===(options.actorId||'current')?{role,active:options.active!==false}:null,error:null})};return q;},rpc:async(name,args)=>{if(name==='admin_list_staff'){state.directoryReads++;return {data:options.targetMissing?[]:[{user_id:state.authUser.id,role:state.access.role,active:state.access.active,full_name:'Nome anterior'}],error:null};}state.rpc.push({name,args});if(!options.rpcError&&args){state.access={role:args.p_role,active:args.p_active};}return {data:[{user_id:'new',role:args?.p_role||'seller',active:true}],error:options.rpcError||null};}};
 const privileged={auth:{admin:{createUser:async payload=>{state.created.push(payload);return {data:{user:{id:'new'}},error:options.createError||null};},deleteUser:async id=>{state.removed.push(id);return {error:null};},getUserById:async()=>({data:{user:structuredClone(state.authUser)},error:null}),updateUserById:async(id,attrs)=>{state.authUpdates.push({id,attrs});const error=options.authUpdateError||(options.rollbackError&&state.authUpdates.length>1?options.rollbackError:null);if(!error){if(attrs.user_metadata)Object.assign(state.authUser.user_metadata,attrs.user_metadata);if(attrs.password)state.authUser.password=attrs.password;}return {data:{user:state.authUser},error};}}}};
 const handler=createTeamHandler({consumeLimit:async()=>true,env:{SUPABASE_URL:'https://abcdefghijklmnopqrst.supabase.co',SUPABASE_PUBLISHABLE_KEY:'sb_publishable_test',...(options.serviceKeyMissing?{}:{SUPABASE_SERVICE_ROLE_KEY:'sb_secret_server_only'})},createClientFn:(_url,key)=>key.startsWith('sb_secret_')?privileged:client});
 async function call(method,body,headers={}){let status;let result;const response={setHeader(){},status(code){status=code;return response;},json(data){result=data;},end(){}};await handler({method,body,headers:{host:'demo.test',origin:'https://demo.test',authorization:'Bearer test.jwt.token',...headers}},response);return {status,result};}
 return {state,call};
}
test('team endpoint denies missing sessions, foreign origins and sellers before privileged actions',async()=>{
 const admin=fixture(); assert.equal((await admin.call('POST',{}, {authorization:''})).status,401);
 assert.equal((await admin.call('POST',{}, {origin:'https://evil.test'})).status,403);
 const seller=fixture('seller');assert.equal((await seller.call('POST',{})).status,403);assert.equal(seller.state.created.length,0);
 const inactive=fixture('admin',{active:false});assert.equal((await inactive.call('GET')).status,403);
});
test('admin creates a seller with confirmed email and never receives the password or server key',async()=>{
 const {call,state}=fixture();const response=await call('POST',{name:'Pessoa Teste',email:'person@example.test',password:'ExampleStrong@123',role:'admin'});
 assert.equal(response.status,201);assert.equal(state.created[0].email_confirm,true);
 assert.deepEqual(state.rpc[0],{name:'admin_manage_staff',args:{p_user_id:'new',p_role:'seller',p_active:true}});
 assert.ok(!JSON.stringify(response).includes('ExampleStrong'));assert.ok(!JSON.stringify(response).includes('sb_secret'));
});
test('provisioning commercial contact and staff permissions uses one transaction',async()=>{
 const {call,state}=fixture();const response=await call('POST',{name:'Pessoa',email:'person@example.test',password:'StrongPass123',phone:'(51) 99999-1234'});
 assert.equal(response.status,201);
 assert.deepEqual(state.rpc,[{name:'admin_manage_staff_contact',args:{p_user_id:'new',p_role:'seller',p_active:true,p_phone:'5551999991234'}}]);
});

test('failed staff provisioning compensates only the newly created account',async()=>{
 const {call,state}=fixture('admin',{rpcError:{code:'42501'}});
 assert.equal((await call('POST',{name:'Pessoa Teste',email:'person@example.test',password:'ExampleStrong@123'})).status,403);
 assert.deepEqual(state.removed,['new']);
});
test('only valid explicit team roles are accepted and role changes use the caller JWT RPC',async()=>{
 const {call,state}=fixture();assert.equal((await call('PATCH',{userId:'bad',role:'owner',active:true})).status,400);
 const id='11111111-1111-4111-8111-111111111111';assert.equal((await call('PATCH',{userId:id,role:'admin',active:true})).status,200);
 assert.deepEqual(state.rpc[0].args,{p_user_id:id,p_role:'admin',p_active:true});
});

test('invalid commercial phone stops account creation and admin updates normalize a valid destination atomically',async()=>{
 const {call,state}=fixture();
 assert.equal((await call('POST',{name:'Pessoa',email:'person@example.test',password:'ExampleStrong@123',phone:'invalid'})).status,400);
 assert.equal(state.created.length,0);
 const userId='11111111-1111-4111-8111-111111111111';
 assert.equal((await call('PATCH',{userId,role:'seller',active:true,phone:'(51) 99999-1234'})).status,200);
 assert.deepEqual(state.rpc[0],{name:'admin_manage_staff_contact',args:{p_user_id:userId,p_role:'seller',p_active:true,p_phone:'5551999991234'}});
});

const staffId='11111111-1111-4111-8111-111111111111';

test('accounts outside the staff table cannot be reset or deactivated',async()=>{
 const {call,state}=fixture('admin',{targetMissing:true});
 for(const method of ['PATCH','DELETE']){
  const response=await call(method,{userId:staffId,role:'seller',active:true,password:'ValidPass123'});
  assert.equal(response.status,404);
 }
 assert.equal(state.authUpdates.length,0);assert.equal(state.removed.length,0);assert.equal(state.rpc.length,0);
});
test('removing a staff account deactivates access and preserves its historical identity',async()=>{
 const {call,state}=fixture();const response=await call('DELETE',{userId:staffId});
 assert.equal(response.status,200);assert.deepEqual(response.result.data,{deactivated:staffId});
 assert.equal(state.access.active,false);assert.deepEqual(state.removed,[]);
});
test('new passwords shorter than eight characters are rejected before any privileged write',async()=>{
 const {call,state}=fixture();
 assert.equal((await call('POST',{name:'Pessoa',email:'person@example.test',password:'1234567'})).status,400);
 assert.equal((await call('PATCH',{userId:staffId,role:'seller',active:true,password:'1234567'})).status,400);
 assert.equal(state.created.length,0);assert.equal(state.authUpdates.length,0);assert.equal(state.rpc.length,0);
});

test('missing Auth service configuration cannot persist access changes from a combined account edit',async()=>{
 const {call,state}=fixture('admin',{serviceKeyMissing:true});
 const response=await call('PATCH',{userId:staffId,fullName:'Novo nome',role:'seller',active:false});
 assert.equal(response.status,503);
 assert.deepEqual(state.access,{role:'seller',active:true});
 assert.equal(state.rpc.length,0);
});

test('an Auth password rejection leaves staff permissions and commercial contact unchanged',async()=>{
 const {call,state}=fixture('admin',{authUpdateError:{status:422,code:'weak_password'}});
 const response=await call('PATCH',{userId:staffId,password:'RejectedPassword',role:'admin',active:false,phone:'(51) 99999-1234'});
 assert.equal(response.status,400);
 assert.equal(response.result.error.code,'VALIDATION');
 assert.deepEqual(state.access,{role:'seller',active:true});
 assert.equal(state.rpc.length,0);
 assert.equal(state.authUser.password,undefined);
});

test('a failed permissions update restores a name-only Auth edit',async()=>{
 const {call,state}=fixture('admin',{rpcError:{code:'22023'}});
 const response=await call('PATCH',{userId:staffId,fullName:'Novo nome',role:'seller',active:false});
 assert.equal(response.status,400);
 assert.equal(response.result.error.code,'VALIDATION');
 assert.deepEqual(state.authUser.user_metadata,{full_name:'Nome anterior',other:'preserved'});
 assert.equal(state.authUpdates.length,2);
});

test('a successful password reset followed by failed permissions reports the partial result explicitly',async()=>{
 const {call,state}=fixture('admin',{rpcError:{code:'22023'}});
 const response=await call('PATCH',{userId:staffId,password:'ChangedPassword',role:'seller',active:false});
 assert.equal(response.status,409);
 assert.equal(response.result.error.code,'AUTH_UPDATED_ACCESS_FAILED');
 assert.equal(state.authUser.password,'ChangedPassword');
 assert.deepEqual(state.access,{role:'seller',active:true});
 assert.ok(!JSON.stringify(response).includes('ChangedPassword'));
});

test('a name rollback failure also reports the Auth edit that has already succeeded',async()=>{
 const {call,state}=fixture('admin',{rpcError:{code:'22023'},rollbackError:{status:500}});
 const response=await call('PATCH',{userId:staffId,fullName:'Novo nome',role:'seller',active:false});
 assert.equal(response.status,409);
 assert.equal(response.result.error.code,'AUTH_UPDATED_ACCESS_FAILED');
 assert.equal(state.authUser.user_metadata.full_name,'Novo nome');
});

test('self-demotion is rejected before changing the current administrator password',async()=>{
 const {call,state}=fixture('admin',{actorId:staffId});
 const response=await call('PATCH',{userId:staffId,password:'ChangedPassword',role:'seller',active:true});
 assert.equal(response.status,400);
 assert.equal(state.authUser.password,undefined);
 assert.equal(state.authUpdates.length,0);
});

test('UUID letter casing cannot bypass the protection against deleting your own account',async()=>{
 const actorId='abcde111-abcd-4abc-8abc-abcdef123456';
 const {call,state}=fixture('admin',{actorId});
 const response=await call('DELETE',{userId:actorId.toUpperCase()});
 assert.equal(response.status,400);
 assert.deepEqual(state.removed,[]);
});


test('team management resolves other staff through the authorized directory under self-only RLS',async()=>{
 const {call,state}=fixture();
 assert.equal((await call('PATCH',{userId:staffId,role:'seller',active:true})).status,200);
 assert.equal((await call('DELETE',{userId:staffId})).status,200);
 assert.equal(state.directoryReads,2);
});

test('admin promotes a seller to admin even when the form resends the unchanged name without service key',async()=>{
 const {call,state}=fixture('admin',{serviceKeyMissing:true});
 const response=await call('PATCH',{userId:staffId,fullName:'Nome anterior',role:'admin',active:true,phone:'',password:''});
 assert.equal(response.status,200);
 assert.equal(state.access.role,'admin');
 assert.equal(state.authUpdates.length,0);
 assert.deepEqual(state.rpc[0].args,{p_user_id:staffId,p_role:'admin',p_active:true});
});
test('team errors carry type message, real detail and source code',async()=>{
 const {call}=fixture('admin',{rpcError:{code:'22023',message:'Mantenha pelo menos um administrador ativo'}});
 const response=await call('PATCH',{userId:staffId,fullName:'Nome anterior',role:'seller',active:false});
 assert.equal(response.status,400);
 assert.equal(response.result.error.code,'VALIDATION');
 assert.match(response.result.error.message,/Confira os dados/);
 assert.equal(response.result.error.detail,'Mantenha pelo menos um administrador ativo');
 assert.equal(response.result.error.sourceCode,'22023');
 const badRole=await fixture().call('PATCH',{userId:staffId,role:'owner',active:true});
 assert.match(badRole.result.error.message,/Papel inválido/);
});

test('sales contact flag is independent from role and validated',async()=>{
 const {call,state}=fixture();
 assert.equal((await call('PATCH',{userId:staffId,role:'admin',active:true,salesContact:true})).status,200);
 assert.deepEqual(state.rpc[0].args,{p_user_id:staffId,p_role:'admin',p_active:true,p_sales_contact:true});
 assert.equal((await call('PATCH',{userId:staffId,role:'admin',active:true,salesContact:'sim'})).status,400);
});
