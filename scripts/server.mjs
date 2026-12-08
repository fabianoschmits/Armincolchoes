import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { loadAdminConfig, injectAdminHtml } from './admin-config.mjs';
import { prepareAdminAssets } from './admin-assets.mjs';
import { loadStorefrontConfig, buildStorefront } from './storefront.mjs';
import { parseEnv } from 'node:util';
import { createTeamHandler } from '../api/team.mjs';
import { createStaffLoginHandler } from '../api/staff-login.mjs';
import {createProductImageHandler} from '../api/product-image.mjs';
import {createShareProductHandler} from '../api/share-product.mjs';
import {createCatalogEventsHandler} from '../api/catalog-events.mjs';
import {mobileViewportHtml} from './mobile-viewport.mjs';
import {liveStorefrontHtml} from './whatsapp-checkout.mjs';
import {storefrontUsabilityHtml} from './storefront-usability.mjs';
import {brandAssetsHtml} from './brand-assets.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../site');
const project=path.dirname(root),config=await loadAdminConfig(project),adminDir=path.join(project,'.cache/admin-dev');
await prepareAdminAssets(project,adminDir,config);
const storefront=await loadStorefrontConfig(project);
let privateEnv={};try{privateEnv=parseEnv(await readFile(path.join(project,'.env'),'utf8'));}catch(error){if(error.code!=='ENOENT')throw error;}
const teamHandler=createTeamHandler({env:{...privateEnv,...process.env}});
const staffLoginHandler=createStaffLoginHandler({env:{...privateEnv,...process.env}});
const productImageHandler=createProductImageHandler({env:{...privateEnv,...process.env}});
const shareProductHandler=createShareProductHandler({env:{...privateEnv,...process.env}});
const catalogEventsHandler=createCatalogEventsHandler({env:{...privateEnv,...process.env}});
const adminAssets=new Set(['/painel-admin.js','/painel-admin.css','/admin-config.js']);
const types={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.ico':'image/x-icon'};
const port=Number(process.env.PORT||4173);
http.createServer(async(req,res)=>{
 try{
 if(new URL(req.url,'http://localhost').pathname==='/api/product-image'){await productImageHandler(req,res);return;}
 if(/^\/p\/[A-Za-z0-9_-]{1,100}\/?$/.test(new URL(req.url,'http://localhost').pathname)||new URL(req.url,'http://localhost').pathname==='/api/share-product'){await shareProductHandler(req,res);return;}
 if(new URL(req.url,'http://localhost').pathname==='/api/catalog-events'){await catalogEventsHandler(req,res);return;}
 if(new URL(req.url,'http://localhost').pathname==='/api/team'){await teamHandler(req,res);return;}
 if(new URL(req.url,'http://localhost').pathname==='/api/staff-login'){await staffLoginHandler(req,res);return;}
 if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);res.end();return}
 let p=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
 if(p==='/'||p==='')p='/index.html';
 if(p==='/painel'||p==='/painel/')p='/painel.html';
 const asset=config.adminMode==='supabase'&&adminAssets.has(p);
 const base=asset?adminDir:root,file=path.resolve(base,'.'+p),ext=path.extname(file).toLowerCase();
 if(!file.startsWith(base+path.sep)||!types[ext]||p.split('/').some(x=>x.startsWith('.'))){res.writeHead(404);res.end('Não encontrado');return}
 let data=await readFile(file);
 if(p==='/app.js')data=Buffer.from(buildStorefront(data.toString('utf8'),storefront));
 if(config.adminMode==='supabase'&&p==='/painel.html')data=Buffer.from(injectAdminHtml(data.toString('utf8'),config));
 if(ext==='.html'){let html=liveStorefrontHtml(data.toString('utf8'));if(p==='/index.html')html=storefrontUsabilityHtml(html);html=brandAssetsHtml(html);data=Buffer.from(mobileViewportHtml(html));}
 res.writeHead(200,{'Content-Type':types[ext],'Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow'});
 res.end(req.method==='HEAD'?undefined:data);
 }catch{res.writeHead(404);res.end('Não encontrado')}
}).listen(port,'127.0.0.1',()=>console.log('Loja: http://localhost:'+port+' | Painel: http://localhost:'+port+'/painel'));
