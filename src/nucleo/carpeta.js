/* CARPETA DE LA TESORERÍA: una carpeta del ordenador o de Google Drive (con «Google Drive para ordenador», que la muestra como una unidad más) que elige el usuario (con Chrome o Edge y la app
   abierta como archivo desde el ordenador; dentro de claude.ai el navegador no lo permite). La app guarda en ella:
     contabilidad_aplo_datos.json                                            los datos, al pulsar 💾 Guardar
     Facturas/2026/Viajes y representación/2026-003 HOTEL ATOCHA 142,50 €.pdf  cada factura, ordenada
   (con S.carOrden 'a', solo por año: Facturas/2026/2026-003 …). Cada archivo se reconoce por su nº de justificante
   al principio del nombre (y por su huella, por si acaso): si cambia el pago, la partida o el tercero de una
   factura, «ordenar» la mueve a su sitio; las que se quitan de la lista pasan a «Facturas/Quitadas». La app nunca
   borra un archivo de la carpeta: solo mueve los suyos. El navegador guarda además su propia copia de cada PDF.
   El acceso se recuerda (IndexedDB «ap_carpeta»), pero el navegador pide permiso otra vez en cada sesión: un clic en
   «Conectar». En las pruebas, la carpeta se simula con el almacén privado del navegador (apCarpetaUsar). */
const AP_CAR={h:null,ok:false,datosNuevos:null,hcache:new Map(),en:new Map(),err:''};   // en: nº → ruta donde está cada factura (tras ordenar) · err: último error
const AP_CAR_FACT='Facturas',AP_CAR_QUIT='Quitadas',AP_CAR_DATOS='contabilidad_aplo_datos.json';
/* Abierta como archivo (no dentro de claude.ai) pero en un navegador que no deja elegir carpetas (Firefox, Safari…) */
function apCarNavegadorNo(){if(SRV.on)return false;let top=false;try{top=window.self===window.top;}catch(_){}return top&&typeof window.showDirectoryPicker!=='function';}
/* Cómo conseguir que el navegador deje elegir la carpeta. Brave la trae apagada de serie (por privacidad): se enciende
   en brave://flags (File System Access API). Firefox y Safari no la tienen. */
function apCarEsBrave(){return!!(navigator.brave&&typeof navigator.brave.isBrave==='function');}
function apCarChrome(){
  if(apCarEsBrave())return'<b>Brave</b> trae apagada de serie la opción que deja guardar en carpetas. Para encenderla (solo una vez): copia <span class="mono">brave://flags/#file-system-access-api</span> en la barra de direcciones, pon «<b>File System Access API</b>» en <b>Enabled</b> y pulsa «Relaunch» (Brave se reinicia). Después vuelve a abrir la app y elige la carpeta. O ábrela con Chrome o Edge';
  return'este navegador no deja que una página guarde en tus carpetas: ábrela con <b>Chrome o Edge</b> (botón derecho sobre el archivo de la app › «Abrir con»)';
}
function apCarPosible(){if(SRV.on)return false;let top=false;try{top=window.self===window.top;}catch(_){}return top&&typeof window.showDirectoryPicker==='function';}
function apCarIdb(){
  return new Promise((res,rej)=>{try{const q=indexedDB.open('ap_carpeta',1);q.onupgradeneeded=()=>q.result.createObjectStore('h');q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error);}catch(e){rej(e);}});
}
async function apCarGuardarH(h){
  try{const db=await apCarIdb();await new Promise((r,j)=>{const t=db.transaction('h','readwrite'),st=t.objectStore('h');if(h)st.put(h,'car');else st.delete('car');t.oncomplete=r;t.onerror=()=>j(t.error);});}catch(_){}
}
async function apCarLeerH(){
  try{const db=await apCarIdb();return await new Promise(r=>{const q=db.transaction('h').objectStore('h').get('car');q.onsuccess=()=>r(q.result||null);q.onerror=()=>r(null);});}catch(_){return null;}
}
/* Nombres válidos en Windows y en Google Drive */
function apNomArchivo(s){return String(s).replace(/[\\/:*?"<>|\u0000-\u001f]+/g,' ').replace(/\s+/g,' ').trim().replace(/[. ]+$/,'').slice(0,120)||'_';}
/* ── Conectar ── */
async function apCarpetaIniciar(){
  const h=await apCarLeerH();if(!h)return;
  AP_CAR.h=h;
  try{AP_CAR.ok=(await h.queryPermission({mode:'readwrite'}))==='granted';}catch(_){AP_CAR.ok=false;}
  if(AP_CAR.ok)await apCarMirarDatos();
  goTab(TAB);
}
async function apCarpetaUsar(h){
  AP_CAR.h=h;AP_CAR.ok=true;AP_CAR.datosNuevos=null;AP_CAR.en=new Map();await apCarGuardarH(h);
  return apCarpetaOrdenar();
}
async function apCarpetaElegir(){
  if(!apCarPosible()){toast(apCarEsBrave()&&apCarNavegadorNo()?'En Brave hay que encender antes la opción «File System Access API» en brave://flags (lo explica el aviso de 📎 Facturas)':'Para elegir una carpeta abre la app desde tu ordenador con Chrome o Edge',false,9000);return;}
  let h;
  try{h=await window.showDirectoryPicker({id:'aplo-tesoreria',mode:'readwrite',startIn:'documents'});}
  catch(e){if(!e||e.name!=='AbortError')toast('No se ha podido usar esa carpeta'+(e&&e.message?': '+e.message:''),false);return;}
  const r=await apCarpetaUsar(h);await apCarMirarDatos();goTab(TAB);
  toast('📁 Carpeta «'+h.name+'» conectada'+(r.escritos?' · '+N(r.escritos)+' facturas copiadas y ordenadas':''),true,6000);
}
async function apCarpetaConectar(){
  if(!AP_CAR.h)return apCarpetaElegir();
  try{AP_CAR.ok=(await AP_CAR.h.requestPermission({mode:'readwrite'}))==='granted';}catch(_){AP_CAR.ok=false;}
  if(!AP_CAR.ok){toast('El navegador no ha dado permiso para usar la carpeta',false);goTab(TAB);return;}
  const r=await apCarpetaOrdenar();await apCarMirarDatos();goTab(TAB);
  toast('📁 Carpeta «'+AP_CAR.h.name+'» conectada'+(r.escritos+r.movidos?' · '+N(r.escritos+r.movidos)+' facturas puestas en su sitio':''));
}
function apCarpetaOlvidar(){
  if(!AP_CAR.h)return;
  apConfirm('📁 Dejar de usar la carpeta','La app deja de guardar en «<b>'+esc(AP_CAR.h.name)+'</b>». No se borra nada de la carpeta. Las facturas nuevas se guardarán solo en el navegador y 💾 Guardar volverá a descargar la copia.','Dejar de usarla',async()=>{
    AP_CAR.h=null;AP_CAR.ok=false;AP_CAR.datosNuevos=null;AP_CAR.en=new Map();await apCarGuardarH(null);goTab(TAB);toast('Carpeta desconectada');});
}
/* ── Archivos de la carpeta ── */
async function apCarDir(partes,crear){let d=AP_CAR.h;for(const p of partes)d=await d.getDirectoryHandle(p,{create:!!crear});return d;}
async function apCarEscribir(ruta,datos){
  const ps=ruta.split('/'),n=ps.pop(),dir=await apCarDir(ps,true),f=await dir.getFileHandle(n,{create:true}),w=await f.createWritable();
  await w.write(datos);await w.close();
}
async function apCarLeer(ruta){const ps=ruta.split('/'),n=ps.pop(),dir=await apCarDir(ps,false);return(await dir.getFileHandle(n)).getFile();}
async function apCarBorrar(ruta){const ps=ruta.split('/'),n=ps.pop(),dir=await apCarDir(ps,false);await dir.removeEntry(n);}
/* Lo que hay en Facturas/: [{ruta, num (nº de justificante del nombre o ''), quit (está en Quitadas)}] */
async function apCarListar(){
  const out=[];
  async function rec(dir,ruta,niv){
    for await(const[n,h]of dir.entries()){
      const r=ruta+'/'+n;
      if(h.kind==='directory'){if(niv<4)await rec(h,r,niv+1);}
      else{const m=n.match(/^(\d{4}-\d{3,})(?=[ .])/);out.push({ruta:r,num:m?m[1]:'',quit:r.startsWith(AP_CAR_FACT+'/'+AP_CAR_QUIT+'/')});}
    }
  }
  try{await rec(await AP_CAR.h.getDirectoryHandle(AP_CAR_FACT,{create:true}),AP_CAR_FACT,0);}catch(_){}
  return out;
}
/* Huella de un archivo de la carpeta (se recuerda mientras no cambie) */
async function apCarHuella(ruta){
  const f=await apCarLeer(ruta),k=ruta+'|'+f.size+'|'+f.lastModified;
  if(!AP_CAR.hcache.has(k))AP_CAR.hcache.set(k,await apHuella(await f.arrayBuffer()));
  return AP_CAR.hcache.get(k);
}
/* Archivo de un documento sacado de la carpeta (por su nº y comprobando su huella) o null */
async function apCarArchivoDoc(d){
  if(!AP_CAR.ok)return null;
  try{
    for(const x of(await apCarListar()).filter(x=>x.num===d.num)){
      if(!d.h||await apCarHuella(x.ruta)===d.h){const f=await apCarLeer(x.ruta);return new Blob([await f.arrayBuffer()],{type:d.tipo});}
    }
  }catch(_){}
  return null;
}
/* Ruta ordenada de un documento dentro de la carpeta */
function apDocRutaCarpeta(d){return AP_CAR_FACT+'/'+apDocNombreZip(d);}
/* Al adjuntar una factura se guarda al momento (apDocsSubir llama a apCarpetaOrdenar sin esperar); tras cualquier otro
   cambio, a los 0,7 s (apCarpetaOrdenarPronto, desde stor()).
   ORDENAR: deja cada factura de la lista en su sitio (la copia si falta, la mueve si su pago, partida o tercero
   cambió) y pasa a «Quitadas» las que ya no están en la lista. Devuelve {escritos, movidos, quitadas, faltan} */
let AP_CAR_T=null,AP_CAR_OCUP=false;
function apCarpetaOrdenarPronto(){if(!AP_CAR.ok||!AP_CAR.h)return;clearTimeout(AP_CAR_T);AP_CAR_T=setTimeout(()=>apCarpetaOrdenar(),700);}
async function apCarpetaOrdenar(){
  const r={escritos:0,movidos:0,quitadas:0,faltan:0,error:''};
  if(!AP_CAR.ok||!AP_CAR.h)return r;
  if(AP_CAR_OCUP){apCarpetaOrdenarPronto();return r;}
  AP_CAR_OCUP=true;
  try{
    const lista=await apCarListar(),nums=new Set(S.docs.map(d=>d.num)),porH=new Map(S.docs.filter(d=>d.h).map(d=>[d.h,d]));
    const enSitio=new Set();
    const mover=async(de,a)=>{const f=await apCarLeer(de);await apCarEscribir(a,await f.arrayBuffer());await apCarBorrar(de);};
    for(const d of S.docs){
      const ideal=apDocRutaCarpeta(d),mias=lista.filter(x=>x.num===d.num);
      if(mias.some(x=>x.ruta===ideal)){enSitio.add(ideal);AP_CAR.en.set(d.num,ideal);continue;}
      let hecho=false;
      for(const x of mias){if(!d.h||await apCarHuella(x.ruta)===d.h){await mover(x.ruta,ideal);x.ruta=ideal;r.movidos++;hecho=true;break;}}
      if(!hecho){
        /* un archivo con otro nº pero la misma huella (p. ej. tras cambiar el nº y deshacerlo) */
        for(const x of lista.filter(x=>x.ruta!==ideal&&!nums.has(x.num)&&x.num)){if(await apCarHuella(x.ruta)===d.h){await mover(x.ruta,ideal);x.ruta=ideal;x.num=d.num;r.movidos++;hecho=true;break;}}
      }
      if(!hecho){const b=await apDocArchivoGuardado(d);if(b){await apCarEscribir(ideal,await b.arrayBuffer());r.escritos++;hecho=true;}else r.faltan++;}
      if(hecho){enSitio.add(ideal);AP_CAR.en.set(d.num,ideal);}
    }
    /* facturas que ya no están en la lista (o copias repetidas): a «Quitadas», nunca se borran */
    for(const x of await apCarListar()){
      if(x.quit||!x.num||enSitio.has(x.ruta))continue;
      if(nums.has(x.num)){const d=S.docs.find(d=>d.num===x.num);if(d&&d.h&&await apCarHuella(x.ruta)!==d.h&&!porH.has(await apCarHuella(x.ruta)))continue;}
      await mover(x.ruta,AP_CAR_FACT+'/'+AP_CAR_QUIT+'/'+x.ruta.split('/').pop());r.quitadas++;
    }
    await apCarLimpiarVacias();
  }catch(e){r.error=e&&e.message||String(e);if(e&&e.name==='NotAllowedError')AP_CAR.ok=false;console.warn('Carpeta:',e);}
  AP_CAR_OCUP=false;AP_CAR.err=r.error;
  apDocCarRellenar();   // los avisos «📁 Guardada en tu carpeta…» que estén a la vista
  return r;
}
/* Quita las subcarpetas de Facturas que se han quedado vacías (las de la app: años y partidas) */
async function apCarLimpiarVacias(){
  async function rec(dir){
    let hay=false;
    for await(const[n,h]of dir.entries()){
      if(h.kind==='directory'){if(await rec(h)){hay=true;}else{try{await dir.removeEntry(n);}catch(_){hay=true;}}}
      else hay=true;
    }
    return hay;
  }
  try{await rec(await AP_CAR.h.getDirectoryHandle(AP_CAR_FACT));}catch(_){}
}
/* ── Los datos en la carpeta ──
   💾 Guardar escribe contabilidad_aplo_datos.json en la carpeta. Si al conectar la carpeta su copia es más nueva que
   el último guardado de este navegador (p. ej. se guardó desde otro ordenador con Google Drive), se ofrece abrirla. */
async function apCarGuardarDatos(json){
  await apCarEscribir(AP_CAR_DATOS,json);
  try{const f=await apCarLeer(AP_CAR_DATOS);localStorage.setItem('ap_car_ms',String(f.lastModified));}catch(_){}
  AP_CAR.datosNuevos=null;
}
async function apCarMirarDatos(){
  AP_CAR.datosNuevos=null;
  if(!AP_CAR.ok)return;
  try{
    const f=await apCarLeer(AP_CAR_DATOS);let ms=0;try{ms=+localStorage.getItem('ap_car_ms')||0;}catch(_){}
    if(f.lastModified<=ms+2000)return;
    const j=JSON.parse(await f.text());
    if(j&&j.app==='contabilidad-aplo'&&j.datos&&JSON.stringify(apNorm(j.datos))!==apState())AP_CAR.datosNuevos={fecha:j.fecha||'',ms:f.lastModified,n:(j.datos.movs||[]).length};
  }catch(_){}
}
async function apCarAbrirDatos(){
  try{const f=await apCarLeer(AP_CAR_DATOS);try{localStorage.setItem('ap_car_ms',String(f.lastModified));}catch(_){}AP_CAR.datosNuevos=null;importData(f);}
  catch(e){toast('No he podido leer los datos de la carpeta',false);}
}
function apCarNoAbrir(){try{if(AP_CAR.datosNuevos)localStorage.setItem('ap_car_ms',String(AP_CAR.datosNuevos.ms));}catch(_){}AP_CAR.datosNuevos=null;goTab(TAB);}
/* Avisos de la carpeta (salen arriba en las pestañas) */
function apBannerCarpeta(){
  if(AP_CAR.h&&!AP_CAR.ok)return`<div class="note warn">📁 La carpeta de la tesorería «<b>${esc(AP_CAR.h.name)}</b>» está desconectada: el navegador pide permiso cada vez que abres la app. <button class="btn btn-sm bp-btn" id="car-conectar" onclick="apCarpetaConectar()">Conectar</button></div>`;
  if(AP_CAR.datosNuevos)return`<div class="note warn">📂 En la carpeta «<b>${esc(AP_CAR.h.name)}</b>» hay datos guardados ${AP_CAR.datosNuevos.fecha?'el <b>'+esc(AP_CAR.datosNuevos.fecha)+'</b>':''} (${N(AP_CAR.datosNuevos.n)} movimientos) más nuevos que el último guardado de este navegador: quizá se guardaron desde otro ordenador. <div class="acts"><button class="btn btn-sm bp-btn" id="car-abrir" onclick="apCarAbrirDatos()">📂 Abrir los de la carpeta</button><button class="btn btn-sm" onclick="apCarNoAbrir()">No, seguir con los de aquí</button></div></div>`;
  return'';
}
/* Recuadro de la carpeta (en 📎 Facturas y en ⚙️ Ajustes) */
function apCarpetaHTML(){
  const ej=`<pre class="car-arbol">📁 ${esc(AP_CAR.h?AP_CAR.h.name:'02. Tesorería y contabilidad')}
 ├ 📄 ${apNombreApp()}   (la app)
 ├ 📄 ${AP_CAR_DATOS}   (💾 Guardar)
 └ 📁 ${AP_CAR_FACT}
    └ 📁 2026${S.carOrden==='a'?'':'\n       └ 📁 Viajes y representación'}
${S.carOrden==='a'?'       ':'          '}└ 📄 2026-003 HOTEL ATOCHA 142,50 €.pdf</pre>`;
  if(SRV.on)return`<p class="mtext">📁 Con el servidor, las facturas se guardan en él (cada sección en la suya) y no se usa la carpeta del ordenador. «📦 Descargar todas (ZIP)» te da una copia ordenada.</p>`;
  if(!apCarPosible())return`<p class="mtext">📁 <b>Carpeta de la tesorería</b>: para tener la app, los datos y las facturas ordenadas en subcarpetas en tu ordenador o en Google Drive, guarda la app (<b>${esc(apNombreApp())}</b>) en esa carpeta y ábrela desde el ordenador con <b>Chrome o Edge</b>. Desde ahí podrás elegir la carpeta${apCarNavegadorNo()?': '+apCarChrome():' (aquí, dentro de claude.ai, el navegador no lo permite)'}. Mientras tanto, «📦 Descargar todas (ZIP)» te da las facturas con el mismo orden.</p>`;
  if(!AP_CAR.h)return`<p class="mtext" style="margin-bottom:8px">📁 <b>Carpeta de la tesorería</b>: elige una carpeta de tu ordenador o de Google Drive (con «Google Drive para ordenador» aparece como una unidad más, por ejemplo «G:\\Mi unidad\\APLO\\02. Tesorería y contabilidad») — una carpeta, no la unidad entera: el navegador no deja usar «C:\\» ni «G:\\», sí por ejemplo «C:\\APLO\\Tesorería» — y la app guardará en ella los datos y cada factura, ordenada en subcarpetas:</p>${ej}
    <div class="factions" style="justify-content:flex-start;margin-top:8px"><button class="btn bp-btn" id="car-elegir" onclick="apCarpetaElegir()">📁 Elegir la carpeta de la tesorería</button></div>`;
  if(!AP_CAR.ok)return`<p class="mtext">📁 Carpeta de la tesorería: <b>«${esc(AP_CAR.h.name)}»</b> (desconectada: el navegador pide permiso cada vez que abres la app).</p>
    <div class="factions" style="justify-content:flex-start;margin-top:8px"><button class="btn bp-btn" onclick="apCarpetaConectar()">Conectar</button><button class="btn btn-sm" onclick="apCarpetaElegir()">Elegir otra</button><button class="btn btn-sm" onclick="apCarpetaOlvidar()">Dejar de usarla</button></div>`;
  return`<p class="mtext" style="margin-bottom:8px">📁 Carpeta de la tesorería: <b>«${esc(AP_CAR.h.name)}»</b> ✓. Las facturas se guardan ahí, ordenadas (y si cambias su pago o su partida, se mueven solas); 💾 Guardar deja allí los datos. Las facturas que quites de la lista pasan a «${AP_CAR_FACT}\\${AP_CAR_QUIT}».</p>${ej}
    <div class="fr" style="margin:8px 0"><label>Subcarpetas de las facturas</label><div class="chips"><button class="chp${S.carOrden==='a'?'':' on'}" onclick="apCarOrden('ap')">Año y partida</button><button class="chp${S.carOrden==='a'?' on':''}" onclick="apCarOrden('a')">Solo año</button></div></div>
    <div class="factions" style="justify-content:flex-start;margin-top:0"><button class="btn btn-sm" onclick="apCarpetaOrdenarYa()">🔄 Ordenar la carpeta ahora</button><button class="btn btn-sm" onclick="apCarpetaElegir()">Elegir otra</button><button class="btn btn-sm" onclick="apCarpetaOlvidar()">Dejar de usarla</button></div>`;
}
function apCarOrden(v){if(S.carOrden===v)return;S.carOrden=v;stor();goTab(TAB);toast('📁 Las facturas se ordenan ahora por '+(v==='a'?'año':'año y partida'));}
async function apCarpetaOrdenarYa(){
  const r=await apCarpetaOrdenar();goTab(TAB);
  toast(r.error?'⚠ No se pudo ordenar: '+r.error:'🔄 Carpeta ordenada'+(r.escritos+r.movidos+r.quitadas?': '+[r.escritos?N(r.escritos)+' copiadas':'',r.movidos?N(r.movidos)+' movidas':'',r.quitadas?N(r.quitadas)+' a Quitadas':''].filter(Boolean).join(' · '):' (ya estaba todo en su sitio)')+(r.faltan?' · ⚠ a '+N(r.faltan)+' les falta el archivo':''),!r.error&&!r.faltan);
}
