import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const {urls}=JSON.parse(await readFile(new URL('../assets-external.json',import.meta.url),'utf8'));
const dir=new URL('../assets/externos/',import.meta.url);await mkdir(dir,{recursive:true});
const results=[];
for(const url of urls){try{const r=await fetch(url,{signal:AbortSignal.timeout(20000)});if(!r.ok)throw Error('HTTP '+r.status);const mime=(r.headers.get('content-type')||'').split(';')[0];const ext=({'image/png':'png','image/jpeg':'jpg','image/webp':'webp','image/gif':'gif','image/svg+xml':'svg'})[mime];if(!ext)throw Error('Tipo não suportado: '+mime);const b=Buffer.from(await r.arrayBuffer());if(b.length>20000000)throw Error('Imagem excede 20 MB');const name=createHash('sha256').update(url).digest('hex').slice(0,20)+'.'+ext;await writeFile(new URL(name,dir),b);results.push({url,file:name,status:'ok'})}catch(e){results.push({url,status:'error',error:String(e.message)})}}
await writeFile(new URL('manifest.json',dir),JSON.stringify(results,null,2));console.table(results.map(x=>({url:x.url,status:x.status})));console.log('Cache opcional. Não modifica o snapshot e não autoriza redistribuição de imagens de terceiros.');
