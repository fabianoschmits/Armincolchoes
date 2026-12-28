import {feedbackMaterial} from '../server/feedback-material-data.mjs';

// Material para imprimir (plaquinha do balcao, cartao de entrega e PDF)
// que a equipe baixa na pagina Avaliacoes dos clientes do painel.
export default function handler(req,res){
 const key=String(req.query?.file||'');
 const item=feedbackMaterial[key];
 if(!['GET','HEAD'].includes(req.method)||!item){res.statusCode=404;res.setHeader('content-type','text/plain; charset=utf-8');res.end('Material nao encontrado.');return;}
 const body=Buffer.from(item.base64,'base64');
 res.statusCode=200;
 res.setHeader('content-type',item.type);
 res.setHeader('content-length',String(body.length));
 res.setHeader('content-disposition',(req.query?.download?'attachment':'inline')+'; filename="'+item.filename+'"');
 res.setHeader('cache-control','public, max-age=86400');
 res.end(req.method==='HEAD'?undefined:body);
}
