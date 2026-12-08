// Apply to generated pages only; the imported source snapshot remains untouched.
export function mobileViewportHtml(html){
 const viewport='<meta name="viewport" content="width=device-width,initial-scale=1,minimum-scale=1,maximum-scale=1,user-scalable=no">';
 const style='<style id="armin-mobile-viewport">html,body,body *{touch-action:pan-x pan-y!important}@media(max-width:800px),(hover:none) and (pointer:coarse){input,select,textarea,[contenteditable]{font-size:max(16px,1rem)!important}}</style>';
 const meta=/<meta\b[^>]*\bname=["']viewport["'][^>]*>/i;
 let output=meta.test(html)?html.replace(meta,viewport):html.replace('</head>',viewport+'</head>');
 if(!output.includes('id="armin-mobile-viewport"'))output=output.replace('</head>',style+'</head>');
 return output;
}
