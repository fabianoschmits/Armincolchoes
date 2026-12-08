import {normalizePhone,createWhatsAppOrder} from './whatsapp-order.mjs';
export function includeDeliveryCep(value){
 shipping={cep:String(value).replace(/\D/g,'')};save('shipping',shipping);
 $('#whatsapp-order-result')?.replaceChildren();
 const form=$('#checkout');if(form){form.elements.cep.value=shipping.cep;form.elements.delivery.value='ship';form.elements.delivery.dispatchEvent(new Event('change',{bubbles:true}));}
 $('#shipresult').textContent='CEP incluído. Prepare a mensagem do pedido para enviar ao vendedor. Frete e prazo a combinar.';
}

function checkout(){
 if(!subtotal())return cartpage();
 return '<div class="wrap section"><h1 style="margin-bottom:25px">Enviar pedido ao vendedor</h1><div class="layout2"><form id="checkout" class="panel"><h2>Seu pedido pelo WhatsApp</h2><p>Escolha o vendedor e a forma de pagamento. Você revisará a mensagem antes de abrir o WhatsApp e tocar em enviar.</p><label class="field">Seu nome<input required autocomplete="name" maxlength="100" placeholder="Como podemos chamar você?" name="name"></label><label class="field">Vendedor<select name="seller" id="order-seller" required><option value="">Carregando vendedores…</option></select></label><p id="seller-status" role="status"></p><label class="field">Recebimento<select name="delivery" id="delivery"><option value="pickup">Retirar na loja</option><option value="ship">Entrega a combinar</option></select></label><div id="address" hidden><div class="formgrid"><label class="field">CEP (opcional)<input name="cep" pattern="[0-9]{5}-?[0-9]{3}" placeholder="95800-000" inputmode="numeric"></label><label class="field">Cidade (opcional)<input name="city" maxlength="100"></label></div><label class="field">Endereço (opcional)<input name="address" maxlength="200"></label></div><label class="field">Forma de pagamento<select name="payment" id="order-payment"><option value="pix">Pix</option><option value="card">Cartão</option><option value="cash">Dinheiro</option></select></label><div id="order-installments" hidden><label class="field">Parcelas no cartão<select name="installments">'+Array.from({length:12},(_,i)=>'<option value="'+(i+1)+'">'+(i+1)+'x</option>').join('')+'</select></label><p>Em mais de 6 vezes pode haver acréscimo no valor. Confirme as condições com o vendedor.</p></div><p>Valores, disponibilidade, entrega e pagamento serão confirmados com o vendedor. Não solicitamos dados de cartão.</p><button class="btn" id="prepare-order" disabled>Enviar pedido ao vendedor</button><div id="whatsapp-order-result" role="status"></div></form><aside class="panel"><h2>Seu pedido</h2>'+optionalDeliveryMarkup()+Object.entries(cart).map(([id,n])=>'<div class="summary-row"><span>'+n+' × '+esc(products.find(p=>p.id===id)?.name||'Produto indisponível')+'</span></div>').join('')+'<div id="checkouttotal"></div></aside></div></div>';
}
async function readSellerDirectory(){
 const response=await fetch(arminConfig.supabaseUrl+'/rest/v1/rpc/seller_directory',{method:'POST',headers:{apikey:arminConfig.supabasePublishableKey,'Content-Type':'application/json'},body:'{}',cache:'no-store',signal:AbortSignal.timeout(12000)});
 if(!response.ok)throw new Error('Não foi possível carregar os vendedores. Atualize a página para tentar novamente.');
 const rows=await response.json();if(!Array.isArray(rows)||rows.length>1000)throw new Error('Contatos indisponíveis.');
 return rows.filter(row=>typeof row.name==='string'&&/^[0-9a-f-]{36}$/i.test(row.id)).map(row=>({...row,phone:normalizePhone(row.phone)}));
}
async function loadSellerOptions(){
 const form=$('#checkout');if(!form)return;
 try{
  const rows=await readSellerDirectory();if(!form.isConnected)return;
  const select=form.elements.seller,previous=select.value||store('checkout-draft',{})?.seller;
  select.innerHTML='<option value="">Escolha um vendedor</option>'+rows.map(row=>'<option value="'+row.id+'">'+esc(row.name)+'</option>').join('');
  if(rows.some(row=>row.id===previous))select.value=previous;else if(rows.length===1)select.value=rows[0].id;
  $('#prepare-order').disabled=!rows.length;
  $('#seller-status').textContent=rows.length?'':'Nenhum vendedor com WhatsApp disponível no momento. Entre em contato com a loja pelo telefone (51) 3741-1802.';
 }catch(error){if(form.isConnected)$('#seller-status').textContent=error.message;}
}
export async function prepareWhatsAppOrder(form){
 if(!form.reportValidity())return;const button=$('#prepare-order'),result=$('#whatsapp-order-result');button.disabled=true;result.textContent='Preparando sua mensagem…';
 try{
  const [rows,latest]=await Promise.all([readSellerDirectory(),loadCatalog()]);if(!form.isConnected)return;
  const data=new FormData(form),seller=rows.find(row=>row.id===data.get('seller'));
  if(!seller)throw new Error('Este vendedor está indisponível. Escolha outro vendedor.');
  const url=createWhatsAppOrder({phone:seller.phone,name:data.get('name'),items:Object.entries(cart).map(([id,quantity])=>({product:latest.find(p=>p.id===id),quantity})),payment:data.get('payment'),installments:Number(data.get('installments')),delivery:data.get('delivery'),cep:data.get('cep')||shipping?.cep,city:data.get('city'),address:data.get('address')});
  result.innerHTML='<h3 style="margin-top:24px">Revise sua mensagem para '+esc(seller.name)+'</h3><p style="white-space:pre-line">'+esc(new URL(url).searchParams.get('text'))+'</p><a class="btn" href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">Abrir WhatsApp e enviar pedido</a><p>No WhatsApp, toque em enviar para encaminhar o pedido ao vendedor.</p>';
 }catch(error){result.textContent=error.message;}
 finally{if(form.isConnected)button.disabled=false;}
}
function help(){return '<div class="wrap info"><h1>Como podemos ajudar?</h1>'+[['Pedidos','Escolha os produtos no carrinho e prepare o pedido para um vendedor. Revise a mensagem, abra o WhatsApp e toque em enviar.'],['Entrega','Informe seu CEP na etapa do pedido, se desejar. Frete e prazo serão combinados com o vendedor.'],['Retirada na loja','Combine com o vendedor o pagamento e a retirada na loja.'],['Garantia e trocas','Consulte as condições do produto e confirme a política comercial com a loja.'],['Pagamento','Escolha Pix, dinheiro ou cartão em até 12 vezes. Em mais de 6 vezes pode haver acréscimo. O valor final será confirmado pelo vendedor.'],['Privacidade','Nome e informações de entrega entram na mensagem que você escolhe enviar pelo WhatsApp. Não solicitamos dados de cartão.']].map(([q,a])=>'<details><summary>'+q+'</summary><p>'+a+'</p></details>').join('')+'</div>';}
function orderpage(){return '<div class="wrap info"><h1>Pedidos pelo WhatsApp</h1><p>Seus pedidos são combinados diretamente com o vendedor pelo WhatsApp. Consulte a conversa para confirmar o atendimento e os detalhes do pedido.</p><a class="btn" href="#/carrinho">Ver carrinho</a></div>';}

export function whatsappCheckoutSource(source){
 const replaceFunction=(text,name,fn)=>text.replace(new RegExp('function '+name+'\\([^\\n]*?(?=\\r?\\nfunction )'),fn.toString());
 for(const fn of [checkout,help,orderpage])source=replaceFunction(source,fn.name,fn);
 source=source.replace(/function summary\(\)[^\n]*/,"function summary(){return '<div class=\"summary-row total\"><span>Subtotal dos produtos</span><span>'+brl(subtotal())+'</span></div>'}");
 source=source.replace(/if\(f.id==='checkout'\)\{let order=[\s\S]*?return\}let q=/,"if(f.id==='checkout'){void prepareWhatsAppOrder(f);return}let q=");
 source=source.replace(/if\(f.id==='ship'\)\{let cep=[\s\S]*?return\}if\(f.id==='checkout'\)/,"if(f.id==='ship'){includeDeliveryCep(data.get('cep'));return}if(f.id==='checkout')");
 source=source.replace("$('#address').querySelectorAll('input').forEach(i=>i.required=ship)","$('#address').querySelectorAll('input').forEach(i=>i.required=false)");
 source=source.replace("checkout:['delivery','payment']","checkout:['delivery','payment','installments','seller']");
 source=source.replace("if(form.id==='checkout'&&form.checkValidity())save('checkout-draft',null);",'');
 source=source.replace("const ship=$('#ship');if(ship&&shipping?.cep)","if(check){const panel=$('#order-installments');if(panel)panel.hidden=check.elements.payment.value!=='card';void loadSellerOptions();}const ship=$('#ship');if(ship&&shipping?.cep)");
 source=source.replace("result.textContent='Entrega simulada: '+brl(shipping.cost)+' · 2 a 5 dias úteis (exemplo)'","result.textContent='CEP incluído na mensagem. Frete e prazo a combinar com o vendedor.'");
 source=source.replaceAll('Finalizar compra','Enviar pedido ao vendedor').replaceAll('Comprar agora','Fazer pedido');
 return source;
}
export const whatsappHelpers=[normalizePhone,createWhatsAppOrder,includeDeliveryCep,readSellerDirectory,loadSellerOptions,prepareWhatsAppOrder].map(fn=>fn.toString()).join('\n')+`
document.addEventListener('change',event=>{const form=event.target.closest('#checkout');if(!form&&!event.target.closest('#ship'))return;if(event.target.id==='order-payment')$('#order-installments').hidden=event.target.value!=='card';const result=$('#whatsapp-order-result');if(result)result.replaceChildren();});
document.addEventListener('input',event=>{if(event.target.closest('#checkout,#ship'))$('#whatsapp-order-result')?.replaceChildren();});
`;

export function liveStorefrontHtml(html){return html.replace(/Catálogo demonstrativo:[\s\S]*?Nenhuma cobrança real\./,'Preços e disponibilidade sujeitos à confirmação da loja. Pedidos e pagamento combinados diretamente com o vendedor pelo WhatsApp.');}
