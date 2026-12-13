/* AFILIADOS: la lista de afiliados de la sección y la cuota de FELO (cuota federativa por afiliado).
   La cuota de afiliado es la misma para todos y la empresa la descuenta en nómina y transfiere el total a la cuenta de
   cada sección: por eso la app no guarda cuánto paga cada uno ni cómo (rev17).
   S.socios = [{id, n (nombre y apellidos), dni, num (nº de afiliado), alta (aaaa-mm-dd o '' si no se sabe), baja ('' = de
     alta), email, tel, obs}]
   S.cuotas = {felo:[{desde:'aaaa', imp: € al año por afiliado}], fcuenta ('ini' afiliados a 1 de enero · 'fin' a 31 de
     diciembre · 'med' media del año)}
   Un afiliado cuenta en un mes si estuvo de alta algún día de ese mes. Los nombres de los afiliados son datos especialmente
   protegidos (RGPD): solo van en S (el navegador, la copia 💾 y el servidor de la asociación), nunca en el código. */
function apSocioNorm(s){
  return{id:s.id||'',n:String(s.n||'').trim(),dni:String(s.dni||'').toUpperCase().replace(/[\s.\-]/g,''),num:String(s.num||'').trim(),
    alta:s.alta||'',baja:s.baja||'',email:String(s.email||'').trim(),tel:String(s.tel||'').trim(),obs:String(s.obs||'').trim()};
}
function apCuotasNorm(c){
  c=c&&typeof c==='object'?c:{};
  const felo=(Array.isArray(c.felo)?c.felo:[]).filter(x=>x&&/^\d{4}$/.test(String(x.desde))&&+x.imp>=0).map(x=>({desde:String(x.desde),imp:r2(x.imp)})).sort((a,b)=>a.desde<b.desde?-1:1);
  return{felo,fcuenta:['ini','fin','med'].includes(c.fcuenta)?c.fcuenta:'ini'};
}
function apSocio(id){return S.socios.find(s=>s.id===id)||null;}
/* Último día de un mes «aaaa-mm» */
function apFinMes(ym){const[y,m]=ym.split('-').map(Number);return ym+'-'+String(new Date(Date.UTC(y,m,0)).getUTCDate()).padStart(2,'0');}
/* ¿De alta en esa fecha? ¿Algún día de ese mes? */
function apSocioActivo(s,f){return(!s.alta||s.alta<=f)&&(!s.baja||s.baja>f);}
function apSocioEnMes(s,ym){return(!s.alta||s.alta<=apFinMes(ym))&&(!s.baja||s.baja>=ym+'-01');}
function apSociosEn(f){return S.socios.filter(s=>apSocioActivo(s,f));}
/* Cuota FELO de un año (€ por afiliado) */
function apCuotaFelo(y){let v=null;S.cuotas.felo.forEach(c=>{if(c.desde<=y)v=c.imp;});return v;}
/* Meses de alta de un afiliado en un año */
function apSocioMeses(s,y){return Array.from({length:12},(_,i)=>y+'-'+String(i+1).padStart(2,'0')).filter(ym=>apSocioEnMes(s,ym));}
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
/* ── Importar la lista de afiliados de un Excel o CSV ──
   La cabecera se busca por nombre (Nombre, Apellidos, DNI, Nº, Alta, Baja, Correo, Teléfono, Observaciones). Lo demás que
   traiga la lista (forma de pago, cuenta, cuota…) no se guarda. */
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
    out.push(apSocioNorm({n,dni:cel(r,'dni'),num:cel(r,'num'),alta:fv(M.alta!=null?r[M.alta]:''),baja:fv(M.baja!=null?r[M.baja]:''),
      email:cel(r,'email'),tel:cel(r,'tel'),obs:cel(r,'obs')}));
  }
  return{lista:out,cols:Object.keys(M)};
}
/* ¿Es el mismo afiliado? Por DNI o, si no hay, por el nombre completo */
function apSocioIgual(a,b){if(a.dni&&b.dni)return a.dni===b.dni;return norm(a.n)===norm(b.n);}
