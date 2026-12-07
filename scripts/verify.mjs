import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import path from 'node:path';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const manifest=JSON.parse(await readFile(path.join(root,'manifest-source.json'),'utf8'));
for(const f of manifest.files){const b=await readFile(path.join(root,f.path));if(createHash('sha1').update(b).digest('hex')!==f.sha1||b.length!==f.size)throw Error('Arquivo diferente: '+f.path)}
for(const n of ['app.js','painel.js','painel-data.js'])new vm.Script(await readFile(path.join(root,'site',n),'utf8'),{filename:n});
const ctx={window:{}};vm.runInNewContext(await readFile(path.join(root,'site/painel-data.js'),'utf8'),ctx);
const c=ctx.window.ARMIN_CATALOG;
if(c.products.length!==64||c.brandList.length!==7||c.products.filter(p=>p.stock===0).length!==6)throw Error('Catálogo divergente');
console.log('45 arquivos idênticos ao deploy; JavaScript válido; 64 produtos, 7 marcas, 6 indisponíveis.');
