/* FILTROS: tus filtros (con prioridad, se pueden ordenar) y los de serie; ventana para crear / editar
   con vista previa en vivo de a qué movimientos afecta */
const AP_CAMPO_TXT={todo:'todo el texto',con:'la descripción',mov:'el tipo de movimiento',obs:'las observaciones'};
let RG_EDIT=null;
function renderFiltros(){
  const c=document.getElementById('content');
  const u=apUsoReglas(),mias=S.reglas.filter(r=>!r.serie),serie=S.reglas.filter(r=>r.serie);
  const nAuto=S.movs.filter(m=>!m.man&&m.cat).length,nMan=S.movs.filter(m=>m.man).length,nSin=S.movs.filter(m=>!m.cat).length;
  c.innerHTML=apBannerEjemplo()+`<div class="note">🪄 Un <b>filtro</b> dice: «si el movimiento contiene estas palabras, ponle este concepto» (y con él, su partida). Las palabras van sueltas y sin artículos («CUOTA ENERO» encaja con «Cuota de enero»); con comas pones alternativas. Para las transferencias, lo más útil es el <b>IBAN</b> de quien cobra: es lo que trae el extracto de Caja Almendralejo. Se aplican solos al importar.
    Manda el primero que encaja: primero <b>tus filtros</b>, en el orden de la lista, y después los <b>de serie</b>. Lo que pongas a mano nunca lo cambia un filtro.
    ${S.movs.length?`<div style="margin-top:6px">Ahora: <b>${N(nAuto)}</b> clasificados por filtros · <b>${N(nMan)}</b> a mano · <b class="${nSin?'gold':''}">${N(nSin)}</b> sin clasificar${nSin?` · <button class="lnk" onclick="goMovs({cat:'_'})">revisarlos</button>`:''}</div>`:''}</div>
    <div class="frow"><button class="btn bp-btn" onclick="apReglaModal(null,null)">➕ Nuevo filtro</button><button class="btn" onclick="apReaplicar()" title="Vuelve a clasificar todos los movimientos que no pusiste a mano">🔄 Volver a aplicar los filtros</button></div>
    <div class="tbl-wrap"><div class="tbl-hd"><h3>Tus filtros <span class="sub">· ${N(mias.length)}</span></h3><span class="sub">Tienen prioridad sobre los de serie</span></div>
    ${mias.length?apTablaReglas(mias,u,true):'<div class="card-bd mut">Aún no has creado ninguno. Lo más fácil: en 📋 Movimientos, pulsa 🪄 en un movimiento sin clasificar.</div>'}</div>
    <details class="tbl-wrap"><summary class="tbl-hd" style="cursor:pointer"><h3>Filtros de serie <span class="sub">· ${N(serie.length)} · los habituales de la cuenta de APLO y comercios conocidos</span></h3></summary>${apTablaReglas(serie,u,false)}</details>`;
}
function apTablaReglas(rs,u,mover){
  return`<table class="rg-tbl"><thead><tr><th title="Activo">On</th><th>Si contiene…</th><th>Condiciones</th><th>→ Partida › concepto</th><th class="tn" title="Movimientos que clasifica ahora / con los que encaja">Clasifica</th><th></th></tr></thead><tbody>
  ${rs.map((r,i)=>{const cat=apCat(r.cat),x=u[r.id]||{enc:0,usa:0};
    const cond=[r.campo!=='todo'?'en '+AP_CAMPO_TXT[r.campo]:'',r.signo==='g'?'solo gastos':r.signo==='i'?'solo ingresos':'',r.imp!=null?'importe '+E(r.imp):''].filter(Boolean).join(' · ');
    return`<tr class="${r.on?'':'off'}"><td><input type="checkbox" aria-label="Activo" ${r.on?'checked':''} onchange="apReglaOn('${esc(r.id)}',this.checked)"></td>
    <td class="rg-txt">${esc(r.txt)}</td><td class="mut" style="font-size:12px">${esc(cond)||'—'}</td>
    <td style="white-space:nowrap">${cat?esc(apCatLbl(cat.id,true)):'<span class="neg">concepto borrado</span>'}</td>
    <td class="tn" title="Encaja con ${x.enc}">${N(x.usa)}${x.enc>x.usa?` <span class="mut">/ ${N(x.enc)}</span>`:''}</td>
    <td class="acts-c">${mover?`<button class="ico-btn" title="Subir (más prioridad)" ${i===0?'disabled':''} onclick="apReglaMover('${esc(r.id)}',-1)">⬆️</button><button class="ico-btn" title="Bajar" ${i===rs.length-1?'disabled':''} onclick="apReglaMover('${esc(r.id)}',1)">⬇️</button>`:''}
      <button class="ico-btn" title="Editar" onclick="apReglaModal(null,'${esc(r.id)}')">✏️</button></td></tr>`;}).join('')}</tbody></table>`;
}
function apReaplicar(){const n=apAplicar();stor();goTab(TAB);toast(n?'🔄 Filtros aplicados: '+N(n)+' movimientos cambiaron':'🔄 Filtros aplicados: no ha cambiado nada');}
function apReglaOn(id,on){const r=S.reglas.find(x=>x.id===id);if(!r)return;r.on=on;const n=apAplicar();stor();renderFiltros();toast((on?'Filtro activado':'Filtro desactivado')+(n?' · '+N(n)+' movimientos cambiaron':''));}
function apReglaMover(id,dir){
  const idx=S.reglas.findIndex(r=>r.id===id);if(idx<0)return;
  let j=idx+dir;while(j>=0&&j<S.reglas.length&&S.reglas[j].serie)j+=dir;
  if(j<0||j>=S.reglas.length)return;
  [S.reglas[idx],S.reglas[j]]=[S.reglas[j],S.reglas[idx]];
  apAplicar();stor();renderFiltros();
}
/* Ventana del filtro: base = valores iniciales (filtro nuevo) · id = filtro existente */
function apReglaModal(base,id){
  const r=id?S.reglas.find(x=>x.id===id):null;
  const v=r?{...r}:{txt:'',campo:'todo',signo:'',imp:null,cat:'',on:true,...(base||{})};
  RG_EDIT={id:id||null,serie:!!(r&&r.serie)};
  openModal(`<div class="mtitle">🪄 ${r?'Editar filtro'+(r.serie?' de serie':''):'Nuevo filtro'}<button class="mclose" onclick="closeModal()" aria-label="Cerrar">✕</button></div>
    <div class="fr"><label for="rg-txt">Si el movimiento contiene…</label><input id="rg-txt" value="${esc(v.txt)}" placeholder="p. ej. MACONSA · o un IBAN: ES12 3456 …" oninput="apReglaPrev()" autofocus>
      <div class="hint">Escribe las palabras sueltas: el movimiento tiene que tenerlas <b>todas</b>, en cualquier orden y aunque haya otras en medio. No hace falta poner artículos ni preposiciones («CUOTA ENERO» encaja con «Cuota de enero»). Para varias alternativas, sepáralas con comas: «HOTEL, HOSTAL» encaja con cualquiera de las dos. Da igual mayúsculas o tildes, y se buscan palabras completas: «BAR» no encaja con «BARCELONA». Un IBAN se escribe todo junto, sin espacios.</div></div>
    <div class="fgrid g3"><div class="fr"><label for="rg-campo">Buscar en</label><select id="rg-campo" onchange="apReglaPrev()">${Object.entries(AP_CAMPO_TXT).map(([k,n])=>`<option value="${k}"${v.campo===k?' selected':''}>${n[0].toUpperCase()+n.slice(1)}</option>`).join('')}</select></div>
      <div class="fr"><label for="rg-signo">Solo si es</label><select id="rg-signo" onchange="apReglaPrev()"><option value="">Gasto o ingreso</option><option value="g"${v.signo==='g'?' selected':''}>Un gasto (cargo)</option><option value="i"${v.signo==='i'?' selected':''}>Un ingreso (abono)</option></select></div>
      <div class="fr"><label for="rg-imp">Importe exacto (opcional)</label><input id="rg-imp" inputmode="decimal" value="${v.imp!=null?esc(N(v.imp,2)):''}" placeholder="cualquiera" oninput="apReglaPrev()"></div></div>
    <div class="fr"><label for="rg-cat">→ Ponerle el concepto (partida › concepto)</label><select id="rg-cat" onchange="apReglaPrev()">${apCatOpts(v.cat,!v.cat,'Elige un concepto…')}</select></div>
    <div id="rg-prev"></div>
    <div class="factions">${r?`<button class="btn bd-btn izq" onclick="apReglaBorrar('${esc(r.id)}')">🗑 Borrar filtro</button>`:''}<button class="btn" onclick="closeModal()">Cancelar</button><button class="btn bp-btn" id="rg-ok" onclick="apReglaGuardar()">${r?'Guardar':'Crear filtro'}</button></div>`);
  apReglaPrev();
}
function apReglaLeer(){
  const g=x=>document.getElementById(x).value,impT=g('rg-imp').trim(),imp=impT?apNumero(impT):null;
  return{txt:g('rg-txt').split(/[,;\n]+/).map(s=>s.trim()).filter(Boolean).map(apSinEspIban).join(', '),campo:g('rg-campo'),signo:g('rg-signo'),imp:imp==null?null:r2(Math.abs(imp)),impMal:!!impT&&imp==null,cat:g('rg-cat')};
}
/* Simula cómo quedarían los movimientos con este filtro (en su sitio de la lista) sin cambiar nada */
function apReglaSimula(v){
  const tmp={...v,id:RG_EDIT.id||'_nuevo',on:true,serie:RG_EDIT.serie};
  const lista=RG_EDIT.id?S.reglas.map(r=>r.id===RG_EDIT.id?tmp:r):[tmp,...S.reglas];
  const ok=new Set(S.cats.map(c=>c.id));
  const cs=[...lista.filter(r=>!r.serie),...lista.filter(r=>r.serie)].filter(r=>r.on&&ok.has(r.cat)).map(apCompila).filter(Boolean);
  const yo=apCompila(tmp);
  return{cs,yo};
}
function apReglaPrev(){
  const el=document.getElementById('rg-prev');if(!el)return;
  const v=apReglaLeer();
  if(!v.txt){el.innerHTML='<div class="note">Escribe una palabra para ver con qué movimientos encaja.</div>';return;}
  if(v.impMal){el.innerHTML='<div class="note warn">El importe no se entiende: escribe solo el número, p. ej. 45,90</div>';return;}
  const{cs,yo}=apReglaSimula(v);
  const dt=apDocsTexto(),enc=S.movs.filter(m=>yo&&apEncaja(yo,m,apTextos(m,dt)));
  let cambia=0,man=0,gana=0;
  const filas=enc.map(m=>{
    let est;
    if(m.man){man++;est='<span class="mut">✋ a mano: no cambia</span>';}
    else{const r=apClasifica(m,cs);const nc=r?r.cat:'';
      if(r&&r.id===(RG_EDIT.id||'_nuevo')){gana++;est=nc!==m.cat?(cambia++,'<span class="gold">'+esc(apCatLbl(m.cat))+' → '+esc(apCatLbl(nc))+'</span>'):'<span class="okl">✓ ya estaba así</span>';}
      else est='<span class="mut">otro filtro con más prioridad: '+esc(apCatLbl(nc))+'</span>';}
    return`<tr><td style="white-space:nowrap">${FD(m.f)}</td><td>${esc(apDes(m))}${m.des?`<div class="mut" style="font-size:11.5px">🏦 ${esc(m.con)}</div>`:''}</td><td class="tn">${ES(m.imp)}</td><td>${est}</td></tr>`;
  });
  el.innerHTML=`<div class="note${enc.length?'':' warn'}">${enc.length?`Encaja con <b>${N(enc.length)}</b> movimiento${enc.length===1?'':'s'}: lo clasificará en <b>${N(gana)}</b>${cambia?` (<b>${N(cambia)}</b> cambian de concepto)`:''}${man?` · ${N(man)} puestos a mano no se tocan`:''}.`:'De momento no encaja con ningún movimiento (puede que sí con los que importes más adelante).'}</div>
    ${enc.length?`<div class="prev-list"><table><tbody>${filas.slice(0,200).join('')}</tbody></table></div>`:''}`;
}
function apReglaGuardar(){
  const v=apReglaLeer();
  if(!v.txt){toast('Escribe al menos una palabra',false);return;}
  if(v.impMal){toast('El importe no se entiende',false);return;}
  if(!v.cat){toast('Elige el concepto',false);return;}
  delete v.impMal;
  if(RG_EDIT.id){const r=S.reglas.find(x=>x.id===RG_EDIT.id);Object.assign(r,v);}
  else S.reglas.unshift({id:apId('r'),...v,on:true,serie:false});
  const n=apAplicar();closeModal();stor();goTab(TAB);
  toast('🪄 Filtro guardado'+(n?' · '+N(n)+' movimientos clasificados':''));
}
function apReglaBorrar(id){
  const r=S.reglas.find(x=>x.id===id);if(!r)return;
  apConfirm('🗑 Borrar filtro','¿Borrar el filtro «<b>'+esc(r.txt)+'</b>»? Los movimientos que clasificaba se vuelven a clasificar con el resto de filtros.','Borrar',()=>{
    S.reglas=S.reglas.filter(x=>x.id!==id);const n=apAplicar();stor();goTab(TAB);toast('🗑 Filtro borrado'+(n?' · '+N(n)+' movimientos cambiaron':''));},true);
}
/* Un IBAN escrito con espacios («ES12 3456 7890 …») se junta, porque en el extracto aparece todo seguido */
function apSinEspIban(s){return/^ES\s?\d{2}(\s?\d){20}$/i.test(s.trim())?s.replace(/\s+/g,'').toUpperCase():s;}
