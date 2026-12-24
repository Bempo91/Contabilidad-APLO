/* CONTROL: que cada pago quede justificado y que lo ya presentado no cambie sin dejar rastro. Lo enseña ✅ Control
   (src/pestanas/control.js).
   · Semáforo de cada movimiento (apCtlMov): 'v' justificado · 'a' revisar · 'r' falta · 'n' no necesita justificante.
   · Avisos del año (apCtlAvisos): facturas repetidas, sin NIF, sin pago, saldo que no cuadra…
   · Registro de cambios: S.log = [{t (cuándo), q (quién, con servidor), k (qué cosa: id|campo), o (nombre de la cosa),
     c (campo), a (antes), b (después)}]. Lo escribe solo stor(), comparando con lo último guardado en el navegador.
   · Años cerrados: S.cierres = {'2025':{f, q, ini, fin, ent, sal, n, docs}} (saldos en céntimos). Un cambio que toque un
     año cerrado se deshace entero (apCtlGuardia, desde stor()): hay que reabrirlo, con un motivo que queda en el registro.
   · S.extr = [{id, nom, tipo, tam, h, y:[años], loc / a / srv}]: los extractos del banco (se guardan al importarlos). */
const AP_LOG_MAX=1500;
let AP_LOG_SALTA='',AP_CTL_PASO='';   // AP_LOG_SALTA: el próximo stor() es una copia abierta entera (una sola línea) · AP_CTL_PASO: año que se cierra o reabre
function apQuien(){return SRV.on&&SRV.yo?(SRV.yo.nombre||SRV.yo.email||''):'';}
function apLogPon(l){S.log.push({t:apAhora(),q:apQuien(),k:'',o:'',c:'',a:'',b:'',...l});if(S.log.length>AP_LOG_MAX)S.log=S.log.slice(-AP_LOG_MAX);}
/* Lo que se vigila de cada cosa: [campo, nombre, cómo se enseña] */
const AP_LOG_MOV=[['f','fecha',v=>FD(v)],['imp','importe',v=>ES(+v)],['con','descripción del banco'],['des','descripción'],['cat','concepto',(v,s)=>{const c=s.cats.find(x=>x.id===v);return c?c.n:'sin clasificar';}],
  ['nota','nota'],['nj','no lleva justificante',v=>v?'sí':'no'],['njm','por qué no lleva justificante'],['ext','extraordinario',v=>v?'sí':'no']];
const AP_LOG_DOC=[['num','nº'],['f','fecha',v=>FD(v)],['tot','total',v=>E((+v||0)/100)],['emi','proveedor'],['nif','NIF'],['nfac','nº de factura'],['con','concepto'],['nota','nota'],['h','archivo',v=>v?'huella '+String(v).slice(0,8):''],
  ['movs','pago',(v,s)=>(v||[]).map(id=>{const m=s.movs.find(x=>x.id===id);return m?ES(m.imp)+' del '+FD(m.f):'?';}).join(' + ')||'ninguno']];
const AP_LOG_HOJA=[['num','nº'],['nom','quién'],['obj','objeto'],['sal','salida',v=>FD(v)],['tot','total',v=>E((+v||0)/100)],['env','enviada',v=>v?FD(v):'no'],['doc','firmada',v=>v?'sí':'no']];
/* Diferencias entre dos listas: altas, bajas y campos que cambian */
function apLogDif(antes,ahora,campos,sa,sb,tipo,nombre){
  const A=new Map(antes.map(x=>[x.id,x])),B=new Map(ahora.map(x=>[x.id,x])),out=[],v=(x,k)=>JSON.stringify(x[k]==null?'':x[k]);
  const ver=(c,x,s)=>String(c[2]?c[2](x[c[0]],s):x[c[0]]==null?'':x[c[0]]);
  B.forEach((x,id)=>{const o=A.get(id);if(!o){out.push({k:id,o:nombre(x),c:'alta',a:'',b:'',tipo});return;}
    if(o===x)return;campos.forEach(c=>{if(v(o,c[0])!==v(x,c[0])&&(o[c[0]]||x[c[0]]))out.push({k:id+'|'+c[0],o:nombre(x),c:c[1],a:ver(c,o,sa),b:ver(c,x,sb),tipo,man:tipo!=='movimientos'||c[0]!=='cat'||x.man});});});
  A.forEach((x,id)=>{if(!B.has(id))out.push({k:id,o:nombre(x),c:'baja',a:'',b:'',tipo});});
  return out;
}
function apLogComparar(p){
  const nm=m=>'Movimiento del '+FD(m.f)+' · '+ES(m.imp)+' · '+apDes(m).slice(0,60),nd=d=>'Documento '+d.num+(d.emi?' · '+d.emi:''),nh=h=>'Hoja de gastos '+h.num+' · '+h.nom;
  const hj=s=>(s.hojas||[]).map(h=>({...h,tot:apHgTot(apHgNorm(h)).tot}));
  const ls=[...apLogDif(p.movs.filter(m=>m.src!=='ejemplo'),S.movs.filter(m=>m.src!=='ejemplo'),AP_LOG_MOV,p,S,'movimientos',nm),...apLogDif(p.docs||[],S.docs,AP_LOG_DOC,p,S,'documentos',nd),...apLogDif(hj(p),hj(S),AP_LOG_HOJA,p,S,'hojas de gastos',nh)];
  const pz=(s,y)=>Object.values((s.presu||{})[y]||{}).reduce((a,b)=>a+(+b||0),0);
  new Set([...Object.keys(p.presu||{}),...Object.keys(S.presu)]).forEach(y=>{if(JSON.stringify((p.presu||{})[y])!==JSON.stringify(S.presu[y]))ls.push({k:'presu|'+y,o:'Presupuesto de '+y,c:'suma de partidas',a:N(pz(p,y),2),b:N(pz(S,y),2),tipo:'presupuesto'});});
  /* muchos del mismo tipo a la vez (importar, un filtro nuevo): una sola línea */
  const gr=new Map();ls.forEach(l=>{const k=l.tipo+'|'+(l.man===false?'(con los filtros) ':'')+l.c;if(!gr.has(k))gr.set(k,[]);gr.get(k).push(l);});
  gr.forEach((l,k)=>{
    const[tp,c]=k.split('|');
    if(l.length>5){apLogPon({o:N(l.length)+' '+tp,c:c==='alta'?'añadidos':c==='baja'?'quitados':'cambia: '+c});return;}
    l.forEach(x=>{
      const u=S.log[S.log.length-1];
      /* lo mismo cambiado dos veces seguidas (al escribir): una línea, con lo que había al principio */
      if(u&&x.c!=='alta'&&x.c!=='baja'&&u.k===x.k&&u.q===apQuien()&&u.t.slice(0,8)===apAhora().slice(0,8)){u.b=x.b;if(u.a===u.b)S.log.pop();return;}
      apLogPon({k:x.k,o:x.o,c:c.startsWith('(')?c:x.c,a:x.a.slice(0,120),b:x.b.slice(0,120)});
    });
  });
}
/* ── Cierre de un año ── */
function apCerrado(f){return!!S.cierres[String(f||'').slice(0,4)];}
/* Todo lo que queda fijo de un año cerrado: sus movimientos, los documentos de sus pagos y su presupuesto */
function apCierreHuella(s,y){
  const ms=s.movs.filter(m=>m.f.startsWith(y)&&m.src!=='ejemplo'),ids=new Set(ms.map(m=>m.id));
  return JSON.stringify([ms.map(m=>[m.id,m.f,m.imp,m.sal,m.con,m.des||'',m.cat,m.nota||'',m.nj||0,m.njm||'',m.ext||0]).sort((a,b)=>a[0]<b[0]?-1:1),
    (s.docs||[]).filter(d=>d.movs.some(x=>ids.has(x))).map(d=>[d.id,d.num,d.f,d.tot,d.emi,d.nif,d.nfac,d.con,d.cl,d.nota,d.h,d.movs]).sort((a,b)=>a[0]<b[0]?-1:1),(s.presu||{})[y]||null]);
}
/* Desde stor(), antes de guardar. Devuelve false si el cambio toca un año cerrado: entonces S vuelve a lo guardado */
function apCtlGuardia(){
  let txt=null;try{txt=localStorage.getItem(apK(AP_LS));}catch(_){}
  const salta=AP_LOG_SALTA,paso=AP_CTL_PASO;AP_LOG_SALTA='';AP_CTL_PASO='';
  if(salta){apLogPon({o:salta});return true;}
  if(!txt)return true;
  let p;try{p=JSON.parse(txt);}catch(_){return true;}
  const cer=Object.keys(p.cierres||{}).filter(y=>y!==paso);
  const mal=cer.filter(y=>!S.cierres[y]||apCierreHuella(p,y)!==apCierreHuella(S,y));
  if(mal.length){
    S=apNorm(p);AP_TOAST_NO=true;
    setTimeout(()=>{AP_TOAST_NO=false;goTab(TAB);openModal(`<div class="mtitle">🔒 ${esc(mal[0])} está cerrado<button class="mclose" onclick="closeModal()" aria-label="Cerrar">✕</button></div>
      <p class="mtext">Ese cambio tocaba movimientos, facturas o el presupuesto de <b>${esc(mal.join(', '))}</b>, que ya está cerrado. <b>No se ha guardado nada</b> de lo último que has hecho.</p>
      <p class="mtext" style="margin-top:8px">Si hay que corregirlo, reabre el año (pide un motivo y queda apuntado), haz el cambio y vuelve a cerrarlo.</p>
      <div class="factions"><button class="btn" onclick="closeModal()">Dejarlo como está</button><button class="btn bp-btn" id="ctl-ir" onclick="closeModal();CTF.y='${esc(mal[0])}';goTab('control')">Ir a ✅ Control</button></div>`,'sm');},60);
    return false;
  }
  if(!(SRV.on&&!SRV.edita))apLogComparar(p);
  return true;
}
function apCierreDatos(y){
  const ms=S.movs.filter(m=>m.f.startsWith(y)),sal=apSaldos({y,m:''}),ids=new Set(ms.map(m=>m.id));let ent=0,sa=0;
  ms.forEach(m=>{const c=cents(m.imp);if(c>0)ent+=c;else sa-=c;});
  return{f:apHoy(),q:apQuien(),ini:sal?cents(sal.ini):null,fin:sal?cents(sal.fin):null,ent,sal:sa,n:ms.length,docs:S.docs.filter(d=>d.movs.some(x=>ids.has(x))).length};
}
function apCerrarAnio(y){
  const c=apCierreDatos(y);S.cierres[y]=c;
  apLogPon({o:'🔒 Año '+y+' cerrado',c:'saldo final',b:c.fin==null?'—':E(c.fin/100)});AP_CTL_PASO=y;stor();
}
function apReabrirAnio(y,mot){delete S.cierres[y];apLogPon({o:'🔓 Año '+y+' reabierto',c:'motivo',b:mot});AP_CTL_PASO=y;stor();}
/* ── Semáforo ── {c: 'v' | 'a' | 'r' | 'n', t: por qué, ds: sus documentos} */
function apCtlMov(m,dm){
  const ds=dm.get(m.id)||[],p=apParDe(m.cat),r=(c,t)=>({c,t,ds});
  if(!(m.imp<0))return m.cat?r('n','Ingreso: lo justifica el extracto del banco'):r('a','Ingreso sin clasificar');
  if(apTipoMov(m)==='x')return r('n','Entre cuentas propias');
  if(p&&p.id==='banco'&&!ds.length)return r('n','Gasto del banco: lo justifica el extracto');
  if(!ds.length){
    if(m.nj)return m.njm?r('v','No lleva justificante: '+m.njm):r('a','Marcado «no lleva justificante», pero sin decir por qué');
    return r('r',m.cat?'Falta la factura o el justificante':'Falta el justificante y está sin clasificar');
  }
  const mal=[];
  if(!m.cat)mal.push('sin clasificar');
  ds.forEach(d=>{
    if(!d.tot)mal.push(d.num+': sin importe');
    if(!(d.a||d.loc||d.srv))mal.push(d.num+': falta el archivo');
    if(d.hoja&&d.tipo==='application/pdf'&&d.fir===1)mal.push(d.num+': solo lleva una de las dos firmas');
    if(d.cl==='fac'&&!d.nif)mal.push(d.num+': factura sin el NIF del proveedor');
  });
  const x=ds.find(d=>d.tot&&apDocDescuadre(d));
  if(x)mal.push('pagado '+E(-m.imp)+' y '+(ds.length>1?'sus documentos suman '+E(ds.reduce((s,d)=>s+(d.tot||0),0)/100):'la factura es de '+E(x.tot/100)));
  return mal.length?r('a',mal.join(' · ')):r('v',ds.map(d=>d.num).join(', '));
}
function apCtl(y){
  const dm=apDocsPorMov(),l=S.movs.filter(m=>m.f.startsWith(y)).sort(apCrono).map(m=>({m,...apCtlMov(m,dm)})),t={v:0,a:0,r:0,n:0},e={v:0,a:0,r:0};
  l.forEach(x=>{t[x.c]++;if(x.m.imp<0&&x.c!=='n')e[x.c]-=cents(x.m.imp);});
  return{l,t,e,tot:e.v+e.a+e.r};
}
/* Facturas que parecen la misma: mismo proveedor y nº, o mismo proveedor, fecha y total (con archivos distintos) */
function apCtlRepetidas(){
  const gr=new Map();
  const mete=(k,d)=>{if(!gr.has(k))gr.set(k,[]);gr.get(k).push(d);};
  S.docs.forEach(d=>{const q=d.nif||norm(d.emi);if(!q||d.hg)return;const n=norm(d.nfac).replace(/ /g,'');if(n)mete('n|'+q+'|'+n,d);if(d.tot&&d.f)mete('t|'+q+'|'+d.f+'|'+d.tot,d);});
  const vistos=new Set(),out=[];
  gr.forEach((ds,k)=>{if(ds.length<2)return;const id=ds.map(d=>d.id).sort().join();if(vistos.has(id))return;vistos.add(id);
    out.push({ds,t:k[0]==='n'?'el mismo nº de factura ('+ds[0].nfac+')':'la misma fecha y el mismo total'});});
  return out;
}
/* Avisos del año: [{c: 'a' | 'r', t: html, b: [texto del botón, acción]}] */
function apCtlAvisos(y){
  const out=[],pon=(c,t,b)=>out.push({c,t,b}),del=S.docs.filter(d=>apDocAnio(d)===y);
  apCuentas().forEach(cta=>{const q=apCuadre({y,m:''},cta);if(q&&q.saltos.length)pon('r','El saldo del banco no cuadra en '+N(q.saltos.length)+(q.saltos.length===1?' punto':' puntos')+': el primero, entre el '+FD(q.saltos[0].a.f)+' y el '+FD(q.saltos[0].b.f)+' ('+ES(q.saltos[0].d)+'). Falta algún movimiento.',['Importar el extracto',"goTab('importar')"]);});
  /* el saldo final de un año tiene que ser el inicial del siguiente */
  const a=apSaldos({y:String(+y-1),m:''}),b=apSaldos({y,m:''});if(a&&b&&a.n===b.n&&cents(a.fin)!==cents(b.ini))pon('r','El saldo con el que empieza '+y+' ('+E(b.ini)+') no es el que quedó al final de '+(+y-1)+' ('+E(a.fin)+').',['Importar el extracto',"goTab('importar')"]);
  apCtlRepetidas().filter(g=>g.ds.some(d=>apDocAnio(d)===y)).forEach(g=>{
    const ms=new Set(g.ds.flatMap(d=>d.movs));
    pon(ms.size>1?'r':'a','<b>'+g.ds.map(d=>esc(d.num)).join(' y ')+'</b> ('+esc(g.ds[0].emi||g.ds[0].nif)+') tienen '+esc(g.t)+': comprueba que no sea la misma factura dos veces'+(ms.size>1?', porque están en <b>pagos distintos</b>':'')+'.',['Ver la segunda',"apDocModal('"+g.ds[g.ds.length-1].id+"')"]);});
  const sp=del.filter(d=>!d.movs.some(apMov));if(sp.length)pon('a',(sp.length===1?'1 documento no está unido':N(sp.length)+' documentos no están unidos')+' a ningún pago: '+sp.slice(0,6).map(d=>esc(d.num)).join(', ')+(sp.length>6?'…':'')+'.',['Elegir su pago',"FF.y='"+y+"';FF.e='sin';goTab('docs')"]);
  const hs=S.hojas.filter(h=>h.num.startsWith(y)&&!apHgDoc(h));if(hs.length)pon('a',(hs.length===1?'1 hoja de gastos está':N(hs.length)+' hojas de gastos están')+' sin la firmada: '+hs.slice(0,6).map(h=>esc(h.num)).join(', ')+'.',['Ver las hojas',"goTab('hojas')"]);
  const umb=cents(AP_UMBRAL_347),sn=ap347(y).filter(f=>f.tot>umb&&!f.t.no&&!f.t.nif);if(sn.length)pon('a','Modelo 347: '+(sn.length===1?'a 1 tercero que pasa':'a '+N(sn.length)+' terceros que pasan')+' de 3.005,06 € le'+(sn.length===1?'':'s')+' falta el NIF.',['Ver el 347',"goTab('m347')"]);
  const m=S.movs.filter(x=>x.src==='mano'&&x.f.startsWith(y)).length;if(m)pon('a',(m===1?'1 movimiento está apuntado':N(m)+' movimientos están apuntados')+' a mano (efectivo). El extracto no lo recoge: el justificante es la única prueba.',['Ver los movimientos',"goMovs({y:'"+y+"'})"]);
  return out;
}
/* ── La contabilidad mínima ── lo que basta para explicar un año a Hacienda sin libro diario ni balance.
   [{k, n, d, ok (true | false | null = no se sabe), t, b:[texto, acción]}] */
function apCtlMinimo(y){
  const c=apCtl(y),st=apStats({y}),fin=S.extr.filter(x=>x.y.includes(y)),sal=apSaldos({y,m:''}),lf=apFiscLista(y),d347=lf.l.find(o=>o.k==='347'),hecho=k=>apFiscDe(y,k).e==='hecho',no=k=>apFiscDe(y,k).e==='no',falta=c.t.r+c.t.a;
  const saltos=sal?sal.saltos:0,inv=apFiscDe(y,'inv');
  return[
    {k:'libro',n:'Libro de ingresos y gastos',d:'Todos los movimientos del banco, numerados, con su partida y su justificante. Lo hace la app.',ok:c.l.length>0&&!st.nSin&&!!sal&&!saltos,t:!c.l.length?'Sin movimientos':st.nSin?N(st.nSin)+' sin clasificar':saltos?'El saldo no cuadra':!sal?'Sin saldos del banco':'Completo: '+N(c.l.length)+' movimientos y cuadra con el banco',b:st.nSin?['Clasificar',"goMovs({cat:'_',y:'"+y+"'})"]:null},
    {k:'just',n:'Facturas y justificantes, uno por pago',d:'Numerados y unidos a su pago. Se guardan al menos 4 años, y mejor 6.',ok:c.l.length>0&&!falta,t:falta?N(c.t.r)+' sin justificante'+(c.t.a?' · '+N(c.t.a)+' por revisar':''):'Todos',b:falta?['Ver cuáles',"document.getElementById('ctl-lista').scrollIntoView({behavior:'smooth'})"]:null},
    {k:'extr',n:'Extractos del banco',d:'El PDF original del banco, que respalda el libro. Al importarlo, la app lo guarda.',ok:fin.length>0,t:fin.length?fin.map(x=>esc(x.nom)).join(', '):'Ninguno guardado',b:['Añadir el PDF','apExtrElegir()']},
    {k:'cuentas',n:'Resumen de cuentas aprobado en asamblea',d:'Una página: saldo inicial + ingresos − gastos = saldo final. Va en el expediente; guarda también el acta que lo aprueba.',ok:hecho('cuentas'),t:hecho('cuentas')?'Aprobado'+(apFiscDe(y,'cuentas').f?' (apuntado el '+FD(apFiscDe(y,'cuentas').f)+')':''):'Sin apuntar',b:hecho('cuentas')?null:['Ya está aprobado',"apCtlMarca('"+y+"','cuentas','hecho')"]},
    {k:'imp',n:'Impuestos: Modelo 347 e Impuesto de Sociedades',d:'Qué toca presentar y qué no, separando los ingresos exentos (cuotas, donativos) de los no exentos (intereses, ventas).',ok:(hecho('347')||no('347')||d347.apl===false)&&(hecho('200')||no('200')||lf.is.exento),t:[d347.apl?(hecho('347')?'347 presentado':no('347')?'347: no hace falta':'347 pendiente'):'347: no toca',lf.is.exento?'Sociedades: no se presenta':hecho('200')?'Sociedades presentado':no('200')?'Sociedades: no hace falta':'Sociedades: revisar'].join(' · '),b:['Ver Fiscalidad',"FI.y='"+y+"';goTab('fisc')"]},
    {k:'inv',n:'Lista de bienes (si los hay)',d:'Ordenador, impresora, mobiliario… qué es, cuándo se compró y cuánto costó. Si no hay, se dice y ya está.',ok:!!inv.nota,t:inv.nota?esc(inv.nota.slice(0,140)):'Sin apuntar',b:[inv.nota?'Cambiar':'Apuntar',"apCtlBienes('"+y+"')"]},
  ];
}
