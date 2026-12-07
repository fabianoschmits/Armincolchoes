import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../site');
const types={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.ico':'image/x-icon'};
const port=Number(process.env.PORT||4173);
http.createServer(async(req,res)=>{
 try{
 if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);res.end();return}
 let p=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
 if(p==='/'||p==='')p='/index.html';
 if(p==='/painel'||p==='/painel/')p='/painel.html';
 const file=path.resolve(root,'.'+p),ext=path.extname(file).toLowerCase();
 if(!file.startsWith(root+path.sep)||!types[ext]||p.split('/').some(x=>x.startsWith('.'))){res.writeHead(404);res.end('Não encontrado');return}
 const data=await readFile(file);
 res.writeHead(200,{'Content-Type':types[ext],'Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow'});
 res.end(req.method==='HEAD'?undefined:data);
 }catch{res.writeHead(404);res.end('Não encontrado')}
}).listen(port,'127.0.0.1',()=>console.log('Loja: http://localhost:'+port+' | Painel: http://localhost:'+port+'/painel'));
