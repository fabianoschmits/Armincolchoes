export function optionalDeliveryMarkup(){
 return '<details class="delivery-estimate"><summary>Simular entrega (opcional)</summary><p>Você pode continuar sem calcular. A entrega será combinada com a loja.</p><form id="ship" class="field"><label for="estimate-cep">CEP para simulação</label><input id="estimate-cep" name="cep" inputmode="numeric" autocomplete="postal-code" placeholder="95800-000" pattern="[0-9]{5}-?[0-9]{3}" maxlength="9" required><button class="btn out small" type="submit">Calcular entrega</button></form><div id="shipresult" role="status">'+(shipping?'Entrega simulada: '+brl(shipping.cost)+' (exemplo)':'')+'</div></details>';
}
function cartSummary(){return '<div class="summary-row total"><span>Total dos produtos</span><span>'+brl(subtotal())+'</span></div><p>Entrega opcional na próxima etapa.</p>';}
export function updateDeliveryTotal(){
 const result=$('#checkouttotal');if(!result)return;
 const delivery=$('#delivery')?.value==='ship',cost=delivery?(shipping?.cost||0):0;
 result.innerHTML='<div class="summary-row"><span>Entrega</span><span>'+(delivery?(shipping?brl(cost)+' (simulação)':'A combinar'):'Retirada na loja')+'</span></div><div class="summary-row total"><span>'+(delivery&&!shipping?'Subtotal dos produtos':'Total simulado')+'</span><span>'+brl(subtotal()+cost)+'</span></div>';
}
export function optionalDeliverySource(source){
 return source
  .replace(/<form id="ship"[\s\S]*?<\/form><div id="shipresult">[\s\S]*?<\/div>/g,'')
  .replace("<aside class=\"panel\"><h2>Seu pedido</h2>'+","<aside class=\"panel\"><h2>Seu pedido</h2>'+optionalDeliveryMarkup()+")
  .replace("+summary()+'<a class=\"btn\" href=\"#/checkout\">","+cartSummary()+'<a class=\"btn\" href=\"#/checkout\">")
  .replace("$('#checkouttotal').innerHTML='<div class=\"summary-row total\"><span>Total simulado</span><span>'+brl(subtotal()+(ship?79:0))+'</span></div>'","updateDeliveryTotal()")
  .replace("(data.get('delivery')==='ship'?79:0)","(data.get('delivery')==='ship'?(shipping?.cost||0):0)")
  .replace("+' · 2 a 5 dias úteis (exemplo)';return}if(f.id==='checkout')","+' · 2 a 5 dias úteis (exemplo)';updateDeliveryTotal();return}if(f.id==='checkout')");
}
export const deliveryHelpers=[optionalDeliveryMarkup,cartSummary,updateDeliveryTotal].map(fn=>fn.toString()).join('\n');
