import { cp, rm, mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import vm from 'node:vm';
import { loadAdminConfig, injectAdminHtml } from './admin-config.mjs';
import { prepareAdminAssets } from './admin-assets.mjs';
import { loadStorefrontConfig, buildStorefront } from './storefront.mjs';
import {mobileViewportHtml} from './mobile-viewport.mjs';
import {liveStorefrontHtml} from './whatsapp-checkout.mjs';
import {storefrontUsabilityHtml} from './storefront-usability.mjs';
import {brandAssetsHtml} from './brand-assets.mjs';
import {generateSeo} from './seo.mjs';
import {assertProductionConfig} from './production-config.mjs';
import {DEFAULT_INSTALLMENTS,effectiveInstallments,interestFree,paymentPlanLabel} from './payment-plan.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const config=await loadAdminConfig(root);
const storefront=await loadStorefrontConfig(root);
// Fail-closed: produção sem Supabase não publica nada (nem apaga o dist).
assertProductionConfig(process.env,{admin:config,storefront});
await rm(path.join(root,'dist'),{recursive:true,force:true});
await mkdir(path.join(root,'dist'),{recursive:true});
await cp(path.join(root,'site'),path.join(root,'dist'),{recursive:true,filter:s=>!['vercel.json','catalogo','painel-data.js','painel.js'].includes(path.basename(s))});
const generatedStorefront=buildStorefront(await readFile(path.join(root,'site/app.js'),'utf8'),storefront);
new vm.Script(generatedStorefront,{filename:'generated-app.js'});
await writeFile(path.join(root,'dist/app.js'),generatedStorefront);
if(config.adminMode==='supabase'){
 await prepareAdminAssets(root,path.join(root,'dist'),config);
 const panel=path.join(root,'dist/painel.html');
 await writeFile(panel,injectAdminHtml(await readFile(panel,'utf8'),config));
}
const shareOrigin='https://www.eletroarmincolchoes.com.br';
for(const name of ['index.html','painel.html']){const file=path.join(root,'dist',name);let html=liveStorefrontHtml(await readFile(file,'utf8'));if(name==='index.html')html=storefrontUsabilityHtml(html);html=brandAssetsHtml(html,{origin:shareOrigin});await writeFile(file,mobileViewportHtml(html));}
const tvFile=path.join(root,'dist/tv.html');
try{const tvConfig=storefront?{supabaseUrl:storefront.supabaseUrl,supabasePublishableKey:storefront.supabasePublishableKey}:null;
const paymentPlanScript='<script>const DEFAULT_INSTALLMENTS='+DEFAULT_INSTALLMENTS+';'+[effectiveInstallments,interestFree,paymentPlanLabel].map(fn=>fn.toString()).join('')+'window.ARMIN_PAYMENT_PLAN={label:paymentPlanLabel};</script>';
await writeFile(tvFile,(await readFile(tvFile,'utf8')).replace('</head>','<script>window.ARMIN_TV_CONFIG='+JSON.stringify(tvConfig).replace(/</g,'\\u003c')+';</script>'+paymentPlanScript+'</head>'));}catch(error){if(error.code!=='ENOENT')throw error;}
const seo=await generateSeo({root,dist:path.join(root,'dist')});
console.log('SEO: '+seo.products+' produtos, '+seo.urls+' URLs no sitemap (fonte: '+seo.source+').');
console.log('Build concluído: dist/ (somente arquivos públicos; painel '+config.adminMode+').');
