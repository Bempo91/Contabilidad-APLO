/* AFILIADOS: el censo de la sección (alta, baja, forma de pago…) y las cuotas: lo que se espera cobrar de los afiliados y
   pagar a FELO, mes a mes y año a año, comparado con lo que dice el banco. Cálculos en src/nucleo/afiliados.js. */
let AF={v:'censo',q:'',est:'alta',pago:'',y:null};
let AF_IMP=null;   // lista leída de un Excel, pendiente de confirmar
/* ¿Puede cambiar esta parte quien ha entrado? Sin servidor, siempre; con servidor, según su papel */
function apPuedeCambiar(parte){return!SRV.on||!!SRV.edita||(SRV.partes||[]).includes(parte);}
function apAvisoSoloVer(parte){return apPuedeCambiar(parte)?'':'<div class="note warn">👁 Tu papel solo te deja <b>consultar</b> esto: lo que cambies no se guarda en el servidor.</div>';}
function apAfAnios(){const h=apHoy().slice(0,4);return[...new Set([...apAnios(),h])].sort().reverse();}
function renderAfiliados(){
  const c=document.getElementById('content');
  if(!AF.y||!apAfAnios().includes(AF.y))AF.y=apHoy().slice(0,4);
  const vista=`<div class="chips" role="group" aria-label="Vista"><button class="chp${AF.v==='censo'?' on':''}" id="af-v-censo" onclick="AF.v='censo';renderAfiliados()">👥 Censo</button><button class="chp${AF.v==='cuotas'?' on':''}" id="af-v-cuotas" onclick="AF.v='cuotas';renderAfiliados()">💶 Cuotas de APLO y FELO</button></div>`;
  c.innerHTML=apBannerEjemplo()+apAvisoSoloVer('socios')+(AF.v==='cuotas'?apAfCuotasHTML(vista):apAfCensoHTML(vista))+'<div id="af-aplo"></div>';
  if(AF.v!=='cuotas')apAfTablaPintar();
  apAfAploRellenar();
}
/* ── Censo ── */
function apAfCensoHTML(vista){
  const hoy=apHoy(),y=hoy.slice(0,4),act=apSociosEn(hoy),cu=apCuotaMes(hoy.slice(0,7)),cf=apCuotaFelo(y);
  const altas=S.socios.filter(s=>s.alta&&s.alta.startsWith(y)).length,bajas=S.socios.filter(s=>s.baja&&s.baja.startsWith(y)).length;
  const porPago=k=>act.filter(s=>s.pago===k).length;
  const sinCla=apAfSinClasificar();
  return`<div class="frow">${vista}<span class="sp"></span>
      <button class="btn btn-sm bp-btn" id="af-nuevo" onclick="apSocioModal('')">➕ Nuevo afiliado</button>
      <button class="btn btn-sm" onclick="document.getElementById('af-file').click()" title="Una hoja de Excel o un CSV con una columna «Nombre» (y, si las tiene, Apellidos, DNI, Nº, Alta, Baja, Correo, Teléfono, Pago, IBAN)">📥 Importar lista</button>
      <input type="file" id="af-file" accept=".xlsx,.xls,.csv,.txt,.html,.htm" hidden onchange="apAfImportar(this.files[0]);this.value=''">
      ${S.socios.length?`<button class="btn btn-sm" onclick="apAfCopiar()" title="Para pegarla en una hoja de cálculo">📋 Copiar la lista</button><button class="btn btn-sm no-print" onclick="apAfImprimir()">🖨️ Imprimir</button>`:''}</div>
    ${S.socios.length?'':`<div class="note">👥 Aquí va el <b>censo de afiliados</b> de la sección: quién está de alta, desde cuándo y cómo paga la cuota. Con él la app calcula las cuotas que deberían llegar cada mes y la cuota de <b>FELO</b> por afiliado, y reconoce en el banco las transferencias de cada afiliado (por su nombre o su IBAN). Puedes añadirlos uno a uno o <b>importar la lista</b> desde un Excel. Los nombres son datos protegidos: solo se guardan en este navegador, en tu copia 💾 y, si usáis servidor, en el de la asociación.</div>`}
    <div class="kpi-grid">
      <div class="kpi"><div class="kpi-label">De alta hoy</div><div class="kpi-val" id="af-n-alta">${N(act.length)}</div><div class="kpi-sub">${N(porPago('nom'))} por nómina · ${N(porPago('ban'))} por el banco${porPago('no')?' · '+N(porPago('no'))+' sin cuota':''}</div></div>
      <div class="kpi"><div class="kpi-label">Altas y bajas en ${y}</div><div class="kpi-val">+${N(altas)} / −${N(bajas)}</div><div class="kpi-sub">${N(S.socios.length)} en la lista (con las bajas)</div></div>
      <div class="kpi clk" onclick="AF.v='cuotas';renderAfiliados()"><div class="kpi-label">Cuota de afiliado</div><div class="kpi-val">${cu==null?'—':E(cu)}</div><div class="kpi-sub">${cu==null?'pon su importe en «Cuotas»':'al mes · '+E(cu*porPago('nom')+cu*porPago('ban'))+' al mes entre todos'}</div></div>
      <div class="kpi clk" onclick="AF.v='cuotas';renderAfiliados()"><div class="kpi-label">Cuota de FELO</div><div class="kpi-val">${cf==null?'—':E(cf)}</div><div class="kpi-sub">${cf==null?'pon su importe en «Cuotas»':'por afiliado y año · '+E(apFeloEsperada(y)/100)+' en '+y}</div></div>
    </div>
    ${sinCla.length?`<div class="note warn">💡 <b>${N(sinCla.length)}</b> ${sinCla.length===1?'ingreso sin clasificar es':'ingresos sin clasificar son'} de afiliados (por su nombre o su IBAN): ${esc(sinCla.slice(0,3).map(([m,s])=>s.n+' '+E(m.imp)).join(' · '))}${sinCla.length>3?'…':''}<div class="acts"><button class="btn btn-sm bp-btn" id="af-clasificar" onclick="apAfClasificar()">✋ Ponerlos en «Cuotas pagadas directamente»</button></div></div>`:''}
    ${S.socios.length?`<div class="tbl-wrap"><div class="tbl-hd"><h3>Censo de afiliados</h3>
      <div class="frow" style="margin:0"><input id="af-q" class="grow" style="min-width:200px" placeholder="🔎 Buscar nombre, DNI, nº…" value="${esc(AF.q)}" oninput="AF.q=this.value;apAfTablaPintar()" aria-label="Buscar en el censo">
      <select id="af-est" onchange="AF.est=this.value;apAfTablaPintar()" aria-label="Estado"><option value="alta"${AF.est==='alta'?' selected':''}>De alta</option><option value="baja"${AF.est==='baja'?' selected':''}>De baja</option><option value=""${!AF.est?' selected':''}>Todos</option></select>
      <select id="af-pago" onchange="AF.pago=this.value;apAfTablaPintar()" aria-label="Forma de pago"><option value="">Cualquier pago</option>${Object.entries(AP_PAGOS).map(([k,v])=>`<option value="${k}"${AF.pago===k?' selected':''}>${v}</option>`).join('')}</select></div></div>
      <div id="af-tabla"></div></div>
      <p class="mut" style="font-size:12px">«Por el banco» son los ingresos de ${y} que traen el nombre del afiliado (al menos nombre y un apellido) o vienen de su IBAN. Para dar de baja a alguien, pon la fecha de baja en ✏️: así sigue contando en los meses en que estuvo de alta.</p>`:''}`;
}
function apAfFiltrados(){
  const hoy=apHoy(),q=norm(AF.q);
  return S.socios.filter(s=>{
    if(AF.est==='alta'&&!apSocioActivo(s,hoy))return false;
    if(AF.est==='baja'&&apSocioActivo(s,hoy))return false;
    if(AF.pago&&s.pago!==AF.pago)return false;
    if(q&&!norm([s.n,s.dni,s.num,s.email,s.obs].join(' ')).includes(q))return false;
    return true;
  }).sort((a,b)=>a.n.localeCompare(b.n,'es'));
}
function apAfTablaPintar(){
  const el=document.getElementById('af-tabla');if(!el)return;
  const y=apHoy().slice(0,4),lista=apAfFiltrados(),mv=apSociosMovs(y),hoy=apHoy();
  if(!lista.length){el.innerHTML='<p class="mut" style="padding:14px 16px">Ningún afiliado con ese filtro.</p>';return;}
  el.innerHTML=`<table class="af-tbl"><thead><tr><th>Nº</th><th>Nombre</th><th>DNI</th><th>Alta</th><th>Baja</th><th>Pago</th><th class="tn">Por el banco ${y}</th><th></th></tr></thead><tbody>${lista.map(s=>{
    const ms=mv.get(s.id)||[],t=ms.reduce((a,m)=>a+cents(m.imp),0),baja=!apSocioActivo(s,hoy);
    return`<tr class="${baja?'af-baja':''}"><td class="mono">${esc(s.num)}</td><td>${esc(s.n)}${s.obs?` <span class="mut" title="${esc(s.obs)}">📝</span>`:''}</td><td class="mono">${esc(s.dni)}</td>
      <td>${s.alta?FD(s.alta):'<span class="mut">—</span>'}</td><td>${s.baja?FD(s.baja):''}</td><td>${AP_PAGOS[s.pago]}</td>
      <td class="tn">${ms.length?`<button class="lnk" onclick="apAfVerMovs('${esc(s.id)}')">${E(t/100)} · ${N(ms.length)}</button>`:'<span class="mut">—</span>'}</td>
      <td><button class="ico-btn" title="Editar" aria-label="Editar a ${esc(s.n)}" onclick="apSocioModal('${esc(s.id)}')">✏️</button></td></tr>`;}).join('')}</tbody>
    <tfoot><tr><td colspan="8">${N(lista.length)} ${lista.length===1?'afiliado':'afiliados'}</td></tr></tfoot></table>`;
}
/* Ingresos sin clasificar que son de un afiliado: [[mov, socio]] */
function apAfSinClasificar(){
  if(!S.socios.length)return[];
  const idx=apSociosIndice(),out=[];
  S.movs.forEach(m=>{if(m.cat||m.man)return;const s=apSocioDeMov(m,idx);if(s)out.push([m,s]);});
  return out;
}
function apAfClasificar(){
  const l=apAfSinClasificar();if(!l.length)return;
  l.forEach(([m])=>{m.cat='cuo_dir';m.man=1;m.reg='';});
  stor();renderAfiliados();toast('✋ '+N(l.length)+(l.length===1?' ingreso puesto':' ingresos puestos')+' en «Cuotas pagadas directamente»');
}
function apAfVerMovs(id){
  const s=apSocio(id);if(!s)return;
  const ms=(apSociosMovs('').get(id)||[]).sort(apCrono).reverse();
  openModal(`<div class="mtitle">👤 ${esc(s.n)}<button class="mclose" onclick="closeModal()" aria-label="Cerrar">✕</button></div>
    <p class="mtext">Ingresos del banco que son suyos (traen su nombre${s.iban?' o vienen de su IBAN':''}):</p>
    <table><thead><tr><th>Fecha</th><th>Descripción</th><th>Concepto</th><th class="tn">Importe</th></tr></thead><tbody>${ms.map(m=>`<tr><td>${FD(m.f)}</td><td>${esc(apDes(m))}</td><td>${esc(apCatLbl(m.cat))}</td><td class="tn">${E(m.imp)}</td></tr>`).join('')}</tbody>
    <tfoot><tr><td colspan="3">${N(ms.length)} ingresos</td><td class="tn">${E(ms.reduce((a,m)=>a+cents(m.imp),0)/100)}</td></tr></tfoot></table>
    <div class="factions"><button class="btn" onclick="closeModal()">Cerrar</button></div>`);
}
/* Ventana de un afiliado (id '' = nuevo) */
function apSocioModal(id){
  const s=id?apSocio(id):apSocioNorm({alta:apHoy()});if(!s)return;
  openModal(`<div class="mtitle">${id?'✏️ Afiliado':'➕ Nuevo afiliado'}<button class="mclose" onclick="closeModal()" aria-label="Cerrar">✕</button></div>
    <div class="fr"><label for="so-n">Nombre y apellidos</label><input id="so-n" value="${esc(s.n)}" autofocus></div>
    <div class="fgrid g3"><div class="fr"><label for="so-dni">DNI / NIE</label><input id="so-dni" value="${esc(s.dni)}"></div>
      <div class="fr"><label for="so-num">Nº de afiliado</label><input id="so-num" value="${esc(s.num)}"></div>
      <div class="fr"><label for="so-pago">Paga la cuota</label><select id="so-pago">${Object.entries(AP_PAGOS).map(([k,v])=>`<option value="${k}"${s.pago===k?' selected':''}>${k==='nom'?'Descontada en nómina':k==='ban'?'Por el banco (transferencia o recibo)':'No paga cuota'}</option>`).join('')}</select></div></div>
    <div class="fgrid"><div class="fr"><label for="so-alta">Fecha de alta</label><input id="so-alta" type="date" value="${esc(s.alta)}"></div>
      <div class="fr"><label for="so-baja">Fecha de baja</label><input id="so-baja" type="date" value="${esc(s.baja)}"><div class="hint">Vacía mientras siga de alta.</div></div></div>
    <div class="fgrid"><div class="fr"><label for="so-email">Correo</label><input id="so-email" type="email" value="${esc(s.email)}"></div>
      <div class="fr"><label for="so-tel">Teléfono</label><input id="so-tel" value="${esc(s.tel)}"></div></div>
    <div class="fr"><label for="so-iban">IBAN desde el que paga (si paga por el banco)</label><input id="so-iban" value="${esc(s.iban?apIbanFmt(s.iban):'')}" placeholder="ES00 0000 0000 0000 0000 0000"><div class="hint">Con él la app reconoce sus transferencias aunque no lleven su nombre.</div></div>
    <div class="fr"><label for="so-obs">Observaciones</label><input id="so-obs" value="${esc(s.obs)}"></div>
    <div class="factions">${id?`<button class="btn bd-btn izq" onclick="apSocioBorrar('${esc(id)}')" title="Quitarlo de la lista (si se ha dado de baja, mejor pon la fecha de baja)">🗑 Borrar</button>`:''}<button class="btn" onclick="closeModal()">Cancelar</button><button class="btn bp-btn" id="so-ok" onclick="apSocioGuardar('${esc(id)}')">Guardar</button></div>`);
}
function apSocioGuardar(id){
  const g=k=>document.getElementById('so-'+k).value;
  const s=apSocioNorm({id:id||apIdUnico('so'),n:g('n'),dni:g('dni'),num:g('num'),alta:g('alta'),baja:g('baja'),pago:g('pago'),iban:apIban(g('iban'))||g('iban').replace(/\s/g,''),email:g('email'),tel:g('tel'),obs:g('obs')});
  if(!s.n){toast('Escribe el nombre y los apellidos',false);return;}
  if(s.baja&&s.alta&&s.baja<s.alta){toast('La fecha de baja es anterior a la de alta',false);return;}
  if(s.iban&&!/^ES\d{22}$/.test(s.iban)){toast('El IBAN no parece completo: ES y 22 números',false);return;}
  const otro=S.socios.find(x=>x.id!==s.id&&apSocioIgual(x,s));
  if(otro&&!AF_REP){AF_REP=1;toast('⚠ Ya hay un afiliado '+(s.dni&&otro.dni===s.dni?'con ese DNI':'con ese nombre')+': '+otro.n+'. Pulsa «Guardar» otra vez si es otra persona.',false,7000);return;}
  AF_REP=0;
  const i=S.socios.findIndex(x=>x.id===s.id);if(i>=0)S.socios[i]=s;else S.socios.push(s);
  closeModal();stor();renderAfiliados();toast(i>=0?'✓ Guardado':'➕ '+s.n+' añadido al censo');
}
let AF_REP=0;
function apSocioBorrar(id){
  const s=apSocio(id);if(!s)return;
  apConfirm('🗑 Borrar del censo','Se quita a <b>'+esc(s.n)+'</b> de la lista. Si se ha dado de baja, es mejor poner su <b>fecha de baja</b>: así sigue contando en las cuotas de los meses en que estuvo de alta.','Borrar',()=>{S.socios=S.socios.filter(x=>x.id!==id);stor();renderAfiliados();toast('🗑 Borrado del censo');},true);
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
  const nombres={n:'nombre',ap:'apellidos',ap2:'2º apellido',dni:'DNI',num:'nº',alta:'alta',baja:'baja',email:'correo',tel:'teléfono',pago:'pago',iban:'IBAN',obs:'observaciones'};
  openModal(`<div class="mtitle">📥 Importar la lista de afiliados<button class="mclose" onclick="closeModal()" aria-label="Cerrar">✕</button></div>
    <p class="mtext">He leído <b>${N(p.lista.length)}</b> afiliados de «${esc(f.name)}» (columnas: ${esc(p.cols.map(k=>nombres[k]).join(', '))}).<br>
    <b>${N(nuevos.length)}</b> nuevos${ya.length?` · <b>${N(ya.length)}</b> ya estaban en el censo (mismo DNI o nombre): se completan solo los datos que les falten`:''}.</p>
    ${nuevos.length?`<table style="margin-top:10px"><thead><tr><th>Nombre</th><th>DNI</th><th>Alta</th><th>Baja</th><th>Pago</th></tr></thead><tbody>${nuevos.slice(0,8).map(s=>`<tr><td>${esc(s.n)}</td><td>${esc(s.dni)}</td><td>${s.alta?FD(s.alta):''}</td><td>${s.baja?FD(s.baja):''}</td><td>${AP_PAGOS[s.pago]}</td></tr>`).join('')}</tbody></table>${nuevos.length>8?`<p class="mut" style="font-size:12px">… y ${N(nuevos.length-8)} más.</p>`:''}`:''}
    ${p.cols.includes('alta')?'':'<p class="mtext" style="margin-top:8px">⚠ La lista no trae la fecha de alta: cuentan como de alta desde siempre (puedes ponerla luego en ✏️).</p>'}
    <div class="factions"><button class="btn" onclick="closeModal()">Cancelar</button><button class="btn bp-btn" id="af-imp-ok" onclick="apAfImportarOk()"${nuevos.length||ya.length?'':' disabled'}>✅ Añadir ${N(nuevos.length)}${ya.length?' y completar '+N(ya.length):''}</button></div>`);
}
function apAfImportarOk(){
  if(!AF_IMP)return;
  let comp=0;
  AF_IMP.ya.forEach(([e,s])=>{let c=0;['dni','num','alta','baja','email','tel','iban','obs'].forEach(k=>{if(!e[k]&&s[k]){e[k]=s[k];c=1;}});comp+=c;});
  AF_IMP.nuevos.forEach(s=>{s.id=apIdUnico('so');S.socios.push(s);});
  const n=AF_IMP.nuevos.length;AF_IMP=null;
  closeModal();AF.v='censo';stor();renderAfiliados();toast('📥 '+N(n)+' afiliados añadidos'+(comp?' · '+N(comp)+' completados':''));
}
function apAfCopiar(){
  const filas=[['Nº','Nombre','DNI','Alta','Baja','Pago','IBAN','Correo','Teléfono','Observaciones'].join('\t'),...apAfFiltrados().map(s=>[s.num,s.n,s.dni,FD(s.alta),FD(s.baja),AP_PAGOS[s.pago],s.iban,s.email,s.tel,s.obs].join('\t'))];
  apSrvCopiar(filas.join('\n'),'📋 Lista copiada: pégala en una hoja de cálculo');
}
function apAfImprimir(){
  const l=apAfFiltrados(),t=(S.org||'APLO')+(SRV.on&&SRV.sec?' '+apSecNombre(SRV.sec):'')+' · Censo de afiliados a '+FD(apHoy());
  apImprimirDoc(t,`<h1>${esc(t)}</h1><table><thead><tr><th>Nº</th><th>Nombre</th><th>DNI</th><th>Alta</th><th>Baja</th><th>Pago</th></tr></thead><tbody>${l.map(s=>`<tr><td>${esc(s.num)}</td><td>${esc(s.n)}</td><td>${esc(s.dni)}</td><td>${FD(s.alta)}</td><td>${FD(s.baja)}</td><td>${AP_PAGOS[s.pago]}</td></tr>`).join('')}</tbody></table><p>${N(l.length)} afiliados.</p>`);
}
/* ── Cuotas ── */
function apAfCuotasHTML(vista){
  const ys=apAfAnios(),y=AF.y,cu=S.cuotas,meses=Array.from({length:12},(_,i)=>y+'-'+String(i+1).padStart(2,'0'));
  const hoyYM=apHoy().slice(0,7);
  const filas=meses.map(ym=>({ym,e:apCuotaEsperada(ym),r:apCuotaRecibida(ym),fut:ym>hoyYM}));
  const tot=filas.filter(f=>!f.fut).reduce((a,f)=>({e:a.e+f.e.nom+f.e.ban,r:a.r+f.r.nom+f.r.ban+f.r.otr,en:a.en+f.e.nom,rn:a.rn+f.r.nom,eb:a.eb+f.e.ban,rb:a.rb+f.r.ban,ro:a.ro+f.r.otr}),{e:0,r:0,en:0,rn:0,eb:0,rb:0,ro:0});
  const eur=x=>E(x/100),dif=(r,e)=>`<td class="tn ${r-e<0?'neg':r-e>0?'pos':'mut'}">${r||e?ES((r-e)/100):'—'}</td>`;
  const fe=apFeloEsperada(y),fp=apFeloPagada(y),nf=apSociosFelo(y);
  const fyears=ys.slice(0,6);
  const lista=(k,unidad,tipo)=>cu[k].map((x,i)=>`<li><span>Desde <b>${tipo==='m'?mesLbl(x.desde):x.desde}</b>: ${E(x.imp)} ${unidad}</span><button class="ico-btn" title="Quitar" onclick="apCuotaQuitar('${k}',${i})">🗑</button></li>`).join('')||'<li class="mut">Sin importe todavía</li>';
  return`<div class="frow">${vista}<span class="sp"></span><div class="chips" role="group" aria-label="Año">${ys.map(a=>`<button class="chp${a===y?' on':''}" onclick="AF.y='${a}';renderAfiliados()">${a}</button>`).join('')}</div></div>
      <div class="kpi-grid">
        <div class="kpi"><div class="kpi-label">Cuotas esperadas ${y}${y===hoyYM.slice(0,4)?' (hasta hoy)':''}</div><div class="kpi-val">${eur(tot.e)}</div><div class="kpi-sub">${apCuotaMes(meses[0])==null&&apCuotaMes(meses[11])==null?'falta el importe de la cuota':'afiliados de alta × cuota de cada mes'}</div></div>
        <div class="kpi"><div class="kpi-label">Cuotas recibidas ${y}</div><div class="kpi-val pos" id="af-recibido">${eur(tot.r)}</div><div class="kpi-sub">partida «Cuotas de afiliados»</div></div>
        <div class="kpi${tot.r-tot.e<0?' warn':''}"><div class="kpi-label">Diferencia</div><div class="kpi-val ${tot.r-tot.e<0?'neg':'pos'}" id="af-dif">${ES((tot.r-tot.e)/100)}</div><div class="kpi-sub">${tot.r-tot.e<0?'falta por llegar':'recibido de más'}</div></div>
        <div class="kpi"><div class="kpi-label">FELO ${y}</div><div class="kpi-val" id="af-felo">${fe==null?'—':eur(fe)}</div><div class="kpi-sub">${fe==null?'falta la cuota de FELO':N(nf,2)+' afiliados × '+E(apCuotaFelo(y))+' · pagado '+eur(fp)}</div></div>
      </div>
      <div class="tbl-wrap"><div class="tbl-hd"><h3>Cuotas de afiliados mes a mes <span class="sub">· ${y}</span></h3></div>
      <table class="af-cuo"><thead><tr><th>Mes</th><th class="tn">Afiliados</th><th class="tn">Esperado nómina</th><th class="tn">Recibido nómina</th><th class="tn">Esperado banco</th><th class="tn">Recibido banco</th><th class="tn" title="Atrasos y otras cuotas">Otras</th><th class="tn">Diferencia</th></tr></thead>
      <tbody>${filas.map(f=>`<tr${f.fut?' class="mut"':''}><td>${mesLbl(f.ym)}</td><td class="tn">${N(f.e.n)}</td><td class="tn">${f.e.nom?eur(f.e.nom):'—'}</td><td class="tn">${f.r.nom?eur(f.r.nom):'—'}</td><td class="tn">${f.e.ban?eur(f.e.ban):'—'}</td><td class="tn">${f.r.ban?eur(f.r.ban):'—'}</td><td class="tn">${f.r.otr?eur(f.r.otr):''}</td>${f.fut?'<td></td>':dif(f.r.nom+f.r.ban+f.r.otr,f.e.nom+f.e.ban)}</tr>`).join('')}</tbody>
      <tfoot><tr><td>Total${y===hoyYM.slice(0,4)?' hasta hoy':''}</td><td></td><td class="tn">${eur(tot.en)}</td><td class="tn">${eur(tot.rn)}</td><td class="tn">${eur(tot.eb)}</td><td class="tn">${eur(tot.rb)}</td><td class="tn">${tot.ro?eur(tot.ro):''}</td>${dif(tot.r,tot.e)}</tr></tfoot></table></div>
    <div class="two af-dos"><div>
      <div class="tbl-wrap"><div class="tbl-hd"><h3>Cuota de FELO año a año</h3></div>
      <table><thead><tr><th>Año</th><th class="tn" title="${esc(AP_FCUENTA[cu.fcuenta])}">Afiliados</th><th class="tn">Cuota por afiliado</th><th class="tn">A pagar</th><th class="tn">Pagado</th><th class="tn">Diferencia</th></tr></thead>
      <tbody>${fyears.map(a=>{const e=apFeloEsperada(a),p=apFeloPagada(a);return`<tr><td>${a}</td><td class="tn">${N(apSociosFelo(a),2)}</td><td class="tn">${apCuotaFelo(a)==null?'—':E(apCuotaFelo(a))}</td><td class="tn">${e==null?'—':eur(e)}</td><td class="tn">${p?eur(p):'—'}</td>${e==null?'<td></td>':`<td class="tn ${p-e<0?'neg':p-e>0?'gold':'mut'}">${ES((p-e)/100)}</td>`}</tr>`;}).join('')}</tbody></table></div>
      <p class="mut" style="font-size:12px">Un afiliado cuenta en un mes si estuvo de alta algún día de ese mes. «Recibido» es lo clasificado en la partida «Cuotas de afiliados» (nómina: «Cuotas descontadas en nómina»; banco: «Cuotas pagadas directamente»). Lo pagado a FELO es el concepto «Cuota de la federación»: si se paga el año siguiente, la diferencia sale en el año del pago.</p>
    </div>
    <div class="card"><div class="tbl-hd"><h3>💶 Importe de las cuotas</h3></div><div class="card-bd">
      <div class="stitle" style="margin-top:0">Cuota de afiliado (€ al mes)</div>
      <ul class="af-cuotas">${lista('aplo','al mes','m')}</ul>
      <div class="af-add"><input id="cu-a-desde" type="month" value="${esc(hoyYM)}" aria-label="Desde el mes"><input id="cu-a-imp" inputmode="decimal" placeholder="€ al mes" aria-label="Cuota al mes"><button class="btn btn-sm" id="cu-a-ok" onclick="apCuotaAnadir('aplo')">➕ Añadir</button></div>
      <div class="stitle">Cuota de FELO (€ por afiliado y año)</div>
      <ul class="af-cuotas">${lista('felo','por afiliado y año','a')}</ul>
      <div class="af-add"><input id="cu-f-desde" inputmode="numeric" value="${esc(y)}" aria-label="Desde el año" style="max-width:90px"><input id="cu-f-imp" inputmode="decimal" placeholder="€ por afiliado" aria-label="Cuota de FELO por afiliado"><button class="btn btn-sm" id="cu-f-ok" onclick="apCuotaAnadir('felo')">➕ Añadir</button></div>
      <div class="fr" style="margin-top:12px"><label for="cu-fcuenta">Afiliados que cuentan para FELO</label><select id="cu-fcuenta" onchange="S.cuotas.fcuenta=this.value;stor();renderAfiliados()">${Object.entries(AP_FCUENTA).map(([k,v])=>`<option value="${k}"${cu.fcuenta===k?' selected':''}>${v}</option>`).join('')}</select></div>
      <label class="chk"><input type="checkbox" id="cu-desf"${cu.desf?' checked':''} onchange="S.cuotas.desf=this.checked?1:0;stor();renderAfiliados()"> <span><b>La empresa ingresa las cuotas de la nómina al mes siguiente</b><span class="hint">Así lo que llega en febrero cuenta como las cuotas de enero.</span></span></label>
      <p class="mut" style="font-size:12px">Si la cuota cambia, añade el importe nuevo «desde» el mes en que cambia: los meses anteriores siguen con el de antes.</p>
    </div></div></div>`;
}
const AP_FCUENTA={ini:'Los de alta el 1 de enero',fin:'Los de alta el 31 de diciembre',med:'La media del año (meses de alta ÷ 12)'};
function apCuotaAnadir(k){
  const a=k==='aplo',g=x=>document.getElementById('cu-'+(a?'a':'f')+'-'+x).value.trim();
  const desde=g('desde'),imp=apNumero(g('imp'));
  if(!(a?/^\d{4}-\d{2}$/:/^\d{4}$/).test(desde)){toast(a?'Elige el mes desde el que se paga esa cuota':'Escribe el año desde el que se paga (p. ej. 2026)',false);return;}
  if(imp==null||imp<0){toast('Escribe el importe, p. ej. 12,50',false);return;}
  S.cuotas[k]=S.cuotas[k].filter(x=>x.desde!==desde).concat([{desde,imp:r2(imp)}]).sort((x,y)=>x.desde<y.desde?-1:1);
  stor();renderAfiliados();toast('💶 Cuota '+(a?'de afiliado':'de FELO')+' guardada');
}
function apCuotaQuitar(k,i){S.cuotas[k].splice(i,1);stor();renderAfiliados();}
/* ── APLO entero (con servidor, quien ve varias secciones): afiliados de cada una ── */
async function apAfAploRellenar(){
  const el=document.getElementById('af-aplo');if(!el||!SRV.on||!SRV.listo||apSrvSecciones().length<2)return;
  let filas=null;try{filas=await apSrvPide('/rest/v1/datos?select=seccion,socios:datos->socios,cuotas:datos->cuotas');}catch(_){return;}
  if(!document.body.contains(el))return;
  const hoy=apHoy(),y=hoy.slice(0,4),porSec=new Map((filas||[]).map(f=>[f.seccion,f]));
  const rows=apSrvSecciones().map(sec=>{
    const f=sec.id===SRV.sec?{socios:S.socios,cuotas:S.cuotas}:porSec.get(sec.id)||{};
    const so=(Array.isArray(f.socios)?f.socios:[]).map(apSocioNorm),cu=apCuotasNorm(f.cuotas);
    const act=so.filter(s=>apSocioActivo(s,hoy)),felo=apFeloDe(so,cu,y);
    return{n:sec.n,act:act.length,nom:act.filter(s=>s.pago==='nom').length,ban:act.filter(s=>s.pago==='ban').length,felo};
  });
  const t=rows.reduce((a,r)=>({act:a.act+r.act,nom:a.nom+r.nom,ban:a.ban+r.ban,felo:a.felo+(r.felo||0)}),{act:0,nom:0,ban:0,felo:0});
  el.innerHTML=`<div class="tbl-wrap"><div class="tbl-hd"><h3>🏛️ APLO entero <span class="sub">· afiliados de las secciones que ves</span></h3></div>
    <table><thead><tr><th>Sección</th><th class="tn">De alta hoy</th><th class="tn">Por nómina</th><th class="tn">Por el banco</th><th class="tn">FELO ${y}</th></tr></thead>
    <tbody>${rows.map(r=>`<tr><td>${esc(r.n)}</td><td class="tn">${N(r.act)}</td><td class="tn">${N(r.nom)}</td><td class="tn">${N(r.ban)}</td><td class="tn">${r.felo==null?'—':E(r.felo/100)}</td></tr>`).join('')}</tbody>
    <tfoot><tr><td>Total APLO</td><td class="tn" id="af-aplo-tot">${N(t.act)}</td><td class="tn">${N(t.nom)}</td><td class="tn">${N(t.ban)}</td><td class="tn">${E(t.felo/100)}</td></tr></tfoot></table></div>`;
}
