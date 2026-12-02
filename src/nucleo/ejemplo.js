/* DATOS DE EJEMPLO: unos meses inventados de la cuenta de una asociación, para probar la app sin datos reales.
   Imitan cómo escribe los movimientos el extracto de Caja Almendralejo. Los IBAN y las cantidades son inventados.
   Se marcan con src='ejemplo' y se quitan solos al importar el primer extracto real. */
function apEjemploMovs(){
  const hoy=apHoy(),[hy,hm]=hoy.split('-').map(Number),out=[];
  let seed=11;const rnd=()=>{seed=(seed*16807)%2147483647;return(seed-1)/2147483646;};
  const meses=[];for(let k=13;k>=0;k--){let y=hy,m=hm-k;while(m<1){m+=12;y--;}meses.push([y,m]);}
  meses.forEach(([y,m],mi)=>{
    const dm=new Date(Date.UTC(y,m,0)).getUTCDate(),fd=d=>y+'-'+String(m).padStart(2,'0')+'-'+String(Math.min(d,dm)).padStart(2,'0');
    const add=(d,con,imp)=>{const f=fd(d);if(f<=hoy)out.push({f,con,imp:r2(imp)});};
    add(28,'ABONO TRANSFERENCIAS CENTRALES NUCLEARES ALMARAZ TR',1675-(mi>2?25:0)-(mi>8?25:0));
    if(m===1)add(5,'ADEUDO DIRECTO SEPA Sociedad Estatal de Correos y',-88.6);
    if(m===3)add(6,'ADEUDO DIRECTO SEPA MACONSA TGN SLU',-36.3);
    if(m===3||m===10)add(12,'TARJETA DBTO SERVIRED 0000 COMPRA RTE. HUERTA EXTREM',-(290+rnd()*80));
    if(mi===8){add(14,'TARJETA DBTO SERVIRED 0000 COMPRA HOTEL CENTRO MADRID',-142.5);add(14,'TARJETA DBTO SERVIRED 0000 COMPRA PARKING ESTACION',-24.6);add(15,'TARJETA DBTO SERVIRED 0000 COMPRA RESTAURANTE LA PLAZA',-61.2);}
    if(mi%3===1){add(20,'TRANS BANCA VIRTUAL A ES0000000000000000000001',-(160+Math.round(rnd()*120)));add(20,'COMISION TRANSFERENCIAS',-1.5);}
    if(m===9)add(5,'CUOTA TARJETA 0000 CUOTA TARJ',-25);
    if(m===12){add(18,'TRANS BANCA VIRTUAL A ES0000000000000000000002',-15420.75);add(18,'COMISION TRANSFERENCIAS',-30.84);}
    if(mi===5||mi===11)add(9,'TARJETA DBTO SERVIRED 0000 COMPRA FLORISTERIA EL JARDIN',-95);
  });
  out.sort((a,b)=>a.f<b.f?-1:a.f>b.f?1:0);
  let sal=24850;
  return out.map((m,i)=>{sal=r2(sal+m.imp);return{id:'e'+i,f:m.f,fv:m.f,con:m.con,mov:'',obs:'',imp:m.imp,sal,div:'EUR',cat:'',man:0,reg:'',nota:'',src:'ejemplo',k:'',lote:'',sq:i};});
}
function apCargarEjemplo(){
  if(S.movs.some(m=>m.src!=='ejemplo')){toast('Ya tienes movimientos de verdad: el ejemplo no se carga para no mezclarlos',false);return;}
  const ms=apEjemploMovs();apAplicar(ms);
  S.movs=ms;stor();RF={y:null,m:'',ma:'t',det:true};goTab('resumen');toast('👀 Datos de ejemplo cargados');
}
function apQuitarEjemplo(){S.movs=S.movs.filter(m=>m.src!=='ejemplo');stor();goTab(TAB);toast('Datos de ejemplo quitados');}
