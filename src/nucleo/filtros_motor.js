/* MOTOR DE FILTROS: decide el concepto (y con él la partida) de cada movimiento
   Un filtro tiene una o varias opciones separadas por comas; basta con que se cumpla una.
   Una opción se cumple si el texto del movimiento contiene TODAS sus palabras, sueltas: en cualquier orden,
   aunque haya otras en medio, sin distinguir mayúsculas ni tildes y sin contar artículos ni preposiciones
   («MES ABRIL» encaja con «Mes de abril» y con «Mes abril 2026»). Cada palabra se busca completa («BAR» no
   encaja con «BARCELONA»), aunque puede ir pegada a números («MERCADONA1234»). Si una palabra se repite
   («MAS Y MAS»), tiene que aparecer las mismas veces. Además se mira el tipo (gasto / ingreso) y el importe
   exacto si se han indicado.
   Prioridad: primero tus filtros (en el orden de la lista), después los de serie. Gana el primero que encaja.
   Los movimientos puestos «a mano» (man=1) nunca los cambia un filtro. */
const AP_ARTICULOS=new Set('EL LA LOS LAS LO UN UNA UNOS UNAS DE DEL AL A Y E O U EN CON POR PARA'.split(' '));
function apReEsc(s){return s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');}
/* «MES DE ABRIL, NOMINA» → [['MES','ABRIL'],['NOMINA']] */
function apOpciones(txt){
  return String(txt||'').split(/[,;\n]+/).map(o=>{const ws=norm(o).split(' ').filter(Boolean),sig=ws.filter(w=>!AP_ARTICULOS.has(w));return sig.length?sig:ws;}).filter(ws=>ws.length);
}
function apCompila(r){
  const ops=apOpciones(r.txt);if(!ops.length)return null;
  const pr=ops.map(ws=>{
    const c={};ws.forEach(w=>{c[w]=(c[w]||0)+1;});
    return Object.entries(c).map(([w,n])=>{const s='(?:^| )'+apReEsc(w)+'(?=$| |[0-9])';return{re:new RegExp(s),n,reg:n>1?new RegExp(s,'g'):null};});
  });
  return{r,pr};
}
function apCumple(pr,hay){
  for(const p of pr){
    if(p.n===1){if(!p.re.test(hay))return false;}
    else{const m=hay.match(p.reg);if(!m||m.length<p.n)return false;}
  }
  return true;
}
/* Textos de un movimiento para los filtros. «todo» lleva además la descripción que le ha puesto el usuario (des) y lo
   que dicen sus facturas asociadas (proveedor, concepto y nota: así «TRANSFERENCIA INT» con la factura de «Obsequio
   navideño» va a Lotes de Navidad). Las notas del usuario (nota) no cuentan: son comentarios libres. Un número de
   cuenta de 20 dígitos lleva también su IBAN. dt: apDocsTexto() hecho una vez para todos (si no, se busca aquí). */
function apDocsTexto(){
  const mp=new Map();
  (S.docs||[]).forEach(d=>{const t=norm([d.emi,d.con,d.nota].filter(Boolean).join(' '));if(t)d.movs.forEach(id=>mp.set(id,(mp.has(id)?mp.get(id)+' ':'')+t));});
  return mp;
}
function apTextos(m,dt){
  const con=apNormCuentas(m.con),mov=apNormCuentas(m.mov),obs=apNormCuentas(m.obs),des=m.des?apNormCuentas(m.des):'';
  const doc=dt?(dt.get(m.id)||''):(S.docs||[]).some(d=>d.movs.includes(m.id))?(apDocsTexto().get(m.id)||''):'';
  return{con,mov,obs,des,doc,todo:[con,mov,obs,des,doc].filter(Boolean).join(' ')};
}
function apEncaja(c,m,tx){
  const r=c.r;
  if(r.signo==='g'&&!(m.imp<0))return false;
  if(r.signo==='i'&&!(m.imp>0))return false;
  if(r.imp!=null&&Math.abs(Math.abs(m.imp)-Math.abs(r.imp))>0.004)return false;
  const hay=tx[r.campo]||tx.todo;
  return c.pr.some(pr=>apCumple(pr,hay));
}
/* Filtros activos en orden de prioridad, ya preparados */
function apReglasActivas(){
  const ok=new Set(S.cats.map(c=>c.id));
  return[...S.reglas.filter(r=>!r.serie),...S.reglas.filter(r=>r.serie)]
    .filter(r=>r.on&&ok.has(r.cat)).map(apCompila).filter(Boolean);
}
function apClasifica(m,cs,tx){
  tx=tx||apTextos(m);
  for(const c of cs)if(apEncaja(c,m,tx))return c.r;
  return null;
}
/* Aplica los filtros a todos los movimientos que no se pusieron a mano. Devuelve cuántos cambiaron. */
function apAplicar(lista){
  const cs=apReglasActivas(),dt=apDocsTexto();let cambios=0;
  (lista||S.movs).forEach(m=>{
    if(m.man||apCerrado(m.f))return;   // un año cerrado no se vuelve a clasificar
    const r=apClasifica(m,cs,apTextos(m,dt)),cat=r?r.cat:'',reg=r?r.id:'';
    if(m.cat!==cat||m.reg!==reg)cambios++;
    m.cat=cat;m.reg=reg;
  });
  return cambios;
}
/* Cuántos movimientos encajan con un filtro (sin mirar la prioridad) y cuántos clasifica de verdad */
function apUsoReglas(){
  const cs=S.reglas.map(apCompila),u={},dt=apDocsTexto();
  S.reglas.forEach(r=>{u[r.id]={enc:0,usa:0};});
  S.movs.forEach(m=>{
    if(m.reg&&u[m.reg]&&!m.man)u[m.reg].usa++;
    const tx=apTextos(m,dt);
    cs.forEach(c=>{if(c&&apEncaja(c,m,tx))u[c.r.id].enc++;});
  });
  return u;
}
/* Palabras propuestas para crear un filtro a partir de un movimiento («TARJETA DBTO SERVIRED 8864 COMPRA HOTEL ATOCHA» →
   «HOTEL ATOCHA»). Si trae un IBAN («TRANS BANCA VIRTUAL A ES12 3456…»), se propone el IBAN: en el extracto de Caja
   Almendralejo es lo único que dice a quién va cada transferencia. */
const AP_VACIAS=new Set(('PAGO PAGOS CON TARJETA TARJ TARJETA CREDITO DEBITO COMPRA COMPRAS EN DE DEL LA LAS EL LOS A AL Y E POR '+
  'RECIBO RECIBOS ADEUDO ADEUDOS CARGO SU ABONO TRASPASO DESDE HACIA CUENTA TRANSFERENCIA TRANSFERENCIAS TRANSF RECIBIDA REALIZADA EMITIDA ORDENANTE BENEFICIARIO '+
  'BIZUM ENVIADO RECIBIDO OPERACION MOVIL INTERNET WEB ONLINE PAY S L SL SA S A SAU SLU SOCIEDAD LIMITADA ESPANA SPAIN ES '+
  'DOMICILIADO DOMICILIACION SEPA CUOTA FACTURA REF REFERENCIA N NUM MADRID BARCELONA VALENCIA SEVILLA '+
  'TRANS BANCA VIRTUAL DBTO SERVIRED DIRECTO').split(' '));
function apSugerir(m){
  const iban=apCuentaEnTexto([m.con,m.mov,m.obs].join(' '));if(iban)return iban;   // también «A 3001…» (20 dígitos sin «ES») → su IBAN
  const toks=norm([m.con,m.mov,m.obs].join(' ')).split(' ').filter(t=>t&&!/[0-9]/.test(t)&&!AP_VACIAS.has(t)&&t.length>1);
  if(!toks.length)return norm(m.con).split(' ').filter(t=>t&&!/^[0-9]+$/.test(t)).slice(0,2).join(' ');
  return toks.slice(0,3).join(' ');   // hasta tres palabras: «RTE HUERTA EXTREM», «HOTEL ATOCHA», nombre y apellidos de un Bizum
}
/* PROPUESTAS APRENDIDAS: para los movimientos sin clasificar, mira a quién van (su identificador de tercero: el IBAN o
   el nombre del comercio, apTerceroAuto) y cómo se clasificaron los demás movimientos con ese mismo tercero y signo
   (a mano, con filtros, con facturas o por las notas escritas en el PDF). Así, las notas del tesorero anterior sobre
   unos años sirven para los años sin notas: si a una cuenta se le pagaron siempre calendarios, el pago nuevo a esa
   cuenta también lo es. Devuelve [{k, ter (nombre), cat (el concepto más repetido), veces, de, otros:[[cat,n]…],
   notas:[…], pend:[movimientos sin clasificar], txt (texto del filtro), signo}]. Nada cambia hasta que el usuario acepta. */
let AP_PROP_NO=new Set();   // propuestas descartadas («No») en esta sesión
function apPropuestas(){
  const g=new Map(),mp=apTerMapa();
  S.movs.forEach(m=>{
    const a=apTerceroAuto(m);if(!a||a.k==='§BANCO'||!m.imp)return;
    const s=m.imp<0?'g':'i',k=a.k+'|'+s;
    if(!g.has(k))g.set(k,{k,ik:a.k,signo:s,hechos:[],pend:[],m});
    const x=g.get(k);if(m.cat)x.hechos.push(m);else if(!m.man)x.pend.push(m);
  });
  const out=[];
  g.forEach(x=>{
    if(!x.pend.length||!x.hechos.length||AP_PROP_NO.has(x.k))return;
    const cu=new Map();x.hechos.forEach(m=>cu.set(m.cat,(cu.get(m.cat)||0)+1));
    const orden=[...cu].sort((a,b)=>b[1]-a[1]),[cat,veces]=orden[0];
    const notas=[...new Set(x.hechos.filter(m=>m.cat===cat).map(m=>apObsUtil(m)||m.des||'').filter(Boolean))].slice(0,3);
    out.push({k:x.k,ter:apTercero(x.m,mp).n,cat,veces,de:x.hechos.length,otros:orden.slice(1),notas,pend:x.pend.sort(apCrono),txt:x.ik,signo:x.signo});
  });
  return out.sort((a,b)=>b.pend.length-a.pend.length||Math.abs(b.pend.reduce((s,m)=>s+m.imp,0))-Math.abs(a.pend.reduce((s,m)=>s+m.imp,0)));
}
