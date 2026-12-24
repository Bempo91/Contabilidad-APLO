/* SERVIDOR: varias personas con la misma app (Supabase, gratis, en Europa).
   - Sin servidor (lo de siempre): los datos van en este navegador (localStorage 'ap_d1'…).
   - Con servidor: cada SECCIÓN (AP_SECCIONES: Almaraz, Trillo) es una fila de la tabla «datos» con todo su S. Cada
     persona entra con su correo y contraseña; lo que puede ver y cambiar (miembros: admin / ve / edita) lo decide la
     tesorería general en ⚙️ Ajustes › Personas, y lo comprueba el propio servidor (src/nucleo/servidor_sql.js).
     Cada cambio (stor) se sube solo al poco (apSrvPronto → guardar(sección, datos, versión)); si otra persona guardó
     antes, «conflicto» → ventana para elegir. Sin conexión, los cambios esperan en el navegador ('ap_pend@sección') y se
     suben al volver. En el navegador, cada sección tiene sus propias claves (apK: 'ap_d1@trillo'…).
   - Las facturas van al almacén «facturas» del servidor: «sección/huella.pdf» (d.srv); las actas firmadas, a «sección/actas/…».
   - La secretaría cambia solo partes de la sección (actas, censo: guardar_parte) y, si dos personas cambian cosas
     distintas a la vez, se juntan solas (apSrvJuntar).
   - Dentro de claude.ai no se puede (el visor no deja conectar con otros sitios): hay que abrir la app desde el ordenador.
   Configuración en localStorage: 'ap_srv' {url,key,off} · sesión 'ap_srv_ses' · última sección 'ap_srv_sec'. */
const AP_SECCIONES=[{id:'almaraz',n:'Almaraz'},{id:'trillo',n:'Trillo'}];
/* Papeles. En «edita», 'almaraz' = toda la sección; 'almaraz:actas' / 'almaraz:socios' = solo esa parte (la secretaría) */
const AP_SRV_PARTES={actas:'las actas',socios:'el censo de afiliados'};
const AP_PAPELES=[
  {id:'admin',n:'Tesorería general',d:'lo ve y lo cambia todo, y da acceso a los demás',admin:true,ve:[],edita:[]},
  ...AP_SECCIONES.map(s=>({id:'t_'+s.id,n:'Tesorería de '+s.n,d:'ve y cambia solo '+s.n,ve:[s.id],edita:[s.id]})),
  ...AP_SECCIONES.map(s=>({id:'s_'+s.id,n:'Secretaría de '+s.n,d:'ve '+s.n+' y cambia solo sus actas y su censo de afiliados',ve:[s.id],edita:[s.id+':actas',s.id+':socios']})),
  {id:'secre',n:'Secretaría general',d:'ve las dos secciones y cambia solo las actas y el censo de afiliados',ve:AP_SECCIONES.map(s=>s.id),edita:AP_SECCIONES.flatMap(s=>[s.id+':actas',s.id+':socios'])},
  {id:'consulta',n:'Presidencia / junta (consulta)',d:'ve las dos secciones sin cambiar nada',ve:AP_SECCIONES.map(s=>s.id),edita:[]},
  {id:'no',n:'Sin acceso',d:'todavía no ve nada',ve:[],edita:[]}];
let SRV={on:false,listo:false,url:'',key:'',ses:null,yo:null,sec:'',ver:0,por:'',cambiado:'',edita:false,partes:[],base:null,avisoParte:false,
  pend:false,t:null,subiendo:null,otraVez:false,otra:false,err:'',avisoLect:false,miembros:null,msg:''};

/* ── Configuración y claves del navegador ── */
function apSrvPosible(){let top=false;try{top=window.self===window.top;}catch(_){}return top&&typeof fetch==='function';}
function apSrvCfg(){try{const c=JSON.parse(localStorage.getItem('ap_srv')||'null');return c&&c.url&&c.key?c:null;}catch(_){return null;}}
function apSrvCfgPon(c){try{if(c)localStorage.setItem('ap_srv',JSON.stringify(c));else localStorage.removeItem('ap_srv');}catch(_){}}
function apSrvActivo(){const c=apSrvCfg();return!!(c&&!c.off&&apSrvPosible());}
/* Clave del navegador para la sección abierta: 'ap_d1' sin servidor, 'ap_d1@trillo' con él */
function apK(k){return SRV.on&&SRV.sec?k+'@'+SRV.sec:k;}
function apSecNombre(id){const s=AP_SECCIONES.find(x=>x.id===id);return s?s.n:id;}
function apSrvHost(){try{return new URL(SRV.url).host;}catch(_){return SRV.url;}}
/* Código de conexión para pasar a las otras personas (la dirección del proyecto y su clave pública) */
function apSrvCodigo(){return'aplo1:'+btoa(JSON.stringify({u:SRV.url,k:SRV.key}));}
function apSrvLeerCodigo(t){
  t=String(t||'').trim();if(!/^aplo1:/.test(t))return null;
  try{const j=JSON.parse(atob(t.slice(6)));return j&&j.u&&j.k?{url:j.u,key:j.k}:null;}catch(_){return null;}
}
function apSrvUrlLimpia(u){u=String(u||'').trim().replace(/\/+$/,'');if(u&&!/^https?:\/\//i.test(u))u='https://'+u;return u.replace(/\/(rest|auth)\/v1.*$/,'');}

/* ── Peticiones ── */
function apSrvMsg(j,st){
  const m=String(j&&(j.msg||j.error_description||j.message||j.error)||'').trim();
  if(/invalid login credentials|invalid_credentials/i.test(m))return'Correo o contraseña incorrectos';
  if(/already registered|already exists/i.test(m))return'Ese correo ya tiene usuario: pulsa «Entrar»';
  if(/email not confirmed/i.test(m))return'Falta confirmar el correo: pulsa el enlace que te ha llegado y vuelve a «Entrar»';
  if(/password.*(at least|characters)|weak.?password/i.test(m))return'La contraseña tiene que tener al menos 6 caracteres';
  if(/invalid api key|no api ?key/i.test(m))return'La clave del proyecto no es correcta';
  if(/^conflicto/.test(m))return'conflicto';
  if(/could not find the function|guardar_parte|puede_parte/i.test(m))return'En el servidor falta el código de la revisión 16: en Supabase, «SQL Editor», pega otra vez el código de ⚙️ Ajustes y pulsa «Run»';
  if(/sin permiso|row-level security|permission denied/i.test(m))return'No tienes permiso para cambiar esto';
  if(/rate limit|too many/i.test(m))return'Demasiados intentos seguidos: espera un rato';
  return m||('error '+st+' del servidor');
}
async function apSrvPide(ruta,o){
  o=o||{};
  if(o.auth!==false)await apSrvTokenVigente();
  const h=Object.assign({apikey:SRV.key},o.h||{});
  if(o.auth!==false&&SRV.ses)h.Authorization='Bearer '+SRV.ses.access_token;
  let body=o.body;
  if(body!==undefined&&typeof body!=='string'&&!(body instanceof Blob)&&!(body instanceof ArrayBuffer)){body=JSON.stringify(body);h['Content-Type']='application/json';}
  else if(typeof body==='string'&&!h['Content-Type'])h['Content-Type']='application/json';
  let r;
  try{r=await fetch(SRV.url+ruta,{method:o.m||(body!==undefined?'POST':'GET'),headers:h,body});}
  catch(e){const x=new Error('sin conexión con el servidor');x.red=1;throw x;}
  if((r.status===401||r.status===403&&/jwt/i.test(r.headers.get('www-authenticate')||''))&&o.auth!==false&&!o.re&&SRV.ses){
    if(await apSrvRefrescar())return apSrvPide(ruta,Object.assign({},o,{re:1}));
  }
  if(!r.ok){let j=null;try{j=await r.json();}catch(_){}const x=new Error(apSrvMsg(j,r.status));x.st=r.status;throw x;}
  if(o.blob)return r.blob();
  const t=await r.text();try{return t?JSON.parse(t):null;}catch(_){return t;}
}

/* ── Sesión (correo y contraseña) ── */
function apSrvSesLeer(){try{const s=JSON.parse(localStorage.getItem('ap_srv_ses')||'null');return s&&s.access_token?s:null;}catch(_){return null;}}
function apSrvSesPon(j){
  if(!j||!j.access_token){SRV.ses=null;try{localStorage.removeItem('ap_srv_ses');}catch(_){}return;}
  SRV.ses={access_token:j.access_token,refresh_token:j.refresh_token,expires_at:+j.expires_at||Math.floor(Date.now()/1000)+(+j.expires_in||3600),
    user:{id:j.user&&j.user.id||'',email:j.user&&j.user.email||''}};
  try{localStorage.setItem('ap_srv_ses',JSON.stringify(SRV.ses));}catch(_){}
}
async function apSrvTokenVigente(){if(SRV.ses&&SRV.ses.expires_at-Date.now()/1000<90)await apSrvRefrescar();}
let AP_SRV_REF=null;
async function apSrvRefrescar(){
  if(!SRV.ses||!SRV.ses.refresh_token)return false;
  if(!AP_SRV_REF)AP_SRV_REF=(async()=>{
    try{const j=await apSrvPide('/auth/v1/token?grant_type=refresh_token',{auth:false,body:{refresh_token:SRV.ses.refresh_token}});apSrvSesPon(j);return true;}
    catch(e){if(!e.red)apSrvSesPon(null);return false;}
  })();
  try{return await AP_SRV_REF;}finally{AP_SRV_REF=null;}
}
async function apSrvEntrar(email,pass){apSrvSesPon(await apSrvPide('/auth/v1/token?grant_type=password',{auth:false,body:{email,password:pass}}));}
/* Devuelve true si ya ha entrado; false si el servidor pide confirmar el correo */
async function apSrvRegistrar(email,pass){
  const j=await apSrvPide('/auth/v1/signup',{auth:false,body:{email,password:pass}});
  const s=j&&j.access_token?j:j&&j.session&&j.session.access_token?j.session:null;
  if(s){apSrvSesPon(s);return true;}
  return false;
}

/* ── Arranque con servidor ── */
async function apSrvArrancar(){
  const c=apSrvCfg();SRV.on=true;SRV.listo=false;SRV.url=c.url;SRV.key=c.key;SRV.ses=apSrvSesLeer();SRV.sec='';
  S=apNuevo();apVerChip();renderNav();apSrvBarra();
  if(!SRV.ses)return apSrvPantalla('entrar');
  apSrvPantalla('cargando');
  await apSrvTrasEntrar();
}
async function apSrvTrasEntrar(){
  try{
    const rs=await apSrvPide('/rest/v1/miembros?select=*&id=eq.'+encodeURIComponent(SRV.ses.user.id));
    SRV.yo=rs&&rs[0]||null;
  }catch(e){
    if(!SRV.ses)return apSrvPantalla('entrar');
    if(e.red){SRV.msg='No hay conexión con el servidor ('+apSrvHost()+').';return apSrvPantalla('error');}
    SRV.msg=/relation|does not exist|schema cache|404/i.test(e.message+' '+e.st)?'En el servidor falta el código de la app: en Supabase, «SQL Editor», pega el código de ⚙️ Ajustes y pulsa «Run».':e.message;
    return apSrvPantalla('error');
  }
  if(!SRV.yo){SRV.msg='Tu usuario existe, pero el servidor no tiene tu ficha: pega otra vez el código de la app en «SQL Editor» de Supabase y pulsa «Run».';return apSrvPantalla('error');}
  const ves=apSrvSecciones();
  if(!ves.length)return apSrvPantalla('espera');
  let sec='';try{sec=localStorage.getItem('ap_srv_sec')||'';}catch(_){}
  if(!ves.some(s=>s.id===sec))sec=ves[0].id;
  await apSrvAbrir(sec,true);
}
/* Secciones que ve la persona que ha entrado */
function apSrvSecciones(){const y=SRV.yo;if(!y)return[];return AP_SECCIONES.filter(s=>y.admin||(y.ve||[]).includes(s.id)||(y.edita||[]).some(e=>e===s.id||e.startsWith(s.id+':')));}
function apSrvPuedeEditar(sec){const y=SRV.yo;return!!(y&&(y.admin||(y.edita||[]).includes(sec)));}
/* Partes de la sección que puede cambiar quien no la cambia entera (la secretaría: ['actas','socios']) */
function apSrvPartes(sec){const y=SRV.yo;if(!y||apSrvPuedeEditar(sec))return[];return Object.keys(AP_SRV_PARTES).filter(p=>(y.edita||[]).includes(sec+':'+p));}
function apSrvSube(){return!!(SRV.edita||SRV.partes.length);}
function apSrvPartesTxt(){return SRV.partes.map(p=>AP_SRV_PARTES[p]).join(' y ');}
/* Lo que tiene el servidor (o lo que había al abrir), como objeto: sirve para saber qué ha cambiado cada uno */
function apSrvPlano(d){return JSON.parse(JSON.stringify(apNorm(JSON.parse(JSON.stringify(d)))));}
function apSrvPapel(y){
  if(!y)return null;
  const igual=(a,b)=>[...(a||[])].sort().join()===[...(b||[])].sort().join();
  return AP_PAPELES.find(p=>p.admin?y.admin:!y.admin&&igual(p.ve,y.ve)&&igual(p.edita,y.edita))||null;
}
/* Abre una sección: lo del servidor (o, si había cambios sin subir de este navegador, esos) */
async function apSrvAbrir(sec,primera){
  if(SRV.sec&&SRV.sec!==sec&&SRV.pend)await apSrvSubirYa();
  SRV.sec=sec;SRV.edita=apSrvPuedeEditar(sec);SRV.partes=apSrvPartes(sec);SRV.otra=false;SRV.err='';SRV.avisoLect=false;SRV.avisoParte=false;SRV.base=null;
  try{localStorage.setItem('ap_srv_sec',sec);}catch(_){}
  let fila=null,red=false;
  try{const rs=await apSrvPide('/rest/v1/datos?select=datos,version,cambiado,por&seccion=eq.'+encodeURIComponent(sec));fila=rs&&rs[0]||null;}
  catch(e){if(!e.red){SRV.msg=e.message;return apSrvPantalla('error');}red=true;}
  let cache=null,pend=null;
  try{cache=localStorage.getItem('ap_d1@'+sec);const p=localStorage.getItem('ap_pend@'+sec);pend=p==null?null:+p;}catch(_){}
  let conflicto=false;
  if(red){
    S=cache?apNorm(JSON.parse(cache)):apNuevo();SRV.ver=+(localStorage.getItem('ap_ver@'+sec)||0);SRV.pend=pend!=null&&apSrvSube();
    SRV.err='Sin conexión: trabajas con la copia de este navegador';
  }else if(pend!=null&&cache&&apSrvSube()&&(!fila||pend===fila.version)){
    S=apNorm(JSON.parse(cache));SRV.ver=fila?fila.version:0;SRV.pend=true;   // cambios de este navegador sin subir: se suben ahora
  }else{
    if(pend!=null&&cache&&apSrvSube()&&fila&&pend!==fila.version&&cache!==JSON.stringify(apNorm(fila.datos)))conflicto=cache;
    S=fila?apNorm(fila.datos):apNuevo();SRV.ver=fila?fila.version:0;SRV.pend=false;
    try{localStorage.removeItem('ap_pend@'+sec);}catch(_){}
  }
  if(fila){SRV.por=fila.por||'';SRV.cambiado=fila.cambiado||'';}else{SRV.por='';SRV.cambiado='';}
  if(!red)SRV.base=apSrvPlano(fila?fila.datos:apNuevo());
  apMigraciones();
  const txt=apState();
  try{localStorage.setItem('ap_d1@'+sec,txt);localStorage.setItem('ap_ver@'+sec,String(SRV.ver));}catch(_){}
  /* el punto de «Deshacer» es lo que había al abrir (nunca vuelve a algo anterior que otra persona ya cambió) */
  apSrvPunto(txt);
  SRV.listo=true;apSrvArriba(true);
  updTs();apVerChip();apSrvBarra();apSrvChip();goTab(primera?'resumen':TAB);
  if(SRV.edita&&!red&&(SRV.pend||!fila||txt!==JSON.stringify(apNorm(fila.datos))))apSrvPronto();   // sin fila: la sección se crea en el servidor
  else if(SRV.pend&&SRV.partes.length)apSrvPronto();
  if(SRV.edita&&!red)apSrvSubirArchivos();
  if(conflicto)apSrvConflictoAlAbrir(conflicto);
  if(AP_NOVEDAD&&primera){setTimeout(()=>toast(AP_NOVEDAD,true,7000),300);}
}
function apSrvPunto(txt){SAVED_STR=txt;SAVED_TS=apAhora();apPersistSaved();updDirty();}
/* Después de cada cambio (stor, Deshacer): se sube al poco; si solo puede consultar, se avisa una vez */
function apSrvTrasCambio(){
  if(!SRV.on||!SRV.listo)return;
  if(!apSrvSube()){if(!SRV.avisoLect){SRV.avisoLect=true;toast('👁 Solo consulta: lo que cambies aquí no se guarda en el servidor',false,6000);}apSrvChip();return;}
  apSrvPronto();
}
function apSrvPronto(){
  if(!SRV.on||!SRV.listo||!apSrvSube())return;
  SRV.pend=true;
  try{if(localStorage.getItem('ap_pend@'+SRV.sec)==null)localStorage.setItem('ap_pend@'+SRV.sec,String(SRV.ver));}catch(_){}
  apSrvChip();clearTimeout(SRV.t);SRV.t=setTimeout(apSrvSubirYa,1200);
}
async function apSrvSubirYa(){
  clearTimeout(SRV.t);
  if(!SRV.on||!SRV.pend||SRV.otra||!apSrvSube())return;
  if(SRV.subiendo){SRV.otraVez=true;return SRV.subiendo;}
  const sec=SRV.sec,txt=apState();
  SRV.subiendo=(async()=>{
    try{
      if(SRV.edita){
        const v=await apSrvPide('/rest/v1/rpc/guardar',{body:'{"p_sec":'+JSON.stringify(sec)+',"p_datos":'+txt+',"p_version":'+(+SRV.ver||0)+'}'});
        if(SRV.sec!==sec)return;
        SRV.ver=+v;SRV.base=apSrvPlano(JSON.parse(txt));
      }else{
        /* la secretaría: solo sus partes (actas, censo), cada una con guardar_parte */
        const mio=apSrvPlano(JSON.parse(txt)),base=SRV.base;
        const cambian=SRV.partes.filter(p=>!base||JSON.stringify(mio[p])!==JSON.stringify(base[p]));
        const fuera=base?Object.keys(mio).filter(k=>!SRV.partes.includes(k)&&!AP_SRV_LIBRES.includes(k)&&JSON.stringify(mio[k])!==JSON.stringify(base[k])):[];
        if(fuera.length&&!SRV.avisoParte){SRV.avisoParte=true;toast('👁 Con tu papel solo se guardan '+apSrvPartesTxt()+': lo demás que cambies se queda en este navegador',false,7000);}
        for(const p of cambian){
          const v=await apSrvPide('/rest/v1/rpc/guardar_parte',{body:'{"p_sec":'+JSON.stringify(sec)+',"p_parte":"'+p+'","p_valor":'+JSON.stringify(mio[p])+',"p_version":'+(+SRV.ver||0)+'}'});
          if(SRV.sec!==sec)return;
          SRV.ver=+v;if(SRV.base)SRV.base[p]=mio[p];
        }
      }
      SRV.err='';SRV.por=(SRV.yo&&(SRV.yo.nombre||SRV.yo.email))||'';SRV.cambiado=new Date().toISOString();
      try{localStorage.setItem('ap_ver@'+sec,String(SRV.ver));}catch(_){}
      if(apState()===txt||!SRV.edita&&!SRV.otraVez){SRV.pend=false;try{localStorage.removeItem('ap_pend@'+sec);}catch(_){}}
      else{try{localStorage.setItem('ap_pend@'+sec,String(SRV.ver));}catch(_){}}
    }catch(e){
      if(e.message==='conflicto'){if(SRV.sec===sec&&!(await apSrvJuntar())){SRV.otra=true;apSrvConflicto();}}
      else{SRV.err=e.red?'Sin conexión: se guardará al volver':e.message;clearTimeout(SRV.t);SRV.t=setTimeout(apSrvSubirYa,e.red?15000:60000);}
    }
  })();
  try{await SRV.subiendo;}finally{SRV.subiendo=null;}
  apSrvChip();
  if(SRV.otraVez){SRV.otraVez=false;if(SRV.pend&&!SRV.otra)return apSrvSubirYa();}
}
/* Conflicto: otra persona guardó la sección. Si lo suyo y lo mío no tocan lo mismo (p. ej. la secretaría cambió las
   actas y la tesorería los movimientos), se juntan solos y se vuelve a subir. Devuelve true si se ha arreglado.
   La tesorería solo junta sola si una de las dos ha cambiado únicamente partes sueltas (actas, censo, fiscalidad):
   lo demás (movimientos, conceptos, filtros, facturas) depende entre sí y lo decide la persona. */
const AP_SRV_LIBRES=['nid','mig','log'];
const AP_SRV_SUELTAS=['actas','socios','fisc'];
async function apSrvJuntar(){
  const sec=SRV.sec;if(!SRV.base)return false;
  let fila=null;try{const rs=await apSrvPide('/rest/v1/datos?select=datos,version,por,cambiado&seccion=eq.'+encodeURIComponent(sec));fila=rs&&rs[0];}catch(_){return false;}
  if(!fila||SRV.sec!==sec)return false;
  const base=SRV.base,mio=apSrvPlano(JSON.parse(apState())),suyo=apSrvPlano(fila.datos),igual=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  const claves=[...new Set([...Object.keys(base),...Object.keys(mio),...Object.keys(suyo)])].filter(k=>!AP_SRV_LIBRES.includes(k));
  const yoCambio=claves.filter(k=>!igual(mio[k],base[k])&&(SRV.edita||SRV.partes.includes(k))),elCambio=claves.filter(k=>!igual(suyo[k],base[k]));   // la secretaría: solo cuenta lo suyo (lo demás no se sube)
  if(yoCambio.some(k=>elCambio.includes(k)&&!igual(mio[k],suyo[k])))return false;   // los dos han cambiado lo mismo
  if(SRV.edita&&!yoCambio.every(k=>AP_SRV_SUELTAS.includes(k))&&!elCambio.every(k=>AP_SRV_SUELTAS.includes(k)))return false;
  const junto=Object.assign({},suyo);yoCambio.forEach(k=>{junto[k]=mio[k];});
  junto.nid=Math.max(+mio.nid||0,+suyo.nid||0);junto.mig=Object.assign({},suyo.mig,mio.mig);
  /* registro de cambios: lo suyo y, detrás, lo mío desde la última vez que se juntó */
  const suyos=new Set((suyo.log||[]).map(x=>JSON.stringify(x)));junto.log=SRV.edita?[...(suyo.log||[]),...(mio.log||[]).filter(x=>!suyos.has(JSON.stringify(x)))].slice(-AP_LOG_MAX):suyo.log||[];
  S=apNorm(junto);SRV.ver=fila.version;SRV.base=suyo;SRV.por=fila.por||'';SRV.cambiado=fila.cambiado||'';
  const txt=apState();try{localStorage.setItem(apK(AP_LS),txt);localStorage.setItem('ap_ver@'+sec,String(SRV.ver));}catch(_){}
  apSrvPunto(txt);
  try{goTab(TAB);}catch(_){}
  toast('🔀 '+(fila.por||'Otra persona')+' ha cambiado «'+apSecNombre(sec)+'» a la vez: se han juntado sus cambios y los tuyos',true,6000);
  SRV.pend=yoCambio.length>0;
  if(SRV.pend){try{localStorage.setItem('ap_pend@'+sec,String(SRV.ver));}catch(_){}SRV.otraVez=true;}
  else{try{localStorage.removeItem('ap_pend@'+sec);}catch(_){}}
  return true;
}
/* Otra persona guardó la sección mientras tanto */
async function apSrvConflicto(){
  let f=null;try{const rs=await apSrvPide('/rest/v1/datos?select=version,cambiado,por&seccion=eq.'+encodeURIComponent(SRV.sec));f=rs&&rs[0];}catch(_){}
  openModal(`<div class="mtitle">⚠ Otra persona ha guardado «${esc(apSecNombre(SRV.sec))}»</div>
    <p class="mtext">Mientras trabajabas, <b>${esc(f&&f.por||'otra persona')}</b> ha guardado cambios${f&&f.cambiado?' ('+esc(apSrvHora(f.cambiado))+')':''}. Tus últimos cambios <b>no se han subido</b> para no pisar los suyos.</p>
    <ul class="diff-list"><li><b>Cargar los suyos</b>: ves lo que ha guardado; lo tuyo desde la última vez se pierde (descárgalo antes si lo quieres conservar).</li>
    <li><b>Subir los míos encima</b>: se queda lo tuyo; lo suyo queda en el historial del servidor.</li></ul>
    <div class="factions"><button class="btn izq" onclick="apSaveFile(true)">⬇️ Descargar mis cambios</button><button class="btn" id="srv-cargar-suyos" onclick="closeModal();apSrvCargarSuyos()">Cargar los suyos</button>
    <button class="btn bd-btn" id="srv-subir-mios" onclick="closeModal();apSrvSubirEncima()">Subir los míos encima</button></div>`,'sm');
}
async function apSrvCargarSuyos(){SRV.pend=false;SRV.otra=false;try{localStorage.removeItem('ap_pend@'+SRV.sec);}catch(_){}apSrvPantalla('cargando');await apSrvAbrir(SRV.sec);toast('⬇️ Cargados los datos del servidor',true);}
async function apSrvSubirEncima(){
  try{const rs=await apSrvPide('/rest/v1/datos?select=datos,version&seccion=eq.'+encodeURIComponent(SRV.sec));SRV.ver=rs&&rs[0]?rs[0].version:0;SRV.base=rs&&rs[0]?apSrvPlano(rs[0].datos):null;}catch(e){toast(e.message,false);return;}
  SRV.otra=false;SRV.pend=true;await apSrvSubirYa();if(!SRV.pend)toast('⬆️ Tus cambios están en el servidor',true);
}
/* Al abrir: este navegador tenía cambios sin subir, pero en el servidor hay otra versión más nueva */
function apSrvConflictoAlAbrir(cache){
  AP_SRV_CACHE=cache;
  openModal(`<div class="mtitle">⚠ Cambios sin subir en este navegador</div>
    <p class="mtext">La última vez no se pudieron subir tus cambios de «${esc(apSecNombre(SRV.sec))}» y, mientras tanto, <b>${esc(SRV.por||'otra persona')}</b> ha guardado otra versión. Ahora ves la del servidor.</p>
    <div class="factions"><button class="btn izq" onclick="apSrvDescargarCache()">⬇️ Descargar mis cambios</button><button class="btn" onclick="closeModal()">Quedarme con la del servidor</button>
    <button class="btn bd-btn" onclick="closeModal();apSrvUsarCache()">Subir los míos encima</button></div>`,'sm');
}
let AP_SRV_CACHE=null;
function apSrvDescargarCache(){if(AP_SRV_CACHE)apDownload(JSON.stringify({app:'contabilidad-aplo',ver:AP_VER,fecha:apAhora(),datos:JSON.parse(AP_SRV_CACHE)},null,1),apNombreCopia());}
function apSrvUsarCache(){if(!AP_SRV_CACHE)return;S=apNorm(JSON.parse(AP_SRV_CACHE));AP_SRV_CACHE=null;AP_LOG_SALTA='Cambios recuperados de otro navegador';stor();goTab(TAB);}
/* Al volver a la app (otra pestaña, otra ventana): si alguien guardó, se cargan sus datos */
async function apSrvMirar(){
  if(!SRV.on||!SRV.listo||SRV.pend||SRV.subiendo||SRV.otra)return false;
  let f=null;try{const rs=await apSrvPide('/rest/v1/datos?select=version,por&seccion=eq.'+encodeURIComponent(SRV.sec));f=rs&&rs[0];}catch(_){return false;}
  if(!f||f.version<=SRV.ver||SRV.pend)return false;
  await apSrvAbrir(SRV.sec);toast('🔄 '+(f.por||'Otra persona')+' ha cambiado «'+apSecNombre(SRV.sec)+'»: ya ves lo último',true,6000);return true;
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)apSrvMirar();});
window.addEventListener('beforeunload',e=>{if(SRV.on&&SRV.pend){e.preventDefault();e.returnValue='';}});
function apSrvHora(iso){const d=new Date(iso);return isNaN(d)?'':d.toLocaleString('es-ES',{dateStyle:'short',timeStyle:'short'});}

/* ── Facturas en el servidor: «sección/huella.pdf» ── */
function apSrvRutaDoc(d){return SRV.sec+'/'+(d.h||d.id)+'.'+apDocExt(d);}
async function apSrvSubirDoc(d,buf){
  const ruta=apSrvRutaDoc(d);
  await apSrvPide('/storage/v1/object/facturas/'+ruta.split('/').map(encodeURIComponent).join('/'),{body:new Blob([buf],{type:d.tipo||'application/octet-stream'}),h:{'Content-Type':d.tipo||'application/octet-stream','x-upsert':'true'}});
  d.srv=ruta;return ruta;
}
async function apSrvSubirRuta(ruta,buf,tipo){
  await apSrvPide('/storage/v1/object/facturas/'+ruta.split('/').map(encodeURIComponent).join('/'),{body:new Blob([buf],{type:tipo||'application/octet-stream'}),h:{'Content-Type':tipo||'application/octet-stream','x-upsert':'true'}});
  return ruta;
}
async function apSrvBajarDoc(d){return apSrvPide('/storage/v1/object/authenticated/facturas/'+String(d.srv).split('/').map(encodeURIComponent).join('/'),{blob:true});}
/* Las facturas de esta sección que este navegador tiene y el servidor aún no (p. ej. las subidas sin conexión) */
let AP_SRV_ARCH=false;
async function apSrvSubirArchivos(){
  if(AP_SRV_ARCH||!SRV.on||!SRV.edita)return 0;
  const ds=[...S.docs,...S.extr,...S.hojas.flatMap(h=>h.anex)].filter(d=>!d.srv&&(d.loc||d.a));if(!ds.length)return 0;
  AP_SRV_ARCH=true;let n=0;const sec=SRV.sec;
  try{for(const d of ds){if(SRV.sec!==sec)break;const b=await apDocArchivoGuardado(d);if(!b)continue;try{await apSrvSubirDoc(d,await b.arrayBuffer());n++;}catch(e){if(e.red)break;}}}
  finally{AP_SRV_ARCH=false;}
  if(n&&SRV.sec===sec)stor();
  return n;
}

/* ── Pantallas (entrar, esperando acceso, error) ── */
function apSrvPantalla(tipo){
  SRV.listo=false;SRV.pant=tipo;renderNav();apSrvBarra();apSrvArriba(false);
  const chip=document.getElementById('dirty-chip');if(chip){chip.textContent='🌐 Sin entrar';chip.classList.remove('dirty');chip.title='';}
  document.getElementById('ptitle').textContent='Contabilidad APLO';
  const c=document.getElementById('content'),host=esc(apSrvHost());
  const pie=`<p class="mut" style="font-size:12px;margin-top:14px">🌐 Servidor: <span class="mono">${host}</span> · <button class="lnk" onclick="apSrvApagar()">Usar la app sin servidor (solo en este navegador)</button></p>`;
  if(tipo==='cargando'){c.innerHTML='<div class="note">🌐 Conectando con el servidor…</div>';return;}
  if(tipo==='entrar'){
    c.innerHTML=`<div class="card srv-entrar"><div class="tbl-hd"><h3>🔐 Entrar en Contabilidad APLO</h3></div><div class="card-bd">
      <p class="mtext">Entra con tu correo y tu contraseña. Si es la primera vez, escribe tu correo y una contraseña nueva (de 6 caracteres o más) y pulsa <b>«Crear mi usuario»</b>: la tesorería general te dará acceso.</p>
      <div class="fr"><label for="srv-email">Correo</label><input id="srv-email" type="email" autocomplete="username" onkeydown="if(event.key==='Enter')document.getElementById('srv-pass').focus()"></div>
      <div class="fr"><label for="srv-pass">Contraseña</label><input id="srv-pass" type="password" autocomplete="current-password" onkeydown="if(event.key==='Enter')apSrvBotonEntrar()"></div>
      <div id="srv-msg" class="mtext" style="min-height:1.4em"></div>
      <div class="factions" style="justify-content:flex-start"><button class="btn bp-btn" id="srv-entrar" onclick="apSrvBotonEntrar()">Entrar</button><button class="btn" id="srv-registrar" onclick="apSrvBotonRegistrar()">Crear mi usuario</button></div>
      ${pie}</div></div>`;
    setTimeout(()=>{const e=document.getElementById('srv-email');if(e)e.focus();},30);return;
  }
  if(tipo==='espera'){
    c.innerHTML=`<div class="card srv-entrar"><div class="tbl-hd"><h3>⏳ Falta que te den acceso</h3></div><div class="card-bd">
      <p class="mtext">Ya tienes usuario (<b>${esc(SRV.ses&&SRV.ses.user.email||'')}</b>). Ahora la tesorería general tiene que darte acceso en su app (⚙️ Ajustes › Personas). Cuando te avise, pulsa «Volver a mirar».</p>
      <div class="factions" style="justify-content:flex-start"><button class="btn bp-btn" id="srv-mirar" onclick="apSrvPantalla('cargando');apSrvTrasEntrar()">🔄 Volver a mirar</button><button class="btn" onclick="apSrvSalir()">Salir</button></div>${pie}</div></div>`;return;
  }
  c.innerHTML=`<div class="card srv-entrar"><div class="tbl-hd"><h3>⚠ No se ha podido abrir</h3></div><div class="card-bd"><p class="mtext">${esc(SRV.msg||'Error del servidor')}</p>
    <div class="factions" style="justify-content:flex-start"><button class="btn bp-btn" onclick="apSrvPantalla('cargando');apSrvTrasEntrar()">🔄 Intentarlo otra vez</button><button class="btn" onclick="apSrvSalir()">Salir</button></div>${pie}</div></div>`;
}
/* Sin haber entrado, arriba no hay nada que guardar, deshacer ni abrir */
function apSrvArriba(si){['save-btn','undo-btn','imp-btn','ts'].forEach(id=>{const e=document.getElementById(id);if(e)e.hidden=!si;});}
/* Lo que se añade a los avisos tras un cambio: sin servidor hay que acordarse de 💾 Guardar; con él se guarda solo */
function apRecuerda(){return SRV.on?'':' · recuerda pulsar 💾 Guardar';}
function apSrvCampos(){return{email:(document.getElementById('srv-email').value||'').trim(),pass:document.getElementById('srv-pass').value||''};}
function apSrvMsgPon(t,ok){const e=document.getElementById('srv-msg');if(e){e.innerHTML=t;e.className='mtext'+(ok?'':' kol');}}
async function apSrvBotonEntrar(){
  const{email,pass}=apSrvCampos();if(!email||!pass)return apSrvMsgPon('Escribe tu correo y tu contraseña');
  apSrvMsgPon('⏳ Entrando…',true);
  try{await apSrvEntrar(email,pass);}catch(e){return apSrvMsgPon('⚠ '+esc(e.message));}
  apSrvPantalla('cargando');await apSrvTrasEntrar();
}
async function apSrvBotonRegistrar(){
  const{email,pass}=apSrvCampos();
  if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))return apSrvMsgPon('Escribe tu correo');
  if(pass.length<6)return apSrvMsgPon('La contraseña tiene que tener al menos 6 caracteres');
  apSrvMsgPon('⏳ Creando tu usuario…',true);
  let dentro;try{dentro=await apSrvRegistrar(email,pass);}catch(e){return apSrvMsgPon('⚠ '+esc(e.message));}
  if(!dentro)return apSrvMsgPon('✉️ Te ha llegado un correo para confirmar tu dirección: pulsa su enlace (aunque luego se abra una página que no carga) y vuelve aquí a pulsar «Entrar».',true);
  apSrvPantalla('cargando');await apSrvTrasEntrar();
}
async function apSrvSalir(){
  if(SRV.pend)await apSrvSubirYa();
  try{if(SRV.ses)await apSrvPide('/auth/v1/logout',{body:{}});}catch(_){}
  apSrvSesPon(null);SRV.yo=null;SRV.sec='';SRV.miembros=null;S=apNuevo();
  apSrvPantalla('entrar');
}
/* Volver a la app sin servidor (los datos de este navegador, los de siempre) */
async function apSrvApagar(){
  if(SRV.pend)await apSrvSubirYa();
  const c=apSrvCfg();if(c){c.off=1;apSrvCfgPon(c);}
  SRV.on=false;SRV.listo=false;SRV.sec='';SRV.yo=null;apSrvArriba(true);
  load();apInitSaved();updTs();apSrvBarra();goTab('ajustes');toast('💻 Trabajas sin servidor: los datos de este navegador',true);
}

/* ── Barra lateral: sección abierta y quién ha entrado ── */
function apSrvBarra(){
  const b=document.getElementById('srv-bar');if(!b)return;
  if(!SRV.on){b.innerHTML='';b.hidden=true;return;}
  b.hidden=false;
  if(!SRV.listo){b.innerHTML=`<div class="srv-quien">🌐 ${esc(apSrvHost())}</div>`;return;}
  const ves=apSrvSecciones(),p=apSrvPapel(SRV.yo);
  b.innerHTML=(ves.length>1?`<div class="srv-secs" role="tablist" aria-label="Sección">${ves.map(s=>`<button class="chp${s.id===SRV.sec?' on':''}" id="srv-sec-${s.id}" onclick="apSrvCambiarSeccion('${s.id}')">${esc(s.n)}</button>`).join('')}</div>`
      :`<div class="srv-secs"><span class="chp on">${esc(apSecNombre(SRV.sec))}</span></div>`)
    +`<div class="srv-quien" title="${esc(p?p.n+': '+p.d:'')}">👤 ${esc(SRV.yo&&(SRV.yo.nombre||SRV.yo.email)||'')}${SRV.edita?'':SRV.partes.length?' · ✏️ solo '+esc(apSrvPartesTxt()):' · 👁 consulta'}</div>`;
}
async function apSrvCambiarSeccion(id){if(id===SRV.sec)return;apSrvPantalla('cargando');await apSrvAbrir(id);}
/* Lo que dice la etiqueta de arriba con servidor */
function apSrvChip(){
  if(!SRV.on||!SRV.listo)return;
  const chip=document.getElementById('dirty-chip');if(!chip)return;
  let t,mal=false;
  if(!apSrvSube()){t='👁 Solo consulta';}
  else if(SRV.otra){t='⚠ Conflicto';mal=true;}
  else if(SRV.err){t='⚠ '+(/conexión/.test(SRV.err)?'Sin conexión':'Sin guardar');mal=true;}
  else if(SRV.pend||SRV.subiendo){t='⏳ Guardando…';}
  else t='☁️ Guardado';
  chip.textContent=t;chip.classList.toggle('dirty',mal);
  chip.title=(SRV.err?SRV.err+' · ':'')+'Servidor '+apSrvHost()+' · «'+apSecNombre(SRV.sec)+'» versión '+SRV.ver+(SRV.por?' · último cambio: '+SRV.por+(SRV.cambiado?' ('+apSrvHora(SRV.cambiado)+')':''):'');
}
function apNombreCopia(){return SRV.on&&SRV.sec?'contabilidad_aplo_'+SRV.sec+'_datos.json':AP_FILE_NAME;}

/* ── ⚙️ Ajustes: conectar, personas y subir lo de este navegador ── */
function apSrvAjustesHTML(){
  const tit='<div class="tbl-hd"><h3>🌐 Varias personas (servidor)</h3></div>';
  if(!apSrvPosible())return`<div class="card">${tit}<div class="card-bd"><p class="mtext">Para que la usen varias personas, la app se conecta a un servidor gratuito (Supabase). Dentro de claude.ai no se puede: abre la app desde tu ordenador (el archivo <b>${esc(apNombreApp())}</b>) y hazlo desde su ⚙️ Ajustes.</p></div></div>`;
  if(!SRV.on){
    const c=apSrvCfg();
    return`<div class="card">${tit}<div class="card-bd">
      <p class="mtext">Para que otras personas (la tesorería de Trillo, secretaría, presidencia) usen la app con los mismos datos, cada una con su usuario y viendo solo lo que le toca, la app se guarda en un <b>servidor gratuito en Europa</b> (Supabase). ${c?'Ya estaba configurado: pulsa «Conectar».':'Se prepara una sola vez:'}</p>
      ${c?'':`<ol class="srv-pasos"><li>Crea una cuenta gratis en <b>supabase.com</b> y un proyecto nuevo (región <b>Frankfurt</b> o otra de Europa; apunta la contraseña de la base de datos).</li>
      <li>En el proyecto, abre <b>SQL Editor</b>, pega el código de la app <button class="btn btn-sm" id="srv-copiar-sql" onclick="apSrvCopiarSql()">📋 Copiar el código para Supabase</button> y pulsa <b>Run</b>.</li>
      <li>Recomendado: en <b>Authentication › Sign In / Providers › Email</b>, desactiva «Confirm email» (así nadie tiene que confirmar el correo: igualmente nadie ve nada hasta que tú le des acceso).</li>
      <li>En <b>Project Settings › API</b> (o el botón «Connect») copia la <b>Project URL</b> y la clave <b>publishable</b> (o «anon public») y pégalas aquí. Después pulsa «Conectar» y crea tu usuario: el primero que se crea es el de la tesorería general.</li></ol>`}
      <div class="two" style="gap:10px"><div class="fr"><label for="srv-url">Dirección del proyecto (o el código de conexión que te han pasado)</label><input id="srv-url" value="${esc(c?c.url:'')}" placeholder="https://xxxx.supabase.co  ·  aplo1:…" oninput="apSrvPegarCodigo(this.value)"></div>
      <div class="fr"><label for="srv-key">Clave publishable / anon</label><input id="srv-key" value="${esc(c?c.key:'')}" placeholder="sb_publishable_…  o  eyJ…"></div></div>
      <div class="factions" style="justify-content:flex-start"><button class="btn bp-btn" id="srv-conectar" onclick="apSrvConectar()">🌐 Conectar</button>${c?'<button class="btn btn-sm" onclick="apSrvOlvidar()">Olvidar este servidor</button>':''}</div>
      <p class="mut" style="font-size:12px">Los datos que tienes ahora en este navegador no se tocan: al entrar podrás subirlos a tu sección. Los nombres de afiliados son datos especialmente protegidos: con el servidor solo los ve quien tú decidas.</p>
    </div></div>`;
  }
  const p=apSrvPapel(SRV.yo),local=apSrvLocal();let subido='';try{subido=localStorage.getItem('ap_srv_subido')||'';}catch(_){}
  return`<div class="card">${tit}<div class="card-bd">
    <p class="mtext">Conectada al servidor <span class="mono">${esc(apSrvHost())}</span> como <b>${esc(SRV.yo&&SRV.yo.email||'')}</b>${p?' ('+esc(p.n)+')':''}. Sección abierta: <b>${esc(apSecNombre(SRV.sec))}</b> (versión ${N(SRV.ver)}${SRV.por?', último cambio de '+esc(SRV.por)+(SRV.cambiado?' el '+esc(apSrvHora(SRV.cambiado)):''):''}). Cada cambio se guarda solo en el servidor${SRV.edita?'':' — tú solo puedes consultar'}.</p>
    <div class="factions" style="justify-content:flex-start">
      <button class="btn btn-sm" id="srv-copiar-codigo" onclick="apSrvCopiarCodigo()">📋 Copiar el código de conexión (para las otras personas)</button>
      ${SRV.yo&&SRV.yo.admin?'<button class="btn btn-sm" onclick="apSrvCopiarSql()">📋 Copiar el código para Supabase</button>':''}
      <button class="btn btn-sm" onclick="apSrvSalir()">Salir</button><button class="btn btn-sm" onclick="apSrvApagar()">Usar sin servidor</button></div>
    ${SRV.edita&&local?(subido?`<p class="mut" style="font-size:12px;margin-top:10px">💻 Los datos de antes de usar el servidor (los de este navegador) ya se subieron a «${esc(apSecNombre(subido))}». <button class="lnk" id="srv-subir-local" onclick="apSrvSubirLocal()">Subirlos otra vez a «${esc(apSecNombre(SRV.sec))}»</button></p>`
      :`<div class="note" style="margin-top:10px">💻 En este navegador tienes los datos de antes de usar el servidor (${N(local.movs.length)} movimientos, ${N(local.docs.length)} facturas). <button class="btn btn-sm bp-btn" id="srv-subir-local" onclick="apSrvSubirLocal()">⬆️ Subirlos a «${esc(apSecNombre(SRV.sec))}»</button></div>`):''}
    ${SRV.yo&&SRV.yo.admin?`<div id="srv-sql-aviso"></div><div class="stitle">👥 Personas</div><div id="srv-miembros"><p class="mut">⏳ Cargando…</p></div>
      <p class="mut" style="font-size:12px">Para añadir a alguien: pásale la app (el archivo .html) y el <b>código de conexión</b> (botón de arriba). En su ⚙️ Ajustes lo pega, pulsa «Conectar» y «Crear mi usuario»; entonces aparece aquí como «Sin acceso» y le eliges su papel.</p>`:''}
  </div></div>`;
}
function apSrvTrasAjustes(){if(SRV.on&&SRV.listo&&SRV.yo&&SRV.yo.admin){apSrvMiembrosCargar();apSrvSqlAlDia();}}
/* ¿Tiene el servidor el código de esta revisión? (la rev. 16 añade guardar_parte para la secretaría) */
async function apSrvSqlAlDia(){
  try{await apSrvPide('/rest/v1/rpc/puede_parte',{body:{p_sec:SRV.sec||'almaraz',p_parte:'actas'}});}
  catch(e){if(e.red)return;const el=document.getElementById('srv-sql-aviso');if(el)el.innerHTML='<div class="note warn" style="margin-top:10px">⚠ El servidor tiene el código de una revisión anterior. Para los papeles de <b>secretaría</b> (que cambian solo las actas y el censo), pega otra vez el código: <button class="btn btn-sm" onclick="apSrvCopiarSql()">📋 Copiar el código para Supabase</button> → en Supabase, «SQL Editor», pégalo y pulsa «Run». No se borra nada.</div>';}
}
function apSrvPegarCodigo(v){const c=apSrvLeerCodigo(v);if(!c)return;document.getElementById('srv-url').value=c.url;document.getElementById('srv-key').value=c.key;}
async function apSrvConectar(){
  const cod=apSrvLeerCodigo(document.getElementById('srv-url').value);
  const url=apSrvUrlLimpia(cod?cod.url:document.getElementById('srv-url').value),key=(cod?cod.key:document.getElementById('srv-key').value).trim();
  if(!/^https?:\/\/[^\s/]+/.test(url)||!key){toast('Pega la dirección del proyecto y su clave (o el código de conexión)',false);return;}
  SRV.url=url;SRV.key=key;
  try{await apSrvPide('/auth/v1/settings',{auth:false});}
  catch(e){toast(e.red?'No se puede conectar con '+apSrvHost()+': revisa la dirección':'⚠ '+e.message,false,8000);return;}
  if(apDirty()&&!SRV.on){try{localStorage.setItem(AP_LS,apState());}catch(_){}}
  apSrvCfgPon({url,key});await apSrvArrancar();
}
function apSrvOlvidar(){apConfirm('Olvidar el servidor','La app deja de recordar la dirección y la clave del servidor (no se borra nada en él ni en este navegador).','Olvidar',()=>{apSrvCfgPon(null);try{localStorage.removeItem('ap_srv_ses');}catch(_){}goTab('ajustes');});}
async function apSrvCopiar(t,ok){try{await navigator.clipboard.writeText(t);toast(ok,true);}catch(_){openModal(`<div class="mtitle">Copiar<button class="mclose" onclick="closeModal()" aria-label="Cerrar">✕</button></div><textarea class="srv-copia" readonly onfocus="this.select()">${esc(t)}</textarea>`);}}
function apSrvCopiarSql(){apSrvCopiar(AP_SRV_SQL,'📋 Código copiado: pégalo en «SQL Editor» de Supabase y pulsa «Run»');}
function apSrvCopiarCodigo(){apSrvCopiar(apSrvCodigo(),'📋 Código de conexión copiado: pásalo por un canal privado (no lo publiques)');}
/* Los datos que había en este navegador sin servidor */
function apSrvLocal(){try{const s=localStorage.getItem('ap_d1');if(!s)return null;const d=apNorm(JSON.parse(s));return d.movs.length||d.docs.length?d:null;}catch(_){return null;}}
function apSrvSubirLocal(){
  const d=apSrvLocal();if(!d)return;
  const hay=S.movs.length||S.docs.length;
  apConfirm('⬆️ Subir los datos de este navegador',`Se suben a «<b>${esc(apSecNombre(SRV.sec))}</b>» los datos que tenías en este navegador: <b>${N(d.movs.length)}</b> movimientos y <b>${N(d.docs.length)}</b> facturas (con sus PDF).${hay?`<br><br>⚠ En el servidor «${esc(apSecNombre(SRV.sec))}» ya tiene ${N(S.movs.length)} movimientos: <b>se sustituyen</b> (lo de ahora queda en el historial del servidor).`:''}`,'Subirlos',async()=>{
    S=apNorm(JSON.parse(JSON.stringify(d)));[...S.docs,...S.extr,...S.hojas.flatMap(h=>h.anex)].forEach(x=>{delete x.srv;});apMigraciones();AP_LOG_SALTA='Datos subidos desde un navegador';stor();goTab(TAB);
    toast('⏳ Subiendo los datos y las facturas…',true,60000);
    await apSrvSubirYa();const n=await apSrvSubirArchivos();await apSrvSubirYa();
    const falta=S.docs.filter(x=>!x.srv).length;if(!SRV.pend){try{localStorage.setItem('ap_srv_subido',SRV.sec);}catch(_){}}
    toast('⬆️ Subidos '+N(S.movs.length)+' movimientos y '+N(n)+' facturas'+(falta?' · ⚠ '+N(falta)+' sin su PDF en este navegador (recupéralas de un ZIP)':''),!falta,8000);goTab(TAB);
  });
}
/* Personas: solo la tesorería general */
async function apSrvMiembrosCargar(){
  const el=document.getElementById('srv-miembros');if(!el)return;
  try{SRV.miembros=await apSrvPide('/rest/v1/miembros?select=*&order=alta.asc');}catch(e){el.innerHTML='<p class="kol">⚠ '+esc(e.message)+'</p>';return;}
  apSrvMiembrosPintar();
}
function apSrvMiembrosPintar(){
  const el=document.getElementById('srv-miembros');if(!el||!SRV.miembros)return;
  el.innerHTML=`<table class="srv-tbl"><thead><tr><th>Correo</th><th>Nombre</th><th>Papel</th><th>Ve · cambia</th></tr></thead><tbody>${SRV.miembros.map(m=>{
    const p=apSrvPapel(m),yo=m.id===SRV.yo.id;
    return`<tr${p&&p.id==='no'?' class="srv-nuevo"':''}><td>${esc(m.email)}</td><td><input value="${esc(m.nombre||'')}" placeholder="nombre" aria-label="Nombre de ${esc(m.email)}" onchange="apSrvMiembroPon('${m.id}',{nombre:this.value.trim().slice(0,60)})"></td>
      <td><select id="srv-papel-${m.id}" aria-label="Papel de ${esc(m.email)}" ${yo?'disabled title="No puedes quitarte a ti la tesorería general"':''} onchange="apSrvMiembroPapel('${m.id}',this.value)">${p?'':'<option value="" selected>Personalizado</option>'}${AP_PAPELES.map(x=>`<option value="${x.id}"${p&&p.id===x.id?' selected':''}>${esc(x.n)}</option>`).join('')}</select></td>
      <td class="mut" style="font-size:12px">${apSrvMiembroResumen(m)}</td></tr>`;}).join('')}</tbody></table>`;
}
function apSrvMiembroResumen(m){
  if(m.admin)return'todo';
  const ed=m.edita||[],ve=(m.ve||[]).map(apSecNombre),todo=ed.filter(s=>AP_SECCIONES.some(x=>x.id===s)).map(apSecNombre);
  const partes=AP_SECCIONES.map(s=>{const ps=Object.keys(AP_SRV_PARTES).filter(p=>ed.includes(s.id+':'+p));return ps.length?ps.map(p=>p==='socios'?'censo':p).join(' y ')+' de '+s.n:'';}).filter(Boolean);
  return[ve.length?'ve '+ve.join(', '):'',todo.length?'cambia '+todo.join(', '):'',partes.length?'cambia '+partes.join(' · '):''].filter(Boolean).join(' · ')||'nada';
}
function apSrvMiembroPapel(id,pid){const p=AP_PAPELES.find(x=>x.id===pid);if(!p)return;apSrvMiembroPon(id,{admin:!!p.admin,ve:p.ve,edita:p.edita},p.n);}
async function apSrvMiembroPon(id,cambio,papel){
  try{
    const rs=await apSrvPide('/rest/v1/miembros?id=eq.'+encodeURIComponent(id),{m:'PATCH',body:cambio,h:{Prefer:'return=representation'}});
    if(!rs||!rs.length)throw new Error('No tienes permiso para cambiar personas');
    const i=SRV.miembros.findIndex(m=>m.id===id);if(i>=0)SRV.miembros[i]=rs[0];
    toast(papel?'👥 '+rs[0].email+': '+papel:'✓ Guardado',true);
  }catch(e){toast('⚠ '+e.message,false);}
  apSrvMiembrosPintar();
}
