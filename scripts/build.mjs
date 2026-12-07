import { cp, rm, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
await rm(path.join(root,'dist'),{recursive:true,force:true});
await mkdir(path.join(root,'dist'),{recursive:true});
await cp(path.join(root,'site'),path.join(root,'dist'),{recursive:true,filter:s=>path.basename(s)!=='vercel.json'});
console.log('Build concluído: dist/ (somente arquivos públicos do site).');
