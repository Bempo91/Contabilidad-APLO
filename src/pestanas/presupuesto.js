/* PRESUPUESTO: lo que la asamblea aprueba para cada año, partida a partida (cuánto se espera ingresar y gastar), y
   cómo va lo real: ejecutado, diferencia y si una partida va por delante de la parte del año que ha pasado.
   S.presu = {'2026': {idPartida: euros}}. Lo real sale de apStats (en céntimos). También se ve en el Resumen. */
let PF={y:null};
function apPresu(y){return(y&&S.presu[y])||{};}
function apHayPresu(y){return Object.keys(apPresu(y)).length>0;}
/* Total presupuestado de un tipo ('i' ingresos · 'g' gastos), en céntimos */
function apPresuTot(y,t){const pz=apPresu(y);return S.partidas.filter(p=>p.t===t).reduce((s,p)=>s+cents(pz[p.id]||0),0);}
/* Qué parte del año ha pasado (0-100): los años anteriores, 100; los siguientes, 0 */
function apAnioPasado(y){
  const hoy=apHoy(),Y=hoy.slice(0,4);if(y<Y)return 100;if(y>Y)return 0;
  const d=Date.UTC(+Y,+hoy.slice(5,7)-1,+hoy.slice(8,10)),a=Date.UTC(+Y,0,1),b=Date.UTC(+Y+1,0,1);
  return(d-a+86400000)/(b-a)*100;
}
function apTituloPresu(){return(S.org?S.org+' · ':'')+'Presupuesto '+PF.y;}
function renderPresupuesto(){
  const c=document.getElementById('content'),hoyY=apHoy().slice(0,4);
  const ys=[...new Set([...apAnios(),...Object.keys(S.presu).filter(apHayPresu),hoyY,String(+hoyY+1)])].sort().reverse();
  if(!PF.y||!ys.includes(PF.y))PF.y=hoyY;
  const y=PF.y,ant=String(+y-1),st=apStats({y,m:''}),pasa=apAnioPasado(y);
  const pI=apPresuTot(y,'i'),pG=apPresuTot(y,'g'),hay=apHayPresu(y),realAnt=S.movs.some(m=>m.f.startsWith(ant));
  const eur=x=>E(x/100),pct=(r,p)=>p>0?P(r/p*100):'—';
  c.innerHTML=apBannerEjemplo()+`<div class="frow"><div class="chips" role="group" aria-label="Año">${ys.map(a=>`<button class="chp${a===y?' on':''}" onclick="PF.y='${a}';renderPresupuesto()">${a}</button>`).join('')}</div>
    <span class="sp"></span>
    ${apHayPresu(ant)?`<button class="btn btn-sm" onclick="apPresuCopiar('${ant}')" title="Poner las mismas cantidades que en ${ant}">📋 Copiar el de ${ant}</button>`:''}
    ${realAnt?`<button class="btn btn-sm" onclick="apPresuProponer('${ant}')" title="Rellenar cada partida con lo que de verdad se ingresó y se gastó en ${ant} (redondeado a 10 €)">✨ Rellenar con lo real de ${ant}</button>`:''}
    ${hay?`<button class="btn btn-sm bd-btn" onclick="apPresuBorrar()">🗑 Borrar</button>`:''}
    <button class="btn btn-sm no-print" onclick="apImprimir(apTituloPresu())">🖨️ Imprimir</button></div>
    <div class="print-tit">${esc(apTituloPresu())}</div>
    ${hay?'':`<div class="note">🎯 El <b>presupuesto</b> es lo que se aprueba en la asamblea: cuánto se espera ingresar y gastar en cada partida durante el año. Escribe en cada partida la cantidad de <b>todo el año</b> (o pulsa ${realAnt?'«✨ Rellenar con lo real de '+esc(ant)+'» para empezar desde lo del año anterior':'una de las opciones de arriba'}) y la app lo compara con lo real.</div>`}
    <div class="kpi-grid">
      <div class="kpi"><div class="kpi-label">Ingresos</div><div class="kpi-val pos">${eur(st.i)}</div><div class="kpi-sub">${pI?'de '+eur(pI)+' presupuestados · '+pct(st.i,pI):'sin presupuesto'}</div></div>
      <div class="kpi"><div class="kpi-label">Gastos</div><div class="kpi-val">${eur(st.g)}</div><div class="kpi-sub">${pG?'de '+eur(pG)+' presupuestados · '+pct(st.g,pG):'sin presupuesto'}</div></div>
      <div class="kpi"><div class="kpi-label">Resultado previsto</div><div class="kpi-val ${pI-pG<0?'neg':'pos'}">${hay?ES((pI-pG)/100):'—'}</div><div class="kpi-sub">real hasta ahora: ${ES((st.i-st.g)/100)}</div></div>
      <div class="kpi"><div class="kpi-label">Parte del año que ha pasado</div><div class="kpi-val">${P(pasa)}</div><div class="kpi-sub">${pasa>=100?'año terminado':pasa<=0?'aún no ha empezado':'la rayita de las barras'}</div></div>
    </div>
    <div class="tbl-wrap"><div class="tbl-hd"><h3>Ingresos <span class="sub">· presupuesto ${esc(y)}</span></h3></div>${apTablaPresu(y,'i',st,pasa)}</div>
    <div class="tbl-wrap"><div class="tbl-hd"><h3>Gastos <span class="sub">· presupuesto ${esc(y)}</span></h3></div>${apTablaPresu(y,'g',st,pasa)}</div>
    <div class="card-bd mut" style="font-size:12px;padding:0 2px">La barra es lo ejecutado (lo real sobre lo presupuestado); la rayita vertical, la parte del año que ha pasado. En gastos, si la barra va muy por delante de la rayita, esa partida va por encima de lo previsto (sale en dorado; en rojo si ya se ha pasado). Las cantidades se guardan al salir de cada casilla.</div>`;
}
function apTablaPresu(y,tipo,st,pasa){
  const pz=apPresu(y),eur=x=>E(x/100);
  const fila=(p,pres,real)=>{
    const dif=tipo==='g'?pres-real:real-pres,ej=pres>0?real/pres*100:null;
    const cls=ej==null?'':tipo==='g'?(ej>100?' pasa':ej>pasa+10&&pasa<100?' alto':''):(ej>=100?' ok':'');
    return`<tr${p?'':' class="unk"'}><td>${p?esc(p.e+' '+p.n):'❓ Sin clasificar'}</td>
      <td class="tn">${p?`<input class="pz-in" id="pz-${esc(p.id)}" inputmode="decimal" aria-label="Presupuesto de ${esc(p.n)}" value="${pres?esc(N(pres/100,2)):''}" placeholder="—" onchange="apPresuSet('${esc(y)}','${esc(p.id)}',this.value)">`:'<span class="mut">—</span>'}</td>
      <td class="tn">${real?eur(real):'<span class="mut">—</span>'}</td>
      <td class="tn ${pres||real?(dif<0?'neg':'pos'):'mut'}"${!pres&&real?' title="Sin presupuesto"':''}>${pres||real?ES(dif/100):'—'}</td>
      <td class="ejc">${ej==null?'<span class="mut">—</span>':`<div class="ejw"><div class="ej${cls}"><i style="width:${Math.min(100,ej)}%"></i>${pasa>0&&pasa<100?`<b style="left:${pasa}%"></b>`:''}</div><span class="tn">${P(ej)}</span></div>`}</td></tr>`;
  };
  const pars=S.partidas.filter(p=>p.t===tipo);
  let rows=pars.map(p=>fila(p,cents(pz[p.id]||0),(st.par[p.id]||{t:0}).t)).join('');
  if(st.par['_'+tipo])rows+=fila(null,0,st.par['_'+tipo].t);
  const tp=apPresuTot(y,tipo),tr=tipo==='g'?st.g:st.i,td=tipo==='g'?tp-tr:tr-tp;
  return`<table class="pz-tbl"><thead><tr><th>Partida</th><th class="tn">Presupuesto</th><th class="tn">Real</th><th class="tn" title="${tipo==='g'?'Lo que queda por gastar (en rojo, lo que se ha pasado)':'Lo que se ha ingresado de más (en rojo, lo que falta)'}">${tipo==='g'?'Queda':'Diferencia'}</th><th>Ejecutado</th></tr></thead>
    <tbody>${rows}</tbody><tfoot><tr><td>Total ${tipo==='g'?'gastos':'ingresos'}</td><td class="tn">${eur(tp)}</td><td class="tn">${eur(tr)}</td><td class="tn ${tp?(td<0?'neg':'pos'):''}">${tp?ES(td/100):'—'}</td><td>${tp?P(tr/tp*100):''}</td></tr></tfoot></table>`;
}
function apPresuSet(y,pid,v){
  const t=String(v||'').trim(),n=t?apNumero(t):0;
  if(n==null){toast('No entiendo esa cantidad: escribe solo el número, p. ej. 1.500 o 1500,50',false);renderPresupuesto();return;}
  const pz=S.presu[y]||(S.presu[y]={});
  if(n)pz[pid]=r2(Math.abs(n));else delete pz[pid];
  if(!Object.keys(pz).length)delete S.presu[y];
  stor();
  /* se vuelve a dibujar cuando el cursor ya ha pasado a la casilla siguiente, y se le devuelve allí */
  setTimeout(()=>{const a=document.activeElement,id=a&&a.id;renderPresupuesto();const b=id&&document.getElementById(id);if(b){b.focus();if(b.select)b.select();}},0);
}
function apPresuCopiar(desde){
  const hacer=()=>{S.presu[PF.y]={...apPresu(desde)};stor();renderPresupuesto();toast('📋 Copiado el presupuesto de '+desde);};
  if(apHayPresu(PF.y))apConfirm('📋 Copiar el presupuesto de '+desde,'El presupuesto de '+esc(PF.y)+' se sustituye por el de '+esc(desde)+'.','Copiar',hacer);else hacer();
}
function apPresuProponer(desde){
  const st=apStats({y:desde,m:''}),pz={};
  S.partidas.filter(p=>p.t!=='x').forEach(p=>{const v=(st.par[p.id]||{t:0}).t;if(v>0)pz[p.id]=Math.max(10,Math.round(v/1000)*10);});
  const hacer=()=>{S.presu[PF.y]=pz;if(!Object.keys(pz).length)delete S.presu[PF.y];stor();renderPresupuesto();toast('✨ Presupuesto de '+PF.y+' rellenado con lo real de '+desde+': ajústalo a lo que se apruebe');};
  if(apHayPresu(PF.y))apConfirm('✨ Rellenar con lo real de '+desde,'El presupuesto de '+esc(PF.y)+' se sustituye por lo que de verdad se ingresó y se gastó en '+esc(desde)+' en cada partida (redondeado a 10 €).','Rellenar',hacer);else hacer();
}
function apPresuBorrar(){
  apConfirm('🗑 Borrar el presupuesto','Se borra el presupuesto de '+esc(PF.y)+'. Puedes recuperarlo con ↩️ Deshacer hasta que guardes.','Borrar',()=>{delete S.presu[PF.y];stor();renderPresupuesto();toast('🗑 Presupuesto borrado');},true);
}
