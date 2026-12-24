/* CREAR PDF en el navegador, con pdf-lib 1.17.1 (se carga solo al hacer falta, como pdf.js): la hoja de gastos con el
   formato de APLO, con los tickets anexados detrás y las casillas de firma digital, y las tablas del expediente anual.
   Las letras son las de serie del PDF (Helvetica): no admiten emojis ni otros alfabetos (apPdfTxt los quita). */
const AP_PDFLIB=['https://cdnjs.cloudflare.com/ajax/libs/pdf-lib/1.17.1/pdf-lib.min.js','https://cdnjs.cloudflare.com/ajax/libs/pdf-lib/1.17.1/pdf-lib.js','https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js'];   // si una falla, la siguiente
let AP_PDFLIB_P=null;
function apCargarPdfLib(){
  if(typeof PDFLib!=='undefined')return Promise.resolve(PDFLib);
  if(!AP_PDFLIB_P)AP_PDFLIB_P=(async()=>{
    for(const u of AP_PDFLIB){
      const ok=await new Promise(r=>{const s=document.createElement('script');s.src=u;s.onload=()=>r(true);s.onerror=()=>r(false);document.head.appendChild(s);});
      if(ok&&typeof PDFLib!=='undefined')return PDFLib;
    }
    AP_PDFLIB_P=null;throw new Error('hace falta internet para crear el PDF');
  })();
  return AP_PDFLIB_P;
}
const AP_PDF_EMO=/\p{Extended_Pictographic}/u;
/* Texto que admiten las letras de serie del PDF: letras con tilde, € y comillas; lo demás se simplifica o se quita */
const AP_PDF_NO=/[^\n\x20-\x7E\u00A1-\u00FF€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ]/g;
function apPdfTxt(s){
  return String(s==null?'':s).normalize('NFC').replace(/[\u00A0\u2007\u2009\u202F\t]/g,' ').replace(/\u2212/g,'-')
    .replace(AP_PDF_NO,c=>c.normalize('NFD').replace(/[^\x20-\x7E]/g,'')).replace(/(\S) {2}(?=\S)/g,(t,c,i,todo)=>AP_PDF_EMO.test(String(s))?c+' ':t);
}
/* Parte un texto en líneas que caben en «ancho» */
function apPdfLineas(txt,font,tam,ancho){
  const out=[];
  apPdfTxt(txt).split('\n').forEach(p=>{
    let l='';
    p.split(' ').forEach(w=>{
      while(font.widthOfTextAtSize(w,tam)>ancho&&w.length>1){   // una palabra (o un IBAN) más larga que la línea
        let n=w.length;while(n>1&&font.widthOfTextAtSize(w.slice(0,n),tam)>ancho)n--;
        if(l){out.push(l);l='';}out.push(w.slice(0,n));w=w.slice(n);
      }
      const t=l?l+' '+w:w;
      if(l&&font.widthOfTextAtSize(t,tam)>ancho){out.push(l);l=w;}else l=t;
    });
    out.push(l);
  });
  return out;
}
/* Texto en una casilla: si no cabe, encoge la letra y, si aun así no cabe, lo corta con «…» */
function apPdfCabe(txt,font,tam,ancho,min){
  let t=apPdfTxt(txt).replace(/\n/g,' '),s=tam;
  while(s>(min||5.5)&&font.widthOfTextAtSize(t,s)>ancho)s-=.25;
  if(font.widthOfTextAtSize(t,s)>ancho){while(t.length>1&&font.widthOfTextAtSize(t+'…',s)>ancho)t=t.slice(0,-1);t+='…';}
  return{t,s};
}
/* Una foto → JPG derecho (según cómo se hizo la foto) y de tamaño razonable */
async function apFotoJpg(blob,max){
  const bm=await createImageBitmap(blob,{imageOrientation:'from-image'}),e=Math.min(1,(max||2000)/Math.max(bm.width,bm.height));
  const cv=document.createElement('canvas');cv.width=Math.max(1,Math.round(bm.width*e));cv.height=Math.max(1,Math.round(bm.height*e));
  const cx=cv.getContext('2d');cx.fillStyle='#fff';cx.fillRect(0,0,cv.width,cv.height);cx.drawImage(bm,0,0,cv.width,cv.height);
  return new Uint8Array(await(await new Promise(r=>cv.toBlob(r,'image/jpeg',.85))).arrayBuffer());
}
/* Pega un archivo (PDF o foto) al final de «doc», con una etiqueta arriba. Un PDF protegido se pega como imagen.
   Devuelve cuántas páginas ha añadido */
async function apPdfAnexar(doc,blob,tipo,etiqueta,font){
  const L=PDFLib,A4=[595.32,841.92],rot=apPdfTxt(etiqueta);
  const conFoto=async jpg=>{
    const im=await doc.embedJpg(jpg),pg=doc.addPage(A4),mx=36,sup=52,w=A4[0]-2*mx,h=A4[1]-sup-36,e=Math.min(w/im.width,h/im.height,1.5);
    pg.drawText(rot,{x:mx,y:A4[1]-34,size:9,font,color:L.rgb(.25,.25,.3)});
    pg.drawImage(im,{x:(A4[0]-im.width*e)/2,y:A4[1]-sup-im.height*e,width:im.width*e,height:im.height*e});
  };
  if(tipo!=='application/pdf'){await conFoto(await apFotoJpg(blob));return 1;}
  const buf=await blob.arrayBuffer();
  try{
    const o=await L.PDFDocument.load(buf.slice(0),{updateMetadata:false}),pgs=await doc.copyPages(o,o.getPageIndices());
    pgs.forEach((pg,i)=>{
      doc.addPage(pg);if(pg.getRotation().angle%360)return;
      const b=pg.getCropBox(),t=rot+(pgs.length>1?' · pág. '+(i+1)+' de '+pgs.length:''),s=7,w=font.widthOfTextAtSize(t,s);
      pg.drawRectangle({x:b.x+b.width-w-14,y:b.y+b.height-15,width:w+8,height:11,color:L.rgb(1,1,1),opacity:.85});
      pg.drawText(t,{x:b.x+b.width-w-10,y:b.y+b.height-12,size:s,font,color:L.rgb(.1,.3,.6)});
    });
    return pgs.length;
  }catch(e){
    /* protegido con contraseña de permisos, o con algo que pdf-lib no entiende: se dibuja y se pega como imagen */
    const lib=await apCargarPdf(),o=await lib.getDocument({data:new Uint8Array(buf)}).promise;
    for(let i=1;i<=o.numPages;i++){
      const p=await o.getPage(i),vp=p.getViewport({scale:2}),cv=document.createElement('canvas');cv.width=Math.round(vp.width);cv.height=Math.round(vp.height);
      await p.render({canvasContext:cv.getContext('2d'),viewport:vp}).promise;
      await conFoto(new Uint8Array(await(await new Promise(r=>cv.toBlob(r,'image/jpeg',.88))).arrayBuffer()));
    }
    return o.numPages;
  }
}
/* Casillas de firma digital vacías: al pulsarlas en Adobe Reader (o con AutoFirma) se firma en su sitio.
   campos: [{n, x, y, w, h}] */
function apPdfFirmaCampos(doc,pg,campos){
  const L=PDFLib,cx=doc.context,refs=campos.map(c=>cx.register(cx.obj({Type:'Annot',Subtype:'Widget',FT:'Sig',T:L.PDFString.of(c.n),F:4,Rect:[c.x,c.y,c.x+c.w,c.y+c.h],P:pg.ref})));
  const an=pg.node.Annots();if(an)refs.forEach(r=>an.push(r));else pg.node.set(L.PDFName.of('Annots'),cx.obj(refs));
  doc.catalog.set(L.PDFName.of('AcroForm'),cx.register(cx.obj({Fields:refs,SigFlags:1})));
}
/* Cuántas firmas digitales lleva un PDF (cada firma tiene su «ByteRange») */
function apPdfFirmas(buf){
  const t=new TextDecoder('latin1').decode(buf);return(t.match(/\/ByteRange\s*\[\s*\d+\s+\d+\s+\d+\s+\d+\s*\]/g)||[]).length;
}
/* ── LA HOJA DE GASTOS ── con las mismas casillas y en el mismo sitio que la plantilla de APLO («HOJA DE JUSTIFICACIÓN DE
   GASTOS»). Las medidas están tomadas sobre la plantilla (en una escala de 1.624 puntos de ancho).
   h: la hoja (src/pestanas/hojas.js) · anexos: [{blob, tipo, txt}]. Devuelve los bytes del PDF */
async function apHojaPdf(h,anexos){
  const L=await apCargarPdfLib(),doc=await L.PDFDocument.create(),pg=doc.addPage([595.32,841.92]);
  const fn=await doc.embedFont(L.StandardFonts.Helvetica),fb=await doc.embedFont(L.StandardFonts.HelveticaBold),fi=await doc.embedFont(L.StandardFonts.HelveticaBoldOblique);
  const K=595.32/1624,H=841.92,X=v=>v*K,Y=v=>H-v*K,neg=L.rgb(0,0,0),T=8;
  /* tx: texto con la base a la altura del centro «cy» · al: 'c' centrado en x, 'd' acaba en x */
  const tx=(t,x,cy,o)=>{o=o||{};const f=o.f||fn,r=apPdfCabe(t,f,o.s||T,o.w?X(o.w):9999),w=f.widthOfTextAtSize(r.t,r.s);
    pg.drawText(r.t,{x:X(x)-(o.al==='c'?w/2:o.al==='d'?w:0),y:Y(cy)-r.s*.35,size:r.s,font:f,color:neg});};
  const caja=(x1,y1,x2,y2,t,o)=>{pg.drawRectangle({x:X(x1),y:Y(y2),width:X(x2-x1),height:X(y2-y1),borderColor:neg,borderWidth:.7});
    if(t==null||t==='')return;const al=(o&&o.al)||'';tx(t,al==='c'?(x1+x2)/2:al==='d'?x2-12:x1+6,(y1+y2)/2,{w:x2-x1-16,al});};
  tx('HOJA DE JUSTIFICACIÓN DE GASTOS',806,192,{f:fi,s:8.6,al:'c'});
  try{const im=await doc.embedJpg(Uint8Array.from(atob(AP_LOGO),c=>c.charCodeAt(0)));pg.drawImage(im,{x:X(273),y:Y(416),width:X(252),height:X(126)+X(14)});}catch(_){}
  apPdfLineas(S.hgc.nom||AP_ORG_LARGO,fn,11.2,X(740)).slice(0,2).forEach((l,i)=>tx(l,952,290+i*38,{s:11.2,al:'c'}));
  String(S.hgc.cab||'').split('\n').filter(l=>l.trim()).slice(0,3).forEach((l,i)=>tx(l,575,396+i*26,{w:740}));
  tx('Nº referencia',1138,486,{f:fb,al:'d'});caja(1143,471,1240,502,h.num,{al:'c'});
  tx('D.:',240,547,{f:fb});caja(283,532,905,563,h.nom);
  tx('Viaje de',240,608,{f:fb});caja(331,593,905,624,h.de);tx('a',957,608,{f:fb});caja(1000,593,1335,624,h.a);
  tx('Fecha de salida',240,670,{f:fb});caja(427,654,714,685,FD(h.sal),{al:'c'});tx('Fecha de llegada',766,670,{f:fb});caja(952,654,1240,685,FD(h.lle),{al:'c'});
  tx('Objeto del gasto',240,730,{f:fb});caja(427,715,1240,746,h.obj);
  const t=apHgTot(h),eu=c=>c?N(c/100,2)+' €':'-      €';
  pg.drawRectangle({x:X(188),y:Y(1324),width:X(765),height:X(518),borderColor:neg,borderWidth:.7});
  tx('Desglose de gastos',240,822,{f:fb,s:8.8});tx('Locomoción por medios propios',240,882);tx('Euros',738,881,{al:'c'});
  caja(235,928,332,959,h.km?N(h.km,Number.isInteger(h.km)?0:1):'',{al:'c'});tx('kms',336,943);tx('x',399,943);caja(427,928,523,959,h.km?N(h.eurkm,2):'',{al:'c'});tx('€/km',527,943);tx('=',622,943);caja(666,928,810,959,eu(t.loc),{al:'d'});
  AP_HG_LIN.forEach(([k,n],i)=>{const y=1004+i*61;tx(n,240,y);caja(666,y-15,810,y+16,eu(t[k]),{al:'d'});});
  tx('Total gastos',240,1248,{f:fb});caja(666,1232,810,1263,N(t.tot/100,2)+' €',{al:'d'});
  if(anexos.length){
    const r='Se adjuntan '+anexos.length+(anexos.length===1?' justificante: ':' justificantes: ')+anexos.map((a,i)=>(i+1)+') '+a.txt).join('; ')+'.';
    let ls=apPdfLineas(r,fn,6.6,X(1100));if(ls.length>4){ls=ls.slice(0,4);ls[3]=ls[3].slice(0,-3)+'…';}
    ls.forEach((l,i)=>tx(l,188,1348+i*22,{s:6.6}));
  }
  tx('Observaciones',407,1460,{f:fb,al:'d'});pg.drawRectangle({x:X(427),y:Y(1720),width:X(861),height:X(275),borderColor:neg,borderWidth:.7});
  apPdfLineas(h.obs,fn,T,X(849)).slice(0,11).forEach((l,i)=>tx(l,432,1462+i*24));
  const[fy,fm,fd]=(h.f||'--').split('-');
  tx('En',527,1826);caja(570,1811,810,1841,h.loc,{al:'c'});tx('a',834,1826,{al:'c'});caja(857,1811,905,1841,fd?String(+fd):'',{al:'c'});tx('de',918,1826);
  caja(952,1811,1144,1841,fm?MESES[+fm-1].toUpperCase():'',{al:'c'});tx('de',1154,1826);caja(1192,1811,1288,1841,fy||'',{al:'c'});
  tx('Fdo. Solicitante',647,2008,{al:'c'});tx('Vº Bº Tesorería',1077,2008,{al:'c'});
  tx('*se adjuntarán a este documento todos aquellos recibos o facturas que justifiquen estos gastos',811,2216,{s:7.4,al:'c'});
  let n=0;for(const a of anexos){n++;await apPdfAnexar(doc,a.blob,a.tipo,'Hoja de gastos '+h.num+' · Anexo '+n+' de '+anexos.length+' · '+a.txt,fn);}
  apPdfFirmaCampos(doc,pg,[{n:'Solicitante',x:X(517),y:Y(1990),w:X(260),h:X(135)},{n:'VB Tesoreria',x:X(947),y:Y(1990),w:X(260),h:X(135)}]);
  doc.setTitle(apPdfTxt('Hoja de gastos '+h.num+(h.obj?' · '+h.obj:'')),{showInWindowTitleBar:true});doc.setAuthor(apPdfTxt(S.org||'APLO'));doc.setSubject('Hoja de justificación de gastos');doc.setCreator('Contabilidad APLO');
  return doc.save({useObjectStreams:false});
}
const AP_ORG_LARGO='Asociación Profesional de Personal con Licencia de Operación de Centrales Nucleares';
/* El logotipo de APLO (JPG de 360 × 180), el de la plantilla */
const AP_LOGO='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';
