import {normalizePhone,createWhatsAppOrder,buildWhatsAppMessage} from './whatsapp-order.mjs';
import {deliveryCoverageHelpers} from './delivery-coverage.mjs';
import {mustReplace} from './anchors.mjs';
import {DEFAULT_INSTALLMENTS,effectiveInstallments,interestFree,cartPaymentLabel,paymentTermsLabel} from './payment-plan.mjs';
export function renderOrderItem(id,n,editable=false){
 const p=products.find(item=>item.id===id);
 if(!p)return editable?'':'<div class="summary-row"><span>'+n+' × Produto indisponível</span></div>';
 const decode=value=>String(value??'').replace(/&(amp|lt|gt|quot|#39);/g,(_,entity)=>({amp:'&',lt:'<',gt:'>',quot:'"','#39':"'"}[entity]));
 const safe=value=>esc(decode(value));
 const money=value=>typeof brl==='function'?brl(value):Number(value).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
 const dim=p.width&&p.length?p.width+' × '+p.length+' cm':(typeof sizes!=='undefined'&&sizes[p.size]?sizes[p.size]+' cm':'');
 const sizeLabel=[p.size?safe(p.size):'',dim].filter(Boolean).join(' · ');
 const heightLabel=typeof p.height==='number'&&p.height>0?p.height+' cm':(p.height?safe(p.height):'A confirmar');
 const weightLabel=typeof p.weight==='number'&&p.weight>0?p.weight+' kg por pessoa':(p.weight?safe(p.weight):'A confirmar');
 const eyebrow=[p.brand?safe(p.brand):'',p.cat?safe(p.cat):''].filter(Boolean).join(' · ');
 const hasPrice=Number.isFinite(p.price)&&p.price>1&&!p.priceOnRequest;
 const unitPrice=hasPrice?money(p.price):'Consultar preço';
 const lineTotal=hasPrice?money(p.price*n):'Consultar preço';
 const oldPrice=hasPrice&&Number.isFinite(p.old)&&p.old>p.price?'<span class="old">'+money(p.old*n)+'</span> ':'';
 const thumb=p.img?(typeof img==='function'?img(p.img,p.name):'<img loading="lazy" src="'+esc(p.img)+'" alt="'+safe(p.name)+'">'):'';
 const specs=[
  ['Código',p.sku?safe(p.sku):'A confirmar'],['Marca',p.brand?safe(p.brand):'A confirmar'],
  ['Categoria',p.cat?safe(p.cat):'A confirmar'],
  ['Tamanho',sizeLabel||'A confirmar'],
  ['Tecnologia',p.type?safe(p.type):'A confirmar'],
  ['Conforto',p.comfort?safe(p.comfort):'A confirmar'],
  ['Altura',heightLabel],
  ['Suporte',weightLabel],
  ['Densidade',p.density?safe(p.density):'A confirmar'],
  ['Cor',p.color?safe(p.color):'A confirmar'],
  ['Garantia',p.warranty?safe(p.warranty):'Consulte a loja']
 ].map(([k,v])=>'<div><dt>'+k+'</dt><dd>'+v+'</dd></div>').join('');
 const notes=[
  ['Descrição',p.description],
  ['Diferenciais',p.features],
  ['Materiais',p.materials]
 ].filter(([,value])=>String(value||'').trim()).map(([label,value])=>'<div class="item-note"><dt>'+label+'</dt><dd>'+safe(value)+'</dd></div>').join('');
 const minusIcon='<svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><use href="#minus"/></svg>';
 const plusIcon='<svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><use href="#plus"/></svg>';
 return '<article class="cartrow'+(editable?'':' order-item')+'">'
  +'<div class="cart-item-top">'
  +(thumb?'<div class="cart-thumb">'+thumb+'</div>':'')
  +'<div class="cart-item-head">'
  +'<div class="cart-item-title">'
  +(eyebrow?'<div class="cart-item-eyebrow">'+eyebrow+'</div>':'')
  +(editable?'<a href="#/produto/'+esc(id)+'"><h3>'+safe(p.name)+'</h3></a>':'<h3><span class="order-qty">'+n+' ×</span> '+safe(p.name)+'</h3>')
  +'</div>'
  +(lineTotal?'<div class="cart-item-price">'+oldPrice+'<strong>'+lineTotal+'</strong><small>'+(editable?n+' × '+unitPrice:unitPrice+' cada')+'</small></div>':'')
  +'</div></div>'
  +'<div class="cart-item-details">'
  +(editable?'<div class="qty"><button type="button" data-action="minus" data-id="'+esc(id)+'" aria-label="Diminuir">'+minusIcon+'</button><span class="qty-value">'+n+'</span><button type="button" data-action="plus" data-id="'+esc(id)+'" aria-label="Aumentar">'+plusIcon+'</button><button type="button" class="remove" data-action="remove" data-id="'+esc(id)+'">Remover</button></div>':'')
  +'<details class="cart-product-details"><summary>Características do produto</summary><dl class="cart-specs">'+specs+'</dl>'
  +(notes?'<dl class="cart-notes">'+notes+'</dl>':'')+'</details>'
  +'</div></article>';
}
function rememberCheckoutForm(form){
 if(!form)return;
 for(const name of ['name','seller','delivery','city','area','address','payment']){
  const field=form.elements.namedItem(name);if(field&&!(name==='seller'&&field.disabled))checkoutMemory[name]=field.value;
 }
}
function restoreCheckoutForm(form){if(form)applyFields(form,checkoutMemory);}
function syncCheckoutCart(){
 const form=$('#checkout');if(!form)return;
 const result=$('#whatsapp-order-result');if(result){result.replaceChildren();result.textContent='Seu carrinho foi atualizado em outra aba. Confira os itens antes de enviar.';}
 const items=$('#checkout-items');if(items)items.innerHTML=Object.entries(cart).map(([id,n])=>renderOrderItem(id,n,false)).join('');
 updateDeliveryTotal();
 $('#prepare-order').disabled=!Object.keys(cart).length||form.elements?.seller?.disabled===true;
}
function cartpage(){
 if(!Object.keys(cart).length)return empty('Seu carrinho está vazio','Encontre o conforto que combina com você.','#/catalogo','Explorar colchões');
 return '<div class="wrap section"><div class="section-head"><h1>Meu carrinho</h1></div><div class="layout2"><div class="panel">'+Object.entries(cart).map(([id,n])=>renderOrderItem(id,n,true)).join('')+'<p style="margin-top:18px"><a class="textlink" href="#/catalogo"><svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><use href="#arrow-left"/></svg> Continuar explorando</a></p></div><aside class="panel"><h2>Resumo do carrinho</h2>'+cartSummary()+'<a class="btn" href="#/checkout">Solicitar orçamento <svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><use href="#arrow-right"/></svg></a></aside></div></div>';
}
function checkout(){
 if(!Object.keys(cart).length)return cartpage();
 const settings=typeof storeSettings==='undefined'?{max_installments:10,surcharge_notice:''}:storeSettings;
 return '<div class="wrap section"><h1 style="margin-bottom:25px">Solicitar orçamento</h1><div class="layout2"><form id="checkout" class="panel" autocomplete="on">'
  +'<h2>Seu orçamento pelo WhatsApp</h2><p>Escolha o vendedor e sua preferência de pagamento para solicitar um orçamento.</p>'
  +'<label class="field">Seu nome<input type="text" autocomplete="name" maxlength="100" placeholder="Como podemos chamar você?" name="name"></label>'
  +'<label class="field">Vendedor<select name="seller" id="order-seller" required disabled><option value="">Carregando vendedores…</option></select></label><p id="seller-status" role="status"></p>'
  +'<label class="field">Recebimento<select name="delivery" id="delivery"><option value="pickup">Retirar na loja</option><option value="ship">Entrega a combinar</option></select></label>'
  +'<details id="delivery-coverage" class="checkout-options" hidden><summary>Consultar cidades e fretes sugeridos</summary>'+deliveryCoverageMarkup()+'</details>'
  +'<details id="address" class="checkout-options" hidden><summary>Cidade, região e endereço (opcional)</summary><p>Preencha agora ou combine os detalhes pelo WhatsApp.</p>'
  +'<label class="field">Cidade<input type="text" name="city" list="delivery-cities" autocomplete="address-level2" maxlength="100"></label><datalist id="delivery-cities">'+(typeof deliveryRegions==='undefined'?[]:deliveryRegions).map(row=>'<option value="'+esc(row.municipality)+'"></option>').join('')+'</datalist><label class="field">Região<select name="area"><option value="urban">Área urbana</option><option value="rural">Interior</option></select></label><label class="field">Endereço<input type="text" name="address" autocomplete="street-address" maxlength="200"></label></details>'
  +'<label class="field">Forma de pagamento<select name="payment" id="order-payment"><option value="pix">Pix</option><option value="card">Cartão</option><option value="cash">Dinheiro</option></select></label>'
  +'<p>Cartão em '+(typeof paymentTermsLabel==='function'?paymentTermsLabel(settings.max_installments):'até 10x sem juros')+', conforme o produto. Valores, disponibilidade, entrega e pagamento serão confirmados com o vendedor. Não solicitamos dados de cartão.</p><button type="submit" class="btn" id="prepare-order" disabled>Enviar carrinho pelo WhatsApp</button><div id="whatsapp-order-result" class="checkout-review" role="status"></div></form>'
  +'<aside class="panel"><h2>Seu carrinho</h2><div id="checkout-items">'+Object.entries(cart).map(([id,n])=>renderOrderItem(id,n,false)).join('')+'</div><div id="checkouttotal"></div></aside></div></div>';
}
async function readSellerDirectory(){
 const response=await fetch('/api/sellers',{cache:'no-store',signal:AbortSignal.timeout(12000)});
 if(!response.ok)throw new Error('Não foi possível carregar os vendedores. Atualize a página para tentar novamente.');
 const payload=await response.json();const rows=payload?.data;
 if(!Array.isArray(rows)||rows.length>1000)throw new Error('Contatos indisponíveis.');
 return rows.filter(row=>typeof row.name==='string'&&/^[0-9a-f-]{36}$/i.test(row.id)).map(row=>({id:row.id,name:row.name}));
}
async function loadSellerOptions(){
 const form=$('#checkout');if(!form)return;
 const select=form.elements.seller,button=$('#prepare-order'),status=$('#seller-status');
 const previous=select.value||checkoutMemory.seller||store('checkout-draft',{})?.seller;
 const request={};form.arminSellerRequest=request;
 select.disabled=true;button.disabled=true;status.textContent='Carregando vendedores…';
 try{
  const rows=await readSellerDirectory();if(!form.isConnected||form.arminSellerRequest!==request)return;
  select.innerHTML='<option value="">Escolha um vendedor</option>'+rows.map(row=>'<option value="'+row.id+'">'+esc(row.name)+'</option>').join('');
  if(rows.some(row=>row.id===previous))select.value=previous;else if(rows.length===1)select.value=rows[0].id;
  select.disabled=!rows.length;button.disabled=!rows.length;
  status.innerHTML=rows.length?'':'Nenhum vendedor com WhatsApp disponível no momento. <a class="textlink" href="tel:+555137411802">Ligar para a loja</a> ou <button type="button" class="textlink" data-retry-sellers>Tentar novamente</button>.';
 }catch(error){if(form.isConnected&&form.arminSellerRequest===request)status.innerHTML='Não foi possível carregar os vendedores. <button type="button" class="btn out small" data-retry-sellers>Tentar novamente</button> <a class="textlink" href="tel:+555137411802">Ligar para a loja</a>';}
 finally{if(typeof applyStoreSettings==='function')applyStoreSettings();}
}
export async function prepareWhatsAppOrder(form){
 if(!form.reportValidity())return;const button=$('#prepare-order'),result=$('#whatsapp-order-result');button.disabled=true;result.textContent='Abrindo WhatsApp…';
 const snapshot=()=>{const data=new FormData(form);return JSON.stringify([['name','seller','delivery','city','area','address','payment'].map(name=>data.get(name)),Object.entries(cart)]);};
 const initial=snapshot(),data=new FormData(form),items=Object.entries(cart),request={};form.arminOrderRequest=request;
 try{
  const [rows,latest]=await Promise.all([readSellerDirectory(),loadCatalog(),typeof loadCommercialMetadata==='function'?loadCommercialMetadata():Promise.resolve()]);if(!form.isConnected||form.arminOrderRequest!==request)return;
  if(snapshot()!==initial)throw new Error('Seu carrinho mudou. Confira os dados e tente enviar novamente.');
  const seller=rows.find(row=>row.id===data.get('seller'));
  if(!seller)throw new Error('Este vendedor está indisponível. Escolha outro vendedor.');
  const settings=typeof storeSettings==='undefined'?{max_installments:10,surcharge_notice:''}:storeSettings;
  const freight=data.get('delivery')==='ship'&&typeof deliveryEstimate==='function'?deliveryEstimate(data.get('city'),data.get('area')||'urban'):null;
  const order={sellerName:seller.name,name:data.get('name'),items:items.map(([id,quantity])=>({product:latest.find(p=>p.id===id),quantity})),payment:data.get('payment'),installments:1,delivery:data.get('delivery'),city:data.get('city'),address:data.get('address'),area:data.get('area')||'urban',freight,maxInstallments:settings.max_installments,surchargeNotice:settings.surcharge_notice};
  let url;
  try{
   const response=await fetch('/api/sellers',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({seller_id:seller.id,message:buildWhatsAppMessage(order)}),cache:'no-store',signal:AbortSignal.timeout(12000)});
   const payload=response.ok?await response.json():null;
   if(!payload?.data?.url?.startsWith('https://wa.me/'))throw new Error('seller-api');
   url=payload.data.url;
  }catch{url=createWhatsAppOrder({phone:'5551993458009',...order});}
  result.innerHTML='<p tabindex="-1">Abrindo o WhatsApp de <strong>'+esc(seller.name)+'</strong>…</p><a class="btn out small" href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">Abrir WhatsApp</a>';
  if(typeof trackCatalogEvent==='function')trackCatalogEvent('whatsapp_contact',{seller_id:seller.id});
  if(typeof location!=='undefined'&&typeof location.assign==='function')location.assign(url);
 }catch(error){if(form.isConnected&&form.arminOrderRequest===request)result.textContent=error.message;}
 finally{if(form.isConnected&&form.arminOrderRequest===request)button.disabled=false;}
}
function help(){const settings=typeof storeSettings==='undefined'?{max_installments:10,surcharge_notice:'',pickup_info:'Combine a retirada com o vendedor.',commercial_terms:'Valores e disponibilidade sujeitos à confirmação.',delivery_info:'Frete e prazo a confirmar com o vendedor.'}:storeSettings;return '<div class="wrap info"><h1>Como podemos ajudar?</h1><section class="delivery-coverage-help" aria-labelledby="delivery-title"><h2 id="delivery-title">Entrega e fretes</h2>'+deliveryCoverageMarkup()+'</section>'+[['Solicitar orçamento','Adicione os produtos ao seu carrinho e escolha um vendedor. O contato pelo WhatsApp permite confirmar valores e disponibilidade; não realiza compra ou reserva.'],['Retirada na loja',settings.pickup_info],['Entrega',settings.delivery_info],['Condições comerciais',settings.commercial_terms],['Preferências de pagamento','Pix, dinheiro ou cartão em '+(typeof paymentTermsLabel==='function'?paymentTermsLabel(settings.max_installments):'até 10x sem juros')+'. Valor final a confirmar com o vendedor.'],['Garantia e trocas','Consulte as condições do produto e confirme a política comercial com a loja.']].filter(([,value])=>value).map(([q,a])=>'<details><summary>'+esc(q)+'</summary><p>'+esc(a)+'</p></details>').join('')+(typeof privacyMarkup==='function'?privacyMarkup():'')+'</div>';}
function orderpage(){return '<div class="wrap info"><h1>Atendimento</h1><p>Seu orçamento é combinado diretamente com o vendedor pelo WhatsApp. Consulte a conversa para confirmar disponibilidade, valores e condições. Os produtos do seu carrinho permanecem neste navegador.</p><a class="btn" href="#/carrinho">Ver minha seleção</a></div>';}

export function whatsappCheckoutSource(source){
 const replaceFunction=(text,name,fn)=>mustReplace(text,new RegExp('function '+name+'\\([^\\n]*?(?=\\r?\\nfunction )'),fn.toString(),'função '+name+' da vitrine');
 for(const fn of [cartpage,checkout,help,orderpage])source=replaceFunction(source,fn.name,fn);
 source=mustReplace(source,/function summary\(\)[^\n]*/,"function summary(){return '<div class=\"summary-row total\"><span>Valor estimado dos produtos</span><span>'+cartTotalLabel()+'</span></div>'}",'summary()');
 source=mustReplace(source,"if(f.id==='checkout'){return}let q=","if(f.id==='checkout'){void prepareWhatsAppOrder(f);return}let q=",'submit do checkout (WhatsApp)');
  source=mustReplace(source,"$('#address').querySelectorAll('input').forEach(i=>i.required=ship)","$('#address').querySelectorAll('input').forEach(i=>{i.required=false;i.disabled=!ship})",'endereço opcional do checkout');
 source=mustReplace(source,"checkout:['delivery','payment']","checkout:['delivery','payment','seller','area']",'campos lembrados do checkout');
 source=mustReplace(source,"const values={};for(const name of fields){const field=form.elements.namedItem(name);if(field)values[name]=field.value}","const values={};for(const name of fields){const field=form.elements.namedItem(name);if(field&&!(form.id==='checkout'&&name==='seller'&&field.disabled))values[name]=field.value}",'rememberForm do checkout');
 source=mustReplace(source,"function render(scroll=true){","function render(scroll=true){rememberCheckoutForm($('#checkout'));",'render() lembra checkout');
 source=mustReplace(source,"save(form.id+'-draft',values);","if(form.id==='checkout'){rememberCheckoutForm(form);const prev=store('checkout-draft',{});if(!Object.hasOwn(values,'seller')&&prev?.seller)values.seller=prev.seller;}save(form.id+'-draft',values);",'rascunho do checkout');
 source=mustReplace(source,"const check=$('#checkout');if(check){applyFields(check,store('checkout-draft',{}));","const check=$('#checkout');if(check){applyFields(check,store('checkout-draft',{}));restoreCheckoutForm(check);",'restoreForms do checkout');
 source=mustReplace(source,"$('#address').hidden=!ship;","$('#address').hidden=!ship;$('#address').open=ship;",'details de endereço');
 source=mustReplace(source,"if(form.id==='checkout'&&form.checkValidity())save('checkout-draft',null);",'','limpeza do rascunho do checkout');
 source=mustReplace(source,"const delivery=$('#delivery');if(delivery)delivery.dispatchEvent(new Event('change',{bubbles:true}))}","const delivery=$('#delivery');if(delivery)delivery.dispatchEvent(new Event('change',{bubbles:true}))} if(check){void loadSellerOptions();}",'restoreForms: parcelas e vendedores');
 return source;
}
export const whatsappHelpers=deliveryCoverageHelpers+'\nglobalThis.DEFAULT_INSTALLMENTS??='+DEFAULT_INSTALLMENTS+';\n'+[effectiveInstallments,interestFree,cartPaymentLabel,paymentTermsLabel].map(fn=>fn.toString()).join('\n')+'\nlet checkoutMemory={};\n'+[normalizePhone,createWhatsAppOrder,buildWhatsAppMessage,renderOrderItem,rememberCheckoutForm,restoreCheckoutForm,syncCheckoutCart,readSellerDirectory,loadSellerOptions,prepareWhatsAppOrder].map(fn=>fn.toString()).join('\n')+`
document.addEventListener('click',event=>{if(event.target.closest('[data-retry-sellers]'))void loadSellerOptions();});
document.addEventListener('invalid',event=>{const section=event.target.closest('#checkout details');if(section)section.open=true;},true);
if(typeof window!=='undefined')window.addEventListener('storage',event=>{if(event.key==='armin-cart')queueMicrotask(syncCheckoutCart);});
document.addEventListener('change',event=>{const form=event.target.closest('#checkout');if(!form)return;const result=$('#whatsapp-order-result');if(result)result.replaceChildren();updateDeliveryTotal();});
document.addEventListener('input',event=>{if(event.target.closest('#checkout')){$('#whatsapp-order-result')?.replaceChildren();if(['city','area'].includes(event.target.name))updateDeliveryTotal();}});
`;

export function liveStorefrontHtml(html){if(/demonstrativ|simulad/i.test(html))throw new Error('HTML com texto demonstrativo/simulado não pode ser publicado.');return html;}
