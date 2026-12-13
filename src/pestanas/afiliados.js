/* AFILIADOS: la lista de afiliados de la sección (alta, baja y datos de contacto) y la cuota de FELO por afiliado.
   No dice cuánto aporta cada afiliado: la cuota es la misma para todos y la empresa la descuenta en nómina y transfiere el
   total a la cuenta de cada sección (lo que llega se ve en el Resumen, partida «Cuotas de afiliados»).
   Cálculos en src/nucleo/afiliados.js. */
let AF={q:'',est:'alta'};
let AF_IMP=null;   // lista leída de un Excel, pendiente de confirmar
/* ¿Puede cambiar esta parte quien ha entrado? Sin servidor, siempre; con servidor, según su papel */
function apPuedeCambiar(parte){return!SRV.on||!!SRV.edita||(SRV.partes||[]).includes(parte);}
function apAvisoSoloVer(parte){return apPuedeCambiar(parte)?'':'<div class="note warn">👁 Tu papel solo te deja <b>consultar</b> esto: lo que cambies no se guarda en el servidor.</div>';}
function apAfAnios(){const h=apHoy().slice(0,4);return[...new Set([...apAnios(),h])].sort().reverse();}
function renderAfiliados(){
  const c=document.getElementById('content');
  c.innerHTML=apBannerEjemplo()+apAvisoSoloVer('socios')+apAfListaHTML()+'<div id="af-aplo"></div>';
  apAfTablaPintar();
  apAfAploRellenar();
}
function apAfListaHTML(){
  const hoy=apHoy(),y=hoy.slice(0,4),act=apSociosEn(hoy),cf=apCuotaFelo(y),fe=apFeloEsperada(y),fp=apFeloPagada(y);
  const altas=S.socios.filter(s=>s.alta&&s.alta.startsWith(y)).length,bajas=S.socios.filter(s=>s.baja&&s.baja.startsWith(y)).length;
  return`<div class="frow"><span class="sp"></span>
      <button class="btn btn-sm bp-btn" id="af-nuevo" onclick="apSocioModal('')">➕ Nuevo afiliado</button>
      <button class="btn btn-sm" onclick="document.getElementById('af-file').click()" title="Una hoja de Excel o un CSV con una columna «Nombre» (y, si las tiene, Apellidos, DNI, Nº, Alta, Baja, Correo, Teléfono)">📥 Importar lista</button>
      <input type="file" id="af-file" accept=".xlsx,.xls,.csv,.txt,.html,.htm" hidden onchange="apAfImportar(this.files[0]);this.value=''">
      ${S.socios.length?`<button class="btn btn-sm" onclick="apAfCopiar()" title="Para pegarla en una hoja de cálculo">📋 Copiar la lista</button><button class="btn btn-sm no-print" onclick="apAfImprimir()">🖨️ Imprimir</button>`:''}</div>
    ${S.socios.length?'':`<div class="note">👥 Aquí va la <b>lista de afiliados</b> de la sección: quién está de alta y desde cuándo. Sirve para saber cuántos sois, para elegir los asistentes de las 📜 Actas y para la cuota de <b>FELO</b> (que se paga por afiliado). Puedes añadirlos uno a uno o <b>importar la lista</b> desde un Excel. Los nombres son datos protegidos: solo se guardan en este navegador, en tu copia 💾 y, si usáis servidor, en el de la asociación.</div>`}
    <div class="kpi-grid">
      <div class="kpi"><div class="kpi-label">De alta hoy</div><div class="kpi-val" id="af-n-alta">${N(act.length)}</div><div class="kpi-sub">${N(S.socios.length)} en la lista (con las bajas)</div></div>
      <div class="kpi"><div class="kpi-label">Altas y bajas en ${y}</div><div class="kpi-val">+${N(altas)} / −${N(bajas)}</div></div>
      <div class="kpi clk" id="af-felo-kpi" onclick="apAfFeloModal()" title="Importe de la cuota de FELO y lo pagado cada año"><div class="kpi-label">Cuota de FELO ${y}</div><div class="kpi-val" id="af-felo">${fe==null?'—':E(fe/100)}</div><div class="kpi-sub">${cf==null?'pulsa para poner su importe':apNumAfi(apSociosFelo(y))+' afiliados × '+E(cf)+' · pagado '+E(fp/100)}</div></div>
    </div>
    ${S.socios.length?`<div class="tbl-wrap"><div class="tbl-hd"><h3>Afiliados</h3>
      <div class="frow" style="margin:0"><input id="af-q" class="grow" style="min-width:200px" placeholder="🔎 Buscar nombre, DNI, nº…" value="${esc(AF.q)}" oninput="AF.q=this.value;apAfTablaPintar()" aria-label="Buscar afiliados">
      <select id="af-est" onchange="AF.est=this.value;apAfTablaPintar()" aria-label="Estado"><option value="alta"${AF.est==='alta'?' selected':''}>De alta</option><option value="baja"${AF.est==='baja'?' selected':''}>De baja</option><option value=""${!AF.est?' selected':''}>Todos</option></select></div></div>
      <div id="af-tabla"></div></div>
      <p class="mut" style="font-size:12px">Para dar de baja a alguien, pon la fecha de baja en ✏️: así sigue contando en los meses en que estuvo de alta (para FELO y para las actas de entonces).</p>`:''}`;
}
function apAfFiltrados(){
  const hoy=apHoy(),q=norm(AF.q);
  return S.socios.filter(s=>{
    if(AF.est==='alta'&&!apSocioActivo(s,hoy))return false;
    if(AF.est==='baja'&&apSocioActivo(s,hoy))return false;
    if(q&&!norm([s.n,s.dni,s.num,s.email,s.tel,s.obs].join(' ')).includes(q))return false;
    return true;
  }).sort((a,b)=>a.n.localeCompare(b.n,'es'));
}
function apAfTablaPintar(){
  const el=document.getElementById('af-tabla');if(!el)return;
  const lista=apAfFiltrados(),hoy=apHoy();
  if(!lista.length){el.innerHTML='<p class="mut" style="padding:14px 16px">Ningún afiliado con ese filtro.</p>';return;}
  el.innerHTML=`<table class="af-tbl"><thead><tr><th>Nº</th><th>Nombre</th><th>DNI</th><th>Alta</th><th>Baja</th><th>Correo</th><th>Teléfono</th><th></th></tr></thead><tbody>${lista.map(s=>{
    const baja=!apSocioActivo(s,hoy);
    return`<tr class="${baja?'af-baja':''}"><td class="mono">${esc(s.num)}</td><td>${esc(s.n)}${s.obs?` <span class="mut" title="${esc(s.obs)}">📝</span>`:''}</td><td class="mono">${esc(s.dni)}</td>
      <td>${s.alta?FD(s.alta):'<span class="mut">—</span>'}</td><td>${s.baja?FD(s.baja):''}</td><td>${esc(s.email)}</td><td>${esc(s.tel)}</td>
      <td><button class="ico-btn" title="Editar" aria-label="Editar a ${esc(s.n)}" onclick="apSocioModal('${esc(s.id)}')">✏️</button></td></tr>`;}).join('')}</tbody>
    <tfoot><tr><td colspan="8">${N(lista.length)} ${lista.length===1?'afiliado':'afiliados'}</td></tr></tfoot></table>`;
}
/* Ventana de un afiliado (id '' = nuevo) */
function apSocioModal(id){
  const s=id?apSocio(id):apSocioNorm({alta:apHoy()});if(!s)return;
  openModal(`<div class="mtitle">${id?'✏️ Afiliado':'➕ Nuevo afiliado'}<button class="mclose" onclick="closeModal()" aria-label="Cerrar">✕</button></div>
    <div class="fr"><label for="so-n">Nombre y apellidos</label><input id="so-n" value="${esc(s.n)}" autofocus></div>
    <div class="fgrid"><div class="fr"><label for="so-dni">DNI / NIE</label><input id="so-dni" value="${esc(s.dni)}"></div>
      <div class="fr"><label for="so-num">Nº de afiliado</label><input id="so-num" value="${esc(s.num)}"></div></div>
    <div class="fgrid"><div class="fr"><label for="so-alta">Fecha de alta</label><input id="so-alta" type="date" value="${esc(s.alta)}"></div>
      <div class="fr"><label for="so-baja">Fecha de baja</label><input id="so-baja" type="date" value="${esc(s.baja)}"><div class="hint">Vacía mientras siga de alta.</div></div></div>
    <div class="fgrid"><div class="fr"><label for="so-email">Correo</label><input id="so-email" type="email" value="${esc(s.email)}"></div>
      <div class="fr"><label for="so-tel">Teléfono</label><input id="so-tel" value="${esc(s.tel)}"></div></div>
    <div class="fr"><label for="so-obs">Observaciones</label><input id="so-obs" value="${esc(s.obs)}"></div>
    <div class="factions">${id?`<button class="btn bd-btn izq" onclick="apSocioBorrar('${esc(id)}')" title="Quitarlo de la lista (si se ha dado de baja, mejor pon la fecha de baja)">🗑 Borrar</button>`:''}<button class="btn" onclick="closeModal()">Cancelar</button><button class="btn bp-btn" id="so-ok" onclick="apSocioGuardar('${esc(id)}')">Guardar</button></div>`);
}
function apSocioGuardar(id){
  const g=k=>document.getElementById('so-'+k).value;
  const s=apSocioNorm({id:id||apIdUnico('so'),n:g('n'),dni:g('dni'),num:g('num'),alta:g('alta'),baja:g('baja'),email:g('email'),tel:g('tel'),obs:g('obs')});
  if(!s.n){toast('Escribe el nombre y los apellidos',false);return;}
  if(s.baja&&s.alta&&s.baja<s.alta){toast('La fecha de baja es anterior a la de alta',false);return;}
  const otro=S.socios.find(x=>x.id!==s.id&&apSocioIgual(x,s));
  if(otro&&!AF_REP){AF_REP=1;toast('⚠ Ya hay un afiliado '+(s.dni&&otro.dni===s.dni?'con ese DNI':'con ese nombre')+': '+otro.n+'. Pulsa «Guardar» otra vez si es otra persona.',false,7000);return;}
  AF_REP=0;
  const i=S.socios.findIndex(x=>x.id===s.id);if(i>=0)S.socios[i]=s;else S.socios.push(s);
  closeModal();stor();renderAfiliados();toast(i>=0?'✓ Guardado':'➕ '+s.n+' añadido a la lista');
}
let AF_REP=0;
function apSocioBorrar(id){
  const s=apSocio(id);if(!s)return;
  apConfirm('🗑 Borrar de la lista','Se quita a <b>'+esc(s.n)+'</b> de la lista. Si se ha dado de baja, es mejor poner su <b>fecha de baja</b>: así sigue contando en los meses en que estuvo de alta.','Borrar',()=>{S.socios=S.socios.filter(x=>x.id!==id);stor();renderAfiliados();toast('🗑 Borrado de la lista');},true);
}
/* Importar la lista de un Excel o CSV */
async function apAfImportar(f){
  if(!f)return;
  if(/\.pdf$/i.test(f.name)){toast('La lista tiene que ser un Excel o un CSV',false);return;}
  let r;try{r=await apLeerArchivo(f);}catch(e){toast('⚠ '+e.message,false,7000);return;}
  const p=apSocParsear(r.filas||[]);
  if(!p||!p.lista.length){toast('No encuentro la lista: hace falta una columna con el título «Nombre» (o «Nombre y apellidos»)',false,7000);return;}
  const nuevos=[],ya=[];
  p.lista.forEach(s=>{const e=S.socios.find(x=>apSocioIgual(x,s))||nuevos.find(x=>apSocioIgual(x,s));if(e){if(S.socios.includes(e))ya.push([e,s]);}else nuevos.push(s);});
  AF_IMP={nuevos,ya};
  const nombres={n:'nombre',ap:'apellidos',ap2:'2º apellido',dni:'DNI',num:'nº',alta:'alta',baja:'baja',email:'correo',tel:'teléfono',obs:'observaciones'};
  openModal(`<div class="mtitle">📥 Importar la lista de afiliados<button class="mclose" onclick="closeModal()" aria-label="Cerrar">✕</button></div>
    <p class="mtext">He leído <b>${N(p.lista.length)}</b> afiliados de «${esc(f.name)}» (columnas: ${esc(p.cols.map(k=>nombres[k]).join(', '))}).<br>
    <b>${N(nuevos.length)}</b> nuevos${ya.length?` · <b>${N(ya.length)}</b> ya estaban en la lista (mismo DNI o nombre): se completan solo los datos que les falten`:''}.</p>
    ${nuevos.length?`<table style="margin-top:10px"><thead><tr><th>Nombre</th><th>DNI</th><th>Alta</th><th>Baja</th></tr></thead><tbody>${nuevos.slice(0,8).map(s=>`<tr><td>${esc(s.n)}</td><td>${esc(s.dni)}</td><td>${s.alta?FD(s.alta):''}</td><td>${s.baja?FD(s.baja):''}</td></tr>`).join('')}</tbody></table>${nuevos.length>8?`<p class="mut" style="font-size:12px">… y ${N(nuevos.length-8)} más.</p>`:''}`:''}
    ${p.cols.includes('alta')?'':'<p class="mtext" style="margin-top:8px">⚠ La lista no trae la fecha de alta: cuentan como de alta desde siempre (puedes ponerla luego en ✏️).</p>'}
    <div class="factions"><button class="btn" onclick="closeModal()">Cancelar</button><button class="btn bp-btn" id="af-imp-ok" onclick="apAfImportarOk()"${nuevos.length||ya.length?'':' disabled'}>✅ Añadir ${N(nuevos.length)}${ya.length?' y completar '+N(ya.length):''}</button></div>`);
}
function apAfImportarOk(){
  if(!AF_IMP)return;
  let comp=0;
  AF_IMP.ya.forEach(([e,s])=>{let c=0;['dni','num','alta','baja','email','tel','obs'].forEach(k=>{if(!e[k]&&s[k]){e[k]=s[k];c=1;}});comp+=c;});
  AF_IMP.nuevos.forEach(s=>{s.id=apIdUnico('so');S.socios.push(s);});
  const n=AF_IMP.nuevos.length;AF_IMP=null;
  closeModal();stor();renderAfiliados();toast('📥 '+N(n)+' afiliados añadidos'+(comp?' · '+N(comp)+' completados':''));
}
function apAfCopiar(){
  const filas=[['Nº','Nombre','DNI','Alta','Baja','Correo','Teléfono','Observaciones'].join('\t'),...apAfFiltrados().map(s=>[s.num,s.n,s.dni,FD(s.alta),FD(s.baja),s.email,s.tel,s.obs].join('\t'))];
  apSrvCopiar(filas.join('\n'),'📋 Lista copiada: pégala en una hoja de cálculo');
}
function apAfImprimir(){
  const l=apAfFiltrados(),t=(S.org||'APLO')+(SRV.on&&SRV.sec?' '+apSecNombre(SRV.sec):'')+' · Afiliados a '+FD(apHoy());
  apImprimirDoc(t,`<h1>${esc(t)}</h1><table><thead><tr><th>Nº</th><th>Nombre</th><th>DNI</th><th>Alta</th><th>Baja</th></tr></thead><tbody>${l.map(s=>`<tr><td>${esc(s.num)}</td><td>${esc(s.n)}</td><td>${esc(s.dni)}</td><td>${FD(s.alta)}</td><td>${FD(s.baja)}</td></tr>`).join('')}</tbody></table><p>${N(l.length)} afiliados.</p>`);
}
/* ── Cuota de FELO: su importe por afiliado y año, quién cuenta y lo pagado cada año ── */
/* Afiliados que cuentan para FELO: entero si lo es (con «media del año» puede tener decimales) */
function apNumAfi(x){return N(x,Number.isInteger(x)?0:2);}
const AP_FCUENTA={ini:'Los de alta el 1 de enero',fin:'Los de alta el 31 de diciembre',med:'La media del año (meses de alta ÷ 12)'};
function apAfFeloModal(){
  const cu=S.cuotas,y=apHoy().slice(0,4),ys=apAfAnios().slice(0,6),eur=x=>E(x/100);
  const lista=cu.felo.map((x,i)=>`<li><span>Desde <b>${x.desde}</b>: ${E(x.imp)} por afiliado y año</span><button class="ico-btn" title="Quitar" aria-label="Quitar la cuota desde ${x.desde}" onclick="apCuotaQuitar('felo',${i})">🗑</button></li>`).join('')||'<li class="mut">Sin importe todavía</li>';
  openModal(`<div class="mtitle">💶 Cuota de FELO<button class="mclose" onclick="closeModal()" aria-label="Cerrar">✕</button></div>
    <p class="mtext">La sección paga a FELO una cuota por cada afiliado. Lo pagado es el concepto «Cuota de la federación»: si se paga el año siguiente, la diferencia sale en el año del pago.</p>
    <table><thead><tr><th>Año</th><th class="tn" title="${esc(AP_FCUENTA[cu.fcuenta])}">Afiliados</th><th class="tn">Por afiliado</th><th class="tn">A pagar</th><th class="tn">Pagado</th><th class="tn">Diferencia</th></tr></thead>
    <tbody>${ys.map(a=>{const e=apFeloEsperada(a),p=apFeloPagada(a);return`<tr><td>${a}</td><td class="tn">${apNumAfi(apSociosFelo(a))}</td><td class="tn">${apCuotaFelo(a)==null?'—':E(apCuotaFelo(a))}</td><td class="tn">${e==null?'—':eur(e)}</td><td class="tn">${p?eur(p):'—'}</td>${e==null?'<td></td>':`<td class="tn ${p-e<0?'neg':p-e>0?'gold':'mut'}">${ES((p-e)/100)}</td>`}</tr>`;}).join('')}</tbody></table>
    <div class="stitle">Importe por afiliado y año</div>
    <ul class="af-cuotas">${lista}</ul>
    <div class="af-add"><input id="cu-f-desde" inputmode="numeric" value="${esc(y)}" aria-label="Desde el año" style="max-width:90px"><input id="cu-f-imp" inputmode="decimal" placeholder="€ por afiliado" aria-label="Cuota de FELO por afiliado"><button class="btn btn-sm" id="cu-f-ok" onclick="apCuotaAnadir()">➕ Añadir</button></div>
    <div class="fr" style="margin-top:12px"><label for="cu-fcuenta">Afiliados que cuentan</label><select id="cu-fcuenta" onchange="S.cuotas.fcuenta=this.value;stor();renderAfiliados();apAfFeloModal()">${Object.entries(AP_FCUENTA).map(([k,v])=>`<option value="${k}"${cu.fcuenta===k?' selected':''}>${v}</option>`).join('')}</select></div>
    <p class="mut" style="font-size:12px">Si la cuota cambia, añade el importe nuevo «desde» el año en que cambia: los anteriores siguen con el de antes.</p>
    <div class="factions"><button class="btn" onclick="closeModal()">Cerrar</button></div>`);
}
function apCuotaAnadir(){
  const g=x=>document.getElementById('cu-f-'+x).value.trim();
  const desde=g('desde'),imp=apNumero(g('imp'));
  if(!/^\d{4}$/.test(desde)){toast('Escribe el año desde el que se paga (p. ej. 2026)',false);return;}
  if(imp==null||imp<0){toast('Escribe el importe, p. ej. 12,50',false);return;}
  S.cuotas.felo=S.cuotas.felo.filter(x=>x.desde!==desde).concat([{desde,imp:r2(imp)}]).sort((x,y)=>x.desde<y.desde?-1:1);
  stor();renderAfiliados();apAfFeloModal();toast('💶 Cuota de FELO guardada');
}
function apCuotaQuitar(k,i){S.cuotas[k].splice(i,1);stor();renderAfiliados();apAfFeloModal();}
/* ── APLO entero (con servidor, quien ve varias secciones): afiliados de cada una ── */
async function apAfAploRellenar(){
  const el=document.getElementById('af-aplo');if(!el||!SRV.on||!SRV.listo||apSrvSecciones().length<2)return;
  let filas=null;try{filas=await apSrvPide('/rest/v1/datos?select=seccion,socios:datos->socios,cuotas:datos->cuotas');}catch(_){return;}
  if(!document.body.contains(el))return;
  const hoy=apHoy(),y=hoy.slice(0,4),porSec=new Map((filas||[]).map(f=>[f.seccion,f]));
  const rows=apSrvSecciones().map(sec=>{
    const f=sec.id===SRV.sec?{socios:S.socios,cuotas:S.cuotas}:porSec.get(sec.id)||{};
    const so=(Array.isArray(f.socios)?f.socios:[]).map(apSocioNorm),cu=apCuotasNorm(f.cuotas);
    return{n:sec.n,act:so.filter(s=>apSocioActivo(s,hoy)).length,felo:apFeloDe(so,cu,y)};
  });
  const t=rows.reduce((a,r)=>({act:a.act+r.act,felo:a.felo+(r.felo||0)}),{act:0,felo:0});
  el.innerHTML=`<div class="tbl-wrap"><div class="tbl-hd"><h3>🏛️ APLO entero <span class="sub">· afiliados de las secciones que ves</span></h3></div>
    <table><thead><tr><th>Sección</th><th class="tn">De alta hoy</th><th class="tn">FELO ${y}</th></tr></thead>
    <tbody>${rows.map(r=>`<tr><td>${esc(r.n)}</td><td class="tn">${N(r.act)}</td><td class="tn">${r.felo==null?'—':E(r.felo/100)}</td></tr>`).join('')}</tbody>
    <tfoot><tr><td>Total APLO</td><td class="tn" id="af-aplo-tot">${N(t.act)}</td><td class="tn">${E(t.felo/100)}</td></tr></tfoot></table></div>`;
}
