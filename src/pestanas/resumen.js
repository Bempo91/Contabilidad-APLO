/* RESUMEN: las cuentas de la asociación por partida y concepto (ingresos, gastos y resultado), el estado de
   cuentas (saldo inicial → saldo final, que debe cuadrar con el banco), mes a mes y año a año.
   Reglas de cálculo (en céntimos, para que cuadre al céntimo):
   · Concepto de gasto: suma −importe (una devolución en positivo resta gasto de ese concepto).
   · Concepto de ingreso: suma +importe (un cargo en negativo resta ingreso).  · «No cuenta»: ni gasto ni ingreso.
   · Sin clasificar: los cargos cuentan como gasto «❓ Sin clasificar» y los abonos como ingreso, para que
     ingresos − gastos + «no cuenta» = lo que se ha movido la cuenta.
   · Extraordinarios (m.ext): suman en todos los totales, pero NO en las medias al mes, en el gráfico mes a mes
     ni en la comparación entre años. */
let RF={y:null,m:'',ma:'t',det:true};   // año, mes, «año a año» ('t' total · 'm' media al mes), ver conceptos
function apEnPer(m,f){return(!f.y||m.f.slice(0,4)===f.y)&&(!f.m||m.f.slice(5,7)===f.m);}
/* Tipo con el que cuenta un movimiento: el de su concepto o, sin clasificar, según el signo */
function apTipoMov(m){const c=apCat(m.cat);return c?c.t:(m.imp<0?'g':'i');}
/* Clave de concepto y de partida de un movimiento (sin clasificar: «_g» / «_i») */
function apClaves(m){const c=apCat(m.cat);if(c)return[c.id,c.p];const k=m.imp<0?'_g':'_i';return[k,k];}
function apStats(f){
  const st={g:0,ge:0,nE:0,i:0,x:0,n:0,nSin:0,man:0,cat:{},par:{},desde:'',hasta:''};
  const acc=(o,id,v,ext)=>{const x=o[id]||(o[id]={t:0,e:0,n:0});x.t+=v;x.n++;if(ext)x.e+=v;};
  S.movs.forEach(m=>{
    if(!apEnPer(m,f))return;
    st.n++;const v=cents(m.imp),t=apTipoMov(m),[ci,pi]=apClaves(m);
    if(!st.desde||m.f<st.desde)st.desde=m.f;if(!st.hasta||m.f>st.hasta)st.hasta=m.f;
    if(!m.cat)st.nSin++;
    if(m.src==='mano')st.man+=v;
    const s=t==='g'?-v:v,ext=t==='g'&&m.ext;
    acc(st.cat,ci,s,ext);acc(st.par,pi,s,ext);
    if(t==='g'){st.g+=s;if(ext){st.ge+=s;st.nE++;}}else if(t==='i')st.i+=s;else st.x+=v;
  });
  st.nMeses=st.desde?apMesesEntre(st.desde.slice(0,7),st.hasta.slice(0,7)).length:0;
  return st;
}
function apMesesEntre(a,b){
  const out=[];let[y,m]=a.split('-').map(Number);const[yb,mb]=b.split('-').map(Number);
  while(y<yb||(y===yb&&m<=mb)){out.push(y+'-'+String(m).padStart(2,'0'));m++;if(m>12){m=1;y++;}if(out.length>600)break;}
  return out;
}
/* Cuadre con el banco: cada saldo debe ser el anterior + el importe. Devuelve saltos y saldos inicial y final.
   Se hace por cuenta (cta; si no se indica, la primera): cada cuenta tiene su propio saldo. */
function apCuadre(f,cta){
  if(cta==null)cta=apCuentas()[0]||'';
  const ms=S.movs.filter(m=>m.src!=='mano'&&m.sal!=null&&(m.cta||'')===cta&&apEnPer(m,f)).sort(apCrono);
  if(!ms.length)return null;
  const saltos=[];
  for(let i=1;i<ms.length;i++){const d=cents(ms[i].sal)-cents(ms[i-1].sal)-cents(ms[i].imp);if(d!==0)saltos.push({a:ms[i-1],b:ms[i],d:d/100});}
  return{ini:r2(ms[0].sal-ms[0].imp),fin:ms[ms.length-1].sal,fi:ms[0].f,ff:ms[ms.length-1].f,suma:ms.reduce((s,m)=>s+cents(m.imp),0)/100,saltos,n:ms.length};
}
function apResumenFiltros(){
  const an=apAnios();
  if(RF.y===null)RF.y=an[0]||'';
  if(RF.y&&!an.includes(RF.y))RF.y=an[0]||'';
  const ms=RF.y?[...new Set(S.movs.filter(m=>m.f.startsWith(RF.y)).map(m=>m.f.slice(5,7)))].sort():[];
  if(RF.m&&!ms.includes(RF.m))RF.m='';
  return`<div class="frow"><div class="chips" role="group" aria-label="Año">
    ${an.map(y=>`<button class="chp${RF.y===y?' on':''}" onclick="RF.y='${y}';RF.m='';renderResumen()">${y}</button>`).join('')}
    <button class="chp${!RF.y?' on':''}" onclick="RF.y='';RF.m='';renderResumen()">Todo</button></div>
    ${RF.y?`<select class="fin" aria-label="Mes" onchange="RF.m=this.value;renderResumen()"><option value="">Todo el año</option>${ms.map(m=>`<option value="${m}"${RF.m===m?' selected':''}>${MESES[+m-1]}</option>`).join('')}</select>`:''}
    <span class="sp"></span>
    <div class="chips no-print" role="group" aria-label="Detalle"><button class="chp${RF.det?' on':''}" onclick="RF.det=true;renderResumen()">Partidas y conceptos</button><button class="chp${RF.det?'':' on'}" onclick="RF.det=false;renderResumen()">Solo partidas</button></div>
    <button class="btn btn-sm no-print" onclick="apImprimir()" title="Imprimir el resumen o guardarlo en PDF (por ejemplo, para la asamblea)">🖨️ Imprimir</button>
  </div>`;
}
function apPeriodoTxt(){return RF.m?MESES[+RF.m-1]+' de '+RF.y:RF.y?'el año '+RF.y:'todo el historial';}
/* «Cuentas del año 2025» · «Cuentas de marzo de 2025» · «Cuentas de todo el historial» */
function apTituloCuentas(){return(S.org?S.org+' · ':'')+('Cuentas de '+apPeriodoTxt()).replace(/^Cuentas de el /,'Cuentas del ');}
function apBannerEjemplo(){
  return apBannerCarpeta()+(S.movs.some(m=>m.src==='ejemplo')?`<div class="note warn">👀 Estás viendo <b>datos de ejemplo</b> inventados para que pruebes la app. Se quitan solos al importar tu primer extracto. <button class="lnk" onclick="apQuitarEjemplo()">Quitar el ejemplo ahora</button></div>`:'');
}
function renderResumen(){
  const c=document.getElementById('content');
  if(!S.movs.length){c.innerHTML=apBienvenida();return;}
  const filtros=apResumenFiltros(),f={y:RF.y,m:RF.m};
  const st=apStats(f),eur=x=>E(x/100),res=st.i-st.g,sal=apSaldos(f),sinG=st.cat._g?st.cat._g.t:0,sinI=st.cat._i?st.cat._i.t:0;
  const conPz=apResumenConPresu(),pzI=conPz?apPresuTot(RF.y,'i'):0,pzG=conPz?apPresuTot(RF.y,'g'):0;
  const kpis=`<div class="kpi-grid">
    <div class="kpi"><div class="kpi-label">Ingresos</div><div class="kpi-val pos">${eur(st.i)}</div><div class="kpi-sub">${pzI?'de '+eur(pzI)+' presupuestados · '+P(st.i/pzI*100):esc(apPeriodoTxt())}</div></div>
    <div class="kpi"><div class="kpi-label">Gastos</div><div class="kpi-val">${eur(st.g)}</div><div class="kpi-sub">${pzG?'de '+eur(pzG)+' presupuestados · '+P(st.g/pzG*100):st.ge?'⚡ '+eur(st.ge)+' extraordinarios':st.nMeses>1?'media '+eur(st.g/st.nMeses)+' al mes':'&nbsp;'}</div></div>
    <div class="kpi"><div class="kpi-label">Resultado</div><div class="kpi-val ${res<0?'neg':'pos'}">${ES(res/100)}</div><div class="kpi-sub">${res<0?'déficit':'superávit'} · ingresos − gastos</div></div>
    <div class="kpi"><div class="kpi-label">Saldo en el banco</div><div class="kpi-val">${sal?E(sal.fin):'—'}</div><div class="kpi-sub">${sal?'el '+FD(sal.ff)+(sal.n>1?' · '+N(sal.n)+' cuentas':''):'sin saldos del banco'}</div></div>
    <div class="kpi clk${st.nSin?' warn':''}" onclick="goMovs({cat:'_',y:RF.y,m:RF.m})" title="Ver los movimientos sin clasificar"><div class="kpi-label">Sin clasificar</div><div class="kpi-val${st.nSin?' gold':''}">${N(st.nSin)}</div><div class="kpi-sub">${st.nSin?[sinG?eur(sinG)+' de gasto':'',sinI?eur(sinI)+' de ingreso':''].filter(Boolean).join(' · ')+' por clasificar':'todo clasificado ✓'}</div></div>
  </div>`;
  const notaExt=st.ge?`<div class="note warn">⚡ En ${esc(apPeriodoTxt())} hay <b>${eur(st.ge)}</b> de gastos <b>extraordinarios</b> (${N(st.nE)} movimiento${st.nE===1?'':'s'}). Suman en los totales y en el resultado, pero no en las medias al mes, el gráfico mes a mes ni la comparación entre años. <button class="lnk" onclick="goMovs({t:'e',y:RF.y,m:RF.m})">Verlos</button></div>`:'';
  c.innerHTML=apBannerEjemplo()+filtros+`<div class="print-tit">${esc(apTituloCuentas())}</div>`+kpis+apCuadresHTML(f)+notaExt+
    `<div class="tbl-wrap"><div class="tbl-hd"><h3>Ingresos por partida <span class="sub">· ${esc(apPeriodoTxt())}</span></h3><span class="sub no-print">Pulsa una fila para ver sus movimientos</span></div>${apTablaCuentas(st,'i')}</div>
    <div class="tbl-wrap"><div class="tbl-hd"><h3>Gastos por partida <span class="sub">· ${esc(apPeriodoTxt())}</span></h3><span class="sub no-print">Pulsa una fila para ver sus movimientos</span></div>${apTablaCuentas(st,'g')}</div>
    ${apEstadoHTML(st,sal)}
    <div class="card"><div class="tbl-hd"><h3>Gastos mes a mes${apHayExt(f.y)?' <span class="sub">· sin extraordinarios</span>':''}</h3><span class="sub no-print">${RF.y?'Pulsa un mes para verlo solo':'Pulsa un mes para elegirlo'}</span></div><div class="card-bd"><div class="fig" id="fig-meses"></div></div></div>
    ${apAniosHTML()}
    ${apMatriz(f)}`;
  apGraficoMeses(f);
}
/* Saldos del banco del periodo, sumando todas las cuentas: {ini, fin, fi, ff, n (cuentas), saltos} o null */
function apSaldos(f){
  const rs=apCuentas().map(c=>apCuadre(f,c)).filter(Boolean);
  if(!rs.length)return null;
  return{ini:r2(rs.reduce((s,r)=>s+cents(r.ini),0)/100),fin:r2(rs.reduce((s,r)=>s+cents(r.fin),0)/100),
    fi:rs.map(r=>r.fi).sort()[0],ff:rs.map(r=>r.ff).sort().pop(),n:rs.length,saltos:rs.reduce((s,r)=>s+r.saltos.length,0)};
}
/* Avisos del cuadre: solo si algo no encaja (si todo cuadra, lo dice el «Estado de cuentas») */
function apCuadresHTML(f){
  const cs=apCuentas(),rs=cs.map(c=>({c,cu:apCuadre(f,c)})).filter(x=>x.cu&&x.cu.saltos.length);
  if(!rs.length)return'';
  const una=cs.length===1;
  return`<div class="note warn">⚠ <b>El saldo del banco no cuadra${una?'':' en alguna cuenta'}</b>: puede faltar algún movimiento. Importa ese periodo otra vez para completarlo (los repetidos no se duplican).
    <ul style="margin:6px 0 0 18px">${rs.map(({c,cu})=>{const s=cu.saltos[0];return`<li>${una?'':'🏦 <b>'+esc(apCtaLbl(c))+'</b>: '}no cuadra en ${cu.saltos.length===1?'un punto':N(cu.saltos.length)+' puntos'}; el primero entre el ${FD(s.a.f)} y el ${FD(s.b.f)} («${esc(s.b.con)}»): faltan ${ES(s.d)} para que encaje.</li>`;}).join('')}</ul></div>`;
}
/* ESTADO DE CUENTAS del periodo: saldo inicial + ingresos − gastos (± lo que no cuenta, − lo apuntado a mano que no
   pasa por el banco) = saldo final, comparado con el saldo que da el banco */
function apEstadoHTML(st,sal){
  const eur=x=>E(x/100),res=st.i-st.g;
  const fila=(lbl,v,cls,sub)=>`<tr${cls?' class="'+cls+'"':''}><td>${lbl}${sub?'<div class="mut" style="font-size:11.5px">'+sub+'</div>':''}</td><td class="tn">${v}</td></tr>`;
  let h=fila('Ingresos','+'+eur(st.i),'')+fila('Gastos','−'+eur(st.g),'')+fila('<b>Resultado</b> ('+(res<0?'déficit':'superávit')+')','<b class="'+(res<0?'neg':'pos')+'">'+ES(res/100)+'</b>','tot');
  const cab=`<div class="tbl-hd"><h3>Estado de cuentas <span class="sub">· ${esc(apPeriodoTxt())}</span></h3><span class="sub">${sal&&sal.n>1?N(sal.n)+' cuentas sumadas':''}</span></div>`;
  if(!sal)return`<div class="tbl-wrap">${cab}<table class="est-tbl"><tbody>${h}</tbody></table><div class="card-bd mut" style="font-size:12px">Para ver el saldo inicial y el final hace falta un extracto con la columna de saldo.</div></div>`;
  const banco=Math.round(sal.ini*100)+(st.i-st.g)+st.x-st.man,dif=cents(sal.fin)-banco;
  h=fila('Saldo en el banco al empezar','<b>'+E(sal.ini)+'</b>','tot','antes del primer movimiento, del '+FD(sal.fi))+h;
  if(st.x)h+=fila('Movimientos internos (no cuentan)',ES(st.x/100),'','traspasos entre cuentas propias');
  if(st.man)h+=fila('Apuntes a mano que no pasan por el banco',ES(-st.man/100),'','p. ej. pagos en efectivo: cuentan en el resultado, pero no en el saldo');
  h+=fila('<b>Saldo en el banco al terminar</b>','<b>'+eur(banco)+'</b>','tot','calculado, el '+FD(sal.ff));
  const ok=dif===0&&!sal.saltos;
  return`<div class="tbl-wrap" id="estado">${cab}<table class="est-tbl"><tbody>${h}</tbody></table>
    <div class="card-bd"><span class="${ok?'okl':'kol'}">${ok?'✓ Coincide con el saldo que da el banco ('+E(sal.fin)+'): no falta ningún movimiento.':'⚠ El banco da '+E(sal.fin)+' ('+ES(dif/100)+' de diferencia): puede faltar algún movimiento.'}</span></div></div>`;
}
/* ¿Se enseña el presupuesto en el Resumen? Solo viendo un año entero que tenga presupuesto */
function apResumenConPresu(){return!!(RF.y&&!RF.m&&apHayPresu(RF.y));}
/* Tabla de ingresos o de gastos: una fila por partida y, debajo, sus conceptos (si RF.det). Con presupuesto,
   dos columnas más en las filas de partida: lo presupuestado y cuánto se ha ejecutado. */
function apTablaCuentas(st,tipo){
  const tot=tipo==='g'?st.g:st.i,med=st.nMeses>1,eur=x=>E(x/100),conPz=apResumenConPresu(),pz=conPz?apPresu(RF.y):{};
  const pzCel=(cls,pid,o)=>{if(!conPz)return'';if(cls!=='par'||pid[0]==='_')return'<td></td><td></td>';const v=cents(pz[pid]||0);return v?`<td class="tn">${eur(v)}</td><td class="tn${tipo==='g'&&o.t>v?' neg':''}">${P(o.t/v*100)}</td>`:'<td class="tn mut">—</td><td></td>';};
  const pars=S.partidas.filter(p=>p.t===tipo&&st.par[p.id]).map(p=>p.id);
  if(st.par['_'+tipo])pars.push('_'+tipo);
  if(!pars.length)return'<div class="card-bd mut">No hay '+(tipo==='g'?'gastos':'ingresos')+' en '+esc(apPeriodoTxt())+'.</div>';
  const mx=Math.max(1,...pars.map(id=>st.par[id].t));
  const per=`y:RF.y,m:RF.m,t:'${tipo}'`;
  const fila=(cls,nom,o,click,unk,pid)=>`<tr class="cat-row ${cls}" onclick="${click}">
      <td><span class="cat-name">${nom}</span></td>
      <td class="barc"><div class="hb${unk?' unk':''}${cls==='sub'?' sb':''}"><i style="width:${Math.max(0,o.t)/mx*100}%"></i></div></td>
      <td class="tn">${cls==='par'?'<b>'+eur(o.t)+'</b>':eur(o.t)}</td><td class="tn mut">${tot>0?P(o.t/tot*100):''}</td>
      ${med?`<td class="tn mut">${eur((o.t-o.e)/st.nMeses)}${o.e?' ⚡':''}</td>`:''}<td class="tn mut">${N(o.n)}</td>${pzCel(cls,pid||'_',o)}</tr>`;
  const rows=pars.map(pid=>{
    if(pid[0]==='_')return fila('par','❓ Sin clasificar',st.par[pid],`goMovs({cat:'_',${per}})`,true,pid);
    const p=apPar(pid);
    let h=fila('par',esc(p.e+' '+p.n),st.par[pid],`goMovs({cat:'p:${esc(pid)}',${per}})`,false,pid);
    if(RF.det)S.cats.filter(c=>c.p===pid&&st.cat[c.id]).forEach(c=>{h+=fila('sub',esc(c.n),st.cat[c.id],`goMovs({cat:'${esc(c.id)}',${per}})`);});
    return h;
  }).join('');
  const nMov=pars.reduce((s,id)=>s+st.par[id].n,0),te=tipo==='g'?st.ge:0;
  const tpz=conPz?apPresuTot(RF.y,tipo):0;
  return`<table><thead><tr><th>Partida${RF.det?' y concepto':''}</th><th></th><th class="tn">Total</th><th class="tn">%</th>${med?'<th class="tn">Media/mes</th>':''}<th class="tn">Movs.</th>${conPz?'<th class="tn" title="Presupuesto del año (🎯 Presupuesto)">Presupuesto</th><th class="tn" title="Lo real sobre lo presupuestado">Ejecutado</th>':''}</tr></thead>
    <tbody>${rows}</tbody><tfoot><tr><td>Total ${tipo==='g'?'gastos':'ingresos'}</td><td></td><td class="tn">${eur(tot)}</td><td class="tn">100 %</td>${med?`<td class="tn">${eur((tot-te)/st.nMeses)}</td>`:''}<td class="tn">${N(nMov)}</td>${conPz?`<td class="tn">${tpz?eur(tpz):'—'}</td><td class="tn">${tpz?P(tot/tpz*100):''}</td>`:''}</tr></tfoot></table>${med&&te?'<div class="card-bd mut" style="font-size:12px">⚡ La media al mes no cuenta los gastos extraordinarios.</div>':''}`;
}
function apGraficoMeses(f){
  const an=f.y;let meses;
  if(an){const ms=S.movs.filter(m=>m.f.startsWith(an)).map(m=>m.f.slice(0,7)).sort();meses=apMesesEntre(ms[0],ms[ms.length-1]);}
  else{const ms=S.movs.map(m=>m.f.slice(0,7)).sort();meses=apMesesEntre(ms[0],ms[ms.length-1]).slice(-36);}
  const g={},ge={};
  S.movs.forEach(m=>{if(apTipoMov(m)!=='g')return;const ym=m.f.slice(0,7),o=m.ext?ge:g;o[ym]=(o[ym]||0)-cents(m.imp);});
  const data=meses.map(ym=>({k:ym,lbl:an?MESES_C[+ym.slice(5)-1]:mesLbl(ym,true),tit:mesLbl(ym),v:(g[ym]||0)/100,ve:(ge[ym]||0)/100,sel:!!(f.m&&ym===an+'-'+f.m)}));
  apColumnas('fig-meses',data,{titulo:'Gastos de cada mes (sin extraordinarios)',sub:d=>d.ve?'Además, ⚡ '+E(d.ve)+' extraordinario (no incluido)':'',onClick:d=>{const[y,m]=d.k.split('-');if(RF.y===y&&RF.m===m)RF.m='';else{RF.y=y;RF.m=m;}renderResumen();}});
}
/* Filas de una tabla con varias columnas (meses o años): secciones de ingresos y de gastos, una fila por partida y,
   si RF.det, sus conceptos, y el resultado. col(movimiento) → columna o null; cel(céntimos, columna) → texto;
   totCel(céntimos) → texto de la columna de total. Devuelve el <tbody> y el <tfoot>. */
function apFilasMatriz(cols,col,cel,totCel){
  const t={g:{},i:{}};   // t[tipo]['p|partida' o 'c|concepto'][columna] = céntimos
  const add=(o,k,c,v)=>{const x=o[k]||(o[k]={});x[c]=(x[c]||0)+v;};
  S.movs.forEach(m=>{
    const c=col(m);if(c==null)return;
    const tp=apTipoMov(m);if(tp==='x')return;
    const v=tp==='g'?-cents(m.imp):cents(m.imp),[ci,pi]=apClaves(m);
    add(t[tp],'p|'+pi,c,v);if(m.cat)add(t[tp],'c|'+ci,c,v);
  });
  const suma=o=>cols.reduce((s,c)=>s+(o[c]||0),0);
  const fila=(cls,nom,o,click)=>`<tr class="cat-row ${cls}"${click?` onclick="${click}"`:''}><td style="white-space:nowrap">${nom}</td>${cols.map(c=>`<td class="tn">${cel(o[c]||0,c)}</td>`).join('')}<td class="tn">${cls==='par'?'<b>'+totCel(suma(o))+'</b>':totCel(suma(o))}</td></tr>`;
  const sec=tp=>{
    const pars=S.partidas.filter(p=>p.t===tp&&t[tp]['p|'+p.id]).map(p=>p.id);
    if(t[tp]['p|_'+tp])pars.push('_'+tp);
    const body=pars.map(pid=>{
      if(pid[0]==='_')return fila('par','❓ Sin clasificar',t[tp]['p|'+pid],`goMovs({cat:'_',t:'${tp}'})`);
      const p=apPar(pid);let h=fila('par',esc(p.e+' '+p.n),t[tp]['p|'+pid],`goMovs({cat:'p:${esc(pid)}',t:'${tp}'})`);
      if(RF.det)S.cats.filter(c=>c.p===pid&&t[tp]['c|'+c.id]).forEach(c=>{h+=fila('sub',esc(c.n),t[tp]['c|'+c.id],`goMovs({cat:'${esc(c.id)}',t:'${tp}'})`);});
      return h;
    }).join('');
    const tot={};pars.forEach(pid=>cols.forEach(c=>{tot[c]=(tot[c]||0)+((t[tp]['p|'+pid]||{})[c]||0);}));
    return{body,tot,hay:pars.length>0};
  };
  const I=sec('i'),G=sec('g');
  const cab=txt=>`<tr class="sec"><td colspan="${cols.length+2}">${txt}</td></tr>`;
  const totFila=(lbl,o)=>`<tr class="tot"><td>${lbl}</td>${cols.map(c=>`<td class="tn">${cel(o[c]||0,c)}</td>`).join('')}<td class="tn">${totCel(suma(o))}</td></tr>`;
  const res={};cols.forEach(c=>{res[c]=(I.tot[c]||0)-(G.tot[c]||0);});
  return`<tbody>${I.hay?cab('Ingresos')+I.body+totFila('Total ingresos',I.tot):''}${G.hay?cab('Gastos')+G.body+totFila('Total gastos',G.tot):''}</tbody>
    <tfoot>${totFila('Resultado (ingresos − gastos)',res)}</tfoot>`;
}
/* Detalle mes a mes por partida del año elegido (en euros redondeados) */
function apMatriz(f){
  if(!f.y||f.m)return'';
  const ms=S.movs.filter(m=>m.f.startsWith(f.y)).map(m=>m.f.slice(0,7)).sort();
  const meses=apMesesEntre(ms[0],ms[ms.length-1]);if(meses.length<2)return'';
  const cel=v=>v?N(v/100,0):'<span class="mut">·</span>';
  const t=apFilasMatriz(meses,m=>m.f.startsWith(f.y)?m.f.slice(0,7):null,cel,v=>N(v/100,0));
  return`<details class="tbl-wrap"><summary class="tbl-hd" style="cursor:pointer"><h3>Detalle mes a mes por partida <span class="sub">· ${esc(f.y)} · en euros, redondeado</span></h3></summary>
    <div style="overflow-x:auto"><table class="mx-tbl"><thead><tr><th>Partida${RF.det?' y concepto':''}</th>${meses.map(ym=>`<th class="tn">${MESES_C[+ym.slice(5)-1]}</th>`).join('')}<th class="tn">Total</th></tr></thead>${t}</table></div></details>`;
}
function apBienvenida(){
  return`<div class="hello"><h2>La contabilidad de ${esc(S.org||'la asociación')}, ordenada por partidas</h2>
    <p>Importa los movimientos de la cuenta del banco y la app los clasifica sola en <b>partidas</b> (cuotas, viajes, asambleas, servicios profesionales…) y, dentro de cada una, en <b>conceptos</b>. Los que no sepa clasificar los pones tú a mano o creas un filtro para que la próxima vez se hagan solos.</p>
    <ol class="steps">
      <li><span>Descarga el extracto de movimientos de la cuenta (el PDF de Caja Almendralejo, o un Excel o CSV de cualquier banco) e <b>impórtalo</b> en 📥 Importar extracto.</span></li>
      <li><span>Revisa los que queden <b>sin clasificar</b> en 📋 Movimientos: elige el concepto o pulsa 🪄 para crear un filtro.</span></li>
      <li><span>Mira el <b>Resumen</b>: ingresos y gastos por partida y concepto, el resultado del año y el saldo, que debe cuadrar con el banco. Puedes imprimirlo para la asamblea.</span></li>
      <li><span>Pulsa <b>💾 Guardar</b> de vez en cuando: descarga una copia de seguridad de los datos.</span></li>
    </ol>
    <div class="factions" style="justify-content:flex-start"><button class="btn bp-btn" onclick="goTab('importar')">📥 Importar el extracto del banco</button><button class="btn" onclick="apCargarEjemplo()">👀 Probar con datos de ejemplo</button></div>
    <p class="mut" style="font-size:12.5px;margin-top:14px">Los datos se quedan solo en este navegador, en tu ordenador: no se envían a ningún sitio.</p></div>`;
}
/* AÑO A AÑO: ingresos, gastos, resultado y saldo de cada año, y cada partida por año (todo el historial, no
   depende del año elegido arriba). Los años incompletos se comparan mejor con la media al mes. */
function apPorAnios(){
  const a={};
  S.movs.forEach(m=>{
    const y=m.f.slice(0,4),v=cents(m.imp),t=apTipoMov(m);
    const o=a[y]||(a[y]={g:0,ge:0,i:0,desde:m.f,hasta:m.f});
    if(m.f<o.desde)o.desde=m.f;if(m.f>o.hasta)o.hasta=m.f;
    if(t==='g'){o.g-=v;if(m.ext)o.ge-=v;}else if(t==='i')o.i+=v;
  });
  /* la media al mes (y la comparación entre años) no cuenta los extraordinarios */
  Object.entries(a).forEach(([y,o])=>{o.nMeses=apMesesEntre(o.desde.slice(0,7),o.hasta.slice(0,7)).length;o.med=o.nMeses?(o.g-o.ge)/o.nMeses:0;const s=apSaldos({y,m:''});o.sal=s?s.fin:null;});
  return a;
}
function apHayExt(y){return S.movs.some(m=>m.ext&&(!y||m.f.startsWith(y)));}
function apAniosHTML(){
  const a=apPorAnios(),ys=Object.keys(a).sort();
  if(!ys.length)return'';
  const eur=x=>E(x/100),med=RF.ma==='m';
  const tot={g:0,ge:0,i:0,n:0};ys.forEach(y=>{tot.g+=a[y].g;tot.ge+=a[y].ge;tot.i+=a[y].i;tot.n+=a[y].nMeses;});
  const hayE=tot.ge!==0;
  const filas=ys.map((y,k)=>{
    const o=a[y],ant=k?a[ys[k-1]]:null,res=o.i-o.g;
    const vr=ant&&ant.med>0?(o.med/ant.med-1)*100:null;
    const per=FD(o.desde).slice(0,5)+' – '+FD(o.hasta).slice(0,5);
    return`<tr class="cat-row${RF.y===y?' sel':''}" onclick="RF.y='${y}';RF.m='';renderResumen();window.scrollTo({top:0,behavior:'smooth'})" title="Ver ${y}">
      <td><b>${y}</b></td><td class="mut" style="white-space:nowrap">${per} · ${o.nMeses===1?'1 mes':N(o.nMeses)+' meses'}${o.nMeses<12?' <span class="badge bz">incompleto</span>':''}</td>
      <td class="tn">${eur(o.i)}</td><td class="tn"><b>${eur(o.g)}</b></td>${hayE?`<td class="tn">${o.ge?'⚡ '+eur(o.ge):'<span class="mut">—</span>'}</td>`:''}
      <td class="tn ${res<0?'neg':'pos'}">${ES(res/100)}</td><td class="tn">${eur(o.med)}</td>
      <td class="tn${vr==null?' mut':''}">${vr==null?'—':(vr>0?'▲ +':'▼ ')+N(vr,1)+' %'}</td>
      <td class="tn">${o.sal!=null?E(o.sal):'<span class="mut">—</span>'}</td></tr>`;
  }).join('');
  /* partida × año */
  const val=(v,y)=>med?(a[y].nMeses?v/a[y].nMeses:0):v;
  const cel=(v,y)=>v?eur(val(v,y)):'<span class="mut">—</span>';
  const totCel=v=>v?eur(med?(tot.n?v/tot.n:0):v):'<span class="mut">—</span>';
  const matriz=`<table class="mx-tbl"><thead><tr><th>Partida${RF.det?' y concepto':''}</th>${ys.map(y=>`<th class="tn">${y}${a[y].nMeses<12?' *':''}</th>`).join('')}<th class="tn">${med?'Media de todo':'Total'}</th></tr></thead>
    ${apFilasMatriz(ys,m=>med&&m.ext&&apTipoMov(m)==='g'?null:m.f.slice(0,4),cel,totCel)}</table>`;
  return`<div class="tbl-wrap" id="anios"><div class="tbl-hd"><h3>Año a año <span class="sub">· todo el historial · pulsa un año para verlo</span></h3></div>
    <table><thead><tr><th>Año</th><th>Periodo</th><th class="tn">Ingresos</th><th class="tn">Gastos</th>${hayE?'<th class="tn" title="Incluidos en «Gastos», pero no en la media ni en la comparación">⚡ Extraordinarios</th>':''}<th class="tn">Resultado</th><th class="tn"${hayE?' title="Sin contar los gastos extraordinarios"':''}>Gasto medio al mes${hayE?' *':''}</th><th class="tn" title="Gasto medio al mes comparado con el año anterior">Vs. año anterior</th><th class="tn" title="Saldo del banco tras el último movimiento del año">Saldo a fin de año</th></tr></thead>
    <tbody>${filas}</tbody>${ys.length>1?`<tfoot><tr><td>Total</td><td class="mut">${N(tot.n)} meses</td><td class="tn">${eur(tot.i)}</td><td class="tn">${eur(tot.g)}</td>${hayE?`<td class="tn">${tot.ge?'⚡ '+eur(tot.ge):'—'}</td>`:''}<td class="tn ${tot.i-tot.g<0?'neg':'pos'}">${ES((tot.i-tot.g)/100)}</td><td class="tn">${eur(tot.n?(tot.g-tot.ge)/tot.n:0)}</td><td></td><td></td></tr></tfoot>`:''}</table>
    <div class="tbl-hd" style="border-top:1px solid var(--bdr)"><h3>Cada partida por año</h3>
      <div class="chips no-print" role="group" aria-label="Cómo ver los importes"><button class="chp${med?'':' on'}" onclick="RF.ma='t';apAniosRedibuja()">Total del año</button><button class="chp${med?' on':''}" onclick="RF.ma='m';apAniosRedibuja()">Media al mes</button></div></div>
    <div style="overflow-x:auto">${matriz}</div>
    <div class="card-bd mut" style="font-size:12px">${hayE?'* El gasto medio al mes (y la «Media al mes» de cada partida) no cuenta los ⚡ extraordinarios; sí suman en «Gastos», en el resultado y en «Total del año». ':''}«Vs. año anterior» compara el gasto medio al mes${ys.some(y=>a[y].nMeses<12)?'; en los años incompletos (marcados con *) mira la «Media al mes»':''}.</div></div>`;
}
function apAniosRedibuja(){const el=document.getElementById('anios');if(el)el.outerHTML=apAniosHTML();}
/* IMPRIMIR: abriendo el archivo en el navegador, window.print() (con los estilos @media print). Dentro del visor de
   artefactos de claude.ai no se puede imprimir: se descarga el resumen como una página aparte («Cuentas APLO
   2025.html», con la capacidad «downloads») que, al abrirla en el navegador, sale lista para imprimir o guardar en PDF. */
function apHtmlImprimir(titulo){
  const css=[...document.querySelectorAll('style')].map(s=>s.textContent).join('\n');
  const c=document.getElementById('content').cloneNode(true);
  c.querySelectorAll('.no-print,.frow,details:not([open])').forEach(e=>e.remove());
  const tit=titulo||apTituloCuentas();
  return'<!DOCTYPE html><html lang="es" data-theme="light"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(tit)+'</title><style>'+css+
    '\nbody{display:block}#content{max-width:1100px;margin:0 auto}.print-tit{display:block;font-size:20px;font-weight:700;margin-bottom:14px}.cat-row{cursor:default}.pz-in{border:none;background:none}.acts-c{display:none}</style></head><body><div id="content">'+c.innerHTML+
    '</div><script>setTimeout(function(){window.print();},500)<\/script></body></html>';
}
async function apImprimir(titulo){
  let enVisor=false;try{enVisor=window.self!==window.top;}catch(_){enVisor=true;}
  if(!enVisor){window.print();return;}
  const nombre=((titulo||('Cuentas '+(S.org||'APLO')+' '+(RF.m?RF.y+'-'+RF.m:RF.y||'todo el historial'))).replace(/ · /g,' ')+'.html').replace(/[\\/:*?"<>|]+/g,'');
  let dl=null;try{dl=window.claude&&typeof window.claude.use==='function'?await window.claude.use('downloads'):null;}catch(_){}
  if(!dl){toast('Desde aquí no se puede imprimir: abre la app desde tu ordenador («'+apNombreApp()+'», con Chrome o Edge) y pulsa 🖨️',false,7000);return;}
  try{await dl.save({filename:nombre,data:apHtmlImprimir(titulo)});toast('🖨️ Descargado «'+nombre+'»: ábrelo en el navegador y se imprime (o guárdalo en PDF)',true,7000);}
  catch(e){toast('No se descargó el resumen para imprimir',false);}
}
/* Imprimir un documento suelto (acta, convocatoria, certificado, libro de actas…): html = el cuerpo.
   Abriendo el archivo en el navegador se imprime desde un marco oculto; dentro del visor de claude.ai se descarga
   como página («Acta 2026-01.html») que, al abrirla, sale lista para imprimir o guardar en PDF. */
let AP_ULT_DOC='';   // el último documento preparado (lo miran las pruebas)
const AP_DOC_CSS='body{font-family:Georgia,"Times New Roman",serif;color:#111;max-width:760px;margin:30px auto;padding:0 24px;line-height:1.55;font-size:15px}'+
  'h1{font-size:21px;text-align:center;margin:0 0 4px}h2{font-size:15px;text-align:center;font-weight:normal;margin:0 0 22px;color:#333}h3{font-size:15px;margin:20px 0 6px}'+
  '.pre{white-space:pre-wrap}.firmas{display:flex;justify-content:space-between;gap:40px;margin-top:50px}.firmas>div{flex:1;text-align:center}'+
  '.borr{color:#b00;font-weight:bold;letter-spacing:3px;text-align:center}.salto{page-break-after:always;break-after:page;height:1px}'+
  'table{border-collapse:collapse;width:100%;margin:10px 0}td,th{border:1px solid #999;padding:4px 8px;text-align:left}td.n{text-align:right;white-space:nowrap}'+
  '.cab{font-size:12.5px;color:#444;margin-bottom:26px}.pie{font-size:11.5px;color:#555;margin-top:30px}@page{margin:18mm}';
function apDocHtml(titulo,html){
  return'<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><title>'+esc(titulo)+'</title><style>'+AP_DOC_CSS+'</style></head><body>'+html+'</body></html>';
}
async function apImprimirDoc(titulo,html){
  const doc=apDocHtml(titulo,html);AP_ULT_DOC=doc;
  let enVisor=false;try{enVisor=window.self!==window.top;}catch(_){enVisor=true;}
  if(!enVisor){
    let fr=document.getElementById('ap-print-fr');if(fr)fr.remove();
    fr=document.createElement('iframe');fr.id='ap-print-fr';fr.setAttribute('aria-hidden','true');fr.style.cssText='position:fixed;width:0;height:0;border:0;right:0;bottom:0';
    document.body.appendChild(fr);
    fr.onload=()=>{try{fr.contentWindow.focus();fr.contentWindow.print();}catch(_){apDescargar(apNomArchivo(titulo)+'.html',new Blob([doc],{type:'text/html'}));}};
    fr.srcdoc=doc;return;
  }
  const nombre=apNomArchivo(titulo)+'.html';
  const ok=await apDescargar(nombre,new Blob([doc.replace('</body>','<script>setTimeout(function(){window.print();},500)<\/script></body>')],{type:'text/html'}));
  if(ok)toast('🖨️ Descargado «'+nombre+'»: ábrelo en el navegador y se imprime (o guárdalo en PDF)',true,7000);
}
