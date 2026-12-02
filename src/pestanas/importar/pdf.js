/* IMPORTAR · LEER UN PDF DE MOVIMIENTOS
   pdf.js (3.11.174, el mismo que Portfolio Manager) da cada trozo de texto con su posición en la página. Con eso
   se rehace la tabla:
   1. Se pegan los trozos que se tocan («operaci» + «ó» + «n», «8.203,57» + «€») y se parten los que traen
      varios importes juntos («10.001,41 € 39.434,18 €»).
   2. Cabecera: la línea con nombres de columna conocidos (fecha + importe o entrada/salida). Si un nombre ocupa
      dos líneas («ENTRADA DE» / «DINERO») se juntan. Se busca en cada página; si una no la tiene, vale la anterior.
   3. Filas: cada fecha de la columna de fechas («27 nov 2026», «01 ene» + «2025», «01» + «may» + «2025», «03/11/2026») abre una fila.
      Cada trozo de texto va a la fila cuyo centro (el medio de su celda de fecha) tiene más cerca, siempre que no
      esté más lejos de ~0,6 filas (así el pie de página no se cuela). Sirve tanto si las celdas van alineadas arriba
      (Santander) como centradas en vertical (Trade Republic, con descripciones de varias líneas).
   4. Columnas: los importes van a la columna de números con la que más se solapan (sirve tanto si están alineados
      a la izquierda como a la derecha); el texto que cae encima del título de una sola columna, a esa columna; el
      resto, a la columna que empieza a su izquierda. Si el título de
      una columna va centrado y su texto empieza antes (Caja Almendralejo: «Concepto» está centrado y la descripción
      empieza justo detrás de la fecha), lo que queda a la derecha de las fechas pasa a la columna siguiente.
   5. Fecha valor: «F. valor: …» debajo de la fecha (Santander) pasa a su propia columna.
   6. Notas añadidas a mano sobre el PDF (anotaciones de texto, como las que puso la tesorería anterior en los
      extractos de 2022-2024: «Corona…», «Reunión FELO…», «Mod. 347»): no son texto del banco, así que pdf.js las
      da aparte. Cada nota se copia en todas las filas que tapa su recuadro (una nota alta como «Reuniones Madrid:
      hoja de gastos…» suele abarcar varios pagos) o, si no tapa ninguna, en la más cercana. Sale en la columna
      «Notas del PDF» (→ observaciones). Como se colocaron a ojo, conviene repasarlas.
   El resultado son filas de celdas, como las de un Excel, y sigue el mismo camino (apCabecera, apParsear…). */
const AP_PDFJS='3.11.174',AP_PDFJS_URL='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/'+AP_PDFJS+'/pdf.min.js',
  AP_PDFJS_WK='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/'+AP_PDFJS+'/pdf.worker.min.js';
let AP_PDF_P=null;
function apCargarPdf(){
  if(typeof pdfjsLib!=='undefined'){try{pdfjsLib.GlobalWorkerOptions.workerSrc=pdfjsLib.GlobalWorkerOptions.workerSrc||AP_PDFJS_WK;}catch(_){}return Promise.resolve(pdfjsLib);}
  if(AP_PDF_P)return AP_PDF_P;
  AP_PDF_P=new Promise((ok,ko)=>{
    const s=document.createElement('script');s.src=AP_PDFJS_URL;
    s.onload=()=>{if(typeof pdfjsLib!=='undefined'){try{pdfjsLib.GlobalWorkerOptions.workerSrc=AP_PDFJS_WK;}catch(_){}ok(pdfjsLib);}else{AP_PDF_P=null;ko(new Error('sin lector'));}};
    s.onerror=()=>{AP_PDF_P=null;ko(new Error('sin conexión'));};
    document.head.appendChild(s);
  });
  return AP_PDF_P;
}
/* Páginas → [{h, items:[{s,x,y,w,fs}], notas:[{s,x,w,y (centro),y0 (arriba),y1 (abajo)}]}] con y medida desde arriba */
async function apPdfPaginas(buf){
  let lib;
  try{lib=await apCargarPdf();}
  catch(e){throw new Error('Para leer PDF la app necesita conexión a internet (descarga el lector de PDF). Conéctate y vuelve a intentarlo.');}
  const doc=await lib.getDocument({data:new Uint8Array(buf)}).promise,pags=[];
  for(let i=1;i<=doc.numPages;i++){
    const pg=await doc.getPage(i),vp=pg.getViewport({scale:1}),tc=await pg.getTextContent();
    let an=[];try{an=await pg.getAnnotations();}catch(_){}
    const notas=an.filter(a=>/^(FreeText|Text)$/.test(a.subtype||'')).map(a=>{
      const s=String((a.contentsObj&&a.contentsObj.str)||a.contents||'').replace(/\s+/g,' ').trim(),[x0,y0,x1,y1]=a.rect||[0,0,0,0];
      return{s,x:Math.min(x0,x1),w:Math.abs(x1-x0),y:vp.height-(y0+y1)/2,y0:vp.height-Math.max(y0,y1),y1:vp.height-Math.min(y0,y1)};}).filter(n=>n.s);
    pags.push({h:vp.height,notas,items:tc.items.filter(t=>t.str&&t.str.trim()).map(t=>({s:t.str,x:t.transform[4],y:vp.height-t.transform[5],w:t.width||0,fs:Math.abs(t.transform[3])||Math.abs(t.transform[0])||8}))});
  }
  return pags;
}
const AP_PDF_PIE=/^(documento a fecha|p[aá]gina \d+ de \d+|para b[uú]squedas|creado en \d|trade republic bank gmbh|www\.traderepublic)/i;
const AP_PDF_NUM=/IMPORTE|SALDO|BALANCE|ENTRADA|SALIDA|DISPONIBLE|CARGO|ABONO|DEBE|HABER|CANTIDAD|INGRESO|PAGO/;
/* Junta los trozos de una misma línea que se tocan */
function apPdfPegar(items){
  const xs=items.slice().sort((a,b)=>a.y-b.y||a.x-b.x),out=[];
  xs.forEach(it=>{
    const p=out.length?out[out.length-1]:null;
    if(p&&Math.abs(p.y-it.y)<=1&&it.x-(p.x+p.w)<0.6&&it.x>=p.x){p.s+=it.s;p.w=it.x+it.w-p.x;p.fs=Math.max(p.fs,it.fs);}
    else out.push({...it});
  });
  return out.map(it=>({...it,s:it.s.replace(/\s+/g,' ').trim()})).filter(it=>it.s).flatMap(apPdfPartir);
}
/* Un trozo con varios importes seguidos («10.001,41 € 39.434,18 €») se parte en uno por importe, repartiendo
   el ancho según las letras, para que cada uno caiga en su columna */
function apPdfPartir(it){
  const ms=[...it.s.matchAll(/[-+−]?\d[\d.]*,\d{1,2}\s?€/g)];
  if(ms.length<2||it.s.replace(/[-+−]?\d[\d.]*,\d{1,2}\s?€/g,'').trim())return[it];
  const k=it.w/Math.max(1,it.s.length);
  return ms.map(m=>({...it,s:m[0],x:it.x+m.index*k,w:m[0].length*k}));
}
function apPdfCampo(nombre){
  const n=norm(nombre);
  const c=AP_CAMPOS.find(c=>c.nom.includes(n));
  return c?c.k:null;
}
/* Busca la cabecera de la tabla en una página: devuelve {cols:[{nom,x0,x1,num,k}], y1 (borde inferior)} o null */
function apPdfCabecera(items){
  const cand=items.filter(it=>apPdfCampo(it.s)==='f'||/^FECHA\b/.test(norm(it.s)));
  for(const f of cand){
    /* nombres en dos líneas: pueden subir (alineados abajo) o repartirse arriba y abajo (centrados) */
    const fila=items.filter(it=>it.y>=f.y-Math.max(4,f.fs*1.7)&&it.y<=f.y+Math.max(3,f.fs*0.9)).sort((a,b)=>a.x-b.x);
    const cols=[];
    fila.forEach(it=>{
      const c=cols.find(c=>Math.abs(c.x0-it.x)<2||(it.x<c.x1&&it.x+it.w>c.x0));
      if(c){c.partes.push(it);c.x0=Math.min(c.x0,it.x);c.x1=Math.max(c.x1,it.x+it.w);}
      else cols.push({partes:[it],x0:it.x,x1:it.x+it.w});
    });
    cols.forEach(c=>{c.nom=c.partes.sort((a,b)=>a.y-b.y).map(p=>p.s).join(' ');c.k=apPdfCampo(c.nom);c.num=AP_PDF_NUM.test(norm(c.nom));c.y1=Math.max(...c.partes.map(p=>p.y));delete c.partes;});
    const ks=cols.map(c=>c.k).filter(Boolean);
    if(cols.length>=3&&ks.includes('f')&&(ks.includes('imp')||ks.includes('cre')||ks.includes('deb')))
      return{cols:cols.sort((a,b)=>a.x0-b.x0),y1:Math.max(...cols.map(c=>c.y1))};
  }
  return null;
}
/* ¿Empieza aquí una fecha? «27 nov 2026», «01 ene», «03/11/2026», «3-11-26» */
function apPdfEsFecha(s){
  const n=norm(s);
  if(/^\d{1,2} \d{1,2}( \d{2,4})?$/.test(n)&&/^\d{1,2}[\/.-]\d{1,2}/.test(s.trim()))return true;
  const m=n.match(/^(\d{1,2}) (?:DE )?([A-Z]{3,10})(?: (?:DE )?\d{2,4})?$/);
  return!!(m&&AP_MESES_TXT[m[2]]&&+m[1]>=1&&+m[1]<=31);
}
function apPdfEsImporte(s){return/^[-+−]?\(?\s*\d{1,3}(?:[.\s]\d{3})*(?:,\d{1,2})?\s*\)?\s*(?:€|EUR)?\s*-?$|^[-+−]?\d+(?:[.,]\d{1,2})?\s*(?:€|EUR)?$/i.test(s.trim());}
/* Columna de texto de un trozo: la que empieza a su izquierda. Si el trozo se mete en la columna de texto
   siguiente («Transferencia Incoming transfer from…», tipo y descripción en un solo trozo), se parte por el
   espacio más cercano al comienzo de esa columna. Devuelve [[columna, trozo], …] */
function apPdfPartirCols(it,cols){
  const txt=cols.map((c,q)=>({c,q})).filter(x=>!x.c.num);
  let j=-1;txt.forEach(x=>{if(x.c.x0<=it.x+2)j=x.q;});
  if(j<0)j=txt.length?txt[0].q:0;
  const sig=txt.find(x=>x.q>j);
  if(!sig||it.x+it.w<=sig.c.x0+4||it.s.length<2)return[[j,it]];
  const k=it.w/it.s.length,ideal=(sig.c.x0-it.x)/k;
  let corte=-1;for(let i=0;i<it.s.length;i++)if(it.s[i]===' '&&(corte<0||Math.abs(i-ideal)<Math.abs(corte-ideal)))corte=i;
  if(corte<=0||Math.abs(corte-ideal)>4)return[[j,it]];
  const a={...it,s:it.s.slice(0,corte).trim(),w:corte*k},b={...it,s:it.s.slice(corte+1).trim(),x:it.x+(corte+1)*k,w:it.w-(corte+1)*k};
  return[[j,a],...apPdfPartirCols(b,cols)];
}
/* Texto de una celda: trozos en orden de lectura (por líneas) */
function apPdfTexto(its){
  const xs=its.slice().sort((a,b)=>a.y-b.y||a.x-b.x),lineas=[];
  xs.forEach(it=>{const l=lineas.find(l=>Math.abs(l.y-it.y)<=1.5);if(l)l.its.push(it);else lineas.push({y:it.y,its:[it]});});
  return lineas.sort((a,b)=>a.y-b.y).map(l=>l.its.sort((a,b)=>a.x-b.x).map(i=>i.s).join(' '));
}
/* Todas las páginas → {filas, iban, titular} */
function apPdfTabla(pags){
  let cab=null,iban='',paso=0,titular='';
  const filas=[];let hayFv=false,hayNotas=false;
  pags.forEach((pg,ip)=>{
    const items=apPdfPegar(pg.items);
    if(!iban&&ip<2)iban=apIban(items.filter(it=>it.y<pg.h*0.45).map(it=>it.s).join(' '));
    if(!titular&&ip===0){   // «Titular: Nombre Apellidos» en la cabecera (Santander y otros)
      const ti=items.find(it=>/^TITULAR(ES)?\b/.test(norm(it.s))&&it.y<pg.h*0.3);
      if(ti){titular=(ti.s.replace(/^titular(es)?\s*:?\s*/i,'')+' '+items.filter(it=>it!==ti&&Math.abs(it.y-ti.y)<=1.5&&it.x>ti.x).sort((a,b)=>a.x-b.x).map(it=>it.s).join(' ')).trim();}
    }
    const c=apPdfCabecera(items);
    if(c)cab=c;
    if(!cab)return;
    const desde=c?c.y1+1:0,cols=cab.cols,ic=cols.findIndex(k=>k.k==='f'),cf=cols[ic],cs=cols[ic+1];
    const cuerpo=items.filter(it=>it.y>desde&&!AP_PDF_PIE.test(it.s));
    /* anclas: fechas de la columna de fechas; si el día va solo en una línea y el mes debajo
       («01» / «may» / «2025», como hace Trade Republic con los meses cortos) también vale */
    const colF=cuerpo.filter(it=>{const cx=it.x+Math.min(it.w,20)/2;return cx>=cf.x0-4&&(!cs||cx<cs.x0-1);}).sort((a,b)=>a.y-b.y);
    const anclas=colF.filter((it,i)=>{
      if(apPdfEsFecha(it.s))return true;
      const sig=colF[i+1];
      return/^\d{1,2}$/.test(it.s)&&sig&&sig.y-it.y<=it.fs*1.6&&apPdfEsFecha(it.s+' '+sig.s);
    });
    if(!anclas.length)return;
    /* centro de cada fila: el medio de su celda de fecha (las demás celdas van centradas o alineadas arriba) */
    const centros=anclas.map((a,k)=>{
      const sig=k+1<anclas.length?anclas[k+1].y:Infinity;let fin=a.y;
      colF.forEach(it=>{if(it.y>=a.y&&it.y<sig&&it.y-fin<=a.fs*1.8)fin=it.y;});
      return(a.y+fin)/2;
    });
    const pasos=centros.slice(1).map((c,k)=>c-centros[k]).sort((x,y)=>x-y);
    if(pasos.length)paso=pasos[Math.floor(pasos.length/2)];
    const radio=Math.max(anclas[0].fs*1.2,(paso||anclas[0].fs*3.5)*0.62);
    /* cada trozo va a la fila cuyo centro tiene más cerca (si no está demasiado lejos: pie de página, notas…) */
    const porFila=anclas.map(()=>[]),filasPag=[];
    cuerpo.forEach(it=>{
      let k=0,d=Infinity;centros.forEach((c,q)=>{const dd=Math.abs(it.y-c);if(dd<d){d=dd;k=q;}});
      if(d<=radio)porFila[k].push(it);
    });
    /* borde derecho de las fechas: el texto que empieza más a la derecha no es de la fecha, sino de la columna siguiente */
    const fechaDer=Math.max(...anclas.map(a=>a.x+a.w)),sigTxt=cols.findIndex((c,q)=>q>ic&&!c.num);
    const txtCols=cols.map((c,q)=>({c,q})).filter(x=>!x.c.num);
    anclas.forEach((a,k)=>{
      const its=porFila[k];
      const celdas=cols.map(()=>[]);
      its.forEach(it=>{
        let j=-1;
        if(apPdfEsImporte(it.s)){
          let mejor=0;
          cols.forEach((c,q)=>{if(!c.num)return;const ov=Math.min(it.x+it.w,c.x1+6)-Math.max(it.x,c.x0-6);if(ov>mejor){mejor=ov;j=q;}});
        }
        if(j>=0){celdas[j].push(it);return;}
        /* texto que cae encima del título de una sola columna de texto: va a esa columna (sirve cuando los títulos
           van centrados y el texto empieza antes que su título, como la «Valoración» de algunos extractos) */
        const sobre=txtCols.filter(x=>Math.min(it.x+it.w,x.c.x1)-Math.max(it.x,x.c.x0)>Math.min(it.w,x.c.x1-x.c.x0)*0.3);
        if(sobre.length===1){celdas[sobre[0].q].push(it);return;}
        apPdfPartirCols(it,cols).forEach(([q,pz])=>{if(q===ic&&sigTxt>=0&&pz.x>fechaDer+3)q=sigTxt;celdas[q].push(pz);});
      });
      const fila=cols.map((c,q)=>{
        const ls=apPdfTexto(celdas[q]);
        if(q!==ic)return ls.join(' ').replace(/(\S)null\b/g,'$1');   // Trade Republic pega «null» a algunos comercios
        return ls.filter(l=>!/^F\.?\s*valor/i.test(l)).join(' ');
      });
      const fv=apPdfTexto(celdas[ic]).filter(l=>/^F\.?\s*valor/i.test(l)).map(l=>l.replace(/^F\.?\s*valor\s*:?\s*/i,'')).join(' ');
      if(fv)hayFv=true;
      fila.push(fv,'');
      filasPag.push(fila);
    });
    /* notas puestas a mano: a todas las filas que tapa su recuadro o, si no tapa ninguna, a la más cercana. Si tapa
       pagos e ingresos a la vez, solo a los pagos (estas notas explican en qué se gastó el dinero). */
    const qi=cols.findIndex(c=>c.k==='imp'),qd=cols.findIndex(c=>c.k==='deb');
    const esPago=f=>qi>=0?(apNumero(f[qi])||0)<0:qd>=0&&!!String(f[qd]).trim();
    const notasFila=anclas.map(()=>[]);
    (pg.notas||[]).forEach(n=>{
      if(n.y<=desde-2)return;
      let tapa=centros.map((c,q)=>q).filter(q=>centros[q]>=n.y0-3&&centros[q]<=n.y1+3);
      if(tapa.length>1&&tapa.some(q=>esPago(filasPag[q])))tapa=tapa.filter(q=>esPago(filasPag[q]));
      if(!tapa.length){let k=0,d=Infinity;centros.forEach((c,q)=>{const dd=Math.abs(n.y-c);if(dd<d){d=dd;k=q;}});if(d<=radio*2.5)tapa=[k];}
      tapa.forEach(q=>notasFila[q].push(n.s));if(tapa.length)hayNotas=true;
    });
    filasPag.forEach((f,k)=>{f[f.length-1]=notasFila[k].join(' · ');filas.push(f);});
  });
  if(!cab)return{filas:[],iban,titular};
  const nombres=cab.cols.map(c=>c.nom);
  const tieneFv=cab.cols.some(c=>c.k==='fv');
  return{filas:[[...nombres,hayFv&&!tieneFv?'F. valor':'',hayNotas?'Notas del PDF':''],...filas],iban,titular};
}
