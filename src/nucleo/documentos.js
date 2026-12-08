/* DOCUMENTOS (facturas y justificantes): dónde se guardan los PDF, qué se lee de ellos y cómo se empaquetan.
   S.docs = [{id, nom (nombre del archivo), tipo, tam (bytes), num (nº de justificante «2026-001»), f (fecha), movs:[ids
   de los pagos a los que corresponde], nota, h (huella del archivo, para no guardarlo dos veces), imps:[importes del
   PDF en céntimos], fechas:[…], nifs:[…], alta, a (id en el almacén de claude.ai) y/o loc (1 = en este navegador)}]
   El archivo NO va dentro de S (ni en la copia 💾): se guarda aparte.
   · En la app de claude.ai, en el almacén de archivos del artefacto (capacidad «assets»): dura aunque se borre el
     navegador y se ve desde cualquier ordenador.
   · Abriendo el archivo HTML suelto (o si ese almacén no está), en el IndexedDB de este navegador.
   · Y si hay una CARPETA DE LA TESORERÍA conectada (src/nucleo/carpeta.js), además en ella, ordenada en subcarpetas.
   «📦 Descargar todas (ZIP)» las empaqueta ordenadas por año y número, con una lista (facturas_aplo.json) que sirve
   para recuperarlas con «📂 Recuperar de un ZIP». Nunca se borra un archivo guardado sin que el usuario lo pida
   (🧹 Liberar espacio), así Deshacer no deja facturas sin su PDF. */
const AP_DOC_TIPOS={pdf:'application/pdf',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',gif:'image/gif',webp:'image/webp'};
function apDocTipo(f){
  const t=String(f.type||'').toLowerCase(),x=(String(f.name||'').toLowerCase().match(/\.([a-z0-9]+)$/)||[])[1];
  if(Object.values(AP_DOC_TIPOS).includes(t))return t;
  return AP_DOC_TIPOS[x]||'';
}
function apDocExt(d){return(Object.entries(AP_DOC_TIPOS).find(([,t])=>t===d.tipo)||['pdf'])[0].replace('jpeg','jpg');}
/* ── Almacenes ── */
let AP_ASSETS_P=null;
function apAssets(){
  if(!AP_ASSETS_P)AP_ASSETS_P=window.claude&&typeof window.claude.use==='function'?Promise.resolve().then(()=>window.claude.use('assets')).catch(()=>null):Promise.resolve(null);
  return AP_ASSETS_P;
}
function apIdbDocs(){
  return new Promise((res,rej)=>{
    try{const q=indexedDB.open('ap_docs',1);q.onupgradeneeded=()=>q.result.createObjectStore('f');q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error);}
    catch(e){rej(e);}
  });
}
async function apIdb(modo,fn){
  const db=await apIdbDocs();
  return new Promise((res,rej)=>{const t=db.transaction('f',modo),q=fn(t.objectStore('f'));t.oncomplete=()=>res(q&&q.result);t.onerror=()=>rej(t.error);t.onabort=()=>rej(t.error);});
}
/* Guarda el archivo de un documento: primero en claude.ai; si no se puede, en este navegador; y además en la carpeta
   de la tesorería, si está conectada. Devuelve 'nube' o 'local' */
async function apDocGuardarArchivo(d,buf){
  let donde='local';
  const as=await apAssets();
  if(as&&d.tipo){
    try{const r=await as.upload(new Blob([buf],{type:d.tipo}),{type:d.tipo});d.a=r.id;donde='nube';}
    catch(e){console.warn('No se pudo guardar en claude.ai:',e&&e.code);}
  }
  if(donde==='local'){await apIdb('readwrite',st=>st.put({t:d.tipo,b:buf.slice(0)},d.id));d.loc=1;}
  if(AP_CAR.ok){try{await apCarEscribir(apDocRutaCarpeta(d),buf.slice(0));}catch(e){console.warn('No se pudo guardar en la carpeta:',e);}}
  return donde;
}
/* El archivo de un documento (Blob) o null: del navegador o de claude.ai y, si no, de la carpeta de la tesorería */
async function apDocArchivo(d){return(await apDocArchivoGuardado(d))||(await apCarArchivoDoc(d));}
async function apDocArchivoGuardado(d){
  if(d.loc){try{const r=await apIdb('readonly',st=>st.get(d.id));if(r&&r.b)return new Blob([r.b],{type:r.t||d.tipo});}catch(_){}}
  if(d.a){try{const r=await fetch('/_blob/'+d.a);if(r.ok)return await r.blob();}catch(_){}}
  return null;
}
/* Huella del archivo (para reconocer el mismo PDF aunque tenga otro nombre) */
async function apHuella(buf){
  try{const h=await crypto.subtle.digest('SHA-256',buf);return[...new Uint8Array(h)].slice(0,16).map(b=>b.toString(16).padStart(2,'0')).join('');}
  catch(_){let x=0;const u=new Uint8Array(buf);for(let i=0;i<u.length;i+=97)x=(x*31+u[i])>>>0;return'n'+u.length+'-'+x.toString(16);}
}
/* ── Lo que se lee del PDF: importes, fechas y NIF (para proponer el pago y el NIF del tercero) ── */
async function apDocLeerPdf(buf){
  try{
    const lib=await apCargarPdf(),doc=await lib.getDocument({data:new Uint8Array(buf.slice(0))}).promise;let t='';
    for(let i=1;i<=Math.min(doc.numPages,3);i++){const pg=await doc.getPage(i),tc=await pg.getTextContent();t+=tc.items.map(x=>x.str).join(' ')+'\n';}
    return apDocAnalizar(t);
  }catch(e){return{imps:[],fechas:[],nifs:[]};}
}
function apDocAnalizar(t){
  const imps=new Set(),fechas=[],nifs=new Set(),Y=+apHoy().slice(0,4);
  for(const m of String(t).matchAll(/(?<![\d.,])(\d{1,3}(?:\.\d{3})+|\d+),(\d{2})(?![\d,])/g)){const v=Math.round(+(m[1].replace(/\./g,'')+'.'+m[2])*100);if(v>0&&v<1e8)imps.add(v);}
  for(const m of String(t).matchAll(/(?<!\d)\d{1,2}[\/.-]\d{1,2}[\/.-](?:\d{4}|\d{2})(?!\d)/g)){const f=apFecha(m[0]);if(f&&+f.slice(0,4)>=2000&&+f.slice(0,4)<=Y+1&&!fechas.includes(f))fechas.push(f);}
  const T=String(t).toUpperCase();
  for(const m of T.matchAll(/\b([A-HJ-NP-SUVW])[-\s]?(\d{7}[0-9A-J])\b/g))nifs.add(m[1]+m[2]);
  for(const m of T.matchAll(/\b(\d{8})[-\s]?([A-HJ-NP-TV-Z])\b/g))nifs.add(m[1]+m[2]);
  for(const m of T.matchAll(/\b([XYZ])[-\s]?(\d{7})[-\s]?([A-Z])\b/g))nifs.add(m[1]+m[2]+m[3]);
  return{imps:[...imps].sort((a,b)=>b-a).slice(0,20),fechas:fechas.slice(0,10),nifs:[...nifs].slice(0,6)};
}
/* ── Añadir documentos ──
   files: lista de File · movId: si se adjunta desde un pago, se asocia a él.
   Un archivo que ya estaba (misma huella) no se repite; si su PDF faltaba en este navegador, se recupera. */
function apDocNum(y){
  const nn=S.docs.filter(d=>String(d.num).startsWith(y+'-')).map(d=>+String(d.num).slice(5)||0);
  return y+'-'+String((nn.length?Math.max(...nn):0)+1).padStart(3,'0');
}
async function apDocsAnadir(files,movId){
  const r={nuevos:[],repetidos:0,recuperados:0,errores:[],nube:0,local:0};
  for(const f of[...files]){
    const tipo=apDocTipo(f);
    if(!tipo){r.errores.push(f.name+': solo PDF o fotos (JPG, PNG)');continue;}
    try{
      const buf=await f.arrayBuffer(),h=await apHuella(buf),ya=S.docs.find(d=>d.h===h);
      if(ya){
        if(!(await apDocArchivo(ya))){r[await apDocGuardarArchivo(ya,buf)]++;r.recuperados++;}else r.repetidos++;
        if(movId&&!ya.movs.includes(movId))ya.movs.push(movId);
        continue;
      }
      const info=tipo==='application/pdf'?await apDocLeerPdf(buf):{imps:[],fechas:[],nifs:[]},m=movId?apMov(movId):null;
      const fd=m?m.f:(info.fechas[0]||apHoy());
      const d={id:apId('d'),nom:String(f.name||'documento').slice(0,120),tipo,tam:buf.byteLength,num:apDocNum(fd.slice(0,4)),f:fd,movs:m?[m.id]:[],nota:'',h,
        imps:info.imps,fechas:info.fechas,nifs:info.nifs,alta:apAhora()};
      r[await apDocGuardarArchivo(d,buf)]++;
      S.docs.push(d);r.nuevos.push(d);
    }catch(e){r.errores.push(f.name+': '+(e&&e.message||'no se pudo guardar'));}
  }
  if(r.nuevos.length||r.recuperados||movId)stor();
  return r;
}
/* ── Documentos y pagos ── */
function apDocsPorMov(){const mp=new Map();S.docs.forEach(d=>d.movs.forEach(id=>{if(!mp.has(id))mp.set(id,[]);mp.get(id).push(d);}));return mp;}
/* Pagos que deberían tener factura o justificante: cargos de partidas de gasto, salvo los gastos bancarios (los
   justifica el propio extracto) y los marcados «no lleva justificante» (m.nj) */
function apNecesitaJust(m){if(!(m.imp<0)||m.nj||apTipoMov(m)!=='g')return false;const p=apParDe(m.cat);return!(p&&p.id==='banco');}
/* Año de un documento: el de su pago (si tiene) o su fecha */
function apDocAnio(d){const m=d.movs.map(apMov).find(Boolean);return(m?m.f:d.f||'').slice(0,4);}
/* Pagos candidatos para un documento: el importe del PDF y la cercanía de fechas puntúan */
function apDocCandidatos(d,max){
  const usados=apDocsPorMov(),ts=(d.fechas&&d.fechas.length?d.fechas:[d.f]).filter(Boolean).map(x=>Date.parse(x+'T12:00:00Z'));
  const imps=new Set(d.imps||[]);
  return S.movs.filter(m=>!d.movs.includes(m.id)).map(m=>{
    const imp=imps.has(Math.abs(cents(m.imp))),t=Date.parse(m.f+'T12:00:00Z'),dias=ts.length?Math.min(...ts.map(x=>Math.abs(t-x)/864e5)):999;
    return{m,imp,dias,sc:(imp?100:0)+Math.max(0,60-dias)/2+(m.imp<0?5:0)-(usados.has(m.id)?15:0)};
  }).filter(x=>x.imp||x.dias<=31).sort((a,b)=>b.sc-a.sc||(a.m.f<b.m.f?1:-1)).slice(0,max||8);
}
/* Sugerencia clara para un documento sin pago: el importe coincide y no hay otro candidato parecido */
function apDocSugerencia(d){
  if(d.movs.length)return null;
  const c=apDocCandidatos(d,2);
  return c.length&&c[0].imp&&c[0].dias<=90&&(!c[1]||!c[1].imp||c[0].sc-c[1].sc>=10)?c[0].m:null;
}
/* ── Descargar un archivo: en claude.ai con la capacidad «downloads»; abriendo el HTML suelto, como una descarga normal ── */
async function apDescargar(nombre,data){
  if(window.claude&&typeof window.claude.use==='function'){
    let dl=null;try{dl=await window.claude.use('downloads');}catch(_){}
    if(dl){try{await dl.save({filename:nombre,data});return true;}catch(e){if(e&&e.code==='declined')return false;toast('No se pudo descargar «'+nombre+'»',false);return false;}}
  }
  try{
    const a=document.createElement('a');a.href=URL.createObjectURL(data instanceof Blob?data:new Blob([data]));a.download=nombre;
    document.body.appendChild(a);a.click();document.body.removeChild(a);setTimeout(()=>URL.revokeObjectURL(a.href),8000);return true;
  }catch(e){toast('No se pudo descargar «'+nombre+'»',false);return false;}
}
/* Nombre ordenado de un documento: «2026/Viajes y representación/2026-003 HOTEL ATOCHA 142,50 €.pdf» (con
   S.carOrden 'a', sin la partida). Quién: el nombre del tercero; si es solo una cuenta sin nombre, la nota, el
   concepto del pago o, por último, el nombre del archivo. Lo usan el ZIP y la carpeta de la tesorería. */
function apDocCarpeta(d){
  const y=apDocAnio(d)||'Sin fecha';if(S.carOrden==='a')return y;
  const m=d.movs.map(apMov).find(Boolean),p=m?apParDe(m.cat):null;
  return y+'/'+apNomArchivo(!m?'Sin asociar':p?p.n:'Sin clasificar');
}
function apDocNombreZip(d){
  const mp=apTerMapa(),m=d.movs.map(apMov).find(Boolean),t=m?apTercero(m,mp):null,c=m&&apCat(m.cat);
  const quien=(t&&t.n&&!/^Cuenta ES/.test(t.n)&&t.k!=='§BANCO'?t.n:d.nota||(c?c.n:'')||String(d.nom).replace(/\.[a-z0-9]+$/i,'')).slice(0,50);
  const imp=m?' '+N(Math.abs(m.imp),2)+' €':'';
  return apDocCarpeta(d)+'/'+apNomArchivo(d.num+' '+quien+imp)+'.'+apDocExt(d);
}
/* ── ZIP (sin comprimir: los PDF ya van comprimidos) ── */
let AP_CRC=null;
function apCrc32(u8){
  if(!AP_CRC){AP_CRC=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;AP_CRC[n]=c>>>0;}}
  let c=0xFFFFFFFF;for(let i=0;i<u8.length;i++)c=AP_CRC[(c^u8[i])&255]^(c>>>8);return(c^0xFFFFFFFF)>>>0;
}
function apZip(archivos){
  const enc=new TextEncoder(),partes=[],central=[],ahora=new Date();let off=0;
  const t=((ahora.getHours()<<11)|(ahora.getMinutes()<<5)|(ahora.getSeconds()>>1))&0xFFFF,f=(((ahora.getFullYear()-1980)<<9)|((ahora.getMonth()+1)<<5)|ahora.getDate())&0xFFFF;
  archivos.forEach(a=>{
    const nb=enc.encode(a.nombre),crc=apCrc32(a.datos),n=a.datos.length;
    const lh=new DataView(new ArrayBuffer(30));
    [[0,0x04034b50,4],[4,20,2],[6,0x0800,2],[8,0,2],[10,t,2],[12,f,2],[14,crc,4],[18,n,4],[22,n,4],[26,nb.length,2],[28,0,2]].forEach(([o,v,s])=>s===4?lh.setUint32(o,v,true):lh.setUint16(o,v,true));
    partes.push(new Uint8Array(lh.buffer),nb,a.datos);
    const ch=new DataView(new ArrayBuffer(46));
    [[0,0x02014b50,4],[4,20,2],[6,20,2],[8,0x0800,2],[10,0,2],[12,t,2],[14,f,2],[16,crc,4],[20,n,4],[24,n,4],[28,nb.length,2],[30,0,2],[32,0,2],[34,0,2],[36,0,2],[38,0,4],[42,off,4]].forEach(([o,v,s])=>s===4?ch.setUint32(o,v,true):ch.setUint16(o,v,true));
    central.push(new Uint8Array(ch.buffer),nb);
    off+=30+nb.length+n;
  });
  const cd=central.reduce((s,p)=>s+p.length,0),eo=new DataView(new ArrayBuffer(22));
  eo.setUint32(0,0x06054b50,true);eo.setUint16(8,archivos.length,true);eo.setUint16(10,archivos.length,true);eo.setUint32(12,cd,true);eo.setUint32(16,off,true);
  return new Blob([...partes,...central,new Uint8Array(eo.buffer)],{type:'application/zip'});
}
/* Lee un ZIP (también los hechos con otros programas, si el navegador sabe descomprimir) → [{nombre, datos}] */
async function apUnzip(buf){
  const u=new Uint8Array(buf),dv=new DataView(buf);let e=-1;
  for(let i=u.length-22;i>=Math.max(0,u.length-65557);i--)if(dv.getUint32(i,true)===0x06054b50){e=i;break;}
  if(e<0)throw new Error('no es un archivo ZIP');
  const n=dv.getUint16(e+10,true),dec=new TextDecoder(),out=[];let p=dv.getUint32(e+16,true);
  for(let k=0;k<n;k++){
    if(dv.getUint32(p,true)!==0x02014b50)throw new Error('el ZIP está dañado');
    const met=dv.getUint16(p+10,true),cs=dv.getUint32(p+20,true),nl=dv.getUint16(p+28,true),xl=dv.getUint16(p+30,true),cl=dv.getUint16(p+32,true),lo=dv.getUint32(p+42,true);
    const nombre=dec.decode(u.subarray(p+46,p+46+nl));p+=46+nl+xl+cl;
    if(nombre.endsWith('/'))continue;
    const ini=lo+30+dv.getUint16(lo+26,true)+dv.getUint16(lo+28,true),comp=u.subarray(ini,ini+cs);
    let datos=null;
    if(met===0)datos=comp.slice();
    else if(met===8&&typeof DecompressionStream==='function')datos=new Uint8Array(await new Response(new Blob([comp]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
    if(datos)out.push({nombre,datos});
  }
  return out;
}
