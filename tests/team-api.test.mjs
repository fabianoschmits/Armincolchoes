import test from 'node:test';
import assert from 'node:assert/strict';
import { createTeamHandler } from '../api/team.mjs';
function fixture(role='admin', options={}) {
 const state={created:[],removed:[],rpc:[]};
 const client={auth:{getUser:async()=>({data:{user:{id:'current'}},error:null})},from(){const q={select:()=>q,eq:()=>q,maybeSingle:async()=>({data:{role,active:options.active!==false},error:null})};return q;},rpc:async(name,args)=>{state.rpc.push({name,args});return {data:[{user_id:'new',role:args?.p_role||'seller',active:true}],error:options.rpcError||null};}};
 const privileged={auth:{admin:{createUser:async payload=>{state.created.push(payload);return {data:{user:{id:'new'}},error:options.createError||null};},deleteUser:async id=>{state.removed.push(id);return {error:null};}}}};
 const handler=createTeamHandler({env:{SUPABASE_URL:'https://abcdefghijklmnopqrst.supabase.co',SUPABASE_PUBLISHABLE_KEY:'sb_publishable_test',SUPABASE_SERVICE_ROLE_KEY:'sb_secret_server_only'},createClientFn:(_url,key)=>key.startsWith('sb_secret_')?privileged:client});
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
