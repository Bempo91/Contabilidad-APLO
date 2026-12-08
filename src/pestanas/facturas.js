/* FACTURAS: los PDF (o fotos) de facturas y justificantes, numerados por año («2026-001») y asociados a sus pagos.
   Añadir (arrastrando o eligiendo varios), sugerencia del pago por el importe y la fecha del PDF, ver el documento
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
  c.innerHTML=apBannerEjemplo()+`
    <label class="drop" id="doc-drop" for="doc-file" tabindex="0" onkeydown="if(event.key==='Enter')document.getElementById('doc-file').click()">
      <span class="big">📎</span><b>Elige o arrastra aquí las facturas y justificantes</b>
      <span>PDF o fotos (JPG, PNG) · puedes añadir varios a la vez · la app lee el importe y la fecha del PDF y te propone a qué pago corresponde</span></label>
    <input type="file" id="doc-file" accept=".pdf,application/pdf,image/png,image/jpeg,image/webp,image/gif" multiple hidden onchange="apDocsSubir(this.files);this.value=''">
    <input type="file" id="doc-zip" accept=".zip,application/zip" hidden onchange="apDocsZipLeer(this.files[0]);this.value=''">
    <div id="doc-res">${res||''}</div>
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
  const d=document.getElementById('doc-drop');
  ['dragenter','dragover'].forEach(ev=>d.addEventListener(ev,e=>{e.preventDefault();d.classList.add('on');}));
  ['dragleave','drop'].forEach(ev=>d.addEventListener(ev,e=>{e.preventDefault();d.classList.remove('on');}));
  d.addEventListener('drop',e=>{const fs=e.dataTransfer&&e.dataTransfer.files;if(fs&&fs.length)apDocsSubir(fs);});
  apAssets().then(as=>{const el=document.getElementById('doc-alm');if(!el)return;
    if(AP_CAR.ok){el.className='note ok';el.innerHTML='📁 Las facturas se guardan en tu carpeta <b>«'+esc(AP_CAR.h.name)+'»</b>, ordenadas por año'+(S.carOrden==='a'?'':' y partida')+' en «'+AP_CAR_FACT+'» (y una copia en el navegador). Si cambias el pago o la partida de una, se mueve sola.';return;}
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
    if(q&&!norm([d.num,d.nom,d.nota,...d.movs.map(apMov).filter(Boolean).map(m=>m.con+' '+m.obs)].join(' ')).includes(q))return false;
    return true;
  }).sort((a,b)=>a.num<b.num?1:a.num>b.num?-1:0);
}
function apMovCorto(m){return`<span class="mut">${FD(m.f)}</span> · ${esc(String(m.con).slice(0,60))} · <b class="${m.imp>0?'pos':''}">${ES(m.imp)}</b>`;}
function apFilaDoc(d){
  const ms=d.movs.map(apMov).filter(Boolean),sug=ms.length?null:apDocSugerencia(d);
  const pago=ms.length?ms.map(m=>`<div class="doc-mov">🔗 ${apMovCorto(m)}${m.cat?` <span class="mut">· ${esc(apCatLbl(m.cat))}</span>`:''}</div>`).join('')
    :sug?`<div class="doc-mov sug"><span>💡 ¿Es este? ${apMovCorto(sug)}</span><button class="btn btn-sm bp-btn" onclick="apDocAsociar('${d.id}','${sug.id}')">Asociar</button></div>`
    :`<span class="gold">Sin pago</span> <button class="btn btn-sm" onclick="apDocModal('${d.id}')">Elegir el pago…</button>`;
  return`<tr id="doc-${d.id}"><td class="mono" style="white-space:nowrap"><b>${esc(d.num)}</b></td>
    <td class="con"><button class="lnk doc-nom" onclick="apDocVer('${d.id}')" title="Ver el documento">${d.tipo==='application/pdf'?'📄':'🖼️'} ${esc(d.nom)}</button>${d.nota?`<small class="nota">📝 ${esc(d.nota)}</small>`:''}${d.a||d.loc?'':'<small class="kol">⚠ falta el archivo: recupéralo de un ZIP</small>'}</td>
    <td style="white-space:nowrap">${FD(d.f)}</td><td class="doc-pago">${pago}</td>
    <td class="acts-c"><button class="ico-btn" title="Ver" onclick="apDocVer('${d.id}')">👁</button><button class="ico-btn" title="Número, fecha, nota y pagos" onclick="apDocModal('${d.id}')">✏️</button><button class="ico-btn" title="Descargar" onclick="apDocBajar('${d.id}')">⬇️</button></td></tr>`;
}
function apDoc(id){return S.docs.find(d=>d.id===id)||null;}
/* Añadir archivos desde la pestaña (o desde un pago, con movId) */
async function apDocsSubir(files,movId){
  const n=files.length;if(!n)return;
  toast('⏳ Guardando '+(n===1?'el documento':N(n)+' documentos')+'…',true,60000);
  const r=await apDocsAnadir(files,movId);
  const partes=[r.nuevos.length?'<b>'+N(r.nuevos.length)+'</b> '+(r.nuevos.length===1?'documento nuevo':'documentos nuevos'):'',r.repetidos?N(r.repetidos)+' ya estaba'+(r.repetidos===1?'':'n')+' guardado'+(r.repetidos===1?'':'s'):'',r.recuperados?N(r.recuperados)+' recuperado'+(r.recuperados===1?'':'s'):''].filter(Boolean);
  const sug=r.nuevos.filter(d=>apDocSugerencia(d)).length;
  DOC_RES=movId?null:`<div class="note ${r.errores.length?'warn':'ok'}">${partes.length?'✓ '+partes.join(' · ')+'.':''}${r.nuevos.length&&!movId?` ${sug?'Para <b>'+N(sug)+'</b> te propongo el pago (💡): compruébalo y pulsa «Asociar» o «✅ Aceptar».':''}${r.nuevos.length-sug?' Los demás, elige su pago con «Elegir el pago…».':''}`:''}${r.errores.length?'<br>⚠ No se han podido guardar: '+r.errores.map(esc).join(' · '):''}</div>`;
  toast(r.errores.length&&!partes.length?'⚠ No se ha guardado ningún documento':'📎 '+(partes.join(' · ').replace(/<\/?b>/g,'')||'Hecho')+' · recuerda pulsar 💾 Guardar',!r.errores.length||!!partes.length,4000);
  if(TAB==='docs')renderFacturas();else goTab(TAB);
  return r;
}
function apDocAsociar(id,movId){const d=apDoc(id);if(!d||d.movs.includes(movId))return;d.movs.push(movId);stor();if(TAB==='docs')renderFacturas();toast('🔗 Asociada al pago');}
function apDocQuitarMov(id,movId){const d=apDoc(id);if(!d)return;d.movs=d.movs.filter(x=>x!==movId);stor();apDocModal(id);if(TAB==='docs')renderFacturas();}
function apDocsAceptarSug(){
  let n=0;S.docs.forEach(d=>{const m=apDocSugerencia(d);if(m){d.movs.push(m.id);n++;}});
  stor();renderFacturas();toast('🔗 '+N(n)+(n===1?' factura asociada':' facturas asociadas')+' a su pago');
}
/* Ventana de un documento: miniatura, nº, fecha, nota, sus pagos y los candidatos */
let DOC_Q='',DOC_QID='';
function apDocModal(id){
  const d=apDoc(id);if(!d)return;
  if(DOC_QID!==id){DOC_Q='';DOC_QID=id;}
  const ms=d.movs.map(x=>[x,apMov(x)]),mp=apTerMapa();
  const nifs=(d.nifs||[]).map(n=>{
    const sin=ms.map(([,m])=>m&&apTercero(m,mp)).filter(t=>t&&!t.nif&&t.k!=='§BANCO');
    return`<span class="badge bz mono">${esc(n)}</span>${sin.length?` <button class="lnk" onclick="apDocNifTercero('${d.id}','${esc(n)}')">ponérselo a «${esc(sin[0].n)}» (Modelo 347)</button>`:''}`;
  }).join(' ');
  openModal(`<div class="mtitle">📎 ${esc(d.num)} · ${esc(d.nom)}<button class="mclose" onclick="closeModal()" aria-label="Cerrar">✕</button></div>
    <div class="doc-cab"><div class="doc-mini" id="doc-mini" onclick="apDocVer('${d.id}')" title="Ver entero">⏳</div><div style="flex:1;min-width:0">
      <div class="fgrid"><div class="fr"><label for="dc-num">Nº de justificante</label><input id="dc-num" value="${esc(d.num)}"></div>
      <div class="fr"><label for="dc-f">Fecha</label><input id="dc-f" type="date" value="${esc(d.f)}"></div></div>
      <div class="fr"><label for="dc-nota">Nota</label><input id="dc-nota" value="${esc(d.nota)}" placeholder="p. ej. Factura de los jamones de Navidad"></div>
      <p class="mut" style="font-size:12px">${d.tipo==='application/pdf'?'PDF':'Foto'} · ${N((d.tam||0)/1024)} KB · añadido el ${esc(d.alta||'')}${d.a?' · ☁️ guardado en claude.ai':''}${d.loc?' · 💻 guardado en este navegador':''}</p>
      ${(d.imps||[]).length||(d.fechas||[]).length||nifs?`<p class="mut" style="font-size:12px;margin-top:4px">Leído en el PDF: ${(d.imps||[]).slice(0,6).map(v=>E(v/100)).join(' · ')}${(d.fechas||[]).length?' · fechas '+d.fechas.slice(0,3).map(FD).join(', '):''}</p>${nifs?`<p style="font-size:12px;margin-top:4px">NIF en el PDF: ${nifs}</p>`:''}`:''}
    </div></div>
    <div class="stitle">Pagos de esta factura</div>
    ${ms.length?`<ul class="doc-movs">${ms.map(([x,m])=>`<li>${m?apMovCorto(m):'<span class="mut">(movimiento borrado)</span>'} <button class="btn btn-sm" onclick="apDocQuitarMov('${d.id}','${x}')">Quitar</button></li>`).join('')}</ul>`:'<p class="mtext">Aún no está asociada a ningún pago.</p>'}
    <div class="fr" style="margin-top:10px"><label for="dc-q">Asociar a un pago</label><input id="dc-q" type="search" value="${esc(DOC_Q)}" placeholder="Busca por descripción, IBAN o importe (o elige uno de los propuestos)" oninput="DOC_Q=this.value;apDocCandHTML('${d.id}')"></div>
    <div id="dc-cand"></div>
    <div class="factions"><button class="btn bd-btn izq" onclick="apDocBorrar('${d.id}')">🗑 Quitar</button><button class="btn" onclick="apDocBajar('${d.id}')">⬇️ Descargar</button><button class="btn" onclick="closeModal()">Cancelar</button><button class="btn bp-btn" id="dc-ok" onclick="apDocGuardar('${d.id}')">Guardar</button></div>`);
  apDocCandHTML(id);
  apDocMiniatura(d,document.getElementById('doc-mini'));
}
function apDocCandHTML(id){
  const d=apDoc(id),el=document.getElementById('dc-cand');if(!d||!el)return;
  const q=norm(DOC_Q),qv=/^[\d.,\s€-]+$/.test(DOC_Q.trim())?apNumero(DOC_Q):null;
  const lista=q?S.movs.filter(m=>!d.movs.includes(m.id)&&(norm(m.con+' '+m.obs+' '+m.nota).includes(q)||(qv!=null&&(cents(Math.abs(m.imp))===cents(Math.abs(qv))||String(Math.abs(m.imp)).startsWith(String(Math.abs(qv))))))).sort((a,b)=>-apCrono(a,b)).slice(0,12).map(m=>({m}))
    :apDocCandidatos(d,8);
  el.innerHTML=lista.length?`<div class="prev-list"><table><tbody>${lista.map(({m,imp})=>`<tr><td>${imp?'💡':''}</td><td>${apMovCorto(m)}${m.cat?` <span class="mut">· ${esc(apCatLbl(m.cat))}</span>`:''}</td><td class="acts-c"><button class="btn btn-sm${imp?' bp-btn':''}" onclick="apDocAsociar('${d.id}','${m.id}');apDocModal('${d.id}')">Asociar</button></td></tr>`).join('')}</tbody></table></div>
    <p class="mut" style="font-size:11.5px;margin-top:4px">${q?'Resultados de la búsqueda.':'💡 = el importe coincide con uno de los del PDF. Ordenados por importe y por cercanía de fechas.'}</p>`
    :`<p class="mtext">${q?'Ningún pago encaja con la búsqueda.':'No encuentro ningún pago con el importe ni con fechas cercanas: búscalo arriba.'}</p>`;
}
function apDocGuardar(id){
  const d=apDoc(id),g=x=>document.getElementById(x);if(!d)return;
  const num=g('dc-num').value.trim().slice(0,30),f=g('dc-f').value,nota=g('dc-nota').value.trim().slice(0,200);
  if(!num){toast('Pon un número de justificante',false);return;}
  if(S.docs.some(x=>x!==d&&x.num===num)){toast('Ese número ya lo tiene otra factura',false);return;}
  Object.assign(d,{num,f:f||d.f,nota});closeModal();DOC_Q='';stor();goTab(TAB);toast('✓ Factura guardada');
}
function apDocBorrar(id){
  const d=apDoc(id);if(!d)return;
  apConfirm('🗑 Quitar la factura','¿Quitar «<b>'+esc(d.num+' '+d.nom)+'</b>» de la lista? Puedes recuperarla con ↩️ Deshacer hasta que guardes. El archivo sigue guardado hasta que pulses «🧹 Liberar espacio».','Quitar',()=>{
    S.docs=S.docs.filter(x=>x!==d);
    /* lo guardado en claude.ai solo se borra si se quitó en este navegador (otro ordenador puede tener otra lista) */
    if(d.a){try{const q=JSON.parse(localStorage.getItem('ap_docs_quitados')||'[]');if(!q.includes(d.a)){q.push(d.a);localStorage.setItem('ap_docs_quitados',JSON.stringify(q));}}catch(_){}}
    stor();goTab(TAB);toast('🗑 Factura quitada');},true);
}
function apDocNifTercero(id,nif){
  const d=apDoc(id);if(!d)return;const mp=apTerMapa();
  const t=d.movs.map(apMov).filter(Boolean).map(m=>apTercero(m,mp)).find(t=>t&&!t.nif&&t.k!=='§BANCO');if(!t)return;
  const e=apTerFicha(t.id);e.nif=nif;stor();apDocModal(id);toast('✓ NIF '+nif+' puesto a «'+t.n+'» para el Modelo 347');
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
function apDocsDeMov(movId){const ds=S.docs.filter(d=>d.movs.includes(movId));if(ds.length===1)apDocVer(ds[0].id);else if(ds.length)apDocVerVarios(movId,ds);}
function apDocVerVarios(movId,ds){
  const m=apMov(movId);
  openModal(`<div class="mtitle">📎 Documentos del pago<button class="mclose" onclick="closeModal()" aria-label="Cerrar">✕</button></div>
    ${m?`<p class="mtext" style="margin-bottom:10px">${apMovCorto(m)}</p>`:''}
    <ul class="doc-movs">${ds.map(d=>`<li><button class="lnk" onclick="apDocVer('${d.id}')">${d.tipo==='application/pdf'?'📄':'🖼️'} ${esc(d.num)} · ${esc(d.nom)}</button></li>`).join('')}</ul>
    <div class="factions"><button class="btn" onclick="apDocAdjuntar('${movId}')">📎 Adjuntar otro</button><button class="btn" onclick="closeModal()">Cerrar</button></div>`,'sm');
}
function apDocAdjuntar(movId){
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
  const ids=new Set(S.docs.map(d=>d.id)),as=new Set(S.docs.map(d=>d.a).filter(Boolean));
  let loc=[],nube=[],quit=[];
  try{loc=(await apIdb('readonly',st=>st.getAllKeys())||[]).filter(k=>!ids.has(k));}catch(_){}
  try{quit=JSON.parse(localStorage.getItem('ap_docs_quitados')||'[]');}catch(_){}
  const A=await apAssets();if(A)nube=quit.filter(id=>!as.has(id)).map(id=>({id}));
  if(!loc.length&&!nube.length){toast('No hay nada que limpiar: todos los archivos guardados son de alguna factura');return;}
  apConfirm('🧹 Liberar espacio','Hay <b>'+N(loc.length+nube.length)+'</b> archivo(s) guardado(s) que ya no son de ninguna factura de la lista (las que quitaste). Se borran <b>para siempre</b>: si alguna la quieres recuperar, pulsa antes ↩️ Deshacer o abre la copia 💾 donde estaba.','Borrar para siempre',async()=>{
    for(const k of loc){try{await apIdb('readwrite',st=>st.delete(k));}catch(_){}}
    for(const x of nube){try{await A.delete(x.id);}catch(_){}}
    try{localStorage.setItem('ap_docs_quitados',JSON.stringify(quit.filter(id=>as.has(id))));}catch(_){}
    toast('🧹 '+N(loc.length+nube.length)+' archivo(s) borrados');
  },true);
}
