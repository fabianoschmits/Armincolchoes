export function optionalDeliveryMarkup(){return '';}
function cartSummary(){return '<div class="summary-row total"><span>Subtotal dos produtos</span><span>'+brl(subtotal())+'</span></div><p>Entrega ou retirada a combinar com o vendedor na próxima etapa.</p>';}
export function updateDeliveryTotal(){
 const result=$('#checkouttotal');if(!result)return;
 const delivery=$('#delivery')?.value==='ship';
 const coverage=$('#delivery-coverage');if(coverage){coverage.hidden=!delivery;if(!delivery)coverage.open=false;}
 result.innerHTML='<div class="summary-row"><span>Entrega</span><span>'+(delivery?'A combinar':'Retirada na loja')+'</span></div><div class="summary-row total"><span>Subtotal dos produtos</span><span>'+brl(subtotal())+'</span></div>';
}
export function optionalDeliverySource(source){
 return source
  .replace(/<form id="ship"[\s\S]*?<\/form><div id="shipresult">[\s\S]*?<\/div>/g,'')
  .replace("+summary()+'<a class=\"btn\" href=\"#/checkout\">","+cartSummary()+'<a class=\"btn\" href=\"#/checkout\">")
  .replace("$('#checkouttotal').innerHTML='<div class=\"summary-row total\"><span>Total simulado</span><span>'+brl(subtotal()+(ship?79:0))+'</span></div>'","updateDeliveryTotal()")
  .replace("(data.get('delivery')==='ship'?79:0)","(data.get('delivery')==='ship'?(shipping?.cost||0):0)")
  .replace("+' · 2 a 5 dias úteis (exemplo)';return}if(f.id==='checkout')","+' · 2 a 5 dias úteis (exemplo)';updateDeliveryTotal();return}if(f.id==='checkout')");
}
export const deliveryHelpers=[optionalDeliveryMarkup,cartSummary,updateDeliveryTotal].map(fn=>fn.toString()).join('\n');
