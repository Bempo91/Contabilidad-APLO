/* CONTROL: cómo está cada año de cara a una comprobación de Hacienda. Contabilidad mínima, semáforo de los pagos, avisos,
   expediente del año (ZIP con el resumen, el libro y los justificantes), cierre y registro de cambios.
   Las reglas están en src/nucleo/control.js y el expediente en src/nucleo/expediente.js. */
let CTF={y:'',v:'p',log:40};   // año · qué pagos se ven ('p' pendientes, 'r', 'a', 'v', 't' todos) · líneas del registro
const AP_CTL_ICO={v:'🟢',a:'🟡',r:'🔴',n:'⚪'};
function renderControl(){
  const c=document.getElementById('content'),an=apAnios();
  if(!an.length){c.innerHTML=`<div class="note">Aquí verás si cada pago está justificado y podrás preparar el expediente de cada año. Primero, <button class="lnk" onclick="goTab('importar')">importa el extracto del banco</button>.</div>`;return;}
  if(!CTF.y||!an.includes(CTF.y))CTF.y=an[0];
  const y=CTF.y,x=apCtl(y),av=apCtlAvisos(y),mi=apCtlMinimo(y),ci=S.cierres[y],pc=x.tot?x.e.v/x.tot*100:100,ok=mi.filter(o=>o.ok).length;
  const ls=x.l.filter(l=>l.m.imp<0||l.c==='a').filter(l=>CTF.v==='t'?true:CTF.v==='p'?l.c==='r'||l.c==='a':l.c===CTF.v).reverse();
  const ch=(v,t,n)=>`<button class="chp${CTF.v===v?' on':''}" onclick="CTF.v='${v}';renderControl()">${t} (${N(n)})</button>`;
  const seg=k=>x.e[k]?`<span class="ctl-${k}" style="width:${x.e[k]/x.tot*100}%"></span>`:'';
  const acc=l=>{const m=l.m;if(ci)return'';
    return(l.ds.length?`<button class="btn btn-sm" onclick="apDocsDeMov('${m.id}')">📎 Ver</button>`:m.imp<0&&!m.nj?`<button class="btn btn-sm bp-btn" onclick="apDocAdjuntar('${m.id}')">📎 Adjuntar</button>`:'')+
      (l.c==='r'||(m.nj&&!m.njm)?`<button class="btn btn-sm" onclick="apCtlNoLleva('${m.id}')">No lleva…</button>`:'')+(!m.cat?`<button class="btn btn-sm" onclick="apEditMov('${m.id}')">Clasificar</button>`:'');};
  c.innerHTML=apBannerEjemplo()+`<div class="frow"><div class="chips" role="group" aria-label="Año">${an.map(a=>`<button class="chp${a===y?' on':''}" onclick="CTF.y='${a}';renderControl()">${S.cierres[a]?'🔒 ':''}${a}</button>`).join('')}</div><span class="sp"></span>
      <button class="btn bp-btn" id="ctl-exp" onclick="apExpediente('${y}')">📦 Expediente de ${y}</button>
      ${ci?`<button class="btn" id="ctl-abrir" onclick="apCtlReabrir('${y}')">🔓 Reabrir</button>`:`<button class="btn" id="ctl-cerrar" onclick="apCtlCerrar('${y}')">🔒 Cerrar ${y}</button>`}</div>
    ${ci?`<div class="note ok">🔒 <b>${y} está cerrado</b> desde el ${FD(ci.f)}${ci.q?' ('+esc(ci.q)+')':''}: sus movimientos y facturas no se pueden cambiar sin reabrirlo.${ci.fin!=null?' Saldo final: <b>'+E(ci.fin/100)+'</b>.':''}</div>`:''}
    <div class="card"><div class="card-bd"><div class="ctl-cab"><div><div class="kpi-label">Gasto de ${y} justificado</div><div class="kpi-val" id="ctl-pc">${P(pc)}</div></div>
      <div class="ctl-leg"><span>🟢 Justificado <b>${E(x.e.v/100)}</b></span><span>🟡 Por revisar <b>${E(x.e.a/100)}</b></span><span>🔴 Falta <b>${E(x.e.r/100)}</b></span></div></div>
      <div class="ctl-barra" role="img" aria-label="${P(pc)} justificado">${seg('v')}${seg('a')}${seg('r')}</div></div></div>
    <div class="card" id="ctl-min"><div class="tbl-hd"><h3>🧮 Contabilidad mínima de ${y}</h3><span class="sub">${N(ok)} de ${N(mi.length)}</span></div><div class="card-bd">
      ${mi.map(o=>`<div class="ctl-min" data-k="${o.k}"><span class="ctl-st">${o.ok?'✅':'⬜'}</span><div><b>${o.n}</b> <span class="${o.ok?'pos':'gold'}">· ${o.t}</span><small class="mut">${o.d}</small></div>${o.b?`<button class="btn btn-sm" onclick="${o.b[1]}">${o.b[0]}</button>`:''}</div>`).join('')}
      <p class="mut" style="font-size:12px;margin-top:10px">Pensado para una sección sin actividad económica ni empleados. Confírmalo una vez con la gestoría.</p>
      <input type="file" id="ctl-ext" accept=".pdf,.xlsx,.xls,.csv" multiple hidden onchange="const f=[...this.files];this.value='';apExtrAnadir(f,'${y}')"></div></div>
    ${av.length?`<div class="card" id="ctl-av"><div class="tbl-hd"><h3>⚠ Avisos</h3><span class="sub">${N(av.length)}</span></div><div class="card-bd">${av.map(a=>`<div class="ctl-min"><span class="ctl-st">${AP_CTL_ICO[a.c]}</span><div>${a.t}</div>${a.b?`<button class="btn btn-sm" onclick="${a.b[1]}">${a.b[0]}</button>`:''}</div>`).join('')}</div></div>`:''}
    <div class="tbl-wrap" id="ctl-lista"><div class="tbl-hd"><h3>🚦 Pagos</h3><div class="chips">${ch('p','Pendientes',x.t.r+x.t.a)}${ch('r','🔴',x.t.r)}${ch('a','🟡',x.t.a)}${ch('v','🟢',x.t.v)}</div></div>
      ${ls.length?`<table class="ctl-tbl"><thead><tr><th></th><th>Fecha</th><th>Pago</th><th class="tn">Importe</th><th>Por qué</th><th></th></tr></thead><tbody>${ls.map(l=>`<tr id="ctl-${l.m.id}"><td>${AP_CTL_ICO[l.c]}</td><td style="white-space:nowrap">${FD(l.m.f)}</td><td class="con">${esc(apDes(l.m))}<small class="mut">${esc(apCatLbl(l.m.cat))}${l.m.obs?' · 🖍️ '+esc(apObsUtil(l.m)):''}</small></td><td class="tn">${ES(l.m.imp)}</td><td>${esc(l.t)}</td><td class="acts-c">${acc(l)}</td></tr>`).join('')}</tbody></table>`
      :`<div class="card-bd">${CTF.v==='p'?'✓ No queda ningún pago pendiente en '+y+'.':'No hay pagos así en '+y+'.'}</div>`}</div>
    ${apLogHTML()}`;
}
function apLogHTML(){
  if(!S.log.length)return'';
  const l=S.log.slice(-CTF.log).reverse();
  return`<details class="tbl-wrap" id="ctl-log"${CTF.log>40?' open':''}><summary class="tbl-hd" style="cursor:pointer"><h3>🕓 Registro de cambios <span class="sub">· ${N(S.log.length)}</span></h3></summary><table class="ctl-tbl"><thead><tr><th>Cuándo</th>${SRV.on?'<th>Quién</th>':''}<th>Qué</th><th>Cambio</th></tr></thead><tbody>
    ${l.map(x=>`<tr><td style="white-space:nowrap">${esc(x.t)}</td>${SRV.on?`<td>${esc(x.q)}</td>`:''}<td>${esc(x.o)}</td><td>${x.c==='alta'?'Añadido':x.c==='baja'?'Quitado':esc(x.c)+(x.a||x.b?': '+(x.a?'«'+esc(x.a)+'» → ':'')+'«'+esc(x.b)+'»':'')}</td></tr>`).join('')}</tbody></table>
    ${S.log.length>l.length?`<div class="mas"><button class="btn" onclick="CTF.log+=200;renderControl()">Ver más</button></div>`:''}</details>`;
}
/* Escribe en el calendario fiscal (S.fisc) sin salir de aquí */
function apCtlMarca(y,k,e,nota){
  const o=(S.fisc[y]=S.fisc[y]||{})[k]=Object.assign({e:'',f:'',nota:''},S.fisc[y][k]);
  if(e!=null){o.e=e;o.f=e==='hecho'?apHoy():'';}if(nota!=null)o.nota=nota;
  if(!o.e&&!o.nota)delete S.fisc[y][k];
  stor();renderControl();
}
function apCtlBienes(y){
  const n=apFiscDe(y,'inv').nota||apFiscDe(String(+y-1),'inv').nota||'';
  openModal(`<div class="mtitle">🗃️ Bienes de la asociación al acabar ${esc(y)}<button class="mclose" onclick="closeModal()" aria-label="Cerrar">✕</button></div>
    <div class="fr"><label for="ctl-inv">Uno por línea: qué es, cuándo se compró y cuánto costó</label><textarea id="ctl-inv" rows="5" placeholder="Ordenador portátil · comprado el 12/03/2024 · 640,00 €">${esc(n)}</textarea></div>
    <div class="factions"><button class="btn izq" onclick="document.getElementById('ctl-inv').value='No hay bienes'">No hay bienes</button><button class="btn" onclick="closeModal()">Cancelar</button><button class="btn bp-btn" id="ctl-inv-ok" onclick="const v=document.getElementById('ctl-inv').value.trim().slice(0,2000);closeModal();apCtlMarca('${esc(y)}','inv',null,v)">Guardar</button></div>`);
}
/* «Este pago no lleva justificante»: siempre con un motivo */
function apCtlNoLleva(id){
  const m=apMov(id);if(!m)return;
  openModal(`<div class="mtitle">Este pago no lleva justificante<button class="mclose" onclick="closeModal()" aria-label="Cerrar">✕</button></div>
    <p class="mtext">${apMovCorto(m)}</p><div class="fr" style="margin-top:10px"><label for="ctl-njm">¿Por qué?</label><input id="ctl-njm" list="ctl-njl" value="${esc(m.njm||'')}" placeholder="p. ej. Ya lo justifica otro documento" autofocus>${apNjLista()}
      <div class="hint">Queda escrito en el libro del año. Si la factura se ha perdido, mejor pide un duplicado.</div></div>
    <div class="factions"><button class="btn" onclick="closeModal()">Cancelar</button><button class="btn bp-btn" id="ctl-nj-ok" onclick="apCtlNoLlevaOk('${m.id}')">Guardar</button></div>`,'sm');
}
function apNjLista(){return'<datalist id="ctl-njl">'+['Ya lo justifica otro documento','Lo justifica el recibo del banco','Aportación acordada en asamblea (ver acta)','Devolución de un ingreso','Se pidió duplicado y no lo han enviado'].map(t=>'<option value="'+t+'">').join('')+'</datalist>';}
function apCtlNoLlevaOk(id){
  const m=apMov(id),v=document.getElementById('ctl-njm').value.trim().slice(0,140);if(!m)return;
  if(v.length<4){toast('Escribe el motivo',false);return;}
  m.nj=1;m.njm=v;closeModal();stor();goTab(TAB);toast('✓ Apuntado');
}
function apCtlCerrar(y){
  const x=apCtl(y),av=apCtlAvisos(y),d=apCierreDatos(y),pend=x.t.r+x.t.a,ult=y===apHoy().slice(0,4);
  apConfirm('🔒 Cerrar '+y,`Al cerrarlo, sus <b>${N(d.n)}</b> movimientos y <b>${N(d.docs)}</b> documentos quedan fijos: nadie puede cambiarlos sin reabrir el año y dar un motivo. Hazlo cuando la asamblea apruebe las cuentas.
    <div class="tbl-wrap" style="margin-top:12px"><table>${[['Saldo inicial',d.ini],['+ Entra',d.ent],['− Sale',d.sal],['= Saldo final',d.fin]].map(([a,b])=>`<tr><td>${a}</td><td class="tn">${b==null?'—':E(b/100)}</td></tr>`).join('')}</table></div>
    ${ult?'<p class="gold" style="margin-top:8px">⚠ '+esc(y)+' no ha terminado: si importas más movimientos de este año, tendrás que reabrirlo.</p>':''}${pend||av.length?'<p class="gold" style="margin-top:8px">⚠ Quedan '+N(pend)+' pagos pendientes y '+N(av.length)+' avisos. Puedes cerrarlo así, pero mejor resuélvelos antes.</p>':''}`,
    'Cerrar '+y,()=>{apCerrarAnio(y);renderControl();toast('🔒 '+y+' cerrado. Pulsa 💾 Guardar para tener tu copia');});
}
function apCtlReabrir(y){
  openModal(`<div class="mtitle">🔓 Reabrir ${esc(y)}<button class="mclose" onclick="closeModal()" aria-label="Cerrar">✕</button></div>
    <div class="fr"><label for="ctl-mot">Motivo (queda en el registro de cambios)</label><input id="ctl-mot" placeholder="p. ej. Ha llegado una factura que faltaba" autofocus></div>
    <div class="factions"><button class="btn" onclick="closeModal()">Cancelar</button><button class="btn bp-btn" id="ctl-mot-ok" onclick="const v=document.getElementById('ctl-mot').value.trim().slice(0,200);if(v.length<4){toast('Escribe el motivo',false);return;}closeModal();apReabrirAnio('${esc(y)}',v);renderControl();toast('🔓 ${esc(y)} reabierto')">Reabrir</button></div>`,'sm');
}
/* ── Extractos del banco ── */
function apExtrElegir(){const i=document.getElementById('ctl-ext');if(i)i.click();}
async function apExtrGuardar(file,anios){
  const buf=await file.arrayBuffer(),h=await apHuella(buf),ya=S.extr.find(x=>x.h===h);
  if(ya){
    const n=ya.y.length;ya.y=[...new Set([...ya.y,...anios])].sort();
    if(await apArchLeer(ya))return ya.y.length>n;
    await apArchGuardar(ya,buf,'extractos',null);return true;   // estaba en la lista, pero su archivo no estaba en este ordenador
  }
  const ext=(file.name.match(/\.([a-z0-9]+)$/i)||['','pdf'])[1].toLowerCase();
  const o={id:apIdUnico('ex'),nom:String(file.name).slice(0,120),tipo:ext==='pdf'?'application/pdf':file.type||'application/octet-stream',tam:buf.byteLength,h,y:anios.slice().sort()};
  if(ext!=='pdf')o.ext=ext;
  await apArchGuardar(o,buf,'extractos',null);
  if(AP_CAR.ok){const r='Extractos/'+o.y.filter((_,i,l)=>i===0||i===l.length-1).join('-')+' '+apNomArchivo(o.nom).replace(/(\.[a-z0-9]+)?$/i,' ('+h.slice(0,6)+')$1');try{await apCarEscribir(r,buf.slice(0));o.car=r;}catch(e){console.warn('Carpeta:',e);}}
  S.extr.push(o);return true;
}
async function apExtrAnadir(files,y){
  let n=0;for(const f of files){try{
    const l=S.lotes.find(l=>l.arch===f.name&&l.desde.slice(0,4)<=y&&l.hasta.slice(0,4)>=y),ys=l?apAnios().filter(a=>a>=l.desde.slice(0,4)&&a<=l.hasta.slice(0,4)):[y];   // si es el de una importación, sirve para todos sus años
    if(await apExtrGuardar(f,ys))n++;}catch(e){toast('⚠ '+f.name+': '+(e.message||e),false,6000);}}
  if(n){stor();toast('📄 Extracto guardado');}if(TAB==='control')renderControl();
}
