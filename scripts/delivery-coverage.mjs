const deliveryCoverageRows=[
 ['Venâncio Aires',60,85],
 ['Mato Leitão',85,110],
 ['Passo do Sobrado',100,125],
 ['Santa Clara do Sul',110,135],
 ['Cruzeiro do Sul',110,135],
 ['Santa Cruz do Sul',120,145],
 ['Vale Verde',120,145],
 ['Lajeado',120,145],
 ['Arroio do Meio',140,165],
 ['Estrela',140,165],
 ['Vera Cruz',140,165],
 ['Bom Retiro do Sul',150,175],
 ['Sério',150,175]
];

export function normalizeDeliveryRegions(rows){
 const price=value=>value==null||value===''?null:Number.isFinite(Number(value))&&Number(value)>=0?Number(value):null;
 return Array.isArray(rows)?rows.filter(row=>row&&row.active!==false&&typeof row.municipality==='string'&&row.municipality.trim()).map(row=>({municipality:row.municipality.slice(0,150),urban_price:price(row.urban_price),rural_price:price(row.rural_price),confirmed:row.confirmed===true,notes:String(row.notes||'').slice(0,1000)})):[];
}
export function deliveryEstimate(city,area='urban',regions=deliveryRegions){const key=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();const region=regions.find(row=>key(row.municipality)===key(city));if(!region||!['urban','rural'].includes(area))return null;const raw=region[area==='rural'?'rural_price':'urban_price'],price=raw==null||raw===''?NaN:Number(raw);return Number.isFinite(price)&&price>=0?{price,confirmed:region.confirmed,municipality:region.municipality,area}:null;}
export function deliveryCoverageMarkup(){
 const money=value=>value==null?'<span class="delivery-unknown">Consulte o vendedor</span>':Number(value).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
 const safe=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const rows=typeof deliveryRegions==='undefined'?deliveryCoverageRows.map(([municipality,urban_price,rural_price],i)=>({municipality,urban_price,rural_price,confirmed:i===0})):deliveryRegions;
 return '<div class="delivery-coverage"><p>Entregamos em área urbana e interior nas cidades abaixo.</p>'
  +'<p class="delivery-coverage-note"><strong>Valores de frete sujeitos a alterações ao longo do tempo.</strong> As tarifas sem confirmação estão indicadas como sugestões. Confirme o frete final e o prazo com o vendedor. O frete é informado separadamente dos produtos.</p>'
  +'<table class="delivery-coverage-table"><caption>Fretes sugeridos por cidade</caption><thead><tr><th scope="col">Cidade</th><th scope="col">Área urbana</th><th scope="col">Interior</th></tr></thead><tbody>'
  +rows.map(row=>'<tr><th scope="row">'+safe(row.municipality)+'<small class="delivery-status">'+(row.confirmed?'Tarifa confirmada':'Sugestão')+'</small>'+(row.notes?'<small class="delivery-status">'+safe(row.notes)+'</small>':'')+'</th><td>'+money(row.urban_price)+'</td><td>'+money(row.rural_price)+'</td></tr>').join('')
  +'</tbody></table><p>Para outras localidades ou valores indisponíveis, consulte o vendedor.</p></div>';
}

export const deliveryCoverageHelpers='const deliveryCoverageRows='+JSON.stringify(deliveryCoverageRows)+';\nlet deliveryRegions=deliveryCoverageRows.map(([municipality,urban_price,rural_price],i)=>({municipality,urban_price,rural_price,confirmed:i===0}));\n'+[normalizeDeliveryRegions,deliveryEstimate,deliveryCoverageMarkup].map(fn=>fn.toString()).join('\n');
export const deliveryCoverageStyles=`
.delivery-coverage-help{margin:28px 0 32px}.delivery-coverage p{font-size:14px;line-height:1.65;margin:12px 0}.delivery-coverage-note{color:var(--muted)}.delivery-coverage-note strong{color:var(--navy);font-weight:600}.delivery-coverage-table{width:100%;table-layout:fixed;border-collapse:collapse;font-size:14px;line-height:1.5}.delivery-coverage-table caption{text-align:left;font-size:13px;color:var(--muted);padding:8px 0}.delivery-coverage-table th,.delivery-coverage-table td{padding:11px 6px;border-bottom:1px solid var(--line);vertical-align:middle}.delivery-coverage-table th:first-child{width:44%;padding-left:0;text-align:left}.delivery-coverage-table thead th{font-size:13px;font-weight:600;color:var(--muted)}.delivery-coverage-table tbody th{font-weight:500;overflow-wrap:break-word}.delivery-coverage-table th:not(:first-child),.delivery-coverage-table td{text-align:right}.delivery-coverage-table td{white-space:nowrap;font-variant-numeric:tabular-nums}.delivery-coverage-table th:last-child,.delivery-coverage-table td:last-child{padding-right:0}#delivery-coverage>summary{display:list-item;min-height:44px;cursor:pointer;padding:10px 0;color:var(--navy);font-weight:600;font-size:14px}#delivery-coverage>summary:focus-visible{outline:2px solid var(--navy);outline-offset:4px;border-radius:3px}#delivery-coverage[hidden]{display:none}
.delivery-unknown{display:inline-block;white-space:normal;font-size:12px;line-height:1.3}@media(max-width:420px){.delivery-coverage-table{font-size:12px}.delivery-coverage-table thead th{font-size:12px}.delivery-coverage-table th,.delivery-coverage-table td{padding:10px 4px}.delivery-coverage p{font-size:13px}}
`;
