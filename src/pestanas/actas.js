/* ACTAS: convocatorias, actas de asambleas y reuniones de la sección, sus acuerdos (con seguimiento) y el acta firmada.
   S.actas = [{id, tipo (AP_ACTA_TIPOS), num ('2026-01': por año, en orden), tit (título; vacío = el del tipo), f (fecha),
     h1 / h2 (hora de la 1ª y la 2ª convocatoria), conv (1 | 2: en cuál se celebró), hf (hora de fin), lugar,
     orden:[puntos del orden del día], pres (quién preside), secr (secretario/a), asis:[nombres de los asistentes],
     nasis (nº de asistentes, si no se ponen los nombres), des (desarrollo de la sesión),
     acu:[{id, t (texto), si, no, abs (votos; '' = no se votó), resp (responsable), plazo (fecha), est ('' pendiente · 'hecho')}],
     est ('conv' convocada · 'borr' borrador · 'apro' aprobada), fapro (fecha en que se aprobó), obs,
     arch:[{id, nom, tipo, tam, h, loc / a / srv / car (dónde está el archivo: como las facturas)}]}]
   Con servidor, la secretaría puede cambiar las actas aunque solo consulte las cuentas (src/nucleo/servidor.js). */
const AP_ACTA_TIPOS={ago:'Asamblea general ordinaria',age:'Asamblea general extraordinaria',jd:'Reunión de la junta directiva',
  sec:'Reunión de la sección',emp:'Reunión con la empresa',fed:'Reunión de FELO',otr:'Otra reunión'};
const AP_ACTA_EST={conv:'📢 Convocada',borr:'📝 Borrador',apro:'✅ Aprobada'};
let ACF={v:'actas',y:null,acu:'pend'};
let AC_ED=null;   // el acta que se está editando (copia)
function apActaNorm(a){
  a=a&&typeof a==='object'?a:{};
  const txt=x=>String(x==null?'':x),lista=x=>(Array.isArray(x)?x:String(x||'').split('\n')).map(t=>String(t).trim()).filter(Boolean);
  const vot=x=>x===''||x==null||isNaN(+x)?'':Math.max(0,Math.round(+x));
  return{id:txt(a.id),tipo:AP_ACTA_TIPOS[a.tipo]?a.tipo:'ago',num:txt(a.num),tit:txt(a.tit),f:txt(a.f),h1:txt(a.h1),h2:txt(a.h2),conv:a.conv==2?2:1,hf:txt(a.hf),
    lugar:txt(a.lugar),orden:lista(a.orden),pres:txt(a.pres),secr:txt(a.secr),asis:lista(a.asis),nasis:a.nasis===''||a.nasis==null?'':Math.max(0,+a.nasis||0),
    des:txt(a.des),acu:(Array.isArray(a.acu)?a.acu:[]).map((x,i,l)=>({id:txt(x.id)&&l.findIndex(z=>z.id===x.id)===i?txt(x.id):'ac'+i,t:txt(x.t).trim(),si:vot(x.si),no:vot(x.no),abs:vot(x.abs),resp:txt(x.resp),plazo:txt(x.plazo),est:x.est==='hecho'?'hecho':''})).filter(x=>x.t),
    est:AP_ACTA_EST[a.est]?a.est:'borr',fapro:txt(a.fapro),obs:txt(a.obs),arch:(Array.isArray(a.arch)?a.arch:[]).filter(x=>x&&x.id)};
}
function apActa(id){return S.actas.find(a=>a.id===id)||null;}
function apActaTit(a){return a.tit||AP_ACTA_TIPOS[a.tipo];}
function apActaNum(y){const nn=S.actas.filter(a=>a.num.startsWith(y+'-')).map(a=>+a.num.slice(5)||0);return y+'-'+String((nn.length?Math.max(...nn):0)+1).padStart(2,'0');}
function apActasAnios(){return[...new Set([apHoy().slice(0,4),...S.actas.map(a=>(a.f||'').slice(0,4)).filter(Boolean)])].sort().reverse();}
function apAcuerdosPend(){return S.actas.reduce((n,a)=>n+a.acu.filter(x=>x.est!=='hecho').length,0);}
/* Nombre de la organización para los documentos: «APLO · Sección de Trillo» */
function apOrgDoc(){return(S.org||'APLO')+(SRV.on&&SRV.sec?' · Sección de '+apSecNombre(SRV.sec):'');}
function apFechaLarga(iso){if(!iso)return'';const[y,m,d]=iso.split('-').map(Number);return new Date(y,m-1,d).toLocaleDateString('es-ES',{weekday:'long',day:'numeric',month:'long',year:'numeric'});}
function apFechaFirma(iso){if(!iso)return'';const[y,m,d]=iso.split('-').map(Number);return d+' de '+MESES[m-1].toLowerCase()+' de '+y;}
function renderActas(){
  const c=document.getElementById('content'),ys=apActasAnios();
  if(!ACF.y||!ys.includes(ACF.y))ACF.y=ys[0];
  const np=apAcuerdosPend();
  const vista=`<div class="chips" role="group" aria-label="Vista"><button class="chp${ACF.v==='actas'?' on':''}" id="ac-v-actas" onclick="ACF.v='actas';renderActas()">📜 Actas</button><button class="chp${ACF.v==='acu'?' on':''}" id="ac-v-acu" onclick="ACF.v='acu';renderActas()">✅ Acuerdos${np?' <b class="gold">'+N(np)+' pendientes</b>':''}</button></div>`;
  c.innerHTML=apBannerEjemplo()+apAvisoSoloVer('actas')+(ACF.v==='acu'?apAcuerdosHTML(vista):apActasHTML(vista,ys));
}
function apActasHTML(vista,ys){
  const y=ACF.y,l=S.actas.filter(a=>(a.f||'').startsWith(y)||(!a.f&&a.num.startsWith(y))).sort((a,b)=>(b.f+b.num).localeCompare(a.f+a.num));
  const hayLibro=l.some(a=>a.est!=='conv');
  return`<div class="frow">${vista}<div class="chips" role="group" aria-label="Año">${ys.map(a=>`<button class="chp${a===y?' on':''}" onclick="ACF.y='${a}';renderActas()">${a}</button>`).join('')}</div><span class="sp"></span>
      <button class="btn btn-sm bp-btn" id="ac-nueva" onclick="apActaModal('')">➕ Nueva convocatoria o acta</button>
      ${hayLibro?`<button class="btn btn-sm" onclick="apActasLibro('${y}')" title="Todas las actas de ${y}, una detrás de otra, para imprimir o guardar en PDF">📚 Libro de actas ${y}</button>`:''}</div>
    ${S.actas.length?'':`<div class="note">📜 Aquí se llevan las <b>actas</b> de las asambleas y reuniones de la sección. Empieza por la <b>convocatoria</b> (fecha, lugar y orden del día: la app te prepara el texto para enviarlo). Después, en la misma ficha, apunta quién asistió, lo que se habló y los <b>acuerdos</b> con sus votaciones; la app imprime el acta lista para firmar y lleva la cuenta de los acuerdos pendientes. Cuando esté firmada, adjunta el PDF o una foto.</div>`}
    ${l.length?`<div class="tbl-wrap"><table class="ac-tbl"><thead><tr><th>Nº</th><th>Fecha</th><th>Reunión</th><th>Estado</th><th class="tn">Acuerdos</th><th></th></tr></thead><tbody>${l.map(a=>{
      const pend=a.acu.filter(x=>x.est!=='hecho').length;
      return`<tr><td class="mono">${esc(a.num)}</td><td>${a.f?FD(a.f):'<span class="mut">sin fecha</span>'}</td><td><b>${esc(apActaTit(a))}</b>${a.lugar?`<div class="mut" style="font-size:12px">${esc(a.lugar)}</div>`:''}</td>
        <td><span class="badge ${a.est==='apro'?'bp':a.est==='conv'?'bw':'bz'}">${AP_ACTA_EST[a.est]}</span>${a.arch.length?' <span title="Acta firmada adjunta">📎</span>':''}</td>
        <td class="tn">${a.acu.length?N(a.acu.length)+(pend?` <span class="gold" title="Pendientes">(${N(pend)} ⏳)</span>`:''):'<span class="mut">—</span>'}</td>
        <td style="white-space:nowrap"><button class="ico-btn" title="Abrir" aria-label="Abrir el acta ${esc(a.num)}" onclick="apActaModal('${esc(a.id)}')">✏️</button><button class="ico-btn" title="Copiar la convocatoria" onclick="apActaConvocatoria('${esc(a.id)}')">📢</button><button class="ico-btn" title="Imprimir el acta" onclick="apActaImprimir('${esc(a.id)}')">🖨️</button></td></tr>`;}).join('')}</tbody></table></div>`
      :S.actas.length?`<p class="mut">No hay actas en ${esc(y)}.</p>`:''}`;
}
function apAcuerdosHTML(vista){
  const filas=[];
  S.actas.forEach(a=>a.acu.forEach(x=>{if(ACF.acu==='pend'&&x.est==='hecho')return;filas.push({a,x});}));
  filas.sort((p,q)=>((p.x.plazo||'9999')+p.a.f).localeCompare((q.x.plazo||'9999')+q.a.f));
  const hoy=apHoy();
  return`<div class="frow">${vista}<select id="ac-acu-filtro" onchange="ACF.acu=this.value;renderActas()" aria-label="Qué acuerdos"><option value="pend"${ACF.acu==='pend'?' selected':''}>Pendientes</option><option value=""${ACF.acu!=='pend'?' selected':''}>Todos</option></select></div>
    ${filas.length?`<div class="tbl-wrap"><table><thead><tr><th>Hecho</th><th>Acuerdo</th><th>Responsable</th><th>Plazo</th><th>Acta</th></tr></thead><tbody>${filas.map(({a,x})=>`<tr>
      <td><input type="checkbox" aria-label="Hecho" ${x.est==='hecho'?'checked':''} onchange="apAcuerdoHecho('${esc(a.id)}','${esc(x.id)}',this.checked)"></td>
      <td${x.est==='hecho'?' class="mut"':''}>${esc(x.t)}</td><td>${esc(x.resp)}</td>
      <td class="${x.est!=='hecho'&&x.plazo&&x.plazo<hoy?'neg':''}">${x.plazo?FD(x.plazo):''}</td>
      <td><button class="lnk" onclick="apActaModal('${esc(a.id)}')">${esc(a.num)}</button> <span class="mut">${a.f?FD(a.f):''} · ${esc(apActaTit(a))}</span></td></tr>`).join('')}</tbody></table></div>`
      :`<p class="mut">${ACF.acu==='pend'?'No hay acuerdos pendientes.':'Todavía no hay acuerdos: se apuntan en cada acta.'}</p>`}`;
}
function apAcuerdoHecho(aid,xid,si){const a=apActa(aid),x=a&&a.acu.find(z=>z.id===xid);if(!x)return;x.est=si?'hecho':'';stor();renderActas();}
/* ── Ficha de un acta ── */
function apActaModal(id){
  const a=id?apActa(id):null;
  if(id&&!a)return;
  AC_NUM_AUTO=a?'':apActaNum(apHoy().slice(0,4));
  AC_ED=a?JSON.parse(JSON.stringify(a)):apActaNorm({id:'',tipo:'ago',num:AC_NUM_AUTO,f:'',est:'conv',pres:S.cargos.pres,secr:S.cargos.secr,lugar:''});
  apActaPintar();
}
function apActaPintar(){
  const a=AC_ED,tipos=Object.entries(AP_ACTA_TIPOS).map(([k,v])=>`<option value="${k}"${a.tipo===k?' selected':''}>${v}</option>`).join('');
  const nAct=a.f?apSociosEn(a.f).length:apSociosEn(apHoy()).length;
  openModal(`<div class="mtitle">📜 ${a.id?'Acta '+esc(a.num):'Nueva convocatoria o acta'}<button class="mclose" onclick="closeModal()" aria-label="Cerrar">✕</button></div>
    <div class="fgrid g3"><div class="fr"><label for="ac-tipo">Reunión</label><select id="ac-tipo">${tipos}</select></div>
      <div class="fr"><label for="ac-num">Nº de acta</label><input id="ac-num" value="${esc(a.num)}"></div>
      <div class="fr"><label for="ac-est">Estado</label><select id="ac-est" onchange="document.getElementById('ac-fapro-fr').hidden=this.value!=='apro'">${Object.entries(AP_ACTA_EST).map(([k,v])=>`<option value="${k}"${a.est===k?' selected':''}>${v}</option>`).join('')}</select></div></div>
    <div class="fr"><label for="ac-tit">Título (si no, el de la reunión)</label><input id="ac-tit" value="${esc(a.tit)}" placeholder="${esc(AP_ACTA_TIPOS[a.tipo])}"></div>
    <div class="fgrid ac-horas"><div class="fr"><label for="ac-f">Fecha</label><input id="ac-f" type="date" value="${esc(a.f)}" onchange="apActaFechaCambia(this.value)"></div>
      <div class="fr"><label for="ac-h1">1ª convocatoria</label><input id="ac-h1" type="time" value="${esc(a.h1)}"></div>
      <div class="fr"><label for="ac-h2">2ª convocatoria</label><input id="ac-h2" type="time" value="${esc(a.h2)}"></div>
      <div class="fr"><label for="ac-hf">Hora de fin</label><input id="ac-hf" type="time" value="${esc(a.hf)}"></div></div>
    <div class="fr"><label for="ac-lugar">Lugar</label><input id="ac-lugar" value="${esc(a.lugar)}" placeholder="p. ej. Salón de actos"></div>
    <div class="fr"><label for="ac-orden">Orden del día <span class="mut">(un punto en cada línea)</span></label><textarea id="ac-orden" rows="5" placeholder="Lectura y aprobación, si procede, del acta anterior&#10;Estado de cuentas y aprobación del presupuesto&#10;Ruegos y preguntas">${esc(a.orden.join('\n'))}</textarea></div>
    <div class="stitle">Celebración</div>
    <div class="fgrid g3"><div class="fr"><label for="ac-conv">Se celebra en</label><select id="ac-conv"><option value="1"${a.conv!==2?' selected':''}>1ª convocatoria</option><option value="2"${a.conv===2?' selected':''}>2ª convocatoria</option></select></div>
      <div class="fr"><label for="ac-pres">Preside</label><input id="ac-pres" value="${esc(a.pres)}"></div>
      <div class="fr"><label for="ac-secr">Secretario/a</label><input id="ac-secr" value="${esc(a.secr)}"></div></div>
    <div class="fr"><label for="ac-asis">Asistentes <span class="mut">(uno en cada línea)</span></label><textarea id="ac-asis" rows="4" oninput="apActaContar()">${esc(a.asis.join('\n'))}</textarea>
      <div class="hint" id="ac-asis-n"></div>
      ${S.socios.length?`<details class="ac-censo"><summary>👥 Elegir del censo (${N(nAct)} de alta)</summary><div id="ac-censo-l">${apSociosEn(a.f||apHoy()).sort((x,y)=>x.n.localeCompare(y.n,'es')).map(s=>`<label class="chk"><input type="checkbox" value="${esc(s.n)}"${a.asis.includes(s.n)?' checked':''}> <span>${esc(s.n)}</span></label>`).join('')}</div><button class="btn btn-sm" id="ac-censo-ok" onclick="apActaDelCenso()">Poner los marcados como asistentes</button></details>`:''}</div>
    <div class="fr"><label for="ac-nasis">Nº de asistentes <span class="mut">(si no pones los nombres; con representados o votos delegados, el total)</span></label><input id="ac-nasis" inputmode="numeric" value="${esc(a.nasis)}" style="max-width:140px"></div>
    <div class="fr"><label for="ac-des">Desarrollo de la sesión</label><textarea id="ac-des" rows="7" placeholder="Lo que se trató en cada punto del orden del día">${esc(a.des)}</textarea></div>
    <div class="stitle">Acuerdos</div><div id="ac-acu">${apActaAcuHTML()}</div>
    <button class="btn btn-sm" id="ac-acu-mas" onclick="apActaAcuMas()">➕ Añadir un acuerdo</button>
    <div class="fr" id="ac-fapro-fr" style="margin-top:14px"${a.est==='apro'?'':' hidden'}><label for="ac-fapro">Aprobada el</label><input id="ac-fapro" type="date" value="${esc(a.fapro)}" style="max-width:200px"><div class="hint">Normalmente en la reunión siguiente.</div></div>
    <div class="stitle">Acta firmada</div><div id="ac-arch">${apActaArchHTML()}</div>
    <label class="btn btn-sm" style="margin-top:6px">📎 Adjuntar el acta firmada (PDF o foto)<input type="file" id="ac-file" accept="application/pdf,image/*" hidden onchange="apActaAdjuntar(this.files);this.value=''"></label>
    <div class="factions">${AC_ED.id?`<button class="btn bd-btn izq" onclick="apActaBorrar()">🗑 Borrar</button>`:''}
      <button class="btn" onclick="apActaLeerForm();apActaConvocatoria(null)" title="Texto para enviar a los convocados">📢 Convocatoria</button>
      <button class="btn" onclick="apActaLeerForm();apActaImprimir(null)">🖨️ Imprimir</button>
      <button class="btn" onclick="closeModal()">Cancelar</button><button class="btn bp-btn" id="ac-ok" onclick="apActaGuardar()">Guardar</button></div>`,'lg');
  apActaContar();
}
/* Al poner la fecha, el nº propuesto pasa al año de la reunión (si no se ha escrito otro) */
function apActaFechaCambia(f){
  const n=document.getElementById('ac-num');if(!n||!f||AC_ED.id)return;
  if(n.value===AC_NUM_AUTO&&!n.value.startsWith(f.slice(0,4)+'-')){AC_NUM_AUTO=apActaNum(f.slice(0,4));n.value=AC_NUM_AUTO;}
  apActaContar();
}
let AC_NUM_AUTO='';
function apActaContar(){
  const t=document.getElementById('ac-asis'),h=document.getElementById('ac-asis-n');if(!t||!h)return;
  const n=t.value.split('\n').filter(x=>x.trim()).length,f=(document.getElementById('ac-f')||{}).value||apHoy(),tot=apSociosEn(f).length;
  h.textContent=n?N(n)+' asistentes'+(tot?' de '+N(tot)+' afiliados de alta':''):'';
}
function apActaDelCenso(){
  const t=document.getElementById('ac-asis'),ya=t.value.split('\n').map(x=>x.trim()).filter(Boolean);
  const marc=[...document.querySelectorAll('#ac-censo-l input:checked')].map(i=>i.value);
  const quitar=new Set([...document.querySelectorAll('#ac-censo-l input:not(:checked)')].map(i=>i.value));
  t.value=[...ya.filter(n=>!quitar.has(n)),...marc.filter(n=>!ya.includes(n))].join('\n');
  apActaContar();
}
function apActaAcuHTML(){
  const l=AC_ED.acu;
  if(!l.length)return'<p class="mut" style="font-size:12.5px">Sin acuerdos todavía.</p>';
  return l.map((x,i)=>`<div class="ac-acu" data-id="${esc(x.id)}"><div class="ac-acu-n">${i+1}.</div><div class="ac-acu-c">
    <textarea class="ac-t" rows="2" aria-label="Acuerdo ${i+1}" placeholder="Qué se acuerda">${esc(x.t)}</textarea>
    <div class="ac-acu-f"><label>A favor <input class="ac-si" inputmode="numeric" value="${esc(x.si)}"></label><label>En contra <input class="ac-no" inputmode="numeric" value="${esc(x.no)}"></label><label>Abst. <input class="ac-abs" inputmode="numeric" value="${esc(x.abs)}"></label>
      <label>Responsable <input class="ac-resp" value="${esc(x.resp)}"></label><label>Plazo <input class="ac-plazo" type="date" value="${esc(x.plazo)}"></label>
      <label class="ac-hecho"><input type="checkbox" class="ac-est"${x.est==='hecho'?' checked':''}> Hecho</label>
      <button class="ico-btn" title="Quitar este acuerdo" onclick="apActaAcuQuitar('${esc(x.id)}')">🗑</button></div></div></div>`).join('');
}
function apActaAcuLeer(){
  return[...document.querySelectorAll('#ac-acu .ac-acu')].map(el=>{const q=c=>el.querySelector(c);
    return{id:el.dataset.id,t:q('.ac-t').value.trim(),si:q('.ac-si').value.trim(),no:q('.ac-no').value.trim(),abs:q('.ac-abs').value.trim(),resp:q('.ac-resp').value.trim(),plazo:q('.ac-plazo').value,est:q('.ac-est').checked?'hecho':''};});
}
function apActaAcuMas(){
  AC_ED.acu=apActaAcuLeer();AC_ED.acu.push({id:apIdUnico('ac'),t:'',si:'',no:'',abs:'',resp:'',plazo:'',est:''});
  document.getElementById('ac-acu').innerHTML=apActaAcuHTML();
  const ts=document.querySelectorAll('#ac-acu .ac-t');if(ts.length)ts[ts.length-1].focus();
}
function apActaAcuQuitar(id){AC_ED.acu=apActaAcuLeer().filter(x=>x.id!==id);document.getElementById('ac-acu').innerHTML=apActaAcuHTML();}
/* Lo escrito en la ventana → AC_ED (sin guardar) */
function apActaLeerForm(){
  const g=k=>{const e=document.getElementById('ac-'+k);return e?e.value:'';};
  const acu=apActaAcuLeer().map(x=>({...x,t:x.t||''}));
  AC_ED=apActaNorm({...AC_ED,tipo:g('tipo'),num:g('num').trim(),tit:g('tit').trim(),f:g('f'),h1:g('h1'),h2:g('h2'),hf:g('hf'),lugar:g('lugar').trim(),
    orden:g('orden'),conv:+g('conv'),pres:g('pres').trim(),secr:g('secr').trim(),asis:g('asis'),nasis:g('nasis').trim(),des:g('des'),acu,est:g('est'),fapro:g('fapro')});
  return AC_ED;
}
function apActaGuardar(){
  const a=apActaLeerForm();
  if(!a.f&&a.est!=='conv'){toast('Pon la fecha de la reunión',false);return;}
  if(!a.num||(!a.id&&a.num===AC_NUM_AUTO&&a.f&&!a.num.startsWith(a.f.slice(0,4)+'-')))a.num=apActaNum((a.f||apHoy()).slice(0,4));
  if(S.actas.some(x=>x.id!==a.id&&x.num===a.num)){toast('Ya hay un acta con el nº '+a.num,false);return;}
  if(a.est==='apro'&&!a.fapro)a.fapro=apHoy();
  if(!a.id){a.id=apIdUnico('acta');S.actas.push(a);}else{const i=S.actas.findIndex(x=>x.id===a.id);if(i>=0)S.actas[i]=a;else S.actas.push(a);}
  if(a.f)ACF.y=a.f.slice(0,4);
  if(a.pres&&!S.cargos.pres)S.cargos.pres=a.pres;
  if(a.secr&&!S.cargos.secr)S.cargos.secr=a.secr;
  AC_ED=null;closeModal();stor();renderActas();toast('📜 Acta '+a.num+' guardada');
}
function apActaBorrar(){
  const a=apActa(AC_ED&&AC_ED.id);if(!a)return;
  apConfirm('🗑 Borrar el acta','Se borra el acta <b>'+esc(a.num)+'</b> ('+esc(apActaTit(a))+'). Puedes recuperarla con ↩️ Deshacer hasta que guardes.','Borrar',()=>{S.actas=S.actas.filter(x=>x.id!==a.id);AC_ED=null;stor();renderActas();toast('🗑 Acta borrada');},true);
}
/* ── Acta firmada: el archivo se guarda como el de las facturas (servidor, claude.ai o este navegador) y en la carpeta ── */
function apActaArchHTML(){
  const l=AC_ED.arch;
  if(!l.length)return'<p class="mut" style="font-size:12.5px">Cuando el acta esté firmada, adjunta aquí el PDF o una foto.</p>';
  return'<ul class="ac-arch">'+l.map(x=>`<li>${x.tipo==='application/pdf'?'📄':'🖼️'} <span>${esc(x.nom)}</span> <span class="mut">${N(x.tam/1024)} KB</span>
    <button class="btn btn-sm" onclick="apActaArchVer('${esc(x.id)}')">👁 Ver</button><button class="btn btn-sm" onclick="apActaArchBajar('${esc(x.id)}')">⬇️</button><button class="ico-btn" title="Quitar" onclick="apActaArchQuitar('${esc(x.id)}')">🗑</button></li>`).join('')+'</ul>';
}
async function apActaAdjuntar(files){
  if(!files||!files.length||!AC_ED)return;
  apActaLeerForm();
  for(const f of[...files]){
    const tipo=apDocTipo(f);if(!tipo){toast(f.name+': solo PDF o fotos',false);continue;}
    const buf=await f.arrayBuffer(),h=await apHuella(buf);
    if(AC_ED.arch.some(x=>x.h===h)){toast('Ese archivo ya está adjunto',false);continue;}
    const o={id:apIdUnico('ar'),nom:f.name,tipo,tam:f.size,h};
    try{await apArchGuardar(o,buf,'actas',AC_ED);}catch(e){toast('⚠ No se pudo guardar el archivo: '+e.message,false);continue;}
    AC_ED.arch.push(o);
  }
  const el=document.getElementById('ac-arch');if(el)el.innerHTML=apActaArchHTML();
  toast('📎 Adjunto: pulsa «Guardar» para que quede en el acta');
}
function apActaArchQuitar(id){apActaLeerForm();AC_ED.arch=AC_ED.arch.filter(x=>x.id!==id);document.getElementById('ac-arch').innerHTML=apActaArchHTML();}
async function apActaArchBajar(id){
  const x=AC_ED&&AC_ED.arch.find(z=>z.id===id);if(!x)return;
  const b=await apArchLeer(x);if(!b){toast('El archivo no está en este navegador',false);return;}
  apDescargar(x.nom,b);
}
async function apActaArchVer(id){
  const x=AC_ED&&AC_ED.arch.find(z=>z.id===id);if(!x)return;
  apActaLeerForm();const vuelta=AC_ED;
  openModal(`<div class="mtitle">📄 ${esc(x.nom)}<button class="mclose" onclick="AC_ED=AC_ED_V;apActaPintar()" aria-label="Volver">✕</button></div><div id="ac-vista" class="doc-vista">⏳ Abriendo…</div>
    <div class="factions"><button class="btn" onclick="AC_ED=AC_ED_V;apActaPintar()">← Volver al acta</button></div>`,'lg');
  AC_ED_V=vuelta;
  apDocPintar({...x,num:'',loc:x.loc,a:x.a,srv:x.srv},document.getElementById('ac-vista'),900);
}
let AC_ED_V=null;
/* Guardar y leer un archivo suelto (acta firmada): o = {id, nom, tipo, tam, h}. dir = carpeta en el servidor */
async function apArchGuardar(o,buf,dir,acta){
  let ok=false;
  if(SRV.on&&SRV.listo){try{o.srv=SRV.sec+'/'+dir+'/'+o.h+'.'+apDocExt(o);await apSrvSubirRuta(o.srv,buf,o.tipo);ok=true;}catch(e){delete o.srv;console.warn('Servidor:',e&&e.message);}}
  const as=SRV.on?null:await apAssets();
  if(as){try{const r=await as.upload(new Blob([buf],{type:o.tipo}),{type:o.tipo});o.a=r.id;ok=true;}catch(e){console.warn('claude.ai:',e&&e.code);}}
  try{await apIdb('readwrite',st=>st.put({t:o.tipo,b:buf.slice(0)},o.id));o.loc=1;ok=true;}catch(e){if(!ok)throw e;}
  if(AP_CAR.ok&&acta){
    const ruta='Actas/'+((acta.f||apHoy()).slice(0,4))+'/'+(acta.num+' '+apActaTit(acta)).replace(/[\\/:*?"<>|]+/g,'').slice(0,90)+' ('+o.h.slice(0,6)+').'+apDocExt(o);
    try{await apCarEscribir(ruta,buf.slice(0));o.car=ruta;}catch(e){console.warn('Carpeta:',e);}
  }
}
async function apArchLeer(o){
  const b=await apDocArchivoGuardado(o);if(b)return b;
  if(o.car&&AP_CAR.ok){try{const f=await apCarLeer(o.car);return new Blob([await f.arrayBuffer()],{type:o.tipo});}catch(_){}}
  return null;
}
/* ── Convocatoria (texto para enviar) ── */
function apActaConvocatoriaTxt(a){
  const asam=a.tipo==='ago'||a.tipo==='age',quien=asam?'todos los afiliados y afiliadas de '+apOrgDoc():a.tipo==='jd'?'los miembros de la junta directiva de '+apOrgDoc():'las personas convocadas';
  const cuando=a.f?apFechaLarga(a.f):'[fecha]',hor=a.h1?(a.h2?'a las '+a.h1+' horas en primera convocatoria y a las '+a.h2+' horas en segunda':'a las '+a.h1+' horas'):'a las [hora]';
  return['CONVOCATORIA · '+apActaTit(a).toUpperCase(),'',
    'Se convoca a '+quien+' a la '+apActaTit(a).toLowerCase()+' que se celebrará el '+cuando+', '+hor+', en '+(a.lugar||'[lugar]')+', con el siguiente',
    '','ORDEN DEL DÍA','',...(a.orden.length?a.orden.map((p,i)=>(i+1)+'. '+p):['1. [punto]']),'',
    (S.loc?S.loc+', ':'')+apFechaFirma(apHoy()),'','El/La Secretario/a',a.secr||S.cargos.secr||''].join('\n');
}
function apActaConvocatoria(id){
  const a=id?apActa(id):AC_ED;if(!a)return;
  const t=apActaConvocatoriaTxt(a),volver=!id;
  if(volver)AC_ED_V=AC_ED;
  openModal(`<div class="mtitle">📢 Convocatoria<button class="mclose" onclick="${volver?'AC_ED=AC_ED_V;apActaPintar()':'closeModal()'}" aria-label="Cerrar">✕</button></div>
    <p class="mtext">Cópiala y envíala por correo, WhatsApp o en el tablón. ${a.f?'':'<b>Falta la fecha.</b> '}${a.orden.length?'':'<b>Falta el orden del día.</b>'}</p>
    <textarea class="srv-copia" id="ac-conv-txt" readonly onfocus="this.select()" style="min-height:300px">${esc(t)}</textarea>
    <div class="factions"><button class="btn izq" onclick="apImprimirDoc('Convocatoria ${esc(a.num)}',apActaConvHtml(${volver?'AC_ED_V':'apActa(\''+esc(a.id)+'\')'}))">🖨️ Imprimir</button><button class="btn bp-btn" onclick="apSrvCopiar(document.getElementById('ac-conv-txt').value,'📋 Convocatoria copiada')">📋 Copiar</button>
      <button class="btn" onclick="${volver?'AC_ED=AC_ED_V;apActaPintar()':'closeModal()'}">${volver?'← Volver al acta':'Cerrar'}</button></div>`);
}
function apActaConvHtml(a){
  const t=apActaConvocatoriaTxt(a).split('\n');
  return`<h1>${esc(t[0])}</h1><h2>${esc(apOrgDoc())}</h2><div class="pre">${esc(t.slice(2).join('\n'))}</div>`;
}
/* ── El acta impresa ── */
function apActaHtml(a){
  const org=apOrgDoc(),n=a.asis.length||+a.nasis||0;
  const votos=x=>x.si!==''||x.no!==''||x.abs!==''?` <i>(votos a favor: ${x.si===''?0:x.si}; en contra: ${x.no===''?0:x.no}; abstenciones: ${x.abs===''?0:x.abs})</i>`:'';
  const hora=a.conv===2?a.h2:a.h1;
  return`${a.est==='borr'?'<p class="borr">BORRADOR</p>':''}<h1>ACTA Nº ${esc(a.num)}</h1><h2>${esc(apActaTit(a))} · ${esc(org)}</h2>
    <p>En ${esc(a.lugar||'…')}, siendo las ${esc(hora||'…')} horas del ${esc(a.f?apFechaLarga(a.f):'…')}, se reúne${a.tipo==='ago'||a.tipo==='age'?', en '+(a.conv===2?'segunda':'primera')+' convocatoria,':''} la ${esc(apActaTit(a).toLowerCase())} de ${esc(org)}${n?', con la asistencia de '+N(n)+(n===1?' persona':' personas'):''}, bajo la presidencia de ${esc(a.pres||'…')} y actuando como secretario/a ${esc(a.secr||'…')}, para tratar el siguiente orden del día:</p>
    <ol>${a.orden.map(p=>`<li>${esc(p)}</li>`).join('')}</ol>
    ${a.asis.length?`<h3>Asistentes (${N(a.asis.length)})</h3><p>${a.asis.map(esc).join(', ')}.</p>`:''}
    ${a.des?`<h3>Desarrollo de la sesión</h3><div class="pre">${esc(a.des)}</div>`:''}
    ${a.acu.length?`<h3>Acuerdos</h3><ol>${a.acu.map(x=>`<li>${esc(x.t)}${votos(x)}${x.resp||x.plazo?`<br><small>Responsable: ${esc(x.resp||'—')}${x.plazo?' · plazo: '+FD(x.plazo):''}</small>`:''}</li>`).join('')}</ol>`:''}
    <p>Y no habiendo más asuntos que tratar, se levanta la sesión${a.hf?' a las '+esc(a.hf)+' horas':''}, de lo que, como secretario/a, doy fe con el visto bueno de la presidencia.</p>
    ${a.est==='apro'&&a.fapro?`<p><small>Acta aprobada el ${FD(a.fapro)}.</small></p>`:''}
    <div class="firmas"><div>Vº Bº<br>La presidencia<br><br><br><br>Fdo.: ${esc(a.pres||'')}</div><div>El/La secretario/a<br><br><br><br><br>Fdo.: ${esc(a.secr||'')}</div></div>`;
}
function apActaImprimir(id){const a=id?apActa(id):AC_ED;if(!a)return;apImprimirDoc('Acta '+a.num+' '+apActaTit(a),apActaHtml(a));}
function apActasLibro(y){
  const l=S.actas.filter(a=>a.est!=='conv'&&(a.f||'').startsWith(y)).sort((a,b)=>(a.f+a.num).localeCompare(b.f+b.num));
  if(!l.length)return;
  apImprimirDoc('Libro de actas '+y+' '+(S.org||'APLO'),`<h1>LIBRO DE ACTAS ${esc(y)}</h1><h2>${esc(apOrgDoc())}</h2><ul>${l.map(a=>`<li>${esc(a.num)} · ${FD(a.f)} · ${esc(apActaTit(a))}</li>`).join('')}</ul><div class="salto"></div>`+l.map(apActaHtml).join('<div class="salto"></div>'));
}
