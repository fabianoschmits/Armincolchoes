import {DEFAULT_INSTALLMENTS,cartPaymentLabel} from './payment-plan.mjs';
export function normalizePhone(value){
 if(typeof value!=='string'||value.length>30||!/^[+\d\s().-]+$/.test(value))throw new Error('Informe um WhatsApp válido com DDD.');
 let digits=value.replace(/\D/g,'');if(digits.length===10||digits.length===11)digits='55'+digits;
 if(!/^55[1-9][1-9](?:[2-5]\d{7}|9\d{8})$/.test(digits))throw new Error('Informe um WhatsApp brasileiro válido com DDD.');
 return digits;
}
export function formatPhoneInput(value){
 let digits=String(value||'').replace(/\D/g,'');if(digits.length>11&&digits.startsWith('55'))digits=digits.slice(2);digits=digits.slice(0,11);
 if(!digits)return '';if(digits.length<2)return '('+digits;
 const area='('+digits.slice(0,2)+')',local=digits.slice(2),split=local.length>8?5:4;
 return area+(local?' '+local.slice(0,split)+(local.length>split?'-'+local.slice(split):''):'');
}
export function buildWhatsAppMessage({sellerName='',name,items,payment,installments=1,maxInstallments=DEFAULT_INSTALLMENTS,surchargeNotice='',delivery,cep='',city='',address='',area='urban',freight=null}){
 if(!['pix','card','cash'].includes(payment)||!['pickup','ship'].includes(delivery)||!Number.isInteger(Number(installments))||Number(installments)<1||Number(installments)>Math.min(DEFAULT_INSTALLMENTS,Math.max(1,Number(maxInstallments)||DEFAULT_INSTALLMENTS))||!Array.isArray(items)||!items.length||items.length>100)throw new Error('Revise os dados da solicitação.');
 const plain=value=>String(value||'').replace(/&(amp|lt|gt|quot|#39);/g,(_,entity)=>({amp:'&',lt:'<',gt:'>',quot:'"','#39':"'"}[entity])).replace(/[\r\n\x00-\x1f]/g,' ').trim().slice(0,300);
 const money=value=>Number(value).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
 let total=0;const lines=items.map(({product:p,quantity:n})=>{
  if(!p||!p.available||!Number.isFinite(p.price)||(p.price<=0&&!p.priceOnRequest)||!Number.isSafeInteger(n)||n<1||n>99)throw new Error('Há produtos indisponíveis. Revise o carrinho.');
  total+=p.price*n;
  return n+' × '+plain(p.name)+(p.sku?' (cód. '+plain(p.sku)+')':'')+' — '+plain(p.brand)+' · '+(p.width&&p.length?p.width+' × '+p.length+' cm':plain(p.size))+'\n'+(p.priceOnRequest||!(p.price>1)?'Consultar preço':money(p.price)+' cada · '+money(p.price*n));
 });
 const greeting=(plain(sellerName)?'Olá! '+plain(sellerName)+'\n':'Olá! ')+(plain(name)?'Sou '+plain(name)+'. ':'')+'Gostaria de solicitar um orçamento deste carrinho:';
 const freightText=delivery==='pickup'?'Frete: retirada na loja, sem cobrança.':freight&&Number.isFinite(freight.price)&&freight.price>=0?'Frete estimado ('+(area==='rural'?'interior':'área urbana')+'): '+money(freight.price)+(freight.confirmed?' — tarifa confirmada, sujeita à confirmação final.':' — valor sugerido, sujeito a alterações.'):'Frete: consulte o vendedor.';
 const text=[greeting,...lines,'Valor estimado dos produtos: '+(total>0?money(total)+(items.some(({product:p})=>p.priceOnRequest||!(p.price>1))?' + consultar preço':''):'Consultar preço'),
  'Preferência de pagamento: '+(payment==='card'?cartPaymentLabel(items,maxInstallments):payment==='pix'?'Pix':'Dinheiro'),
  delivery==='pickup'?'Recebimento: retirada na loja.':'Recebimento: entrega a combinar.'+(cep?' CEP '+plain(cep)+'.':'')+(city?' '+plain(city)+' ('+(area==='rural'?'interior':'área urbana')+').':'')+(address?' '+plain(address):''),freightText,
  'Podemos confirmar disponibilidade, valores e condições? Esta solicitação não confirma compra nem reserva.'].join('\n\n');
 return text;
}
export function createWhatsAppOrder({phone,...rest}){return 'https://wa.me/'+normalizePhone(phone)+'?text='+encodeURIComponent(buildWhatsAppMessage(rest));}
