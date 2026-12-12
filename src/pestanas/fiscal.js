/* FISCALIDAD: lo que hay que presentar cada año (calendario), si toca o no el Impuesto de Sociedades y los
   certificados de cuotas para la Renta de los afiliados.
   S.fisc = {'2026': {clave: {e: 'hecho' | 'no' (no hace falta) | '', f: fecha en que se hizo, nota}}}
   Lo que dice la app es una ayuda: lo que hay que presentar lo confirma la gestoría. */
let FI={y:null};
const AP_IS_TOPE=75000,AP_IS_NOEX=2000;   // art. 124.3 de la Ley 27/2014 del Impuesto sobre Sociedades
const AP_NOEX=['int','oing_o'];            // conceptos que pueden ser rentas NO exentas (intereses: con retención)
function apFiscAnios(){const h=+apHoy().slice(0,4);return[...new Set([...apAnios(),String(h),String(h-1)])].sort().reverse();}
function apFiscDe(y,k){const o=(S.fisc[y]||{})[k];return o&&typeof o==='object'?o:{e:'',f:'',nota:''};}
function apFiscPon(y,k,campo,v){
  if(!S.fisc[y])S.fisc[y]={};
  const o=S.fisc[y][k]=Object.assign({e:'',f:'',nota:''},S.fisc[y][k]);
  o[campo]=v;if(campo==='e'&&v==='hecho'&&!o.f)o.f=apHoy();if(campo==='e'&&v!=='hecho')o.f='';
  if(!o.e&&!o.f&&!o.nota)delete S.fisc[y][k];
  if(!Object.keys(S.fisc[y]).length)delete S.fisc[y];
  stor();renderFiscal();
}
/* ¿Tiene que presentar el Impuesto de Sociedades? (sindicatos y asociaciones parcialmente exentos) */
function apDiagIS(y){
  const st=apStats({y}),noex={};let tnoex=0;
  S.movs.forEach(m=>{if(!m.f.startsWith(y)||!AP_NOEX.includes(m.cat)||m.imp<=0)return;const c=cents(m.imp);noex[m.cat]=(noex[m.cat]||0)+c;tnoex+=c;});
  const c1=st.i<=AP_IS_TOPE*100,c2=tnoex<=AP_IS_NOEX*100,c3=!noex.oing_o;
  return{ing:st.i,noex,tnoex,c1,c2,c3,exento:c1&&c2&&c3,seguro:c1&&c2&&c3?true:!c1||!c2?false:null,sinCla:S.movs.filter(m=>m.f.startsWith(y)&&!m.cat&&m.imp>0).length};
}
/* Profesionales que son personas (NIF de DNI o NIE): a esos se les retiene IRPF (modelos 111 y 190) */
function apFiscProfesionales(y){
  const mp=apTerMapa(),r=new Map();
  S.movs.forEach(m=>{
    if(!m.f.startsWith(y)||m.imp>=0)return;const p=apParDe(m.cat);if(!p||p.id!=='prof')return;
    const t=apTercero(m,mp);const nif=t&&t.nif||'';
    if(/^(\d{8}|[XYZ]\d{7})[A-Z]$/.test(nif)){const k=t.id;if(!r.has(k))r.set(k,{n:t.n,c:0});r.get(k).c-=cents(m.imp);}
  });
  return[...r.values()];
}
function apFiscAlquiler(y){return S.movs.some(m=>m.f.startsWith(y)&&m.imp<0&&/\b(ALQUILER|ARRENDAMIENTO|RENTA LOCAL)\b/.test(norm(apDes(m)+' '+(m.obs||''))));}
/* Lo que hay que hacer por el ejercicio y (fecha en que vence; '' = sin fecha fija) */
function apFiscLista(y){
  const y1=String(+y+1),is=apDiagIS(y),umb=cents(AP_UMBRAL_347);
  const d347=ap347(y).filter(f=>f.tot>umb&&!f.t.no).length,prof=apFiscProfesionales(y),alq=apFiscAlquiler(y);
  const socios=S.socios.filter(s=>s.pago!=='no'&&apSocioMeses(s,y).length).length;
  const l=[
    {k:'cuentas',ico:'🗳️',t:'Aprobar en asamblea las cuentas de '+y+' y el presupuesto de '+y1,f:'',apl:true,
      d:'Lo piden los estatutos (mira en ellos el plazo). La app te prepara el <b>Resumen</b> (🖨️) y el <b>Presupuesto</b> para la asamblea; apunta el acuerdo en 📜 Actas.'},
    {k:'cert',ico:'📄',t:'Certificados de cuotas para la Renta '+y,f:y1+'-03-31',apl:socios>0?true:null,
      d:'Las cuotas sindicales se restan en la Renta del afiliado (art. 19.2.d de la Ley del IRPF). Dáselos antes de que empiece la campaña (abril). Las cuotas descontadas en nómina suelen venir ya en el certificado de la empresa; a quien paga por el banco le hace falta el vuestro. '+(socios?'Están abajo: '+N(socios)+' afiliados.':'Primero mete el censo en 👥 Afiliados.')},
    {k:'347',ico:'🧾',t:'Modelo 347 de '+y+' (operaciones de más de 3.005,06 €)',f:y1+'-02-28',apl:d347>0,
      d:d347?N(d347)+(d347===1?' proveedor o cliente pasa':' proveedores o clientes pasan')+' de 3.005,06 € en '+y+': mira 🧾 Modelo 347 y pásale la lista a la gestoría.':'Con lo apuntado, nadie pasa de 3.005,06 € en '+y+': no hace falta (salvo que la gestoría diga otra cosa).'},
    {k:'200',ico:'🏛️',t:'Impuesto de Sociedades (Modelo 200) de '+y,f:y1+'-07-25',apl:is.exento?false:is.seguro===false?true:null,
      d:is.exento?'Con lo apuntado, se cumplen las tres condiciones del art. 124.3 de la Ley del Impuesto sobre Sociedades: <b>no hace falta presentarlo</b> (mira el detalle abajo).':'Mira el detalle abajo: '+(is.seguro===false?'parece que <b>sí hay que presentarlo</b> (del 1 al 25 de julio).':'hay «otros ingresos» que conviene revisar con la gestoría.')},
    {k:'111',ico:'👔',t:'Retenciones de IRPF (Modelo 111, cada trimestre) y resumen anual (Modelo 190)',f:y1+'-01-31',apl:prof.length?true:null,
      d:prof.length?'Has pagado servicios profesionales a personas ('+prof.map(p=>esc(p.n)).join(', ')+'): a un profesional (abogado, gestor…) que factura como persona se le retiene el 15% del IRPF y se presenta el 111 del 1 al 20 de abril, julio, octubre y enero, y el 190 en enero.':'Solo si la asociación paga sueldos o facturas de profesionales que son personas (con retención de IRPF), o dietas que no estén exentas. Con lo apuntado no se ve ninguno; confírmalo con la gestoría.'},
    {k:'180',ico:'🏢',t:'Retenciones del alquiler (Modelos 115 y 180)',f:y1+'-01-31',apl:alq?true:false,
      d:alq?'Hay pagos que parecen un <b>alquiler</b>: si es de un local, se retiene el 19% al casero (salvo excepciones) y se presenta el 115 cada trimestre y el 180 en enero.':'Solo si la asociación alquila un local. Con lo apuntado no se ve ningún alquiler.'},
    {k:'iva',ico:'💶',t:'IVA',f:'',apl:false,
      d:'Las cuotas de los afiliados están <b>exentas de IVA</b> (art. 20.Uno.12 de la Ley del IVA): no se presentan declaraciones de IVA mientras la asociación no venda nada (por ejemplo, lotería o productos con margen).'},
    {k:'036',ico:'📝',t:'Cambios en Hacienda (Modelo 036)',f:'',apl:null,
      d:'Si cambia el domicilio, el representante (la presidencia) o la actividad, hay que comunicarlo con el 036 en el mes siguiente al cambio.'},
    {k:'estat',ico:'📚',t:'Depósito de estatutos y cambios en la junta',f:'',apl:null,
      d:'Si la asamblea cambia los estatutos, se depositan en la oficina pública de depósito de estatutos sindicales. Conviene tener al día también quién firma en el banco.'},
  ];
  return{l,is,prof};
}
function renderFiscal(){
  const c=document.getElementById('content'),ys=apFiscAnios(),pasado=String(+apHoy().slice(0,4)-1);
  if(!FI.y||!ys.includes(FI.y))FI.y=ys.includes(pasado)?pasado:ys[0];
  const y=FI.y,{l,is}=apFiscLista(y),hoy=apHoy(),en30=new Date(Date.parse(hoy)+30*864e5).toISOString().slice(0,10);
  const filas=l.map(o=>{
    const st=apFiscDe(y,o.k),hecho=st.e==='hecho',nada=st.e==='no'||(!st.e&&o.apl===false);
    const cls=hecho||nada||o.apl!==true?'':o.f&&o.f<hoy?'fi-tarde':o.f&&o.f<=en30?'fi-pronto':'';   // en rojo o dorado, solo lo que toca
    const ap=o.apl===true?'<span class="badge bw">Toca</span>':o.apl===false?'<span class="badge bz">No toca</span>':'<span class="badge bz">Según el caso</span>';
    return`<tr class="${cls}${hecho||nada?' fi-ok':''}"><td class="fi-ico">${o.ico}</td><td><b>${esc(o.t)}</b><div class="fi-d">${o.d}</div>
      ${st.nota?`<div class="fi-nota">📝 ${esc(st.nota)}</div>`:''}</td>
      <td class="fi-f">${o.f?FD(o.f)+(cls==='fi-tarde'?'<br><b class="neg">⚠ Ha pasado</b>':cls==='fi-pronto'?'<br><b class="gold">⏳ Pronto</b>':''):'<span class="mut">—</span>'}</td>
      <td>${ap}</td>
      <td class="fi-e"><select aria-label="Estado de «${esc(o.t)}»" onchange="apFiscPon('${y}','${o.k}','e',this.value)"><option value="">Pendiente</option><option value="hecho"${hecho?' selected':''}>✅ Hecho</option><option value="no"${st.e==='no'?' selected':''}>No hace falta</option></select>
        ${hecho&&st.f?`<div class="mut" style="font-size:11.5px">el ${FD(st.f)}</div>`:''}<button class="lnk" style="font-size:12px" onclick="apFiscNota('${y}','${o.k}')">📝 Nota</button></td></tr>`;
  }).join('');
  const pend=l.filter(o=>{const st=apFiscDe(y,o.k);return!st.e&&o.apl===true;}).length;
  c.innerHTML=apBannerEjemplo()+`<div class="frow"><div class="chips" role="group" aria-label="Ejercicio">${ys.map(a=>`<button class="chp${a===y?' on':''}" onclick="FI.y='${a}';renderFiscal()">${a}</button>`).join('')}</div><span class="sp"></span>
      <button class="btn btn-sm no-print" onclick="apImprimir('Fiscalidad '+(S.org||'APLO')+' '+FI.y)">🖨️ Imprimir</button></div>
    <div class="note">🏛️ Lo que hay que presentar por el <b>ejercicio ${esc(y)}</b> (casi todo se presenta en ${+y+1}). La app lo deduce de lo apuntado: <b>confírmalo con la gestoría</b>, que es quien lo presenta. Marca cada cosa como hecha para llevar la cuenta${SRV.on?' (lo ve el resto de la junta)':''}.</div>
    <div class="kpi-grid"><div class="kpi"><div class="kpi-label">Pendientes que tocan</div><div class="kpi-val${pend?' gold':''}" id="fi-pend">${N(pend)}</div></div>
      <div class="kpi"><div class="kpi-label">Ingresos de ${esc(y)}</div><div class="kpi-val">${E(is.ing/100)}</div><div class="kpi-sub">límite para no declarar: ${E(AP_IS_TOPE)}</div></div>
      <div class="kpi"><div class="kpi-label">Impuesto de Sociedades</div><div class="kpi-val ${is.exento?'pos':is.seguro===false?'neg':'gold'}" id="fi-is">${is.exento?'No se presenta':is.seguro===false?'Hay que presentarlo':'Revisar'}</div></div></div>
    <div class="tbl-wrap"><table class="fi-tbl"><thead><tr><th></th><th>Qué</th><th>Hasta el</th><th>¿Toca?</th><th>Estado</th></tr></thead><tbody>${filas}</tbody></table></div>
    ${apFiscISHTML(y,is)}
    ${apFiscCertHTML(y)}`;
}
function apFiscISHTML(y,is){
  const ok=b=>b?'<span class="pos">✅ Sí</span>':'<span class="neg">❌ No</span>';
  return`<div class="card" id="fi-is-card"><div class="tbl-hd"><h3>🏛️ ¿Hay que presentar el Impuesto de Sociedades de ${esc(y)}?</h3></div><div class="card-bd">
    <p class="mtext">Los sindicatos y las asociaciones están <b>parcialmente exentos</b>: las cuotas, las subvenciones y los donativos no pagan impuesto. Y no tienen que presentar la declaración si se cumplen <b>las tres</b> condiciones del art. 124.3 de la Ley 27/2014:</p>
    <table class="fi-cond"><tbody>
      <tr><td>1. Ingresos totales del año de ${E(AP_IS_TOPE)} como mucho</td><td class="tn">${E(is.ing/100)}</td><td>${ok(is.c1)}</td></tr>
      <tr><td>2. Ingresos no exentos (intereses del banco, alquileres, ventas…) de ${E(AP_IS_NOEX)} como mucho</td><td class="tn">${E(is.tnoex/100)}${Object.keys(is.noex).length?'<div class="mut" style="font-size:11.5px">'+Object.entries(is.noex).map(([k,v])=>esc(apCatLbl(k))+': '+E(v/100)).join(' · ')+'</div>':''}</td><td>${ok(is.c2)}</td></tr>
      <tr><td>3. Que todos los ingresos no exentos tengan retención (los intereses del banco la tienen)</td><td class="tn">${is.noex.oing_o?'«Otros ingresos»: '+E(is.noex.oing_o/100):'Solo intereses'}</td><td>${is.c3?ok(true):'<span class="gold">❓ Revisar</span>'}</td></tr>
    </tbody></table>
    <p class="mtext" style="margin-top:10px">${is.exento?'➡️ Con lo apuntado, <b>no hace falta presentar el Modelo 200</b> de '+esc(y)+'.':is.seguro===false?'➡️ Con lo apuntado, <b>hay que presentar el Modelo 200</b> de '+esc(y)+' (del 1 al 25 de julio de '+(+y+1)+'). Habla con la gestoría.':'➡️ Hay «Otros ingresos» en '+esc(y)+': si son ventas o servicios sin retención, habría que presentarlo. Revísalos (<button class="lnk" onclick="apFiscVerOtros(\''+y+'\')">ver cuáles</button>) y, si son de la actividad sindical (cuotas, aportaciones), cámbialos de concepto.'}
    ${is.sinCla?'<br><span class="gold">⚠ Hay '+N(is.sinCla)+' ingresos de '+esc(y)+' sin clasificar: clasifícalos para que la cuenta sea completa.</span>':''}</p></div></div>`;
}
function apFiscVerOtros(y){MF.y=y;MF.m='';MF.cat='oing_o';goTab('movs');}
function apFiscNota(y,k){
  const st=apFiscDe(y,k);
  openModal(`<div class="mtitle">📝 Nota<button class="mclose" onclick="closeModal()" aria-label="Cerrar">✕</button></div>
    <div class="fr"><label for="fi-nota">Nota (por ejemplo, quién lo presentó o el nº de justificante)</label><textarea id="fi-nota" rows="3">${esc(st.nota)}</textarea></div>
    <div class="factions"><button class="btn" onclick="closeModal()">Cancelar</button><button class="btn bp-btn" onclick="const v=document.getElementById('fi-nota').value.trim();closeModal();apFiscPon('${y}','${k}','nota',v)">Guardar</button></div>`);
  setTimeout(()=>{const t=document.getElementById('fi-nota');if(t)t.focus();},50);
}
/* ── Certificados de cuotas para la Renta ── */
function apFiscCertLista(y){
  const mv=apSociosMovs(y);
  return S.socios.map(s=>({s,r:apSocioCuotaAnio(s,y,mv.get(s.id))})).filter(o=>o.r.c>0).sort((a,b)=>a.s.n.localeCompare(b.s.n,'es'));
}
function apFiscCertHTML(y){
  const l=apFiscCertLista(y),tot=l.reduce((a,o)=>a+o.r.c,0),falta=[];
  if(!S.cargos.teso)falta.push('quién es el tesorero/a');if(!S.nif)falta.push('el NIF de la asociación');if(!S.loc)falta.push('la localidad');
  return`<div class="tbl-wrap" id="fi-cert"><div class="tbl-hd"><h3>📄 Certificados de cuotas para la Renta ${esc(y)} <span class="sub">· ${N(l.length)} afiliados · ${E(tot/100)}</span></h3>
      ${l.length?`<div><button class="btn btn-sm" onclick="apFiscCertCopiar('${y}')">📋 Copiar la lista</button> <button class="btn btn-sm bp-btn" id="fi-cert-todos" onclick="apFiscCertImprimir('${y}','')">🖨️ Imprimir todos</button></div>`:''}</div>
    ${!S.socios.length?`<div class="card-bd mut">Mete el censo en <button class="lnk" onclick="goTab('afi')">👥 Afiliados</button> y aquí saldrá lo que ha pagado cada uno.</div>`:!l.length?`<div class="card-bd mut">Nadie tiene cuotas en ${esc(y)}: mira las fechas de alta y la cuota en 👥 Afiliados.</div>`:`
    ${falta.length?`<div class="note warn" style="margin:10px 14px">Para que el certificado salga completo, pon en ⚙️ Ajustes › La asociación ${falta.join(', ')}.</div>`:''}
    <table><thead><tr><th>Afiliado/a</th><th>DNI</th><th>Paga por</th><th class="tn">Meses</th><th class="tn">Cuotas ${esc(y)}</th><th></th></tr></thead><tbody>${l.map(o=>`<tr>
      <td>${esc(o.s.n)}</td><td class="mono">${esc(o.s.dni)||'<span class="gold">falta</span>'}</td>
      <td>${AP_PAGOS[o.s.pago]||''}${o.r.por==='banco'?' <span class="mut" title="Suma de sus ingresos en el banco">(cobrado)</span>':o.s.pago==='ban'?' <span class="gold" title="No se han encontrado sus pagos: se pone la cuota de cada mes">(sin pagos: cuota)</span>':''}</td>
      <td class="tn">${N(o.r.meses)}</td><td class="tn">${E(o.r.c/100)}</td>
      <td><button class="ico-btn" title="Imprimir su certificado" aria-label="Imprimir el certificado de ${esc(o.s.n)}" onclick="apFiscCertImprimir('${y}','${esc(o.s.id)}')">🖨️</button></td></tr>`).join('')}</tbody></table>
    <div class="card-bd mut" style="font-size:12px">Los de nómina: la cuota de cada mes de alta (la que pusiste en 👥 Afiliados › Cuotas). Los de banco: lo que se ha cobrado de ellos en ${esc(y)} (si no se encuentra, la cuota de cada mes). Comprueba las cifras antes de firmarlos.</div>`}</div>`;
}
function apFiscCertTexto(s,r,y,hoy){
  const org=apOrgDoc(),t=S.cargos.teso||'……………………';
  const desde=s.alta&&s.alta>y+'-01-01'?s.alta:y+'-01-01',hasta=s.baja&&s.baja<=y+'-12-31'?s.baja:y+'-12-31';
  return`<h1>CERTIFICADO DE CUOTAS SINDICALES</h1><h2>Ejercicio ${esc(y)}</h2>
    <p class="cab">${esc(org)}${S.nif?' · NIF '+esc(S.nif):''}${S.dom?'<br>'+esc(S.dom):''}${S.loc?(S.dom?', ':'<br>')+esc(S.loc):''}</p>
    <p>D./D.ª <b>${esc(t)}</b>, como tesorero/a de ${esc(org)},</p>
    <p><b>CERTIFICA:</b></p>
    <p>Que D./D.ª <b>${esc(s.n)}</b>${s.dni?', con DNI/NIE <b>'+esc(s.dni)+'</b>,':''} ha estado afiliado/a a esta organización sindical del ${FD(desde)} al ${FD(hasta)} y ha satisfecho durante el año ${esc(y)}, en concepto de <b>cuotas sindicales</b>, la cantidad de <b>${E(r.c/100)}</b>${s.pago==='nom'?' (descontada en nómina)':''}.</p>
    <p>Y para que conste a los efectos de su deducción como gasto de los rendimientos del trabajo en el Impuesto sobre la Renta de las Personas Físicas (artículo 19.2.d de la Ley 35/2006), expido el presente certificado en ${esc(S.loc||'……………')}, a ${esc(apFechaFirma(hoy))}.</p>
    <div class="firmas"><div></div><div>El/La tesorero/a<br><br><br><br><br>Fdo.: ${esc(S.cargos.teso||'')}</div></div>`;
}
function apFiscCertImprimir(y,id){
  const l=apFiscCertLista(y).filter(o=>!id||o.s.id===id);if(!l.length)return;
  apImprimirDoc(id?'Certificado de cuotas '+y+' '+l[0].s.n:'Certificados de cuotas '+y+' '+(S.org||'APLO'),l.map(o=>apFiscCertTexto(o.s,o.r,y,apHoy())).join('<div class="salto"></div>'));
}
function apFiscCertCopiar(y){
  const l=apFiscCertLista(y);
  apSrvCopiar(['Afiliado/a\tDNI\tPaga por\tMeses\tCuotas '+y,...l.map(o=>[o.s.n,o.s.dni,AP_PAGOS[o.s.pago]||'',o.r.meses,N(o.r.c/100)].join('\t'))].join('\n'),'📋 Lista copiada: pégala en Excel');
}
