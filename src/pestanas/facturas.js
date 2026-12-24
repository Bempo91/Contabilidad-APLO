/* FACTURAS: los PDF (o fotos) de facturas y justificantes, numerados por año («2026-001») y asociados a sus pagos.
   Añadir (arrastrando o eligiendo varios): el lector (src/nucleo/lector_facturas.js) saca proveedor, NIF, fecha, total,
   nº, IBAN y concepto; si un pago encaja seguro se asocia solo, si no se propone (💡); al asociarla, el proveedor y su
   NIF van al Modelo 347 y el pago se clasifica con lo que dice la factura. Ver el documento
   (pdf.js lo dibuja página a página), editar su número, fecha y nota, asociar o quitar pagos, descargar uno o todos
   (ZIP ordenado) y recuperarlos de un ZIP. El almacén y la lectura del PDF están en src/nucleo/documentos.js. */
let FF={y:'',e:'',q:''},DOC_RES=null;   // año, estado ('' todas · 'sin' sin asociar · 'sug' con sugerencia · 'con' asociadas), búsqueda
function renderFacturas(){
  const c=document.getElementById('content');
  const mp=apDocsPorMov(),an=[...new Set([...S.docs.map(apDocAnio).filter(Boolean),...apAnios()])].sort().reverse();
  if(FF.y&&!an.includes(FF.y))FF.y='';
  const docs=apDocsFiltrados(),sugs=S.docs.filter(d=>apDocSugerencia(d)),sinA=S.docs.filter(d=>!d.movs.length).length;
  const ySj=FF.y||an[0]||'',sj=S.movs.filter(m=>(!ySj||m.f.startsWith(ySj))&&apNecesitaJust(m)&&!mp.has(m.id)).length;
  const res=DOC_RES;DOC_RES=null;
  const viejas=apDocsPorLeer().length;
  c.innerHTML=apBannerEjemplo()+`
    <label class="drop" id="doc-drop" for="doc-file" tabindex="0" onkeydown="if(event.key==='Enter')document.getElementById('doc-file').click()">
      <span class="big">📎</span><b>Elige o arrastra aquí las facturas y justificantes</b>
      <span>PDF o fotos (JPG, PNG) · puedes añadir varios a la vez · la app lee en el PDF el proveedor, su NIF, la fecha y el total, la asocia a su pago y la apunta en el Modelo 347</span></label>
    <input type="file" id="doc-file" accept=".pdf,application/pdf,image/png,image/jpeg,image/webp,image/gif" multiple hidden onchange="apDocsSubir(this.files);this.value=''">
    <input type="file" id="doc-zip" accept=".zip,application/zip" hidden onchange="apDocsZipLeer(this.files[0]);this.value=''">
    <div id="doc-res">${res||''}</div>
    ${viejas?`<div class="note">🔎 Hay <b>${N(viejas)}</b> factura${viejas===1?'':'s'} guardada${viejas===1?'':'s'} antes de la última mejora del lector (ahora lee también los escaneos y las fotos). <button class="btn btn-sm bp-btn" id="doc-releer" onclick="apDocsReleerTodas()">🔎 Leerlas ahora</button></div>`:''}
    <div class="note" id="doc-alm">⏳ Comprobando dónde se guardan las facturas…</div>
    <div class="kpi-grid">
      <div class="kpi"><div class="kpi-label">Facturas guardadas</div><div class="kpi-val">${N(S.docs.length)}</div><div class="kpi-sub">${N(S.docs.filter(d=>d.movs.length).length)} asociadas a un pago</div></div>
      <div class="kpi clk${sinA?' warn':''}" onclick="FF.e='sin';renderFacturas()" title="Ver las que no tienen pago"><div class="kpi-label">Sin asociar</div><div class="kpi-val${sinA?' gold':''}">${N(sinA)}</div><div class="kpi-sub">${sugs.length?N(sugs.length)+' con un pago propuesto':sinA?'elige su pago':'todas tienen pago ✓'}</div></div>
      <div class="kpi clk${sj?' warn':''}" onclick="goMovs({t:'sj',y:'${esc(ySj)}'})" title="Ver los pagos que no tienen factura ni justificante"><div class="kpi-label">Pagos sin justificante${ySj?' en '+esc(ySj):''}</div><div class="kpi-val${sj?' gold':''}">${N(sj)}</div><div class="kpi-sub">${sj?'pulsa para verlos y adjuntarlos':'todos tienen justificante ✓'}</div></div>
    </div>
    <div class="frow">
      <div class="chips" role="group" aria-label="Año"><button class="chp${!FF.y?' on':''}" onclick="FF.y='';renderFacturas()">Todas</button>${an.map(y=>`<button class="chp${FF.y===y?' on':''}" onclick="FF.y='${y}';renderFacturas()">${y}</button>`).join('')}</div>
      <select class="fin" id="doc-e" aria-label="Estado" onchange="FF.e=this.value;renderFacturas()"><option value="">Asociadas y sin asociar</option><option value="sin"${FF.e==='sin'?' selected':''}>Sin asociar</option><option value="sug"${FF.e==='sug'?' selected':''}>Con un pago propuesto</option><option value="con"${FF.e==='con'?' selected':''}>Asociadas</option></select>
      <input class="fin grow" type="search" placeholder="🔎 Buscar nº, nombre, nota o pago…" value="${esc(FF.q)}" oninput="FF.q=this.value;clearTimeout(MV_QT);MV_QT=setTimeout(()=>{renderFacturas();const i=document.querySelector('#content input[type=search]');if(i){i.focus();i.setSelectionRange(i.value.length,i.value.length);}},250)" aria-label="Buscar">
      ${sugs.length?`<button class="btn btn-sm bp-btn" id="doc-sug-ok" onclick="apDocsAceptarSug()">✅ Aceptar ${sugs.length===1?'el pago propuesto':'los '+N(sugs.length)+' pagos propuestos'}</button>`:''}
    </div>
    ${docs.length?`<div class="tbl-wrap"><table class="doc-tbl"><thead><tr><th>Nº</th><th>Documento</th><th>Fecha</th><th>Pago</th><th></th></tr></thead><tbody>${docs.map(d=>apFilaDoc(d)).join('')}</tbody></table></div>`
      :`<div class="note">${S.docs.length?'No hay facturas con estos filtros.':'Todavía no hay ninguna factura. Arrástralas al recuadro de arriba o, en 📋 Movimientos, pulsa 📎 en un pago.'}</div>`}
    <details class="card"${AP_CAR.ok?'':' open'}><summary class="tbl-hd" style="cursor:pointer"><h3>📁 Carpeta de la tesorería y copia de las facturas</h3></summary><div class="card-bd">
      ${apCarpetaHTML()}
      <div class="stitle">Copia en un ZIP</div>
      <p class="mtext" style="margin-bottom:10px">Los PDF no van dentro de la copia 💾 (pesarían mucho). El ZIP sale con el mismo orden que la carpeta («2026/Viajes y representación/2026-003 HOTEL ATOCHA 142,50 €.pdf»): sirve de copia de seguridad, para la gestoría o para subirlo a Drive. Con «Recuperar» se vuelven a meter en la app (por ejemplo, en otro ordenador después de abrir la copia 💾).</p>
      <div class="factions" style="justify-content:flex-start;margin-top:0"><button class="btn" id="doc-zip-btn" onclick="apDocsZipDescargar()" ${S.docs.length?'':'disabled'}>📦 Descargar todas (ZIP)</button><button class="btn" onclick="document.getElementById('doc-zip').click()">📂 Recuperar de un ZIP</button><button class="btn btn-sm" onclick="apDocsLimpiar()">🧹 Liberar espacio</button></div></div></details>`;
  apDocCarRellenar();
  const d=document.getElementById('doc-drop');
  ['dragenter','dragover'].forEach(ev=>d.addEventListener(ev,e=>{e.preventDefault();d.classList.add('on');}));
  ['dragleave','drop'].forEach(ev=>d.addEventListener(ev,e=>{e.preventDefault();d.classList.remove('on');}));
  d.addEventListener('drop',e=>{const fs=e.dataTransfer&&e.dataTransfer.files;if(fs&&fs.length)apDocsSubir(fs);});
  apAssets().then(as=>{const el=document.getElementById('doc-alm');if(!el)return;
    if(SRV.on){el.className='note ok';el.innerHTML='☁️ Las facturas de «<b>'+esc(apSecNombre(SRV.sec))+'</b>» se guardan en el servidor: las ve quien tenga acceso a esta sección (y queda una copia en este navegador). «📦 Descargar todas (ZIP)» te da una copia ordenada.';return;}
    if(AP_CAR.ok){el.className='note ok';el.innerHTML='📁 Cada factura que adjuntas se guarda sola en tu carpeta <b>«'+esc(AP_CAR.h.name)+'»</b>, con su número: «'+AP_CAR_FACT+(S.carOrden==='a'?'/Año/':'/Año/Partida/')+'2026-001 Proveedor importe.pdf» (y una copia en el navegador). Si cambias su pago, su partida o su fecha, se mueve sola.';return;}
    if(!as&&AP_CAR.h){el.className='note warn';el.innerHTML='📁 Tu carpeta <b>«'+esc(AP_CAR.h.name)+'»</b> está desconectada (el navegador pide permiso cada vez que abres la app): mientras tanto, las facturas nuevas se quedan solo en este navegador. <button class="btn btn-sm bp-btn" onclick="apCarpetaConectar()">Conectar</button>';return;}
    if(!as&&apCarPosible()){el.className='note warn';el.innerHTML='💻 Ahora las facturas se guardan solo <b>dentro de este navegador</b> (no las ves en ninguna carpeta). Para que cada una se guarde sola en la carpeta donde tienes la app, ordenada por año y partida, elige esa carpeta una vez: <button class="btn btn-sm bp-btn" id="car-elegir-alm" onclick="apCarpetaElegir()">📁 Elegir la carpeta de la app</button>';return;}
    if(!as&&apCarNavegadorNo()){el.className='note warn';el.innerHTML='💻 Ahora las facturas se guardan solo <b>dentro de este navegador</b> (no las ves en ninguna carpeta). Para que se guarden solas en la carpeta de la app: '+apCarChrome()+'.';return;}
    el.className='note '+(as?'ok':'');
    el.innerHTML=as?'☁️ Las facturas se guardan en <b>claude.ai</b>, junto a esta app: no se pierden aunque borres el navegador y las ves desde cualquier ordenador. Aun así, descarga el ZIP de vez en cuando (abajo).'
      :'💻 Las facturas se guardan en <b>este navegador</b>. Descarga el ZIP de vez en cuando (abajo): si se borra el navegador, con él las recuperas.';});
}
function apDocsFiltrados(){
  const q=norm(FF.q);
  return S.docs.filter(d=>{
    if(FF.y&&apDocAnio(d)!==FF.y)return false;
    if(FF.e==='sin'&&d.movs.length)return false;
    if(FF.e==='con'&&!d.movs.length)return false;
    if(FF.e==='sug'&&!apDocSugerencia(d))return false;
    if(q&&!norm([d.num,d.nom,d.nota,d.emi,d.nif,d.nfac,d.con,...d.movs.map(apMov).filter(Boolean).map(m=>m.con+' '+m.obs)].join(' ')).includes(q))return false;
    return true;
  }).sort((a,b)=>a.num<b.num?1:a.num>b.num?-1:0);
}
function apMovCorto(m){return`<span class="mut">${FD(m.f)}</span> · ${esc(String(apDes(m)).slice(0,60))} · <b class="${m.imp>0?'pos':''}">${ES(m.imp)}</b>`;}
/* Lo leído de la factura en una línea: «Embutidos Inventados · NIF 01234567L · factura 2026/9 · 3.630,00 €» */
function apDocDatos(d){
  return[d.emi?esc(d.emi):'',d.nif?'NIF <span class="mono">'+esc(d.nif)+'</span>':'',d.nfac?(d.cl==='fac'?'factura ':'nº ')+esc(d.nfac):'',d.tot?'<b>'+E(d.tot/100)+'</b>':''].filter(Boolean).join(' · ');
}
/* Lo pagado por los pagos de un documento, en céntimos, y si no cuadra con su total */
function apDocPagado(d){return d.movs.map(apMov).filter(Boolean).reduce((s,m)=>s+Math.abs(cents(m.imp)),0);}
function apDocDescuadre(d){
  const p=apDocPagado(d);if(!d.tot||!d.movs.length||!p||p===d.tot)return 0;
  /* un pago que reembolsa varias hojas o facturas a la vez: cuadra si entre todas suman lo pagado */
  const ids=new Set(d.movs),gr=S.docs.filter(x=>x.movs.some(id=>ids.has(id)));
  if(gr.length>1&&gr.every(x=>x.movs.every(id=>ids.has(id)))&&gr.reduce((s,x)=>s+(x.tot||0),0)===p)return 0;
  return p;
}
/* Qué decir si no cuadra: un pago mayor puede llevar varias facturas u hojas (asócialas también a él) */
function apDocDescuadreTxt(d,p){
  const otras=S.docs.filter(x=>x!==d&&x.movs.some(id=>d.movs.includes(id))),suma=d.tot+otras.reduce((s,x)=>s+(x.tot||0),0);
  if(p>d.tot)return'El pago es de '+E(p/100)+(otras.length?' y sus '+N(otras.length+1)+' documentos suman '+E(suma/100):' y esta factura, de '+E(d.tot/100))+': si ese pago incluye otras facturas u hojas de gastos, asócialas también a él';
  return'El total de la factura ('+E(d.tot/100)+') no es lo pagado ('+E(p/100)+')';
}
function apFilaDoc(d){
  const ms=d.movs.map(apMov).filter(Boolean),sug=ms.length?null:apDocSugerencia(d),dat=apDocDatos(d),desc=apDocDescuadre(d);
  const pago=ms.length?ms.map(m=>`<div class="doc-mov">🔗 ${apMovCorto(m)}${m.cat?` <span class="mut">· ${esc(apCatLbl(m.cat))}</span>`:''}</div>`).join('')
    :sug?`<div class="doc-mov sug"><span>💡 ¿Es este? ${apMovCorto(sug)}</span><button class="btn btn-sm bp-btn" onclick="apDocAsociar('${d.id}','${sug.id}')">Asociar</button></div>`
    :`<span class="gold">Sin pago</span> <button class="btn btn-sm" onclick="apDocModal('${d.id}')">Elegir el pago…</button>`;
  return`<tr id="doc-${d.id}"><td class="mono" style="white-space:nowrap"><b>${esc(d.num)}</b></td>
    <td class="con"><button class="lnk doc-nom" onclick="apDocVer('${d.id}')" title="Ver el documento">${d.tipo==='application/pdf'?'📄':'🖼️'} ${esc(d.nom)}</button>${dat?`<small class="doc-dat">${d.hg?'🚗 Hoja de gastos · ':d.cl==='jus'?'🧾 Justificante · ':''}${dat}</small>`:''}${d.nota?`<small class="nota">📝 ${esc(d.nota)}</small>`:''}${desc?`<small class="kol">⚠ ${esc(apDocDescuadreTxt(d,desc))}</small>`:''}${d.a||d.loc||d.srv?'':'<small class="kol">⚠ falta el archivo: recupéralo de un ZIP</small>'}</td>
    <td style="white-space:nowrap">${FD(d.f)}</td><td class="doc-pago">${pago}</td>
    <td class="acts-c"><button class="ico-btn" title="Ver" onclick="apDocVer('${d.id}')">👁</button><button class="ico-btn" title="Datos de la factura, nota y pagos" onclick="apDocModal('${d.id}')">✏️</button><button class="ico-btn" title="Descargar" onclick="apDocBajar('${d.id}')">⬇️</button><button class="ico-btn" title="Eliminar la factura" onclick="apDocBorrar('${d.id}')">🗑</button></td></tr>`;
}
function apDoc(id){return S.docs.find(d=>d.id===id)||null;}
/* Resumen de un documento recién añadido: lo leído, su pago (y por qué), lo apuntado en el 347 y el concepto */
function apDocResumen(d,res,porque){
  const ms=d.movs.map(apMov).filter(Boolean),r=res||{};
  const cab=`<b>${esc(d.num)}</b> · ${d.hg?'Hoja de gastos':d.cl==='fac'?'Factura':d.cl==='jus'?'Justificante':'Documento'}${d.emi?' de <b>'+esc(d.emi)+'</b>':''}${d.nif?' (NIF <span class="mono">'+esc(d.nif)+'</span>)':''}${d.nfac?' nº '+esc(d.nfac):''}${d.f?' del '+FD(d.f):''}${d.tot?' · total <b>'+E(d.tot/100)+'</b>':''}`;
  const l=[cab];
  if(ms.length)l.push('🔗 '+(porque?'Asociada sola a su pago: ':'Pago: ')+ms.map(apMovCorto).join(' · ')+(porque?' <span class="mut">('+esc(porque)+')</span>':''));
  else{const s=apDocSugerencia(d);l.push(s?`💡 ¿Es este pago? ${apMovCorto(s)} <button class="btn btn-sm bp-btn" onclick="apDocAsociar('${d.id}','${s.id}')">Asociar</button>`:`Sin pago: <button class="btn btn-sm" onclick="apDocModal('${d.id}')">Elegir el pago…</button>`);}
  if(r.ter)l.push('🧾 Modelo 347: '+esc(r.ter)+(r.junta?' (junto con lo que ya tenía ese NIF)':''));
  if(r.aviso)l.push('<span class="kol">⚠ '+esc(r.aviso)+'</span>');
  if(d.esc)l.push(d.ocr?'📷 Era un escaneo: leído como imagen. Revisa los datos en ✏️ por si el lector ha confundido alguna letra o cifra.':'<span class="kol">📷 Es un escaneo y no se ha podido leer. Escribe los datos en ✏️: mientras escribes el total y la fecha, la app te propone el pago.</span>');
  if(r.cat)l.push('🏷️ El pago pasa a «'+esc(r.cat)+'» por lo que dice '+(d.hg?'la hoja de gastos':'la factura'));
  const desc=apDocDescuadre(d);if(desc)l.push(`<span class="kol">⚠ ${esc(apDocDescuadreTxt(d,desc))}</span>`);
  return'<li>'+l.join('<br>')+'</li>';
}
/* Dónde ha quedado guardado y, si aún no hay carpeta, ofrecer elegir la de la app (o conectarla) */
function apDocAvisoCarpeta(ds){
  if(!ds.length)return'';
  return`<div class="doc-car" data-docs="${ds.map(d=>d.id).join(',')}">${apDocCarTexto(ds)}</div>`;
}
/* Dónde ha quedado la factura en la carpeta: guardada (con su ruta), guardándose, error, carpeta desconectada o sin elegir */
function apDocCarTexto(ds){
  ds=ds.filter(Boolean);if(!ds.length)return'';
  const ruta=d=>`<span class="mono">${esc(apDocRutaCarpeta(d).replace(/\//g,' › '))}</span>`,mas=ds.length>1?' y '+N(ds.length-1)+' más, cada una en su subcarpeta':'';
  if(SRV.on)return ds.every(d=>d.srv)?`☁️ Guardada${ds.length>1?'s':''} en el servidor («${esc(apSecNombre(SRV.sec))}»): la${ds.length>1?'s':''} ve quien tenga acceso a esta sección.`:`⚠ No se ha${ds.length>1?'n':''} podido subir al servidor: está${ds.length>1?'n':''} en este navegador y se subirá${ds.length>1?'n':''} sola${ds.length>1?'s':''} al volver la conexión.`;
  if(AP_CAR.ok&&AP_CAR.h){
    if(ds.every(d=>AP_CAR.en.get(d.num)===apDocRutaCarpeta(d)))return`📁 Guardada${ds.length>1?'s':''} en tu carpeta «<b>${esc(AP_CAR.h.name)}</b>»: ${ruta(ds[0])}${mas}`;
    if(AP_CAR.err)return`⚠ No se ha podido guardar en tu carpeta «<b>${esc(AP_CAR.h.name)}</b>» (${esc(AP_CAR.err)}). <button class="btn btn-sm" onclick="apCarpetaOrdenarYa()">🔄 Intentarlo otra vez</button>`;
    return`⏳ Guardándola en tu carpeta «<b>${esc(AP_CAR.h.name)}</b>»: ${ruta(ds[0])}${mas}`;
  }
  if(apCarNavegadorNo())return`<div class="note warn" style="margin-top:6px">⚠ ${ds.length>1?'Están':'Está'} guardada${ds.length>1?'s':''} solo <b>dentro de este navegador</b>, no en una carpeta. Para que cada factura se guarde sola en la carpeta de la app (como ${ruta(ds[0])}), ${apCarChrome()}, y elige allí la carpeta.</div>`;
  if(!apCarPosible())return`<span class="mut">📁 Para que se guarde${ds.length>1?'n':''} sola${ds.length>1?'s':''} en la carpeta de la app como ${ruta(ds[0])}, abre la app desde el ordenador con Chrome o Edge y elige esa carpeta (abajo, «📁 Carpeta de la tesorería»).</span>`;
  if(AP_CAR.h)return`📁 Tu carpeta «<b>${esc(AP_CAR.h.name)}</b>» está desconectada (el navegador pide permiso cada vez que abres la app): <button class="btn btn-sm bp-btn" id="car-conectar-res" onclick="apCarpetaConectar()">🔌 Conectar y guardarla</button> <span class="mut">irá a ${ruta(ds[0])}</span>`;
  return`<div class="note warn" style="margin-top:6px">⚠ ${ds.length>1?'Están':'Está'} guardada${ds.length>1?'s':''} solo <b>dentro de este navegador</b>, todavía no en tu carpeta. Para que cada factura se guarde sola, con su número, en la carpeta donde tienes la app (esta iría a ${ruta(ds[0])}), elige esa carpeta <b>una vez</b>: <button class="btn btn-sm bp-btn" id="car-elegir-res" onclick="apCarpetaElegir()">📁 Elegir la carpeta de la app</button><br><span class="mut">El navegador no deja que una página sepa sola en qué carpeta está ni escriba en tu ordenador sin tu permiso: por eso la primera vez la eliges tú. Al elegirla se copian también las que ya tenías, ordenadas.</span></div>`;
}
function apDocCarRellenar(){
  try{document.querySelectorAll('.doc-car[data-docs]').forEach(el=>{el.innerHTML=apDocCarTexto(el.dataset.docs.split(',').map(apDoc));});}catch(_){}
}
/* Añadir archivos desde la pestaña (o desde un pago, con movId) */
async function apDocsSubir(files,movId){
  const n=files.length;if(!n)return;
  toast('⏳ Leyendo y guardando '+(n===1?'el documento':N(n)+' documentos')+'…',true,60000);
  const r=await apDocsAnadir(files,movId);
  if(r.nuevos.length&&AP_CAR.h){
    /* el navegador solo deja pedir permiso justo después de un clic: si no da tiempo, queda el botón «Conectar y guardarla» */
    if(!AP_CAR.ok&&AP_CAR.h.requestPermission){try{AP_CAR.ok=(await AP_CAR.h.requestPermission({mode:'readwrite'}))==='granted';if(AP_CAR.ok)await apCarMirarDatos();}catch(_){AP_CAR.ok=false;}}
    if(AP_CAR.ok){clearTimeout(AP_CAR_T);await apCarpetaOrdenar();}
  }
  const partes=[r.nuevos.length?'<b>'+N(r.nuevos.length)+'</b> '+(r.nuevos.length===1?'documento nuevo':'documentos nuevos'):'',r.repetidos?N(r.repetidos)+' ya estaba'+(r.repetidos===1?'':'n')+' guardado'+(r.repetidos===1?'':'s'):'',r.recuperados?N(r.recuperados)+' recuperado'+(r.recuperados===1?'':'s'):'',r.auto.length?'<b>'+N(r.auto.length)+'</b> asociado'+(r.auto.length===1?'':'s')+' solo'+(r.auto.length===1?'':'s')+' a su pago':''].filter(Boolean);
  const ds=[...r.nuevos,...S.docs.filter(d=>r.res[d.id]&&!r.nuevos.includes(d))];
  const lis=ds.map(d=>apDocResumen(d,r.res[d.id],r.porque[d.id]));
  const sug=r.nuevos.filter(d=>apDocSugerencia(d)).length;
  const html=`<div class="note ${r.errores.length?'warn':'ok'}">${partes.length?'✓ '+partes.join(' · ')+'.':''}${sug>1?' Revisa los pagos propuestos (💡) y pulsa «Asociar» o «✅ Aceptar».':''}
    ${lis.length?'<ul class="doc-res">'+lis.join('')+'</ul>':''}
    ${r.nifPropio?'<div>🏛️ NIF de la asociación: <b class="mono">'+esc(r.nifPropio)+'</b> (leído en la factura, junto a su nombre; lo puedes cambiar en ⚙️ Ajustes).</div>':''}
    ${apDocAvisoCarpeta(r.nuevos)}${r.errores.length?'<br>⚠ No se han podido guardar: '+r.errores.map(esc).join(' · '):''}</div>`;
  toast(r.errores.length&&!partes.length?'⚠ No se ha guardado ningún documento':'📎 '+(partes.join(' · ').replace(/<\/?b>/g,'')||'Hecho')+apRecuerda(),!r.errores.length||!!partes.length,4000);
  if(TAB==='docs'){DOC_RES=html;renderFacturas();}
  else{
    goTab(TAB);
    const hay=ds.some(d=>apDocDatos(d)||Object.keys(r.res[d.id]||{}).length);
    if(!movId)DOC_RES=html;
    else if(hay)openModal(`<div class="mtitle">📎 Documento adjuntado<button class="mclose" onclick="closeModal()" aria-label="Cerrar">✕</button></div>${html}
      <div class="factions"><button class="btn izq" onclick="closeModal();goTab('docs')">Ver en 📎 Facturas</button><button class="btn bp-btn" id="doc-res-ok" onclick="closeModal()">Hecho</button></div>`);
  }
  apDocCarRellenar();
  return r;
}
function apDocAsociar(id,movId){
  const d=apDoc(id);if(!d||d.movs.includes(movId))return;
  d.movs.push(movId);const r=apDocTrasAsociar(d);stor();if(TAB==='docs')renderFacturas();
  toast('🔗 Asociada al pago'+(r.ter?' · Modelo 347: '+r.ter:'')+(r.cat?' · '+r.cat:''),true,r.ter||r.cat?5000:undefined);
  if(r.aviso)setTimeout(()=>toast('⚠ '+r.aviso,false,9000),50);
}
function apDocQuitarMov(id,movId){
  const d=apDoc(id);if(!d)return;d.movs=d.movs.filter(x=>x!==movId);
  const m=apMov(movId);if(m&&!m.man)apAplicar([m]);
  stor();apDocModal(id,1);if(TAB==='docs')renderFacturas();
}
function apDocsAceptarSug(){
  let n=0;S.docs.filter(d=>!d.movs.length).forEach(d=>{const m=apDocSugerencia(d);if(m){d.movs.push(m.id);apDocTrasAsociar(d);n++;}});
  stor();renderFacturas();toast('🔗 '+N(n)+(n===1?' factura asociada':' facturas asociadas')+' a su pago');
}
/* 🔎 Volver a leer: todas las de una versión anterior del lector, o una (desde ✏️) */
async function apDocsReleerTodas(){
  toast('⏳ Leyendo las facturas…',true,60000);
  const r=await apDocsReleer();
  DOC_RES=`<div class="note ok">🔎 ${r.n?'<b>'+N(r.n)+'</b> factura'+(r.n===1?' leída':'s leídas')+' otra vez: proveedor, NIF, fecha y total (y, si tienen pago, apuntadas en el Modelo 347). En las que ya habías revisado tú, solo se ha rellenado lo que faltaba.':'No había ninguna que leer.'}${r.falta?' ⚠ A '+N(r.falta)+' les falta el archivo en este ordenador: recupéralas de un ZIP.':''}${r.ocrNo?' ⚠ Los escaneos no se han podido leer: '+esc(r.ocrNo)+'.':''}${S.docs.some(d=>!d.movs.length&&apDocSugerencia(d))?' Mira los pagos propuestos (💡).':''}</div>`;
  toast('🔎 Hecho',true,2000);goTab('docs');
}
async function apDocReleerUno(id){
  const r=await apDocsReleer([id]);
  if(r.n){toast('🔎 Leída otra vez');apDocModal(id);}else if(r.ocrNo)toast('⚠ Es un escaneo y no se ha podido leer: '+r.ocrNo,false,12000);else toast('El archivo de esta factura no está aquí: recupéralo de un ZIP',false);
}
/* Ventana de un documento: miniatura, nº, datos de la factura, nota, sus pagos y los candidatos */
let DOC_Q='',DOC_QID='';
/* Lo escrito en la ventana y aún sin guardar ({id, v}): sirve para proponer el pago mientras se escribe y para no
   perderlo al asociar o quitar un pago (la ventana se vuelve a dibujar). seguir=1: la misma ventana, con lo escrito */
let DOC_BORR=null;
function apDocFormLeer(id){
  const g=x=>document.getElementById(x);if(!g('dc-num'))return;
  DOC_BORR={id,v:{num:g('dc-num').value,f:g('dc-f').value,cl:g('dc-cl').value,tot:g('dc-tot').value,emi:g('dc-emi').value,nif:g('dc-nif').value,nfac:g('dc-nfac').value,nota:g('dc-nota').value}};
}
/* La factura con lo escrito en la ventana (sin guardar), para buscarle el pago */
function apDocBorrador(d){
  if(!DOC_BORR||DOC_BORR.id!==d.id)return d;
  const v=DOC_BORR.v,tt=String(v.tot||'').trim(),t=tt?apNumero(tt):0,nif=String(v.nif||'').replace(/[\s.\-]+/g,'').toUpperCase();
  return{...d,f:v.f||d.f,cl:v.cl,hg:v.cl==='jus'?d.hg:0,emi:String(v.emi||'').trim(),nif:apNifValido(nif)||nif,tot:t?cents(Math.abs(t)):0,nota:String(v.nota||'').trim()};
}
function apDocFormCambia(id){apDocFormLeer(id);apDocCandHTML(id);}
function apDocModal(id,seguir){
  const d=apDoc(id);if(!d)return;
  if(DOC_QID!==id){DOC_Q='';DOC_QID=id;}
  if(!seguir||!DOC_BORR||DOC_BORR.id!==id)DOC_BORR=null;
  const bv=DOC_BORR?DOC_BORR.v:null,val=(k,def)=>bv?bv[k]:def,cl0=val('cl',d.cl||'');
  const ms=d.movs.map(x=>[x,apMov(x)]),mp=apTerMapa(),pagos=ms.map(([,m])=>m).filter(Boolean);
  const nifs=(d.nifs||[]).filter(n=>n!==d.nif&&n!==S.nif).map(n=>{
    const sin=pagos.map(m=>apTercero(m,mp)).filter(t=>t&&!t.nif&&t.k!=='§BANCO');
    return`<span class="badge bz mono">${esc(n)}</span>${sin.length?` <button class="lnk" onclick="apDocNifTercero('${d.id}','${esc(n)}')">ponérselo a «${esc(sin[0].n)}» (Modelo 347)</button>`:''}`;
  }).join(' ');
  const avisos=[],desc=apDocDescuadre(d);
  if(desc)avisos.push(apDocDescuadreTxt(d,desc)+'.');
  if(d.nif&&!apNifValido(d.nif))avisos.push('El NIF «'+d.nif+'» no parece válido (la letra o el dígito de control no cuadran).');
  if(d.cl==='fac'&&d.nif)pagos.forEach(m=>{const t=apTercero(m,mp);if(t&&t.nif&&t.nif!==d.nif)avisos.push('En el Modelo 347, «'+t.n+'» tiene el NIF '+t.nif+' y la factura dice '+d.nif+'.');});
  const leido=[d.con?'concepto «'+esc(d.con)+'»':'',d.iban?'cuenta <span class="mono">'+esc(apIbanFmt(d.iban))+'</span>':'',(d.imps||[]).length?'importes '+d.imps.slice(0,5).map(v=>E(v/100)).join(', '):'',(d.fechas||[]).length?'fechas '+d.fechas.slice(0,3).map(FD).join(', '):''].filter(Boolean).join(' · ');
  openModal(`<div class="mtitle">📎 ${esc(d.num)} · ${esc(d.nom)}<button class="mclose" onclick="closeModal()" aria-label="Cerrar">✕</button></div>
    <div class="doc-cab"><div class="doc-mini" id="doc-mini" onclick="apDocVer('${d.id}')" title="Ver entero">⏳</div><div style="flex:1;min-width:0">
      <div class="fgrid"><div class="fr"><label for="dc-num">Nº de justificante</label><input id="dc-num" value="${esc(val('num',d.num))}"></div>
      <div class="fr"><label for="dc-f">Fecha de la factura</label><input id="dc-f" type="date" value="${esc(val('f',d.f))}" oninput="apDocFormCambia('${d.id}')"></div></div>
      <div class="fgrid"><div class="fr"><label for="dc-cl">Tipo</label><select id="dc-cl" onchange="apDocFormCambia('${d.id}')"><option value="fac"${cl0==='fac'?' selected':''}>🧾 Factura (va al Modelo 347)</option><option value="jus"${cl0==='jus'?' selected':''}>Justificante o comprobante</option><option value=""${!cl0?' selected':''}>Otro documento</option></select></div>
      <div class="fr"><label for="dc-tot">Total de la factura</label><input id="dc-tot" inputmode="decimal" value="${esc(val('tot',d.tot?N(d.tot/100,2):''))}" placeholder="p. ej. 1.234,56" oninput="apDocFormCambia('${d.id}')"></div></div>
      <div class="fgrid"><div class="fr"><label for="dc-emi">Proveedor (o cliente)</label><input id="dc-emi" value="${esc(val('emi',d.emi||''))}" placeholder="quién hace la factura" oninput="apDocFormCambia('${d.id}')"></div>
      <div class="fr"><label for="dc-nif">Su NIF / CIF</label><input id="dc-nif" value="${esc(val('nif',d.nif||''))}" placeholder="p. ej. B12345674" oninput="apDocFormCambia('${d.id}')"></div></div>
      <div class="fgrid"><div class="fr"><label for="dc-nfac">Nº de la factura</label><input id="dc-nfac" value="${esc(val('nfac',d.nfac||''))}"></div>
      <div class="fr"><label for="dc-nota">Nota</label><input id="dc-nota" value="${esc(val('nota',d.nota))}" placeholder="p. ej. Jamones de Navidad" oninput="apDocFormCambia('${d.id}')"></div></div>
      <p class="mut" style="font-size:12px">${d.tipo==='application/pdf'?'PDF':'Foto'} · ${N((d.tam||0)/1024)} KB · añadido el ${esc(d.alta||'')}${d.a?' · ☁️ guardado en claude.ai':''}${d.loc?' · 💻 guardado en este navegador':''}</p>
      <p class="mut" style="font-size:12px;margin-top:4px">📁 ${AP_CAR.ok&&AP_CAR.en.get(d.num)===apDocRutaCarpeta(d)?'En tu carpeta «'+esc(AP_CAR.h.name)+'»':AP_CAR.ok?'En tu carpeta «'+esc(AP_CAR.h.name)+'» irá como':'En la carpeta de la app (y en el ZIP) irá como'}: <span class="mono">${esc(apDocRutaCarpeta(d).replace(/\//g,' › '))}</span></p>
      ${leido?`<p class="mut" style="font-size:12px;margin-top:4px">Leído en el PDF: ${leido}</p>`:''}
      ${nifs?`<p style="font-size:12px;margin-top:4px">Otros NIF en el PDF: ${nifs}</p>`:''}
      ${d.esc?`<p style="font-size:12px;margin-top:4px">${d.ocr?'📷 Es un escaneo: leído como imagen. <b>Revisa los datos</b> (el lector de imágenes puede confundir alguna letra o cifra).':'📷 Es un escaneo y no se ha podido leer: escribe tú los datos; abajo te propongo el pago mientras escribes.'}</p>`:''}
      <button class="lnk" style="font-size:12px;margin-top:4px" onclick="apDocReleerUno('${d.id}')">🔎 Leer otra vez ${d.tipo==='application/pdf'?'el PDF':'la foto'}</button>
    </div></div>
    ${avisos.length?`<div class="note warn" style="margin:10px 0 0">⚠ ${avisos.map(esc).join('<br>⚠ ')}</div>`:''}
    <div class="stitle">Pagos de esta factura</div>
    ${ms.length?`<ul class="doc-movs">${ms.map(([x,m])=>`<li>${m?apMovCorto(m):'<span class="mut">(movimiento borrado)</span>'} <button class="btn btn-sm" onclick="apDocFormLeer('${d.id}');apDocQuitarMov('${d.id}','${x}')">Quitar</button></li>`).join('')}</ul>`:'<p class="mtext">Aún no está asociada a ningún pago.</p>'}
    <div class="fr" style="margin-top:10px"><label for="dc-q">Asociar a un pago</label><input id="dc-q" type="search" value="${esc(DOC_Q)}" placeholder="Busca por descripción, IBAN o importe (o elige uno de los propuestos)" oninput="DOC_Q=this.value;apDocCandHTML('${d.id}')"></div>
    <div id="dc-cand"></div>
    <div class="factions"><button class="btn bd-btn izq" onclick="apDocBorrar('${d.id}')">🗑 Eliminar</button><button class="btn" onclick="apDocBajar('${d.id}')">⬇️ Descargar</button><button class="btn" onclick="closeModal()">Cancelar</button><button class="btn bp-btn" id="dc-ok" onclick="apDocGuardar('${d.id}')">Guardar</button></div>`);
  apDocCandHTML(id);
  apDocMiniatura(d,document.getElementById('doc-mini'));
}
/* Pagos para asociar (✏️ de una factura): los 💡 propuestos (importe, cuenta, NIF, nombre, nota) y, debajo, los
   AP_DOC_CERCA pagos (cargos) más cercanos a la fecha de la factura, por orden de fecha, con una línea en el día de la
   factura. Con algo escrito en la búsqueda, solo los que encajan con ella. */
const AP_DOC_CERCA=9;
function apDocCandHTML(id){
  const d0=apDoc(id),el=document.getElementById('dc-cand');if(!d0||!el)return;
  const d=apDocBorrador(d0);   // con el total, la fecha, el proveedor, el NIF y la nota que estás escribiendo
  const q=norm(DOC_Q),qv=/^[\d.,\s€-]+$/.test(DOC_Q.trim())?apNumero(DOC_Q):null;
  const usados=apDocsPorMov(),dia=x=>Date.parse(x+'T12:00:00Z');
  const dias=n=>n===0?'el mismo día':N(Math.abs(n))+(Math.abs(n)===1?' día ':' días ')+(n>0?'después':'antes');
  const otra=m=>{const n=(usados.get(m.id)||[]).filter(o=>o.id!==d.id).length;return n?'📎 ya tiene '+(n===1?'otra factura':N(n)+' facturas'):'';};
  const fila=(x,txt)=>{const m=x.m,extra=[txt,otra(m)].filter(Boolean).join(' · ');
    return`<tr><td>${x.imp?'💡':''}</td><td>${apMovCorto(m)}${m.cat?` <span class="mut">· ${esc(apCatLbl(m.cat))}</span>`:''}${extra?`<small class="mut" style="display:block">${esc(extra)}</small>`:''}</td><td class="acts-c"><button class="btn btn-sm${x.imp?' bp-btn':''}" onclick="apDocFormLeer('${d.id}');apDocAsociar('${d.id}','${m.id}');apDocModal('${d.id}',1)">Asociar</button></td></tr>`;};
  const tabla=(f,todo)=>`<div class="prev-list"${todo?' style="max-height:none"':''}><table><tbody>${f}</tbody></table></div>`;
  if(q){
    const lista=S.movs.filter(m=>!d.movs.includes(m.id)&&(apNormCuentas(m.con+' '+(m.des||'')+' '+m.obs+' '+m.nota).includes(q)||(qv!=null&&(cents(Math.abs(m.imp))===cents(Math.abs(qv))||String(Math.abs(m.imp)).startsWith(String(Math.abs(qv))))))).sort((a,b)=>-apCrono(a,b)).slice(0,12).map(m=>({m}));
    el.innerHTML=lista.length?tabla(lista.map(x=>fila(x,'')).join(''))+'<p class="mut" style="font-size:11.5px;margin-top:4px">Resultados de la búsqueda.</p>':'<p class="mtext">Ningún pago encaja con la búsqueda.</p>';
    return;
  }
  const props=apDocCandidatos(d,8).filter(x=>x.imp||x.cuenta||x.ter||x.nom||x.tema),ya=new Set(props.map(x=>x.m.id));
  let cerca=[];
  if(d.f){const t0=dia(d.f);
    cerca=S.movs.filter(m=>m.imp<0&&!d.movs.includes(m.id)&&!ya.has(m.id)).map(m=>({m,dd:Math.round((dia(m.f)-t0)/864e5)}))
      .sort((a,b)=>Math.abs(a.dd)-Math.abs(b.dd)||b.dd-a.dd).slice(0,AP_DOC_CERCA).sort((a,b)=>a.dd-b.dd||apCrono(a.m,b.m));}
  let marca=false;
  const filasCerca=cerca.map(x=>{let h='';if(!marca&&x.dd>=0){marca=true;h=apDocMarcaFecha(d.f);}return h+fila(x,dias(x.dd));}).join('')+(marca||!cerca.length?'':apDocMarcaFecha(d.f));
  el.innerHTML=(props.length?`<p class="dc-sub">💡 Pagos propuestos</p>`+tabla(props.map(x=>fila(x,apDocRazones(x,d))).join(''))
      :`<p class="mtext">${d.tot?'No encuentro ningún pago con ese importe ni que encaje por cuenta, NIF o nombre: mira los movimientos cercanos a la fecha (abajo), revisa el total y la fecha, o búscalo arriba.':'Escribe el total y la fecha de la factura y te propongo su pago (o búscalo arriba).'}</p>`)
    +(cerca.length?`<p class="dc-sub">📅 Los ${N(cerca.length)} pagos más cercanos a la fecha de la factura (${FD(d.f)}) <span class="mut" style="font-weight:400">· los ingresos, con el buscador de arriba</span></p>`+tabla(filasCerca,1):'')
    +`<p class="mut" style="font-size:11.5px;margin-top:4px">💡 = el importe coincide con el de la factura. Los propuestos van ordenados por importe, cuenta (IBAN), NIF, nombre, lo que dice la nota del pago y cercanía de fechas. <b>Se actualiza mientras escribes</b> el total, la fecha, el proveedor, su NIF o la nota.</p>`;
}
function apDocMarcaFecha(f){return`<tr class="dc-marca"><td colspan="3">📄 <b>${FD(f)}</b> · fecha de la factura</td></tr>`;}
function apDocGuardar(id){
  const d=apDoc(id),g=x=>document.getElementById(x);if(!d)return;
  const num=g('dc-num').value.trim().slice(0,30),f=g('dc-f').value,nota=g('dc-nota').value.trim().slice(0,200);
  const cl=g('dc-cl').value,emi=g('dc-emi').value.trim().slice(0,80),nifT=g('dc-nif').value.replace(/[\s.\-]+/g,'').toUpperCase().slice(0,15),nfac=g('dc-nfac').value.trim().slice(0,30),totT=g('dc-tot').value.trim();
  if(!num){toast('Pon un número de justificante',false);return;}
  /* el nº va por años según la fecha: si la fecha pasa a otro año y el nº no lo has tocado, toma el siguiente de ese año */
  let num2=num;
  if(num===d.num&&f&&/^(19|20)\d\d-/.test(num)&&f.slice(0,4)!==num.slice(0,4))num2=apDocNum(f.slice(0,4));
  if(S.docs.some(x=>x!==d&&x.num===num2)){toast('Ese número ya lo tiene otra factura',false);return;}
  const tv=totT?apNumero(totT):0;
  if(totT&&(tv==null||!tv)){toast('El total no es un importe válido',false);return;}
  const nifOk=nifT?apNifValido(nifT):'';
  Object.assign(d,{num:num2,f:f||d.f,nota,cl,emi,nif:nifOk||nifT,nfac,tot:tv?cents(Math.abs(tv)):0});
  if(cl!=='jus')d.hg=0;   // si la pasas a factura, deja de tratarse como hoja de gastos
  d.man=1;   // datos revisados a mano: al volver a leer todas, no se pisan
  const r=apDocTrasAsociar(d);
  closeModal();DOC_Q='';DOC_BORR=null;stor();goTab(TAB);
  toast('✓ Factura guardada'+(num2!==num?' · con la fecha de '+num2.slice(0,4)+' pasa a ser la '+num2:'')+(r.ter?' · Modelo 347: '+r.ter:'')+(r.cat?' · '+r.cat:''),true,r.ter||r.cat||num2!==num?5000:undefined);
  const av=[nifT&&!nifOk?'El NIF «'+nifT+'» no parece válido (la letra o el dígito de control no cuadran): revísalo':'',r.aviso||''].filter(Boolean);
  if(av.length)setTimeout(()=>toast('⚠ '+av.join(' · '),false,9000),50);
}
function apDocBorrar(id){
  const d=apDoc(id);if(!d)return;
  const ms0=d.movs.map(apMov).filter(Boolean);
  apConfirm('🗑 Eliminar la factura','¿Eliminar «<b>'+esc(d.num+' '+d.nom)+'</b>»?'+(ms0.length?' '+(ms0.length===1?'Su pago':'Sus '+N(ms0.length)+' pagos')+' ('+ms0.map(m=>FD(m.f)+' · '+ES(m.imp)).join(', ')+') se '+(ms0.length===1?'queda':'quedan')+' sin este justificante.':'')
    +'<br><br>Si te equivocas, ↩️ <b>Deshacer</b> la recupera hasta que guardes. Por eso el archivo no se borra de golpe: en tu carpeta de la tesorería pasa a «Facturas › Quitadas» (de ahí puedes borrarlo tú) y en este navegador se borra al pulsar «🧹 Liberar espacio».','Eliminar',()=>{
    S.docs=S.docs.filter(x=>x!==d);
    const ms=d.movs.map(apMov).filter(m=>m&&!m.man);if(ms.length)apAplicar(ms);
    /* lo guardado en claude.ai solo se borra si se quitó en este navegador (otro ordenador puede tener otra lista) */
    if(d.a){try{const q=JSON.parse(localStorage.getItem('ap_docs_quitados')||'[]');if(!q.includes(d.a)){q.push(d.a);localStorage.setItem('ap_docs_quitados',JSON.stringify(q));}}catch(_){}}
    stor();goTab(TAB);toast('🗑 Factura eliminada');},true);
}
function apDocNifTercero(id,nif){
  const d=apDoc(id);if(!d)return;const mp=apTerMapa();
  const t=d.movs.map(apMov).filter(Boolean).map(m=>apTercero(m,mp)).find(t=>t&&!t.nif&&t.k!=='§BANCO');if(!t)return;
  const e=apTerFicha(t.id);e.nif=nif;stor();apDocFormLeer(id);apDocModal(id,1);toast('✓ NIF '+nif+' puesto a «'+t.n+'» para el Modelo 347');
}
async function apDocBajar(id){
  const d=apDoc(id);if(!d)return;const b=await apDocArchivo(d);
  if(!b){toast('El archivo de esta factura no está aquí: recupéralo de un ZIP',false);return;}
  apDescargar(apDocNombreZip(d).split('/').pop(),b);
}
/* ── Ver un documento: PDF dibujado página a página con pdf.js (sirve también dentro de claude.ai) o la foto ── */
async function apDocPintar(d,cont,ancho,maxPag){
  const b=await apDocArchivo(d);
  if(!b){cont.innerHTML='<p class="kol">⚠ El archivo no está aquí. Si lo guardaste en otro navegador, descarga allí el ZIP y recupéralo con «📂 Recuperar de un ZIP».</p>';return 0;}
  if(d.tipo!=='application/pdf'){const u=URL.createObjectURL(b);cont.innerHTML='';const im=new Image();im.src=u;im.alt=d.nom;im.className='doc-img';cont.appendChild(im);return 1;}
  try{
    const lib=await apCargarPdf(),doc=await lib.getDocument({data:new Uint8Array(await b.arrayBuffer())}).promise;
    cont.innerHTML='';
    for(let i=1;i<=Math.min(doc.numPages,maxPag||30);i++){
      const pg=await doc.getPage(i),v0=pg.getViewport({scale:1}),esc2=Math.min(3,(ancho||700)/v0.width)*(window.devicePixelRatio||1),vp=pg.getViewport({scale:esc2});
      const cv=document.createElement('canvas');cv.width=Math.round(vp.width);cv.height=Math.round(vp.height);cv.className='doc-pag';cont.appendChild(cv);
      await pg.render({canvasContext:cv.getContext('2d'),viewport:vp}).promise;
    }
    if(doc.numPages>(maxPag||30)&&maxPag!==1){const p=document.createElement('p');p.className='mut';p.textContent='… y '+(doc.numPages-(maxPag||30))+' páginas más: descárgalo para verlo entero.';cont.appendChild(p);}
    return doc.numPages;
  }catch(e){cont.innerHTML='<p class="kol">⚠ No se ha podido dibujar el PDF ('+esc(e.message||'sin conexión')+'). Descárgalo para verlo.</p>';return 0;}
}
function apDocMiniatura(d,el){if(el)apDocPintar(d,el,200,1);}
function apDocVer(id){
  const d=apDoc(id);if(!d)return;
  const ms=d.movs.map(apMov).filter(Boolean);
  openModal(`<div class="mtitle">${d.tipo==='application/pdf'?'📄':'🖼️'} ${esc(d.num)} · ${esc(d.nom)}<button class="mclose" onclick="closeModal()" aria-label="Cerrar">✕</button></div>
    ${ms.length?`<p class="mtext" style="margin-bottom:8px">${ms.map(m=>'🔗 '+apMovCorto(m)).join('<br>')}</p>`:''}
    <div class="factions" style="margin:0 0 12px;justify-content:flex-start"><button class="btn btn-sm" onclick="apDocModal('${d.id}')">✏️ Número, nota y pagos</button><button class="btn btn-sm" onclick="apDocBajar('${d.id}')">⬇️ Descargar</button></div>
    <div id="doc-vista" class="doc-vista">⏳ Abriendo…</div>`,'lg');
  apDocPintar(d,document.getElementById('doc-vista'),900);
}
/* Desde un pago (📎 en Movimientos): ver sus documentos o adjuntar uno */
/* 📎 de un pago con documentos: su lista (un pago puede llevar varias facturas, p. ej. un proveedor que cobra varias de
   una vez), lo que suman frente a lo pagado y «📎 Adjuntar otra» */
function apDocsDeMov(movId){const ds=S.docs.filter(d=>d.movs.includes(movId));if(ds.length)apDocVerVarios(movId,ds);}
function apDocVerVarios(movId,ds){
  const m=apMov(movId),suma=ds.reduce((a,d)=>a+(d.tot||0),0),pago=m?Math.abs(cents(m.imp)):0,todas=ds.every(d=>d.tot);
  const cuadra=!m||!todas?'':suma===pago?`<p class="mtext ok" style="margin-top:8px">✓ ${ds.length>1?'Entre las '+N(ds.length)+' suman':'Su total es'} ${E(suma/100)}: lo mismo que el pago.</p>`
    :`<p class="mtext kol" style="margin-top:8px">⚠ ${ds.length>1?'Entre las '+N(ds.length)+' suman':'Su total es'} ${E(suma/100)} y el pago es de ${E(pago/100)}${suma<pago?': si el pago incluye más facturas, adjúntalas también.':'.'}</p>`;
  openModal(`<div class="mtitle">📎 Facturas y justificantes del pago<button class="mclose" onclick="closeModal()" aria-label="Cerrar">✕</button></div>
    ${m?`<p class="mtext" style="margin-bottom:10px">${apMovCorto(m)}</p>`:''}
    <ul class="doc-movs">${ds.map(d=>`<li><button class="lnk" onclick="apDocVer('${d.id}')">${d.tipo==='application/pdf'?'📄':'🖼️'} ${esc(d.num)} · ${esc(d.emi||d.nom)}</button>${d.tot?` · <b>${E(d.tot/100)}</b>`:''} <button class="ico-btn" title="Datos de la factura, nota y pagos" onclick="apDocModal('${d.id}')">✏️</button></li>`).join('')}</ul>
    ${cuadra}
    <p class="mut" style="font-size:12px;margin-top:6px">Un pago puede llevar varias facturas (por ejemplo, un proveedor que cobra varias de una vez): adjúntalas todas a este pago.</p>
    <div class="factions"><button class="btn bp-btn" id="doc-otra" onclick="apDocAdjuntar('${movId}')">📎 Adjuntar otra</button><button class="btn" onclick="closeModal()">Cerrar</button></div>`,'sm');
}
function apDocAdjuntar(movId){
  const mv=movId&&apMov(movId);if(mv&&apCerrado(mv.f)){toast('🔒 '+mv.f.slice(0,4)+' está cerrado: reábrelo en ✅ Control para añadir facturas',false,6000);return;}
  let i=document.getElementById('doc-file-mov');
  if(!i){i=document.createElement('input');i.type='file';i.id='doc-file-mov';i.multiple=true;i.hidden=true;i.accept='.pdf,application/pdf,image/png,image/jpeg,image/webp,image/gif';document.body.appendChild(i);}
  i.onchange=()=>{const fs=[...i.files];i.value='';closeModal();if(fs.length)apDocsSubir(fs,movId);};
  i.click();
}
/* ── ZIP: descargar todas y recuperar ── */
async function apDocsZipDescargar(){
  if(!S.docs.length)return;
  toast('⏳ Preparando el ZIP…',true,60000);
  const arch=[],lista=[],faltan=[],usados=new Set();
  for(const d of S.docs.slice().sort((a,b)=>a.num<b.num?-1:1)){
    const b=await apDocArchivo(d);if(!b){faltan.push(d.num);continue;}
    let nom=apDocNombreZip(d);if(usados.has(nom))nom=nom.replace(/(\.[a-z0-9]+)$/i,' ('+d.id+')$1');usados.add(nom);
    arch.push({nombre:nom,datos:new Uint8Array(await b.arrayBuffer())});lista.push({id:d.id,num:d.num,archivo:nom,nom:d.nom,h:d.h});
  }
  arch.push({nombre:'facturas_aplo.json',datos:new TextEncoder().encode(JSON.stringify({app:'contabilidad-aplo',fecha:apAhora(),docs:lista},null,1))});
  const ok=await apDescargar('Facturas '+(S.org||'APLO')+' '+apHoy()+'.zip',apZip(arch));
  if(ok)toast('📦 ZIP con '+N(lista.length)+' documentos'+(faltan.length?' · ⚠ faltan los archivos de '+faltan.join(', '):''),!faltan.length,6000);
  else document.getElementById('toast').hidden=true;
}
async function apDocsZipLeer(file){
  if(!file)return;
  try{
    const es=await apUnzip(await file.arrayBuffer());
    const man=es.find(e=>e.nombre.split('/').pop()==='facturas_aplo.json');let lista=[];
    if(man){try{lista=JSON.parse(new TextDecoder().decode(man.datos)).docs||[];}catch(_){}}
    const porArch=new Map(lista.map(x=>[x.archivo,x])),nuevos=[];let recuperados=0;
    for(const e of es){
      if(e===man)continue;
      const x=porArch.get(e.nombre),d=x&&apDoc(x.id);
      if(d){if(!(await apDocArchivo(d))){await apDocGuardarArchivo(d,e.datos.buffer.slice(e.datos.byteOffset,e.datos.byteOffset+e.datos.byteLength));recuperados++;}continue;}
      const nombre=x&&x.nom||e.nombre.split('/').pop(),tipo=apDocTipo({name:nombre});
      if(tipo)nuevos.push(new File([e.datos],nombre,{type:tipo}));
    }
    if(recuperados)stor();
    const r=nuevos.length?await apDocsAnadir(nuevos):{nuevos:[],repetidos:0,recuperados:0,errores:[]};
    const tot=recuperados+r.recuperados;
    DOC_RES=`<div class="note ok">📂 «${esc(file.name)}»: ${[tot?'<b>'+N(tot)+'</b> archivos recuperados':'',r.nuevos.length?'<b>'+N(r.nuevos.length)+'</b> documentos nuevos':'',r.repetidos?N(r.repetidos)+' ya estaban':''].filter(Boolean).join(' · ')||'no había nada nuevo'}.${r.errores.length?' ⚠ '+r.errores.map(esc).join(' · '):''}</div>`;
    goTab('docs');toast('📂 ZIP leído');
  }catch(e){toast('No he podido leer ese ZIP: '+(e.message||e),false);}
}
/* 🧹 Borra para siempre los archivos guardados que ya no son de ninguna factura de la lista: los de este navegador y,
   de los de claude.ai, solo los de facturas quitadas en este navegador (en otro ordenador puede haber otra lista) */
async function apDocsLimpiar(){
  const arch=[...S.actas.flatMap(a=>a.arch),...S.hojas.flatMap(h=>h.anex),...(HG_ED?HG_ED.anex:[]),...S.extr];   // las actas firmadas y los tickets de las hojas de gastos van en el mismo almacén: no se tocan
  const ids=new Set([...S.docs.map(d=>d.id),...arch.map(x=>x.id)]),as=new Set([...S.docs,...arch].map(d=>d.a).filter(Boolean));
  let loc=[],nube=[],quit=[];
  try{loc=(await apIdb('readonly',st=>st.getAllKeys())||[]).filter(k=>!ids.has(k));}catch(_){}
  try{quit=JSON.parse(localStorage.getItem('ap_docs_quitados')||'[]');}catch(_){}
  const A=await apAssets();if(A)nube=quit.filter(id=>!as.has(id)).map(id=>({id}));
  if(!loc.length&&!nube.length){toast('No hay nada que limpiar: todos los archivos guardados son de alguna factura, hoja de gastos o acta');return;}
  apConfirm('🧹 Liberar espacio','Hay <b>'+N(loc.length+nube.length)+'</b> archivo(s) guardado(s) que ya no son de ninguna factura de la lista ni de ninguna hoja de gastos, acta o extracto (los que quitaste). Se borran <b>para siempre</b>: si alguna la quieres recuperar, pulsa antes ↩️ Deshacer o abre la copia 💾 donde estaba.','Borrar para siempre',async()=>{
    for(const k of loc){try{await apIdb('readwrite',st=>st.delete(k));}catch(_){}}
    for(const x of nube){try{await A.delete(x.id);}catch(_){}}
    try{localStorage.setItem('ap_docs_quitados',JSON.stringify(quit.filter(id=>as.has(id))));}catch(_){}
    toast('🧹 '+N(loc.length+nube.length)+' archivo(s) borrados');
  },true);
}
