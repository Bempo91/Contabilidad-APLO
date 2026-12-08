/* MODELO 347: los terceros (proveedores, entidades…) con los que la asociación ha tenido más de 3.005,06 € de
   operaciones en el año, por separado lo pagado (clave A) y lo cobrado (clave B), con el desglose por trimestres
   que pide el modelo. Lo presenta la gestoría en febrero del año siguiente: aquí se prepara la lista (nombre, NIF e
   importes) y se copia para enviársela. Los cálculos están en src/nucleo/terceros.js (ap347). */
let M347={y:null};
function apTitulo347(){return(S.org?S.org+' · ':'')+'Modelo 347 de '+M347.y;}
function render347(){
  const c=document.getElementById('content');
  if(!S.movs.length){c.innerHTML=`<div class="note">Todavía no hay movimientos. <button class="lnk" onclick="goTab('importar')">Importa el extracto del banco</button> y aquí verás a quién se ha pagado más de ${E(AP_UMBRAL_347)} en el año.</div>`;return;}
  const an=apAnios(),pasado=String(+apHoy().slice(0,4)-1);
  if(!M347.y||!an.includes(M347.y))M347.y=an.includes(pasado)?pasado:an[0];
  const y=M347.y,fs=ap347(y),umb=cents(AP_UMBRAL_347);
  const dec=fs.filter(f=>f.tot>umb&&!f.t.no),bajo=fs.filter(f=>f.tot<=umb&&!f.t.no),no=fs.filter(f=>f.t.no);
  const sinNif=dec.filter(f=>!f.t.nif).length,noCuentan=S.partidas.filter(p=>p.n347&&p.t!=='x');
  const completo=y<apHoy().slice(0,4);
  c.innerHTML=apBannerEjemplo()+`<div class="frow"><div class="chips" role="group" aria-label="Año">${an.map(a=>`<button class="chp${a===y?' on':''}" onclick="M347.y='${a}';render347()">${a}</button>`).join('')}</div>
    <span class="sp"></span>${dec.length?`<button class="btn btn-sm" id="c347" onclick="apCopiar347()">📋 Copiar la lista para la gestoría</button>`:''}
    <button class="btn btn-sm no-print" onclick="apImprimir(apTitulo347())">🖨️ Imprimir</button></div>
    <div class="print-tit">${esc(apTitulo347())}</div>
    <div class="note">🧾 El <b>Modelo 347</b> declara cada año a quién se ha pagado (o de quién se ha cobrado) <b>más de ${E(AP_UMBRAL_347)}</b> en total. Lo presenta la gestoría en febrero del año siguiente, con el NIF de cada uno y lo de cada trimestre. Aquí tienes la cuenta hecha${completo?'':` (el año ${esc(y)} aún no ha terminado: la lista puede cambiar)`}. Pulsa ✏️ para poner el nombre y el NIF o para marcar que uno no se declara; pulsa en la fila para ver sus movimientos. Al asociar una factura a su pago (📎), su nombre y su NIF se apuntan aquí solos, y ese pago cuenta en el trimestre de la <b>fecha de la factura</b> (sin factura, en el de la fecha del pago). <b>Qué va o no en el 347 lo confirma la gestoría.</b>
      ${noCuentan.length?`<div style="margin-top:6px">No se cuentan las partidas ${noCuentan.map(p=>'«'+esc(p.e+' '+p.n)+'»').join(', ')} (cámbialo en <button class="lnk" onclick="goTab('ajustes')">⚙️ Ajustes</button>), ni los movimientos internos.</div>`:''}</div>
    <div class="kpi-grid"><div class="kpi"><div class="kpi-label">A declarar en ${esc(y)}</div><div class="kpi-val${dec.length?' gold':''}">${N(dec.length)}</div><div class="kpi-sub">${dec.length?(dec.length===1?'tercero':'terceros')+' por encima de '+E(AP_UMBRAL_347):'nadie pasa de '+E(AP_UMBRAL_347)}</div></div>
      <div class="kpi"><div class="kpi-label">Importe a declarar</div><div class="kpi-val">${E(dec.reduce((s,f)=>s+f.tot,0)/100)}</div><div class="kpi-sub">${N(dec.filter(f=>f.cl==='A').length)} de pagos (A) · ${N(dec.filter(f=>f.cl==='B').length)} de cobros (B)</div></div>
      <div class="kpi${sinNif?' warn':''}"><div class="kpi-label">Sin NIF</div><div class="kpi-val${sinNif?' gold':''}">${N(sinNif)}</div><div class="kpi-sub">${sinNif?'ponlo con ✏️ o adjunta su factura en 📎':'todos tienen NIF ✓'}</div></div></div>
    <div class="tbl-wrap"><div class="tbl-hd"><h3>Terceros a declarar <span class="sub">· más de ${E(AP_UMBRAL_347)} en ${esc(y)}</span></h3></div>
      ${dec.length?apTabla347(dec,'dec'):`<div class="card-bd mut">En ${esc(y)} ningún tercero pasa de ${E(AP_UMBRAL_347)} (con las partidas que cuentan).</div>`}</div>
    ${bajo.length?`<details class="tbl-wrap"><summary class="tbl-hd" style="cursor:pointer"><h3>No llegan a ${E(AP_UMBRAL_347)} <span class="sub">· ${N(bajo.length)} · no se declaran</span></h3></summary>${apTabla347(bajo,'bajo')}</details>`:''}
    ${no.length?`<details class="tbl-wrap"><summary class="tbl-hd" style="cursor:pointer"><h3>Marcados «no se declara» <span class="sub">· ${N(no.length)}</span></h3></summary>${apTabla347(no,'no')}</details>`:''}`;
}
function apTabla347(fs,tipo){
  const umb=cents(AP_UMBRAL_347),y=M347.y;
  const est=f=>tipo==='dec'?`<span class="badge bw">Declarar</span>${f.t.nif?'':' <span class="kol" title="Falta el NIF">⚠ sin NIF</span>'}`:tipo==='no'?`<span class="mut">No se declara${f.t.mot?': '+esc(f.t.mot):''}</span>`:`<span class="mut">No llega</span>`;
  const sub=f=>[f.t.e&&f.t.n!==apTerLbl(f.t.k)&&f.t.e.claves.length===1?apTerLbl(f.t.e.claves[0]):'',f.t.e&&f.t.e.claves.length>1?N(f.t.e.claves.length)+' formas en el banco':'',f.sin?N(f.sin)+' sin clasificar':'',f.fac?'📎 '+(f.fac===f.n?(f.n===1?'con factura':'todos con factura'):N(f.fac)+' de '+N(f.n)+' con factura'):''].filter(Boolean).join(' · ');
  const tot=fs.reduce((s,f)=>s+f.tot,0),tq=[0,1,2,3].map(i=>fs.reduce((s,f)=>s+f.q[i],0));
  return`<div style="overflow-x:auto"><table class="t347"><thead><tr><th>Tercero</th><th>NIF</th><th title="A: lo que se le ha pagado (compras y gastos) · B: lo que se le ha cobrado (ingresos)">Clave</th><th class="tn">1.er trim.</th><th class="tn">2.º trim.</th><th class="tn">3.er trim.</th><th class="tn">4.º trim.</th><th class="tn">Total ${esc(y)}</th><th>Estado</th><th></th></tr></thead><tbody>
    ${fs.map(f=>`<tr class="cat-row${tipo==='dec'&&!f.t.nif?' falta':''}" onclick="goMovs({ter:'${esc(f.t.id)}',y:'${y}'})" title="Ver sus movimientos de ${esc(y)}">
      <td><b>${esc(f.t.n)}</b>${sub(f)?`<small class="mut" style="display:block">${esc(sub(f))}</small>`:''}</td><td class="mono">${f.t.nif?esc(f.t.nif):'<span class="mut">—</span>'}</td>
      <td title="${f.cl==='A'?'Pagos: compras y gastos':'Cobros: ingresos'}">${f.cl} · ${f.cl==='A'?'pagos':'cobros'}</td>
      ${f.q.map(v=>`<td class="tn">${v?E(v/100):'<span class="mut">—</span>'}</td>`).join('')}<td class="tn"><b>${E(f.tot/100)}</b></td>
      <td>${est(f)}</td><td class="acts-c"><button class="ico-btn" title="Nombre, NIF, juntar o no declarar" onclick="event.stopPropagation();apTerModal('${esc(f.t.id)}')">✏️</button></td></tr>`).join('')}
    </tbody>${fs.length>1?`<tfoot><tr><td colspan="3">Total</td>${tq.map(v=>`<td class="tn">${E(v/100)}</td>`).join('')}<td class="tn">${E(tot/100)}</td><td colspan="2"></td></tr></tfoot>`:''}</table></div>`;
}
/* Texto para la gestoría: una línea por tercero (NIF, nombre, clave, trimestres y total), separado por tabuladores
   para que se pueda pegar en un Excel o en un correo */
function apTexto347(y){
  const umb=cents(AP_UMBRAL_347),fs=ap347(y).filter(f=>f.tot>umb&&!f.t.no),n=v=>N(v/100,2);
  return[`Modelo 347 de ${y}${S.org?' · '+S.org:''}`,['NIF','Nombre','Clave','1.er trimestre','2.º trimestre','3.er trimestre','4.º trimestre','Total'].join('\t'),
    ...fs.map(f=>[f.t.nif||'(falta el NIF)',f.t.n,f.cl==='A'?'A (pagos)':'B (cobros)',...f.q.map(n),n(f.tot)].join('\t'))].join('\n');
}
async function apCopiar347(){
  const txt=apTexto347(M347.y);
  try{await navigator.clipboard.writeText(txt);toast('📋 Lista copiada: pégala en un correo o en un Excel para la gestoría');}
  catch(e){openModal(`<div class="mtitle">📋 Lista para la gestoría<button class="mclose" onclick="closeModal()" aria-label="Cerrar">✕</button></div>
    <p class="mtext" style="margin-bottom:10px">No he podido copiarla sola: selecciónala (Ctrl+A) y cópiala (Ctrl+C).</p><div class="fr"><textarea id="t347" rows="10" readonly>${esc(txt)}</textarea></div>`);
    const t=document.getElementById('t347');if(t){t.focus();t.select();}}
}
