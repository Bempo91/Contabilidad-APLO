/* RUTAS EN COCHE: buscar dos direcciones y saber cuántos kilómetros hay (hojas de gastos).
   Servicios gratuitos y sin contraseña; se les envía SOLO el texto de la dirección que se busca (nunca nombres ni importes):
   · Direcciones: CartoCiudad (el callejero oficial del Instituto Geográfico Nacional) y Photon (OpenStreetMap: también
     hoteles, centrales, estaciones…). Se pregunta a los dos y se juntan.
   · Kilómetros: OSRM con los mapas de OpenStreetMap, en dos servidores: si uno no contesta, el otro.
   Son de uso ocasional: se espera a que se deje de escribir y no se repite una búsqueda ya hecha.
   Dentro de claude.ai no funcionan (el visor no deja conectar con otros sitios): apKmPosible().
   Un sitio = {n (texto), pob (población), la, lo}; de CartoCiudad puede venir sin coordenadas (cc:{id,type,portal}) y se piden al elegirlo. */
const AP_KM_CARTO='https://www.cartociudad.es/geocoder/api/geocoder/',AP_KM_PHOTON='https://photon.komoot.io/api/';
const AP_KM_OSRM=['https://routing.openstreetmap.de/routed-car/route/v1/driving/','https://router.project-osrm.org/route/v1/driving/'];
const AP_KM_ESPERA=600,AP_KM_CACHE=new Map();
function apKmPosible(){return apSrvPosible();}
async function apKmPedir(url,ms){
  const c=new AbortController(),t=setTimeout(()=>c.abort(),ms||9000);
  try{const r=await fetch(url,{signal:c.signal,credentials:'omit',referrerPolicy:'strict-origin-when-cross-origin'});if(!r.ok)throw new Error('error '+r.status);return await r.json();}finally{clearTimeout(t);}
}
function apKmCoord(la,lo){la=+la;lo=+lo;return isFinite(la)&&isFinite(lo)&&(la||lo)&&Math.abs(la)<=90&&Math.abs(lo)<=180?{la:Math.round(la*1e6)/1e6,lo:Math.round(lo*1e6)/1e6}:null;}
/* «CALLE MAYOR DE LA VILLA, Coria» → «Calle Mayor de la Villa, Coria» (CartoCiudad da la calle en mayúsculas) */
function apKmTitulo(t){
  return String(t||'').trim().replace(/\p{Lu}{2,}/gu,(w,i)=>/^[IVX]+$/.test(w)?w:i&&/^(DE|DEL|LA|LAS|LOS|EL|EN)$/.test(w)?w.toLowerCase():w[0]+w.slice(1).toLowerCase());
}
function apKmDeCarto(l){
  l=(Array.isArray(l)?l:[]).filter(x=>x&&x.address&&!/^punto/i.test(x.type||''));   // sin puntos de recarga eléctrica y similares
  /* de un pueblo da la «poblacion» y el «Municipio»; el centro del término municipal puede estar en mitad del campo: mejor la población */
  const pobs=new Set(l.filter(x=>x.type==='poblacion').map(x=>norm(x.muni)));l=l.filter(x=>!(x.type==='Municipio'&&pobs.has(norm(x.muni))));
  return l.map(x=>{
    const pob=apKmTitulo(x.muni||x.poblacion||''),pro=apKmTitulo(x.province||'');let n=apKmTitulo(x.address).replace(/^(.+), \1(?= \(|$)/,'$1');
    [pob,pro].forEach(p=>{if(p&&!norm(n).includes(norm(p)))n+=', '+p;});
    return{n:n.slice(0,140),pob,...(apKmCoord(x.lat,x.lng)||{}),cc:{id:String(x.id||''),type:String(x.type||''),portal:x.portalNumber||'',q:String(x.address)}};
  }).filter(Boolean);
}
function apKmDePhoton(j){
  return((j&&j.features)||[]).map(f=>{
    const p=f.properties||{},g=(f.geometry&&f.geometry.coordinates)||[],c=apKmCoord(g[1],g[0]);if(!c)return null;
    const pob=p.city||p.town||p.village||(p.type==='city'?p.name:'')||p.county||'',calle=[p.street,p.housenumber].filter(Boolean).join(' ');
    const n=[p.name,calle,pob,pob&&norm(pob)!==norm(p.name)?'':p.state].map(x=>String(x||'').replace(/\s+/g,' ').trim()).filter((x,i,l)=>x&&l.indexOf(x)===i).join(', ');
    return n?{n:n.slice(0,140),pob:String(pob),...c}:null;
  }).filter(Boolean);
}
/* Direcciones que encajan con lo escrito. Lanza un error solo si no contesta ninguno de los dos */
async function apKmBuscar(q){
  q=String(q||'').replace(/\s+/g,' ').trim().slice(0,140);const k=norm(q);if(k.length<3)return[];
  if(AP_KM_CACHE.has(k))return AP_KM_CACHE.get(k);
  const otra=f=>f().catch(()=>new Promise(r=>setTimeout(r,700)).then(f));   // Photon a ratos corta la conexión: un segundo intento
  const[a,b]=await Promise.allSettled([apKmPedir(AP_KM_CARTO+'candidates?limit=8&q='+encodeURIComponent(q)),otra(()=>apKmPedir(AP_KM_PHOTON+'?limit=5&lat=40&lon=-4&zoom=5&bbox=-18.5,27.4,4.6,43.9&q='+encodeURIComponent(q)))]);
  if(a.status!=='fulfilled'&&b.status!=='fulfilled')throw new Error('no contestan');
  const ca=a.status==='fulfilled'?apKmDeCarto(a.value):[],ph=b.status==='fulfilled'?apKmDePhoton(b.value):[],r=[],vis=new Set();
  /* primero los que llevan todas las palabras escritas; a igualdad, por turnos */
  const pal=k.split(' ').filter(w=>w.length>2),falta=s=>{const n=norm(s.n);return pal.filter(w=>!n.includes(w)).length;};
  const l=[];for(let i=0;i<8;i++)[ph[i],ca[i]].forEach(s=>{if(s)l.push(s);});
  l.map((s,i)=>[falta(s),i,s]).sort((x,y)=>x[0]-y[0]||x[1]-y[1]).forEach(([,,s])=>{const n=norm(s.n);if(!vis.has(n)){vis.add(n);r.push(s);}});
  const o=r.slice(0,7);if(a.status===b.status)AP_KM_CACHE.set(k,o);return o;
}
/* Las coordenadas del sitio elegido */
async function apKmSitio(s){
  if(s.la!=null)return{n:s.n,pob:s.pob,la:s.la,lo:s.lo};
  const c=s.cc||{};let j=await apKmPedir(AP_KM_CARTO+'find?q='+encodeURIComponent(c.q||s.n)+(c.type?'&type='+encodeURIComponent(c.type):'')+(c.id?'&id='+encodeURIComponent(c.id):'')+(c.portal?'&portal='+encodeURIComponent(c.portal):''));
  if(Array.isArray(j))j=j[0];const p=j&&apKmCoord(j.lat,j.lng);if(!p)throw new Error('sin coordenadas');
  return{n:s.n,pob:s.pob,...p};
}
/* Metros y segundos por carretera, solo ida */
async function apKmRuta(a,b){
  const k=[a.lo,a.la].join(',')+';'+[b.lo,b.la].join(',');if(AP_KM_CACHE.has(k))return AP_KM_CACHE.get(k);
  let err=null;
  for(const u of AP_KM_OSRM){
    try{const j=await apKmPedir(u+k+'?overview=false',12000),r=j&&j.code==='Ok'&&j.routes&&j.routes[0];if(!r||!isFinite(r.distance))throw new Error('sin ruta');
      const o={m:Math.round(r.distance),s:Math.round(r.duration)||0};AP_KM_CACHE.set(k,o);return o;}catch(e){err=e;}
  }
  throw err;
}
/* Para comprobarla (o hacerla a mano si los mapas no contestan) en Google Maps: solo se abre si se pulsa */
function apKmGoogle(a,b){const p=x=>encodeURIComponent(x&&x.la!=null?x.la+','+x.lo:(x&&x.n)||'');return'https://www.google.com/maps/dir/?api=1&travelmode=driving&origin='+p(a)+'&destination='+p(b);}
