/* DOCUMENTOS (facturas y justificantes): dónde se guardan los PDF, qué se lee de ellos y cómo se empaquetan.
   S.docs = [{id, nom (nombre del archivo), tipo, tam (bytes), num (nº de justificante «2026-001»), f (fecha), movs:[ids
   de los pagos a los que corresponde], nota, h (huella del archivo, para no guardarlo dos veces), imps:[importes del
   PDF en céntimos], fechas:[…], nifs:[…], alta, a (id en el almacén de claude.ai) y/o loc (1 = en este navegador),
   y lo que saca el lector de facturas (src/nucleo/lector_facturas.js; en ✏️ se puede corregir): lei (versión del
   lector), cl ('fac' factura · 'jus' justificante o comprobante · '' otro), emi (proveedor, o cliente si la factura
   es de la asociación), nif (el suyo), tot (total en céntimos), nfac (nº de la factura), iban (cuenta a la que se
   paga), con (concepto)}]. La fecha f es la de la factura (si se lee) o la del pago.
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
function apDocExt(d){if(d.ext)return d.ext;return(Object.entries(AP_DOC_TIPOS).find(([,t])=>t===d.tipo)||['pdf'])[0].replace('jpeg','jpg');}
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
  if(SRV.on&&SRV.listo){try{await apSrvSubirDoc(d,buf);donde='nube';}catch(e){console.warn('No se pudo subir al servidor:',e&&e.message);}}
  const as=SRV.on?null:await apAssets();
  if(as&&d.tipo){
    try{const r=await as.upload(new Blob([buf],{type:d.tipo}),{type:d.tipo});d.a=r.id;donde='nube';}
    catch(e){console.warn('No se pudo guardar en claude.ai:',e&&e.code);}
  }
  if(donde==='local'||SRV.on){try{await apIdb('readwrite',st=>st.put({t:d.tipo,b:buf.slice(0)},d.id));d.loc=1;}catch(e){if(donde==='local')throw e;}}   // con servidor, también una copia en el navegador
  if(AP_CAR.ok){try{await apCarEscribir(apDocRutaCarpeta(d),buf.slice(0));}catch(e){console.warn('No se pudo guardar en la carpeta:',e);}}
  return donde;
}
/* El archivo de un documento (Blob) o null: del navegador o de claude.ai y, si no, de la carpeta de la tesorería */
async function apDocArchivo(d){return(await apDocArchivoGuardado(d))||(await apCarArchivoDoc(d));}
async function apDocArchivoGuardado(d){
  if(d.loc){try{const r=await apIdb('readonly',st=>st.get(d.id));if(r&&r.b)return new Blob([r.b],{type:r.t||d.tipo});}catch(_){}}
  if(d.a){try{const r=await fetch('/_blob/'+d.a);if(r.ok)return await r.blob();}catch(_){}}
  if(d.srv&&SRV.on&&SRV.listo){try{return await apSrvBajarDoc(d);}catch(_){}}
  return null;
}
/* Huella del archivo (para reconocer el mismo PDF aunque tenga otro nombre) */
async function apHuella(buf){
  try{const h=await crypto.subtle.digest('SHA-256',buf);return[...new Uint8Array(h)].slice(0,16).map(b=>b.toString(16).padStart(2,'0')).join('');}
  catch(_){let x=0;const u=new Uint8Array(buf);for(let i=0;i<u.length;i+=97)x=(x*31+u[i])>>>0;return'n'+u.length+'-'+x.toString(16);}
}
/* ── Añadir documentos ──
   files: lista de File · movId: si se adjunta desde un pago, se asocia a él.
   Un archivo que ya estaba (misma huella) no se repite; si su PDF faltaba en este navegador, se recupera. */
function apDocNum(y){
  /* las hojas de gastos hechas en la app reservan su número desde que se crean */
  const nn=[...S.docs,...S.hojas].filter(d=>String(d.num).startsWith(y+'-')).map(d=>+String(d.num).slice(5)||0);
  return y+'-'+String((nn.length?Math.max(...nn):0)+1).padStart(3,'0');
}
async function apDocsAnadir(files,movId){
  const r={nuevos:[],repetidos:0,recuperados:0,errores:[],nube:0,local:0,auto:[],res:{},porque:{},nifPropio:'',ocrNo:''};
  for(const f of[...files]){
    const tipo=apDocTipo(f);
    if(!tipo){r.errores.push(f.name+': solo PDF o fotos (JPG, PNG)');continue;}
    try{
      const buf=await f.arrayBuffer(),h=await apHuella(buf),ya=S.docs.find(d=>d.h===h);
      if(ya){
        if(!(await apDocArchivo(ya))){r[await apDocGuardarArchivo(ya,buf)]++;r.recuperados++;}else r.repetidos++;
        if(movId&&!ya.movs.includes(movId)){ya.movs.push(movId);r.res[ya.id]=apDocTrasAsociar(ya);}
        continue;
      }
      const info=await apDocLeer(buf,tipo),m=movId?apMov(movId):null;
      if(info.ocrNo)r.ocrNo=info.ocrNo;
      if(!S.nif&&info.prop){S.nif=info.prop;r.nifPropio=info.prop;}
      const fd=info.ff||(m?m.f:apHoy());
      const d={id:apId('d'),nom:String(f.name||'documento').slice(0,120),tipo,tam:buf.byteLength,num:apDocNum(fd.slice(0,4)),f:fd,movs:m?[m.id]:[],nota:'',h,
        imps:info.imps,fechas:info.fechas,nifs:info.nifs,lei:info.ocrNo?0:info.lei,esc:info.esc,ocr:info.ocr,cl:info.cl,hg:info.hg,emi:info.emi,nif:info.nif,tot:info.tot,nfac:info.nfac,iban:info.iban,con:info.con,alta:apAhora()};
      /* una hoja de gastos hecha en la app que vuelve firmada: conserva su número y sus datos (src/pestanas/hojas.js) */
      const hj=info.hg&&S.hojas.find(x=>!apHgDoc(x)&&(' '+info.txt+' ').includes(' '+norm(x.num)+' '));
      if(hj&&!S.docs.some(x=>x.num===hj.num)){Object.assign(d,{num:hj.num,f:apHgFecha(hj),emi:hj.nom,tot:apHgTot(hj).tot,iban:hj.iban,con:'Hoja de gastos · '+hj.obj,cl:'jus',man:1,hoja:hj.id,fir:tipo==='application/pdf'?apPdfFirmas(buf):0});hj.doc=d.id;}
      /* sin pago elegido: si uno encaja seguro (mismo total y misma cuenta, NIF o nombre, y no hay otro igual), se asocia solo */
      if(!m){const s=apDocSeguro(d);if(s){d.movs.push(s.m.id);r.auto.push(d.id);r.porque[d.id]=apDocRazones(s,d);}}
      S.docs.push(d);   // ya en la lista: al clasificar el pago se lee lo que dice la factura
      try{if(d.movs.length)r.res[d.id]=apDocTrasAsociar(d);r[await apDocGuardarArchivo(d,buf)]++;}
      catch(e){S.docs=S.docs.filter(x=>x!==d);if(hj)hj.doc='';throw e;}
      r.nuevos.push(d);
    }catch(e){r.errores.push(f.name+': '+(e&&e.message||'no se pudo guardar'));}
  }
  if(!movId)apDocsJuntas(r);
  if((r.nuevos.length||r.recuperados||movId)&&!stor()){r.errores.push('el año de ese pago está cerrado');r.nuevos=[];r.auto=[];r.recuperados=0;}
  return r;
}
/* Varias facturas del MISMO proveedor (mismo NIF o cuenta) pagadas de una vez: si entre las que acabas de añadir sin
   pago suman justo un pago de ese proveedor (y solo uno), se asocian todas a él */
function apDocsJuntas(r){
  const sin=r.nuevos.filter(d=>!d.movs.length&&d.tot&&!d.hg&&(d.nif||d.iban)),grupos=new Map();
  sin.forEach(d=>{const k=d.nif||d.iban;if(!grupos.has(k))grupos.set(k,[]);grupos.get(k).push(d);});
  grupos.forEach(ds=>{
    if(ds.length<2)return;
    const f=ds.map(d=>d.f).filter(Boolean).sort().pop()||'',todo={...ds[0],id:'§',movs:[],tot:ds.reduce((a,d)=>a+d.tot,0),imps:[],f,fechas:ds.map(d=>d.f).filter(Boolean)};
    const c=apDocCandidatos(todo,6).filter(x=>x.tot&&(x.cuenta||x.ter||x.nom)&&x.dias<=120&&!apDocsPorMov().has(x.m.id));
    if(c.length!==1)return;
    const porque='entre las '+ds.length+' facturas suman lo pagado · '+apDocRazones(c[0],todo);
    ds.forEach(d=>{d.movs.push(c[0].m.id);r.auto.push(d.id);r.porque[d.id]=porque;r.res[d.id]=apDocTrasAsociar(d);});
  });
}
/* Después de asociar una factura a su pago (o de cambiar sus datos): el proveedor y su NIF van a la ficha del tercero
   del Modelo 347 y el pago se vuelve a clasificar con lo que dice la factura (proveedor, concepto y nota).
   Devuelve {ter (texto), aviso, cat} para contárselo al usuario. */
function apDocTrasAsociar(d){
  const out=apDocA347(d)||{};
  const ms=d.movs.map(apMov).filter(m=>m&&!m.man);
  if(ms.length){const antes=ms.map(m=>m.cat);apAplicar(ms);const c=ms.find((m,i)=>m.cat&&m.cat!==antes[i]);if(c)out.cat=apCatLbl(c.cat);}
  return out;
}
/* MODELO 347 desde la factura: el nombre y el NIF del proveedor se apuntan en la ficha del tercero de cada pago de la
   factura. Nunca cambia un nombre o un NIF ya puestos: si la ficha tiene otro NIF, lo avisa. Si ya hay una ficha con
   ese NIF (el mismo proveedor, que el banco escribe de otra forma), el pago se junta con ella. */
function apDocA347(d){
  /* hoja de gastos: no se declara (no es una factura), pero el nombre de quien la firma se le pone a la ficha de su cuenta
     (si aún no tiene nombre): así se le reconoce en las listas y su próxima hoja se asocia sola */
  if(d.hg&&d.emi){
    let res=null;
    d.movs.map(apMov).filter(Boolean).forEach(m=>{const t=apTercero(m,apTerMapa());if(!t||t.k==='§BANCO')return;
      const e=t.e||apTerFicha(t.id);if(e&&!e.n){e.n=d.emi;res={ter:(/^ES\d{22}$/.test(t.k)?'la cuenta '+apIbanFmt(t.k):'«'+t.k+'»')+' queda a nombre de «'+d.emi+'»'};}});
    return res;
  }
  if(d.cl!=='fac'||!d.nif||d.nif===S.nif)return null;
  let res=null;
  d.movs.map(apMov).filter(Boolean).forEach(m=>{
    const t=apTercero(m,apTerMapa());if(!t||t.k==='§BANCO')return;
    if(t.e&&t.e.nif&&t.e.nif!==d.nif){res={aviso:'La factura es del NIF '+d.nif+', pero en el Modelo 347 «'+t.n+'» tiene el NIF '+t.e.nif+': revisa cuál es el bueno.'};return;}
    const otra=S.terceros.find(e=>e.nif===d.nif);
    if(otra&&otra!==t.e){
      if(t.e){t.e.claves.forEach(k=>{if(!otra.claves.includes(k))otra.claves.push(k);});if(!otra.n)otra.n=t.e.n;if(!otra.mot)otra.mot=t.e.mot;S.terceros=S.terceros.filter(e=>e!==t.e);}
      else if(!otra.claves.includes(t.k))otra.claves.push(t.k);
      if(!otra.n&&d.emi)otra.n=d.emi;
      res={ter:'«'+(otra.n||t.n)+'» · NIF '+otra.nif,junta:1};return;
    }
    const e=t.e||apTerFicha(t.id);if(!e)return;
    if(!e.nif)e.nif=d.nif;
    if(!e.n&&d.emi)e.n=d.emi;
    res={ter:'«'+(e.n||t.n)+'» · NIF '+e.nif};
  });
  return res;
}
/* 🔎 Volver a leer facturas (las leídas con una versión anterior del lector, o las que se pidan). Si son todas, en las
   que ya revisaste en ✏️ (d.man) solo se rellena lo que estaba vacío; si pides una, se lee entera otra vez */
/* Por leer (otra vez): las leídas con un lector anterior. Un escaneo que no se pudo leer no vuelve a salir si en esta
   sesión el lector de imágenes no carga, ni si ya escribiste tú sus datos (✏️) */
function apDocsPorLeer(){return S.docs.filter(d=>(d.lei||0)<AP_LEI&&!(d.esc&&!d.ocr&&(AP_OCR_NO||d.man)));}
async function apDocsReleer(ids){
  const ds=ids?S.docs.filter(d=>ids.includes(d.id)):apDocsPorLeer();
  const r={n:0,falta:0,ocrNo:''};
  for(const d of ds){
    const b=await apDocArchivo(d);if(!b){r.falta++;continue;}
    const info=await apDocLeer(await b.arrayBuffer(),d.tipo);
    if(info.ocrNo){r.ocrNo=info.ocrNo;d.esc=1;continue;}
    if(!S.nif&&info.prop)S.nif=info.prop;
    const todo=!!ids||!d.man;
    ['imps','fechas','nifs','lei','esc','ocr'].forEach(k=>{d[k]=info[k];});
    ['cl','hg','emi','nif','tot','nfac','iban','con'].forEach(k=>{if(todo||!d[k])d[k]=info[k];});
    if(d.movs.length)apDocTrasAsociar(d);
    r.n++;
  }
  if(r.n||r.ocrNo)stor();
  return r;
}
/* ── Documentos y pagos ── */
function apDocsPorMov(){const mp=new Map();S.docs.forEach(d=>d.movs.forEach(id=>{if(!mp.has(id))mp.set(id,[]);mp.get(id).push(d);}));return mp;}
/* Pagos que deberían tener factura o justificante: cargos de partidas de gasto, salvo los gastos bancarios (los
   justifica el propio extracto) y los marcados «no lleva justificante» (m.nj) */
function apNecesitaJust(m){if(!(m.imp<0)||m.nj||apTipoMov(m)!=='g')return false;const p=apParDe(m.cat);return!(p&&p.id==='banco');}
/* Año de un documento: el de su pago (si tiene) o su fecha */
/* Año de una factura (subcarpeta y filtro por año): el de su nº («2026-001», que sale de la fecha de la factura); si el
   nº no empieza por un año, el de su fecha o el de su pago */
function apDocAnio(d){
  if(/^(19|20)\d\d-/.test(String(d.num)))return String(d.num).slice(0,4);
  const m=d.movs.map(apMov).find(Boolean);return(d.f||(m?m.f:'')).slice(0,4);
}
/* Pagos candidatos para un documento. Puntúan: el TOTAL de la factura igual al pago (o, menos, otro importe del PDF),
   la CUENTA (el IBAN de la factura es al que se hizo la transferencia), el NIF (ya apuntado en la ficha del tercero
   de ese pago), el NOMBRE del proveedor en la descripción del banco y la cercanía de fechas (mejor si el pago es
   posterior a la factura). Un pago que ya tiene otra factura puntúa menos. */
const AP_DOC_GENERICAS=new Set(('SLU SLL SCOOP COOP SOCIEDAD LIMITADA ANONIMA LTD LTDA INC GMBH CIA HNOS HERMANOS GRUPO HOTEL HOSTAL RESTAURANTE RTE BAR '+
  'CAFETERIA CAFE GASOLINERA ESTACION SERVICIO SERVICIOS FARMACIA TALLER GESTORIA ASESORIA CONSULTORIA TIENDA SUPERMERCADO VIAJES AGENCIA '+
  'IMPRENTA PAPELERIA LIBRERIA ASOCIACION FEDERACION SINDICATO').split(' '));
const AP_DOC_TEMA_NO=new Set(['HOJA','HOJAS','GASTOS','GASTO','VIAJE','VIAJES','FACTURA','FACTURAS','JUSTIFICANTE','TOTAL','IMPORTE','PAGOS','EUROS']);
function apDocPalabras(t){return[...new Set(norm(t).split(' ').filter(w=>w.length>=3&&!/\d/.test(w)&&!AP_VACIAS.has(w)&&!AP_DOC_GENERICAS.has(w)&&!AP_ARTICULOS.has(w)))];}
function apDocCandidatos(d,max){
  const usados=apDocsPorMov(),dia=x=>Date.parse(x+'T12:00:00Z');
  const refs=[...new Set([d.f,...(d.fechas||[]).slice(0,4)].filter(Boolean))].map(dia),t0=d.f?dia(d.f):null;
  const imps=new Set(d.imps||[]),tot=d.tot||0,pal=apDocPalabras(d.emi||'');
  /* de qué trata (el objeto de una hoja de gastos, el concepto, la nota que le pone el usuario): si la nota del pago lo
     dice («Asamblea + …»), encaja */
  const temas=apDocPalabras((d.con||'')+' '+(d.nota||'')).filter(w=>w.length>=5&&!AP_DOC_TEMA_NO.has(w));
  /* la ficha del 347 del proveedor: por su NIF o, sin NIF (hojas de gastos), por su nombre */
  const ficha=d.nif?S.terceros.find(e=>e.nif===d.nif):d.emi?S.terceros.find(e=>e.n&&norm(e.n)===norm(d.emi)):null;
  return S.movs.filter(m=>!d.movs.includes(m.id)).map(m=>{
    const t=dia(m.f),dias=refs.length?Math.min(...refs.map(x=>Math.abs(t-x)/864e5)):999;
    /* otro importe del PDF (una línea, el agua de un tique) solo cuenta cerca de la fecha: si no, es casualidad */
    const v=Math.abs(cents(m.imp)),esTot=!!tot&&v===tot,imp=esTot||(imps.has(v)&&dias<=120);
    const txt=[m.con,m.mov,m.obs].join(' '),cuenta=!!d.iban&&apCuentasEnTexto(txt).includes(d.iban);
    let ter=false;if(ficha){const a=apTerceroAuto(m);ter=!!a&&ficha.claves.includes(a.k);}
    let nom=false;if(pal.length){const ws=new Set(norm(txt).split(' ')),n=pal.filter(w=>ws.has(w)).length;nom=n>=2||(n===1&&pal.length<=2);}
    const despues=t0!=null&&t>=t0&&t-t0<=60*864e5;
    const nota=' '+norm([m.obs,m.des||'',m.nota].join(' '))+' ',tema=temas.find(w=>nota.includes(' '+w+' '))||'';
    /* un pago MAYOR de la misma persona (o que habla de lo mismo), poco después: puede reembolsar varias hojas a la vez */
    const parte=!!tot&&m.imp<0&&v>tot&&!imp&&(ter||nom||!!tema)&&t0!=null&&t>=t0-3*864e5&&t-t0<=60*864e5;
    return{m,imp,tot:esTot,cuenta,ter,nom,tema,parte,dias,sc:(esTot?100:imp?60:0)+(cuenta?80:0)+(ter?70:0)+(nom?40:0)+(tema?30:0)+(parte?15:0)+Math.max(0,60-dias)/2+(despues?5:0)+(m.imp<0?5:0)-(usados.has(m.id)?15:0)};
  }).filter(x=>x.imp||x.cuenta||x.ter||x.nom||x.tema||x.dias<=31).sort((a,b)=>b.sc-a.sc||(a.m.f<b.m.f?1:-1)).slice(0,max||8);
}
/* Por qué se propone un pago: «mismo importe · misma cuenta · 13 días después» */
function apDocRazones(x,d){
  const r=[x.tot?(x.uni?'el único pago con ese importe':'mismo total'):x.imp?'un importe de la factura':'',x.cuenta?'misma cuenta (IBAN)':'',x.ter?(d&&d.nif?'mismo NIF':'la cuenta de «'+d.emi+'»'):'',x.nom?'mismo nombre':'',
    x.tema?'la nota del pago habla de «'+x.tema.charAt(0)+x.tema.slice(1).toLowerCase()+'»':'',x.parte?'el pago es mayor: puede incluir esta y otras':''].filter(Boolean);
  if(x.dias<999){const dd=Math.round(x.dias);r.push(dd===0?'mismo día':dd+(dd===1?' día':' días')+(d&&d.f?(x.m.f>=d.f?' después':' antes'):''));}
  return r.join(' · ');
}
/* Sugerencia clara para un documento sin pago: el importe coincide y no hay otro candidato parecido */
function apDocSugerencia(d){
  if(d.movs.length)return null;
  const c=apDocCandidatos(d,2);if(!c.length)return null;
  const a=c[0],b=c[1];
  if(!a.imp||a.dias>(a.cuenta||a.ter||a.nom?120:90))return null;
  return!b||!b.imp||a.sc-b.sc>=10?a.m:null;
}
/* Pago SEGURO (se asocia solo al añadir la factura): mismo total y además misma cuenta, NIF o nombre, como mucho
   a 120 días, y ningún otro pago igual de bueno */
function apDocSeguro(d){
  if(d.movs.length||!d.tot)return null;
  const c=apDocCandidatos(d,4).filter(x=>x.tot&&(x.cuenta||x.ter||x.nom)&&x.dias<=120);
  if(c.length===1)return c[0];   // el candidato (con sus razones)
  /* una hoja de gastos no trae la cuenta: basta con que sea el ÚNICO pago con ese total, desde la fecha de la hoja y en
     los 120 días siguientes, y que no tenga ya otro documento */
  if(d.hg&&!c.length){
    const t0=d.f||'',u=apDocCandidatos(d,40).filter(x=>x.tot&&x.m.imp<0&&x.dias<=120&&x.m.f>=t0);
    if(u.length===1&&!apDocsPorMov().has(u[0].m.id))return{...u[0],uni:1};
  }
  return null;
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
  const quien=((t&&t.e&&t.e.n)||d.emi||(t&&t.n&&!/^Cuenta ES/.test(t.n)&&t.k!=='§BANCO'?t.n:'')||d.nota||(c?c.n:'')||String(d.nom).replace(/\.[a-z0-9]+$/i,'')).slice(0,50);
  const imp=m?' '+N(Math.abs(m.imp),2)+' €':d.tot?' '+N(d.tot/100,2)+' €':'';   // el importe del pago (o, sin pago, el total de la factura)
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
