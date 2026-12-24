/* MOVIMIENTOS: lista con buscador y filtros, cambio de concepto a mano, selección múltiple, crear un filtro a
   partir de un movimiento, marcar como extraordinario (⚡), editar, añadir a mano (p. ej. pagos en efectivo) y borrar.
   Columna «Descripción»: la del banco, que el usuario puede cambiar pulsando sobre ella (m.des; vacía = la del banco).
   Columna «Notas»: la nota que trae el extracto (🖍️ observaciones o nota escrita sobre el PDF) y la del usuario (📝 m.nota),
   que se escribe pulsando en la celda. */
const MF_DEF={q:'',y:'',m:'',cat:'',t:'',cta:'*',ter:'',pag:100};   // cat: '' todo · '_' sin clasificar · 'p:ID' partida · id concepto; cta '*' = todas; ter: tercero (Modelo 347)
let MF={...MF_DEF},MSEL=new Set(),MV_SUG=null,MV_QT=null,AP_VARIAS_CTAS=false;
function goMovs(f){MF={...MF_DEF,...f};MSEL.clear();MV_SUG=null;goTab('movs');}
function apMovsFiltrados(){
  const q=norm(MF.q),qn=String(MF.q).replace(',','.').trim(),mp=MF.ter?apTerMapa():null,dm=MF.t==='sj'?apDocsPorMov():null;
  return S.movs.filter(m=>{
    if(MF.ter){const t=apTercero(m,mp);if(!t||t.id!==MF.ter)return false;}
    if(MF.y&&m.f.slice(0,4)!==MF.y)return false;
    if(MF.m&&m.f.slice(5,7)!==MF.m)return false;
    if(!apEnCat(m,MF.cat))return false;
    if(MF.t==='g'&&!(m.imp<0))return false;
    if(MF.t==='i'&&!(m.imp>0))return false;
    if(MF.t==='e'&&!m.ext)return false;
    if(MF.t==='sj'&&(!apNecesitaJust(m)||dm.has(m.id)))return false;
    if(MF.cta!=='*'&&MF.cta!=null&&(m.cta||'')!==MF.cta)return false;
    if(q&&!(norm(m.con+' '+(m.des||'')+' '+m.mov+' '+m.obs+' '+m.nota).includes(q)||(qn&&/^[0-9.]+$/.test(qn)&&String(Math.abs(m.imp)).startsWith(qn))))return false;
    return true;
  }).sort((a,b)=>-apCrono(a,b));
}
function renderMovs(){
  const c=document.getElementById('content');
  if(!S.movs.length){c.innerHTML=`<div class="note">Todavía no hay movimientos. <button class="lnk" onclick="goTab('importar')">Importa el extracto del banco</button> o <button class="lnk" onclick="apNuevoMov()">añade uno a mano</button>.</div>`;return;}
  const an=apAnios(),ms=MF.y?[...new Set(S.movs.filter(m=>m.f.startsWith(MF.y)).map(m=>m.f.slice(5,7)))].sort():[];
  const nSin=S.movs.filter(m=>!m.cat).length;
  c.innerHTML=apBannerEjemplo()+`<div class="frow">
    <input class="fin grow" id="mv-q" type="search" placeholder="🔎 Buscar descripción, IBAN, comercio o importe…" value="${esc(MF.q)}" oninput="MF.q=this.value;MF.pag=100;clearTimeout(MV_QT);MV_QT=setTimeout(apMovsLista,180)" aria-label="Buscar">
    <select class="fin" id="mv-y" aria-label="Año" onchange="MF.y=this.value;MF.m='';MF.pag=100;renderMovs()"><option value="">Todos los años</option>${an.map(y=>`<option${MF.y===y?' selected':''}>${y}</option>`).join('')}</select>
    ${MF.y?`<select class="fin" id="mv-m" aria-label="Mes" onchange="MF.m=this.value;MF.pag=100;apMovsLista()"><option value="">Todo el año</option>${ms.map(m=>`<option value="${m}"${MF.m===m?' selected':''}>${MESES[+m-1]}</option>`).join('')}</select>`:''}
    <select class="fin" id="mv-cat" aria-label="Partida o concepto" onchange="MF.cat=this.value;MF.pag=100;apMovsLista()"><option value="">Todas las partidas</option><option value="_"${MF.cat==='_'?' selected':''}>❓ Sin clasificar (${N(nSin)})</option>${apCatOpts(MF.cat==='_'?'':MF.cat,false,'',true)}</select>
    <select class="fin" id="mv-t" aria-label="Tipo" onchange="MF.t=this.value;MF.pag=100;apMovsLista()"><option value="">Cargos y abonos</option><option value="g"${MF.t==='g'?' selected':''}>Solo cargos (sale dinero)</option><option value="i"${MF.t==='i'?' selected':''}>Solo abonos (entra dinero)</option><option value="e"${MF.t==='e'?' selected':''}>⚡ Solo extraordinarios</option><option value="sj"${MF.t==='sj'?' selected':''}>📎 Pagos sin justificante</option></select>
    ${apCuentas().length>1?`<select class="fin" id="mv-cta" aria-label="Cuenta" onchange="MF.cta=this.value;MF.pag=100;apMovsLista()"><option value="*">Todas las cuentas</option>${apCuentas().map(c=>`<option value="${esc(c)}"${MF.cta===c?' selected':''}>🏦 ${esc(apCtaLbl(c))}</option>`).join('')}</select>`:''}
    ${MF.ter?`<button class="chp on" id="mv-ter" title="Quitar este filtro" onclick="MF.ter='';renderMovs()">👤 ${esc(apTercerosTodos().get(MF.ter)||'tercero')} ✕</button>`:''}
    <button class="btn" onclick="apNuevoMov()">➕ Añadir a mano</button>
  </div><div id="mv-sug"></div><div id="mv-list"></div>`;
  apMovsLista();
}
function apMovsLista(){
  const el=document.getElementById('mv-list');if(!el)return;
  const ls=apMovsFiltrados(),vis=ls.slice(0,MF.pag);
  let g=0,i=0,ne=0,ve=0;ls.forEach(m=>{const v=cents(m.imp);if(v<0)g-=v;else i+=v;if(m.ext){ne++;ve+=v;}});
  for(const id of [...MSEL])if(!S.movs.some(m=>m.id===id))MSEL.delete(id);
  const todos=ls.length>0&&ls.every(m=>MSEL.has(m.id));
  AP_VARIAS_CTAS=apCuentas().length>1;AP_DOCS_MOV=apDocsPorMov();
  el.innerHTML=`<div class="sumline"><b>${N(ls.length)}</b> movimiento${ls.length===1?'':'s'} · cargos <b>${E(-g/100)}</b> · abonos <b>${ES(i/100)}</b>${ne?` · ⚡ <b>${N(ne)}</b> extraordinario${ne===1?'':'s'} (${ES(ve/100)})`:''}${MF.cat==='_'&&ls.length?' · elige el concepto de cada uno o pulsa 🪄 para crear un filtro':''}${MF.t==='sj'&&ls.length?' · pulsa 📎 para adjuntar su factura, o ✏️ si un pago no lleva justificante':''}</div>
    ${apPropHTML(ls)}
    ${MSEL.size?apBulkBar():''}
    ${ls.length?`<div class="tbl-wrap"><table class="mv-tbl"><thead><tr>
      <th><input type="checkbox" title="Seleccionar los ${N(ls.length)} movimientos de la lista" aria-label="Seleccionar todos" ${todos?'checked':''} onchange="apSelTodos(this.checked)"></th>
      <th>Fecha</th><th title="La del banco. Pulsa sobre ella para escribir de qué se trata">Descripción</th><th title="La nota que trae el extracto y la tuya. Pulsa en la celda para escribir la tuya">Notas</th><th class="tn">Importe</th><th>Partida › concepto</th><th>Cómo</th><th></th></tr></thead>
      <tbody>${vis.map(apFilaMov).join('')}</tbody></table>
      ${ls.length>vis.length?`<div class="mas"><button class="btn" onclick="MF.pag+=200;apMovsLista()">Mostrar más (${N(ls.length-vis.length)} restantes)</button></div>`:''}</div>`
    :`<div class="note">${MF.cat==='_'?'✓ No queda ningún movimiento sin clasificar con estos filtros.':'No hay movimientos con estos filtros.'}</div>`}`;
  apSugHTML();
}
function apFiltroDe(id){return S.reglas.find(r=>r.id===id)||null;}
/* 💡 Propuestas aprendidas de lo ya clasificado (apPropuestas): con «❓ Sin clasificar», la lista; si no, un aviso.
   Si a ese tercero siempre se le clasificó igual → 🪄 crear el filtro (para los próximos también). Si se le pagaron cosas
   distintas → se ponen a mano los pendientes en el concepto que elija el usuario (un filtro cambiaría los otros). */
let AP_PROPS=[];
function apPropHTML(ls){
  const todas=apPropuestas();
  if(MF.cat!=='_'){
    const n=todas.reduce((s,p)=>s+p.pend.length,0);
    return n&&!MF.cat&&!MF.q?`<div class="note prop-av">💡 <b>${N(n)}</b> movimiento${n===1?'':'s'} sin clasificar se ${n===1?'puede':'pueden'} clasificar aprendiendo de los que ya lo están (también de las notas escritas en el PDF). <button class="lnk" id="prop-ver" onclick="MF.cat='_';MF.pag=100;renderMovs()">Ver las propuestas</button></div>`:'';
  }
  const en=new Set(ls.map(m=>m.id));
  AP_PROPS=todas.map(p=>({...p,pend:p.pend.filter(m=>en.has(m.id))})).filter(p=>p.pend.length);
  if(!AP_PROPS.length)return'';
  const lbl=c=>esc(apCatLbl(c,true));
  return`<div class="note prop"><b>💡 Propuestas aprendidas de lo ya clasificado</b> <span class="mut">(a mano, con filtros, con facturas o por las notas escritas en el PDF)</span>
    <ul class="prop-l">${AP_PROPS.map((p,i)=>{
      const igual=!p.otros.length,pv=p.pend.slice(0,4).map(m=>FD(m.f)+' '+ES(m.imp)).join(' · ')+(p.pend.length>4?' y '+N(p.pend.length-4)+' más':'');
      return`<li id="prop-${i}"><b>${esc(p.ter)}</b>: ${igual?(p.de===1?'la vez anterior fue':'las '+N(p.de)+' veces anteriores fue'):N(p.veces)+' de '+N(p.de)+' veces fue'} <b>${lbl(p.cat)}</b>${igual?'':' ('+p.otros.map(([c,n])=>N(n)+' '+lbl(c)).join(', ')+')'}${p.notas.length?' · notas: '+p.notas.map(t=>'«'+esc(t.slice(0,40))+'»').join(', '):''}.
        <small>Sin clasificar: ${pv}</small>
        <div class="acts">${igual?`<button class="btn btn-sm bp-btn" id="prop-fil-${i}" onclick="apPropFiltro(${i})">🪄 Crear el filtro</button>`
          :`<select class="fin" id="prop-cat-${i}" aria-label="Concepto">${apCatOpts(p.cat)}</select><button class="btn btn-sm bp-btn" id="prop-man-${i}" onclick="apPropAMano(${i})">✋ Ponerlo${p.pend.length===1?'':'s'} ahí</button>`}
          <button class="btn btn-sm" onclick="apPropNo(${i})">No</button></div></li>`;}).join('')}</ul></div>`;
}
function apPropFiltro(i){const p=AP_PROPS[i];if(p)apReglaModal({txt:p.txt,campo:'todo',signo:p.signo,imp:null,cat:p.cat,on:true},null);}
function apPropAMano(i){
  const p=AP_PROPS[i],sel=document.getElementById('prop-cat-'+i);if(!p||!sel)return;
  const cat=sel.value;if(!cat){toast('Elige el concepto',false);return;}
  p.pend.forEach(m=>{m.cat=cat;m.man=1;m.reg='';});
  stor();apMovsLista();toast('✋ '+N(p.pend.length)+' movimiento'+(p.pend.length===1?'':'s')+' en '+apCatLbl(cat,true)+' (puestos a mano)');
}
function apPropNo(i){const p=AP_PROPS[i];if(p){AP_PROP_NO.add(p.k);apMovsLista();}}
function apFilaMov(m){
  const r=m.reg?apFiltroDe(m.reg):null,p=apParDe(m.cat);
  const how=m.man?`<span class="badge bw" title="Puesto a mano: los filtros no lo cambian">✋ a mano</span> <button class="ico-btn" title="Volver a clasificarlo con los filtros" onclick="apAuto('${m.id}')">↺</button>`
    :r?`<span class="badge bz" title="${esc((r.serie?'Filtro de serie':'Tu filtro')+': '+r.txt)}">🪄 ${r.serie?'de serie':'tu filtro'}</span>`:'<span class="mut">—</span>';
  const det=[apDetalle(m,true),AP_VARIAS_CTAS?'🏦 '+apCtaLbl(m.cta):''].filter(Boolean).join(' · ');
  return`<tr id="mv-${m.id}"${MSEL.has(m.id)?' class="sel"':''}>
    <td><input type="checkbox" aria-label="Seleccionar" ${MSEL.has(m.id)?'checked':''} onchange="apSel('${m.id}',this.checked)"></td>
    <td style="white-space:nowrap">${FD(m.f)}</td>
    <td class="con" id="mvd-${m.id}">${apCeldaDes(m)}${det?`<small>${esc(det)}</small>`:''}${m.src==='mano'?'<small>✍️ añadido a mano</small>':''}${m.ext?'<small class="ext">⚡ Extraordinario: no cuenta en las medias ni en la comparación entre años</small>':''}</td>
    <td class="notas" id="mvn-${m.id}">${apCeldaNotas(m)}</td>
    <td class="tn${m.imp>0?' pos':''}">${ES(m.imp)}</td>
    <td class="cc">${p?`<small class="par">${esc(p.e+' '+p.n)}</small>`:''}<select class="${m.cat?'':'vacio'}" aria-label="Concepto" onchange="apSetCat('${m.id}',this.value)">${apCatOpts(m.cat)}</select></td>
    <td style="white-space:nowrap">${how}</td>
    <td class="acts-c">${apDocBoton(m)}<button class="ico-btn" title="Crear un filtro a partir de este movimiento" onclick="apFiltroDesde('${m.id}')">🪄</button><button class="ico-btn ext-btn${m.ext?' on':''}" id="ext-${m.id}" aria-pressed="${m.ext?'true':'false'}" title="${m.ext?'Es extraordinario: pulsa para quitarlo':'Marcar como extraordinario (cuenta en los totales, pero no en las medias ni en la comparación entre años)'}" onclick="apSetExt('${m.id}')">⚡</button><button class="ico-btn" title="Ver / editar" onclick="apEditMov('${m.id}')">✏️</button></td></tr>`;
}
function apMov(id){return S.movs.find(m=>m.id===id);}
/* Descripción (se cambia pulsando sobre ella) y notas (la del extracto y la del usuario, que se escribe pulsando) */
function apCeldaDes(m){
  return`<button class="ed-txt" title="Pulsa para cambiar la descripción y poner de qué se trata" onclick="apEditarCelda('${m.id}','des')"><b>${esc(apDes(m)||'(sin descripción)')}</b></button>`
    +(m.des?`<small class="banco" title="Descripción que da el banco">🏦 ${esc(m.con)}</small>`:'');
}
function apCeldaNotas(m){
  const o=apObsUtil(m);
  return(o?`<small class="nb" title="Nota que trae el extracto del banco (escrita sobre el PDF u observaciones del banco)">🖍️ ${esc(o)}</small>`:'')
    +(m.nota?`<button class="ed-txt nota" title="Pulsa para cambiar tu nota" onclick="apEditarCelda('${m.id}','nota')">📝 ${esc(m.nota)}</button>`
      :`<button class="ed-txt vacia" title="Pulsa para escribir una nota" aria-label="Escribir una nota" onclick="apEditarCelda('${m.id}','nota')"></button>`);
}
/* Editar en la propia fila: Intro (o salir de la casilla) guarda; Esc deja lo que había */
function apEditarCelda(id,campo){
  const m=apMov(id),td=document.getElementById((campo==='des'?'mvd-':'mvn-')+id);if(!m||!td)return;
  const banco=campo==='des'&&m.src!=='mano';
  td.innerHTML=`<input class="ed-in" id="ed-${campo}-${id}" value="${esc(campo==='des'?apDes(m):m.nota)}" aria-label="${campo==='des'?'Descripción':'Nota'}" placeholder="${campo==='des'?esc(banco?m.con:'Descripción'):'Para qué fue, quién lo cobró, nº de justificante…'}">`
    +(banco?`<small class="banco">🏦 Banco: ${esc(m.con)}</small><small class="mut">Intro guarda · Esc deja lo que había · vacía vuelve a la del banco</small>`:'<small class="mut">Intro guarda · Esc deja lo que había</small>');
  const i=td.querySelector('input');let hecho=false;
  i.focus();i.select();
  i.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();i.blur();}else if(e.key==='Escape'){e.preventDefault();e.stopPropagation();hecho=true;apFilaRedibujar(id);}});
  i.addEventListener('blur',()=>{if(hecho)return;hecho=true;apGuardarCelda(id,campo,i.value);});
}
function apFilaRedibujar(id){const m=apMov(id),tr=document.getElementById('mv-'+id);if(m&&tr)tr.outerHTML=apFilaMov(m);}
/* Guarda la descripción o la nota. Una descripción nueva se lee también con los filtros (si no está puesto a mano) */
function apGuardarCelda(id,campo,v){
  const m=apMov(id);if(!m)return;
  v=String(v||'').replace(/\s+/g,' ').trim();
  if(campo==='nota'){
    if(v===m.nota){apFilaRedibujar(id);return;}
    m.nota=v;stor();apFilaRedibujar(id);toast(v?'📝 Nota guardada':'Nota borrada');return;
  }
  if(m.src==='mano'&&!v){apFilaRedibujar(id);toast('Pon una descripción',false);return;}
  const r0=apFiltroDelMov(m),vieja=apDesPropia(m);
  if(!apPonerDes(m,v)){apFilaRedibujar(id);return;}
  let msg=m.src==='mano'?'✓ Descripción cambiada':m.des?'✓ Descripción cambiada (la del banco se sigue viendo debajo)':'✓ Vuelve a verse la descripción del banco';
  if(!m.man){const antes=m.cat;apAplicar([m]);if(m.cat!==antes)msg+=m.cat?' · con ella, los filtros lo llevan a '+apCatLbl(m.cat,true):' · ya no lo clasifica ningún filtro';}
  stor();apFilaRedibujar(id);toast(msg);
  apDesOtrosPreguntar(m,r0,v,vieja);
}
/* Pone la descripción v a un movimiento (vacía = la del banco). En uno añadido a mano cambia su descripción (con), que
   no puede quedar vacía. Devuelve true si ha cambiado algo. */
function apPonerDes(m,v){
  v=String(v||'').replace(/\s+/g,' ').trim();
  if(m.src==='mano'){if(!v||v===m.con)return false;m.con=v;return true;}
  const nv=v&&v!==m.con?v:'';
  if(nv===(m.des||''))return false;
  if(nv)m.des=nv;else delete m.des;
  return true;
}
function apDesPropia(m){return m.src==='mano'?m.con:(m.des||'');}
/* El filtro «de» un movimiento: el que lo clasificó o, si está puesto a mano, el primero que encaja con él */
function apFiltroDelMov(m){
  if(!m.man)return m.reg?apFiltroDe(m.reg)||null:null;
  return apClasifica(m,apReglasActivas())||null;
}
/* ── La misma descripción para los demás movimientos del mismo filtro ──
   Al cambiar la descripción de un movimiento, si su filtro (de serie o tuyo) clasifica otros, pregunta si se les pone
   también. Solo salen los que cambiarían; van marcados los que tenían la del banco o la misma que tenía este, y sin
   marcar los que tienen una descripción propia distinta (para no pisarla sin querer). */
let AP_DES_OTROS=null;
function apDesOtrosPreguntar(m,r,v,vieja){
  if(!r)return;
  v=String(v||'').replace(/\s+/g,' ').trim();
  const cambia=x=>x.src==='mano'?!!v&&v!==x.con:(v&&v!==x.con?v:'')!==(x.des||'');
  const ls=S.movs.filter(x=>x.id!==m.id&&!x.man&&x.reg===r.id&&cambia(x)).sort(apCrono).reverse();
  if(!ls.length)return;
  const marc=x=>{const d=apDesPropia(x);return x.src==='mano'?d===vieja:(!d&&!!v)||(!!vieja&&d===vieja);};
  AP_DES_OTROS={v,ids:ls.map(x=>x.id)};
  const c=apCat(r.cat),quien=r.serie?'el filtro de serie':'tu filtro';
  const filas=ls.map((x,i)=>{const d=apDesPropia(x);
    return`<li><label><input type="checkbox" id="dso-${i}" ${marc(x)?'checked':''} onchange="apDesOtrosCuenta()"> <span class="mut">${FD(x.f)}</span> <b>${ES(x.imp)}</b> · ${esc(apDes(x))}${d&&x.src!=='mano'?' <small class="mut">(descripción tuya)</small>':''}</label></li>`;}).join('');
  openModal(`<div class="mtitle">✏️ ¿Cambiar también los demás?<button class="mclose" onclick="closeModal()" aria-label="Cerrar">✕</button></div>
    <p class="mtext">Este movimiento lo clasifica ${quien} «<b>${esc(r.txt.length>80?r.txt.slice(0,80)+'…':r.txt)}</b>»${c?' (→ '+esc(apCatLbl(c.id,true))+')':''}. ${ls.length===1?'Hay otro movimiento':'Hay '+N(ls.length)+' movimientos más'} de ese filtro.
    ${v?`¿Les pones también la descripción «<b>${esc(v)}</b>»?`:'¿Vuelven también a la descripción del banco?'}</p>
    ${ls.length>1?`<label class="dso-todos"><input type="checkbox" id="dso-todos" onchange="apDesOtrosTodos(this.checked)"> Marcar todos</label>`:''}
    <ul class="dso-l">${filas}</ul>
    ${ls.some(x=>!marc(x))?'<p class="hint">Los que ya tienen una descripción tuya distinta van sin marcar, para no cambiarla sin querer.</p>':''}
    <div class="factions"><button class="btn" id="dso-no" onclick="closeModal()">Solo este</button><button class="btn bp-btn" id="dso-ok" onclick="apDesOtrosOk()"></button></div>`);
  apDesOtrosCuenta();
}
function apDesOtrosMarcados(){return AP_DES_OTROS?AP_DES_OTROS.ids.filter((id,i)=>{const e=document.getElementById('dso-'+i);return e&&e.checked;}):[];}
function apDesOtrosCuenta(){
  const n=apDesOtrosMarcados().length,b=document.getElementById('dso-ok'),t=document.getElementById('dso-todos');
  if(b){b.textContent=n?'Cambiar '+(n===1?'1 más':N(n)+' más'):'Marca alguno';b.disabled=!n;}
  if(t&&AP_DES_OTROS)t.checked=n===AP_DES_OTROS.ids.length;
}
function apDesOtrosTodos(on){if(AP_DES_OTROS)AP_DES_OTROS.ids.forEach((id,i)=>{const e=document.getElementById('dso-'+i);if(e)e.checked=on;});apDesOtrosCuenta();}
function apDesOtrosOk(){
  const o=AP_DES_OTROS,ids=apDesOtrosMarcados();if(!o||!ids.length)return;
  const ls=ids.map(apMov).filter(Boolean).filter(x=>apPonerDes(x,o.v)),antes=new Map(ls.map(x=>[x.id,x.cat]));
  apAplicar(ls.filter(x=>!x.man));
  const mov=ls.filter(x=>x.cat!==antes.get(x.id)).length;
  AP_DES_OTROS=null;closeModal();stor();if(TAB==='movs')apMovsLista();
  toast('✓ '+(o.v?'Descripción puesta':'Vuelve la del banco')+' en '+(ls.length===1?'1 movimiento más':N(ls.length)+' movimientos más')+(mov?' · '+N(mov)+(mov===1?' cambia':' cambian')+' de concepto con ella':''));
}
/* 📎 de cada pago: con documentos, los abre; si le falta el justificante, sirve para adjuntarlo */
let AP_DOCS_MOV=new Map();
function apDocBoton(m){
  const ds=AP_DOCS_MOV.get(m.id)||[];
  if(ds.length)return`<button class="ico-btn doc-on" title="Ver ${ds.length===1?'su factura':'sus '+ds.length+' documentos'}" onclick="apDocsDeMov('${m.id}')">📎${ds.length>1?'<sup>'+ds.length+'</sup>':''}</button>`;
  return`<button class="ico-btn doc-btn${apNecesitaJust(m)?' falta':''}" title="Adjuntar la factura o el justificante" onclick="apDocAdjuntar('${m.id}')">📎</button>`;
}
function apSetCat(id,cat){
  const m=apMov(id);if(!m)return;
  m.cat=cat;m.man=1;m.reg='';stor();
  if(cat){
    const w=apSugerir(m),c=w?apCompila({txt:w,campo:'todo',signo:''}):null;
    const dt=apDocsTexto(),n=c?S.movs.filter(x=>x.id!==m.id&&!x.man&&x.cat!==cat&&apEncaja(c,x,apTextos(x,dt))).length:0;
    MV_SUG=w?{w,cat,n,id}:null;
  }
  apMovsLista();
}
/* Extraordinario: suma en los totales, pero no en las medias, el gráfico mes a mes ni la comparación entre años */
function apSetExt(id,on){
  const m=apMov(id);if(!m)return;
  const v=on==null?!m.ext:!!on;
  if(v)m.ext=1;else delete m.ext;
  stor();apMovsLista();
  toast(v?'⚡ Marcado como extraordinario: suma en los totales, pero no en las medias ni en la comparación entre años':'Ya no es extraordinario');
}
function apAuto(id){const m=apMov(id);if(!m)return;m.man=0;apAplicar([m]);stor();apMovsLista();toast(m.cat?'Clasificado con los filtros: '+apCatLbl(m.cat,true):'Ningún filtro encaja con este movimiento: queda sin clasificar',!!m.cat);}
/* Tras poner un concepto a mano, propone crear el filtro para que la próxima vez se haga solo */
function apSugHTML(){
  const el=document.getElementById('mv-sug');if(!el)return;
  if(!MV_SUG){el.innerHTML='';return;}
  const s=MV_SUG;
  el.innerHTML=`<div class="note"><div class="sug">🪄 ¿Quieres que los movimientos con «<b>${esc(s.w)}</b>» vayan siempre a <b>${esc(apCatLbl(s.cat,true))}</b>?${s.n?' Hay <b>'+N(s.n)+'</b> más que cambiarían ahora.':''}
    <button class="btn btn-sm bp-btn" onclick="apFiltroDesde('${s.id}',true)">Crear filtro</button><button class="btn btn-sm" onclick="MV_SUG=null;apSugHTML()">No, gracias</button></div></div>`;
}
function apFiltroDesde(id,deSug){
  const m=apMov(id);if(!m)return;
  const s=deSug&&MV_SUG?MV_SUG:null;
  MV_SUG=null;apSugHTML();
  apReglaModal({txt:s?s.w:apSugerir(m),campo:'todo',signo:'',imp:null,cat:s?s.cat:(m.cat||''),on:true},null);
}
/* Selección múltiple */
function apSel(id,on){if(on)MSEL.add(id);else MSEL.delete(id);apMovsLista();}
function apSelTodos(on){apMovsFiltrados().forEach(m=>on?MSEL.add(m.id):MSEL.delete(m.id));apMovsLista();}
function apBulkBar(){
  return`<div class="bulk"><b>${N(MSEL.size)} seleccionado${MSEL.size===1?'':'s'}</b>
    <select class="fin" id="bk-cat" aria-label="Concepto para los seleccionados"><option value="-" selected>Concepto…</option>${apCatOpts('-',true,'❓ Quitar la clasificación')}</select>
    <select class="fin" id="bk-ext" aria-label="Extraordinario"><option value="-">Extraordinario…</option><option value="1">⚡ Marcar extraordinarios</option><option value="0">Quitar extraordinario</option></select>
    <button class="btn btn-sm bp-btn" onclick="apBulkAplicar()">Aplicar</button>
    <button class="btn btn-sm" onclick="MSEL.clear();apMovsLista()">Quitar selección</button>
    <button class="btn btn-sm bd-btn" onclick="apBulkBorrar()">🗑 Borrar</button></div>`;
}
function apBulkAplicar(){
  const c=document.getElementById('bk-cat').value,x=document.getElementById('bk-ext').value;
  if(c==='-'&&x==='-'){toast('Elige un concepto o si son extraordinarios',false);return;}
  let n=0;S.movs.forEach(m=>{if(!MSEL.has(m.id))return;
    if(c!=='-'){m.cat=c;m.man=1;m.reg='';}
    if(x==='1')m.ext=1;else if(x==='0')delete m.ext;n++;});
  MSEL.clear();stor();apMovsLista();
  toast('✓ '+N(n)+' movimientos cambiados'+(c!=='-'?' (quedan marcados «a mano»)':'')+(x==='1'?' · ⚡ ahora son extraordinarios':x==='0'?' · ya no son extraordinarios':''));
}
function apBulkBorrar(){
  const n=MSEL.size;
  apConfirm('🗑 Borrar movimientos','¿Borrar <b>'+N(n)+'</b> movimiento(s)? Si eran del banco, volverán a entrar si importas otra vez ese periodo. Puedes recuperarlos con ↩️ Deshacer.','Borrar',()=>{
    S.movs=S.movs.filter(m=>!MSEL.has(m.id));MSEL.clear();stor();renderMovs();toast('🗑 '+N(n)+' movimientos borrados');},true);
}
/* Ver / editar un movimiento */
function apEditMov(id){
  const m=apMov(id);if(!m)return;
  const banco=m.src!=='mano',lote=S.lotes.find(l=>l.id===m.lote),ter=apTercero(m);
  const dato=(l,v)=>v?`<tr><td class="mut" style="width:34%">${l}</td><td>${v}</td></tr>`:'';
  openModal(`<div class="mtitle">✏️ Movimiento<button class="mclose" onclick="closeModal()" aria-label="Cerrar">✕</button></div>
    ${banco?`<div class="tbl-wrap"><table>${dato('Fecha',FD(m.f))}${dato('Fecha valor',m.fv&&m.fv!==m.f?FD(m.fv):'')}${dato('Descripción del banco',esc(m.con))}${dato('Movimiento',esc(m.mov))}${dato('Nota del extracto',esc(m.obs))}
      ${dato('Importe','<b>'+ES(m.imp)+'</b>'+(m.div&&m.div!=='EUR'?' '+esc(m.div):''))}${dato('Saldo después',m.sal!=null?E(m.sal):'')}${ter?dato('Tercero (Modelo 347)',esc(ter.n)+(ter.nif?' · '+esc(ter.nif):'')+` <button class="lnk" onclick="apTerModal('${esc(ter.id)}')">✏️ cambiar</button>`):''}${dato('Origen',m.src==='ejemplo'?'Datos de ejemplo':lote?'Importado el '+esc(lote.ts)+' de «'+esc(lote.arch)+'»':'Importado')}</table></div>`
    :`<div class="fgrid"><div class="fr"><label for="em-f">Fecha</label><input id="em-f" type="date" value="${m.f}"></div>
      <div class="fr"><label for="em-imp">Importe (€)</label><input id="em-imp" inputmode="decimal" value="${N(Math.abs(m.imp),2)}"></div></div>
      <div class="fgrid"><div class="fr"><label for="em-con">Descripción</label><input id="em-con" value="${esc(m.con)}"></div>
      <div class="fr"><label for="em-t">Tipo</label><select id="em-t"><option value="g"${m.imp<=0?' selected':''}>Sale dinero (gasto)</option><option value="i"${m.imp>0?' selected':''}>Entra dinero (ingreso)</option></select></div></div>`}
    ${banco?`<div class="fr"><label for="em-des">Descripción</label><input id="em-des" value="${esc(apDes(m))}" placeholder="${esc(m.con)}"><div class="hint">Lo que verás en la lista: escribe de qué se trata. Vacía, vuelve a la del banco.</div></div>`:''}
    <div class="fr"><label for="em-cat">Partida › concepto</label><select id="em-cat">${apCatOpts(m.cat)}</select></div>
    <div class="fr"><label for="em-nota">Nota</label><input id="em-nota" value="${esc(m.nota)}" placeholder="Opcional: para qué fue, quién lo cobró, nº de justificante…"></div>
    ${apExtCampo(m.ext)}${apDocsCampo(m)}
    <div class="factions"><button class="btn bd-btn izq" onclick="apBorrarMov('${m.id}')">🗑 Borrar</button><button class="btn" onclick="closeModal()">Cancelar</button><button class="btn bp-btn" id="em-ok" onclick="apGuardarMov('${m.id}')">Guardar</button></div>`);
}
function apGuardarMov(id){
  const m=id?apMov(id):null,g=x=>document.getElementById(x);
  const njm=g('em-njm')?g('em-njm').value.trim().slice(0,140):'';
  let r0=null,vieja='',vdes=null;   // para preguntar si la descripción nueva va también a los demás de su filtro
  const cat=g('em-cat').value,nota=g('em-nota').value.trim(),ext=g('em-ext').checked,nj=g('em-nj')?g('em-nj').checked:null;
  if(nj&&!njm){toast('Escribe por qué ese pago no lleva justificante',false);g('em-njm').focus();return;}
  if(!m||m.src==='mano'){
    const f=g('em-f').value,imp=apNumero(g('em-imp').value),con=g('em-con').value.trim();
    if(!f){toast('Pon la fecha',false);return;}
    if(imp==null||!(Math.abs(imp)>0)){toast('Pon un importe mayor que cero',false);return;}
    if(!con){toast('Pon una descripción',false);return;}
    const v=r2(Math.abs(imp))*(g('em-t').value==='i'?1:-1);
    const o=m||{id:apId('m'),fv:'',mov:'Añadido a mano',obs:'',sal:null,div:'EUR',src:'mano',k:'',lote:'',sq:0,reg:''};
    Object.assign(o,{f,con,imp:v});
    if(!m)S.movs.push(o);
    Object.assign(o,{cat,nota,man:1,reg:''});
    if(ext)o.ext=1;else delete o.ext;
  }else{
    const v=g('em-des')?g('em-des').value.replace(/\s+/g,' ').trim():(m.des||'');
    r0=apFiltroDelMov(m);vieja=apDesPropia(m);
    const otra=apPonerDes(m,v);if(otra)vdes=v;
    if(m.cat!==cat){m.man=1;m.reg='';}
    m.cat=cat;m.nota=nota;
    if(otra&&!m.man)apAplicar([m]);   // la descripción nueva también la leen los filtros
    if(ext)m.ext=1;else delete m.ext;
  }
  const mm=m||S.movs[S.movs.length-1];if(nj!=null&&mm){if(nj){mm.nj=1;mm.njm=njm;}else{delete mm.nj;delete mm.njm;}}
  closeModal();stor();if(TAB==='movs')apMovsLista();else goTab(TAB);toast('✓ Movimiento guardado');
  if(vdes!=null&&m)apDesOtrosPreguntar(m,r0,vdes,vieja);
}
function apBorrarMov(id){
  const m=apMov(id);if(!m)return;
  apConfirm('🗑 Borrar movimiento','¿Borrar «<b>'+esc(apDes(m))+'</b>» ('+ES(m.imp)+' del '+FD(m.f)+')?'+(m.src==='banco'?' Volverá a entrar si importas otra vez ese periodo.':''),'Borrar',()=>{
    S.movs=S.movs.filter(x=>x.id!==id);MSEL.delete(id);stor();goTab(TAB);toast('🗑 Movimiento borrado');},true);
}
function apNuevoMov(){
  openModal(`<div class="mtitle">➕ Añadir un movimiento a mano<button class="mclose" onclick="closeModal()" aria-label="Cerrar">✕</button></div>
    <p class="mtext" style="margin-bottom:14px">Para lo que no pasa por la cuenta del banco, como un pago o un cobro en efectivo. Cuenta en el resultado, pero no en el saldo del banco.</p>
    <div class="fgrid"><div class="fr"><label for="em-f">Fecha</label><input id="em-f" type="date" value="${apHoy()}"></div>
    <div class="fr"><label for="em-imp">Importe (€)</label><input id="em-imp" inputmode="decimal" placeholder="0,00" autofocus></div></div>
    <div class="fgrid"><div class="fr"><label for="em-con">Descripción</label><input id="em-con" placeholder="p. ej. Sellos para la convocatoria"></div>
    <div class="fr"><label for="em-t">Tipo</label><select id="em-t"><option value="g">Sale dinero (gasto)</option><option value="i">Entra dinero (ingreso)</option></select></div></div>
    <div class="fr"><label for="em-cat">Partida › concepto</label><select id="em-cat">${apCatOpts('')}</select></div>
    <div class="fr"><label for="em-nota">Nota</label><input id="em-nota" placeholder="Opcional: quién lo pagó, nº de justificante…"></div>
    ${apExtCampo(false)}
    <div class="factions"><button class="btn" onclick="closeModal()">Cancelar</button><button class="btn bp-btn" id="em-ok" onclick="apGuardarMov(null)">Añadir</button></div>`);
}
/* Facturas del pago en la ventana ✏️: las que tiene, adjuntar otra y «no lleva justificante» */
function apDocsCampo(m){
  if(!(m.imp<0))return'';
  const ds=S.docs.filter(d=>d.movs.includes(m.id));
  return`<div class="stitle">📎 Factura o justificante</div>
    ${ds.length?`<ul class="doc-movs">${ds.map(d=>`<li><button class="lnk" onclick="apDocVer('${d.id}')">${d.tipo==='application/pdf'?'📄':'🖼️'} ${esc(d.num)} · ${esc(d.nom)}</button></li>`).join('')}</ul>`:''}
    <div class="factions" style="justify-content:flex-start;margin:0 0 8px"><button class="btn btn-sm" onclick="apDocAdjuntar('${m.id}')">📎 Adjuntar ${ds.length?'otro':'la factura'}</button></div>
    ${ds.length?'':`<label class="chk"><input type="checkbox" id="em-nj"${m.nj?' checked':''}> <span><b>Este pago no lleva justificante</b><span class="hint">Por ejemplo, un pago que ya justifica otro documento. No sale entre los «pagos sin justificante».</span></span></label><div class="fr"><label for="em-njm">¿Por qué no lleva?</label><input id="em-njm" list="ctl-njl" value="${esc(m.njm||'')}" placeholder="Obligatorio si lo marcas" oninput="if(this.value)document.getElementById('em-nj').checked=true">${apNjLista()}</div>`}`;
}
function apExtCampo(on){
  return`<label class="chk"><input type="checkbox" id="em-ext"${on?' checked':''}> <span><b>⚡ Gasto extraordinario</b><span class="hint">Algo puntual que no se repite (p. ej. un pleito o una compra grande). Suma en los totales y en el resultado, pero no cuenta en las medias al mes, en el gráfico mes a mes ni en la comparación entre años.</span></span></label>`;
}
