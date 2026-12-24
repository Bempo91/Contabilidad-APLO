/* AJUSTES: nombre de la asociación, partidas y conceptos (crear, renombrar, mover, ordenar, borrar) y datos
   (copia, borrar) */
function renderAjustes(){
  const c=document.getElementById('content');
  const nm={},nr={};S.movs.forEach(m=>{if(m.cat)nm[m.cat]=(nm[m.cat]||0)+1;});S.reglas.forEach(r=>{nr[r.cat]=(nr[r.cat]||0)+1;});
  const np=id=>S.cats.filter(k=>k.p===id).reduce((s,k)=>s+(nm[k.id]||0),0);
  const filas=S.partidas.map((p,i)=>{
    const cs=S.cats.filter(k=>k.p===p.id);
    return`<tr class="par-aj"><td><input class="em" value="${esc(p.e)}" aria-label="Icono de la partida" onchange="apParSet('${esc(p.id)}','e',this.value)"></td>
      <td><input class="nm" id="par-n-${esc(p.id)}" value="${esc(p.n)}" aria-label="Nombre de la partida" onchange="apParSet('${esc(p.id)}','n',this.value)"></td>
      <td><select aria-label="Tipo" onchange="apParSet('${esc(p.id)}','t',this.value)">${Object.entries(AP_TIPOS).map(([t,n])=>`<option value="${t}"${p.t===t?' selected':''}>${n}</option>`).join('')}</select></td>
      <td class="tn">${N(np(p.id))}</td><td class="tn mut">${N(cs.reduce((s,k)=>s+(nr[k.id]||0),0))}</td>
      <td class="c347">${p.t==='x'?'<span class="mut">—</span>':`<input type="checkbox" aria-label="Cuenta para el Modelo 347" title="Cuenta para el Modelo 347" ${p.n347?'':'checked'} onchange="apParSet('${esc(p.id)}','n347',this.checked?0:1)">`}</td>
      <td class="acts-c"><button class="ico-btn" title="Subir" ${i===0?'disabled':''} onclick="apParMover('${esc(p.id)}',-1)">⬆️</button><button class="ico-btn" title="Bajar" ${i===S.partidas.length-1?'disabled':''} onclick="apParMover('${esc(p.id)}',1)">⬇️</button><button class="ico-btn" title="Añadir un concepto a esta partida" onclick="apCatNueva('${esc(p.id)}')">➕</button><button class="ico-btn" title="Borrar la partida" onclick="apParBorrar('${esc(p.id)}')">🗑</button></td></tr>
    ${cs.map(k=>`<tr class="sub-aj"><td></td><td><input class="nm" id="cat-n-${esc(k.id)}" value="${esc(k.n)}" aria-label="Nombre del concepto" onchange="apCatSet('${esc(k.id)}','n',this.value)"></td>
      <td><select aria-label="Partida del concepto" title="Cambiar de partida" onchange="apCatSet('${esc(k.id)}','p',this.value)">${S.partidas.map(q=>`<option value="${esc(q.id)}"${q.id===k.p?' selected':''}>${esc(q.e+' '+q.n)}</option>`).join('')}</select></td>
      <td class="tn">${N(nm[k.id]||0)}</td><td class="tn mut">${N(nr[k.id]||0)}</td><td></td>
      <td class="acts-c"><button class="ico-btn" title="Borrar el concepto" onclick="apCatBorrar('${esc(k.id)}')">🗑</button></td></tr>`).join('')}`;
  }).join('');
  c.innerHTML=apSrvAjustesHTML()+`<div class="two"><div class="card"><div class="tbl-hd"><h3>🏛️ La asociación</h3></div><div class="card-bd">
      <div class="fr" style="max-width:420px"><label for="aj-org">Nombre (sale en el Resumen y al imprimir)</label><input id="aj-org" value="${esc(S.org)}" onchange="apAjOrg(this.value)"></div>
      <div class="fr" style="max-width:420px"><label for="aj-nif">NIF de la asociación</label><input id="aj-nif" value="${esc(S.nif||'')}" placeholder="se lee solo de la primera factura" onchange="apAjNif(this.value)">
        <div class="hint">Al leer una factura, este NIF no se toma por el del proveedor. Si está vacío, se apunta solo con el que va junto al nombre de la asociación en la primera factura.</div></div>
      <div class="fgrid"><div class="fr"><label for="aj-dom">Domicilio</label><input id="aj-dom" value="${esc(S.dom)}" onchange="apAjSet('dom',this.value)"></div>
        <div class="fr"><label for="aj-loc">Localidad</label><input id="aj-loc" value="${esc(S.loc)}" onchange="apAjSet('loc',this.value)"></div></div>
      <div class="fgrid g3"><div class="fr"><label for="aj-pres">Presidente/a</label><input id="aj-pres" value="${esc(S.cargos.pres)}" onchange="apAjSet('pres',this.value)"></div>
        <div class="fr"><label for="aj-secr">Secretario/a</label><input id="aj-secr" value="${esc(S.cargos.secr)}" onchange="apAjSet('secr',this.value)"></div>
        <div class="fr"><label for="aj-teso">Tesorero/a</label><input id="aj-teso" value="${esc(S.cargos.teso)}" onchange="apAjSet('teso',this.value)"></div></div>
      <div class="hint" style="margin:-4px 0 10px">Salen en las hojas de gastos, las actas y las convocatorias.${SRV.on?' Son los de la sección «'+esc(apSecNombre(SRV.sec))+'».':''}</div>
      <label class="chk"><input type="checkbox" id="aj-verafi"${S.verAfi?' checked':''} onchange="S.verAfi=this.checked?1:0;stor();renderNav()"> <span><b>Enseñar siempre «Afiliados» y «Actas» en el menú</b><span class="hint">Sin marcar, solo salen si tienen datos.</span></span></label>
      <p class="mut" style="font-size:12.5px;line-height:1.5">Cada movimiento se clasifica en un <b>concepto</b>, y cada concepto pertenece a una <b>partida</b>. El tipo (ingreso, gasto o «no cuenta») se elige en la partida. Abajo puedes cambiar los nombres, crear partidas y conceptos nuevos o mover un concepto a otra partida.</p>
    </div></div>
    <div class="card"><div class="tbl-hd"><h3>💾 Los datos</h3></div><div class="card-bd">
      <p class="mtext" style="margin-bottom:12px">${SRV.on?'Se guardan en el servidor, en la sección «<b>'+esc(apSecNombre(SRV.sec))+'</b>» (y una copia en este navegador). Aun así, pulsa <b>💾 Guardar</b>':'Se guardan solo en este navegador. Pulsa <b>💾 Guardar</b>'} de vez en cuando: descarga una copia (${esc(apNombreCopia())}) que puedes abrir con 📂 en otro ordenador o si borras el navegador. Así también se la puedes pasar a quien te releve en la tesorería. Los PDF de las facturas no van en esta copia: descárgalos en un ZIP desde 📎 Facturas.</p>
      <div class="stitle">📁 Carpeta de la tesorería</div>${apCarpetaHTML()}<div class="stitle"></div>
      <div class="factions" style="justify-content:flex-start;margin-top:0"><button class="btn" onclick="apSave()">💾 Guardar copia</button><button class="btn" onclick="document.getElementById('imp-file').click()">📂 Abrir una copia</button></div>
      <div class="stitle">Más opciones</div>
      <div class="factions" style="justify-content:flex-start;margin-top:0"><button class="btn btn-sm" onclick="apRestaurarSerie()">🔄 Recuperar los filtros de serie</button>
      <button class="btn btn-sm bd-btn" onclick="apBorrarMovs()">🗑 Borrar todos los movimientos</button><button class="btn btn-sm bd-btn" onclick="apEmpezarCero()">⚠ Empezar de cero</button></div>
      <p class="mut" style="font-size:12px;margin-top:12px">Contabilidad APLO · Rev. ${esc(String(AP_VER).replace(/^rev/i,''))} · ${esc(AP_DATE)} · ${N(S.movs.length)} movimientos · ${N(S.reglas.length)} filtros</p>
    </div></div></div>
    <div class="tbl-wrap"><div class="tbl-hd"><h3>📚 Partidas y conceptos <span class="sub">· ${N(S.partidas.length)} partidas · ${N(S.cats.length)} conceptos</span></h3><button class="btn btn-sm" onclick="apParNueva()">➕ Nueva partida</button></div>
    <table class="cat-tbl"><thead><tr><th>Icono</th><th>Partida / concepto</th><th>Tipo / partida</th><th class="tn">Movimientos</th><th class="tn">Filtros</th><th title="Si la partida cuenta para el Modelo 347 (🧾)">347</th><th></th></tr></thead><tbody>${filas}</tbody></table>
    <div class="card-bd mut" style="font-size:12px">El orden de las partidas es el del Resumen. «No cuenta» sirve para los traspasos entre cuentas propias de la asociación: no suman ni como gasto ni como ingreso. La casilla «347» dice si los pagos y cobros de esa partida cuentan para el Modelo 347 (de entrada no cuentan las cuotas, las subvenciones y donativos ni los impuestos; confírmalo con la gestoría).</div></div>`;
  apSrvTrasAjustes();
}
function apAjSet(k,v){v=String(v||'').trim().slice(0,120);if(k==='dom'||k==='loc')S[k]=v;else S.cargos[k]=v;stor();toast('✓ Guardado');}
function apAjNif(v){
  const t=String(v||'').replace(/[\s.\-]+/g,'').toUpperCase().slice(0,15),ok=apNifValido(t);
  S.nif=ok||t;stor();renderAjustes();
  toast(!t?'NIF de la asociación borrado':ok?'✓ NIF de la asociación guardado':'⚠ Guardado, pero «'+t+'» no parece un NIF válido (la letra o el dígito de control no cuadran)',!t||!!ok);
}
function apAjOrg(v){v=String(v||'').trim().slice(0,80);S.org=v||'APLO';stor();renderAjustes();toast('✓ Nombre guardado');}
function apParSet(id,k,v){
  const p=apPar(id);if(!p)return;
  if(k==='n347'){p.n347=v?1:0;stor();toast(p.n347?'«'+p.n+'» ya no cuenta para el Modelo 347':'«'+p.n+'» cuenta para el Modelo 347');return;}
  v=String(v||'').trim();
  if(k==='n'&&!v){toast('La partida necesita un nombre',false);renderAjustes();return;}
  if(k==='e')v=Array.from(v||'🏷️').slice(0,2).join('');
  if(k==='n')v=v.slice(0,60);
  p[k]=v;apSyncTipos();stor();
  if(k==='t'){renderAjustes();toast('✓ La partida «'+p.n+'» ahora es de tipo «'+AP_TIPOS[v]+'»');}
}
function apParMover(id,dir){
  const i=S.partidas.findIndex(p=>p.id===id),j=i+dir;if(i<0||j<0||j>=S.partidas.length)return;
  [S.partidas[i],S.partidas[j]]=[S.partidas[j],S.partidas[i]];stor();renderAjustes();
}
function apParNueva(){
  const id=apId('p');S.partidas.push({id,e:'🏷️',n:'Nueva partida',t:'g'});
  S.cats.push({id:apId('c'),p:id,n:'Nuevo concepto',t:'g'});apSyncTipos();stor();renderAjustes();
  const i=document.getElementById('par-n-'+id);if(i){i.focus();i.select();}
}
function apParBorrar(id){
  const p=apPar(id);if(!p)return;
  if(S.partidas.length<2){toast('Tiene que quedar al menos una partida',false);return;}
  const cs=new Set(S.cats.filter(k=>k.p===id).map(k=>k.id)),nm=S.movs.filter(m=>cs.has(m.cat)).length,nr=S.reglas.filter(r=>cs.has(r.cat)).length;
  apConfirm('🗑 Borrar partida','¿Borrar la partida «<b>'+esc(p.e+' '+p.n)+'</b>»'+(cs.size?' y sus <b>'+N(cs.size)+'</b> conceptos':'')+'?'+(nm?' Sus <b>'+N(nm)+'</b> movimientos se vuelven a clasificar con los filtros (o quedan sin clasificar).':'')+(nr?' Se borran también los <b>'+N(nr)+'</b> filtros que los usan.':''),'Borrar',()=>{
    S.partidas=S.partidas.filter(x=>x.id!==id);S.cats=S.cats.filter(k=>!cs.has(k.id));S.reglas=S.reglas.filter(r=>!cs.has(r.cat));
    S.movs.forEach(m=>{if(cs.has(m.cat)){m.cat='';m.man=0;m.reg='';}});
    apAplicar();stor();renderAjustes();toast('🗑 Partida borrada');},true);
}
function apCatSet(id,k,v){
  const c=apCat(id);if(!c)return;v=String(v||'').trim();
  if(k==='n'&&!v){toast('El concepto necesita un nombre',false);renderAjustes();return;}
  c[k]=k==='n'?v.slice(0,70):v;
  if(k==='p'){
    /* al cambiar de partida, el concepto se pone el último de su nueva partida */
    S.cats=S.cats.filter(x=>x!==c);const j=S.cats.map(x=>x.p).lastIndexOf(v);S.cats.splice(j>=0?j+1:S.cats.length,0,c);
    apSyncTipos();stor();renderAjustes();toast('✓ «'+c.n+'» pasa a la partida «'+apParLbl(v)+'»');return;
  }
  stor();
}
function apCatNueva(pid){
  const id=apId('c'),j=S.cats.map(x=>x.p).lastIndexOf(pid);
  S.cats.splice(j>=0?j+1:S.cats.length,0,{id,p:pid,n:'Nuevo concepto',t:'g'});apSyncTipos();stor();renderAjustes();
  const i=document.getElementById('cat-n-'+id);if(i){i.focus();i.select();}
}
function apCatBorrar(id){
  const c=apCat(id);if(!c)return;
  const nm=S.movs.filter(m=>m.cat===id).length,nr=S.reglas.filter(r=>r.cat===id).length;
  apConfirm('🗑 Borrar concepto','¿Borrar «<b>'+esc(apCatLbl(id,true))+'</b>»?'+(nm?' Sus <b>'+N(nm)+'</b> movimientos se vuelven a clasificar con los filtros (o quedan sin clasificar).':'')+(nr?' Se borran también los <b>'+N(nr)+'</b> filtros que lo usan.':''),'Borrar',()=>{
    S.cats=S.cats.filter(x=>x.id!==id);S.reglas=S.reglas.filter(r=>r.cat!==id);
    S.movs.forEach(m=>{if(m.cat===id){m.cat='';m.man=0;m.reg='';}});
    apAplicar();stor();renderAjustes();toast('🗑 Concepto borrado');},true);
}
function apRestaurarSerie(){
  const ya=new Set(S.reglas.map(r=>r.id)),nuevas=apNuevo().reglas.filter(r=>!ya.has(r.id)&&apCat(r.cat));
  if(!nuevas.length){toast('Ya tienes todos los filtros de serie');return;}
  S.reglas.push(...nuevas);const n=apAplicar();stor();renderAjustes();toast('🔄 '+N(nuevas.length)+' filtros de serie recuperados'+(n?' · '+N(n)+' movimientos clasificados':''));
}
function apBorrarMovs(){
  apConfirm('🗑 Borrar todos los movimientos','Se borran los <b>'+N(S.movs.length)+'</b> movimientos y el historial de importaciones. Se conservan las partidas, los conceptos y los filtros. Puedes volver atrás con ↩️ Deshacer hasta que guardes.','Borrar movimientos',()=>{
    S.movs=[];S.lotes=[];stor();renderAjustes();toast('🗑 Movimientos borrados');},true);
}
function apEmpezarCero(){
  apConfirm('⚠ Empezar de cero','Se borra <b>todo</b>: movimientos, tus filtros, partidas y conceptos, y vuelve a como estaba la app al principio. Puedes volver atrás con ↩️ Deshacer hasta que guardes.','Borrar todo',()=>{
    AP_LOG_SALTA='Empezar de cero';S=apNuevo();apMigraciones();AP_NOVEDAD='';stor();goTab('resumen');toast('Todo borrado: la app está como nueva');},true);
}
