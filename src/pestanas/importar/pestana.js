/* IMPORTAR · PESTAÑA: elegir el archivo, revisar la vista previa (columnas, repetidos, saldos, cuántos se
   clasifican solos) y confirmar. También el historial de importaciones, que se pueden deshacer una a una. */
let IMP=null,IMP_RES=null;
function renderImportar(){
  const c=document.getElementById('content');
  c.innerHTML=apBannerEjemplo()+`
    <label class="drop" id="imp-drop" for="imp-banco" tabindex="0" onkeydown="if(event.key==='Enter')document.getElementById('imp-banco').click()">
      <span class="big">📥</span><b>Elige o arrastra aquí el extracto de movimientos de tu banco</b>
      <span>PDF de Caja Almendralejo, o Excel (.xlsx, .xls), PDF o CSV de otros bancos · puedes importar el mismo periodo las veces que quieras: los repetidos no se duplican</span></label>
    <input type="file" id="imp-banco" accept=".xlsx,.xls,.csv,.txt,.htm,.html,.pdf" hidden onchange="apImpArchivo(this.files[0]);this.value=''">
    <div id="imp-prev"></div>
    <details class="card"${S.lotes.length?'':' open'}><summary class="tbl-hd" style="cursor:pointer"><h3>Qué archivo descargar del banco</h3></summary><div class="card-bd"><ol class="how">
      <li>Entra en la banca online de <b>Caja Almendralejo</b> y abre la cuenta de la asociación.</li>
      <li>Busca los movimientos entre las fechas que quieras (por ejemplo, desde el 1 de enero; la primera vez, todo el historial que te deje).</li>
      <li>Descarga el <b>«Extracto de movimientos»</b> en PDF (el que tiene las columnas Fecha · Concepto · Valoración · Debe / Haber · Saldo).</li>
      <li>Arrástralo al recuadro de arriba. La próxima vez basta con descargar desde la última importación: lo repetido no se duplica.</li></ol>
      <p class="mut" style="font-size:12.5px;margin-top:8px"><b>Otros bancos:</b> vale el listado de movimientos en Excel, CSV o PDF si trae columnas de fecha e importe (y mejor si trae el saldo, para comprobar que no falta nada). Si la asociación tiene varias cuentas, impórtalas todas: el saldo se comprueba en cada una por separado.</p></div></details>
    ${apLotesHTML()}`;
  const d=document.getElementById('imp-drop');
  ['dragenter','dragover'].forEach(ev=>d.addEventListener(ev,e=>{e.preventDefault();d.classList.add('on');}));
  ['dragleave','drop'].forEach(ev=>d.addEventListener(ev,e=>{e.preventDefault();d.classList.remove('on');}));
  d.addEventListener('drop',e=>{const f=e.dataTransfer&&e.dataTransfer.files[0];if(f)apImpArchivo(f);});
  apImpPrev();
}
async function apImpArchivo(file){
  if(!file)return;
  IMP_RES=null;IMP={nombre:file.name,leyendo:true};apImpPrev();
  try{
    const r=await apLeerArchivo(file);
    IMP={nombre:file.name,file,tipo:r.tipo,hoja:r.hoja,filas:r.filas,cab:apCabecera(r.filas),iban:r.iban||'',titular:r.titular||'',cta:apCuentaPara(r.iban||'')};
    if(!IMP.cab)IMP.cab={fila:0,map:{},sc:0,manual:true};
    apImpProcesar();
  }catch(e){IMP={nombre:file.name,error:e.message||String(e)};}
  apImpPrev();
}
function apImpProcesar(){
  const Q=IMP;Q.movs=[];Q.omit=0;Q.saltos=[];
  if(Q.cab.map.f==null||!apHayImporte(Q.cab.map))return;
  const r=apParsear(Q.filas,Q.cab);
  Q.movs=apCronologico(r.movs);Q.omit=r.omit;
  apMarcarRepetidos(Q.movs);Q.saltos=apSaltos(Q.movs);
  /* repetidos que traen una nota (observaciones) que el movimiento que ya estaba no tiene: se le añadirá */
  const porK=new Map(S.movs.filter(m=>m.k).map(m=>[m.k,m]));
  Q.notas=Q.movs.filter(m=>m.dup&&m.obs&&porK.has(m.k)&&!porK.get(m.k).obs).length;
  Q.conNota=Q.movs.filter(m=>!m.dup&&m.obs).length;
  const cs=apReglasActivas();
  Q.movs.forEach(m=>{const rg=apClasifica(m,cs);m.pcat=rg?rg.cat:'';m.preg=rg?rg.id:'';});
}
function apImpMapa(k,v){
  if(v==='')delete IMP.cab.map[k];else IMP.cab.map[k]=+v;
  apImpProcesar();apImpPrev();
}
function apImpFilaCab(v){IMP.cab.fila=Math.max(0,(+v||1)-1);apImpProcesar();apImpPrev();}
function apImpPrev(){
  const el=document.getElementById('imp-prev');if(!el)return;
  if(IMP_RES){el.innerHTML=IMP_RES;return;}
  const Q=IMP;if(!Q){el.innerHTML='';return;}
  if(Q.leyendo){el.innerHTML=`<div class="note">⏳ Leyendo «${esc(Q.nombre)}»…</div>`;return;}
  if(Q.error){el.innerHTML=`<div class="note warn">⚠ No he podido leer «${esc(Q.nombre)}»: ${esc(Q.error)}</div>`;return;}
  const ms=Q.movs,nuevos=ms.filter(m=>!m.dup),dup=ms.length-nuevos.length,auto=nuevos.filter(m=>m.pcat).length;
  let g=0,i=0;nuevos.forEach(m=>{const v=cents(m.imp);if(v<0)g-=v;else i+=v;});
  const otras=[...new Set(ms.map(m=>m.div).filter(d=>d&&d!=='EUR'))];
  const cab=Q.filas[Q.cab.fila]||[],ncol=Math.max(0,...Q.filas.slice(0,60).map(r=>(r||[]).length));
  const colOpts=k=>`<option value="">— no hay —</option>`+Array.from({length:ncol},(_,j)=>`<option value="${j}"${Q.cab.map[k]===j?' selected':''}>${esc((j+1)+'. '+(apCelTxt(cab[j])||'(sin título)'))}</option>`).join('');
  const falta=Q.cab.map.f==null||!apHayImporte(Q.cab.map);
  const lin=[];
  if(falta)lin.push(`<li class="kol">⚠ No he reconocido las columnas de <b>fecha</b> e <b>importe</b>. Indica abajo en qué fila está la cabecera y qué columna es cada dato.</li>`);
  else{
    lin.push(`<li class="okl">✓ <b>${N(ms.length)}</b> movimientos del <b>${FD(ms[0]&&ms[0].f)}</b> al <b>${FD(ms.length&&ms[ms.length-1].f)}</b>${Q.omit?` · ${N(Q.omit)} fila(s) sin fecha o importe se ignoran`:''}</li>`);
    lin.push(`<li class="${nuevos.length?'okl':'kol'}">${nuevos.length?'✓':'ℹ️'} <b>${N(nuevos.length)}</b> nuevos${dup?` · <b>${N(dup)}</b> ya estaban importados y no se repetirán`:''}</li>`);
    if(Q.cab.map.sal!=null)lin.push(Q.saltos.length?`<li class="kol">⚠ El saldo no encaja en ${N(Q.saltos.length)} punto(s) del archivo (el primero entre el ${FD(Q.saltos[0].a.f)} y el ${FD(Q.saltos[0].b.f)}, diferencia ${ES(Q.saltos[0].d)}). Puede que el archivo no esté completo: revisa el extracto.</li>`
      :`<li class="okl">✓ El saldo encaja movimiento a movimiento: no falta ninguno en el archivo</li>`);
    if(Q.conNota&&Q.cab.map.obs!=null&&/NOTAS/.test(norm(cab[Q.cab.map.obs]||'')))lin.push(`<li class="okl">📝 <b>${N(Q.conNota)}</b> de los nuevos traen una nota escrita a mano sobre el PDF: se guarda en sus observaciones</li>`);
    if(Q.notas)lin.push(`<li class="okl">📝 <b>${N(Q.notas)}</b> nota${Q.notas===1?'':'s'} del PDF se añadirá${Q.notas===1?'':'n'} a movimientos que ya estaban importados</li>`);
    if(nuevos.length)lin.push(`<li class="okl">🪄 Los filtros clasifican solos <b>${N(auto)}</b> de los ${N(nuevos.length)} nuevos (${P(auto/nuevos.length*100)}). El resto queda «sin clasificar» para que lo revises.</li>`);
    if(nuevos.length)lin.push(`<li>Cargos <b>${E(-g/100)}</b> · abonos <b>${ES(i/100)}</b></li>`);
    if(otras.length)lin.push(`<li class="kol">⚠ Hay movimientos en otra divisa (${esc(otras.join(', '))}): se suman tal cual, como si fueran euros.</li>`);
    if(S.movs.some(m=>m.src==='ejemplo'))lin.push(`<li class="kol">ℹ️ Al importar se quitan los datos de ejemplo.</li>`);
  }
  const vista=nuevos.slice().reverse().slice(0,8),ctas=apCuentas().filter(Boolean);
  el.innerHTML=`<div class="card"><div class="tbl-hd"><h3>📄 ${esc(Q.nombre)}</h3><span class="sub">${esc(Q.tipo||'')}${Q.hoja?' · hoja «'+esc(Q.hoja)+'»':''}${Q.tipo==='PDF'?'':' · cabecera en la fila '+(Q.cab.fila+1)}</span></div>
    <div class="card-bd"><div class="fr" style="max-width:420px"><label for="imp-cta">🏦 Cuenta</label>
      <input id="imp-cta" list="imp-ctas" value="${esc(Q.cta)}" placeholder="Cuenta principal" onchange="IMP.cta=apCtaNorm(this.value)">
      <datalist id="imp-ctas">${ctas.map(c=>`<option value="${esc(c)}">`).join('')}</datalist>
      <div class="hint">${Q.iban?'IBAN del extracto: '+esc(Q.iban.replace(/(.{4})/g,'$1 ').trim())+'. ':''}Ponle el nombre que quieras. Si importas varias cuentas, el saldo se comprueba en cada una por separado.</div></div>
    <ul style="list-style:none;display:grid;gap:4px;font-size:13.5px">${lin.join('')}</ul>
    <details style="margin-top:12px"${falta?' open':''}><summary class="mut" style="cursor:pointer;font-size:13px">Columnas reconocidas (cámbialas si alguna no es correcta)</summary>
      <div class="fr" style="max-width:220px;margin-top:10px"><label for="imp-fila">Fila de la cabecera</label><input id="imp-fila" type="number" min="1" value="${Q.cab.fila+1}" onchange="apImpFilaCab(this.value)"></div>
      <div class="map-grid">${AP_CAMPOS.map(c=>`<div class="fr"><label for="imp-c-${c.k}">${esc(c.n)}${c.req?' *':''}</label><select id="imp-c-${c.k}" onchange="apImpMapa('${c.k}',this.value)">${colOpts(c.k)}</select></div>`).join('')}</div>
    </details></div>
    ${vista.length?`<div style="overflow-x:auto;border-top:1px solid var(--bdr)"><table><thead><tr><th>Fecha</th><th>Descripción</th><th class="tn">Importe</th><th class="tn">Saldo</th><th>Partida y concepto que tendrá</th></tr></thead><tbody>
      ${vista.map(m=>`<tr><td style="white-space:nowrap">${FD(m.f)}</td><td>${esc(m.con)}<div class="mut" style="font-size:11.5px">${esc(apDetalle(m))}</div></td><td class="tn${m.imp>0?' pos':''}">${ES(m.imp)}</td><td class="tn mut">${m.sal!=null?E(m.sal):''}</td><td>${m.pcat?esc(apCatLbl(m.pcat,true)):'<span class="gold">❓ Sin clasificar</span>'}</td></tr>`).join('')}
      </tbody></table><div class="card-bd mut" style="font-size:12px">Los ${N(Math.min(8,nuevos.length))} más recientes de ${N(nuevos.length)} nuevos.</div></div>`:''}
    <div class="card-bd" style="border-top:1px solid var(--bdr)"><div class="factions" style="margin-top:0">
      <button class="btn" onclick="IMP=null;apImpPrev()">Cancelar</button>
      <button class="btn bp-btn" id="imp-ok" ${nuevos.length||Q.notas?'':'disabled'} onclick="apImportar()">✅ ${nuevos.length||!Q.notas?'Importar '+N(nuevos.length)+' movimiento'+(nuevos.length===1?'':'s')+(Q.notas?' y '+N(Q.notas)+' nota'+(Q.notas===1?'':'s'):''):'Añadir '+N(Q.notas)+' nota'+(Q.notas===1?'':'s')}</button></div></div></div>`;
}
function apImportar(){
  const Q=IMP;if(!Q||!Q.movs)return;
  const nuevos=Q.movs.filter(m=>!m.dup);if(!nuevos.length&&!Q.notas)return;
  /* notas del PDF para movimientos que ya estaban (y que no tenían ninguna): se añaden y se vuelven a pasar los filtros */
  const porK=new Map(S.movs.filter(m=>m.k).map(m=>[m.k,m])),conNotaNueva=[];
  Q.movs.forEach(m=>{if(!m.dup||!m.obs)return;const e=porK.get(m.k);if(e&&!e.obs){e.obs=m.obs;conNotaNueva.push(e);}});
  if(!nuevos.length){
    apAplicar(conNotaNueva);IMP=null;stor();
    IMP_RES=`<div class="note ok">📝 <b>Añadidas ${N(conNotaNueva.length)} notas</b> de «${esc(Q.nombre)}» a movimientos que ya estaban importados (no había movimientos nuevos). Las verás en 📋 Movimientos, debajo de la descripción.
      <div class="acts"><button class="btn btn-sm" onclick="IMP_RES=null;goMovs({})">Ver los movimientos</button></div></div>`;
    renderImportar();toast('📝 '+N(conNotaNueva.length)+' notas añadidas'+apRecuerda());return;
  }
  const quitoEj=S.movs.some(m=>m.src==='ejemplo');
  if(quitoEj)S.movs=S.movs.filter(m=>m.src!=='ejemplo');
  const cta=apCtaNorm(Q.cta);
  const lote={id:apId('i'),ts:apAhora(),arch:Q.nombre,n:nuevos.length,dup:Q.movs.length-nuevos.length,desde:nuevos[0].f,hasta:nuevos[nuevos.length-1].f};
  if(cta)lote.cta=cta;if(Q.iban)lote.iban=Q.iban;
  const ms=nuevos.map(m=>{const o={id:apId('m'),f:m.f,fv:m.fv,con:m.con,mov:m.mov,obs:m.obs,imp:m.imp,sal:m.sal,div:m.div,cat:'',man:0,reg:'',nota:'',src:'banco',k:m.k,lote:lote.id,sq:m.sq};if(cta)o.cta=cta;return o;});
  S.movs.push(...ms);S.lotes.push(lote);
  const nuevosF=apFiltrosCuentasPropias();
  if(nuevosF.length)apAplicar();else apAplicar([...ms,...conNotaNueva]);
  const hgs=apHgBuscarPagos();
  const sin=ms.filter(m=>!m.cat).length,tit=Q.titular&&norm(Q.titular).split(' ').length>=2&&!S.reglas.some(r=>norm(r.txt)===norm(Q.titular))?Q.titular:'';
  IMP=null;if(!stor()){IMP_RES=null;renderImportar();return;}
  /* el archivo del banco se guarda tal cual: es la prueba de que el libro dice lo mismo (✅ Control) */
  if(Q.file)apExtrGuardar(Q.file,[...new Set(Q.movs.map(m=>m.f.slice(0,4)))]).then(si=>{if(si){stor();if(TAB==='control')renderControl();}}).catch(e=>console.warn('Extracto:',e));
  const a=apAnios();RF.y=a[0]||'';RF.m='';
  IMP_RES=`<div class="note ok">✓ <b>Importados ${N(ms.length)} movimientos</b> de «${esc(lote.arch)}» (${FD(lote.desde)} – ${FD(lote.hasta)})${lote.dup?' · '+N(lote.dup)+' repetidos no se han vuelto a meter':''}${conNotaNueva.length?' · 📝 '+N(conNotaNueva.length)+' notas añadidas a movimientos que ya estaban':''}.
    ${N(ms.length-sin)} se han clasificado solos${sin?' y <b>'+N(sin)+'</b> quedan sin clasificar':''}.${quitoEj?' Se han quitado los datos de ejemplo.':''}
    ${nuevosF.length?'<br>🔁 Como ya tienes otra cuenta importada, he creado '+(nuevosF.length===1?'el filtro':'los filtros')+' '+nuevosF.map(f=>'«'+esc(f)+'»').join(' y ')+' → Traspasos entre cuentas propias: así el dinero que pasa de una cuenta de la asociación a otra no cuenta como gasto ni como ingreso.':''}
    ${tit?`<br>👤 Titular de la cuenta: <b>${esc(tit)}</b>. Si las transferencias a su nombre son entre cuentas de la propia asociación (no gastos ni ingresos de verdad), crea un filtro que las mande a «Traspasos»: <button class="btn btn-sm" id="imp-titular" onclick="apReglaModal({txt:'${esc(tit.replace(/['\\]/g,''))}',cat:'trasp'},null)">🔁 Crear filtro del titular</button>`:''}
    ${hgs?'<br>🚗 '+(hgs===1?'Una hoja de gastos firmada ha encontrado':N(hgs)+' hojas de gastos firmadas han encontrado')+' su pago.':''}
    <div class="acts">${sin?`<button class="btn btn-sm bp-btn" onclick="IMP_RES=null;goMovs({cat:'_'})">Revisar los ${N(sin)} sin clasificar</button>`:''}<button class="btn btn-sm" onclick="IMP_RES=null;goTab('resumen')">Ver el resumen</button></div></div>`;
  renderImportar();
  toast('✓ '+N(ms.length)+' movimientos importados'+apRecuerda());
}
function apLotesHTML(){
  if(!S.lotes.length)return'';
  const cuenta={};S.movs.forEach(m=>{if(m.lote)cuenta[m.lote]=(cuenta[m.lote]||0)+1;});
  const vc=S.lotes.some(l=>l.cta);
  return`<div class="tbl-wrap"><div class="tbl-hd"><h3>Importaciones hechas</h3><span class="sub">Si una salió mal, puedes deshacerla</span></div><table><thead><tr><th>Cuándo</th><th>Archivo</th>${vc?'<th>Cuenta</th>':''}<th>Periodo</th><th class="tn">Nuevos</th><th class="tn">Repetidos</th><th class="tn">Quedan</th><th></th></tr></thead><tbody>
    ${S.lotes.slice().reverse().map(l=>`<tr><td style="white-space:nowrap">${esc(l.ts)}</td><td>${esc(l.arch)}</td>${vc?`<td>${esc(l.cta||'Cuenta principal')}</td>`:''}<td style="white-space:nowrap">${FD(l.desde)} – ${FD(l.hasta)}</td><td class="tn">${N(l.n)}</td><td class="tn mut">${N(l.dup||0)}</td><td class="tn">${N(cuenta[l.id]||0)}</td>
      <td class="acts-c"><button class="btn btn-sm bd-btn" onclick="apDeshacerLote('${esc(l.id)}')">Deshacer</button></td></tr>`).join('')}</tbody></table></div>`;
}
function apDeshacerLote(id){
  const l=S.lotes.find(x=>x.id===id);if(!l)return;
  const n=S.movs.filter(m=>m.lote===id).length;
  apConfirm('Deshacer una importación','Se quitarán los <b>'+N(n)+'</b> movimientos que entraron con «'+esc(l.arch)+'» ('+esc(l.ts)+'), también los que hayas clasificado a mano.','Deshacer importación',()=>{
    S.movs=S.movs.filter(m=>m.lote!==id);S.lotes=S.lotes.filter(x=>x.id!==id);stor();renderImportar();toast('Importación deshecha: '+N(n)+' movimientos quitados');},true);
}
/* CUENTAS: cada movimiento del banco lleva el nombre de su cuenta (m.cta; vacío = «Cuenta principal»). Las cuentas
   salen solo de lo importado: lo apuntado a mano (efectivo) no es ninguna cuenta del banco. */
function apCtaNorm(v){v=String(v||'').replace(/\s+/g,' ').trim().slice(0,40);return norm(v)==='CUENTA PRINCIPAL'?'':v;}
function apCuentas(){const cs=[...new Set(S.movs.filter(m=>m.src!=='mano').map(m=>m.cta||''))].sort();return cs.length?cs:[''];}
function apCtaLbl(c){return c||'Cuenta principal';}
/* Nombre propuesto: el que ya tenía esa cuenta (mismo IBAN), el del banco + últimos dígitos, o el de la última importación */
function apCuentaPara(iban){
  if(iban){const l=S.lotes.slice().reverse().find(l=>l.iban===iban);return l?(l.cta||''):apNombreCuenta(iban);}
  const u=S.lotes.length?S.lotes[S.lotes.length-1]:null;return u&&!u.iban?(u.cta||''):'';
}
/* Si hay dos o más cuentas con IBAN, un movimiento que menciona el IBAN de otra cuenta de la asociación es un traspaso:
   se crea (una vez) un filtro visible «IBAN» → Traspasos entre cuentas propias. Devuelve los IBAN con filtro nuevo. */
function apFiltrosCuentasPropias(){
  const ibans=[...new Set(S.lotes.map(l=>l.iban).filter(Boolean))],out=[];
  if(ibans.length<2||!apCat('trasp'))return out;
  ibans.forEach(ib=>{
    if(S.reglas.some(r=>norm(r.txt)===ib))return;
    S.reglas.unshift({id:apId('r'),txt:ib,campo:'todo',signo:'',imp:null,cat:'trasp',on:true,serie:false});out.push(ib);
  });
  return out;
}
