/* LECTOR DE FACTURAS: saca de un PDF lo que hace falta para asociarlo a su pago y para el Modelo 347:
   quién la hace (el proveedor; o el cliente, si la factura es de la asociación) y su NIF, el tipo de documento, la
   fecha y el nº de la factura, el total, el IBAN donde se paga y el concepto.
   - El PDF se lee como FILAS (lo que está a la misma altura), partidas en TROZOS (lo separado por un hueco grande,
     p. ej. dos columnas). Las etiquetas («Total», «Fecha», «Nº factura»…) se buscan en la fila y el valor va en la
     misma fila o justo debajo (en la columna de la etiqueta).
   - Los NIF se comprueban con su letra o dígito de control (un DNI sin el 0 del principio, «1234567L», se completa:
     «01234567L»). El de la propia asociación (S.nif, o el que va junto a su nombre: se apunta solo la primera vez)
     no cuenta como proveedor.
   - Cuentas: un IBAN («ES12 3001 …») o un número de cuenta de 20 dígitos con sus dígitos de control bien (Caja
     Almendralejo da así algunas transferencias: «TRANSFERENCIA INT / A 3001…», sin «ES» delante) → IBAN.
   - ESCANEOS Y FOTOS (rev11): un PDF casi sin texto (un escaneo; a veces solo trae el texto de la firma digital) o una
     foto se leen con un lector de imágenes (OCR, Tesseract.js con el diccionario de español, de cdn.jsdelivr.net: unos
     6 MB que se descargan la primera vez y el navegador guarda). Cada palabra que reconoce, con su posición, entra en
     las mismas filas que el texto de un PDF. Dentro de claude.ai no se puede (no deja descargar el diccionario): se
     avisa y los datos se rellenan a mano en ✏️, donde la app propone el pago mientras se escribe. */
const AP_LEI=8;   // versión del lector: las facturas leídas con una anterior se pueden volver a leer (🔎)
const AP_DNI_LETRAS='TRWAGMYFPDXBNJZSQVHLCKE';
/* NIF, NIE o CIF válido y limpio («01234567L», «X1234567L», «B10123453»), o '' si no lo es */
function apNifValido(s){
  let t=String(s||'').toUpperCase().replace(/[\s.\-\/]/g,'');
  if(/^ES[0-9A-Z]{9}$/.test(t))t=t.slice(2);   // NIF intracomunitario («ESB12345678»)
  let m=t.match(/^(\d{7,8})([A-Z])$/);
  if(m){const n=m[1].padStart(8,'0');return+n>0&&AP_DNI_LETRAS[+n%23]===m[2]?n+m[2]:'';}
  m=t.match(/^([XYZ])(\d{7})([A-Z])$/);
  if(m)return AP_DNI_LETRAS[+('XYZ'.indexOf(m[1])+m[2])%23]===m[3]?t:'';
  m=t.match(/^([ABCDEFGHJNPQRSUVW])(\d{7})([0-9A-J])$/);
  if(m){
    let s2=0;for(let i=0;i<7;i++){const x=+m[2][i];if(i%2)s2+=x;else{const y=x*2;s2+=Math.floor(y/10)+y%10;}}
    const c=(10-s2%10)%10,L='JABCDEFGHI'[c];
    if(/[PQRSNW]/.test(m[1]))return m[3]===L?t:'';
    if(/[ABEH]/.test(m[1]))return m[3]===String(c)?t:'';
    return m[3]===String(c)||m[3]===L?t:'';
  }
  return'';
}
/* Número de cuenta de 20 dígitos (entidad, oficina, 2 dígitos de control, cuenta) → su IBAN, si los dígitos de
   control cuadran; si no, '' */
function apCccIban(ccc){
  if(!/^\d{20}$/.test(ccc))return'';
  const p=[1,2,4,8,5,10,9,7,3,6],dc=s=>{let t=0;for(let i=0;i<10;i++)t+=+s[i]*p[i];const r=11-t%11;return r===11?0:r===10?1:r;};
  if(dc('00'+ccc.slice(0,8))!==+ccc[8]||dc(ccc.slice(10))!==+ccc[9])return'';
  let r=0;for(const ch of ccc+'142800')r=(r*10+ +ch)%97;   // «ES» = 14 28 y «00»
  return'ES'+String(98-r).padStart(2,'0')+ccc;
}
/* Cuentas que aparecen en un texto, como IBAN y sin repetir */
function apCuentasEnTexto(txt){
  const T=String(txt||'').toUpperCase(),out=[];
  for(const m of T.matchAll(/\bES\s?\d{2}(?:\s?\d){20}\b/g)){const ib=m[0].replace(/\s+/g,'');if(!out.includes(ib))out.push(ib);}
  for(const m of T.matchAll(/(?<![\dA-Z])(\d{4})[ .\-]?(\d{4})[ .\-]?(\d{2})[ .\-]?(\d{10})(?!\d)/g)){const ib=apCccIban(m[1]+m[2]+m[3]+m[4]);if(ib&&!out.includes(ib))out.push(ib);}
  return out;
}
function apCuentaEnTexto(txt){return apCuentasEnTexto(txt)[0]||'';}
/* Texto de un campo del movimiento para los filtros: normalizado y, si trae un número de cuenta de 20 dígitos, con su
   IBAN añadido (así un filtro escrito con el IBAN encaja también con «A 3001…», los 20 dígitos sin «ES») */
function apNormCuentas(s){
  const n=norm(s);if(!/\d{20}/.test(n.replace(/ /g,'')))return n;
  const ex=apCuentasEnTexto(s).filter(ib=>!n.includes(ib));
  return ex.length?n+' '+ex.join(' '):n;
}
/* Las cuentas de la propia asociación (las de los extractos importados) */
function apCuentasPropias(){return new Set((S.lotes||[]).map(l=>l.iban).filter(Boolean));}

/* ── Leer un documento: PDF (su texto o, si es un escaneo, la imagen) o foto ── */
async function apDocLeer(buf,tipo){return tipo==='application/pdf'?apDocLeerPdf(buf):apDocLeerFoto(new Blob([buf],{type:tipo}));}
/* PDF: primeras 3 páginas → filas. Si es un escaneo (casi sin texto, o sin ningún importe), se lee la imagen de sus 2
   primeras páginas */
async function apDocLeerPdf(buf){
  let doc;
  try{
    const lib=await apCargarPdf(),pags=[];doc=await lib.getDocument({data:new Uint8Array(buf.slice(0))}).promise;
    for(let i=1;i<=Math.min(doc.numPages,3);i++){
      const pg=await doc.getPage(i),vp=pg.getViewport({scale:1}),tc=await pg.getTextContent();
      pags.push({h:vp.height,items:tc.items.filter(t=>t.str&&t.str.trim()).map(t=>({s:t.str,x:t.transform[4],y:vp.height-t.transform[5],w:t.width||0,fs:Math.abs(t.transform[3])||Math.abs(t.transform[0])||8}))});
    }
    /* escaneo: casi sin texto, o con algo de texto (la firma digital, un sello) pero ningún importe */
    const txt=pags.map(p=>p.items.map(t=>t.s).join(' ')).join(' '),letras=txt.replace(/\s/g,'').length;
    if(letras>=30&&(apDocImportes(txt).length||letras>=300))return apDocAnalizar(apDocFilas(pags));
  }catch(e){if(!doc)return apDocAnalizar('');}
  /* escaneo */
  try{
    const cvs=[];
    for(let i=1;i<=Math.min(doc.numPages,2);i++){
      const pg=await doc.getPage(i),v1=pg.getViewport({scale:1}),k=Math.min(300/72,3600/Math.max(v1.width,v1.height)),vp=pg.getViewport({scale:k});
      const cv=document.createElement('canvas');cv.width=Math.round(vp.width);cv.height=Math.round(vp.height);
      const cx=cv.getContext('2d');cx.fillStyle='#fff';cx.fillRect(0,0,cv.width,cv.height);
      await pg.render({canvasContext:cx,viewport:vp}).promise;
      cvs.push({cv,k,h:v1.height});
    }
    return await apDocOcr(cvs);
  }catch(e){return apDocSinOcr(e);}
}
/* Foto (JPG, PNG…): se lee con el lector de imágenes, a como mucho 3.000 píxeles de lado; las posiciones se pasan a la
   escala de una hoja A4 (595 puntos de ancho), la misma que usa el resto del lector */
async function apDocLeerFoto(blob){
  try{
    const bm=await createImageBitmap(blob),r=Math.min(1,3000/Math.max(bm.width,bm.height));
    const cv=document.createElement('canvas');cv.width=Math.round(bm.width*r);cv.height=Math.round(bm.height*r);
    const cx=cv.getContext('2d');cx.fillStyle='#fff';cx.fillRect(0,0,cv.width,cv.height);cx.drawImage(bm,0,0,cv.width,cv.height);
    const k=cv.width/595;
    return await apDocOcr([{cv,k,h:cv.height/k}]);
  }catch(e){return apDocSinOcr(e);}
}
function apDocSinOcr(e){const info=apDocAnalizar('');info.esc=1;info.ocrNo=String(e&&e.message||e||'no se ha podido leer');return info;}

/* ── Lector de imágenes (OCR) ── */
const AP_OCR_V='5.1.1',AP_OCR_JS='https://cdn.jsdelivr.net/npm/tesseract.js@'+AP_OCR_V+'/dist/',AP_OCR_CORE='https://cdn.jsdelivr.net/npm/tesseract.js-core@'+AP_OCR_V,
  AP_OCR_LANG='https://cdn.jsdelivr.net/npm/@tesseract.js-data/spa@1.0.0/4.0.0_best_int';
let AP_OCR_P=null,AP_OCR_W=null,AP_OCR_T=0,AP_OCR_NO='';   // AP_OCR_NO: por qué no se ha podido (en esta sesión)
const apConPlazo=(p,ms,msg)=>Promise.race([p,new Promise((_,ko)=>setTimeout(()=>ko(new Error(msg)),ms))]);
function apOcrCargar(){
  if(typeof Tesseract!=='undefined')return Promise.resolve(Tesseract);
  if(!AP_OCR_P)AP_OCR_P=apConPlazo(new Promise((ok,ko)=>{
    const sc=document.createElement('script');sc.src=AP_OCR_JS+'tesseract.min.js';
    sc.onload=()=>typeof Tesseract!=='undefined'?ok(Tesseract):ko(new Error('sin lector'));sc.onerror=()=>ko(new Error('sin internet'));
    document.head.appendChild(sc);
  }),45000,'no responde').catch(e=>{AP_OCR_P=null;throw e;});
  return AP_OCR_P;
}
async function apOcrTrabajador(){
  clearTimeout(AP_OCR_T);
  if(!AP_OCR_W){
    const T=await apOcrCargar();
    AP_OCR_W=apConPlazo(T.createWorker('spa',1,{workerPath:AP_OCR_JS+'worker.min.js',corePath:AP_OCR_CORE,langPath:AP_OCR_LANG}),120000,'no responde').catch(e=>{AP_OCR_W=null;throw e;});
  }
  return AP_OCR_W;
}
/* se cierra solo tras 2 minutos sin usarse (libera memoria) */
function apOcrDescansar(){clearTimeout(AP_OCR_T);AP_OCR_T=setTimeout(async()=>{const w=AP_OCR_W;AP_OCR_W=null;try{(await w).terminate();}catch(_){}},120000);}
/* Imágenes de las páginas [{cv, k (píxeles por punto), h (alto en puntos)}] → lo que se sabe del documento */
async function apDocOcr(cvs){
  toast('🔎 Es un escaneo: leyéndolo como imagen…'+(AP_OCR_W?'':' (la primera vez se descarga el lector, unos 6 MB)'),true,120000);
  let w;
  try{w=await apOcrTrabajador();}
  catch(e){AP_OCR_NO='no se ha podido cargar el lector de imágenes ('+(e&&e.message||e)+'): hace falta internet la primera vez y, dentro de claude.ai, no se puede; abre la app desde tu ordenador';throw new Error(AP_OCR_NO);}
  const pags=[];
  try{
    for(const p of cvs){
      const res=await apConPlazo(w.recognize(p.cv),120000,'tarda demasiado');
      pags.push({h:p.h,items:apOcrTrozos(res.data,p.k)});
    }
  }finally{apOcrDescansar();}
  const info=apDocAnalizar(apDocFilas(pags));info.esc=1;info.ocr=1;
  return info;
}
/* Palabras reconocidas → trozos como los de pdf.js: x e y (la línea base de su renglón) en puntos, ancho y tamaño de
   letra. Se quitan las rayas de las casillas («|», «[», «]») y lo que el lector no ve claro (confianza < 30) */
function apOcrTrozos(data,k){
  const out=[];
  (data.lines||[]).forEach(l=>{
    const bl=l.baseline||{},lb=l.bbox||{},fs=Math.max(4,Math.min(40,((lb.y1-lb.y0)||12)/k));
    (l.words||[]).forEach(wd=>{
      if((wd.confidence||0)<30)return;
      const t=String(wd.text||'').replace(/^[|\[\]{}_~—–=«»“”"']+|[|\[\]{}_~—–=«»“”"']+$/g,'').trim();
      if(!t||!/[0-9A-Za-zÁÉÍÓÚÑáéíóúñü€%]/.test(t))return;
      const b=wd.bbox,cx=(b.x0+b.x1)/2,y=bl.has_baseline&&bl.x1>bl.x0?bl.y0+(bl.y1-bl.y0)*(cx-bl.x0)/(bl.x1-bl.x0):b.y1;
      out.push({s:t,x:b.x0/k,y:y/k,w:(b.x1-b.x0)/k,fs});
    });
  });
  return out;
}
/* Trozos de texto con su posición → filas [{pg, y, fs, s (texto de la fila, con «   » entre trozos), segs:[{s,x0,x1,fs}]}] */
function apDocFilas(pags){
  const filas=[];
  pags.forEach((p,pg)=>{
    const its=p.items.slice().sort((a,b)=>a.y-b.y||a.x-b.x),rs=[];
    its.forEach(it=>{
      const r=rs.length?rs[rs.length-1]:null;
      if(r&&Math.abs(r.y-it.y)<=Math.max(2,Math.min(r.fs,it.fs)*0.45)){r.its.push(it);r.fs=Math.max(r.fs,it.fs);}
      else rs.push({y:it.y,fs:it.fs,its:[it]});
    });
    rs.forEach(r=>{
      const segs=[];
      r.its.sort((a,b)=>a.x-b.x).forEach(it=>{
        const s=segs.length?segs[segs.length-1]:null,hueco=s?it.x-s.x1:0;
        if(s&&hueco<=Math.max(r.fs*1.6,8)){s.s+=(hueco>r.fs*0.12&&!/\s$/.test(s.s)&&!/^\s/.test(it.s)?' ':'')+it.s;s.x1=Math.max(s.x1,it.x+it.w);s.fs=Math.max(s.fs,it.fs);}
        else segs.push({s:it.s,x0:it.x,x1:it.x+it.w,fs:it.fs});
      });
      segs.forEach(s=>{s.s=s.s.replace(/\s+/g,' ').trim();});
      const ok=segs.filter(s=>s.s);
      if(ok.length)filas.push({pg,y:r.y,fs:r.fs,segs:ok,s:ok.map(s=>s.s).join('   ')});
    });
  });
  return filas;
}
/* Importes de un texto, en céntimos y en orden: «4.000,00», «4000,00», «4000.00 €», «1,234.56», «150 €» (no los %) */
function apDocImportes(s){
  const out=[];
  for(const m of String(s).matchAll(/(?<![\d.,])(?:(\d{1,3}(?:\.\d{3})+|\d+),(\d{2})|(\d{1,3}(?:,\d{3})+|\d+)\.(\d{2})|(\d{1,3}(?:\.\d{3})+|\d+)(?=\s?(?:€|EUR\b)))(?![\d,]|\.\d)(?!\s?%)/gi)){
    const v=m[1]!=null?+(m[1].replace(/\./g,'')+m[2]):m[3]!=null?+(m[3].replace(/,/g,'')+m[4]):+(m[5].replace(/\./g,''))*100;
    if(v>0&&v<1e10)out.push({v,i:m.index});
  }
  return out;
}
/* Fechas de un texto («27/10/2026», «27.10.26», «2026-10-27», «27 de octubre de 2026», «27-oct-2026») */
function apDocFechasDe(s){
  const out=[],Y=+apHoy().slice(0,4),add=(f,i)=>{if(f&&+f.slice(0,4)>=2000&&+f.slice(0,4)<=Y+1&&!out.some(x=>x.f===f))out.push({f,i});};
  s=String(s);
  for(const m of s.matchAll(/(?<![\d.,\/])\d{1,2}[\/.\-]\d{1,2}[\/.\-](?:\d{4}|\d{2})(?![\d,]|\.\d)/g))add(apFecha(m[0]),m.index);
  for(const m of s.matchAll(/(?<!\d)\d{4}-\d{2}-\d{2}(?!\d)/g))add(apFecha(m[0]),m.index);
  for(const m of s.matchAll(/(?<!\d)(\d{1,2})(?:\s+de\s+|\s+|-)([a-záéíóúñ]{3,10})\.?(?:\s+de\s+|\s+del\s+|,\s*|\s+|-)(\d{4})(?!\d)/gi)){const n=norm(m[2]);if(AP_MESES_TXT[n])add(apFecha(m[1]+' '+n+' '+m[3]),m.index);}
  return out.sort((a,b)=>a.i-b.i).map(x=>x.f);
}
/* NIF válidos de un texto, en orden (apDocNifsPos: con su posición) */
function apDocNifsDe(s){return apDocNifsPos(s).map(x=>x.n);}
function apDocNifsPos(s){
  const T=String(s).toUpperCase(),out=[],add=(x,i)=>{const n=apNifValido(x);if(n&&!out.some(o=>o.n===n))out.push({n,i});};
  for(const m of T.matchAll(/(?<![A-Z0-9])(?:ES)?([ABCDEFGHJNPQRSUVW])[\s\-]?(\d{2}\.?\d{3}\.?\d{2})[\s.\-]?([0-9A-J])(?![A-Z0-9])/g))add(m[1]+m[2]+m[3],m.index);
  for(const m of T.matchAll(/(?<![A-Z0-9])([XYZ])[\s\-]?(\d{7})[\s\-]?([A-Z])(?![A-Z0-9])/g))add(m[1]+m[2]+m[3],m.index);
  for(const m of T.matchAll(/(?<![A-Z0-9.,])(\d{1,2}\.?\d{3}\.?\d{3})[\s\-]?([A-Z])(?![A-Z0-9])/g))add(m[1]+m[2],m.index);
  return out.sort((a,b)=>a.i-b.i);
}
/* Filas que hablan de la propia asociación (por su nombre) */
function apDocEsPropia(txt){
  const n=norm(txt),o=norm(S&&S.org||'');
  return /\bAPLO\b|\bA P LO\b|LICENCIA (DE )?OPERACION|PERSONAL CON LICENCIA/.test(n)||(o.length>=4&&o!=='APLO'&&n.includes(o));
}
const AP_DOC_DIREC=/^(C|CL|CALLE|AVDA|AV|AVENIDA|PLAZA|PZA|PL|PASEO|PS|PSO|CTRA|CARRETERA|CAMINO|URB|URBANIZACION|POLIGONO|POL|RONDA|TRAVESIA)\b.*\d|^\d{5}\b|^(TLF|TEL|TELF|TELEFONO|MOVIL|FAX|EMAIL|E MAIL|CORREO|WEB|WWW|HTTP)\b|@|^(CP|C P)\b/;
const AP_DOC_TITULO=/^(FACTURA|FACTURAS|FRA|INVOICE|TICKET|TIQUE|ALBARAN|PRESUPUESTO|RECIBO|JUSTIFICANTE|COMPROBANTE|PROFORMA|ABONO|RECTIFICATIVA|SIMPLIFICADA|ORIGINAL|COPIA|DUPLICADO|DE|SERVICIOS?|N|NO|NUM|NUMERO|FECHA|PAGINA|PAG|CLIENTE|DATOS|EMISOR|PROVEEDOR|DESTINATARIO|NIF|CIF|DNI|NIE|VAT|\d+| )+$/;
/* Analiza las filas (o un texto, una fila por línea) → lo que se sabe del documento */
function apDocAnalizar(entrada){
  const filas=Array.isArray(entrada)?entrada:String(entrada||'').split('\n').filter(s=>s.trim()).map((s,i)=>({pg:0,y:i*12,fs:10,segs:[{s:s.trim(),x0:0,x1:500,fs:10}],s:s.trim()}));
  const todo=filas.map(f=>f.s).join('\n'),N0=norm(todo);
  const info={lei:AP_LEI,esc:0,ocr:0,cl:'',hg:0,emi:'',nif:'',prop:'',tot:0,ff:'',nfac:'',iban:'',con:'',imps:[],fechas:[],nifs:[]};
  Object.defineProperty(info,'txt',{value:N0});   // el texto entero, solo para mirarlo al leer (no se guarda)
  if(!filas.length)return info;
  /* importes y fechas */
  const imps=new Set();filas.forEach(f=>apDocImportes(f.s).forEach(x=>imps.add(x.v)));
  info.imps=[...imps].sort((a,b)=>b-a).slice(0,20);
  filas.forEach(f=>apDocFechasDe(f.s).forEach(x=>{if(!info.fechas.includes(x))info.fechas.push(x);}));
  info.fechas=info.fechas.slice(0,10);
  /* tipo de documento */
  const jus=/\b(JUSTIFICANTE|COMPROBANTE)\b/.test(N0)&&/\b(ORDENANTE|BENEFICIARIO)\b/.test(N0);
  info.cl=jus?'jus':/\b(FACTURA|FRA|INVOICE)\b/.test(N0)?'fac':/\b(JUSTIFICANTE|COMPROBANTE|RECIBO|TICKET|TIQUE|ORDEN DE TRANSFERENCIA)\b/.test(N0)?'jus':'';
  /* HOJA DE GASTOS (la que rellena un miembro para que le devuelvan lo que adelantó: kilómetros, comidas, hotel…): es un
     justificante (no va al 347); quien la firma va en «D.:» o «Nombre:» y para qué, en «Objeto del gasto» o «Motivo» */
  const casillas=[/DESGLOSE DE GASTOS/,/TOTAL GASTOS/,/OBJETO DEL? (VIAJE|GASTO|DESPLAZAMIENTO)/,/LOCOMOCION/,/MANUTENCION/,/KILOMETRAJE|\bKMS?\b.*\bKM\b|€ ?KM\b/,/(FDO|FIRMA)( DEL?)? SOLICITANTE/,/FECHA DE (SALIDA|LLEGADA|REGRESO)/,/\bDIETAS?\b/].filter(re=>re.test(N0)).length;
  if(/\b(HOJA|NOTA|LIQUIDACION|RELACION|PARTE)( DE)?( JUSTIFICACION| LIQUIDACION)?( DE)? GASTOS\b|\bJUSTIFICANTE DE GASTOS\b/.test(N0)||casillas>=3){info.cl='jus';info.hg=1;}
  /* el valor de una etiqueta: en el trozo de la etiqueta (detrás de ella) y los de su derecha; si no hay, en la fila
     de debajo, en el trozo que cae bajo la etiqueta */
  const valor=(i,re,saca)=>{
    const f=filas[i],k=f.segs.findIndex(s=>re.test(norm(s.s)));if(k<0)return[];
    const s0=f.segs[k],n0=s0.s,mm=norm(n0).match(re),pos=mm?Math.min(n0.length,apDocPosTras(n0,mm.index+mm[0].length)):0;
    let r=saca([n0.slice(pos),...f.segs.slice(k+1).map(s=>s.s)].join('   '));
    if(r.length)return r;
    const g=filas[i+1];
    if(g&&g.pg===f.pg&&g.y-f.y<=Math.max(f.fs,g.fs)*2.8){const s=g.segs.filter(x=>x.x1>=s0.x0-25&&x.x0<=s0.x1+25);r=saca(s.map(x=>x.s).join('   '));}
    return r;
  };
  /* total: «Total a pagar», «Total factura», «Importe total»… mejor que un «Total» suelto; en un justificante, «Importe» */
  const cands=[];
  filas.forEach((f,i)=>{
    const n=norm(f.s);let p=0;
    if(/TOTAL (A PAGAR|FACTURA|GENERAL|DOCUMENTO|EUROS?|EUR|CON IVA|IVA INCLUIDO|IMPORTE)|IMPORTE TOTAL|TOTAL\s*$/.test(n))p=3;
    else if(/\bTOTAL\b/.test(n)&&!/SUBTOTAL|TOTAL (BASE|BRUTO|NETO|IVA|I V A|IMPUESTOS?|CUOTA|DTO|DESCUENTOS?|UNIDADES|LINEAS|ARTICULOS|KG|PESO|HORAS)/.test(n))p=2;
    else if(/\b(IMPORTE|A PAGAR|LIQUIDO)\b/.test(n)&&!/BASE|IVA|UNITARIO|PRECIO/.test(n))p=1;
    if(!p)return;
    const re=p===1?/\b(IMPORTE|A PAGAR|LIQUIDO)\b/:/\bTOTAL\b|IMPORTE TOTAL/;
    const vs=valor(i,re,t=>apDocImportes(t).map(x=>x.v));
    if(vs.length)cands.push({p,v:vs[vs.length-1]});
  });
  if(cands.length){const pm=Math.max(...cands.map(c=>c.p));info.tot=Math.max(...cands.filter(c=>c.p===pm).map(c=>c.v));}
  else if(info.imps.length){
    const xs=info.imps,sum=xs.find(c=>xs.some(a=>a!==c&&xs.some(b=>b!==a&&b!==c&&a+b===c)));   // base + IVA = total
    info.tot=sum||xs[0];
  }
  /* fecha de la factura */
  for(let i=0;i<filas.length&&!info.ff;i++){
    const n=norm(filas[i].s);
    if(!/\bFECHA\b/.test(n)||/VENCIM|PEDIDO|ALBARAN|ENTREGA|NACIM|CADUC|IMPRES|VALIDEZ|COBRO|DESDE|HASTA|PERIODO|LIMITE|ALTA\b/.test(n))continue;
    const fs=valor(i,/\bFECHA\b/,apDocFechasDe);if(fs.length)info.ff=fs[0];
  }
  if(!info.ff)info.ff=info.fechas[0]||'';
  /* nº de factura */
  for(const f of filas){
    const U=f.s.toUpperCase();
    for(const m of U.matchAll(/(?:N[ÚU]MERO\s+(?:DE\s+)?(?:LA\s+)?FACTURA|FACTURA\s+N[ÚU]MERO|N[ÚU]M\.?\s+(?:DE\s+)?FACTURA|N\s?[º°O]\.?\s*(?:DE\s+)?(?:LA\s+)?FACTURA|FACTURA\s+N\s?[º°O.]|FRA\.?\s*N\s?[º°O]\.?|N\s?[º°]\s*FRA\.?|INVOICE\s+(?:NO\.?|NUMBER|#))\s*[:#.]?\s*([A-Z0-9][A-Z0-9\/\-_.]{0,24})/g))
      if(/\d/.test(m[1])){info.nfac=m[1].replace(/[.\-\/]+$/,'');break;}
    if(info.nfac)break;
    const m=U.match(/^FACTURA(?:\s+(?:SIMPLIFICADA|RECTIFICATIVA))?\s*[:#]?\s*([A-Z]{0,4}[\-\/]?\d[A-Z0-9\/\-_.]{0,20})$/);
    if(m){info.nfac=m[1];break;}
  }
  if(!info.nfac&&info.cl==='fac')for(const f of filas){   // «Nº: T-889» suelto (tiques)
    const m=f.s.toUpperCase().match(/^N\s?[º°]\s*[:.]?\s*([A-Z0-9][A-Z0-9\/\-_.]{0,20})/);
    if(m&&/\d/.test(m[1])){info.nfac=m[1].replace(/[.\-\/]+$/,'');break;}
  }
  /* NIF: el de la asociación es el que va junto a su nombre (o S.nif); el otro es el del proveedor (o cliente) */
  const nifFila=[];filas.forEach((f,i)=>apDocNifsDe(f.s).forEach(n=>nifFila.push({n,i})));
  info.nifs=[...new Set(nifFila.map(x=>x.n))].slice(0,6);
  const propias=new Set(S&&S.nif?[S.nif]:[]);
  filas.forEach((f,i)=>{if(!apDocEsPropia(f.s))return;for(let j=i;j<=i+3&&j<filas.length;j++)if(filas[j].pg===f.pg)apDocNifsDe(filas[j].s).forEach(n=>{if(!info.prop)info.prop=n;propias.add(n);});});
  if(S&&S.nif&&info.nifs.includes(S.nif))info.prop=S.nif;
  const otro=nifFila.find(x=>!propias.has(x.n));
  if(info.cl!=='jus'&&otro){info.nif=otro.n;info.emi=apDocNombreJunto(filas,otro.i,otro.n);}
  if(info.hg){
    /* primero «D.:», «Don», «Solicitante»…; «Nombre» después y nunca «Nombre cliente» (el de un tique grapado a la hoja) */
    for(const lb of [/^(D|DA|DNA|DON|DONA|SOLICITANTE|INTERESADO|PERCEPTOR|BENEFICIARIO|EMPLEADO|TRABAJADOR)\b/,/^NOMBRE\b(?! (DEL )?CLIENTE)/])
    for(let i=0;i<filas.length&&!info.emi;i++)if(lb.test(norm(filas[i].s))){const v=valor(i,lb,t=>{const x=t.split('   ').map(apDocLimpiaNombre).find(Boolean);return x&&!apDocEsPropia(x)?[x]:[];});if(v.length)info.emi=v[0];}   // el nombre puede ir en otra casilla
    const lo=/\b(OBJETO|MOTIVO|FINALIDAD)( DEL (GASTO|VIAJE|DESPLAZAMIENTO))?\b/;let obj='';
    for(let i=0;i<filas.length&&!obj;i++)if(lo.test(norm(filas[i].s))){const v=valor(i,lo,t=>{const x=t.split('   ').map(apDocLimpiaCon).find(x=>/[A-Za-zÁÉÍÓÚÑáéíóúñ]{3}/.test(x));return x?[x]:[];});if(v.length)obj=v[0];}
    info.con='Hoja de gastos'+(obj?' · '+obj:'');   // «HOJA GASTOS» lo lee el filtro de serie de las hojas de gastos
  }
  if(!info.emi){
    const lb=info.cl==='jus'?/\b(BENEFICIARIO|DESTINATARIO|A FAVOR DE)\b/:/\b(EMISOR|PROVEEDOR|RAZON SOCIAL)\b/;
    for(let i=0;i<filas.length&&!info.emi;i++)if(lb.test(norm(filas[i].s))){const v=valor(i,lb,t=>{const x=apDocLimpiaNombre(t.split('   ')[0]);return x?[x]:[];});if(v.length)info.emi=v[0];}
  }
  if(!info.emi&&info.cl!=='jus'){   // sin NIF: lo más grande de arriba de la primera página
    const arriba=filas.filter(f=>f.pg===0).slice(0,12).flatMap(f=>f.segs.map(s=>({s,f}))).filter(x=>apDocLimpiaNombre(x.s.s)&&!apDocEsPropia(x.s.s));
    if(arriba.length){const mx=Math.max(...arriba.map(x=>x.s.fs));const x=arriba.find(x=>x.s.fs===mx);if(mx>=Math.min(...arriba.map(x=>x.s.fs))*1.15)info.emi=apDocLimpiaNombre(x.s.s);}
  }
  /* IBAN donde se paga (no los de la asociación) */
  const mias=apCuentasPropias();info.iban=apCuentasEnTexto(todo).find(ib=>!mias.has(ib))||'';
  /* concepto: la primera línea de detalle (bajo «Concepto», «Descripción», «Detalle»…) o «Concepto: …» */
  for(let i=0;i<filas.length&&!info.con;i++){
    const n=norm(filas[i].s);
    if(/^(CONCEPTO|DESCRIPCION|DETALLE)\b/.test(n)&&filas[i].segs.length===1&&!/^(CONCEPTO|DESCRIPCION|DETALLE)( DE LA FACTURA)?$/.test(n)){info.con=apDocLimpiaCon(filas[i].s.replace(/^\s*(concepto|descripci[oó]n|detalle)\s*[:.\-]?\s*/i,''));break;}
    if(/\b(CONCEPTO|DESCRIPCION|DETALLE|ARTICULO|SERVICIO)\b/.test(n)&&!apDocImportes(filas[i].s).length){
      for(let j=i+1;j<filas.length&&j<=i+3;j++){const g=filas[j];if(apDocImportes(g.s).length&&g.segs.length>1){info.con=apDocLimpiaCon(g.segs[0].s);break;}}
    }
  }
  if(!info.con)for(const f of filas){   // si no: la primera fila con un texto y, detrás, un importe
    const im=apDocImportes(f.s);if(!im.length||apDocEsPropia(f.s))continue;
    const t=f.s.slice(0,im[0].i).replace(/[\d.,€%]+\s*[A-Z]{0,2}\s*$/i,'').replace(/[\s.·:\-_]+$/,'').trim(),n=norm(t);
    if(n.length<3||!/[A-Z]{3}/.test(n)||/^(TOTAL|SUBTOTAL|BASE|IVA|I V A|IMPORTE|CUOTA|TIPO|PRECIO|CANTIDAD|UNIDADES|RETENCION|IRPF|DESCUENTO|DTO|RECARGO|FORMA|FECHA|SALDO|PAGO|N|NO|NUM|FACTURA|CIF|NIF|DNI|VAT|TEL|TLF)\b/.test(n)||apDocFechasDe(t).length)continue;
    info.con=apDocLimpiaCon(t.split('   ')[0]);break;
  }
  return info;
}
/* Posición en el texto original que corresponde a una posición del texto normalizado (para cortar detrás de la etiqueta) */
function apDocPosTras(s,k){let n=0;for(let i=0;i<s.length;i++){if(norm(s.slice(0,i+1)).length>=k){n=i+1;break;}n=i+1;}return n;}
function apDocLimpiaNombre(s){
  let t=String(s||'').replace(/^[\s:.\-–]+/,'').replace(/^\s*(emisor|proveedor|raz[oó]n social|beneficiario|destinatario|a favor de|nombre)\s*[:.\-]?\s*/i,'').replace(/\b(N\.?I\.?F|C\.?I\.?F|D\.?N\.?I|NIE|VAT)\b\s*[:.]?.*$/i,'').replace(/[\s,;:·\-–]+$/,'').trim();
  const n=norm(t);
  if(!n||n.length<3||AP_DOC_TITULO.test(n)||AP_DOC_DIREC.test(n)||/^\d|^[\d\s.,€%\/-]+$/.test(t)||!/[A-Z]{2}/.test(n))return'';
  return t.slice(0,60);
}
function apDocLimpiaCon(s){return String(s||'').replace(/\s+/g,' ').trim().slice(0,80);}
/* Nombre junto a un NIF: lo que va delante en su misma fila («EMBUTIDOS PLAZA SL · CIF B…») o, si no, el trozo de
   encima (en la misma columna, hasta 8 líneas más arriba) que parece un nombre, prefiriendo la letra más grande */
function apDocNombreJunto(filas,i,nif){
  const f=filas[i];
  const seg=f.segs.find(s=>apDocNifsDe(s.s).includes(nif))||f.segs[0];
  const U=seg.s.toUpperCase(),kl=U.search(/\b(?:N\.?\s?I\.?\s?F|C\.?\s?I\.?\s?F|D\.?\s?N\.?\s?I|NIE|VAT|TAX\s?ID)\b/),kn=(apDocNifsPos(seg.s).find(x=>x.n===nif)||{i:-1}).i;
  const k=[kl,kn].filter(x=>x>0).reduce((a,b)=>Math.min(a,b),Infinity),delante=k<Infinity&&kl!==0&&kn!==0?apDocLimpiaNombre(seg.s.slice(0,k)):'';
  if(delante)return delante;
  const cand=[];
  for(let j=i-1;j>=0&&j>=i-8;j--){
    const g=filas[j];if(g.pg!==f.pg||f.y-g.y>130)break;
    g.segs.forEach(s=>{
      if(s.x1<seg.x0-60||s.x0>seg.x1+80)return;
      const n=apDocLimpiaNombre(s.s);if(!n||apDocEsPropia(s.s))return;
      cand.push({n,sc:s.fs*2-(f.y-g.y)/25+(j===i-1?1:0)});
    });
  }
  cand.sort((a,b)=>b.sc-a.sc);
  return cand.length?cand[0].n:'';
}
