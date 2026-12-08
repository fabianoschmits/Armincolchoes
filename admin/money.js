export function parseMoney(value) {
 const invalid=()=>{throw Object.assign(new Error('Informe um preço válido, como 1.599,90.'),{code:'VALIDATION'});};
 if(value==null||value==='')return null;
 if(typeof value!=='string'&&typeof value!=='number')return invalid();
 let amount=value;
 if(typeof value==='string'){
  let text=value.trim().replace(/^R\$\s*/, '').replace(/[\s\u00a0]/g,'');
  if(!text)return null;
  if(!/^\d[\d.,]*$/.test(text))return invalid();
  if(text.includes(',')&&text.includes('.')){
   const brazilian=/^\d{1,3}(?:\.\d{3})+,\d{1,2}$/.test(text);
   const american=/^\d{1,3}(?:,\d{3})+\.\d{1,2}$/.test(text);
   if(!brazilian&&!american)return invalid();
   text=brazilian?text.replace(/\./g,'').replace(',','.'):text.replace(/,/g,'');
  }else if(/[.,]/.test(text)){
   if(/^\d{1,3}(?:[.,]\d{3})+$/.test(text)&&!/^0[.,]/.test(text))text=text.replace(/[.,]/g,'');
   else if(/^\d+[.,]\d{1,2}$/.test(text))text=text.replace(',','.');
   else return invalid();
  }
  amount=Number(text);
 }
 if(!Number.isFinite(amount)||amount<0||amount>9999999999.99||Math.abs(amount*100-Math.round(amount*100))>0.0001)return invalid();
 return Math.round(amount*100)/100;
}
export function formatMoneyInput(value){const amount=parseMoney(value);return amount==null?'':amount.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2});}
