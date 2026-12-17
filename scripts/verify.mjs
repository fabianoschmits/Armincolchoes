import { readFile, access } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import path from 'node:path';
import { assertNoResidue } from './anchors.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const manifest=JSON.parse(await readFile(path.join(root,'manifest-source.json'),'utf8'));
if(manifest.files.length!==manifest.fileCount||new Set(manifest.files.map(f=>f.path)).size!==manifest.fileCount)throw Error('Manifesto de origem inválido');
for(const f of manifest.files){const b=await readFile(path.join(root,f.path));if(createHash('sha1').update(b).digest('hex')!==f.sha1||b.length!==f.size)throw Error('Arquivo diferente: '+f.path)}
if(manifest.originalManifest){
 const original=JSON.parse(await readFile(path.join(root,manifest.originalManifest),'utf8'));
 const authorized=new Set(manifest.authorizedSourceChanges?.paths||[]);
 const removed=new Set(manifest.authorizedSourceChanges?.removedPaths||[]);
 for(const previous of original.files){
  if(removed.has(previous.path))continue;
  const current=manifest.files.find(f=>f.path===previous.path);
  if(!current||current.sha1!==previous.sha1&&!authorized.has(previous.path))throw Error('Alteração não autorizada na origem: '+previous.path);
 }
 for(const p of removed){
  try{await access(path.join(root,p));throw Error('Arquivo demo removido voltou: '+p);}catch(error){if(error.code!=='ENOENT')throw error;}
 }
}
// Sem produtos fake/demo, sem entrega simulada e sem hotlink da home no fonte.
const appSource=await readFile(path.join(root,'site/app.js'),'utf8');
new vm.Script(appSource,{filename:'app.js'});
assertNoResidue(appSource,'site/app.js');
for(const image of ['hero.svg','feature.svg','guia.svg']){
 if(!appSource.includes('/home/'+image))throw Error('Foto local da home não referenciada: '+image);
 await access(path.join(root,'site/home',image));
}
console.log(manifest.fileCount+' arquivos de origem verificados; alterações e remoções autorizadas rastreadas; JavaScript válido; sem produtos demo, sem entrega simulada e sem hotlink da home.');
