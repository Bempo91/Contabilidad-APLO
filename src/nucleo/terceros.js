/* TERCEROS (para el Modelo 347): con quién es cada movimiento.
   El banco no da el NIF ni un nombre limpio, así que cada movimiento tiene un IDENTIFICADOR automático
   (apTerceroAuto): el IBAN si lo trae (transferencias; un número de cuenta de 20 dígitos cuenta como su IBAN) o el nombre que da el banco sin las palabras del tipo de
   operación («ADEUDO DIRECTO SEPA MACONSA TGN SLU» → «MACONSA TGN SLU», «TARJETA DBTO SERVIRED 8864 COMPRA RTE.
   HUERTA EXTREM» → «RTE HUERTA EXTREM»). Las comisiones, cuotas e intereses del banco van al «banco».
   El usuario puede abrir una FICHA de un tercero para ponerle nombre y NIF, marcar que no se declara y juntar varios
   identificadores (el mismo proveedor puede salir escrito de formas distintas):
   S.terceros = [{id, n (nombre), nif, claves:[identificadores], no (1 = no se declara), mot (motivo)}].
   Un tercero sin ficha se identifica como «k:IDENTIFICADOR». */
const AP_UMBRAL_347=3005.06;
const AP_TER_PRE=[/^TARJETA DBTO SERVIRED (\d+ )?COMPRA /,/^TARJETA (\d+ )?COMPRA (DBTO )?(SERVIRED )?/,/^ADEUDO DIRECTO SEPA /,
  /^ABONO TRANSFERENCIAS? /,/^PAGO BIZUM (A )?/,/^TRANS BANCA VIRTUAL (A )?/,/^TRANSFERENCIA (REALIZADA |RECIBIDA |INMEDIATA )?(A FAVOR DE |DE )?/,
  /^RECIBO /,/^PAGO CON TARJETA (EN )?/,/^COMPRA (EN )?/,/^ADEUDO (DE |A SU CARGO )?/];
function apIbanFmt(ib){return String(ib).replace(/(.{4})/g,'$1 ').trim();}
/* Nombre que se muestra para un identificador sin ficha */
function apTerLbl(k){return k==='§BANCO'?'El banco (comisiones, cuotas e intereses)':/^ES\d{22}$/.test(k)?'Cuenta '+apIbanFmt(k):k;}
/* Identificador automático de un movimiento: {k, lbl} o null si no se sabe con quién es */
function apTerceroAuto(m,soloIban){   // soloIban: como antes de la rev. 6 (sin mirar los números de cuenta de 20 dígitos)
  const t=[m.con,m.mov].filter(Boolean).join(' '),ib=soloIban?apIban(t):apCuentaEnTexto(t);
  if(ib)return{k:ib,lbl:apTerLbl(ib)};
  let n=norm(t);
  if(/^(COMISION|COMISIONES|CUOTA TARJETA|CUOTA MANTENIMIENTO|MANTENIMIENTO|INTERESES|LIQUIDACION)\b/.test(n))return{k:'§BANCO',lbl:apTerLbl('§BANCO')};
  AP_TER_PRE.forEach(re=>{n=n.replace(re,'');});
  n=n.split(' ').filter(w=>w&&!/\d/.test(w)).slice(0,6).join(' ').replace(/ (Y|DE|DEL|LA|EL|A|EN)$/,'').trim();
  return n?{k:n,lbl:n}:null;
}
/* Identificador → ficha (se calcula una vez por dibujo y se pasa a apTercero) */
function apTerMapa(){const mp=new Map();S.terceros.forEach(t=>t.claves.forEach(k=>mp.set(k,t)));return mp;}
/* Tercero de un movimiento: {id, n (nombre), nif, no, mot, e (la ficha, si tiene), k (identificador)} o null */
function apTercero(m,mp){
  const a=apTerceroAuto(m);if(!a)return null;
  const e=(mp||apTerMapa()).get(a.k);
  return e?{id:e.id,n:e.n||apTerLbl(e.claves[0]||a.k),nif:e.nif,no:!!e.no,mot:e.mot,e,k:a.k}:{id:'k:'+a.k,n:a.lbl,nif:'',no:false,mot:'',e:null,k:a.k};
}
/* Todos los terceros que aparecen en los movimientos: Map id → nombre */
function apTercerosTodos(){
  const mp=apTerMapa(),out=new Map();
  S.movs.forEach(m=>{const t=apTercero(m,mp);if(t&&!out.has(t.id))out.set(t.id,t.n);});
  S.terceros.forEach(e=>{if(!out.has(e.id))out.set(e.id,e.n||apTerLbl(e.claves[0]||''));});
  return out;
}
/* MODELO 347 de un año: una fila por tercero y clave (A = lo que se le ha pagado: compras y gastos · B = lo que se
   le ha cobrado: ingresos), con lo de cada trimestre en céntimos. No cuentan los movimientos de partidas marcadas
   como «no cuenta para el 347» ni los movimientos internos. Una devolución resta.
   Fecha: si el pago tiene asociada una FACTURA (📎, tipo factura), cuenta la fecha de la factura (el 347 imputa cada
   operación a la fecha de su factura); si no, la del pago. Cada fila dice cuántos de sus pagos tienen factura (fac). */
function apFechasFactura(){
  const fm=new Map();
  (S.docs||[]).forEach(d=>{if(d.cl==='fac'&&/^\d{4}-\d{2}-\d{2}$/.test(d.f||''))d.movs.forEach(id=>{const x=fm.get(id);if(!x||d.f<x)fm.set(id,d.f);});});
  return fm;
}
function ap347(y){
  const mp=apTerMapa(),filas=new Map(),fm=apFechasFactura();
  S.movs.forEach(m=>{
    const fe=fm.get(m.id)||m.f;
    if(!fe.startsWith(y))return;
    const tp=apTipoMov(m);if(tp==='x')return;
    const p=apParDe(m.cat);if(p&&p.n347)return;
    const t=apTercero(m,mp);if(!t)return;
    const cl=tp==='g'?'A':'B',key=t.id+'|'+cl;
    if(!filas.has(key))filas.set(key,{t,cl,q:[0,0,0,0],tot:0,n:0,sin:0,fac:0});
    const f=filas.get(key),v=tp==='g'?-cents(m.imp):cents(m.imp),q=Math.floor((+fe.slice(5,7)-1)/3);
    f.q[q]+=v;f.tot+=v;f.n++;if(!m.cat)f.sin++;if(fm.has(m.id))f.fac++;
  });
  return[...filas.values()].filter(f=>f.tot>0).sort((a,b)=>b.tot-a.tot);
}
/* Ficha de un tercero (la crea si aún no tiene) */
function apTerFicha(id){
  let e=S.terceros.find(t=>t.id===id);
  if(!e&&id.startsWith('k:')){e={id:apId('t'),n:'',nif:'',claves:[id.slice(2)],no:0,mot:''};S.terceros.push(e);}
  return e||null;
}
/* Ventana del tercero: nombre, NIF, si se declara, juntar con otro identificador o separar */
function apTerModal(id){
  const e=S.terceros.find(t=>t.id===id),claves=e?e.claves:[id.slice(2)],auto=apTerLbl(claves[0]||'');
  const otros=[...apTercerosTodos().entries()].filter(([k])=>k!==id).sort((a,b)=>a[1].localeCompare(b[1],'es'));
  openModal(`<div class="mtitle">👤 Tercero (Modelo 347)<button class="mclose" onclick="closeModal()" aria-label="Cerrar">✕</button></div>
    <p class="mtext" style="margin-bottom:12px">El banco no da el NIF: ponle aquí el nombre y el NIF que tiene que ver la gestoría. Si el mismo proveedor sale de varias formas en el banco (una vez con su nombre y otra con su IBAN, por ejemplo), júntalas en una.</p>
    <div class="fgrid"><div class="fr"><label for="ter-n">Nombre</label><input id="ter-n" value="${esc(e?e.n:'')}" placeholder="${esc(auto)}" autofocus></div>
    <div class="fr"><label for="ter-nif">NIF / CIF</label><input id="ter-nif" value="${esc(e?e.nif:'')}" placeholder="p. ej. B12345678"></div></div>
    <label class="chk"><input type="checkbox" id="ter-no"${e&&e.no?' checked':''}> <span><b>No se declara en el Modelo 347</b><span class="hint">Por ejemplo, reembolsos de gastos a miembros de la junta o cuotas a la federación, si la gestoría lo confirma.</span></span></label>
    <div class="fr"><label for="ter-mot">Motivo (opcional)</label><input id="ter-mot" value="${esc(e?e.mot:'')}" placeholder="p. ej. reembolsos de hojas de gastos"></div>
    <div class="stitle">Cómo aparece en el banco</div>
    <ul class="ter-claves">${claves.map(k=>`<li><span>${esc(apTerLbl(k))}</span>${claves.length>1?`<button class="btn btn-sm" onclick="apTerSeparar('${esc(id)}','${esc(k)}')">Separar</button>`:''}</li>`).join('')}</ul>
    <div class="fr"><label for="ter-unir">Juntar con otro tercero</label><select id="ter-unir"><option value="">— no juntar —</option>${otros.map(([k,n])=>`<option value="${esc(k)}">${esc(n)}</option>`).join('')}</select>
      <div class="hint">Lo que se haya pagado a los dos se suma como un solo tercero.</div></div>
    <div class="factions"><button class="btn izq" onclick="closeModal();goMovs({ter:'${esc(id)}'})">📋 Ver sus movimientos</button><button class="btn" onclick="closeModal()">Cancelar</button><button class="btn bp-btn" id="ter-ok" onclick="apTerGuardar('${esc(id)}')">Guardar</button></div>`);
}
function apTerGuardar(id){
  const g=x=>document.getElementById(x),n=g('ter-n').value.trim().slice(0,80),nif=g('ter-nif').value.replace(/[\s.-]+/g,'').toUpperCase().slice(0,15),
    no=g('ter-no').checked?1:0,mot=g('ter-mot').value.trim().slice(0,120),unir=g('ter-unir').value;
  const e=apTerFicha(id);if(!e)return;
  Object.assign(e,{n,nif,no,mot});
  if(unir){
    if(unir.startsWith('k:')){const k=unir.slice(2);if(!e.claves.includes(k))e.claves.push(k);}
    else{const o=S.terceros.find(t=>t.id===unir);if(o){o.claves.forEach(k=>{if(!e.claves.includes(k))e.claves.push(k);});if(!e.n)e.n=o.n;if(!e.nif)e.nif=o.nif;if(!e.mot)e.mot=o.mot;S.terceros=S.terceros.filter(t=>t!==o);}}
  }
  /* una ficha sin nada propio no hace falta */
  if(!e.n&&!e.nif&&!e.no&&!e.mot&&e.claves.length<2)S.terceros=S.terceros.filter(t=>t!==e);
  closeModal();stor();goTab(TAB);toast('✓ Tercero guardado'+(unir?' y juntado':''));
}
function apTerSeparar(id,k){
  const e=S.terceros.find(t=>t.id===id);if(!e)return;
  e.claves=e.claves.filter(x=>x!==k);if(!e.claves.length)S.terceros=S.terceros.filter(t=>t!==e);
  stor();goTab(TAB);apTerModal(e.claves.length?id:'k:'+k);toast('Separado: «'+apTerLbl(k)+'» vuelve a ir aparte');
}
