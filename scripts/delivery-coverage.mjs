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

export function deliveryCoverageMarkup(){
 const money=value=>value.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
 return '<div class="delivery-coverage"><p>Entregamos em área urbana e interior nas cidades abaixo.</p>'
  +'<p class="delivery-coverage-note"><strong>Valores de frete sugeridos, sujeitos a alterações ao longo do tempo.</strong> Confirme o frete final e o prazo com o vendedor antes de fechar o pedido. O frete não está incluído no subtotal dos produtos.</p>'
  +'<table class="delivery-coverage-table"><caption>Fretes sugeridos por cidade</caption><thead><tr><th scope="col">Cidade</th><th scope="col">Área urbana</th><th scope="col">Interior</th></tr></thead><tbody>'
  +deliveryCoverageRows.map(([city,urban,country])=>'<tr><th scope="row">'+city+'</th><td>'+money(urban)+'</td><td>'+money(country)+'</td></tr>').join('')
  +'</tbody></table><p>Para outras localidades, consulte o vendedor.</p></div>';
}

export const deliveryCoverageHelpers='const deliveryCoverageRows='+JSON.stringify(deliveryCoverageRows)+';\n'+deliveryCoverageMarkup.toString();
export const deliveryCoverageStyles=`
.delivery-coverage-help{margin:28px 0 32px}.delivery-coverage p{font-size:14px;line-height:1.65;margin:12px 0}.delivery-coverage-note{color:var(--muted)}.delivery-coverage-note strong{color:var(--navy);font-weight:600}.delivery-coverage-table{width:100%;table-layout:fixed;border-collapse:collapse;font-size:14px;line-height:1.5}.delivery-coverage-table caption{text-align:left;font-size:13px;color:var(--muted);padding:8px 0}.delivery-coverage-table th,.delivery-coverage-table td{padding:11px 6px;border-bottom:1px solid var(--line);vertical-align:middle}.delivery-coverage-table th:first-child{width:44%;padding-left:0;text-align:left}.delivery-coverage-table thead th{font-size:13px;font-weight:600;color:var(--muted)}.delivery-coverage-table tbody th{font-weight:500;overflow-wrap:break-word}.delivery-coverage-table th:not(:first-child),.delivery-coverage-table td{text-align:right}.delivery-coverage-table td{white-space:nowrap;font-variant-numeric:tabular-nums}.delivery-coverage-table th:last-child,.delivery-coverage-table td:last-child{padding-right:0}#delivery-coverage>summary{display:list-item;min-height:44px;cursor:pointer;padding:10px 0;color:var(--navy);font-weight:600;font-size:14px}#delivery-coverage>summary:focus-visible{outline:2px solid var(--navy);outline-offset:4px;border-radius:3px}#delivery-coverage[hidden]{display:none}
@media(max-width:420px){.delivery-coverage-table{font-size:12px}.delivery-coverage-table thead th{font-size:12px}.delivery-coverage-table th,.delivery-coverage-table td{padding:10px 4px}.delivery-coverage p{font-size:13px}}
`;
