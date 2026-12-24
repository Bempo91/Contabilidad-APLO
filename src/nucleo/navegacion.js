/* NAVEGACIÓN: menú lateral, cambio de pestaña y utilidades comunes a las pestañas */
const AP_TABS=[
  {id:'resumen',ico:'📊',n:'Resumen',fn:()=>renderResumen()},
  {id:'movs',ico:'📋',n:'Movimientos',fn:()=>renderMovs()},
  {id:'docs',ico:'📎',n:'Facturas',fn:()=>renderFacturas()},
  {id:'hojas',ico:'🚗',n:'Hojas de gastos',fn:()=>renderHojas()},
  {id:'presu',ico:'🎯',n:'Presupuesto',fn:()=>renderPresupuesto()},
  {id:'m347',ico:'🧾',n:'Modelo 347',fn:()=>render347()},
  {id:'afi',ico:'👥',n:'Afiliados',fn:()=>renderAfiliados()},
  {id:'actas',ico:'📜',n:'Actas',fn:()=>renderActas()},
  {id:'fisc',ico:'🏛️',n:'Fiscalidad',fn:()=>renderFiscal()},
  {id:'control',ico:'✅',n:'Control',fn:()=>renderControl()},
  {id:'importar',ico:'📥',n:'Importar extracto',fn:()=>renderImportar()},
  {id:'filtros',ico:'🪄',n:'Filtros',fn:()=>renderFiltros()},
  {id:'ajustes',ico:'⚙️',n:'Ajustes',fn:()=>renderAjustes()},
];
function renderNav(){
  const nav=document.getElementById('nav');if(!nav||!S)return;
  if(SRV.on&&!SRV.listo){nav.innerHTML='';return;}
  const sin=S.movs.filter(m=>!m.cat).length,nf=S.reglas.filter(r=>!r.serie).length;
  const chip={movs:S.movs.length?(sin?'<span class="chip warn" title="Movimientos sin clasificar">'+N(sin)+' ❓</span>':'<span class="chip">'+N(S.movs.length)+'</span>'):'',
    filtros:'<span class="chip" title="Tus filtros (además de los de serie)">'+N(nf)+'</span>',
    afi:S.socios.length?'<span class="chip" title="Afiliados de alta hoy">'+N(apSociosEn(apHoy()).length)+'</span>':'',
    actas:apAcuerdosPend()?'<span class="chip warn" title="Acuerdos pendientes">'+N(apAcuerdosPend())+' ⏳</span>':'',
    hojas:apHgPend()?'<span class="chip warn" title="Hojas sin la firmada adjunta">'+N(apHgPend())+' ✍️</span>':S.hojas.length?'<span class="chip">'+N(S.hojas.length)+'</span>':'',
    docs:S.docs.length?(S.docs.some(d=>!d.movs.length)?'<span class="chip warn" title="Facturas sin asociar a un pago">'+N(S.docs.filter(d=>!d.movs.length).length)+' ❓</span>':'<span class="chip">'+N(S.docs.length)+'</span>'):''};
  nav.innerHTML=AP_TABS.filter(t=>apTabVisible(t.id)).map(t=>`<div class="ni${TAB===t.id?' active':''}" onclick="goTab('${t.id}')" role="button" tabindex="0" onkeydown="if(event.key==='Enter')goTab('${t.id}')"><span class="ico">${t.ico}</span><span>${t.n}</span>${chip[t.id]||''}</div>`).join('');
}
/* Afiliados y Actas solo salen en el menú si se usan (tienen datos, se han pedido en Ajustes o es su trabajo: secretaría) */
function apTabVisible(id){
  if(id!=='afi'&&id!=='actas')return true;
  return!!S.verAfi||TAB===id||(id==='afi'?S.socios.length>0:S.actas.length>0)||(SRV.on&&!SRV.edita);
}
function goTab(id){
  if(SRV.on&&!SRV.listo)return;
  const t=AP_TABS.find(x=>x.id===id)||AP_TABS[0];
  TAB=t.id;
  document.getElementById('ptitle').textContent=t.n;
  renderNav();
  const c=document.getElementById('content');
  try{t.fn();}catch(e){console.error(e);c.innerHTML='<div class="note warn">Algo ha fallado al dibujar esta pestaña: '+esc(e.message)+'</div>';}
  apTipHide();
}
/* Partidas y conceptos. «cat» es el id del concepto; «p:ID» en un filtro de la lista es toda una partida. */
function apCat(id){return S.cats.find(c=>c.id===id)||null;}
function apPar(id){return S.partidas.find(p=>p.id===id)||null;}
function apParDe(id){const c=apCat(id);return c?apPar(c.p):null;}
/* «💶 Cuotas descontadas en nómina» (corto) · «💶 Cuotas de afiliados › Cuotas descontadas en nómina» (largo) */
function apCatLbl(id,largo){const c=apCat(id),p=c&&apPar(c.p);if(!c)return'❓ Sin clasificar';return(p?p.e+' ':'')+(largo&&p?p.n+' › ':'')+c.n;}
function apParLbl(id){const p=apPar(id);return p?p.e+' '+p.n:'❓ Sin clasificar';}
const AP_TIPOS={i:'Ingreso',g:'Gasto',x:'No cuenta'};
const AP_TIPOS_PL={i:'Ingresos',g:'Gastos',x:'No cuentan'};
/* <option> de conceptos agrupados por partida (primero las de ingresos, luego gastos y las que no cuentan);
   sel = id seleccionado. conPartidas: añade al principio de cada grupo la opción «toda la partida» (valor «p:ID»). */
function apCatOpts(sel,conVacia=true,vacia='❓ Sin clasificar',conPartidas=false){
  const grupos=['i','g','x'].flatMap(t=>S.partidas.filter(p=>p.t===t).map(p=>{
    const cs=S.cats.filter(c=>c.p===p.id);if(!cs.length&&!conPartidas)return'';
    const lbl=p.e+' '+p.n+' · '+AP_TIPOS[p.t].toLowerCase();
    return`<optgroup label="${esc(lbl)}">${conPartidas?`<option value="p:${esc(p.id)}"${sel==='p:'+p.id?' selected':''}>${esc(p.e+' '+p.n)} (toda la partida)</option>`:''}${cs.map(c=>`<option value="${esc(c.id)}"${c.id===sel?' selected':''}>${esc(c.n)}</option>`).join('')}</optgroup>`;
  })).join('');
  return(conVacia?`<option value=""${!sel?' selected':''}>${vacia}</option>`:'')+grupos;
}
/* ¿El movimiento m entra en el filtro de concepto/partida v? ('' todo · '_' sin clasificar · 'p:ID' partida · id concepto) */
function apEnCat(m,v){
  if(!v)return true;
  if(v==='_')return!m.cat;
  if(v.startsWith('p:')){const c=apCat(m.cat);return!!c&&c.p===v.slice(2);}
  return m.cat===v;
}
/* Años con movimientos (del más reciente al más antiguo) */
function apAnios(){return[...new Set(S.movs.map(m=>m.f.slice(0,4)))].sort().reverse();}
/* Orden cronológico estable: fecha y, dentro del día, el orden del extracto */
function apCrono(a,b){return a.f<b.f?-1:a.f>b.f?1:(a.sq||0)-(b.sq||0);}
/* Descripción de un movimiento: la que le ha puesto el usuario (des) o, si no tiene, la que da el banco (con) */
function apDes(m){return m.des||m.con||'';}
/* Nota que trae el extracto (observaciones o nota escrita sobre el PDF), sin números de tarjeta ni repetir el concepto */
function apObsUtil(m){
  const obs=String(m.obs||'').replace(/\b\d{12,19}\b/g,'').replace(/\s+/g,' ').trim();
  const nc=norm(m.con),no=norm(obs);
  return no&&no!==nc&&no!==norm(m.mov)&&!(nc&&no.startsWith(nc)&&no.length-nc.length<4)?obs:'';
}
/* Texto secundario de un movimiento: tipo y observaciones (en Movimientos, las observaciones van en «Notas») */
function apDetalle(m,sinObs){return[m.mov,sinObs?'':apObsUtil(m)].filter(Boolean).join(' · ');}
