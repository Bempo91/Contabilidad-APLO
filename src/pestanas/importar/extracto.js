/* IMPORTAR · ENTENDER EL EXTRACTO (Caja Almendralejo, BBVA, Santander y cualquiera con columnas parecidas)
   La cabecera se busca por nombre, así que vale para muchos bancos. El «Extracto de movimientos» en PDF de Caja
   Almendralejo trae: Fecha · Concepto · Valoración · Debe / Haber · Saldo (el concepto en una o dos líneas: la
   segunda dice a quién va o de quién viene el dinero, a menudo con su IBAN). Llega aquí ya convertido en filas
   por pdf.js (ver pdf.js de esta carpeta). «Fecha» es la del apunte en la cuenta (la que sigue el saldo) y es la
   que cuenta para los meses; «Valoración» (fecha valor) suele ser el día de la compra con tarjeta.
   El Excel del BBVA (F.Valor · Fecha · Concepto · Movimiento · Importe · Divisa · Disponible · Observaciones) y los
   PDF del Santander y de Trade Republic también se entienden. */
const AP_CAMPOS=[
  {k:'f',n:'Fecha',req:1,nom:['FECHA','FECHA OPERACION','F OPERACION','FECHA DE OPERACION','FECHA CONTABLE','F CONTABLE']},
  {k:'fv',n:'Fecha valor',nom:['F VALOR','FECHA VALOR','FECHA DE VALOR','F DE VALOR','VALORACION','F VALORACION','FECHA VALORACION']},
  {k:'con',n:'Descripción (concepto del banco)',nom:['CONCEPTO','DESCRIPCION','CONCEPTO DESCRIPCION','DETALLE DEL MOVIMIENTO','OPERACION','CONCEPTO OPERACION']},
  {k:'mov',n:'Movimiento',nom:['MOVIMIENTO','TIPO DE MOVIMIENTO','TIPO MOVIMIENTO','TIPO']},
  {k:'imp',n:'Importe',req:1,nom:['IMPORTE','IMPORTE EUR','IMPORTE EUROS','IMPORTE EN EUROS','CANTIDAD','DEBE HABER','CARGO ABONO']},
  {k:'cre',n:'Entrada / abono',nom:['ENTRADA DE DINERO','ENTRADA','ENTRADAS','INGRESO','INGRESOS','ABONO','ABONOS','HABER','CREDITO']},
  {k:'deb',n:'Salida / cargo',nom:['SALIDA DE DINERO','SALIDA','SALIDAS','PAGO','PAGOS','CARGO','CARGOS','DEBE','DEBITO']},
  {k:'div',n:'Divisa',nom:['DIVISA','MONEDA']},
  {k:'sal',n:'Saldo (Disponible)',nom:['DISPONIBLE','SALDO','SALDO DISPONIBLE','SALDO CONTABLE','SALDO EUR','BALANCE']},
  {k:'obs',n:'Observaciones',nom:['OBSERVACIONES','MAS DATOS','INFORMACION ADICIONAL','DETALLE','REFERENCIA','NOTAS DEL PDF','NOTAS']},
];
function apCelTxt(c){return String(c==null?'':c).replace(/\s+/g,' ').trim();}
/* Busca la fila de cabecera (en las 50 primeras) y a qué columna corresponde cada dato */
function apCabecera(filas){
  let best=null;
  for(let i=0;i<Math.min(filas.length,50);i++){
    const r=filas[i]||[],h=r.map(norm),map={};let sc=0;
    AP_CAMPOS.forEach(c=>{const j=h.findIndex((x,jj)=>x&&c.nom.includes(x)&&!Object.values(map).includes(jj));if(j>=0){map[c.k]=j;sc++;}});
    if(map.f==null&&map.fv!=null){map.f=map.fv;delete map.fv;}
    if(map.f!=null&&apHayImporte(map)&&(!best||sc>best.sc))best={fila:i,map,sc};
  }
  return best;
}
/* Importe: acepta números y textos «-1.234,56», «1234.56», «12,00-», «(12,00)», «−5 €» */
function apNumero(v){
  if(typeof v==='number')return Number.isFinite(v)?v:null;
  let s=String(v==null?'':v).trim().replace(/[\s €]|EUR/gi,'').replace(/[−–]/g,'-');
  if(!s)return null;
  let neg=false;
  if(/^\(.*\)$/.test(s)){neg=true;s=s.slice(1,-1);}
  if(/^[^-].*-$/.test(s)){neg=!neg;s=s.slice(0,-1);}
  const c=s.lastIndexOf(','),p=s.lastIndexOf('.');
  if(c>=0&&p>=0){if(c>p)s=s.replace(/\./g,'').replace(',','.');else s=s.replace(/,/g,'');}
  else if(c>=0){s=(s.split(',').length>2)?s.replace(/,/g,''):s.replace(',','.');}
  else if(p>=0&&s.split('.').length===2&&s.length-p-1===3&&!/^[-+]?0\./.test(s))s=s.replace('.','');
  else if(p>=0&&s.split('.').length>2)s=s.replace(/\./g,'');
  if(!/^[-+]?(\d+\.?\d*|\.\d+)$/.test(s))return null;
  const n=parseFloat(s);return neg?-n:n;
}
/* ¿Hay columna de importe? Una sola con signo, o dos separadas (entrada / salida) */
function apHayImporte(map){return map.imp!=null||map.cre!=null||map.deb!=null;}
/* Meses en texto (español e inglés): «27 nov 2026», «01 ene 2025», «30 sept 2026», «3 de marzo de 2026» */
const AP_MESES_TXT={ENE:1,ENERO:1,JAN:1,JANUARY:1,FEB:2,FEBRERO:2,FEBRUARY:2,MAR:3,MARZO:3,MARCH:3,ABR:4,ABRIL:4,APR:4,APRIL:4,
  MAY:5,MAYO:5,JUN:6,JUNIO:6,JUNE:6,JUL:7,JULIO:7,JULY:7,AGO:8,AGOSTO:8,AUG:8,AUGUST:8,SEP:9,SEPT:9,SET:9,SEPTIEMBRE:9,SETIEMBRE:9,SEPTEMBER:9,
  OCT:10,OCTUBRE:10,OCTOBER:10,NOV:11,NOVIEMBRE:11,NOVEMBER:11,DIC:12,DICIEMBRE:12,DEC:12,DECEMBER:12};
/* Fecha: «dd/mm/aaaa», «dd-mm-aa», «aaaa-mm-dd», «27 nov 2026» o número de serie de Excel → «aaaa-mm-dd» */
function apFecha(v){
  const ok=(y,m,d)=>{if(m<1||m>12||d<1)return null;const dm=new Date(Date.UTC(y,m,0)).getUTCDate();return d>dm?null:y+'-'+String(m).padStart(2,'0')+'-'+String(d).padStart(2,'0');};
  if(v instanceof Date&&!isNaN(v))return isoLocal(v);
  if(typeof v==='number'){if(v>20000&&v<80000)return new Date(Math.round((v-25569)*86400000)).toISOString().slice(0,10);return null;}
  const s=String(v==null?'':v).trim();
  let m=s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})(?:\D|$)/);
  if(m){let y=+m[3];if(y<100)y+=2000;return ok(y,+m[2],+m[1]);}
  m=s.match(/^(\d{4})[\-\/](\d{1,2})[\-\/](\d{1,2})(?:\D|$)/);
  if(m)return ok(+m[1],+m[2],+m[3]);
  m=norm(s).match(/^(\d{1,2}) (?:DE )?([A-Z]{3,10}) (?:DE )?(\d{2}|\d{4})(?: |$)/);
  if(m&&AP_MESES_TXT[m[2]]){let y=+m[3];if(y<100)y+=2000;return ok(y,AP_MESES_TXT[m[2]],+m[1]);}
  return null;
}
function apParsear(filas,cab){
  const M=cab.map,cel=(r,k)=>M[k]==null?'':r[M[k]],out=[];let omit=0;
  for(let i=cab.fila+1;i<filas.length;i++){
    const r=filas[i]||[];
    if(!r.some(c=>apCelTxt(c)))continue;
    const f=apFecha(cel(r,'f'));
    let imp=M.imp!=null?apNumero(cel(r,'imp')):null;
    if(M.imp==null){   // dos columnas: entrada (+) y salida (−)
      const c=M.cre!=null?apNumero(cel(r,'cre')):null,d=M.deb!=null?apNumero(cel(r,'deb')):null;
      if(c!=null||d!=null)imp=Math.abs(c||0)-Math.abs(d||0);
    }
    if(!f||imp==null){omit++;continue;}
    const sal=M.sal!=null?apNumero(cel(r,'sal')):null;
    out.push({f,fv:M.fv!=null?(apFecha(cel(r,'fv'))||''):'',con:apCelTxt(cel(r,'con')),mov:apCelTxt(cel(r,'mov')),obs:apCelTxt(cel(r,'obs')),
      imp:r2(imp),sal:sal==null?null:r2(sal),div:apCelTxt(cel(r,'div'))||'EUR',fila:i+1});
  }
  return{movs:out,omit};
}
/* Pone los movimientos en orden cronológico. El sentido del archivo se deduce del saldo
   (cada saldo = el anterior + el importe) y, si no hay saldo, de las fechas. */
function apCronologico(ms){
  if(ms.length<2)return ms.map((m,i)=>(m.sq=i,m));
  const sig=(a,b)=>a.sal!=null&&b.sal!=null&&cents(b.sal)===cents(a.sal)+cents(b.imp);
  let fw=0,bw=0;
  for(let i=1;i<ms.length;i++){if(sig(ms[i-1],ms[i]))fw++;if(sig(ms[i],ms[i-1]))bw++;}
  const asc=(fw||bw)?fw>=bw:ms[0].f<=ms[ms.length-1].f;
  const r=asc?ms.slice():ms.slice().reverse();
  r.forEach((m,i)=>{m.sq=i;});
  r.sort((a,b)=>a.f<b.f?-1:a.f>b.f?1:a.sq-b.sq);
  r.forEach((m,i)=>{m.sq=i;});
  return r;
}
/* Saltos de saldo dentro del archivo (señal de que falta algún movimiento o de un dato raro) */
function apSaltos(ms){
  const s=[];
  for(let i=1;i<ms.length;i++){const a=ms[i-1],b=ms[i];if(a.sal==null||b.sal==null)continue;const d=cents(b.sal)-cents(a.sal)-cents(b.imp);if(d)s.push({a,b,d:d/100});}
  return s;
}
/* Clave antirepetidos: fecha + importe + saldo + concepto, y el número de vez que se repite en el archivo
   (dos cafés iguales el mismo día son dos movimientos distintos) */
function apClaveBase(m){return m.f+'|'+cents(m.imp)+'|'+(m.sal==null?'':cents(m.sal))+'|'+norm(m.con).slice(0,40);}
function apMarcarRepetidos(ms){
  const occ={},ya=new Set(S.movs.filter(m=>m.k).map(m=>m.k));
  ms.forEach(m=>{const b=apClaveBase(m);occ[b]=(occ[b]||0)+1;m.k=b+'#'+occ[b];m.dup=ya.has(m.k);});
}
/* IBAN y nombre de la cuenta: el primer IBAN español que aparece en las primeras líneas del extracto */
const AP_BANCOS={'3001':'Caja Almendralejo','0049':'Santander','0182':'BBVA','2100':'CaixaBank','0081':'Sabadell','0128':'Bankinter','1465':'ING',
  '0073':'Openbank','2085':'Ibercaja','0239':'EVO','1586':'Trade Republic','3058':'Cajamar','2080':'Abanca','2095':'Kutxabank',
  '0061':'Banca March','0216':'Targobank','1491':'Triodos','0186':'Mediolanum','3035':'Laboral Kutxa','0019':'Deutsche Bank',
  '2103':'Unicaja','0237':'Cajasur'};
function apIban(txt){
  const m=String(txt||'').toUpperCase().match(/\bES\s?\d{2}(?:\s?\d){20}\b/);
  return m?m[0].replace(/\s+/g,''):'';
}
function apNombreCuenta(iban){return iban?(AP_BANCOS[iban.slice(4,8)]||'Cuenta')+' ···'+iban.slice(-4):'';}
