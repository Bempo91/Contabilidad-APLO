/* HOJAS DE GASTOS: se rellena en la app la «Hoja de justificación de gastos» de APLO, se le anexan los tickets y facturas,
   sale en UN solo PDF (src/nucleo/pdf_crear.js) y se envía a firmar por correo. Cuando vuelve firmada, se adjunta: pasa a
   📎 Facturas (como hoja de gastos, con el mismo número) y se asocia a su pago.
   S.hojas = [{id, num (nº de referencia: el de justificante, «2026-015», reservado desde que se crea), f (fecha en que se
     firma), nom (quién la presenta), email, iban (dónde se le paga: no sale en la hoja, sirve para encontrar el pago),
     de, a, sal, lle (viaje y fechas), obj (objeto del gasto), km, eurkm, imp:{tax,man,hos,var} (euros escritos a mano; ''
     = lo que suman sus tickets), obs, loc (dónde se firma),
     anex:[{id, nom, tipo, tam, h, lin (tax|man|hos|var|loc), imp (céntimos), txt, loc / a / srv (dónde está el archivo)}],
     ruta (los km calculados con el mapa: {de, a (sitios: {n, pob, la, lo}), iv (1 = ida y vuelta), m (metros, solo ida), s (segundos)}
     o null; src/nucleo/rutas.js), env (fecha en que se envió a firmar), doc (id de su documento en S.docs cuando ya está firmada), alta}]
   S.hgc = {nom (nombre largo de la asociación), cab (direcciones de la cabecera, una por línea), km (€/km de la última)}
   Las direcciones no van en el código (el repositorio es público): las escribe el usuario una vez. */
const AP_HG_LIN=[['tax','Transportes varios (Taxis)'],['man','Manutenciones básicas'],['hos','Hospedaje'],['var','Varios']];
const AP_HG_TXT={loc:'Locomoción (gasolina, si se pide)',tax:'Transporte, taxi, tren, peaje o aparcamiento',man:'Comida',hos:'Hotel',var:'Varios'};
const AP_KM_EXENTO=0.26;   // €/km que no pagan IRPF (Orden HFP/792/2023, desde el 17-7-2023)
let HG_ED=null,HGF={y:''},HG_PDF=null;   // HG_ED: la hoja que se está rellenando (copia) · HG_PDF: el PDF ya preparado para enviar
function apHgNorm(h){
  h=h&&typeof h==='object'?h:{};const t=x=>String(x==null?'':x),i=h.imp&&typeof h.imp==='object'?h.imp:{};
  const eu=x=>x===''||x==null||!isFinite(+x)?'':r2(Math.abs(+x));
  return{id:t(h.id),num:t(h.num),f:t(h.f),nom:t(h.nom),email:t(h.email),iban:t(h.iban),de:t(h.de),a:t(h.a),sal:t(h.sal),lle:t(h.lle),obj:t(h.obj),
    km:Math.abs(+h.km)||0,eurkm:Math.abs(+h.eurkm)||0,imp:{tax:eu(i.tax),man:eu(i.man),hos:eu(i.hos),var:eu(i.var)},obs:t(h.obs),loc:t(h.loc),
    anex:(Array.isArray(h.anex)?h.anex:[]).map(a=>({...a,lin:AP_HG_TXT[a.lin]?a.lin:'var',imp:Math.round(+a.imp)||0,txt:t(a.txt)})),ruta:apHgRutaNorm(h.ruta),env:t(h.env),doc:t(h.doc),alta:t(h.alta)};
}
function apHgRutaNorm(r){
  if(!r||typeof r!=='object')return null;
  const p=x=>{const c=x&&x.n&&apKmCoord(x.la,x.lo);return c?{n:String(x.n).slice(0,140),pob:String(x.pob||''),...c}:null;},de=p(r.de),a=p(r.a);
  return de||a?{de,a,iv:r.iv===0?0:1,m:de&&a?Math.max(0,Math.round(+r.m)||0):0,s:de&&a?Math.max(0,Math.round(+r.s)||0):0}:null;
}
/* Los km que salen del mapa, redondeados al km (0 = aún no hay ruta) */
function apHgRutaKm(r){return r&&r.m?Math.round(r.m*(r.iv?2:1)/1000):0;}
/* Lo que se escribe en la hoja debajo de los km, solo si los km son los del mapa */
function apHgRutaTxt(h){const r=h.ruta,k=apHgRutaKm(r);return k&&k===h.km?(r.iv?'Ida y vuelta: ':'Solo ida: ')+r.de.n+' - '+r.a.n+' (OpenStreetMap)':'';}
function apHgcNorm(c){c=c&&typeof c==='object'?c:{};return{nom:String(c.nom||''),cab:String(c.cab||''),km:Math.abs(+c.km)||AP_KM_EXENTO};}
function apHg(id){return S.hojas.find(h=>h.id===id)||null;}
/* Importes en céntimos: {loc, tax, man, hos, var, tot} y, en tk, lo que suman los tickets de cada línea */
function apHgTot(h){
  const tk={loc:0,tax:0,man:0,hos:0,var:0};h.anex.forEach(a=>{tk[a.lin]+=a.imp;});
  const o={loc:cents(h.km*h.eurkm),tk};
  AP_HG_LIN.forEach(([k])=>{o[k]=h.imp[k]===''?tk[k]:cents(h.imp[k]);});
  o.tot=o.loc+o.tax+o.man+o.hos+o.var;return o;
}
/* Lo que conviene revisar antes de firmarla (nada de esto impide hacerla) */
function apHgAvisos(h){
  const t=apHgTot(h),r=[],falta=[!h.nom&&'quién la presenta',!h.obj&&'el objeto del gasto',!h.sal&&'la fecha del viaje',!t.tot&&'algún importe'].filter(Boolean);
  if(falta.length)r.push('Falta '+falta.join(', ')+'.');
  if(h.sal&&h.lle&&h.lle<h.sal)r.push('La fecha de llegada es anterior a la de salida.');
  AP_HG_LIN.forEach(([k,n])=>{
    if(t[k]>t.tk[k])r.push('«'+n+'»: se piden '+E(t[k]/100)+' y los tickets suman '+E(t.tk[k]/100)+'. Faltan tickets por '+E((t[k]-t.tk[k])/100)+'.');
    else if(t[k]<t.tk[k])r.push('«'+n+'»: los tickets suman '+E(t.tk[k]/100)+', más de lo que se pide ('+E(t[k]/100)+').');
  });
  const sin=h.anex.filter(a=>!a.imp).length;if(sin)r.push(sin===1?'Un ticket no tiene importe.':N(sin)+' tickets no tienen importe.');
  if(h.km&&h.eurkm>AP_KM_EXENTO)r.push('Kilometraje a '+N(h.eurkm,2)+' €/km: '+E((t.loc-cents(h.km*AP_KM_EXENTO))/100)+' pasan del límite que no paga IRPF ('+N(AP_KM_EXENTO,2)+' €/km). Pregunta a la gestoría si hay que declararlo.');
  if(h.nom&&S.cargos.teso&&norm(h.nom)===norm(S.cargos.teso))r.push('Quien la presenta es también la tesorería: conviene que el Vº Bº lo firme otra persona (por ejemplo, la presidencia).');
  return r;
}
/* Las que esperan algo: enviarse o que vuelvan firmadas */
function apHgPend(){return S.hojas.filter(h=>!apHgDoc(h)).length;}
function apHgFecha(h){return h.sal||h.f||apHoy();}
function apHgDoc(h){return h.doc?apDoc(h.doc):null;}
function apHgEstado(h){
  const d=apHgDoc(h);
  if(d)return d.movs.some(apMov)?['pag','💶 Firmada y con su pago']:['fir','✍️ Firmada, sin pago'];
  return h.env?['env','✉️ Enviada a firmar el '+FD(h.env)]:['bor','📝 Sin enviar'];
}
/* Personas de otras hojas: al elegir el nombre se rellenan su correo, su cuenta y de dónde sale */
function apHgPersonas(){
  const mp=new Map();S.hojas.slice().sort((a,b)=>a.num<b.num?-1:1).forEach(h=>{if(h.nom)mp.set(norm(h.nom),{nom:h.nom,email:h.email,iban:h.iban,de:h.de});});
  S.socios.forEach(s=>{if(s.n&&!mp.has(norm(s.n)))mp.set(norm(s.n),{nom:s.n,email:s.email||'',iban:'',de:''});});
  return mp;
}
function renderHojas(){
  const c=document.getElementById('content');
  if(HG_ED){apHgPintar();return;}
  const an=[...new Set(S.hojas.map(h=>h.num.slice(0,4)))].sort().reverse();if(HGF.y&&!an.includes(HGF.y))HGF.y='';
  const ls=S.hojas.filter(h=>!HGF.y||h.num.startsWith(HGF.y)).sort((a,b)=>a.num<b.num?1:-1);
  const fila=h=>{const[e,txt]=apHgEstado(h),d=apHgDoc(h),t=apHgTot(h),ms=d?d.movs.map(apMov).filter(Boolean):[];
    return`<tr id="hg-${h.id}"><td class="mono" style="white-space:nowrap"><b>${esc(h.num)}</b></td>
      <td><b>${esc(h.nom||'(sin nombre)')}</b><small class="mut" style="display:block">${esc([h.obj,h.de||h.a?[h.de,h.a].filter(Boolean).join(' → '):''].filter(Boolean).join(' · '))}</small></td>
      <td style="white-space:nowrap">${FD(h.sal)}</td><td class="tn"><b>${E(t.tot/100)}</b><small class="mut" style="display:block">${h.anex.length?'📎 '+N(h.anex.length)+(h.anex.length===1?' ticket':' tickets'):'sin tickets'}</small></td>
      <td><span class="hg-e hg-${e}">${txt}</span>${ms.map(m=>`<small class="mut" style="display:block">🔗 ${apMovCorto(m)}</small>`).join('')}${d&&d.fir===1?'<small class="gold" style="display:block">⚠ Solo lleva una firma digital: falta la otra</small>':''}
        <div class="hg-acc">${d?`${e==='fir'?`<button class="btn btn-sm bp-btn" onclick="apDocModal('${d.id}')">🔗 Elegir su pago</button>`:''}`
          :`<button class="btn btn-sm${h.env?'':' bp-btn'}" onclick="apHgEnviar('${h.id}')">✉️ ${h.env?'Volver a enviar':'Enviar a firmar'}</button><button class="btn btn-sm${h.env?' bp-btn':''}" onclick="apHgSubirFirmada('${h.id}')">✍️ Adjuntar la firmada</button>`}</div></td>
      <td class="acts-c"><button class="ico-btn" title="Ver el PDF" onclick="${d?`apDocVer('${d.id}')`:`apHgVer('${h.id}')`}">👁</button>${d?'':`<button class="ico-btn" title="Cambiar los datos" onclick="apHgEditar('${h.id}')">✏️</button>`}<button class="ico-btn" title="Descargar el PDF" onclick="${d?`apDocBajar('${d.id}')`:`apHgBajar('${h.id}')`}">⬇️</button><button class="ico-btn" title="Hacer otra igual (mismo viaje y persona, sin tickets)" onclick="apHgCopiar('${h.id}')">📋</button><button class="ico-btn" title="Eliminar la hoja" onclick="apHgBorrar('${h.id}')">🗑</button></td></tr>`;};
  c.innerHTML=apBannerEjemplo()+`<div class="frow"><button class="btn bp-btn" id="hg-nueva" onclick="apHgNueva()">➕ Nueva hoja de gastos</button><span class="sp"></span>
      ${an.length>1?`<div class="chips" role="group" aria-label="Año"><button class="chp${HGF.y?'':' on'}" onclick="HGF.y='';renderHojas()">Todas</button>${an.map(y=>`<button class="chp${HGF.y===y?' on':''}" onclick="HGF.y='${y}';renderHojas()">${y}</button>`).join('')}</div>`:''}</div>
    <div class="note"><b>Cómo funciona:</b> 1) rellenas la hoja y le añades los tickets · 2) «✉️ Enviar a firmar» prepara un solo PDF, con la hoja y los tickets detrás, y el correo · 3) cuando te la devuelvan firmada, «✍️ Adjuntar la firmada»: se guarda en 📎 Facturas con su número y se une a su pago.</div>
    ${ls.length?`<div class="tbl-wrap"><table class="hg-tbl"><thead><tr><th>Nº</th><th>Quién y para qué</th><th>Viaje</th><th class="tn">Total</th><th>Estado</th><th></th></tr></thead><tbody>${ls.map(fila).join('')}</tbody></table></div>`:'<div class="note">Todavía no hay ninguna hoja hecha en la app. Las que ya tienes en PDF se añaden en 📎 Facturas.</div>'}
    <details class="card" id="hg-cab"${S.hgc.cab?'':' open'}><summary class="tbl-hd" style="cursor:pointer"><h3>🏛️ Cabecera de la hoja</h3></summary><div class="card-bd">
      ${S.hgc.cab?'':'<p class="mtext gold" style="margin-bottom:8px">Escribe una vez las direcciones que salen arriba en vuestra plantilla (los apartados de correos).</p>'}
      <div class="fr"><label for="hg-c-nom">Nombre de la asociación</label><input id="hg-c-nom" value="${esc(S.hgc.nom)}" placeholder="${esc(AP_ORG_MEMB)}" onchange="S.hgc.nom=this.value.trim().slice(0,160);stor();toast('✓ Guardado')"></div>
      <div class="fr"><label for="hg-c-cab">Direcciones (una por línea, hasta 3)</label><textarea id="hg-c-cab" rows="3" placeholder="Apartado de Correos …   código postal y localidad" onchange="S.hgc.cab=this.value.trim().slice(0,300);stor();toast('✓ Guardado')">${esc(S.hgc.cab)}</textarea></div>
      <p class="mut" style="font-size:12px">El logotipo ya está puesto. La localidad de la firma y el nombre de la tesorería salen de ⚙️ Ajustes.</p></div></details>`;
}
/* ── Rellenar la hoja ── */
function apHgNueva(){
  HG_ED=apHgNorm({f:apHoy(),eurkm:S.hgc.km,loc:S.loc||((S.hojas[S.hojas.length-1]||{}).loc)||''});HG_ED.nueva=1;renderHojas();
}
function apHgEditar(id){
  const h=apHg(id);if(!h)return;
  if(apHgDoc(h)){toast('Ya está firmada. Para cambiarla, elimina antes su PDF firmado en 📎 Facturas',false,6000);return;}
  HG_ED=apHgNorm(JSON.parse(JSON.stringify(h)));if(TAB==='hojas')renderHojas();else goTab('hojas');
}
function apHgCopiar(id){
  const h=apHg(id);if(!h)return;
  HG_ED=apHgNorm({...h,id:'',num:'',f:apHoy(),sal:'',lle:'',imp:{},anex:[],env:'',doc:'',alta:'',obs:''});HG_ED.nueva=1;renderHojas();toast('📋 Copiada: pon las fechas y sus tickets');
}
function apHgPintar(){
  const h=HG_ED,p=apHgPersonas(),nu=x=>x===''||!x?'':N(x,2);
  const F=(k,l,v,o)=>{o=o||{};return`<div class="fr"><label for="hg-${k}">${l}</label><input id="hg-${k}" value="${esc(v)}" ${o.t?'type="'+o.t+'"':''} ${o.p?'placeholder="'+esc(o.p)+'"':''} ${o.x||''} oninput="apHgCambia()">${o.h?'<div class="hint">'+o.h+'</div>':''}</div>`;};
  document.getElementById('content').innerHTML=`<div class="frow"><button class="btn btn-sm" onclick="apHgCerrar()">← Volver a la lista</button><b style="font-size:15px">${h.num?'Hoja de gastos '+esc(h.num):'Nueva hoja de gastos'}</b></div>
    <div class="hg-ed"><div>
      <div class="card"><div class="tbl-hd"><h3>1. Quién y qué viaje</h3></div><div class="card-bd">
        <datalist id="hg-pers">${[...p.values()].map(x=>`<option value="${esc(x.nom)}">`).join('')}</datalist>
        <div class="fgrid">${F('nom','Nombre de quien la presenta',h.nom,{x:'list="hg-pers" onchange="apHgPersona()"'})}${F('email','Su correo (para enviársela a firmar)',h.email,{t:'email'})}</div>
        <div class="fgrid">${F('de','Viaje de',h.de)}${F('a','A',h.a)}</div>
        <div class="fgrid">${F('sal','Fecha de salida',h.sal,{t:'date'})}${F('lle','Fecha de llegada',h.lle,{t:'date'})}</div>
        ${F('obj','Objeto del gasto',h.obj,{p:'p. ej. Reunión de FELO en Madrid'})}
        ${F('iban','Cuenta donde se le paga (opcional)',h.iban?apIbanFmt(h.iban):'',{p:'ES…',h:'No sale en la hoja: sirve para encontrar sola la transferencia.'})}
      </div></div>
      <div class="card"><div class="tbl-hd"><h3>2. Tickets y facturas</h3></div><div class="card-bd">
        <label class="drop hg-drop" id="hg-drop" for="hg-file" tabindex="0" onkeydown="if(event.key==='Enter')document.getElementById('hg-file').click()"><b>📎 Elige o arrastra los tickets</b><span>PDF o fotos, varios a la vez · se anexan al PDF en este orden</span></label>
        <input type="file" id="hg-file" accept=".pdf,application/pdf,image/png,image/jpeg,image/webp,image/gif" multiple hidden onchange="const f=[...this.files];this.value='';apHgAnexar(f)">
        <div id="hg-anex"></div></div></div>
      <div class="card"><div class="tbl-hd"><h3>3. Desglose de gastos</h3></div><div class="card-bd">
        ${apKmHTML()}<div class="hg-km"><div class="fr"><label for="hg-km">Kilómetros con coche propio</label><input id="hg-km" inputmode="decimal" value="${h.km?String(h.km).replace('.',','):''}" oninput="apHgCambia()"></div><span>×</span>
          <div class="fr"><label for="hg-eurkm">€ por km</label><input id="hg-eurkm" inputmode="decimal" value="${h.eurkm?N(h.eurkm,2):''}" oninput="apHgCambia()"></div><span>=</span><b id="hg-t-loc"></b></div>
        ${AP_HG_LIN.map(([k,n])=>`<div class="hg-lin"><label for="hg-i-${k}">${n}</label><input id="hg-i-${k}" inputmode="decimal" value="${nu(h.imp[k])}" oninput="apHgCambia()"></div>`).join('')}
        <div class="hg-lin hg-tot"><span>Total gastos</span><b id="hg-t-tot"></b></div>
        <div class="hint">Cada casilla se rellena sola con lo que suman sus tickets. Escribe un importe solo si quieres poner otro.</div></div></div>
      <div class="card"><div class="tbl-hd"><h3>4. Observaciones y firma</h3></div><div class="card-bd">
        <div class="fr"><label for="hg-obs">Observaciones</label><textarea id="hg-obs" rows="3" oninput="apHgCambia()">${esc(h.obs)}</textarea></div>
        <div class="fgrid">${F('loc','Firmada en',h.loc)}${F('f','Fecha de la hoja',h.f,{t:'date'})}</div></div></div>
    </div>
    <aside class="hg-lado"><div class="card"><div class="card-bd"><div class="kpi-label">Total de la hoja</div><div class="kpi-val" id="hg-t-gr"></div><div id="hg-av"></div>
      <div class="hg-bts"><button class="btn bp-btn" id="hg-ok" onclick="apHgGuardarBtn()">💾 Guardar la hoja</button><button class="btn" id="hg-ver" onclick="apHgGuardarY(apHgVer)">👁 Ver el PDF</button><button class="btn" id="hg-env" onclick="apHgGuardarY(apHgEnviar)">✉️ Enviar a firmar</button></div></div></div></aside></div>`;
  apHgAnexHTML();apHgCambia();apKmPintar();
  const d=document.getElementById('hg-drop');
  ['dragenter','dragover'].forEach(ev=>d.addEventListener(ev,e=>{e.preventDefault();d.classList.add('on');}));
  ['dragleave','drop'].forEach(ev=>d.addEventListener(ev,e=>{e.preventDefault();d.classList.remove('on');}));
  d.addEventListener('drop',e=>{const fs=e.dataTransfer&&e.dataTransfer.files;if(fs&&fs.length)apHgAnexar([...fs]);});
}
/* Lo escrito → HG_ED, y refresca los totales y los avisos */
function apHgCambia(){
  const g=k=>{const e=document.getElementById('hg-'+k);return e?e.value.trim():'';},h=HG_ED;if(!h||!document.getElementById('hg-nom'))return;
  const nu=t=>{const v=t?apNumero(t):0;return v==null?0:Math.abs(v);},im=t=>{const v=t?apNumero(t):null;return v==null?'':r2(Math.abs(v));};
  Object.assign(h,{nom:g('nom').slice(0,80),email:g('email').slice(0,120),de:g('de').slice(0,80),a:g('a').slice(0,80),sal:g('sal'),lle:g('lle'),obj:g('obj').slice(0,160),
    iban:g('iban').replace(/[\s.\-]+/g,'').toUpperCase().slice(0,34),km:nu(g('km')),eurkm:nu(g('eurkm')),obs:g('obs').slice(0,900),loc:g('loc').slice(0,60),f:g('f')});
  AP_HG_LIN.forEach(([k])=>{h.imp[k]=im(g('i-'+k));});
  h.anex.forEach(a=>{const l=document.getElementById('hg-al-'+a.id),i=document.getElementById('hg-ai-'+a.id),t=document.getElementById('hg-at-'+a.id);if(!l)return;a.lin=l.value;a.imp=cents(nu(i.value.trim()));a.txt=t.value.trim().slice(0,60);});
  apKmNota();
  const t=apHgTot(h),pon=(id,v)=>{const e=document.getElementById(id);if(e)e.textContent=v;};
  pon('hg-t-loc',E(t.loc/100));pon('hg-t-tot',E(t.tot/100));pon('hg-t-gr',E(t.tot/100));
  AP_HG_LIN.forEach(([k])=>{const e=document.getElementById('hg-i-'+k);if(e)e.placeholder=t.tk[k]?N(t.tk[k]/100,2)+' (tickets)':'0,00';});
  const av=apHgAvisos(h),el=document.getElementById('hg-av');if(el)el.innerHTML=av.length?'<ul class="hg-avs">'+av.map(x=>'<li>⚠ '+esc(x)+'</li>').join('')+'</ul>':'<p class="mtext ok" style="margin:8px 0">✓ Todo está justificado.</p>';
}
/* ── Los km con el mapa (src/nucleo/rutas.js): dos direcciones → los km van solos a su casilla ── */
let KM_T={},KM_L={de:[],a:[]},KM_N=0,KM_MSG='';
function apKmHTML(){
  const r=HG_ED.ruta||{iv:1};KM_L={de:[],a:[]};KM_MSG='';
  const C=(k,l)=>`<div class="fr km-c"><label for="km-${k}">${l}</label><input id="km-${k}" autocomplete="off" role="combobox" aria-expanded="false" aria-controls="km-l-${k}" placeholder="Calle y nº, pueblo, hotel…" value="${esc(r[k]?r[k].n:'')}" oninput="apKmEscribe('${k}')" onfocus="apKmFoco('${k}')" onblur="setTimeout(()=>apKmLista('${k}',null),200)" onkeydown="apKmTecla(event,'${k}')"><div class="km-l" id="km-l-${k}" role="listbox" hidden></div></div>`;
  return`<div class="km-caja"><b>🗺️ Calcular los kilómetros</b>${apKmPosible()?`<div class="fgrid">${C('de','Dirección de salida')}${C('a','Dirección de llegada')}</div>
    <label class="km-iv"><input type="checkbox" id="km-iv" ${r.iv===0?'':'checked'} onchange="apKmIv()"> Ida y vuelta</label><div id="km-r" class="km-r" aria-live="polite"></div>`
    :`<p class="hint">Dentro de claude.ai no se puede consultar el mapa. Abre la app desde el archivo de tu ordenador, o escribe los kilómetros a mano.</p>`}</div>`;
}
/* Sitios ya usados en otras hojas, los últimos primero */
function apKmUsados(){const m=new Map();S.hojas.slice().reverse().forEach(h=>{if(h.ruta)[h.ruta.de,h.ruta.a].forEach(x=>{if(x&&!m.has(norm(x.n)))m.set(norm(x.n),x);});});return[...m.values()];}
function apKmLista(k,l,msg){
  const el=document.getElementById('km-l-'+k),i=document.getElementById('km-'+k);if(!el)return;KM_L[k]=l||[];
  el.hidden=!(l&&l.length)&&!msg;i.setAttribute('aria-expanded',String(!el.hidden));
  el.innerHTML=(l||[]).map((s,j)=>`<button type="button" role="option" tabindex="-1" onmousedown="event.preventDefault()" onclick="apKmElige('${k}',${j})">${esc(s.n)}</button>`).join('')+(msg?'<p>'+esc(msg)+'</p>':'');
}
function apKmFoco(k){const i=document.getElementById('km-'+k);if(!i.value.trim()){const l=apKmUsados().slice(0,6);if(l.length)apKmLista(k,l);else if(HG_ED[k]){i.value=HG_ED[k];apKmEscribe(k);}}}
/* Lo escrito ya no es el sitio elegido: se quita y se busca al dejar de escribir */
function apKmEscribe(k){
  const h=HG_ED,v=document.getElementById('km-'+k).value.trim();
  if(h.ruta&&h.ruta[k]){h.ruta={...h.ruta,[k]:null,m:0,s:0};if(!h.ruta.de&&!h.ruta.a)h.ruta=null;}
  KM_N++;KM_MSG='';apKmPintar();clearTimeout(KM_T[k]);
  if(norm(v).length<3){apKmLista(k,null);return;}
  const q=norm(v),us=apKmUsados().filter(s=>q.split(' ').every(w=>norm(s.n).includes(w))).slice(0,3);if(us.length)apKmLista(k,us);
  KM_T[k]=setTimeout(()=>apKmBusca(k,us),AP_KM_ESPERA);
}
async function apKmBusca(k,us){
  const i=document.getElementById('km-'+k),v=i&&i.value.trim(),h=HG_ED;if(!v||norm(v).length<3)return;
  const sigue=()=>HG_ED===h&&document.getElementById('km-'+k)===i&&i.value.trim()===v&&!(h.ruta&&h.ruta[k]);
  if(!(us&&us.length))apKmLista(k,null,'🔎 Buscando…');
  try{const l=await apKmBuscar(v);if(!sigue())return;const n=new Set((us||[]).map(s=>norm(s.n))),t=[...(us||[]),...l.filter(s=>!n.has(norm(s.n)))];apKmLista(k,t,t.length?'':'No la encuentro. Prueba otra vez, o escribe la calle, el número y el pueblo.');}
  catch(_){if(sigue())apKmLista(k,us,'El mapa no contesta. Comprueba internet o escribe los km a mano.');}
}
function apKmTecla(e,k){
  if(e.key==='Escape'){if(KM_L[k].length){e.stopPropagation();apKmLista(k,null);}return;}
  if(e.key!=='Enter')return;e.preventDefault();clearTimeout(KM_T[k]);
  if(KM_L[k].length)apKmElige(k,0);else if(!(HG_ED.ruta&&HG_ED.ruta[k]))apKmBusca(k);
}
async function apKmElige(k,j){
  const s=KM_L[k][j],h=HG_ED,i=document.getElementById('km-'+k);if(!s||!i)return;
  clearTimeout(KM_T[k]);i.value=s.n;apKmLista(k,null);const n=++KM_N;
  try{
    KM_MSG='⏳ Buscando la dirección…';apKmPintar();
    const p=await apKmSitio(s);if(n!==KM_N||HG_ED!==h)return;
    h.ruta={de:null,a:null,...(h.ruta||{}),iv:document.getElementById('km-iv').checked?1:0,m:0,s:0,[k]:p};
    const c=document.getElementById('hg-'+k);if(c&&!c.value.trim()&&p.pob)c.value=p.pob.slice(0,80);
    KM_MSG='';if(!h.ruta.de||!h.ruta.a){apKmPintar();return;}
  }catch(_){if(n===KM_N&&HG_ED===h){KM_MSG='No he podido situar esa dirección en el mapa. Elige otra de la lista.';apKmPintar();}return;}
  apKmCalcula();
}
async function apKmCalcula(){
  const h=HG_ED,r=h.ruta,n=++KM_N;if(!r||!r.de||!r.a)return;
  KM_MSG='⏳ Calculando la ruta…';apKmPintar();
  try{const o=await apKmRuta(r.de,r.a);if(n!==KM_N||HG_ED!==h)return;h.ruta={...r,...o,iv:document.getElementById('km-iv').checked?1:0};KM_MSG='';apKmPonKm();}
  catch(_){if(n!==KM_N||HG_ED!==h)return;KM_MSG='El mapa no ha podido calcular la ruta.';}
  apKmPintar();
}
function apKmPonKm(){const e=document.getElementById('hg-km'),k=apHgRutaKm(HG_ED.ruta);if(e&&k){e.value=String(k);apHgCambia();}}
function apKmIv(){const h=HG_ED;if(h.ruta){h.ruta={...h.ruta,iv:document.getElementById('km-iv').checked?1:0};if(h.ruta.m)apKmPonKm();}apKmPintar();}
function apKmPintar(){
  const el=document.getElementById('km-r'),h=HG_ED;if(!el||!h)return;const r=h.ruta,g=t=>`<a href="${esc(apKmGoogle(r.de,r.a))}" target="_blank" rel="noopener noreferrer">${t}</a>`;
  if(KM_MSG){el.innerHTML=esc(KM_MSG)+(r&&r.de&&r.a&&!KM_MSG.startsWith('⏳')?` <button class="btn btn-sm" onclick="apKmCalcula()">Reintentar</button> ${g('Verla en Google Maps')}`:'');return;}
  if(!r||!r.m){el.innerHTML=`<span class="hint">Escribe las dos direcciones y elígelas en la lista: los kilómetros se ponen solos. ${r?'Falta la de '+(r.de?'llegada':'salida')+'.':'Lo que escribas aquí se busca en CartoCiudad y OpenStreetMap.'}</span>`;return;}
  const min=Math.round(r.s/60),d=min>=60?Math.floor(min/60)+' h '+min%60+' min':min+' min';
  el.innerHTML=`<b>${N(apHgRutaKm(r))} km</b>${r.iv?' ida y vuelta':' solo ida'} <span class="mut">(${N(r.m/1000,1)} km de ida, ${d})</span> · ${g('Comprobarla en Google Maps')}<div id="km-dif"></div><div class="hint">Ruta en coche más rápida. © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>, OSRM · CartoCiudad (IGN)</div>`;apKmNota();
}
/* Si los km escritos no son los del mapa, se dice (y la ruta no sale en el PDF) */
function apKmNota(){
  const el=document.getElementById('km-dif'),h=HG_ED;if(!el)return;const k=apHgRutaKm(h.ruta);
  el.innerHTML=k&&k!==h.km?`⚠ Abajo hay ${N(h.km,Number.isInteger(h.km)?0:1)} km y el mapa da ${N(k)}. <button class="btn btn-sm" onclick="apKmPonKm()">Poner ${N(k)} km</button>`:'';
}
function apHgPersona(){
  const p=apHgPersonas().get(norm(document.getElementById('hg-nom').value));if(!p)return;
  [['email',p.email],['iban',p.iban?apIbanFmt(p.iban):''],['de',p.de]].forEach(([k,v])=>{const e=document.getElementById('hg-'+k);if(e&&!e.value&&v)e.value=v;});
  apHgCambia();
}
function apHgAnexHTML(){
  const el=document.getElementById('hg-anex'),l=HG_ED.anex;if(!el)return;
  el.innerHTML=l.length?l.map((a,i)=>`<div class="hg-an" data-id="${esc(a.id)}"><span class="mut">${i+1}.</span><div class="hg-an-c"><button class="lnk doc-nom" onclick="apHgAnexVer('${esc(a.id)}')" title="Ver el ticket">${a.tipo==='application/pdf'?'📄':'🖼️'} ${esc(a.nom)}</button>
      <div class="hg-an-f"><select id="hg-al-${esc(a.id)}" aria-label="Qué es" onchange="apHgCambia()">${Object.entries(AP_HG_TXT).map(([k,n])=>`<option value="${k}"${a.lin===k?' selected':''}>${n}</option>`).join('')}</select>
        <input id="hg-at-${esc(a.id)}" aria-label="Descripción" placeholder="Descripción" value="${esc(a.txt)}" oninput="apHgCambia()"><input id="hg-ai-${esc(a.id)}" class="hg-an-i" aria-label="Importe" inputmode="decimal" placeholder="Importe" value="${a.imp?N(a.imp/100,2):''}" oninput="apHgCambia()"></div></div>
      <button class="ico-btn" title="Subir" ${i?'':'disabled'} onclick="apHgAnexMover('${esc(a.id)}')">⬆️</button><button class="ico-btn" title="Quitar" onclick="apHgAnexQuitar('${esc(a.id)}')">🗑</button></div>`).join('')
    :'<p class="mut" style="font-size:12.5px;margin-top:8px">Sin tickets. El kilometraje no necesita ticket; lo demás, sí.</p>';
}
/* Qué línea del desglose es un ticket, por lo que dice */
function apHgLinea(t){
  const n=' '+norm(t)+' ';
  if(/ (HOTEL|HOSTAL|PENSION|ALOJAMIENTO|HABITACION|PARADOR|APARTAMENTO)/.test(n))return'hos';
  if(/ (TAXI|PARKING|APARCAMIENTO|PEAJE|AUTOPISTA|RENFE|TREN|AUTOBUS|METRO|CABIFY|UBER|BILLETE|VUELO)/.test(n))return'tax';
  if(/ (RESTAURANTE|RTE|BAR|CAFETERIA|MENU|COMENSALES|COMIDA|CENA|ASADOR|MESON|CERVECERIA|DESAYUNO)/.test(n))return'man';
  if(/ (GASOLEO|GASOLINA|DIESEL|REPSOL|CEPSA|ESTACION DE SERVICIO)/.test(n))return'loc';
  return'var';
}
async function apHgAnexar(files){
  const h=HG_ED;if(!h||!files.length)return;apHgCambia();
  toast('⏳ Leyendo '+(files.length===1?'el ticket':N(files.length)+' tickets')+'…',true,60000);
  const err=[];let sin=0;
  for(const f of files){
    const tipo=apDocTipo(f);if(!tipo){err.push(f.name+': solo PDF o fotos (JPG, PNG)');continue;}
    try{
      const buf=await f.arrayBuffer(),hu=await apHuella(buf);
      if(h.anex.some(a=>a.h===hu)){err.push(f.name+': ya estaba en esta hoja');continue;}
      const otra=S.hojas.find(x=>x.id!==h.id&&x.anex.some(a=>a.h===hu));if(otra)err.push('⚠ «'+f.name+'» ya está en la hoja '+otra.num+' de '+otra.nom+': no lo pagues dos veces');
      const o={id:apIdUnico('tk'),nom:String(f.name||'ticket').slice(0,120),tipo,tam:buf.byteLength,h:hu,lin:'var',imp:0,txt:''};
      try{const i=await apDocLeer(buf.slice(0),tipo);o.imp=i.tot||0;o.txt=String(i.emi||'').slice(0,60);o.lin=apHgLinea([i.emi,i.con,f.name].join(' '));if(o.lin==='var')o.lin=apHgLinea(i.txt||'');}catch(_){}
      if(!o.txt)o.txt=o.nom.replace(/\.[a-z0-9]+$/i,'').slice(0,60);if(!o.imp)sin++;
      await apArchGuardar(o,buf,'hojas',null);h.anex.push(o);
    }catch(e){err.push(f.name+': '+(e&&e.message||'no se pudo guardar'));}
  }
  if(HG_ED!==h)return;
  if(TAB==='hojas'){apHgAnexHTML();apHgCambia();}
  toast(err.length?err.join(' · '):sin?'📎 Añadidos. Escribe el importe de los que no he podido leer':'📎 Añadidos: revisa el importe y qué es cada uno',!err.length,err.length?9000:4000);
}
function apHgAnexQuitar(id){apHgCambia();HG_ED.anex=HG_ED.anex.filter(a=>a.id!==id);apHgAnexHTML();apHgCambia();}
function apHgAnexMover(id){apHgCambia();const l=HG_ED.anex,i=l.findIndex(a=>a.id===id);if(i>0){[l[i-1],l[i]]=[l[i],l[i-1]];apHgAnexHTML();apHgCambia();}}
function apHgAnexVer(id){
  apHgCambia();const a=HG_ED.anex.find(x=>x.id===id);if(!a)return;
  openModal(`<div class="mtitle">📎 ${esc(a.nom)}<button class="mclose" onclick="closeModal()" aria-label="Cerrar">✕</button></div><div id="hg-vista" class="doc-vista">⏳ Abriendo…</div>`,'lg');
  apDocPintar({...a,num:''},document.getElementById('hg-vista'),900);
}
/* Guarda lo escrito. Si ya se había enviado y cambia, hay que volver a enviarla */
function apHgGuardar(){
  apHgCambia();const h=HG_ED;if(!h)return null;
  if(!h.nom){toast('Pon el nombre de quien la presenta',false);return null;}
  if(h.iban&&!/^[A-Z]{2}\d{2}[A-Z0-9]{8,30}$/.test(h.iban)){toast('La cuenta (IBAN) no parece completa: corrígela o déjala vacía',false);return null;}
  const y=apHgFecha(h).slice(0,4),vieja=h.id&&apHg(h.id);
  const limpia=x=>JSON.stringify({...x,env:'',num:'',doc:''});
  if(!h.num||!h.num.startsWith(y+'-')){const n0=h.num;h.num=apDocNum(y);if(n0)toast('Por la fecha del viaje, ahora es la nº '+h.num,true,5000);}
  if(!h.alta)h.alta=apAhora();if(!h.id)h.id=apId('h');
  const x=apHgNorm(h);
  if(vieja){if(vieja.env&&limpia(apHgNorm(vieja))!==limpia(x))x.env='';S.hojas[S.hojas.indexOf(vieja)]=x;}else S.hojas.push(x);
  if(x.eurkm)S.hgc.km=x.eurkm;
  HG_PDF=null;stor();return x;
}
function apHgGuardarBtn(){const x=apHgGuardar();if(!x)return;HG_ED=null;renderHojas();toast('✓ Hoja '+x.num+' guardada');}
function apHgGuardarY(fn){const x=apHgGuardar();if(!x)return;HG_ED=apHgNorm(JSON.parse(JSON.stringify(x)));renderHojas();fn(x.id);}
function apHgCerrar(){
  apHgCambia();const h=HG_ED,v=h.id&&apHg(h.id),igual=v?JSON.stringify(apHgNorm(v))===JSON.stringify(apHgNorm(h)):!h.nom&&!h.anex.length&&!h.obj&&!h.km;
  if(igual){HG_ED=null;renderHojas();return;}
  apConfirm('Salir sin guardar','Hay cambios sin guardar en esta hoja. ¿Salir y perderlos?','Salir sin guardar',()=>{HG_ED=null;renderHojas();},true);
}
function apHgBorrar(id){
  const h=apHg(id);if(!h)return;const d=apHgDoc(h);
  apConfirm('🗑 Eliminar la hoja','¿Eliminar la hoja <b>'+esc(h.num)+'</b> de <b>'+esc(h.nom)+'</b> ('+E(apHgTot(h).tot/100)+')?'+(d?' Su PDF firmado <b>se queda</b> en 📎 Facturas, con su pago.':'')+'<br><br>↩️ Deshacer la recupera hasta que guardes.','Eliminar',()=>{S.hojas=S.hojas.filter(x=>x!==h);stor();renderHojas();toast('🗑 Hoja eliminada');},true);
}
/* ── El PDF ── */
async function apHgPdf(h){
  if(HG_PDF&&HG_PDF.id===h.id)return HG_PDF;
  const ax=[];for(const a of h.anex){const b=await apArchLeer(a);if(!b)throw new Error('falta el archivo «'+a.nom+'»: vuelve a añadirlo a la hoja');ax.push({blob:b,tipo:a.tipo,txt:(a.txt||a.nom)+(a.imp?' '+E(a.imp/100):'')});}
  const by=await apHojaPdf(h,ax),nom=apNomArchivo('Hoja de gastos '+h.num+' '+h.nom)+'.pdf';
  return HG_PDF={id:h.id,nom,bytes:by,file:new File([by],nom,{type:'application/pdf'})};
}
async function apHgVer(id){
  const h=apHg(id);if(!h)return;
  openModal(`<div class="mtitle">👁 Hoja de gastos ${esc(h.num)}<button class="mclose" onclick="closeModal()" aria-label="Cerrar">✕</button></div>
    <div class="factions" style="margin:0 0 12px;justify-content:flex-start"><button class="btn btn-sm bp-btn" onclick="apHgEnviar('${h.id}')">✉️ Enviar a firmar</button><button class="btn btn-sm" onclick="apHgBajar('${h.id}')">⬇️ Descargar</button></div><div id="hg-vista" class="doc-vista">⏳ Preparando el PDF…</div>`,'lg');
  const el=document.getElementById('hg-vista');
  try{
    const p=await apHgPdf(h),lib=await apCargarPdf(),doc=await lib.getDocument({data:p.bytes.slice(0)}).promise;el.innerHTML='';
    for(let i=1;i<=Math.min(doc.numPages,30);i++){const pg=await doc.getPage(i),v=pg.getViewport({scale:900/pg.getViewport({scale:1}).width}),cv=document.createElement('canvas');cv.width=Math.round(v.width);cv.height=Math.round(v.height);cv.className='doc-pag';el.appendChild(cv);await pg.render({canvasContext:cv.getContext('2d'),viewport:v}).promise;}
    el.dataset.pags=doc.numPages;
  }catch(e){el.innerHTML='<p class="kol">⚠ No se ha podido preparar el PDF: '+esc(e.message||e)+'</p>';}
}
async function apHgBajar(id){
  const h=apHg(id);if(!h)return false;
  try{const p=await apHgPdf(h);return await apDescargar(p.nom,p.file);}catch(e){toast('⚠ No se ha podido preparar el PDF: '+(e.message||e),false,8000);return false;}
}
/* ── Enviar a firmar ── una página no puede adjuntar archivos a un correo por su cuenta: se descarga el PDF y se abre el
   correo ya escrito; donde el navegador lo permite (móvil, Chrome y Edge en Windows), «Compartir» lo lleva ya adjunto */
function apHgCorreo(h){
  const t=apHgTot(h),n=h.anex.length,q=h.nom.trim().split(/\s+/)[0]||'',nom=q?q.charAt(0).toUpperCase()+q.slice(1).toLowerCase():'';
  return{para:h.email,asunto:'Hoja de gastos '+h.num+' para firmar'+(h.obj?' · '+h.obj:''),
    txt:['Hola'+(nom?', '+nom:'')+':','','Te envío la hoja de gastos nº '+h.num+(h.obj?' («'+h.obj+'»)':'')+(h.sal?', del '+FD(h.sal):'')+', por un total de '+E(t.tot/100)+(n?', con '+N(n)+(n===1?' justificante anexado.':' justificantes anexados.'):'.'),'',
      'Revísala y, si está bien, fírmala con tu certificado digital en la casilla «Fdo. Solicitante» (con Adobe Reader o AutoFirma). Después devuélveme el PDF firmado respondiendo a este correo, sin imprimirlo ni cambiarlo.','','Un saludo.',[S.cargos.teso,'Tesorería de '+(S.org||'APLO')].filter(Boolean).join('\n')].join('\n')};
}
async function apHgEnviar(id){
  const h=apHg(id);if(!h)return;const m=apHgCorreo(h),av=apHgAvisos(h);
  openModal(`<div class="mtitle">✉️ Enviar a firmar · ${esc(h.num)}<button class="mclose" onclick="closeModal()" aria-label="Cerrar">✕</button></div>
    ${av.length?`<div class="note warn">⚠ ${av.map(esc).join('<br>⚠ ')}</div>`:''}
    <div class="fr"><label for="hg-m-para">Para</label><input id="hg-m-para" type="email" value="${esc(m.para)}" placeholder="correo de quien firma"></div>
    <div class="fr"><label for="hg-m-as">Asunto</label><input id="hg-m-as" value="${esc(m.asunto)}"></div>
    <div class="fr"><label for="hg-m-txt">Mensaje</label><textarea id="hg-m-txt" rows="9">${esc(m.txt)}</textarea></div>
    <div id="hg-m-pdf" class="note">⏳ Preparando el PDF…</div>
    <div class="factions" id="hg-m-bts"></div>`);
  let p;try{p=await apHgPdf(h);}catch(e){const el=document.getElementById('hg-m-pdf');if(el){el.className='note warn';el.textContent='⚠ No se ha podido preparar el PDF: '+(e.message||e);}return;}
  const el=document.getElementById('hg-m-pdf'),bt=document.getElementById('hg-m-bts');if(!el||!bt)return;
  let comp=false;try{comp=!!(navigator.canShare&&navigator.canShare({files:[p.file]}));}catch(_){}
  el.innerHTML=`📄 <b>${esc(p.nom)}</b> (${N(p.bytes.length/1024)} KB). Al abrir el correo, el PDF se descarga: <b>arrástralo al mensaje</b> antes de enviarlo (el navegador no deja que una página lo adjunte sola).${comp?' Con «📤 Compartir» va ya adjunto.':''}`;
  bt.innerHTML=`${comp?`<button class="btn izq" id="hg-m-comp" onclick="apHgCompartir('${h.id}')">📤 Compartir con el PDF adjunto</button>`:''}<button class="btn" id="hg-m-copiar" onclick="apSrvCopiar(document.getElementById('hg-m-txt').value,'📋 Mensaje copiado')">📋 Copiar el mensaje</button>
    <a class="btn" id="hg-m-otro" target="_blank" rel="noopener" onclick="apHgAbrir(this,'${h.id}','mailto')">✉️ Mi programa de correo</a><a class="btn bp-btn" id="hg-m-gmail" target="_blank" rel="noopener" onclick="apHgAbrir(this,'${h.id}','gmail')">✉️ Abrir en Gmail</a>`;
}
function apHgEnlace(cual){
  const g=k=>encodeURIComponent(document.getElementById('hg-m-'+k).value.trim()),txt=g('txt').replace(/%0A/g,'%0D%0A');
  return cual==='gmail'?'https://mail.google.com/mail/?view=cm&fs=1&to='+g('para')+'&su='+g('as')+'&body='+txt:'mailto:'+g('para')+'?subject='+g('as')+'&body='+txt;
}
/* El enlace se rellena al pulsarlo (con lo que se haya cambiado en el mensaje), se descarga el PDF y queda como enviada */
function apHgAbrir(a,id,cual){a.href=apHgEnlace(cual);apHgBajar(id);apHgMarcarEnviada(id);}
function apHgMarcarEnviada(id){
  const h=apHg(id);if(!h)return;const e=document.getElementById('hg-m-para');if(e&&e.value.trim())h.email=e.value.trim().slice(0,120);
  h.env=apHoy();if(HG_ED&&HG_ED.id===id)HG_ED=null;stor();if(TAB==='hojas')renderHojas();
}
async function apHgCompartir(id){
  const g=k=>document.getElementById('hg-m-'+k).value;
  try{await navigator.share({files:[HG_PDF.file],title:g('as'),text:g('txt')});apHgMarcarEnviada(id);closeModal();toast('📤 Enviada');}
  catch(e){if(!e||e.name!=='AbortError')toast('No se ha podido compartir: usa Gmail o tu programa de correo',false);}
}
/* ── La hoja firmada ── pasa a 📎 Facturas con el nº de la hoja, y se une a su pago si uno encaja seguro */
function apHgSubirFirmada(id){
  let i=document.getElementById('hg-file-f');
  if(!i){i=document.createElement('input');i.type='file';i.id='hg-file-f';i.hidden=true;i.accept='.pdf,application/pdf,image/png,image/jpeg';document.body.appendChild(i);}
  i.dataset.hoja=id;i.onchange=()=>{const f=i.files[0];i.value='';if(f)apHgFirmada(i.dataset.hoja,f);};i.click();
}
async function apHgFirmada(id,file,seguro){
  const h=apHg(id);if(!h)return;const tipo=apDocTipo(file);if(!tipo){toast('Tiene que ser un PDF o una foto',false);return;}
  const buf=await file.arrayBuffer(),hu=await apHuella(buf),ya=S.docs.find(d=>d.h===hu);
  if(ya){toast('Ese archivo ya está en Facturas con el nº '+ya.num,false,6000);return;}
  const fir=tipo==='application/pdf'?apPdfFirmas(buf):0;let txt=null;
  if(tipo==='application/pdf'){try{const ps=await apPdfPaginas(buf.slice(0));txt=ps.slice(0,1).flatMap(p=>p.items.map(i=>i.s)).join(' ');}catch(_){}}
  const dudas=[];
  if(txt&&txt.trim().length>40&&!txt.includes(h.num))dudas.push('En ese PDF no veo el nº <b>'+esc(h.num)+'</b>: puede que sea otra hoja.');
  if(tipo==='application/pdf'&&!fir)dudas.push('No lleva ninguna <b>firma digital</b>. Si está firmada a mano y escaneada, vale; si no, falta firmarla.');
  if(dudas.length&&!seguro){apConfirm('✍️ ¿Es esta la hoja firmada?',dudas.join('<br><br>'),'Sí, adjuntarla',()=>apHgFirmada(id,file,1));return;}
  const t=apHgTot(h),f=apHgFecha(h);
  const d={id:apId('d'),nom:String(file.name||'Hoja de gastos '+h.num+'.pdf').slice(0,120),tipo,tam:buf.byteLength,num:S.docs.some(x=>x.num===h.num)?apDocNum(f.slice(0,4)):h.num,f,movs:[],nota:'',h:hu,imps:[t.tot],fechas:[...new Set([h.sal,h.lle,h.f].filter(Boolean))],nifs:[],
    lei:AP_LEI,esc:0,ocr:0,cl:'jus',hg:1,emi:h.nom,nif:'',tot:t.tot,nfac:'',iban:h.iban,con:'Hoja de gastos · '+h.obj,alta:apAhora(),man:1,hoja:h.id,fir};
  const s=apDocSeguro(d);if(s)d.movs.push(s.m.id);
  try{await apDocGuardarArchivo(d,buf);}catch(e){toast('⚠ No se pudo guardar el archivo: '+(e.message||e),false,8000);return;}
  S.docs.push(d);h.doc=d.id;if(!h.env)h.env=apHoy();
  if(d.movs.length)apDocTrasAsociar(d);
  stor();if(TAB==='hojas')renderHojas();
  const c=s?null:apDocCandidatos(d,3).filter(x=>x.imp||x.cuenta||x.ter||x.nom);
  openModal(`<div class="mtitle">✍️ Hoja ${esc(d.num)} guardada<button class="mclose" onclick="closeModal()" aria-label="Cerrar">✕</button></div>
    <div class="note ok">✓ ${tipo!=='application/pdf'?'Foto de la hoja firmada.':fir===0?'Sin firma digital.':fir===1?'Lleva <b>1 firma digital</b>.':'Lleva <b>'+N(fir)+' firmas digitales</b>.'} Está en 📎 Facturas con el nº <b>${esc(d.num)}</b>.</div>
    ${fir===1?'<p class="mtext gold">⚠ Falta la otra firma (solicitante o Vº Bº). Cuando la tengas, elimina esta en 📎 Facturas y adjunta la definitiva.</p>':''}
    <p class="mtext" style="margin-top:8px">${s?'🔗 Unida sola a su pago: '+apMovCorto(s.m)+' <span class="mut">('+esc(apDocRazones(s,d))+')</span>':c&&c.length?'💡 Hay pagos que se parecen: elige el suyo.':'Aún no veo su pago. Cuando importes el extracto donde salga la transferencia, vuelve aquí y pulsa «🔗 Elegir su pago».'}</p>
    <div class="factions">${s?'':`<button class="btn" onclick="apDocModal('${d.id}')">🔗 Elegir su pago</button>`}<button class="btn bp-btn" id="hg-f-ok" onclick="closeModal()">Hecho</button></div>`,'sm');
}
/* Al importar un extracto: une las hojas firmadas que aún no tienen pago, si uno encaja seguro. Devuelve cuántas */
function apHgBuscarPagos(){
  let n=0;S.hojas.forEach(h=>{const d=apHgDoc(h);if(!d||d.movs.some(apMov))return;const s=apDocSeguro(d);if(s){d.movs.push(s.m.id);apDocTrasAsociar(d);n++;}});
  return n;
}
