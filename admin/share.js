export function productShareData(product,origin='https://www.eletroarmincolchoes.com.br'){
 const price=product.available?(product.priceOnRequest||!(Number(product.price)>1)?'Consultar preço':Number(product.price).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})):null;
 return {title:product.name,text:[product.name,product.brand,product.size,price].filter(Boolean).join(' · '),url:new URL('/p/'+encodeURIComponent(product.id),origin).href};
}
export async function shareProductPhoto(product,data,{navigatorObject=navigator,request=fetch,origin=location.origin}={}){
 const image=product.img||product.images?.[0];if(!image)throw new Error('Este produto ainda não tem uma fotografia pública.');
 const url=new URL(image,origin);if(!['https:','http:'].includes(url.protocol)||url.username||url.password)throw new Error('Fotografia indisponível.');
 const response=await request(url.href);if(!response.ok)throw new Error('Não foi possível carregar a fotografia.');
 const blob=await response.blob();if(!/^image\/(jpeg|png|webp)$/.test(blob.type)||blob.size>8*1024*1024)throw new Error('Este dispositivo não pode compartilhar esta fotografia. Use o link do produto.');
 const file=new File([blob],'produto.'+({'image/jpeg':'jpg','image/png':'png','image/webp':'webp'}[blob.type]),{type:blob.type});
 if(!navigatorObject.canShare?.({files:[file]}))throw new Error('Este dispositivo não permite compartilhar fotografias. Use o link do produto.');
 return navigatorObject.share({...data,files:[file]});
}
