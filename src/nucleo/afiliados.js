/* AFILIADOS Y CUOTAS: el censo de la sección y lo que se espera cobrar (cuota de afiliado) y pagar a FELO (cuota
   federativa por afiliado), comparado con lo que de verdad aparece en el banco.
   S.socios = [{id, n (nombre y apellidos), dni, num (nº de afiliado), alta (aaaa-mm-dd o '' si no se sabe), baja ('' = de
     alta), pago ('nom' descontada en nómina · 'ban' por el banco · 'no' no paga cuota), iban (si paga por el banco: para
     reconocer sus transferencias), email, tel, obs}]
   S.cuotas = {aplo:[{desde:'aaaa-mm', imp: € al mes por afiliado}], felo:[{desde:'aaaa', imp: € al año por afiliado}],
     fcuenta ('ini' afiliados a 1 de enero · 'fin' a 31 de diciembre · 'med' media del año), desf (0 · 1 = la empresa ingresa
     las cuotas de la nómina al mes siguiente)}
   Un afiliado cuenta en un mes si estuvo de alta algún día de ese mes. Los nombres de los afiliados son datos especialmente
   protegidos (RGPD): solo van en S (el navegador, la copia 💾 y el servidor de la asociación), nunca en el código. */
const AP_PAGOS={nom:'Nómina',ban:'Banco',no:'No paga'};
function apSocioNorm(s){
  return{id:s.id||'',n:String(s.n||'').trim(),dni:String(s.dni||'').toUpperCase().replace(/[\s.\-]/g,''),num:String(s.num||'').trim(),
    alta:s.alta||'',baja:s.baja||'',pago:AP_PAGOS[s.pago]?s.pago:'nom',iban:String(s.iban||'').toUpperCase().replace(/\s/g,''),
    email:String(s.email||'').trim(),tel:String(s.tel||'').trim(),obs:String(s.obs||'').trim()};
}
function apCuotasNorm(c){
  c=c&&typeof c==='object'?c:{};
  const lista=(a,re)=>(Array.isArray(a)?a:[]).filter(x=>x&&re.test(String(x.desde))&&+x.imp>=0).map(x=>({desde:String(x.desde),imp:r2(x.imp)})).sort((a,b)=>a.desde<b.desde?-1:1);
  return{aplo:lista(c.aplo,/^\d{4}-\d{2}$/),felo:lista(c.felo,/^\d{4}$/),fcuenta:['ini','fin','med'].includes(c.fcuenta)?c.fcuenta:'ini',desf:c.desf?1:0};
}
function apSocio(id){return S.socios.find(s=>s.id===id)||null;}
/* Último día de un mes «aaaa-mm» */
function apFinMes(ym){const[y,m]=ym.split('-').map(Number);return ym+'-'+String(new Date(Date.UTC(y,m,0)).getUTCDate()).padStart(2,'0');}
/* ¿De alta en esa fecha? ¿Algún día de ese mes? */
function apSocioActivo(s,f){return(!s.alta||s.alta<=f)&&(!s.baja||s.baja>f);}
function apSocioEnMes(s,ym){return(!s.alta||s.alta<=apFinMes(ym))&&(!s.baja||s.baja>=ym+'-01');}
function apSociosEn(f){return S.socios.filter(s=>apSocioActivo(s,f));}
/* Cuota de afiliado vigente en un mes (€ al mes) y cuota FELO de un año (€ por afiliado) */
function apCuotaMes(ym){let v=null;S.cuotas.aplo.forEach(c=>{if(c.desde<=ym)v=c.imp;});return v;}
function apCuotaFelo(y){let v=null;S.cuotas.felo.forEach(c=>{if(c.desde<=y)v=c.imp;});return v;}
/* Meses de alta de un afiliado en un año (los que cuentan para la cuota) */
function apSocioMeses(s,y){return Array.from({length:12},(_,i)=>y+'-'+String(i+1).padStart(2,'0')).filter(ym=>apSocioEnMes(s,ym));}
/* Lo que se espera cobrar en un mes, en céntimos: por nómina y por el banco */
function apCuotaEsperada(ym){
  const c=apCuotaMes(ym),o={nom:0,ban:0,n:0,nNom:0,nBan:0};
  S.socios.forEach(s=>{if(!apSocioEnMes(s,ym))return;o.n++;if(s.pago==='no')return;
    if(s.pago==='ban')o.nBan++;else o.nNom++;if(c!=null)o[s.pago==='ban'?'ban':'nom']+=cents(c);});
  return o;
}
/* Cuotas recibidas en un mes (lo clasificado en la partida «Cuotas de afiliados»), en céntimos; con desf, las de la
   nómina se cuentan en el mes anterior al del ingreso */
function apCuotaRecibida(ym){
  const o={nom:0,ban:0,otr:0};
  const sig=(()=>{const[y,m]=ym.split('-').map(Number);return m===12?(y+1)+'-01':y+'-'+String(m+1).padStart(2,'0');})();
  S.movs.forEach(m=>{
    const c=apCat(m.cat);if(!c||c.p!=='cuotas')return;
    const mesNom=S.cuotas.desf?sig:ym;
    if(m.cat==='cuo_nom'){if(m.f.startsWith(mesNom))o.nom+=cents(m.imp);}
    else if(m.f.startsWith(ym)){if(m.cat==='cuo_dir')o.ban+=cents(m.imp);else o.otr+=cents(m.imp);}
  });
  return o;
}
/* Afiliados que cuentan para la cuota de FELO de un año, según S.cuotas.fcuenta */
function apSociosFelo(y){
  const fc=S.cuotas.fcuenta;
  if(fc==='fin')return apSociosEn(y+'-12-31').length;
  if(fc==='med'){const t=S.socios.reduce((a,s)=>a+apSocioMeses(s,y).length,0);return Math.round(t/12*100)/100;}
  return apSociosEn(y+'-01-01').length;
}
function apFeloEsperada(y){return apFeloDe(S.socios,S.cuotas,y);}
/* Cuota de FELO esperada con un censo y unas cuotas cualesquiera (para sumar secciones) */
function apFeloDe(socios,cuotas,y){
  let c=null;cuotas.felo.forEach(x=>{if(x.desde<=y)c=x.imp;});if(c==null)return null;
  const en=f=>socios.filter(s=>apSocioActivo(s,f)).length;
  const n=cuotas.fcuenta==='fin'?en(y+'-12-31'):cuotas.fcuenta==='med'?socios.reduce((a,s)=>a+apSocioMeses(s,y).length,0)/12:en(y+'-01-01');
  return Math.round(n*cents(c));
}
/* Pagado a FELO en un año (concepto «Cuota de la federación»), en céntimos (positivo) */
function apFeloPagada(y){return-S.movs.filter(m=>m.cat==='fed_cuo'&&m.f.startsWith(y)).reduce((a,m)=>a+cents(m.imp),0);}
const AP_NOMBRE_NO=new Set(['DE','DEL','LA','LAS','LOS','Y','EL','D','DA','DO','DONA','DON','SR','SRA']);
function apNombrePalabras(n){return norm(n).split(' ').filter(w=>w.length>1&&!AP_NOMBRE_NO.has(w));}
/* Ingresos del banco que son de un afiliado: por su IBAN o porque traen su nombre (al menos nombre y un apellido) */
function apSocioDeMov(m,idx){
  if(!(m.imp>0)||m.src==='mano')return null;
  idx=idx||apSociosIndice();
  const a=apTerceroAuto(m);if(a&&idx.iban.has(a.k))return idx.iban.get(a.k);
  const t=' '+norm([m.con,m.mov,m.obs].filter(Boolean).join(' '))+' ';
  for(const x of idx.nom){if(x.ws.filter(w=>t.includes(' '+w+' ')).length>=x.min)return x.s;}
  return null;
}
function apSociosIndice(){
  const iban=new Map(),nom=[];
  S.socios.forEach(s=>{
    if(s.iban)iban.set(s.iban,s);
    const ws=apNombrePalabras(s.n);if(ws.length>=2)nom.push({s,ws,min:Math.min(3,ws.length)});
  });
  nom.sort((a,b)=>b.ws.length-a.ws.length);
  return{iban,nom};
}
/* Movimientos de cada afiliado (Map id → [movs]) en un año ('' = todos) */
function apSociosMovs(y){
  const idx=apSociosIndice(),out=new Map();
  if(!idx.iban.size&&!idx.nom.length)return out;
  S.movs.forEach(m=>{if(y&&!m.f.startsWith(y))return;const s=apSocioDeMov(m,idx);if(s){if(!out.has(s.id))out.set(s.id,[]);out.get(s.id).push(m);}});
  return out;
}
/* Cuota de un año para el certificado de la Renta: lo que pagó por el banco (si paga así y hay ingresos suyos) o los
   meses de alta por la cuota de cada mes. Devuelve {c (céntimos), meses, por: 'banco' | 'cuota'} */
function apSocioCuotaAnio(s,y,movs){
  if(s.pago==='no')return{c:0,meses:0,por:'no'};
  const meses=apSocioMeses(s,y);
  if(s.pago==='ban'&&movs&&movs.length)return{c:movs.reduce((a,m)=>a+cents(m.imp),0),meses:meses.length,por:'banco'};
  return{c:meses.reduce((a,ym)=>a+cents(apCuotaMes(ym)||0),0),meses:meses.length,por:'cuota'};
}
/* ── Importar la lista de afiliados de un Excel o CSV ──
   La cabecera se busca por nombre (Nombre, Apellidos, DNI, Nº, Alta, Baja, Correo, Teléfono, Pago, IBAN, Observaciones). */
const AP_SOC_COLS=[
  ['n',/^(NOMBRE Y APELLIDOS|APELLIDOS Y NOMBRE|NOMBRE APELLIDOS|APELLIDOS NOMBRE|NOMBRE COMPLETO|AFILIADO|AFILIADA|AFILIADO A|NOMBRE)$/],
  ['ap',/^(APELLIDOS|PRIMER APELLIDO|APELLIDO|APELLIDO 1|APELLIDO1)$/],
  ['ap2',/^(SEGUNDO APELLIDO|APELLIDO 2|APELLIDO2)$/],
  ['dni',/^(DNI|NIF|DNI NIF|NIF DNI|DOCUMENTO|NIE|DNI NIE)$/],
  ['num',/^(N|NO|NUM|NUMERO|N AFILIADO|NUMERO AFILIADO|NUMERO DE AFILIADO|N DE AFILIADO|CODIGO|N SOCIO|NUMERO DE SOCIO|SOCIO)$/],
  ['alta',/^(ALTA|FECHA ALTA|FECHA DE ALTA|F ALTA|INGRESO|FECHA INGRESO|FECHA DE INGRESO|FECHA AFILIACION)$/],
  ['baja',/^(BAJA|FECHA BAJA|FECHA DE BAJA|F BAJA)$/],
  ['email',/^(EMAIL|E MAIL|CORREO|CORREO ELECTRONICO|MAIL)$/],
  ['tel',/^(TELEFONO|MOVIL|TLF|TFNO|TEL|TELEFONO MOVIL)$/],
  ['pago',/^(PAGO|FORMA DE PAGO|FORMA PAGO|COBRO|MODO DE PAGO|CUOTA)$/],
  ['iban',/^(IBAN|CUENTA|N CUENTA|NUMERO DE CUENTA|CUENTA BANCARIA)$/],
  ['obs',/^(OBSERVACIONES|NOTAS|NOTA|COMENTARIOS)$/]];
function apSocCabecera(filas){
  for(let i=0;i<Math.min(filas.length,20);i++){
    const r=(filas[i]||[]).map(c=>norm(String(c==null?'':c)).replace(/[º°ª]/g,'').trim()),map={};
    r.forEach((t,j)=>{const k=AP_SOC_COLS.find(([,re])=>re.test(t));if(k&&map[k[0]]==null)map[k[0]]=j;});
    if(map.n!=null||(map.ap!=null&&map.dni!=null))return{fila:i,map};
  }
  return null;
}
function apSocParsear(filas){
  const cab=apSocCabecera(filas);if(!cab)return null;
  const M=cab.map,cel=(r,k)=>M[k]==null?'':String(r[M[k]]==null?'':r[M[k]]).trim(),out=[];
  for(let i=cab.fila+1;i<filas.length;i++){
    const r=filas[i]||[];
    let n=cel(r,'n');const ap=[cel(r,'ap'),cel(r,'ap2')].filter(Boolean).join(' ');
    if(ap)n=n?n+' '+ap:ap;
    n=n.replace(/\s+/g,' ').trim();
    if(/^([^,]+),\s*(.+)$/.test(n))n=n.replace(/^([^,]+),\s*(.+)$/,'$2 $1');   // «Apellidos, Nombre» → «Nombre Apellidos»
    if(!n||!/[A-Za-zÁÉÍÓÚÑáéíóúñ]/.test(n))continue;
    const fv=v=>{if(v==null||v==='')return'';return apFecha(typeof v==='number'?v:String(v))||'';};
    const pv=norm(cel(r,'pago'));
    out.push(apSocioNorm({n,dni:cel(r,'dni'),num:cel(r,'num'),alta:fv(M.alta!=null?r[M.alta]:''),baja:fv(M.baja!=null?r[M.baja]:''),
      email:cel(r,'email'),tel:cel(r,'tel'),iban:apIban(cel(r,'iban'))||'',obs:cel(r,'obs'),
      pago:/NOMINA/.test(pv)?'nom':/BANC|TRANSF|DOMICIL|RECIBO|CUENTA/.test(pv)?'ban':/^(NO|EXENT|SIN)/.test(pv)?'no':'nom'}));
  }
  return{lista:out,cols:Object.keys(M)};
}
/* ¿Es el mismo afiliado? Por DNI o, si no hay, por el nombre completo */
function apSocioIgual(a,b){if(a.dni&&b.dni)return a.dni===b.dni;return norm(a.n)===norm(b.n);}
