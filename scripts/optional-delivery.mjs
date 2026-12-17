import {mustReplace} from './anchors.mjs';
export function optionalDeliveryMarkup(){return '';}
export function cartHasConsultPrice(){return Object.keys(cart).some(id=>{const p=products.find(item=>item.id===id);return !p||p.priceOnRequest||!(Number(p.price)>1);});}
export function cartTotalLabel(){const total=subtotal();if(!(total>0))return 'Consultar preço';return brl(total)+(cartHasConsultPrice()?' + consultar preço':'');}
function cartSummary(){return '<div class="summary-row total"><span>Valor estimado dos produtos</span><span>'+cartTotalLabel()+'</span></div><p>Entrega ou retirada a combinar com o vendedor na próxima etapa.</p>';}
export function updateDeliveryTotal(){
 const result=$('#checkouttotal');if(!result)return;
 const delivery=$('#delivery')?.value==='ship';
 const coverage=$('#delivery-coverage');if(coverage){coverage.hidden=!delivery;if(!delivery)coverage.open=false;}
 const form=$('#checkout');const city=form?.elements?.namedItem?.('city')?.value||'',area=form?.elements?.namedItem?.('area')?.value||'urban';
 const estimate=delivery&&typeof deliveryEstimate==='function'?deliveryEstimate(city,area):null;
 result.innerHTML='<div class="summary-row total"><span>Valor estimado dos produtos</span><span>'+cartTotalLabel()+'</span></div><div class="summary-row"><span>Frete estimado</span><span>'+(delivery?(estimate?brl(estimate.price)+(estimate.confirmed?'':' (sugerido)'):'Consulte o vendedor'):'Retirada na loja · sem cobrança')+'</span></div><p>Frete informado separadamente. Valores e condições a confirmar com o vendedor.</p>';
}
export function optionalDeliverySource(source){
 // O formulário de CEP/"Entrega simulada" foi removido do código-fonte;
 // aqui só restam as âncoras do resumo real do carrinho/checkout.
 source=mustReplace(source,"+summary()+'<a class=\"btn\" href=\"#/checkout\">","+cartSummary()+'<a class=\"btn\" href=\"#/checkout\">",'resumo do carrinho (cartSummary)');
 source=mustReplace(source,"$('#checkouttotal').innerHTML='<div class=\"summary-row total\"><span>Total</span><span>'+brl(subtotal())+'</span></div>'","updateDeliveryTotal()",'total do checkout (updateDeliveryTotal)');
 return source;
}
export const deliveryHelpers=[optionalDeliveryMarkup,cartHasConsultPrice,cartTotalLabel,cartSummary,updateDeliveryTotal].map(fn=>fn.toString()).join('\n');
