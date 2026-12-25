/* ESTADO Y GUARDADO: datos en localStorage, punto de restauración (Guardar / Deshacer) y archivo de copia
   S = { v, org (nombre de la asociación), nif (NIF de la asociación: en las facturas no es el del proveedor), partidas:[{id,e,n,t,n347}] (n347: 1 = no cuenta para el Modelo 347),
     cats:[{id,p,n,t}] (los conceptos; t se copia de su partida), reglas:[…], movs:[…], lotes:[…],
     presu:{'2026':{idPartida:euros}} (presupuesto de cada año por partida),
     terceros:[{id,n,nif,claves:[…],no,mot}] (fichas del Modelo 347: ver src/nucleo/terceros.js),
     docs:[…] (facturas y justificantes: ver src/nucleo/documentos.js; el PDF se guarda aparte),
     carOrden ('ap' subcarpetas por año y partida · 'a' solo por año: ZIP y carpeta de la tesorería),
     dom (domicilio de la asociación), loc (localidad, para fechar las actas), cargos:{pres,secr,teso} (nombres de
     quien preside, la secretaría y la tesorería: firman las actas),
     socios:[…], cuotas:{…} (lista de afiliados y cuota de FELO: ver src/nucleo/afiliados.js),
     actas:[…] (actas de asambleas y reuniones: ver src/pestanas/actas.js),
     fisc:{'2026':{clave:{e:'hecho'|'no'|'',f,nota}}} (calendario fiscal: src/pestanas/fiscal.js),
     hojas:[…] (hojas de gastos hechas en la app), hgc:{nom,cab,km} (su cabecera): ver src/pestanas/hojas.js,
     verAfi (1 = enseñar Afiliados y Actas en el menú aunque estén vacías),
     cierres:{'2025':{…}} (años cerrados), extr:[…] (extractos originales del banco), log:[…] (registro de cambios): ver src/nucleo/control.js, nid, mig:{} }
   Movimiento: { id, f (fecha aaaa-mm-dd), fv (fecha valor), con (descripción del banco), mov (tipo de movimiento),
     des (descripción puesta por el usuario; si no existe, se ve la del banco: apDes(m)),
     obs (observaciones o nota escrita sobre el PDF: van en la columna «Notas»), imp (importe: − gasto / + ingreso), sal (saldo tras el movimiento o null),
     div (divisa), cat (concepto; '' = sin clasificar), man (1 = puesto a mano),
     ext (1 = extraordinario; si no lo es, el campo no existe), nj (1 = no lleva justificante; si no, no existe), njm (por qué),
     cta (nombre de la cuenta; si no existe = «Cuenta principal»),
     reg (id del filtro que lo clasificó), nota, src ('banco' | 'mano' | 'ejemplo'), k (clave antirepetidos),
     lote (id de la importación), sq (orden dentro del día) }
   Importación (lote): { id, ts, arch, n, dup, desde, hasta, cta?, iban? } */
const AP_VER='rev20';const AP_DATE='25-12-2026';
const AP_LS='ap_d1';
let S=null,TAB='resumen';
let SAVED_STR=null,SAVED_TS='';

/* La revisión va en el nombre de la app («Contabilidad APLO · Rev. N»), en el título de la pestaña y en la
   etiqueta con la fecha; siempre sale de AP_VER / AP_DATE para que no se desfase */
/* Nombre del archivo de la app con su revisión: «Contabilidad APLO · Rev. 5.html» (así se guarda en el Drive del
   usuario cada vez que se revisa) */
function apNombreApp(){return'Contabilidad APLO · Rev. '+String(AP_VER).replace(/^rev/i,'')+'.html';}
function apVerChip(){
  const n=String(AP_VER).replace(/^rev/i,''),tit='Revisión '+n+' de Contabilidad APLO ('+AP_DATE+'). El número sube con cada actualización de la aplicación.';
  try{document.title='Contabilidad APLO · Rev. '+n;}catch(_){}
  const v=document.getElementById('ver-name');if(v){v.textContent='· Rev. '+n;v.title=tit;}
  const e=document.getElementById('ver-chip');if(e){e.textContent='Actualizada el '+AP_DATE;e.title=tit;}
}
function apNuevo(){
  /* mismo orden de campos que apNorm (si no, la copia guardada y la abierta no serían idénticas) */
  const o={v:1,org:'APLO',nif:'',partidas:AP_PARTIDAS.map(p=>({...p,n347:AP_NO347.includes(p.id)?1:0})),cats:AP_CONCEPTOS.map(c=>({...c})),
    reglas:AP_REGLAS_SERIE.map(([id,cat,txt,signo,campo])=>({id,txt,campo:campo||'todo',signo:signo||'',imp:null,cat,on:true,serie:true})),
    movs:[],lotes:[],presu:{},terceros:[],docs:[],carOrden:'ap',
    dom:'',loc:'',cargos:{pres:'',secr:'',teso:''},socios:[],cuotas:apCuotasNorm(null),actas:[],fisc:{},hojas:[],hgc:apHgcNorm(null),verAfi:0,cierres:{},extr:[],log:[],nid:100,mig:{}};
  apSyncTipos(o);return o;
}
/* Cada concepto lleva copiado el tipo de su partida (ingreso / gasto / no cuenta). Un concepto cuya partida
   ya no existe pasa a «Otros gastos» (o a la última partida). */
function apSyncTipos(o){
  o=o||S;
  if(!o.partidas.length)o.partidas.push({id:'ogas',e:'📦',n:'Otros gastos',t:'g'});
  const ps=new Map(o.partidas.map(p=>[p.id,p])),resto=ps.get('ogas')||o.partidas[o.partidas.length-1];
  o.cats.forEach(c=>{if(!ps.has(c.p))c.p=resto.id;c.t=ps.get(c.p).t;});
}
/* Completa y corrige la forma de los datos (sirve también para copias antiguas) */
function apNorm(d){
  const b=apNuevo();
  if(!d||typeof d!=='object')return b;
  const o={v:1,org:String(d.org||b.org),nif:String(d.nif||''),
    partidas:Array.isArray(d.partidas)&&d.partidas.length?d.partidas:b.partidas,
    cats:Array.isArray(d.cats)&&d.cats.length?d.cats:b.cats,
    reglas:Array.isArray(d.reglas)?d.reglas:b.reglas,
    movs:Array.isArray(d.movs)?d.movs:[],lotes:Array.isArray(d.lotes)?d.lotes:[],
    presu:d.presu&&typeof d.presu==='object'&&!Array.isArray(d.presu)?d.presu:{},
    terceros:Array.isArray(d.terceros)?d.terceros:[],
    docs:Array.isArray(d.docs)?d.docs:[],carOrden:d.carOrden==='a'?'a':'ap',
    dom:String(d.dom||''),loc:String(d.loc||''),cargos:{pres:'',secr:'',teso:''},
    socios:Array.isArray(d.socios)?d.socios:[],cuotas:apCuotasNorm(d.cuotas),actas:Array.isArray(d.actas)?d.actas:[],
    fisc:d.fisc&&typeof d.fisc==='object'&&!Array.isArray(d.fisc)?d.fisc:{},
    hojas:Array.isArray(d.hojas)?d.hojas.map(apHgNorm):[],hgc:apHgcNorm(d.hgc),verAfi:d.verAfi?1:0,
    cierres:d.cierres&&typeof d.cierres==='object'&&!Array.isArray(d.cierres)?d.cierres:{},extr:(Array.isArray(d.extr)?d.extr:[]).map(x=>({...x,y:Array.isArray(x.y)?x.y:[]})),log:Array.isArray(d.log)?d.log:[],
    nid:+d.nid||100,mig:d.mig&&typeof d.mig==='object'?d.mig:{}};
  if(d.cargos&&typeof d.cargos==='object')['pres','secr','teso'].forEach(k=>{o.cargos[k]=String(d.cargos[k]||'');});
  o.socios=o.socios.map((x,i)=>{const s=apSocioNorm(x);if(!s.id)s.id='so_'+i;return s;});
  o.actas=o.actas.map(apActaNorm);
  o.docs.forEach(x=>{x.movs=Array.isArray(x.movs)?x.movs:[];x.nota=x.nota||'';x.num=String(x.num||'');x.imps=Array.isArray(x.imps)?x.imps:[];x.fechas=Array.isArray(x.fechas)?x.fechas:[];x.nifs=Array.isArray(x.nifs)?x.nifs:[];});
  o.terceros.forEach(x=>{x.claves=Array.isArray(x.claves)?x.claves:[];x.n=x.n||'';x.nif=x.nif||'';x.no=x.no?1:0;x.mot=x.mot||'';});
  o.movs.forEach(m=>{
    m.imp=r2(m.imp);if(m.sal!=null&&m.sal!=='')m.sal=r2(m.sal);else m.sal=null;
    m.cat=m.cat||'';m.man=m.man?1:0;m.reg=m.reg||'';
    ['con','mov','obs','nota','div','fv','src','k','lote'].forEach(x=>{if(m[x]==null)m[x]='';});
    if(m.des!=null){m.des=String(m.des).trim();if(!m.des||m.des===m.con)delete m.des;}
    m.sq=+m.sq||0;
  });
  o.reglas.forEach(r=>{r.campo=r.campo||'todo';r.signo=r.signo||'';r.on=r.on!==false;r.imp=(r.imp==null||r.imp==='')?null:+r.imp;});
  apSyncTipos(o);
  return o;
}
function load(){
  try{const s=localStorage.getItem(apK(AP_LS));S=s?apNorm(JSON.parse(s)):apNuevo();}
  catch(e){S=apNuevo();}
  const antes=apState();
  if(apMigraciones()){
    try{
      localStorage.setItem(apK(AP_LS),apState());
      /* si no había cambios sin guardar, el punto de restauración incluye ya la actualización (Deshacer no la quita).
         Se compara ya «completado» con apNorm, porque una copia antigua no tiene los campos nuevos. */
      const sv=localStorage.getItem(apK('ap_saved'));let igual=sv===antes;
      if(!igual&&sv){try{igual=JSON.stringify(apNorm(JSON.parse(sv)))===antes;}catch(_){}}
      if(igual)localStorage.setItem(apK('ap_saved'),apState());
    }catch(e){}
  }
}
/* Migraciones: cambios en los datos que trae una actualización de la app y se aplican una sola vez
   (se anotan en S.mig, p. ej. S.mig.rev2=1). Se llaman al cargar, al abrir una copia, al deshacer y al empezar
   de cero. Devuelven true si han cambiado algo. */
let AP_NOVEDAD='';
function apMigraciones(){
  let hubo=false;
  /* rev2 · Presupuesto por partida y Modelo 347: cada partida dice si cuenta para el 347 (de entrada no cuentan las
     cuotas, las subvenciones y donativos, los impuestos y los movimientos internos) */
  if(!S.mig.rev2){
    S.partidas.forEach(p=>{if(p.n347==null)p.n347=AP_NO347.includes(p.id)?1:0;});
    if(!S.presu)S.presu={};if(!S.terceros)S.terceros=[];
    S.mig.rev2=1;hubo=true;
    if(S.movs.some(m=>m.src!=='ejemplo'))AP_NOVEDAD='🎯 Novedades: pestañas «Presupuesto» (por partida, comparado con lo real) y «Modelo 347» (proveedores que pasan de 3.005,06 € al año)';
  }
  /* rev3 · Facturas y justificantes: lista de documentos (el PDF se guarda aparte, en claude.ai o en el navegador) */
  if(!S.mig.rev3){
    if(!Array.isArray(S.docs))S.docs=[];
    S.mig.rev3=1;hubo=true;
    if(S.movs.some(m=>m.src!=='ejemplo'))AP_NOVEDAD=(AP_NOVEDAD?AP_NOVEDAD+' · ':'')+'📎 Novedad: pestaña «Facturas» para guardar los PDF de las facturas y asociarlos a sus pagos';
  }
  /* rev4 · Carpeta de la tesorería: cómo se ordenan las facturas en subcarpetas (por año y partida, de entrada) */
  if(!S.mig.rev4){
    if(S.carOrden!=='a')S.carOrden='ap';
    S.mig.rev4=1;hubo=true;
    if(S.movs.some(m=>m.src!=='ejemplo'))AP_NOVEDAD=(AP_NOVEDAD?AP_NOVEDAD+' · ':'')+'📁 Novedad: elige una carpeta de tu ordenador o de Google Drive (en ⚙️ Ajustes o 📎 Facturas) y la app guardará allí los datos y las facturas ordenadas';
  }
  /* rev6 · Lector de facturas: NIF de la asociación (S.nif), palabras nuevas en el filtro de serie s22 (Lotes de
     Navidad: «Obsequio navideño»…, que ahora se leen en la factura asociada) y, como una transferencia con un número de
     cuenta de 20 dígitos («A 3001…») se identifica ahora por su IBAN, la ficha del 347 que tenía su nombre lo recibe */
  if(!S.mig.rev6){
    if(typeof S.nif!=='string')S.nif='';
    apAnadirPalabras('s22',AP_PALABRAS_REV6);
    S.movs.forEach(m=>{
      const a=apTerceroAuto(m),b=apTerceroAuto(m,true);if(!a||!b||a.k===b.k)return;
      const e=S.terceros.find(t=>t.claves.includes(b.k));if(e&&!e.claves.includes(a.k)&&!S.terceros.some(t=>t.claves.includes(a.k)))e.claves.push(a.k);
    });
    S.mig.rev6=1;hubo=true;
    if(S.movs.some(m=>m.src!=='ejemplo'))AP_NOVEDAD=(AP_NOVEDAD?AP_NOVEDAD+' · ':'')+'🔎 Novedad: al añadir una factura, la app lee el proveedor, su NIF, la fecha y el total, la asocia a su pago y la apunta en el Modelo 347';
  }
  /* rev7 · Descripción propia y columna «Notas» en Movimientos: no cambia la forma de los datos (des solo existe si el
     usuario la escribe); solo avisa de la novedad */
  if(!S.mig.rev7){
    S.mig.rev7=1;hubo=true;
    if(S.movs.some(m=>m.src!=='ejemplo'))AP_NOVEDAD=(AP_NOVEDAD?AP_NOVEDAD+' · ':'')+'✏️ Novedad: en Movimientos, pulsa sobre la descripción para cambiarla y escribe tus notas en la nueva columna «Notas»';
  }
  /* rev8 · Propuestas aprendidas de lo ya clasificado (💡 en Movimientos): no cambia los datos; solo avisa */
  if(!S.mig.rev8){
    S.mig.rev8=1;hubo=true;
    if(S.movs.some(m=>m.src!=='ejemplo')&&apPropuestas().length)AP_NOVEDAD=(AP_NOVEDAD?AP_NOVEDAD+' · ':'')+'💡 Novedad: la app aprende de lo ya clasificado (y de las notas del PDF) y propone cómo clasificar lo que falta: míralo en Movimientos › Sin clasificar';
  }
  /* rev9 · Concepto «Reuniones con la empresa (MPT)» (en Viajes y representación) con su filtro de serie s27, y palabras
     nuevas en el filtro s25 (Reuniones FELO: «comida FELO»…). Los dos leen las notas del PDF, así que se vuelven a aplicar
     los filtros (lo puesto a mano no cambia) */
  if(!S.mig.rev9){
    const b=apNuevo();
    if(!S.cats.some(c=>c.id==='mpt')){
      const i=S.cats.map(c=>c.p).lastIndexOf('viaj');
      S.cats.splice(i<0?S.cats.length:i+1,0,{...b.cats.find(c=>c.id==='mpt')});apSyncTipos();
    }
    if(!S.reglas.some(r=>r.id==='s27')){
      let i=-1;for(const id of['s26','s25','s24','s23','s22']){i=S.reglas.findIndex(r=>r.id===id);if(i>=0)break;}
      S.reglas.splice(i<0?S.reglas.length:i+1,0,{...b.reglas.find(r=>r.id==='s27')});
    }
    apAnadirPalabras('s25',AP_PALABRAS_REV9);
    const antes=S.movs.map(m=>m.cat);apAplicar();const n=S.movs.filter((m,i)=>m.cat!==antes[i]).length;
    S.mig.rev9=1;hubo=true;
    if(S.movs.some(m=>m.src!=='ejemplo'))AP_NOVEDAD=(AP_NOVEDAD?AP_NOVEDAD+' · ':'')+'🤝 Novedad: concepto «Reuniones con la empresa (MPT)» en Viajes y representación, y más notas de FELO reconocidas'+(n?' ('+N(n)+(n===1?' movimiento clasificado':' movimientos clasificados')+')':'');
  }
  if(!S.mig.rev16){
    /* rev16: censo de afiliados y cuotas, actas y calendario fiscal (los campos nuevos los pone apNorm) */
    S.mig.rev16=1;hubo=true;
    if(S.movs.some(m=>m.src!=='ejemplo'))AP_NOVEDAD=(AP_NOVEDAD?AP_NOVEDAD+' · ':'')+'👥 Novedades: pestañas «Afiliados» (la lista de afiliados y la cuota de FELO), «Actas» (convocatorias, actas y acuerdos) y «Fiscalidad» (calendario de impuestos)';
  }
  if(!S.mig.rev18){
    /* rev18: hojas de gastos hechas en la app (los campos nuevos los pone apNorm) */
    S.mig.rev18=1;hubo=true;
    if(S.movs.some(m=>m.src!=='ejemplo'))AP_NOVEDAD=(AP_NOVEDAD?AP_NOVEDAD+' · ':'')+'🚗 Novedad: pestaña «Hojas de gastos»: rellena la hoja de APLO, añádele los tickets y envíala a firmar en un solo PDF';
  }
  if(!S.mig.rev19){
    /* rev19: control de Hacienda (los campos nuevos los pone apNorm) */
    S.mig.rev19=1;hubo=true;
    if(S.movs.some(m=>m.src!=='ejemplo'))AP_NOVEDAD=(AP_NOVEDAD?AP_NOVEDAD+' · ':'')+'✅ Novedad: pestaña «Control»: qué pagos están justificados, el expediente de cada año para Hacienda y el cierre del año';
  }
  if(!S.mig.rev20){
    /* rev20: km con el mapa en las hojas de gastos (el campo «ruta» lo pone apHgNorm) */
    S.mig.rev20=1;hubo=true;
    if(S.movs.some(m=>m.src!=='ejemplo'))AP_NOVEDAD=(AP_NOVEDAD?AP_NOVEDAD+' · ':'')+'🗺️ Novedad: en las hojas de gastos, pon las dos direcciones y los kilómetros se calculan solos';
  }
  return hubo;
}
/* Añade a un filtro de serie las opciones que aún no tiene (si el usuario lo borró, no hace nada) */
function apAnadirPalabras(id,lista){
  const r=S.reglas.find(r=>r.id===id&&r.serie);if(!r)return;
  const ya=new Set(apOpciones(r.txt).map(ws=>ws.join(' '))),nuevas=lista.filter(o=>!ya.has(apOpciones(o)[0].join(' ')));
  if(nuevas.length)r.txt=r.txt+', '+nuevas.join(', ');
}
function apState(){return JSON.stringify(S);}
/* Guarda en el navegador. Antes, apCtlGuardia (control.js) apunta los cambios y, si tocan un año cerrado, los deshace:
   entonces devuelve false */
function stor(){
  if(!apCtlGuardia()){updDirty();renderNav();return false;}
  try{localStorage.setItem(apK(AP_LS),apState());}catch(e){toast('No se pudo guardar en el navegador (almacenamiento lleno)',false);}
  try{localStorage.setItem(apK('ap_ts'),apAhora());}catch(e){}
  updTs();updDirty();renderNav();apCarpetaOrdenarPronto();apSrvTrasCambio();return true;
}
function updTs(){const e=document.getElementById('ts');if(!e)return;let t='';try{t=localStorage.getItem(apK('ap_ts'))||'';}catch(_){}e.textContent=t?'Último cambio: '+t:'';}

/* ── GUARDAR / DESHACER ──
   Cada cambio se guarda al momento en el navegador. «Guardar» fija además un punto de restauración
   y descarga la copia completa (contabilidad_aplo_datos.json); «Deshacer» vuelve a ese punto. */
function apPersistSaved(){
  try{localStorage.setItem(apK('ap_saved'),SAVED_STR);localStorage.setItem(apK('ap_saved_ts'),SAVED_TS);return true;}catch(e){return false;}
}
function apInitSaved(){
  try{
    const s=localStorage.getItem(apK('ap_saved'));
    if(s){SAVED_STR=s;SAVED_TS=localStorage.getItem(apK('ap_saved_ts'))||'';}
    else{SAVED_STR=apState();SAVED_TS=apAhora();apPersistSaved();}
  }catch(e){SAVED_STR=apState();SAVED_TS=apAhora();}
  updDirty();
}
function apDirty(){return SAVED_STR!==null&&apState()!==SAVED_STR;}
let AP_FILE_NAME='contabilidad_aplo_datos.json',AP_FILE_HANDLE=null,AP_FILE_PENDING=false,AP_SAVING=false;
function updDirty(){
  const chip=document.getElementById('dirty-chip'),sb=document.getElementById('save-btn'),ub=document.getElementById('undo-btn');
  if(!chip||!sb||!ub||SAVED_STR===null)return;
  if(SRV.on){ub.disabled=!apDirty();sb.classList.remove('save-on');apSrvChip();return;}
  const d=apDirty(),fp=!d&&AP_FILE_PENDING;
  chip.textContent=d?'● Sin guardar':fp?'⚠ Copia sin descargar':'✓ Guardado';
  chip.classList.toggle('dirty',d||fp);
  chip.title=(d?'Hay cambios desde el último guardado':fp?'Los cambios están en el navegador, pero la copia no se guardó en un archivo: pulsa Guardar':'Todo guardado')+(SAVED_TS?' · último guardado: '+SAVED_TS:'');
  ub.disabled=!d;sb.classList.toggle('save-on',d||fp);
}
function apIdbArch(){   // el archivo de la copia (otra base de datos que la de las facturas, apIdb)
  return new Promise((res,rej)=>{
    try{const q=indexedDB.open('ap_files',1);q.onupgradeneeded=()=>q.result.createObjectStore('h');q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error);}
    catch(e){rej(e);}
  });
}
async function apHandleGet(){
  try{const db=await apIdbArch();return await new Promise(r=>{const t=db.transaction('h').objectStore('h').get(apK('file'));t.onsuccess=()=>r(t.result||null);t.onerror=()=>r(null);});}
  catch(e){return null;}
}
async function apHandlePut(h){
  try{const db=await apIdbArch();await new Promise((r,j)=>{const t=db.transaction('h','readwrite');t.objectStore('h').put(h,apK('file'));t.oncomplete=r;t.onerror=()=>j(t.error);});}catch(e){}
}
function apDownload(json,nombre){
  const blob=new Blob([json],{type:'application/json;charset=utf-8'});
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=nombre||apNombreCopia();
  document.body.appendChild(a);a.click();document.body.removeChild(a);
  setTimeout(()=>URL.revokeObjectURL(a.href),4000);
}
/* Guarda la copia: 1) Chrome/Edge: archivo elegido (se recuerda) · 2) visor de artefactos · 3) descarga normal */
async function apSaveFile(forcePick){
  const json=JSON.stringify(apBackupPayload(),null,1);
  /* con la carpeta de la tesorería conectada, los datos se guardan en ella */
  if(AP_CAR.ok&&!forcePick){try{await apCarGuardarDatos(json);return{ok:true,via:'carpeta',name:AP_CAR.h.name};}catch(e){console.warn('Carpeta:',e);}}
  if(typeof window.showSaveFilePicker==='function'){
    let h=forcePick?null:(AP_FILE_HANDLE||await apHandleGet());
    for(let i=0;i<2;i++){
      try{
        if(h){
          let perm='granted';
          if(h.queryPermission)perm=await h.queryPermission({mode:'readwrite'});
          if(perm!=='granted'&&h.requestPermission)perm=await h.requestPermission({mode:'readwrite'});
          if(perm!=='granted')h=null;
        }
        if(!h){h=await window.showSaveFilePicker({suggestedName:apNombreCopia(),types:[{description:'Copia de datos (JSON)',accept:{'application/json':['.json']}}]});await apHandlePut(h);}
        const w=await h.createWritable();await w.write(json);await w.close();
        AP_FILE_HANDLE=h;return{ok:true,via:'file',name:h.name||apNombreCopia()};
      }catch(e){
        if(e&&e.name==='AbortError')return{ok:false,cancelled:true};
        if(h&&i===0&&e&&/NotFound|InvalidState|NotAllowed|NoModificationAllowed/.test(e.name||'')){AP_FILE_HANDLE=null;h=null;continue;}
        break;
      }
    }
  }
  if(window.claude&&typeof window.claude.use==='function'){
    let dl=null;try{dl=await window.claude.use('downloads');}catch(e){}
    if(dl){
      try{await dl.save({filename:apNombreCopia(),data:json});return{ok:true,via:'viewer',name:apNombreCopia()};}
      catch(e){if(e&&(e.code==='declined'||e.code==='rate_limited'))return{ok:false,cancelled:true};return{ok:false};}
    }
  }
  try{apDownload(json);return{ok:true,via:'download',name:apNombreCopia()};}catch(e){return{ok:false};}
}
function apSave(ev){
  if(AP_SAVING)return;
  let okLocal=true;
  if(apDirty()){try{localStorage.setItem(apK(AP_LS),apState());}catch(e){}SAVED_STR=apState();SAVED_TS=apAhora();okLocal=apPersistSaved();}
  updDirty();AP_SAVING=true;
  return apSaveFile(!!(ev&&ev.shiftKey)).then(r=>r,()=>({ok:false})).then(r=>{
    AP_SAVING=false;AP_FILE_PENDING=!r.ok;updDirty();
    let msg;
    if(!okLocal)msg='No se pudo fijar el punto de restauración (almacenamiento del navegador lleno)';
    else if(r.ok&&r.via==='carpeta')msg='💾 Guardado en tu carpeta «'+r.name+'» ('+AP_CAR_DATOS+')';
    else if(r.ok&&r.via==='file')msg='💾 Guardado · archivo «'+r.name+'» actualizado';
    else if(r.ok)msg='💾 Guardado · copia descargada ('+r.name+')';
    else if(r.cancelled)msg='Guardado en el navegador, pero NO se guardó el archivo (cancelado). Pulsa Guardar otra vez';
    else msg='Guardado en el navegador, pero no se pudo crear el archivo de copia';
    toast(msg,r.ok&&okLocal);return r;
  });
}
function apUndoAsk(){
  if(!apDirty())return;
  let sv=null;try{sv=JSON.parse(SAVED_STR);}catch(e){}
  const li=[];
  if(sv){
    const om=new Map((sv.movs||[]).map(m=>[m.id,JSON.stringify(m)])),cs=new Set(S.movs.map(m=>m.id));
    let add=0,mod=0,del=0;
    S.movs.forEach(m=>{if(!om.has(m.id))add++;else if(om.get(m.id)!==JSON.stringify(m))mod++;});
    (sv.movs||[]).forEach(m=>{if(!cs.has(m.id))del++;});
    if(add)li.push('<b>'+N(add)+'</b> movimiento(s) añadido(s) se quitarán');
    if(mod)li.push('<b>'+N(mod)+'</b> movimiento(s) cambiado(s) vuelven a como estaban');
    if(del)li.push('<b>'+N(del)+'</b> movimiento(s) borrado(s) se recuperan');
    if(JSON.stringify(sv.reglas)!==JSON.stringify(S.reglas))li.push('Los filtros vuelven a como estaban');
    if(JSON.stringify(sv.partidas)!==JSON.stringify(S.partidas)||JSON.stringify(sv.cats)!==JSON.stringify(S.cats))li.push('Las partidas y los conceptos vuelven a como estaban');
    if(sv.org!==S.org)li.push('El nombre de la asociación vuelve a como estaba');
    if(JSON.stringify(sv.presu||{})!==JSON.stringify(S.presu))li.push('El presupuesto vuelve a como estaba');
    if(JSON.stringify(sv.terceros||[])!==JSON.stringify(S.terceros))li.push('Los nombres y NIF del Modelo 347 vuelven a como estaban');
    if(JSON.stringify(sv.docs||[])!==JSON.stringify(S.docs))li.push('La lista de facturas vuelve a como estaba (los PDF siguen guardados)');
  }
  if(!li.length)li.push('Cambios menores en los datos');
  openModal(`<div class="mtitle">↩️ Deshacer cambios<button class="mclose" onclick="closeModal()" aria-label="Cerrar">✕</button></div>
    <p class="mtext">Vas a volver al último guardado${SAVED_TS?' (<b>'+esc(SAVED_TS)+'</b>)':''}. Se descarta lo siguiente:</p>
    <ul class="diff-list">${li.map(x=>'<li>'+x+'</li>').join('')}</ul>
    <div class="factions"><button class="btn" onclick="closeModal()">Cancelar</button>
    <button class="btn bd-btn" id="ap-undo-ok" onclick="apUndoDo()">↩️ Deshacer cambios</button></div>`,'sm');
}
function apUndoDo(){
  try{
    S=apNorm(JSON.parse(SAVED_STR));
    if(apMigraciones()){SAVED_STR=apState();apPersistSaved();}
    localStorage.setItem(apK(AP_LS),apState());
  }
  catch(e){closeModal();toast('No se pudo volver al último guardado',false);return;}
  closeModal();updDirty();apSrvTrasCambio();goTab(TAB);toast('↩️ Cambios deshechos',true);
}
document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&String(e.key).toLowerCase()==='s'){e.preventDefault();apSave(e);}});
