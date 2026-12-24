/* FORMATO: números y fechas en es-ES («1.234,56 €», dd/mm/aaaa), textos seguros, avisos y ventanas */
const AP_NF={};
/* N(x,d): número con como máximo 2 decimales en pantalla (el dato guardado conserva su precisión) */
function N(x,d=0){
  d=Math.max(0,Math.min(d,2));const p=Math.pow(10,d);
  const f=AP_NF[d]||(AP_NF[d]=new Intl.NumberFormat('es-ES',{useGrouping:'always',minimumFractionDigits:d,maximumFractionDigits:d}));
  const v=Math.round((+x||0)*p)/p;return f.format(v===0?0:v);
}
/* E(x): importe «1.234,56 €» · ES(x): con signo «+12,00 €» / «-12,00 €» */
function E(x,d=2){return N(x,d)+' €';}
function ES(x,d=2){const v=Math.round((+x||0)*100)/100;return(v>0?'+':'')+E(v,d);}
/* EK(x): importe redondeado para ejes y globos grandes («1.235 €») */
function EK(x){return N(x,0)+' €';}
function P(x){return N(x,Math.abs(x)<10?1:0)+' %';}
/* Céntimos: las sumas se hacen en céntimos enteros para que cuadren al céntimo */
function cents(x){return Math.round((+x||0)*100);}
function r2(x){return Math.round((+x||0)*100)/100;}

/* Fechas: se guardan como «aaaa-mm-dd» y se muestran como «dd/mm/aaaa» */
const MESES=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
const MESES_C=['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
function FD(iso){if(!iso)return'';const[y,m,d]=String(iso).split('-');return d+'/'+m+'/'+y;}
function mesLbl(ym,corto){const[y,m]=String(ym).split('-');const i=(+m)-1;return(corto?MESES_C[i]:MESES[i])+' '+(corto?String(y).slice(2):y);}
function isoLocal(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
function apHoy(){return isoLocal(new Date());}
function apAhora(){return new Date().toLocaleString('es-ES',{dateStyle:'short',timeStyle:'short',timeZone:'Europe/Madrid'});}

/* Texto normalizado para comparar: mayúsculas, sin tildes y solo letras, números y espacios */
function norm(s){
  return String(s==null?'':s).normalize('NFD').replace(/[̀-ͯ]/g,'').toUpperCase()
    .replace(/[^A-Z0-9]+/g,' ').trim();
}
/* Escapar cualquier texto que venga del banco o del usuario antes de meterlo en el HTML */
function esc(s){return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');}

/* Avisos breves (abajo a la derecha) */
let AP_TT=null;
let AP_TOAST_NO=false;   // true un momento: el cambio se ha deshecho (año cerrado) y no hay que decir «✓ guardado»
function toast(msg,ok=true,ms=3800){
  if(AP_TOAST_NO)return;
  const el=document.getElementById('toast');if(!el)return;
  el.textContent=msg;el.className=ok?'ok':'err';el.hidden=false;
  clearTimeout(AP_TT);AP_TT=setTimeout(()=>{el.hidden=true;},ms);
}

/* Ventanas propias (el visor de artefactos no permite alert/confirm/prompt) */
function openModal(html,cls){
  const o=document.getElementById('overlay'),b=document.getElementById('modal-body');
  b.className='modal'+(cls?' '+cls:'');b.innerHTML=html;o.hidden=false;
  const f=b.querySelector('[autofocus]');if(f)setTimeout(()=>f.focus(),30);
}
function closeModal(){document.getElementById('overlay').hidden=true;document.getElementById('modal-body').innerHTML='';AP_CONFIRM=null;}
let AP_CONFIRM=null;
/* apConfirm(título, html, textoBotón, alAceptar, peligro) */
function apConfirm(titulo,html,ok,fn,peligro){
  AP_CONFIRM=fn;
  openModal(`<div class="mtitle">${esc(titulo)}<button class="mclose" onclick="closeModal()" aria-label="Cerrar">✕</button></div>
    <div class="mtext">${html}</div>
    <div class="factions"><button class="btn" onclick="closeModal()">Cancelar</button>
    <button class="btn ${peligro?'bd-btn':'bp-btn'}" id="ap-confirm-ok" onclick="const f=AP_CONFIRM;closeModal();if(f)f()">${esc(ok)}</button></div>`,'sm');
}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!document.getElementById('overlay').hidden)closeModal();});
/* Pulsar en el fondo oscuro cierra la ventana SOLO si el botón se pulsó y se soltó sobre el fondo.
   Si seleccionas texto en una casilla y sueltas el ratón fuera de la ventana (o arrastras desde el fondo hacia
   dentro), el navegador lanza el «clic» sobre el fondo (el elemento común a los dos puntos) y la ventana se
   cerraba perdiendo lo escrito. Es la misma solución que en Portfolio Manager. */
let OV_DOWN=null,OV_UP=null;
['pointerdown','mousedown'].forEach(t=>document.addEventListener(t,e=>{OV_DOWN=e.target;OV_UP=null;},true));
['pointerup','mouseup'].forEach(t=>document.addEventListener(t,e=>{OV_UP=e.target;},true));
document.addEventListener('click',()=>{OV_DOWN=null;OV_UP=null;});   // tras el clic (ya atendido por la ventana) se olvida el origen
function ovBgClick(e){return e.target===e.currentTarget&&(OV_DOWN===null||OV_DOWN===e.target)&&(OV_UP===null||OV_UP===e.target);}

/* Identificadores únicos para movimientos, filtros, partidas, conceptos e importaciones */
function apId(pref){S.nid=(S.nid||1)+1;return pref+S.nid.toString(36);}
/* Id que no choca aunque otra persona cree cosas a la vez (actas y afiliados, que con servidor guarda también la secretaría) */
function apIdUnico(pref){return pref+Date.now().toString(36)+Math.random().toString(36).slice(2,5);}
