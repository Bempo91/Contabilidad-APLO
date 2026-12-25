#!/usr/bin/env node
/* Comprobaciones automáticas de Contabilidad APLO.

Uso:
  node pruebas/probar.js                # monta la app, la prueba y la compara con las «fotos» de referencia
  node pruebas/probar.js --actualizar   # acepta lo que se ve ahora como nueva referencia

Qué hace:
  1. Monta dist/contabilidad_aplo.html (python3 build.py) y comprueba la sintaxis del JavaScript (node --check).
  2. Abre la app en Chromium sin pantalla, con la fecha fijada (FECHA_FIJA), sin internet y con copias locales
     del lector de Excel y del de PDF, y recorre estos escenarios:
       · «vacio»:   perfil nuevo (pantalla de bienvenida).
       · «ejemplo»: con los datos de ejemplo.
       · «prueba»:  importa un extracto INVENTADO con el formato del PDF de Caja Almendralejo (lo genera esta
                    prueba y lo imprime Chromium) y comprueba cifras concretas: partidas y conceptos, cuadre con
                    el banco, repetidos, filtros (también por IBAN), apuntes a mano, extraordinarios, copia,
                    deshacer, cambios de partidas y conceptos en Ajustes y un Excel con columnas parecidas.
       · «datos»:   si existe pruebas/privado/extracto_aplo.pdf (el extracto real, que NO se sube a GitHub), lo
                    importa y comprueba que el saldo encaja; si existe pruebas/privado/esperado.json, comprueba
                    además sus cifras (número de movimientos y saldos inicial y final). Su foto va a
                    pruebas/privado/referencias/.
  3. Guarda el texto de cada pestaña y lo compara con la referencia. Cualquier diferencia se muestra.
  4. Falla si aparece cualquier error de JavaScript o si falla alguna comprobación concreta.
  OJO: el repositorio es público. Aquí solo van datos inventados; las cifras reales van en pruebas/privado/.
*/
const fs=require('fs'),path=require('path'),{execFileSync,spawn}=require('child_process');
const RAIZ=path.resolve(__dirname,'..'),PR=__dirname,TMP=path.join(PR,'tmp',process.env.AP_PARTE||''),PRIV=path.join(PR,'privado');
const ACTUALIZAR=process.argv.includes('--actualizar');
const FECHA_FIJA='2026-12-02T12:00:00+01:00';
const TABS=['resumen','movs','docs','hojas','presu','m347','afi','actas','fisc','control','importar','filtros','ajustes'];
const LIBS=path.join(PR,'librerias'),XLSX_JS=path.join(LIBS,'node_modules/xlsx/dist/xlsx.full.min.js');
const PDF_JS=path.join(LIBS,'node_modules/pdfjs-dist/build/pdf.min.js'),PDF_WK=path.join(LIBS,'node_modules/pdfjs-dist/build/pdf.worker.min.js');
/* lector de imágenes (OCR) de los escaneos: copia local de lo que la app descarga de cdn.jsdelivr.net */
const OCR_DIR=path.join(LIBS,'node_modules'),OCR_ARCH=[[/\/npm\/tesseract\.js@[\d.]+\/dist\/(.+)$/,'tesseract.js/dist/'],[/\/npm\/tesseract\.js-core@[\d.]+\/(.+)$/,'tesseract.js-core/'],[/\/npm\/@tesseract\.js-data\/spa@[\d.]+\/(.+)$/,'@tesseract.js-data/spa/']];
const PDFLIB_JS=path.join(LIBS,'node_modules/pdf-lib/dist/pdf-lib.min.js');
const SOLO=(process.argv.find(a=>a.startsWith('--solo='))||'').slice(7).split(',').filter(Boolean).join(',')||null;
const PARTES=['3,4,5','6c,7,7b','6e,6,6b,7c,7d,7e','9'],TRAS5=['8','10'];   // qué va junto en cada proceso; 8 y 10 usan archivos que crea el 5: van detrás
const toca=(n,t)=>{if(!SOLO.split(',').includes(n))return false;console.log(n+') '+t);return true;};
let FALLOS=0;
const ok=(cond,msg)=>{if(cond)console.log('    ✓ '+msg);else{FALLOS++;console.log('    ✗ '+msg);}};

function preparar(){
  if(fs.existsSync(XLSX_JS)&&fs.existsSync(PDF_JS)&&fs.existsSync(PDFLIB_JS)&&fs.existsSync(path.join(OCR_DIR,'@tesseract.js-data/spa/4.0.0_best_int/spa.traineddata.gz'))&&fs.existsSync(path.join(OCR_DIR,'pg')))return;
  console.log('Instalando las copias locales del lector de Excel, del de PDF y del de imágenes (solo la primera vez)…');
  if(!fs.existsSync(path.join(LIBS,'package.json')))fs.writeFileSync(path.join(LIBS,'package.json'),'{"name":"librerias-pruebas","private":true}\n');
  execFileSync('npm',['install','--silent','xlsx@0.18.5','pdfjs-dist@3.11.174','pdf-lib@1.17.1','tesseract.js@5.1.1','tesseract.js-core@5.1.1','@tesseract.js-data/spa@1.0.0','pg@8'],{cwd:LIBS,stdio:'inherit'});
}
/* ── Extracto INVENTADO con el formato del «Extracto de movimientos» en PDF de Caja Almendralejo ──
   Todo es de mentira: la cuenta, los IBAN y las cantidades. [fecha, valoración, línea 1, línea 2, importe, concepto esperado] */
const IBAN_APLO='ES0030010000000000000000',IBAN_KM='ES1111111111111111111111',IBAN_POL='ES2222222222222222222222';
function movsPrueba(){
  const out=[],mes=(y,m,d)=>String(d).padStart(2,'0')+'.'+String(m).padStart(2,'0')+'.'+y;
  for(let y=2025;y<=2026;y++)for(let m=1;m<=12;m++){
    if(y===2026&&m>11)break;
    const add=(d,l1,l2,imp,cat,dv)=>out.push([mes(y,m,d),mes(y,m,dv||d),l1,l2,imp,cat]);
    if(m===1)add(7,'ADEUDO DIRECTO SEPA','Sociedad Estatal de Correos y',y===2025?-85:-88.72,'corr',6);
    if(m===3)add(8,'ADEUDO DIRECTO SEPA','MACONSA TGN SLU',-36.3,'gest');
    if(m===3||m===10)add(13,'TARJETA DBTO SERVIRED','0000 COMPRA RTE. HUERTA EXTREM',m===3?-312.4:-288.6,'asam_com',12);
    if(m%3===2){add(20,'TRANS BANCA VIRTUAL','A '+IBAN_KM,-(150+m*10),'');add(20,'COMISION TRANSFERENCIAS','',-1.5,'com_tr');}
    if(y===2025&&m===6)add(14,'PAGO BIZUM','A PERSONA PRUEBA',-50,'');
    if(y===2025&&m===9)add(6,'CUOTA TARJETA','0000 CUOTA TARJ',-25,'cuo_tar',5);
    if(y===2025&&m===11)add(22,'ABONO TRANSFERENCIAS','FEDERACION ESPANOLA DE ASOCIAC',500,'fed_ing');
    if(y===2025&&m===12){add(18,'TRANS BANCA VIRTUAL','A '+IBAN_POL,-15000,'');add(18,'COMISION TRANSFERENCIAS','',-30,'com_tr');}
    if(y===2026&&m===4){add(17,'TARJETA DBTO SERVIRED','0000 COMPRA HOTEL PRUEBA',-140,'aloj',16);add(17,'TARJETA DBTO SERVIRED','0000 COMPRA PARKING CENTRO',-12.3,'park',16);}
    add(28,'ABONO TRANSFERENCIAS','CENTRALES NUCLEARES ALMARAZ TR',y===2025?1700:1675,'cuo_nom',m===7?27:28);
  }
  return out;
}
const MOVS_PRUEBA=movsPrueba(),SALDO_INI=20000;
const c$=x=>Math.round(x*100);
function conSaldo(lista){let s=SALDO_INI*100;return lista.map(r=>{s+=c$(r[4]);return[...r,s/100];});}
const nES=x=>x.toLocaleString('es-ES',{minimumFractionDigits:2,maximumFractionDigits:2,useGrouping:'always'});
function htmlCaja(lista,desdeFila=0){
  const filas=conSaldo(lista).slice(desdeFila),ini=filas.length?(c$(filas[0][6])-c$(filas[0][4]))/100:SALDO_INI,fin=filas.length?filas[filas.length-1][6]:SALDO_INI;
  const ib=IBAN_APLO.replace(/(.{4})/g,'$1 ').trim();
  return`<!DOCTYPE html><html><head><meta charset="utf-8"><style>
    body{font-family:Arial;font-size:9px;margin:26px 24px}.cab td{padding:1px 10px 1px 0}
    table.m{width:100%;border-collapse:collapse;margin-top:16px}table.m th{font-weight:normal;padding:3px 2px}
    table.m td{vertical-align:top;padding:2px 2px 6px}.f{width:70px;text-align:center}.c{text-align:center}.cc{width:250px}
    .v{width:70px}.n{text-align:right;white-space:nowrap;width:85px}h2{text-align:center;font-size:12px}</style></head><body>
    <div style="text-align:right">02.12.2026</div><h2>Extracto de movimientos</h2>
    <table class="cab"><tr><td>Cuenta</td><td>3001.0000.00.0000000000</td><td>ASOCIACION DE PRUEBA</td></tr>
    <tr><td>IBAN</td><td>${ib}</td><td></td></tr><tr><td>Fechas</td><td>Del ${lista.length?conSaldo(lista)[desdeFila][0]:''} al 30.11.2026</td><td>CALLE INVENTADA 1</td></tr>
    <tr><td>Moneda</td><td>Euro</td><td>00000 PUEBLO</td></tr></table>
    <p>Saldo inicio : ${nES(ini)} &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; Saldo fin : ${nES(fin)}</p>
    <h2>MOVIMIENTOS</h2>
    <table class="m"><thead><tr><th class="f">Fecha</th><th class="cc c">Concepto</th><th class="v c">Valoración</th><th class="n c">Debe / Haber</th><th class="n c">Saldo</th></tr></thead><tbody>
    ${filas.map(([f,v,l1,l2,imp,,s])=>`<tr><td class="f">${f}</td><td class="cc">${l1}${l2?'<br>'+l2:''}</td><td class="v">${v}</td><td class="n">${nES(imp)}</td><td class="n">${nES(s)}</td></tr>`).join('')}
    </tbody></table><p style="margin-top:20px">LOS MOVIMIENTOS MARCADOS CON ASTERISCO (*), ASÍ COMO EL SALDO FIN DEL PERIODO, TIENEN CARACTER PROVISIONAL</p><p>BV 1</p></body></html>`;
}
async function escribirPdf(chromium,html,archivo){
  const nav=await chromium.launch(),pag=await nav.newPage();
  await pag.setContent(html);await pag.pdf({path:archivo,format:'A4',printBackground:true});await nav.close();
}
/* Un ESCANEO inventado: la página se convierte en una foto y el PDF solo lleva esa imagen (sin texto) */
async function escribirEscaneo(chromium,html,archivo){
  const nav=await chromium.launch(),pag=await nav.newPage({viewport:{width:794,height:1123},deviceScaleFactor:3});
  await pag.setContent(html);const png=(await pag.screenshot()).toString('base64');
  await pag.setContent(`<!DOCTYPE html><html><head><style>@page{margin:0}body{margin:0}img{width:210mm;display:block}</style></head><body><img src="data:image/png;base64,${png}"></body></html>`);
  await pag.pdf({path:archivo,format:'A4',printBackground:true});await nav.close();
}
/* Facturas INVENTADAS para la pestaña 📎 Facturas: un PDF con el importe y la fecha de un pago del extracto de prueba */
function htmlFactura(empresa,cif,fecha,concepto,total){
  return`<!DOCTYPE html><html><head><meta charset="utf-8"><style>body{font-family:Arial;font-size:12px;margin:40px}td{padding:4px 12px}</style></head><body>
    <h1>${empresa}</h1><p>CIF ${cif} · Calle Inventada 1</p><p>Factura nº F-0001 · Fecha: ${fecha}</p>
    <table><tr><td>${concepto}</td><td>${total}</td></tr><tr><td><b>TOTAL</b></td><td><b>${total}</b></td></tr></table></body></html>`;
}
/* Cuenta INVENTADA de 20 dígitos con sus dígitos de control bien puestos (los dos «00» del medio se recalculan) y su IBAN */
function cuentaInventada(c20){
  const p=[1,2,4,8,5,10,9,7,3,6],dc=x=>{let t=0;for(let i=0;i<10;i++)t+=+x[i]*p[i];const r=11-t%11;return r===11?0:r===10?1:r;};
  const ccc=c20.slice(0,8)+dc('00'+c20.slice(0,8))+dc(c20.slice(10))+c20.slice(10);let r=0;for(const ch of ccc+'142800')r=(r*10+ +ch)%97;
  const iban='ES'+String(98-r).padStart(2,'0')+ccc;return{ccc,iban,esp:iban.replace(/(.{4})/g,'$1 ').trim()};
}
/* Facturas INVENTADAS con otras maquetaciones, para el lector de facturas */
function htmlFacturaLineas(o){   // como la de un pequeño proveedor: datos arriba, «Fecha: 27 de octubre de 2026», importes con punto
  return`<!DOCTYPE html><html><head><meta charset="utf-8"><style>body{font-family:Arial;font-size:12px;margin:50px}div{margin:4px 0}td,th{padding:4px 26px 4px 0;text-align:left}</style></head><body>
    <div style="font-size:19px">${o.emi}</div><div>NIF: ${o.nif}</div><div>C/ Inventada, 5-3º</div><div>00000 Pueblo Inventado (Provincia)</div><div>Tlf. 600000000</div>
    <div style="font-size:20px;margin:40px 0 30px 160px">Factura de Servicios</div><div>Fecha: ${o.fecha}</div><div style="margin-top:12px">Nº factura: ${o.num}</div>
    <div style="margin-top:30px;font-size:14px">ASOC PROFESIONAL DE PERSONAL CON LICENCIA DE OPERACIÓN DE CENTRALES NUCLEARES (A</div><div>NIF: ${o.nifAplo}</div>
    <table style="margin-top:50px;font-size:11px"><tr><th>Detalle de la factura</th><th>Base imponible</th><th>IVA (%)</th><th>IVA (€)</th><th>Total</th></tr>
    <tr><td>${o.con}</td><td>${o.base.replace('.',',')}</td><td>10%</td><td>${o.iva.replace('.',',')}</td><td>${o.tot.replace('.',',')}</td></tr></table>
    <table style="margin:20px 0 0 300px"><tr><td>Base imponible</td><td>${o.base} €</td></tr><tr><td>10% de Iva</td><td>${o.iva} €</td></tr><tr><td style="font-size:14px">Total</td><td style="font-size:14px">${o.tot} €</td></tr></table>
    <div style="margin-top:160px">Forma de pago:</div><div>IBAN: ${o.iban}</div></body></html>`;
}
function htmlFacturaColumnas(o){   // datos del proveedor a la izquierda y de la factura a la derecha, cliente en un recuadro
  return`<!DOCTYPE html><html><head><meta charset="utf-8"><style>body{font-family:Arial;font-size:12px;margin:40px}td,th{padding:3px 16px 3px 0}</style></head><body>
    <div style="display:flex;justify-content:space-between"><div><h2 style="margin:0">${o.emi}</h2><div>Avda. de la Constitución, 12</div><div>00000 Pueblo Inventado</div><div>CIF: ${o.nif}</div></div>
    <div style="text-align:right"><b>FACTURA</b><div>Nº Factura: ${o.num}</div><div>Fecha factura: ${o.fecha}</div><div>Fecha vencimiento: ${o.vence}</div></div></div>
    <div style="margin-top:30px;border:1px solid #000;padding:8px;width:45%;margin-left:auto">Cliente:<br>A.P.LO. Asociación Profesional de Personal con Licencia de Operación<br>NIF ${o.nifAplo}<br>Calle Inventada 1</div>
    <table style="margin-top:30px;width:100%"><tr><th align=left>Descripción</th><th>Uds.</th><th>Precio</th><th>Importe</th></tr>
    <tr><td>${o.con}</td><td>45</td><td>22,00</td><td>990,00</td></tr><tr><td>Bebidas</td><td>1</td><td>132,00</td><td>132,00</td></tr></table>
    <table style="margin-left:auto;margin-top:20px"><tr><td>Base imponible</td><td>1.122,00 €</td></tr><tr><td>IVA 10%</td><td>112,20 €</td></tr><tr><td><b>TOTAL FACTURA</b></td><td><b>${o.tot} €</b></td></tr></table></body></html>`;
}
/* Hoja de gastos INVENTADA con la maqueta de la de la asociación (etiquetas y valores en celdas separadas) */
function htmlHojaGastos(o){
  return`<!DOCTYPE html><html><head><meta charset="utf-8"><style>body{font-family:Arial;font-size:12px;margin:40px}td{padding:4px 10px}h2{text-align:center;font-size:15px}</style></head><body>
    <h2>${o.titulo||'HOJA DE JUSTIFICACIÓN DE GASTOS'}</h2><p style="text-align:center">Asociación Profesional de Personal con Licencia de<br>Operación de Centrales Nucleares</p>
    <table><tr><td>D.:</td><td>${o.quien}</td></tr><tr><td>Viaje de</td><td>Navalmoral de la Mata</td><td>a</td><td>${o.destino}</td></tr>
    <tr><td>Fecha de salida</td><td>${o.fecha}</td><td>Fecha de llegada</td><td>${o.fecha}</td></tr><tr><td>Objeto del gasto</td><td>${o.objeto}</td></tr></table>
    <p>Desglose de gastos</p><table><tr><td>Locomoción por medios propios</td><td>${o.km} kms x 0,51 €/km =</td><td>${o.tot} €</td></tr><tr><td>Hospedaje</td><td>-</td><td>€</td></tr>
    <tr><td>Total gastos</td><td></td><td>${o.tot} €</td></tr></table><p>En Almaraz a ${o.firma}</p><p>Fdo. Solicitante &nbsp;&nbsp;&nbsp; Vº Bº Tesorería</p></body></html>`;
}
function htmlJustificante(o){
  return`<!DOCTYPE html><html><head><meta charset="utf-8"><style>body{font-family:Arial;font-size:12px;margin:40px}</style></head><body>
    <h3>Justificante de transferencia</h3><p>Fecha de la operación: ${o.fecha}</p><p>Ordenante: A.P.LO. ASOC PROFESIONAL DE PERSONAL CON LICENCIA DE OPERACION</p>
    <p>Cuenta de cargo: ES00 3001 0000 0000 0000 0000</p><p>Beneficiario: ${o.ben}</p><p>Cuenta destino: ${o.iban}</p><p>Importe: ${o.tot} €</p><p>Concepto: ${o.con}</p></body></html>`;
}
/* El mismo extracto en Excel, con columnas parecidas a las de otros bancos (Fecha · Concepto · Importe · Saldo) */
function escribirExcel(lista,archivo){
  const X=require(path.join(LIBS,'node_modules/xlsx'));
  const aoa=[['Movimientos de la cuenta'],[],['Fecha','Fecha valor','Concepto','Importe','Saldo'],
    ...conSaldo(lista).map(([f,v,l1,l2,imp,,s])=>[f.replace(/\./g,'/'),v.replace(/\./g,'/'),l1+(l2?' '+l2:''),imp,s])];
  const wb=X.utils.book_new();X.utils.book_append_sheet(wb,X.utils.aoa_to_sheet(aoa),'Movimientos');
  fs.writeFileSync(archivo,X.write(wb,{type:'buffer',bookType:'xlsx'}));
}

/* ── Navegador ── */
async function abrir(chromium,archivo='contabilidad_aplo.html'){
  const nav=await chromium.launch();
  const ctx=await nav.newContext({viewport:{width:1440,height:1000},locale:'es-ES',timezoneId:'Europe/Madrid',acceptDownloads:true});
  await ctx.route('**/*',r=>{const u=r.request().url();if(u.startsWith('file:')||u.startsWith('http://127.0.0.1:'))return r.continue();
    if(u.includes('xlsx.full.min.js'))return r.fulfill({path:XLSX_JS,contentType:'application/javascript'});
    if(u.endsWith('/pdf.min.js'))return r.fulfill({path:PDF_JS,contentType:'application/javascript'});
    if(u.endsWith('/pdf-lib.min.js'))return r.fulfill({path:PDFLIB_JS,contentType:'application/javascript'});
    if(u.endsWith('/pdf.worker.min.js'))return r.fulfill({path:PDF_WK,contentType:'application/javascript'});
    if(u.startsWith('https://cdn.jsdelivr.net/'))for(const[re,dir]of OCR_ARCH){const m=u.match(re);if(m)return r.fulfill({path:path.join(OCR_DIR,dir+m[1])});}
    return r.abort();});
  const pag=await ctx.newPage(),errores=[];
  pag.on('pageerror',e=>errores.push('pageerror: '+e.message));
  pag.on('console',m=>{if(m.type()==='error'&&!/ERR_|Failed to load resource/.test(m.text()))errores.push('console: '+m.text());});
  await pag.addInitScript('window.showSaveFilePicker=undefined;');
  await pag.clock.setFixedTime(new Date(FECHA_FIJA));
  await pag.goto(/^http/.test(archivo)?archivo:'file://'+path.join(RAIZ,'dist',archivo));
  await pag.waitForFunction('typeof goTab==="function"&&!!document.getElementById("nav").children.length');
  return{nav,pag,errores};
}
const norm=t=>t.split('\n').map(l=>l.replace(/[ \t ]+/g,' ').trim()).filter(Boolean);
async function fotos(pag){
  const f={};
  for(const t of TABS){
    await pag.evaluate(t=>goTab(t),t);await pag.waitForTimeout(120);
    const x=await pag.evaluate(()=>({c:document.getElementById('content').innerText,m:document.getElementById('nav').innerText}));
    f[t]={contenido:norm(x.c),menu:norm(x.m)};
  }
  return f;
}
function comparar(nombre,f,dir){
  fs.mkdirSync(dir,{recursive:true});
  const file=path.join(dir,nombre+'.json');
  if(ACTUALIZAR||!fs.existsSync(file)){fs.writeFileSync(file,JSON.stringify(f,null,1));console.log(`    [${nombre}] referencia guardada en ${path.relative(RAIZ,file)}`);return;}
  const ref=JSON.parse(fs.readFileSync(file,'utf8'));let iguales=true;
  for(const t of Object.keys(f))for(const p of['contenido','menu']){
    const a=(ref[t]||{})[p]||[],b=f[t][p];
    if(JSON.stringify(a)===JSON.stringify(b))continue;
    iguales=false;FALLOS++;
    console.log(`    ✗ [${nombre}] ${t} · ${p}: hay diferencias`);
    const sa=new Set(a),sb=new Set(b);
    a.filter(l=>!sb.has(l)).slice(0,15).forEach(l=>console.log('        - '+l.slice(0,160)));
    b.filter(l=>!sa.has(l)).slice(0,15).forEach(l=>console.log('        + '+l.slice(0,160)));
  }
  if(iguales)console.log(`    ✓ [${nombre}] todas las pestañas coinciden con la referencia (${Object.keys(f).length})`);
}
async function importar(pag,archivo){
  await pag.evaluate(()=>goTab('importar'));
  await pag.setInputFiles('#imp-banco',archivo);
  await pag.waitForSelector('#imp-ok',{timeout:30000});
}
const suma=(lista,fn)=>lista.filter(fn).reduce((s,r)=>s+c$(r[4]),0);
async function main(){
  /* Sin decir partes, cada una va en su propio proceso, a la vez (así tarda mucho menos): --solo=5,6b pasa solo esas */
  if(!SOLO){
    console.log('1) Montaje');
    console.log('    '+execFileSync('python3',['build.py'],{cwd:RAIZ,encoding:'utf8'}).trim());
    const html=fs.readFileSync(path.join(RAIZ,'dist','contabilidad_aplo.html'),'utf8');
    const js=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]).sort((a,b)=>b.length-a.length)[0];
    fs.mkdirSync(TMP,{recursive:true});fs.writeFileSync(path.join(TMP,'app.js'),js);
    try{execFileSync('node',['--check',path.join(TMP,'app.js')],{stdio:'pipe'});console.log('2) Sintaxis JavaScript: ✓ correcta');}
    catch(e){console.log('2) Sintaxis JavaScript: ✗ ERROR\n'+e.stderr);process.exit(1);}
    ok(!/ES\d{2}\s?3001\s?0079/.test(html)&&!/NAVALMORAL/i.test(html),'la app no lleva datos de la cuenta real (IBAN ni dirección): el repositorio es público');
    preparar();
    const args=process.argv.slice(2),corre=(p,dir)=>new Promise(r=>{const h=spawn('node',[__filename,'--solo='+p,...args],{env:{...process.env,AP_PARTE:'parte_'+(dir||p.split(',')[0])}});let t='';h.stdout.on('data',d=>t+=d);h.stderr.on('data',d=>t+=d);h.on('close',c=>r({c,t}));});
    let mal=FALLOS;const ps=PARTES.map(p=>corre(p));TRAS5.forEach(p=>ps.push(ps[0].then(()=>corre(p,'3'))));
    for(const p of ps){const r=await p;process.stdout.write(r.t.replace(/\nRESULTADO:.*\n/,''));if(r.c){const n=(r.t.match(/^ +✗/gm)||[]).length;mal+=n||1;}}
    console.log('\nRESULTADO: '+(mal?'✗ HAY DIFERENCIAS O FALLOS ('+mal+') (revisar arriba)':'✓ TODO CORRECTO'));process.exit(mal?1:0);
  }
  fs.mkdirSync(TMP,{recursive:true});
  preparar();
  const{chromium}=require('playwright');
  const errTodos=[];

  if(toca('3','Escenario «vacio» (perfil nuevo)')){const{nav,pag,errores}=await abrir(chromium);
    const v=await pag.evaluate(()=>({tit:document.title,np:S.partidas.length,nc:S.cats.length,huerf:S.cats.filter(c=>!apPar(c.p)).length,tipos:S.cats.every(c=>c.t===apPar(c.p).t),serie:S.reglas.filter(r=>!apCat(r.cat)).length}));
    ok(v.tit==='Contabilidad APLO · Rev. '+(await pag.evaluate(()=>AP_VER.slice(3))),'la revisión aparece en el título de la pestaña: «'+v.tit+'»');
    ok(v.np>=10&&v.nc>=25&&!v.huerf&&v.tipos,'partidas y conceptos de serie: '+v.np+' partidas y '+v.nc+' conceptos, cada concepto con su partida y su tipo');
    ok(v.serie===0,'todos los filtros de serie apuntan a un concepto que existe');
    comparar('vacio',await fotos(pag),path.join(PR,'referencias'));errTodos.push(...errores);await nav.close();}

  if(toca('4','Escenario «ejemplo» (datos de ejemplo)')){const{nav,pag,errores}=await abrir(chromium);
    await pag.evaluate(()=>apCargarEjemplo());
    const r=await pag.evaluate(()=>({n:S.movs.length,sin:S.movs.filter(m=>!m.cat).length,cu:apCuadre({y:'',m:''}),anios:apAnios()}));
    ok(r.n>30&&r.anios.length===2,'se cargan '+r.n+' movimientos de ejemplo de '+r.anios.join(' y '));
    ok(r.cu&&r.cu.saltos.length===0,'el saldo de los datos de ejemplo encaja');
    await pag.evaluate(()=>{RF={y:'2025',m:'',ma:'t',det:true};goTab('resumen');});
    ok(await pag.evaluate(()=>document.getElementById('estado').innerText.includes('Coincide con el saldo que da el banco')),'el estado de cuentas de 2025 coincide con el saldo del banco');
    await pag.evaluate(()=>{RF={y:null,m:'',ma:'t',det:true};});
    comparar('ejemplo',await fotos(pag),path.join(PR,'referencias'));errTodos.push(...errores);await nav.close();}

  if(toca('5','Escenario «prueba» (extracto inventado con el formato del PDF de Caja Almendralejo)')){const fPdf=path.join(TMP,'extracto_prueba.pdf'),fPdf2=path.join(TMP,'extracto_prueba_2.pdf'),fXls=path.join(TMP,'extracto_prueba.xlsx');
    const desdeOct=MOVS_PRUEBA.findIndex(r=>r[0].endsWith('.10.2026')),yaOct=MOVS_PRUEBA.length-desdeOct;
    await escribirPdf(chromium,htmlCaja(MOVS_PRUEBA),fPdf);
    const extra=[['30.11.2026','30.11.2026','TRANS BANCA VIRTUAL','A '+IBAN_KM,-99.9,''],['30.11.2026','30.11.2026','COMISION TRANSFERENCIAS','',-1.5,'com_tr']];
    await escribirPdf(chromium,htmlCaja([...MOVS_PRUEBA,...extra],desdeOct),fPdf2);
    escribirExcel(MOVS_PRUEBA,fXls);
    const{nav,pag,errores}=await abrir(chromium);
    // Lectura de números y fechas
    const u=await pag.evaluate(()=>({n:['-1.234,56','1234.56','12,00-','(12,00)','−5 €','1.234','0.125','1,234,567',' 7 '].map(apNumero),
      f:['03/11/2026','3-1-26','2026-11-03',46330,'31/02/2026','hola','13.01.2022','28.07.2026 *'].map(apFecha)}));
    ok(JSON.stringify(u.n)===JSON.stringify([-1234.56,1234.56,-12,-12,-5,1234,0.125,1234567,7]),'importes en texto: '+JSON.stringify(u.n));
    ok(JSON.stringify(u.f)===JSON.stringify(['2026-11-03','2026-01-03','2026-11-03','2026-11-04',null,null,'2022-01-13','2026-07-28']),'fechas (también «13.01.2022» y la provisional con asterisco): '+JSON.stringify(u.f));
    // Lector de PDF con las posiciones reales del extracto de Caja Almendralejo (datos inventados) y notas puestas a mano
    const pn=await pag.evaluate(()=>{
      const it=(s,x,y,w)=>({s,x,y,w,fs:7}),fila=(y,f,l1,l2,imp,sal)=>[it(f,39.5,y,35),it(l1,98,y,90),...(l2?[it(l2,98,y+7,110)]:[]),it(f,341.7,y,35),it(imp,442,y,24),it(sal,521.4,y,31.1)];
      const items=[it('Fecha',46.9,189,20.2),it('Concepto',191.9,189,32.3),it('Valoración',341.3,189,35.8),it('Debe / Haber',411.8,189,42.8),it('Saldo',503.8,189,19.1),
        ...fila(200,'13.01.2022','TRANS BANCA VIRTUAL','A ES1111111111111111111111','-100,00','900,00'),...fila(218,'13.01.2022','COMISION TRANSFERENCIAS','','-1,50','898,50'),
        ...fila(229,'20.01.2022','ABONO TRANSFERENCIAS','CENTRALES NUCLEARES ALMARAZ TR','1.000,00','1.898,50'),...fila(247,'21.01.2022','TARJETA DBTO SERVIRED','0000 COMPRA HOTEL X','-50,00','1.848,50')];
      const notas=[{s:'Nota A',x:300,w:60,y:205,y0:198,y1:212},{s:'Nota B',x:300,w:60,y:241,y0:214,y1:268}];
      const r=apPdfTabla([{h:842,items,notas}]);return{cab:r.filas[0],con:r.filas.slice(1).map(f=>f[1]),notas:r.filas.slice(1).map(f=>f[f.length-1])};});
    ok(pn.con[0]==='TRANS BANCA VIRTUAL A ES1111111111111111111111'&&pn.con[2]==='ABONO TRANSFERENCIAS CENTRALES NUCLEARES ALMARAZ TR','la descripción en dos líneas, aunque empiece antes que el título «Concepto», va a su columna');
    ok(pn.cab.includes('Notas del PDF')&&JSON.stringify(pn.notas)===JSON.stringify(['Nota A','Nota B','','Nota B']),'notas escritas a mano sobre el PDF: cada una a los pagos que tapa su recuadro, no al ingreso de en medio '+JSON.stringify(pn.notas));
    // Importación del PDF
    await importar(pag,fPdf);
    const pv=await pag.evaluate(()=>({txt:document.getElementById('imp-prev').innerText,n:IMP.movs.length,saltos:IMP.saltos.length,iban:IMP.iban,cta:IMP.cta,cab:IMP.filas[0].join('|'),
      dos:IMP.movs.find(m=>/MACONSA/.test(m.con)),fv:IMP.movs.find(m=>/HOTEL PRUEBA/.test(m.con))}));
    ok(pv.n===MOVS_PRUEBA.length&&pv.saltos===0,'PDF: '+pv.n+' movimientos (de '+MOVS_PRUEBA.length+') en varias páginas y el saldo encaja movimiento a movimiento');
    ok(pv.cab.startsWith('Fecha|Concepto|Valoración|Debe / Haber|Saldo'),'reconoce las columnas: '+pv.cab);
    ok(pv.dos&&pv.dos.con==='ADEUDO DIRECTO SEPA MACONSA TGN SLU','las dos líneas del concepto van juntas en la descripción (y no se pegan a la fecha): «'+(pv.dos&&pv.dos.con)+'»');
    ok(pv.fv&&pv.fv.f==='2026-04-17'&&pv.fv.fv==='2026-04-16','fecha del apunte y fecha de valoración, cada una en su sitio');
    ok(pv.iban===IBAN_APLO&&pv.cta==='Caja Almendralejo ···0000','reconoce la cuenta por el IBAN: «'+pv.cta+'»');
    ok(pv.txt.includes('El saldo encaja movimiento a movimiento'),'la vista previa dice que el saldo encaja');
    await pag.click('#imp-ok');
    const cat=await pag.evaluate(()=>S.movs.map(m=>[m.f,m.con,m.cat]));
    const malas=MOVS_PRUEBA.map((r,i)=>[r,cat[i]]).filter(([r,c])=>c[2]!==r[5]).map(([r,c])=>r[0]+' '+r[2]+' '+r[3]+' → '+(c[2]||'sin clasificar')+' (esperaba '+(r[5]||'sin clasificar')+')');
    ok(!malas.length,'conceptos automáticos correctos'+(malas.length?': '+malas.slice(0,6).join('; '):' ('+MOVS_PRUEBA.length+' movimientos)'));
    const st=await pag.evaluate(()=>{const s=apStats({y:'',m:''}),a=apStats({y:'2025',m:''}),cu=apCuadre({y:'',m:''});
      return{i:s.i,g:s.g,cuo:s.par.cuotas&&s.par.cuotas.t,viaj:s.par.viaj&&s.par.viaj.t,banco:s.par.banco.t,com_tr:s.cat.com_tr.t,sin:s.par._g.t,
        i25:a.i,g25:a.g,sin25:a.nSin,ini:cu.ini,fin:cu.fin,saltos:cu.saltos.length};});
    const iEsp=suma(MOVS_PRUEBA,r=>r[4]>0),gEsp=-suma(MOVS_PRUEBA,r=>r[4]<0);
    ok(st.i===iEsp&&st.g===gEsp,'ingresos '+st.i/100+' € y gastos '+st.g/100+' € (= suma de abonos y de cargos del extracto)');
    ok(st.cuo===suma(MOVS_PRUEBA,r=>r[5]==='cuo_nom')&&st.viaj===-suma(MOVS_PRUEBA,r=>r[5]==='aloj'||r[5]==='park'),'partidas: cuotas '+st.cuo/100+' € · viajes '+st.viaj/100+' € (alojamiento + aparcamiento)');
    ok(st.banco===-suma(MOVS_PRUEBA,r=>r[5]==='com_tr'||r[5]==='cuo_tar')&&st.com_tr===-suma(MOVS_PRUEBA,r=>r[5]==='com_tr'),'gastos bancarios '+st.banco/100+' €, de ellos comisiones por transferencia '+st.com_tr/100+' €');
    ok(st.sin===-suma(MOVS_PRUEBA,r=>!r[5]&&r[4]<0),'sin clasificar: '+st.sin/100+' € (kilometraje por transferencia, el Bizum y la póliza)');
    ok(st.i25===suma(MOVS_PRUEBA,r=>r[0].endsWith('2025')&&r[4]>0)&&st.g25===-suma(MOVS_PRUEBA,r=>r[0].endsWith('2025')&&r[4]<0),'2025: ingresos '+st.i25/100+' € y gastos '+st.g25/100+' €');
    ok(st.ini===SALDO_INI&&st.saltos===0&&c$(st.fin)===c$(SALDO_INI)+iEsp-gEsp,'cuadre con el banco: de '+st.ini+' € a '+st.fin+' € sin saltos');
    await pag.evaluate(()=>{RF={y:'2025',m:'',ma:'t',det:true};goTab('resumen');});
    const rs=await pag.evaluate(()=>({est:document.getElementById('estado').innerText,kpi:[...document.querySelectorAll('.kpi')].map(k=>k.innerText.replace(/\s+/g,' ')),
      filas:[...document.querySelectorAll('.cat-row.par')].length,subs:[...document.querySelectorAll('.cat-row.sub')].length}));
    ok(rs.est.includes('Coincide con el saldo que da el banco'),'estado de cuentas de 2025: coincide con el saldo del banco');
    ok(rs.subs>0,'el Resumen desglosa cada partida en sus conceptos ('+rs.subs+' filas de concepto)');
    const imp=await pag.evaluate(()=>apHtmlImprimir());
    ok(imp.startsWith('<!DOCTYPE html>')&&imp.includes('APLO · Cuentas del año 2025')&&imp.includes('Estado de cuentas')&&!imp.includes('🖨️ Imprimir'),'🖨️ en el visor: la página para imprimir lleva el resumen del año, sin botones');
    await pag.evaluate(()=>{RF.det=false;renderResumen();});
    ok(await pag.evaluate(()=>document.querySelectorAll('#content table:not(.mx-tbl) .cat-row.sub').length===0),'«Solo partidas» oculta los conceptos');
    await pag.evaluate(()=>{RF.det=true;});
    // Movimientos: filtrar por partida completa
    await pag.evaluate(()=>goMovs({cat:'p:banco'}));
    ok(await pag.evaluate(n=>apMovsFiltrados().length===n,MOVS_PRUEBA.filter(r=>r[5]==='com_tr'||r[5]==='cuo_tar').length),'en Movimientos se filtra por toda una partida (Gastos bancarios)');
    // Repetidos: mismo archivo otra vez y archivo solapado
    await importar(pag,fPdf);
    const rep=await pag.evaluate(()=>({txt:document.getElementById('imp-prev').innerText,dis:document.getElementById('imp-ok').disabled}));
    ok(rep.dis&&rep.txt.includes(MOVS_PRUEBA.length+' ya estaban importados'),'reimportar el mismo PDF: 0 nuevos, '+MOVS_PRUEBA.length+' ya estaban');
    await importar(pag,fPdf2);
    const sol=await pag.evaluate(()=>document.getElementById('imp-prev').innerText);
    ok(sol.includes('2 nuevos')&&sol.includes(yaOct+' ya estaban'),'PDF solapado (desde octubre + 2 nuevos): 2 nuevos y '+yaOct+' que ya estaban');
    await pag.click('#imp-ok');
    const total=MOVS_PRUEBA.length+2;
    ok(await pag.evaluate(n=>S.movs.length===n&&apCuadre({y:'',m:''}).saltos.length===0,total),'tras la 2.ª importación: '+total+' movimientos y el saldo sigue encajando');
    // Filtro desde un movimiento con IBAN: propone el IBAN
    await pag.evaluate(()=>goMovs({cat:'_'}));
    const sinAntes=await pag.evaluate(()=>S.movs.filter(m=>!m.cat).length);
    await pag.evaluate(ib=>apFiltroDesde(S.movs.find(m=>m.con.includes(ib)).id),IBAN_KM);
    ok(await pag.evaluate(()=>document.getElementById('rg-txt').value)===IBAN_KM,'🪄 en una transferencia propone el IBAN de quien cobra');
    await pag.selectOption('#rg-cat','km');
    const nKm=MOVS_PRUEBA.filter(r=>r[3].includes(IBAN_KM)).length+1;
    ok((await pag.evaluate(()=>document.getElementById('rg-prev').innerText)).includes('Encaja con '+nKm+' movimientos'),'vista previa del filtro: encaja con '+nKm+' movimientos');
    await pag.click('#rg-ok');
    const fl=await pag.evaluate(()=>({sin:S.movs.filter(m=>!m.cat).length,km:S.movs.filter(m=>m.cat==='km').length,mias:S.reglas.filter(r=>!r.serie).length}));
    ok(fl.km===nKm&&fl.sin===sinAntes-nKm&&fl.mias===1,'el filtro por IBAN manda los '+nKm+' reembolsos a «Viajes › Hojas de gastos de viaje»');
    // Un IBAN escrito con espacios se junta solo
    await pag.evaluate(()=>apReglaModal(null,null));
    await pag.fill('#rg-txt',IBAN_POL.replace(/(.{4})/g,'$1 ').trim());await pag.selectOption('#rg-cat','seg_col');await pag.click('#rg-ok');
    ok(await pag.evaluate(ib=>S.reglas.some(r=>r.txt===ib)&&S.movs.find(m=>m.con.includes(ib)).cat==='seg_col',IBAN_POL),'un IBAN escrito con espacios se junta y clasifica la póliza en «Seguros › Póliza colectiva»');
    // Descripción propia (pulsando sobre ella en la lista) y columna «Notas»
    await pag.evaluate(()=>goMovs({}));
    const idD=await pag.evaluate(()=>S.movs.find(m=>/BIZUM/.test(m.con)).id);
    ok(await pag.evaluate(()=>{const th=[...document.querySelectorAll('.mv-tbl th')].map(x=>x.textContent.trim());return th.includes('Descripción')&&th.includes('Notas')&&!th.some(x=>/banco/i.test(x));}),'Movimientos: columnas «Descripción» y «Notas»');
    await pag.click('#mvd-'+idD+' .ed-txt');
    ok(await pag.evaluate(id=>document.activeElement.id==='ed-des-'+id&&document.activeElement.value==='PAGO BIZUM A PERSONA PRUEBA',idD),'al pulsar sobre la descripción se puede escribir, y empieza con la del banco');
    await pag.fill('#ed-des-'+idD,'Corona de flores para el funeral');await pag.press('#ed-des-'+idD,'Enter');
    const d1=await pag.evaluate(id=>{const m=apMov(id),td=document.getElementById('mvd-'+id);return{des:m.des,con:m.con,cat:m.cat,reg:m.reg,man:m.man,txt:td.innerText,toast:document.getElementById('toast').innerText};},idD);
    ok(d1.des==='Corona de flores para el funeral'&&d1.con==='PAGO BIZUM A PERSONA PRUEBA'&&d1.txt.includes('Corona de flores para el funeral')&&d1.txt.includes('🏦 PAGO BIZUM'),'la descripción nueva se ve en la lista y la del banco sigue debajo (y guardada tal cual)');
    ok(d1.cat==='flor'&&d1.reg==='s18'&&d1.man===0&&d1.toast.includes('Coronas y flores'),'los filtros leen también la descripción: «Corona de flores…» va a «Coronas y flores» '+JSON.stringify([d1.cat,d1.reg,d1.toast]));
    ok(await pag.evaluate(()=>{MF.q='funeral';const n=apMovsFiltrados().length;MF.q='';return n===1;}),'el buscador encuentra el movimiento por su descripción nueva');
    await pag.click('#mvd-'+idD+' .ed-txt');await pag.fill('#ed-des-'+idD,'Otra cosa');await pag.press('#ed-des-'+idD,'Escape');
    ok(await pag.evaluate(id=>apMov(id).des==='Corona de flores para el funeral'&&!document.getElementById('ed-des-'+id),idD),'Esc deja la descripción que había');
    await pag.click('#mvd-'+idD+' .ed-txt');await pag.fill('#ed-des-'+idD,'');await pag.press('#ed-des-'+idD,'Enter');
    ok(await pag.evaluate(id=>{const m=apMov(id);return!('des' in m)&&m.cat===''&&document.getElementById('mvd-'+id).innerText.trim().startsWith('PAGO BIZUM');},idD),'con la descripción vacía vuelve la del banco (y la clasificación de antes)');
    await pag.click('#mvn-'+idD+' .ed-txt');await pag.fill('#ed-nota-'+idD,'Pagado por la tesorera');await pag.press('#ed-nota-'+idD,'Enter');
    ok(await pag.evaluate(id=>{const m=apMov(id);return m.nota==='Pagado por la tesorera'&&m.cat===''&&document.getElementById('mvn-'+id).innerText.includes('📝 Pagado por la tesorera');},idD),'la nota se escribe en la columna «Notas» (y no cambia la clasificación)');
    await pag.click('#mvn-'+idD+' .ed-txt');await pag.fill('#ed-nota-'+idD,'');await pag.press('#ed-nota-'+idD,'Enter');
    ok(await pag.evaluate(()=>{const n=apCeldaNotas({con:'TRANS BANCA VIRTUAL',mov:'',obs:'Jamones 2023',nota:'Factura en el cajón',id:'x'});return n.includes('🖍️ Jamones 2023')&&n.includes('📝 Factura en el cajón')&&!apCeldaNotas({con:'COMPRA X',mov:'',obs:'COMPRA X',nota:'',id:'y'}).includes('🖍️');}),'«Notas» enseña la nota del extracto (🖍️, la escrita sobre el PDF) y la tuya (📝)');
    ok(await pag.evaluate(()=>{const o=apNorm({movs:[{id:'a',f:'2026-01-01',con:'X',des:'X',imp:-1},{id:'b',f:'2026-01-01',con:'X',des:' Y ',imp:-1}]});return!('des' in o.movs[0])&&o.movs[1].des==='Y';}),'una descripción igual a la del banco no se guarda');
    // desde ✏️ (y se conserva en la copia): la póliza la clasifica tu filtro, que va primero
    const idPol=await pag.evaluate(ib=>S.movs.find(m=>m.con.includes(ib)).id,IBAN_POL);
    await pag.evaluate(id=>apEditMov(id),idPol);
    await pag.fill('#em-des','Póliza del seguro colectivo');await pag.click('#em-ok');
    ok(await pag.evaluate(id=>{const m=apMov(id);return m.des==='Póliza del seguro colectivo'&&m.cat==='seg_col'&&m.man===0&&document.getElementById('mvd-'+id).innerText.includes('Póliza del seguro colectivo');},idPol),'✏️ también deja cambiar la descripción de un movimiento del banco');
    ok(await pag.evaluate(()=>!!document.getElementById('overlay').hidden),'si su filtro no clasifica nada más, no pregunta por los demás');
    // La misma descripción para los demás del mismo filtro (de serie: comisiones; tuyo: el IBAN de las hojas de gastos)
    await pag.evaluate(()=>goMovs({}));
    const com=await pag.evaluate(()=>{const ls=S.movs.filter(m=>m.reg==='s10'&&!m.man);ls[ls.length-1].des='Comisión de la transferencia especial';stor();goMovs({});return{ids:ls.map(m=>m.id),n:ls.length};});
    await pag.click('#mvd-'+com.ids[0]+' .ed-txt');await pag.fill('#ed-des-'+com.ids[0],'Comisión por transferencia');await pag.press('#ed-des-'+com.ids[0],'Enter');
    const q1=await pag.evaluate(()=>({abierta:!document.getElementById('overlay').hidden,txt:document.getElementById('modal-body').innerText,n:document.querySelectorAll('ul.dso-l input').length,marc:document.querySelectorAll('ul.dso-l input:checked').length,ok:document.getElementById('dso-ok').textContent}));
    ok(q1.abierta&&q1.txt.includes('el filtro de serie')&&q1.txt.includes('COMISION TRANSFERENCIAS')&&q1.txt.includes('«Comisión por transferencia»')&&q1.n===com.n-1,'al cambiar la descripción, pregunta si se pone también a los otros '+(com.n-1)+' movimientos de su filtro de serie');
    ok(q1.marc===com.n-2&&q1.ok==='Cambiar '+(com.n-2)+' más'&&q1.txt.includes('(descripción tuya)'),'van marcados los que tenían la del banco; el que ya tiene una descripción propia va sin marcar · '+q1.ok);
    await pag.click('#dso-ok');
    const q2=await pag.evaluate(ids=>({des:ids.map(id=>apMov(id).des||''),cat:ids.map(id=>apMov(id).cat),abierta:!document.getElementById('overlay').hidden,toast:document.getElementById('toast').innerText}),com.ids);
    ok(q2.des.slice(0,-1).every(d=>d==='Comisión por transferencia')&&q2.des[q2.des.length-1]==='Comisión de la transferencia especial'&&q2.cat.every(c=>c==='com_tr')&&!q2.abierta&&q2.toast.includes((com.n-2)+' movimientos más'),'«Cambiar» pone la descripción a los marcados y respeta la propia del otro · '+q2.toast);
    await pag.click('#mvd-'+com.ids[1]+' .ed-txt');await pag.fill('#ed-des-'+com.ids[1],'');await pag.press('#ed-des-'+com.ids[1],'Enter');
    const q3=await pag.evaluate(()=>({txt:document.getElementById('modal-body').innerText,n:document.querySelectorAll('ul.dso-l input').length,marc:document.querySelectorAll('ul.dso-l input:checked').length}));
    ok(q3.txt.includes('¿Vuelven también a la descripción del banco?')&&q3.n===com.n-1&&q3.marc===com.n-2,'al vaciarla, ofrece que los demás vuelvan también a la del banco (marcados los que tenían la misma)');
    await pag.click('#dso-no');
    ok(await pag.evaluate(ids=>!('des' in apMov(ids[1]))&&apMov(ids[0]).des==='Comisión por transferencia'&&document.getElementById('overlay').hidden,com.ids),'«Solo este» cambia solo el movimiento editado');
    await pag.evaluate(id=>apEditMov(id),com.ids[0]);await pag.fill('#em-des','');await pag.click('#em-ok');
    await pag.waitForSelector('#dso-ok');await pag.click('#dso-ok');
    ok(await pag.evaluate(ids=>ids.slice(0,-1).every(id=>!('des' in apMov(id)))&&apMov(ids[ids.length-1]).des==='Comisión de la transferencia especial',com.ids),'desde ✏️ también pregunta: vuelven todos a la del banco menos el de la descripción propia');
    const km=await pag.evaluate(ib=>S.movs.filter(m=>m.con.includes(ib)&&!m.man).map(m=>m.id),IBAN_KM);
    await pag.evaluate(id=>apEditMov(id),km[0]);await pag.fill('#em-des','Hoja de gastos de viaje');await pag.click('#em-ok');
    await pag.waitForSelector('#dso-ok');
    ok(await pag.evaluate(()=>document.getElementById('modal-body').innerText.includes('tu filtro')),'también con tus filtros (el del IBAN de las hojas de gastos)');
    await pag.click('#dso-todos');await pag.click('#dso-todos');await pag.uncheck('#dso-todos');
    ok(await pag.evaluate(()=>document.getElementById('dso-ok').disabled&&document.getElementById('dso-ok').textContent==='Marca alguno'),'«Marcar todos» los marca y desmarca; sin ninguno no se puede aceptar');
    await pag.check('#dso-1');await pag.click('#dso-ok');
    ok(await pag.evaluate(ids=>ids.filter(id=>apMov(id).des==='Hoja de gastos de viaje').length===2&&ids.every(id=>apMov(id).cat==='km'),km),'se cambia solo el que marques');
    ok(await pag.evaluate(id=>{const m=apMov(id),a=[m.man,m.reg,m.cat];m.man=1;m.reg='';const r=apFiltroDelMov(m);[m.man,m.reg,m.cat]=a;return r&&r.id==='s10';},com.ids[2]),'en uno puesto a mano, su filtro es el primero que encaja con él');
    await pag.evaluate(ids=>{ids.forEach(id=>{delete apMov(id).des;});stor();},[...km,...com.ids]);
    // Cambio a mano: no lo pisa un filtro, y propone crear uno
    await pag.evaluate(()=>goMovs({}));
    const idB=await pag.evaluate(()=>S.movs.find(m=>/BIZUM/.test(m.con)).id);
    await pag.selectOption('#mv-'+idB+' select[aria-label="Concepto"]','flor');
    ok(await pag.evaluate(()=>document.getElementById('mv-sug').innerText.includes('PRUEBA')),'tras ponerlo a mano propone crear un filtro');
    await pag.evaluate(()=>{apAplicar();});
    ok(await pag.evaluate(id=>{const m=apMov(id);return m.cat==='flor'&&m.man===1;},idB),'lo puesto a mano se mantiene al volver a aplicar los filtros');
    // Pago en efectivo apuntado a mano: cuenta en el resultado, no en el saldo del banco
    const antesMano=await pag.evaluate(()=>{const s=apStats({y:'2026',m:''});return{g:s.g,cu:apCuadre({y:'',m:''}).fin};});
    await pag.evaluate(()=>apNuevoMov());
    await pag.fill('#em-f','2026-11-10');await pag.fill('#em-imp','12,50');await pag.fill('#em-con','Sellos (efectivo)');await pag.selectOption('#em-cat','corr');await pag.click('#em-ok');
    const mano=await pag.evaluate(()=>{const s=apStats({y:'2026',m:''});return{g:s.g,cu:apCuadre({y:'',m:''}).fin,man:s.man};});
    ok(mano.g===antesMano.g+1250&&mano.cu===antesMano.cu&&mano.man===-1250,'un pago en efectivo apuntado a mano suma 12,50 € a los gastos y no toca el saldo del banco');
    await pag.evaluate(()=>{RF={y:'2026',m:'',ma:'t',det:true};goTab('resumen');});
    const est26=await pag.evaluate(()=>document.getElementById('estado').innerText);
    ok(est26.includes('Apuntes a mano que no pasan por el banco')&&est26.includes('Coincide con el saldo que da el banco'),'el estado de cuentas descuenta el apunte a mano y sigue coincidiendo con el banco');
    // Extraordinario
    await pag.evaluate(()=>goMovs({}));
    const idH=await pag.evaluate(()=>S.movs.find(m=>/HOTEL PRUEBA/.test(m.con)).id);
    await pag.click('#ext-'+idH);
    const ex=await pag.evaluate(()=>{const s=apStats({y:'2026',m:''}),a=apPorAnios();return{ext:apMov(S.movs.find(m=>/HOTEL PRUEBA/.test(m.con)).id).ext,g:s.g,ge:s.ge,med:a['2026'].med,g26:a['2026'].g,n26:a['2026'].nMeses};});
    ok(ex.ext===1&&ex.g===mano.g&&ex.ge===14000&&Math.abs(ex.med-(ex.g26-14000)/ex.n26)<1e-9,'⚡ el hotel queda como extraordinario: el total no cambia y la media al mes no lo cuenta');
    await pag.click('#ext-'+idH);
    // Copia de seguridad (Guardar descarga el JSON) y volver a abrirla
    const[dl]=await Promise.all([pag.waitForEvent('download'),pag.click('#save-btn')]);
    const copia=path.join(TMP,'copia.json');await dl.saveAs(copia);
    const cj=JSON.parse(fs.readFileSync(copia,'utf8'));
    ok(cj.app==='contabilidad-aplo'&&cj.datos.movs.length===total+1&&dl.suggestedFilename()==='contabilidad_aplo_datos.json','Guardar descarga la copia completa ('+(total+1)+' movimientos) en «contabilidad_aplo_datos.json»');
    const antes=await pag.evaluate(()=>JSON.stringify({...S,log:0})),nlog=await pag.evaluate(()=>S.log.length);
    await pag.evaluate(()=>{S.movs=[];stor();});
    await pag.setInputFiles('#imp-file',copia);await pag.waitForTimeout(400);
    ok(await pag.evaluate(a=>JSON.stringify({...S,log:0})===a,antes),'abrir la copia deja los datos exactamente igual');
    ok(await pag.evaluate(n=>S.log.length===n+1&&S.log[n].o.startsWith('📂 Copia abierta: copia.json'),nlog),'y el registro de cambios apunta que se abrió una copia');
    // Deshacer
    await pag.evaluate(()=>{S.movs[0].cat='ogas_o';S.movs[0].man=1;S.partidas[0].n='Cambiada';stor();apUndoAsk();});
    ok((await pag.evaluate(()=>document.getElementById('modal-body').innerText)).includes('Las partidas y los conceptos vuelven a como estaban'),'Deshacer avisa de que las partidas vuelven a como estaban');
    await pag.click('#ap-undo-ok');
    ok(await pag.evaluate(a=>JSON.stringify({...S,log:0})===a,antes),'Deshacer vuelve al último guardado');
    // Ajustes: mover un concepto a otra partida, cambiar el tipo de una partida, crear y borrar
    await pag.evaluate(()=>goTab('ajustes'));
    const g0=await pag.evaluate(()=>{const s=apStats({y:'',m:''});return{viaj:s.par.viaj.t,prof:s.par.prof.t,gest:s.cat.gest.t};});
    await pag.selectOption('select[onchange*="apCatSet(\'gest\',\'p\'"]','viaj');
    const g1=await pag.evaluate(()=>{const s=apStats({y:'',m:''});return{viaj:s.par.viaj.t,prof:s.par.prof?s.par.prof.t:0,p:apCat('gest').p};});
    ok(g1.p==='viaj'&&g1.viaj===g0.viaj+g0.gest&&g1.prof===g0.prof-g0.gest,'mover «Gestoría» a «Viajes» pasa sus '+g0.gest/100+' € de una partida a otra');
    await pag.selectOption('select[onchange*="apCatSet(\'gest\',\'p\'"]','prof');
    await pag.evaluate(()=>apParNueva());
    const np=await pag.evaluate(()=>{const p=S.partidas[S.partidas.length-1];return{p,c:S.cats.filter(c=>c.p===p.id).length};});
    ok(np.p.n==='Nueva partida'&&np.c===1,'«➕ Nueva partida» crea la partida con un concepto');
    await pag.evaluate(id=>{apParSet(id,'t','i');},np.p.id);
    ok(await pag.evaluate(id=>S.cats.filter(c=>c.p===id).every(c=>c.t==='i'),np.p.id),'al cambiar la partida a «Ingreso», sus conceptos pasan a ser de ingreso');
    await pag.evaluate(id=>{apParBorrar(id);},np.p.id);await pag.click('#ap-confirm-ok');
    ok(await pag.evaluate(id=>!apPar(id)&&!S.cats.some(c=>c.p===id),np.p.id),'borrar la partida borra también sus conceptos');
    await pag.evaluate(()=>{apCatBorrar('com_tr');});await pag.click('#ap-confirm-ok');
    const bor=await pag.evaluate(()=>({cat:apCat('com_tr'),movs:S.movs.filter(m=>/^COMISION TRANSFERENCIAS/.test(m.con)).map(m=>m.cat)}));
    ok(!bor.cat&&bor.movs.every(c=>c==='com_otr'),'al borrar «Comisiones por transferencia», sus movimientos los recoge el filtro general de comisiones');
    await pag.evaluate(()=>{apUndoDo();});
    ok(await pag.evaluate(a=>JSON.stringify({...S,log:0})===a,antes),'y Deshacer lo devuelve todo a como estaba');
    // Presupuesto por partida
    const pz=await pag.evaluate(()=>{PF.y='2025';goTab('presu');apPresuSet('2025','cuotas','20.000');apPresuSet('2025','asam','500,50');apPresuSet('2025','viaj','abc');
      return{pz:S.presu['2025'],ti:apPresuTot('2025','i'),tg:apPresuTot('2025','g')};});
    ok(JSON.stringify(pz.pz)===JSON.stringify({cuotas:20000,asam:500.5})&&pz.ti===2000000&&pz.tg===50050,'presupuesto 2025: cuotas 20.000 € y asambleas 500,50 € (una cantidad que no se entiende no se guarda)');
    await pag.waitForTimeout(50);
    const cuo25=suma(MOVS_PRUEBA,r=>r[5]==='cuo_nom'&&r[0].endsWith('2025'));
    const tp=await pag.evaluate(()=>document.getElementById('content').innerText);
    ok(tp.includes('de 20.000,00 € presupuestados')&&tp.includes(Math.round(cuo25/20000)+' %'),'la pestaña Presupuesto compara: cuotas reales '+cuo25/100+' € de 20.000 € presupuestados');
    await pag.evaluate(()=>{RF={y:'2025',m:'',ma:'t',det:true};goTab('resumen');});
    ok(await pag.evaluate(()=>{const t=document.getElementById('content').innerText;return /PRESUPUESTO/i.test(t)&&t.includes('20.000,00 €')&&t.includes('de 20.000,00 € presupuestados');}),'el Resumen de 2025 enseña el presupuesto y lo ejecutado de cada partida');
    await pag.evaluate(()=>{RF={y:'2025',m:'03',ma:'t',det:true};renderResumen();});
    ok(await pag.evaluate(()=>!/PRESUPUESTO/i.test([...document.querySelectorAll('#content th')].map(x=>x.innerText).join(' '))),'viendo un solo mes, el Resumen no mezcla el presupuesto del año');
    const pr=await pag.evaluate(()=>{PF.y='2026';apPresuProponer('2025');const a=S.presu['2026'];PF.y='2027';apPresuCopiar('2026');return{a,b:S.presu['2027']};});
    ok(pr.a.cuotas===Math.round(cuo25/1000)*10&&pr.a.asam===Math.round(-suma(MOVS_PRUEBA,r=>r[5]==='asam_com'&&r[0].endsWith('2025'))/1000)*10&&JSON.stringify(pr.b)===JSON.stringify(pr.a),'«Rellenar con lo real de 2025» (redondeado a 10 €) y «Copiar el de 2026» para 2027');
    // Modelo 347
    const m1=await pag.evaluate(ib=>{const fs=ap347('2025');return{dec:fs.filter(f=>f.tot>300506).map(f=>[f.t.id,f.cl,f.tot,f.q]),km:(fs.find(f=>f.t.id==='k:'+ib)||{}).tot,b:fs.filter(f=>f.cl==='B'&&f.tot>300506).length,b500:(fs.find(f=>f.cl==='B')||{}).tot};},IBAN_KM);
    const km25=-suma(MOVS_PRUEBA,r=>r[3].includes(IBAN_KM)&&r[0].endsWith('2025'));
    ok(JSON.stringify(m1.dec)===JSON.stringify([['k:'+IBAN_POL,'A',1500000,[0,0,0,1500000]]])&&m1.km===km25&&m1.b===0&&m1.b500===50000,'347 de 2025: solo la transferencia de 15.000 € (4.º trimestre) pasa de 3.005,06 €; las cuotas no cuentan, y ni los reembolsos ('+km25/100+' €) ni el abono de la federación (500 €, clave B) llegan');
    await pag.evaluate(()=>{M347.y='2025';goTab('m347');apTerModal('k:ES2222222222222222222222');});
    await pag.waitForFunction(()=>document.activeElement&&document.activeElement.id==='ter-n');
    await pag.fill('#ter-n','Proveedor de prueba SL');await pag.fill('#ter-nif','b-12.345.678');await pag.click('#ter-ok');
    const m2=await pag.evaluate(()=>({ter:S.terceros,txt:apTexto347('2025'),dec:document.getElementById('content').innerText}));
    ok(m2.ter.length===1&&m2.ter[0].nif==='B12345678'&&m2.txt.split('\n')[2]==='B12345678\tProveedor de prueba SL\tA (pagos)\t0,00\t0,00\t0,00\t15.000,00\t15.000,00','nombre y NIF del tercero (el NIF se limpia) y la lista para la gestoría: '+JSON.stringify(m2.txt.split('\n')[2]));
    await pag.evaluate(id=>apTerModal(id),m2.ter[0].id);await pag.waitForFunction(()=>document.activeElement&&document.activeElement.id==='ter-n');await pag.selectOption('#ter-unir','k:'+IBAN_KM);await pag.click('#ter-ok');
    const m3=await pag.evaluate(()=>{const f=ap347('2025')[0];return{n:f.t.n,tot:f.tot,claves:S.terceros[0].claves.length};});
    ok(m3.n==='Proveedor de prueba SL'&&m3.tot===1500000+km25&&m3.claves===2,'juntar dos formas del mismo tercero suma lo de las dos');
    await pag.evaluate(o=>{closeModal();apTerSeparar(o.id,o.ib);closeModal();},{id:m2.ter[0].id,ib:IBAN_KM});
    ok(await pag.evaluate(()=>ap347('2025')[0].tot===1500000&&S.terceros[0].claves.length===1),'y separarlas lo deja como estaba');
    await pag.evaluate(()=>goMovs({ter:S.terceros[0].id,y:'2025'}));
    ok(await pag.evaluate(()=>apMovsFiltrados().length===1&&!!document.getElementById('mv-ter')),'desde el 347 se ven los movimientos de ese tercero');
    await pag.evaluate(()=>{apParSet('cuotas','n347',0);});
    ok(await pag.evaluate(()=>ap347('2025').some(f=>f.cl==='B'&&/CENTRALES NUCLEARES/.test(f.t.n)&&f.tot>300506)),'si «Cuotas de afiliados» cuenta para el 347 (Ajustes), aparece lo cobrado de Centrales Nucleares (clave B)');
    await pag.evaluate(()=>{apParSet('cuotas','n347',1);apTerModal(S.terceros[0].id);});await pag.waitForFunction(()=>document.activeElement&&document.activeElement.id==='ter-n');await pag.check('#ter-no');await pag.fill('#ter-mot','de prueba');await pag.click('#ter-ok');
    ok(await pag.evaluate(()=>ap347('2025').every(f=>f.tot<=300506||f.t.no)&&apTexto347('2025').split('\n').length===2),'marcado «no se declara», sale de la lista para la gestoría');
    await pag.evaluate(()=>{apTerModal(S.terceros[0].id);});await pag.waitForFunction(()=>document.activeElement&&document.activeElement.id==='ter-n');await pag.uncheck('#ter-no');await pag.fill('#ter-mot','');await pag.click('#ter-ok');
    // 📎 Facturas: añadir PDF, pago propuesto por el importe y la fecha, adjuntar desde un pago, ver, ZIP y recuperar
    const fHot=path.join(TMP,'factura_hotel.pdf'),fGes=path.join(TMP,'factura_gestoria.pdf'),fTic=path.join(TMP,'tique_parking.png');
    await escribirPdf(chromium,htmlFactura('HOTEL PRUEBA SL','B11111119','16/04/2026','Habitación doble','140,00 €'),fHot);
    await escribirPdf(chromium,htmlFactura('GESTORÍA PRUEBA SL','B22222228','08/03/2025','Presentación del modelo 347','36,30 €'),fGes);
    await escribirPdf(chromium,htmlFactura('CORREOS PRUEBA','B33333337','07/01/2026','Apartado postal','88,72 €'),path.join(TMP,'factura_correos.pdf'));
    {const nv=await chromium.launch(),pp=await nv.newPage({viewport:{width:300,height:200}});await pp.setContent('<p style="font:20px Arial">PARKING CENTRO · 12,30 €</p>');await pp.screenshot({path:fTic});await nv.close();}
    const sj0=await pag.evaluate(()=>{MF={...MF_DEF,t:'sj'};return apMovsFiltrados().length;});
    await pag.evaluate(()=>{FF={y:'',e:'',q:''};goTab('docs');});
    await pag.setInputFiles('#doc-file',[fHot,fGes]);await pag.waitForFunction('S.docs.length===2',null,{timeout:30000});await pag.waitForTimeout(200);
    const dc=await pag.evaluate(()=>S.docs.map(d=>({num:d.num,f:d.f,imp:d.imps,nif:d.nif,emi:d.emi,tot:d.tot,nfac:d.nfac,loc:d.loc,pago:d.movs.map(apMov).map(m=>[m.f,m.imp])[0]||null,sug:apDocSugerencia(d)&&[apDocSugerencia(d).f,apDocSugerencia(d).imp]})));
    ok(dc[0].num==='2026-001'&&dc[1].num==='2025-001'&&dc[0].f==='2026-04-16'&&dc[0].loc===1,'cada PDF recibe su nº de justificante por el año de su fecha (2026-001, 2025-001) y se guarda en el navegador');
    ok(dc[0].imp.includes(14000)&&dc[1].imp.includes(3630)&&dc[0].nif==='B11111119'&&dc[0].emi==='HOTEL PRUEBA SL'&&dc[0].tot===14000&&dc[0].nfac==='F-0001','lee en el PDF el proveedor, su NIF, el nº, la fecha y el total');
    ok(JSON.stringify(dc[0].pago)===JSON.stringify(['2026-04-17',-140])&&!dc[0].sug,'la del hotel se asocia sola a su pago (mismo total y mismo nombre, al día siguiente)');
    ok(!dc[1].pago&&JSON.stringify(dc[1].sug)===JSON.stringify(['2025-03-08',-36.3]),'la de la gestoría (el banco dice otro nombre) solo se propone: la de 2025 (36,30 €, no la de 2026)');
    ok(await pag.evaluate(()=>{const t=apTercero(apMov(S.docs[0].movs[0]));return t.n==='HOTEL PRUEBA SL'&&t.nif==='B11111119';}),'el proveedor y su NIF quedan apuntados en el Modelo 347');
    ok(await pag.evaluate(()=>!!document.getElementById('car-elegir-res')&&document.getElementById('doc-res').innerText.includes('carpeta donde tienes la app')),'sin carpeta, ofrece guardar las facturas en la carpeta de la app');
    await pag.click('#doc-sug-ok');
    ok(await pag.evaluate(()=>S.docs.every(d=>d.movs.length===1)&&apMov(S.docs[0].movs[0]).con.includes('HOTEL PRUEBA')),'«✅ Aceptar los pagos propuestos» asocia cada factura a su pago');
    await pag.setInputFiles('#doc-file',fHot);await pag.waitForTimeout(800);
    ok(await pag.evaluate(()=>S.docs.length===2),'el mismo PDF otra vez no se guarda dos veces');
    await pag.evaluate(()=>apDocVer(S.docs[0].id));await pag.waitForSelector('#doc-vista canvas',{timeout:20000});
    ok(await pag.evaluate(()=>document.querySelectorAll('#doc-vista canvas').length===1),'👁 dibuja el PDF dentro de la app');
    await pag.evaluate(()=>closeModal());
    const idPk=await pag.evaluate(()=>{goMovs({});return S.movs.find(m=>/PARKING CENTRO/.test(m.con)).id;});
    await pag.evaluate(id=>apDocAdjuntar(id),idPk);await pag.setInputFiles('#doc-file-mov',fTic);await pag.waitForFunction('S.docs.length===3',null,{timeout:20000});
    await pag.waitForSelector('#mv-'+idPk+' .doc-on',{timeout:5000}).catch(()=>{});
    const tk=await pag.evaluate(id=>{const d=S.docs[2];return[d.num,d.tipo,d.movs.join(),document.querySelector('#mv-'+id+' .doc-on')?1:0];},idPk);
    ok(JSON.stringify(tk)===JSON.stringify(['2026-002','image/png',idPk,1]),'📎 en un pago: la foto del tique se guarda como 2026-002, asociada a ese pago, y el pago enseña su 📎'+(JSON.stringify(tk)===JSON.stringify(['2026-002','image/png',idPk,1])?'':' '+JSON.stringify(tk)));
    const idBz=await pag.evaluate(()=>S.movs.find(m=>/BIZUM/.test(m.con)).id);
    await pag.evaluate(id=>apEditMov(id),idBz);await pag.check('#em-nj');await pag.fill('#em-njm','Ya lo justifica otro documento');await pag.click('#em-ok');
    const sj1=await pag.evaluate(()=>{MF={...MF_DEF,t:'sj'};return apMovsFiltrados().length;});
    ok(sj1===sj0-4,'«📎 Pagos sin justificante»: '+sj0+' → '+sj1+' (3 con documento y 1 marcado «no lleva justificante»)');
    const[dlz]=await Promise.all([pag.waitForEvent('download'),pag.evaluate(()=>apDocsZipDescargar())]);
    const zip=path.join(TMP,'facturas.zip');await dlz.saveAs(zip);
    const zl=JSON.parse(execFileSync('python3',['-c','import zipfile,sys,json;z=zipfile.ZipFile(sys.argv[1]);print(json.dumps({"err":z.testzip(),"n":z.namelist(),"m":len(json.loads(z.read("facturas_aplo.json"))["docs"])}))',zip],{encoding:'utf8'}));
    ok(zl.err===null&&zl.m===3&&JSON.stringify(zl.n)===JSON.stringify(['2025/Servicios profesionales/2025-001 GESTORÍA PRUEBA SL 36,30 €.pdf','2026/Viajes y representación/2026-001 HOTEL PRUEBA SL 140,00 €.pdf','2026/Viajes y representación/2026-002 PARKING CENTRO 12,30 €.png','facturas_aplo.json']),'📦 el ZIP está bien hecho y ordenado por año, partida y número: '+zl.n.join(' · '));
    const[dlc]=await Promise.all([pag.waitForEvent('download'),pag.click('#save-btn')]);
    const copiaD=path.join(TMP,'copia_docs.json');await dlc.saveAs(copiaD);
    {const p2=await abrir(chromium);
      await p2.pag.setInputFiles('#imp-file',copiaD);await p2.pag.waitForTimeout(500);
      const a=await p2.pag.evaluate(async()=>{const r=[];for(const d of S.docs)r.push(!!(await apDocArchivo(d)));return{n:S.docs.length,hay:r};});
      ok(a.n===3&&a.hay.every(x=>!x),'en otro navegador, la copia 💾 trae la lista de facturas, pero no sus PDF');
      await p2.pag.evaluate(()=>goTab('docs'));await p2.pag.setInputFiles('#doc-zip',zip);await p2.pag.waitForFunction('document.getElementById("doc-res").innerText.includes("recuperados")',null,{timeout:20000});
      const b=await p2.pag.evaluate(async()=>{const r=[];for(const d of S.docs)r.push(!!(await apDocArchivo(d)));return{n:S.docs.length,hay:r};});
      ok(b.n===3&&b.hay.every(x=>x),'«📂 Recuperar de un ZIP» devuelve los 3 archivos a sus facturas, sin duplicarlas');
      await p2.pag.evaluate(()=>{S.docs.pop();stor();apDocsLimpiar();});await p2.pag.click('#ap-confirm-ok');await p2.pag.waitForTimeout(400);
      ok(await p2.pag.evaluate(async()=>(await apIdb('readonly',st=>st.getAllKeys())).length===2),'🧹 «Liberar espacio» borra el archivo de la factura quitada');
      errTodos.push(...p2.errores);await p2.nav.close();}
    // El mismo extracto en Excel da lo mismo que el PDF
    {const p2=await abrir(chromium);await importar(p2.pag,fXls);
      const x=await p2.pag.evaluate(()=>({n:IMP.movs.length,saltos:IMP.saltos.length,con:IMP.movs.map(m=>m.con),imp:IMP.movs.map(m=>m.imp),f:IMP.movs.map(m=>m.f)}));
      const y=await pag.evaluate(n=>({con:S.movs.filter(m=>m.src==='banco').sort(apCrono).slice(0,n).map(m=>m.con),imp:S.movs.filter(m=>m.src==='banco').sort(apCrono).slice(0,n).map(m=>m.imp),f:S.movs.filter(m=>m.src==='banco').sort(apCrono).slice(0,n).map(m=>m.f)}),MOVS_PRUEBA.length);
      ok(x.n===MOVS_PRUEBA.length&&x.saltos===0&&JSON.stringify([x.con,x.imp,x.f])===JSON.stringify([y.con,y.imp,y.f]),'el mismo extracto en Excel se lee igual que el PDF');
      errTodos.push(...p2.errores);await p2.nav.close();}
    // Ventanas: seleccionar texto y soltar fuera no las cierra
    await pag.evaluate(()=>apReglaModal({txt:'TEXTO LARGO PARA SELECCIONAR',cat:'mat'},null));
    const bx=await pag.locator('#rg-txt').boundingBox(),mb=await pag.locator('#modal-body').boundingBox();
    await pag.mouse.move(bx.x+bx.width-10,bx.y+bx.height/2);await pag.mouse.down();
    await pag.mouse.move(mb.x-40,bx.y+bx.height/2,{steps:8});await pag.mouse.up();
    ok(await pag.evaluate(()=>!document.getElementById('overlay').hidden),'seleccionar texto en la ventana y soltar fuera no la cierra');
    await pag.mouse.click(mb.x-40,mb.y+20);
    ok(await pag.evaluate(()=>document.getElementById('overlay').hidden),'pulsar en el fondo oscuro sí la cierra');
    await pag.evaluate(()=>{RF={y:'2026',m:'',ma:'t',det:true};MF={...MF_DEF};});
    comparar('prueba',await fotos(pag),path.join(PR,'referencias'));errTodos.push(...errores);await nav.close();}

  if(toca('6','Lector de facturas (facturas, justificante y extracto INVENTADOS: proveedor, NIF, fecha, total y cuenta → pago y Modelo 347)')){const C1=cuentaInventada('30010079000000001234'),C2=cuentaInventada('30010079000000005678'),C3=cuentaInventada('21000418000200051332');
    const lista=[['15.10.2026','15.10.2026','ABONO TRANSFERENCIAS','CENTRALES NUCLEARES ALMARAZ TR',9000,''],['09.11.2026','09.11.2026','TRANSFERENCIA INT','A '+C1.ccc,-3630,''],
      ['10.11.2026','10.11.2026','TRANSFERENCIA INT','A '+C2.ccc,-3630,''],['20.11.2026','20.11.2026','TARJETA DBTO SERVIRED','0000 COMPRA RTE. LA DEHESA',-1234.2,''],
      ['25.11.2026','25.11.2026','TRANS BANCA VIRTUAL','A '+C3.iban,-55,'']];
    const fExt=path.join(TMP,'extracto_lector.pdf'),fEmb=path.join(TMP,'factura_lineas.pdf'),fRes=path.join(TMP,'factura_columnas.pdf'),fJus=path.join(TMP,'justificante.pdf'),fPap=path.join(TMP,'factura_papeleria.pdf');
    await escribirPdf(chromium,htmlCaja(lista),fExt);
    await escribirPdf(chromium,htmlFacturaLineas({emi:'Embutidos Inventados',nif:'1234567L',fecha:'27 de octubre de 2026',num:'2026/9',nifAplo:'G00000000',con:'Obsequio navideño',base:'3300.00',iva:'330.00',tot:'3630.00',iban:C1.esp}),fEmb);
    await escribirPdf(chromium,htmlFacturaColumnas({emi:'RESTAURANTE LA DEHESA S.L.',nif:'B-10.123.453',num:'A-2026-0042',fecha:'28/09/2026',vence:'28/10/2026',nifAplo:'G00000000',con:'Menú asamblea general',tot:'1.234,20'}),fRes);
    await escribirPdf(chromium,htmlJustificante({fecha:'10/11/2026',ben:'Imprenta Inventada',iban:C2.esp,tot:'3.630,00',con:'Calendarios 2027'}),fJus);
    await escribirPdf(chromium,htmlFactura('PAPELERÍA INVENTADA SL','B11111119','24/11/2026','Material de oficina','55,00 €'),fPap);
    const{nav,pag,errores}=await abrir(chromium);
    const v=await pag.evaluate(c=>({nif:['1234567L','01.234.567-L','12345678A','G00000000','B-10.123.453','B10123459','X1234567L','ESB10123453'].map(apNifValido),
      ccc:apCccIban(c)+' '+apCccIban(c.slice(0,19)+((+c[19]+1)%10))}),C1.ccc);
    ok(JSON.stringify(v.nif)===JSON.stringify(['01234567L','01234567L','','G00000000','B10123453','','X1234567L','B10123453']),'NIF, NIE y CIF: se comprueba su letra o dígito de control (y al DNI sin el 0 se le pone): '+JSON.stringify(v.nif));
    ok(v.ccc===C1.iban+' ','un número de cuenta de 20 dígitos con los dígitos de control bien da su IBAN (y uno mal, nada)');
    await importar(pag,fExt);await pag.click('#imp-ok');
    await pag.evaluate(()=>goTab('docs'));
    await pag.setInputFiles('#doc-file',fEmb);await pag.waitForFunction('S.docs.length===1',null,{timeout:30000});await pag.waitForTimeout(200);
    const e1=await pag.evaluate(()=>{const d=S.docs[0],m=apMov(d.movs[0]),t=m&&apTercero(m);return{d:[d.cl,d.emi,d.nif,d.f,d.nfac,d.tot,d.iban,d.con],nifA:S.nif,pago:m&&[m.f,m.con],cat:m&&m.cat,ter:t&&[t.n,t.nif],res:document.getElementById('doc-res').innerText};});
    ok(JSON.stringify(e1.d)===JSON.stringify(['fac','Embutidos Inventados','01234567L','2026-10-27','2026/9',363000,C1.iban,'Obsequio navideño']),'lee la factura: proveedor, NIF (con el 0 que faltaba), «27 de octubre de 2026», nº, total con punto («3630.00 €»), IBAN y concepto');
    ok(e1.nifA==='G00000000'&&e1.res.includes('NIF de la asociación'),'el NIF que va junto al nombre de la asociación se apunta como el suyo (no es el del proveedor)');
    ok(e1.pago&&e1.pago[0]==='2026-11-09'&&e1.res.includes('misma cuenta'),'se asocia sola al pago del 09/11 (mismo total y la cuenta de la factura, que el banco da sin IBAN), no al del 10/11 del mismo importe');
    ok(JSON.stringify(e1.ter)===JSON.stringify(['Embutidos Inventados','01234567L']),'y queda en el Modelo 347 con su nombre y su NIF');
    ok(e1.cat==='navidad'&&e1.res.includes('Navidad'),'el pago, que el banco solo llama «TRANSFERENCIA INT», se clasifica en Lotes de Navidad por el concepto de la factura');
    const f1=await pag.evaluate(()=>ap347('2026').filter(f=>f.tot>300506&&f.fac).map(f=>[f.t.n,f.t.nif,f.cl,f.tot,f.q,f.fac]));
    ok(JSON.stringify(f1)===JSON.stringify([['Embutidos Inventados','01234567L','A',363000,[0,0,0,363000],1]]),'Modelo 347 de 2026: «Embutidos Inventados», NIF, clave A, 3.630,00 € en el 4.º trimestre y con su factura');
    await pag.setInputFiles('#doc-file',[fRes,fJus]);await pag.waitForFunction('S.docs.length===3',null,{timeout:30000});await pag.waitForTimeout(200);
    const e2=await pag.evaluate(()=>S.docs.slice(1).map(d=>{const m=apMov(d.movs[0]);return[d.cl,d.emi,d.nif,d.f,d.nfac,d.tot,m&&m.f];}));
    ok(JSON.stringify(e2[0])===JSON.stringify(['fac','RESTAURANTE LA DEHESA S.L.','B10123453','2026-09-28','A-2026-0042',123420,'2026-11-20']),'factura a dos columnas (cliente en un recuadro, «TOTAL FACTURA»): se lee y se asocia sola al pago con tarjeta (mismo total y nombre)');
    ok(JSON.stringify(e2[1])===JSON.stringify(['jus','Imprenta Inventada','','2026-11-10','',363000,'2026-11-10']),'un justificante de transferencia: beneficiario, importe y cuenta destino → su pago del 10/11 (sin NIF: no es una factura)');
    const q3=await pag.evaluate(()=>{const f=ap347('2026').find(f=>f.t.nif==='B10123453');return f&&f.q;});
    ok(JSON.stringify(q3)===JSON.stringify([0,0,123420,0]),'en el 347 la comida cuenta en el 3.er trimestre, el de la fecha de su factura (28/09), aunque se pagó en noviembre');
    const idP=await pag.evaluate(()=>{goMovs({});return S.movs.find(m=>m.imp===-55).id;});
    await pag.evaluate(id=>apDocAdjuntar(id),idP);await pag.setInputFiles('#doc-file-mov',fPap);await pag.waitForFunction('S.docs.length===4',null,{timeout:20000});await pag.waitForTimeout(200);
    const e3=await pag.evaluate(id=>{const d=S.docs[3],t=apTercero(apMov(id));return{movs:d.movs.join(),modal:!!document.getElementById('doc-res-ok'),ter:[t.n,t.nif]};},idP);
    ok(e3.movs===idP&&e3.modal&&JSON.stringify(e3.ter)===JSON.stringify(['PAPELERÍA INVENTADA SL','B11111119']),'📎 desde un pago: la factura se le asocia, la app enseña lo que ha leído y apunta el proveedor en el 347');
    await pag.evaluate(()=>closeModal());
    const fl=await pag.evaluate(()=>{const m=S.movs.find(m=>m.f==='2026-11-09'),ib=apSugerir(m),c=apCompila({id:'x',txt:ib,campo:'todo',signo:'',imp:null,cat:'navidad',on:true});return{ib,enc:apEncaja(c,m,apTextos(m)),otro:apEncaja(c,S.movs.find(x=>x.f==='2026-11-10'),apTextos(S.movs.find(x=>x.f==='2026-11-10')))};});
    ok(fl.ib===C1.iban&&fl.enc&&!fl.otro,'🪄 un filtro para «TRANSFERENCIA INT / A 3001…» propone su IBAN, y el filtro encaja con ese pago (y no con el otro)');
    await pag.evaluate(()=>{goTab('docs');apDocModal(S.docs[0].id);});await pag.fill('#dc-nif','12345678A');await pag.click('#dc-ok');await pag.waitForTimeout(150);
    ok(await pag.evaluate(()=>S.docs[0].nif==='12345678A'&&/no parece válido/.test(document.getElementById('toast').innerText)),'✏️ un NIF con la letra mal se guarda, pero avisa');
    await pag.evaluate(()=>{apDocModal(S.docs[0].id);});await pag.fill('#dc-nif','1234567-L');await pag.click('#dc-ok');
    await pag.evaluate(()=>{S.docs[0].lei=5;S.docs[0].emi='';S.docs[0].tot=0;stor();goTab('docs');});
    ok(await pag.evaluate(()=>!!document.getElementById('doc-releer')),'las facturas leídas con una versión anterior se pueden volver a leer (🔎)');
    await pag.click('#doc-releer');await pag.waitForFunction('S.docs[0].lei===AP_LEI',null,{timeout:20000});
    ok(await pag.evaluate(()=>S.docs[0].emi==='Embutidos Inventados'&&S.docs[0].tot===363000&&S.docs[0].nif==='01234567L'),'🔎 «Leerlas ahora» vuelve a sacar proveedor, NIF y total');
    comparar('facturas',await fotos(pag),path.join(PR,'referencias'));errTodos.push(...errores);await nav.close();}

  if(toca('6b','Hojas de gastos (INVENTADAS): quién la firma, para qué y el total → el único pago con ese importe')){const fH1=path.join(TMP,'hoja_1.pdf'),fH2=path.join(TMP,'hoja_2.pdf'),IB_P='ES7700000000000000000011',IB_Q='ES7700000000000000000012',IB_R='ES7700000000000000000013';
    await escribirPdf(chromium,htmlHojaGastos({quien:'PERSONA INVENTADA UNO',destino:'Madrid',fecha:'04/05/2026',objeto:'REUNIÓN DE PRUEBA EN MADRID',km:'190',tot:'98,60',firma:'12 de mayo de 2026'}),fH1);
    await escribirPdf(chromium,htmlHojaGastos({quien:'PERSONA INVENTADA DOS',destino:'Cáceres',fecha:'01/06/2026',objeto:'JORNADA DE PRUEBA',km:'147',tot:'75,00',firma:'02 de junio de 2026'}),fH2);
    const{nav,pag,errores}=await abrir(chromium);
    await pag.evaluate(([p,q,r])=>{
      const mv=(id,f,con,imp)=>({id,f,fv:f,con,mov:'',obs:'',imp,sal:null,div:'EUR',cat:'',man:0,reg:'',nota:'',src:'banco',k:id,lote:'',sq:0});
      S=apNuevo();apMigraciones();
      S.movs=[mv('h1','2026-05-20','TRANS BANCA VIRTUAL A '+p,-98.6),mv('h2','2026-06-10','TRANS BANCA VIRTUAL A '+q,-75),mv('h3','2026-06-12','TRANS BANCA VIRTUAL A '+r,-75)];
      apAplicar();stor();goTab('docs');},[IB_P,IB_Q,IB_R]);
    await pag.setInputFiles('#doc-file',fH1);await pag.waitForFunction('S.docs.length===1&&!!document.querySelector("#doc-res .doc-car")',null,{timeout:20000});
    const h1=await pag.evaluate(()=>{const d=S.docs[0],m=apMov('h1'),t=apTercero(m);return{d:[d.cl,d.hg,d.emi,d.nif,d.f,d.tot,d.con],movs:d.movs.join(),cat:m.cat,ter:t.n,res:document.getElementById('doc-res').innerText};});
    ok(JSON.stringify(h1.d)===JSON.stringify(['jus',1,'PERSONA INVENTADA UNO','','2026-05-04',9860,'Hoja de gastos · REUNIÓN DE PRUEBA EN MADRID']),'lee la hoja de gastos: quién la firma («D.:», no el nombre de la asociación), la fecha, el total y el objeto del gasto '+JSON.stringify(h1.d));
    ok(h1.movs==='h1'&&h1.res.includes('el único pago con ese importe'),'se asocia sola al único pago con ese importe (la hoja no trae la cuenta)');
    ok(h1.cat==='km'&&h1.ter==='PERSONA INVENTADA UNO'&&h1.res.includes('queda a nombre de «PERSONA INVENTADA UNO»'),'el pago va a «Hojas de gastos de viaje» y la cuenta queda a nombre de quien firma (es un justificante: no va al 347 como factura)');
    await pag.setInputFiles('#doc-file',fH2);await pag.waitForFunction('S.docs.length===2',null,{timeout:20000});await pag.waitForTimeout(300);
    ok(await pag.evaluate(()=>!S.docs[1].movs.length&&apMov('h2').cat===''&&apMov('h3').cat===''),'con dos pagos del mismo importe no elige ninguno: hay que decirle cuál');
    errTodos.push(...errores);await nav.close();}

  if(toca('6c','Rev. 11 (INVENTADO): escaneos (OCR), propuestas mientras escribes, varias facturas en un pago y 🗑 Eliminar')){const fE1=path.join(TMP,'escaneo_1.pdf'),fE2=path.join(TMP,'escaneo_2.pdf'),fJ1=path.join(TMP,'imprenta_1.pdf'),fJ2=path.join(TMP,'imprenta_2.pdf');
    const IB=n=>'ES77000000000000000000'+n;
    await escribirEscaneo(chromium,htmlHojaGastos({titulo:'JUSTIFICANTE DE GASTOS',quien:'PERSONA INVENTADA TRES',destino:'Almaraz',fecha:'10/09/2026',objeto:'ASAMBLEA DE PRUEBA',km:'242',tot:'123,40',firma:'14 de septiembre de 2026'}),fE1);
    await escribirEscaneo(chromium,htmlHojaGastos({titulo:'JUSTIFICANTE DE GASTOS',quien:'PERSONA INVENTADA CUATRO',destino:'Cáceres',fecha:'01/10/2026',objeto:'REUNIÓN DE PRUEBA',km:'147',tot:'75,00',firma:'02 de octubre de 2026'}),fE2);
    await escribirPdf(chromium,htmlFactura('IMPRENTA INVENTADA SL','B22222228','12/10/2026','Carteles','40,00 €'),fJ1);
    await escribirPdf(chromium,htmlFactura('IMPRENTA INVENTADA SL','B22222228','14/10/2026','Sobres impresos','60,00 €'),fJ2);
    const{nav,pag,errores}=await abrir(chromium);
    await pag.evaluate(ib=>{
      const mv=(id,f,con,imp,obs)=>({id,f,fv:f,con,mov:'',obs:obs||'',imp,sal:null,div:'EUR',cat:'',man:0,reg:'',nota:'',src:'banco',k:id,lote:'',sq:0});
      S=apNuevo();apMigraciones();
      S.movs=[mv('n1','2026-01-02','TARJETA DBTO SERVIRED 0000 COMPRA KIOSCO',-9.99),mv('e1','2026-09-15','TRANS BANCA VIRTUAL A '+ib[0],-123.4),
        mv('e2','2026-09-28','TRANS BANCA VIRTUAL A '+ib[1],-480,'Asamblea + varios'),mv('e3','2026-10-05','TRANS BANCA VIRTUAL A '+ib[2],-75),mv('j1','2026-10-20','TRANS BANCA VIRTUAL A '+ib[3],-100)];
      S.terceros=[{id:'tj',n:'IMPRENTA INVENTADA SL',nif:'B22222228',claves:[apTerceroAuto(apMov('j1')).k],no:0,mot:''}];
      apAplicar();stor();goTab('docs');},['01','02','03','04'].map(IB));
    /* 1. hoja de gastos escaneada: se lee como imagen y se asocia sola al único pago con su total */
    await pag.setInputFiles('#doc-file',fE1);await pag.waitForFunction('S.docs.length===1&&!!document.querySelector("#doc-res .doc-car")',null,{timeout:120000});
    const e1=await pag.evaluate(()=>{const d=S.docs[0];return{d:[d.esc,d.ocr,d.hg,d.cl,d.emi,d.f,d.tot,d.lei===AP_LEI?1:0],movs:d.movs.join(),res:document.getElementById('doc-res').innerText};});
    ok(JSON.stringify(e1.d)===JSON.stringify([1,1,1,'jus','PERSONA INVENTADA TRES','2026-09-10',12340,1]),'un escaneo (PDF sin texto) se lee como imagen: hoja de gastos, quién la firma, la fecha y el total '+JSON.stringify(e1.d));
    ok(e1.res.includes('solo dentro de este navegador')&&await pag.evaluate(()=>!!document.getElementById('car-elegir-res')&&!!document.getElementById('car-elegir-alm')),'sin carpeta elegida, dice claro que la factura está solo en el navegador y ofrece «📁 Elegir la carpeta de la app» (tras subirla y arriba)');
    ok(e1.movs==='e1'&&e1.res.includes('Era un escaneo'),'se asocia sola al único pago con ese importe y avisa de que era un escaneo (revisar los datos)');
    /* 2. si el lector de imágenes no se puede cargar (dentro de claude.ai o sin internet): se dice y se escriben los datos a mano */
    await pag.evaluate(()=>{window._ocrW=apOcrTrabajador;apOcrTrabajador=async()=>{throw new Error('sin internet (prueba)');};});
    await pag.setInputFiles('#doc-file',fE2);await pag.waitForFunction('S.docs.length===2',null,{timeout:60000});await pag.waitForTimeout(400);
    const e2=await pag.evaluate(()=>{const d=S.docs[1];return{d:[d.esc,d.ocr,d.tot,d.movs.length,d.lei],res:document.getElementById('doc-res').innerText,id:d.id};});
    ok(JSON.stringify(e2.d)==='[1,0,0,0,0]'&&e2.res.includes('no se ha podido leer'),'si no se puede leer el escaneo, queda sin datos y lo dice (escribe tú los datos) '+JSON.stringify(e2.d));
    ok(await pag.evaluate(()=>!apDocsPorLeer().length),'en esta sesión no vuelve a salir en «facturas por leer»');
    /* 2b. en Brave (que trae apagada la opción de guardar en carpetas) explica cómo encenderla */
    const brave=await pag.evaluate(async()=>{const sdp=window.showDirectoryPicker;Object.defineProperty(navigator,'brave',{value:{isBrave:async()=>true},configurable:true});window.showDirectoryPicker=undefined;
      goTab('docs');await new Promise(r=>setTimeout(r,300));const t=document.getElementById('doc-alm').innerText;
      delete navigator.brave;window.showDirectoryPicker=sdp;goTab('docs');return t;});
    ok(brave.includes('brave://flags/#file-system-access-api')&&brave.includes('Enabled'),'en Brave, explica cómo encender la opción de guardar en carpetas');
    /* 3. mientras escribes el total (y la nota) en ✏️, abajo salen los pagos que encajan */
    await pag.evaluate(id=>apDocModal(id),e2.id);
    ok((await pag.innerText('#dc-cand')).includes('Escribe el total'),'sin datos, pide el total y la fecha');
    await pag.fill('#dc-tot','75,00');await pag.waitForTimeout(150);
    const c1=await pag.innerText('#dc-cand');
    ok(c1.includes('05/10/2026')&&c1.includes('mismo total'),'al escribir el total, propone el pago de ese importe sin guardar antes');
    await pag.fill('#dc-nota','Asamblea');await pag.waitForTimeout(150);
    ok((await pag.innerText('#dc-cand')).includes('habla de «Asamblea»'),'y al escribir la nota, también el pago cuya nota del banco habla de lo mismo');
    await pag.click('#dc-cand tr:has-text("05/10/2026") button');await pag.waitForTimeout(300);
    const c2=await pag.evaluate(id=>({movs:apDoc(id).movs.join(),tot:document.getElementById('dc-tot').value,nota:document.getElementById('dc-nota').value}),e2.id);
    ok(c2.movs==='e3'&&c2.tot==='75,00'&&c2.nota==='Asamblea','«Asociar» lo asocia y no se pierde lo que habías escrito '+JSON.stringify(c2));
    await pag.evaluate(id=>apDocGuardar(id),e2.id);
    ok(await pag.evaluate(id=>{const d=apDoc(id);return d.tot===7500&&d.man===1&&d.nota==='Asamblea';},e2.id),'al guardar quedan el total y la nota (y se marca como revisada a mano)');
    await pag.evaluate(()=>{apOcrTrabajador=window._ocrW;AP_OCR_NO='';});
    ok(await pag.evaluate(()=>!apDocsPorLeer().length),'con los datos escritos a mano ya no cuenta como «por leer» (tampoco otro día)');
    /* 3b. debajo, los 9 movimientos más cercanos a la fecha de la factura, por orden de fecha, con la fecha marcada */
    const cer=await pag.evaluate(id=>{
      const mv=(i,f,imp)=>({id:'k'+i,f,fv:f,con:'TARJETA DBTO SERVIRED 0000 COMPRA COMERCIO '+i,mov:'',obs:'',imp,sal:null,div:'EUR',cat:'',man:0,reg:'',nota:'',src:'banco',k:'k'+i,lote:'',sq:0});
      const extra=[];for(let i=0;i<14;i++)extra.push(mv(i,'2026-11-'+String(10+i).padStart(2,'0'),-(3+i/10)));
      S.movs.push(...extra);apDocModal(id);document.getElementById('dc-f').value='2026-11-16';apDocFormCambia(id);
      const el=document.getElementById('dc-cand'),tbs=el.querySelectorAll('.prev-list');const t=tbs[tbs.length-1];
      const r={txt:el.innerText,filas:[...t.querySelectorAll('tr')].map(tr=>tr.classList.contains('dc-marca')?'|':tr.innerText.match(/\d\d\/\d\d\/\d{4}/)[0].slice(0,2)).join(' ')};
      S.movs=S.movs.filter(m=>!extra.includes(m));closeModal();DOC_BORR=null;return r;},e2.id);
    ok(cer.txt.includes('Los 9 pagos más cercanos a la fecha de la factura (16/11/2026)')&&cer.filas==='12 13 14 15 | 16 17 18 19 20','salen los 9 pagos más cercanos a la fecha de la factura, por orden de fecha y con la fecha de la factura marcada: '+cer.filas);
    ok(cer.txt.includes('el mismo día')&&cer.txt.includes('4 días antes')&&cer.txt.includes('4 días después'),'cada uno dice cuántos días antes o después de la factura es');
    /* 4. un pago mayor cuya nota habla de lo mismo: puede reembolsar varias hojas; un importe suelto lejano no cuenta */
    const c3=await pag.evaluate(()=>apDocCandidatos({id:'z',movs:[],f:'2026-09-20',tot:5000,imps:[5000,999],emi:'',nif:'',con:'Hoja de gastos · ASAMBLEA',nota:''},8).map(x=>[x.m.id,apDocRazones(x,{})]));
    ok(c3.length&&c3[0][0]==='e2'&&c3[0][1].includes('habla de «Asamblea»')&&c3[0][1].includes('el pago es mayor'),'propone primero el pago mayor cuya nota habla de «Asamblea» '+JSON.stringify(c3[0]));
    ok(!c3.some(x=>x[0]==='n1'),'un importe de una línea de la factura (9,99) no propone un pago de 8 meses antes');
    /* 5. dos facturas del mismo proveedor que suman un pago: se asocian las dos solas */
    await pag.evaluate(()=>goTab('docs'));
    await pag.setInputFiles('#doc-file',[fJ1,fJ2]);await pag.waitForFunction('S.docs.length===4&&!!document.querySelector("#doc-res .doc-car")',null,{timeout:30000});
    const j=await pag.evaluate(()=>({movs:S.docs.slice(2).map(d=>d.movs.join()).join('|'),res:document.getElementById('doc-res').innerText}));
    ok(j.movs==='j1|j1'&&j.res.includes('entre las 2 facturas suman lo pagado'),'dos facturas del mismo NIF que entre las dos suman el pago se asocian solas a él '+j.movs);
    await pag.evaluate(()=>apDocsDeMov('j1'));
    const jm=await pag.innerText('#modal-body');
    ok(jm.includes('Entre las 2 suman 100,00 €: lo mismo que el pago')&&jm.includes('Adjuntar otra'),'el 📎 del pago enseña sus 2 facturas, lo que suman y «Adjuntar otra»');
    await pag.evaluate(()=>{closeModal();goTab('docs');});
    /* 6. 🗑 Eliminar una factura (con confirmación): el pago se queda sin ella */
    const id1=await pag.evaluate(()=>S.docs[0].id);
    await pag.click(`button[onclick="apDocBorrar('${id1}')"]`);
    ok((await pag.innerText('#modal-body')).includes('se queda sin este justificante'),'antes de eliminarla pregunta y dice qué pago se queda sin ella');
    await pag.click('#ap-confirm-ok');await pag.waitForTimeout(300);
    ok(await pag.evaluate(id=>S.docs.length===3&&!apDoc(id)&&!apDocsPorMov().has('e1')&&apDirty(),id1),'🗑 la quita de la lista (↩️ Deshacer la recupera hasta guardar)');
    errTodos.push(...errores);await nav.close();}

  if(toca('6e','Hojas de gastos: rellenarla, anexar tickets, PDF, enviarla y adjuntar la firmada (datos INVENTADOS)')){const fT1=path.join(TMP,'ticket_hotel.pdf'),fT2=path.join(TMP,'ticket_foto.png'),fF1=path.join(TMP,'hoja_firmada_1.pdf'),fF2=path.join(TMP,'hoja_firmada_2.pdf');
    const IBH='ES7700000000000000000055';
    await escribirPdf(chromium,htmlFactura('HOTEL INVENTADO SL','B22222228','11/11/2026','Habitación individual','90,50 €'),fT1);
    const{nav,pag,errores}=await abrir(chromium);
    await pag.evaluate(ib=>{
      const mv=(id,f,con,imp)=>({id,f,fv:f,con,mov:'',obs:'',imp,sal:null,div:'EUR',cat:'',man:0,reg:'',nota:'',src:'banco',k:id,lote:'',sq:0});
      S=apNuevo();apMigraciones();S.loc='Pueblo Inventado';S.cargos.teso='Tesorera Inventada';S.hgc.cab='Apartado de Correos 000   10000 Pueblo Inventado';
      S.docs=[{id:'d0',nom:'x.pdf',tipo:'application/pdf',tam:1,num:'2026-004',f:'2026-02-01',movs:[],nota:'',h:'zz',imps:[],fechas:[],nifs:[],lei:AP_LEI,cl:'fac',emi:'X',nif:'',tot:100,nfac:'',iban:'',con:'',alta:''}];
      S.movs=[mv('h1','2026-11-24','TRANS BANCA VIRTUAL A '+ib,-207.5),mv('h2','2026-11-24','TRANS BANCA VIRTUAL A ES7700000000000000000066',-207.5)];stor();goTab('hojas');},IBH);
    await pag.setViewportSize({width:700,height:300});await pag.evaluate(()=>{document.body.dataset.x=1;});
    fs.writeFileSync(fT2,Buffer.from((await pag.evaluate(()=>{const c=document.createElement('canvas');c.width=900;c.height=300;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,900,300);x.fillStyle='#000';x.font='60px sans-serif';x.fillText('TAXI INVENTADO',60,120);x.fillText('TOTAL 13,00 €',60,220);return c.toDataURL('image/png');})).split(',')[1],'base64'));
    await pag.setViewportSize({width:1440,height:1000});
    await pag.click('#hg-nueva');
    for(const[k,v]of Object.entries({nom:'Persona Inventada Cinco',email:'cinco@example.com',de:'Pueblo Inventado',a:'Madrid',sal:'2026-11-10',lle:'2026-11-11',obj:'Reunión de prueba',iban:'ES77 0000 0000 0000 0000 0055',km:'400',eurkm:'0,26',obs:'Con emoji 🚗 y ñ'}))await pag.fill('#hg-'+k,v);
    await pag.setInputFiles('#hg-file',[fT1,fT2]);await pag.waitForFunction('HG_ED.anex.length===2&&document.querySelectorAll(".hg-an").length===2',null,{timeout:120000});
    const l=await pag.evaluate(()=>HG_ED.anex.map(a=>[a.lin,a.imp]));
    ok(JSON.stringify(l)==='[["hos",9050],["tax",1300]]','lee los tickets: el hotel (90,50 €) va a Hospedaje y el taxi (13,00 €, una foto) a Transportes '+JSON.stringify(l));
    ok((await pag.innerText('#hg-t-tot'))==='207,50 €'&&(await pag.innerText('#hg-av')).includes('Todo está justificado'),'total: 400 km × 0,26 + 90,50 + 13,00 = '+await pag.innerText('#hg-t-tot'));
    await pag.fill('#hg-i-man','20');await pag.fill('#hg-eurkm','0,51');
    const av=await pag.innerText('#hg-av');
    ok(av.includes('Faltan tickets por 20,00 €')&&av.includes('100,00 € pasan del límite'),'avisa de lo que se pide sin ticket y del kilometraje por encima de 0,26 €/km');
    await pag.fill('#hg-i-man','');await pag.fill('#hg-eurkm','0,26');await pag.click('#hg-ok');
    const g=await pag.evaluate(()=>({num:S.hojas[0].num,sig:apDocNum('2026'),chip:document.getElementById('nav').innerText,t:apHgTot(S.hojas[0]).tot,movs:S.movs.length}));
    ok(g.num==='2026-005'&&g.sig==='2026-006'&&g.t===20750,'se guarda con el siguiente nº de justificante (2026-005) y lo reserva: la próxima factura será la '+g.sig);
    /* el PDF: hoja + 2 anexos, con los datos, y dos casillas de firma vacías */
    const id=await pag.evaluate(()=>S.hojas[0].id);
    const p=await pag.evaluate(async id=>{const r=await apHgPdf(apHg(id)),lib=await apCargarPdf(),d=await lib.getDocument({data:r.bytes.slice(0)}).promise,pg=await d.getPage(1);
      const an=await pg.getAnnotations();
      return{nom:r.nom,n:d.numPages,t:(await pg.getTextContent()).items.map(i=>i.str).join(' '),t2:(await(await d.getPage(2)).getTextContent()).items.map(i=>i.str).join(' '),fir:an.filter(a=>a.fieldType==='Sig').map(a=>a.fieldName).join('|'),b64:btoa(Array.from(r.bytes,c=>String.fromCharCode(c)).join(''))};},id);
    ok(p.n===3&&p.nom==='Hoja de gastos 2026-005 Persona Inventada Cinco.pdf','un solo PDF de 3 páginas (la hoja y los 2 tickets): «'+p.nom+'»');
    ok(['HOJA DE JUSTIFICACIÓN DE GASTOS','2026-005','Persona Inventada Cinco','Pueblo Inventado','Madrid','10/11/2026','11/11/2026','Reunión de prueba','104,00 €','13,00 €','90,50 €','207,50 €','Con emoji y ñ','DICIEMBRE','Apartado de Correos 000'].every(x=>p.t.includes(x)),'la hoja lleva todos los datos de la plantilla y los importes'+(p.t.includes('90,50')?'':' · '+p.t));
    ok(p.t2.includes('Hoja de gastos 2026-005 · Anexo 1 de 2'),'cada ticket va numerado como anexo de su hoja');
    ok(p.fir==='Solicitante|VB Tesoreria','dos casillas de firma digital vacías: '+p.fir);
    /* enviar */
    await pag.evaluate(id=>apHgEnviar(id),id);await pag.waitForSelector('#hg-m-gmail');
    const en=await pag.evaluate(()=>({g:apHgEnlace('gmail'),m:apHgEnlace('mailto')}));
    ok(en.g.startsWith('https://mail.google.com/mail/?view=cm&fs=1&to=cinco%40example.com&su=Hoja%20de%20gastos%202026-005')&&decodeURIComponent(en.m).includes('por un total de 207,50 €, con 2 justificantes anexados'),'el correo sale ya escrito para Gmail y para el programa de correo');
    await pag.evaluate(()=>document.getElementById('hg-m-gmail').addEventListener('click',e=>e.preventDefault()));
    const[dl]=await Promise.all([pag.waitForEvent('download'),pag.click('#hg-m-gmail')]);
    ok(dl.suggestedFilename()===p.nom&&await pag.evaluate(()=>S.hojas[0].env===apHoy()),'al abrir el correo se descarga el PDF y la hoja queda como «enviada»');
    await pag.evaluate(id=>{closeModal();apHgEditar(id);},id);await pag.fill('#hg-obs','Otra cosa');await pag.click('#hg-ok');
    ok(await pag.evaluate(()=>S.hojas[0].env===''),'si se cambia después de enviarla, pide volver a enviarla');
    await pag.evaluate(()=>goTab('resumen'));
    /* la firmada: sin firma digital pregunta; con las dos, a Facturas y a su pago (hay otro igual, lo decide la cuenta) */
    const sinF=Buffer.from(p.b64,'base64'),conF=Buffer.concat([sinF,Buffer.from('\n%/ByteRange [0 10 20 30]\n%/ByteRange [0 40 50 60]\n')]);
    fs.writeFileSync(fF1,sinF);fs.writeFileSync(fF2,conF);
    await pag.evaluate(id=>{goTab('hojas');apHgSubirFirmada(id);},id);
    await pag.setInputFiles('#hg-file-f',fF1);await pag.waitForSelector('#ap-confirm-ok');
    ok((await pag.innerText('#modal-body')).includes('No lleva ninguna firma digital')&&await pag.evaluate(()=>S.docs.length===1),'si el PDF no lleva firma digital, pregunta antes de darlo por bueno');
    await pag.evaluate(()=>closeModal());
    await pag.setInputFiles('#hg-file-f',fF2);await pag.waitForSelector('#hg-f-ok');
    const fi=await pag.evaluate(()=>{const d=S.docs[1];return{x:[d.num,d.cl,d.hg,d.tot,d.fir,d.movs.join(),apHgDoc(S.hojas[0])===d],cat:apMov('h1').cat,ter:S.terceros.map(t=>t.n).join(),txt:document.getElementById('modal-body').innerText};});
    ok(JSON.stringify(fi.x)===JSON.stringify(['2026-005','jus',1,20750,2,'h1',true])&&fi.txt.includes('2 firmas digitales'),'la firmada pasa a Facturas con el mismo nº y se une sola a la transferencia a su cuenta (había otra del mismo importe) '+JSON.stringify(fi.x));
    ok(fi.cat==='km'&&fi.ter==='Persona Inventada Cinco','el pago se clasifica en «Hojas de gastos de viaje» y su cuenta toma el nombre: '+fi.cat+' · '+fi.ter);
    await pag.evaluate(()=>{closeModal();goTab('hojas');});
    ok((await pag.innerText('#content')).includes('Firmada y con su pago')&&!(await pag.innerText('#nav')).includes('✍️'),'en la lista sale como firmada y con su pago');
    /* la misma hoja, añadida directamente en 📎 Facturas: se reconoce por su número */
    const df=await pag.evaluate(async b=>{const id0=S.docs[1].id;S.docs=S.docs.filter(d=>d.id!==id0);const r=await apDocsAnadir([new File([Uint8Array.from(atob(b),c=>c.charCodeAt(0))],'hoja.pdf',{type:'application/pdf'})]);const d=r.nuevos[0];return[d.num,d.tot,d.fir,d.hoja===S.hojas[0].id,S.hojas[0].doc===d.id,d.movs.join()];},conF.toString('base64'));
    ok(JSON.stringify(df)==='["2026-005",20750,2,true,true,"h1"]','si la hoja firmada se añade en 📎 Facturas, también se reconoce por su número '+JSON.stringify(df));
    /* limpiar no borra los tickets, y la copia los conserva */
    ok(await pag.evaluate(async()=>{const k=await apIdb('readonly',st=>st.getAllKeys());return S.hojas[0].anex.every(a=>k.includes(a.id))&&JSON.stringify(apNorm(JSON.parse(apState())))===apState();}),'los tickets siguen guardados y la copia abierta es idéntica');
    /* ── los km con el mapa: dos direcciones (respuestas INVENTADAS de los servicios) ── */
    {const pet=[];let caido=false,rutaCaida=false;
    await pag.route(/cartociudad\.es|photon\.komoot\.io|routing\.openstreetmap\.de|router\.project-osrm\.org/,r=>{
      const u=new URL(r.request().url());pet.push(u.href);const j=o=>r.fulfill({status:200,headers:{'access-control-allow-origin':'*'},contentType:'application/json',body:JSON.stringify(o)});
      if(caido)return r.abort();
      if(u.host==='www.cartociudad.es'){
        if(u.pathname.endsWith('/find'))return j({id:'9',address:'CALLE INVENTADA',lat:39.9,lng:-5.5});
        return j(/inventada/i.test(u.searchParams.get('q'))?[{id:'9',type:'portal',address:'CALLE INVENTADA 3, Pueblo Inventado',portalNumber:3,muni:'Pueblo Inventado',province:'Cáceres',lat:0,lng:0}]:[]);}
      if(u.host==='photon.komoot.io')return j({features:/hotel/i.test(u.searchParams.get('q'))?[{geometry:{coordinates:[-3.7,40.4]},properties:{name:'Hotel <b>Inventado',street:'Calle Falsa',housenumber:'1',city:'Madrid',state:'Comunidad de Madrid'}}]:[]});
      if(rutaCaida||u.host==='routing.openstreetmap.de')return r.abort();
      return j({code:'Ok',routes:[{distance:200400,duration:7500}]});});
    await pag.evaluate(()=>{goTab('hojas');apHgNueva();});await pag.fill('#hg-nom','Persona Inventada Seis');await pag.fill('#hg-eurkm','0,26');
    await pag.fill('#km-de','calle inventada 3');await pag.waitForSelector('#km-l-de button');
    const c1=await pag.innerText('#km-l-de');await pag.click('#km-l-de button');await pag.waitForFunction('HG_ED.ruta&&HG_ED.ruta.de');
    ok(c1.trim()==='Calle Inventada 3, Pueblo Inventado, Cáceres'&&await pag.inputValue('#hg-de')==='Pueblo Inventado','la dirección sale en la lista («'+c1.trim()+'»), y al elegirla se rellena «Viaje de» si estaba vacío');
    await pag.fill('#km-a','hotel inventado');await pag.waitForSelector('#km-l-a button');await pag.press('#km-a','Enter');await pag.waitForFunction('document.getElementById("hg-km").value');
    const k1=await pag.evaluate(()=>[document.getElementById('hg-km').value,document.getElementById('hg-t-loc').textContent,document.getElementById('hg-a').value,document.querySelectorAll('#km-r b')[0].textContent,document.getElementById('km-r').textContent.includes('200,4 km de ida, 2 h 5 min')]);
    ok(JSON.stringify(k1)==='["401","104,26 €","Madrid","401 km",true]','con las dos direcciones, los km van solos a su casilla: 200,4 km × 2 = 401 km (el primer servidor de rutas no contesta y responde el segundo) '+JSON.stringify(k1));
    ok(!pet.some(u=>/Persona|Seis/i.test(decodeURIComponent(u)))&&pet.length<=8,'a los mapas solo se les manda la dirección que se busca ('+pet.length+' consultas)');
    await pag.click('#km-iv');ok(await pag.inputValue('#hg-km')==='200','solo ida: 200 km');await pag.click('#km-iv');
    const rt=()=>pag.evaluate(async()=>{const h=apHgNorm(HG_ED);h.num='2026-099';const b=await apHojaPdf(h,[]),d=await(await apCargarPdf()).getDocument({data:b}).promise;return(await(await d.getPage(1)).getTextContent()).items.map(i=>i.str).join(' ');});
    ok((await rt()).includes('Ida y vuelta: Calle Inventada 3, Pueblo Inventado, Cáceres - Hotel'),'la ruta sale en el PDF, debajo de los kilómetros');
    await pag.fill('#hg-km','410');
    ok((await pag.innerText('#km-dif')).includes('410 km y el mapa da 401')&&!(await rt()).includes('Ida y vuelta'),'si se escriben otros km a mano, avisa y la ruta no sale en el PDF');
    await pag.click('#km-dif button');ok(await pag.inputValue('#hg-km')==='401','un botón vuelve a poner los del mapa');
    rutaCaida=true;await pag.evaluate(()=>AP_KM_CACHE.clear());await pag.fill('#km-a','hotel invent');await pag.waitForSelector('#km-l-a button');
    ok(await pag.evaluate(()=>!HG_ED.ruta.a&&HG_ED.ruta.m===0),'al cambiar una dirección, la ruta anterior deja de valer');
    await pag.click('#km-l-a button');await pag.waitForSelector('#km-r button');
    ok((await pag.innerText('#km-r')).includes('no ha podido calcular')&&(await pag.getAttribute('#km-r a','href')).includes('origin=39.9%2C-5.5&destination=40.4%2C-3.7'),'si los mapas no calculan la ruta, lo dice, y deja reintentar o verla en Google Maps');
    caido=true;await pag.fill('#km-a','otra cosa');await pag.waitForFunction('document.getElementById("km-l-a").textContent.includes("no contesta")');
    caido=rutaCaida=false;await pag.fill('#km-a','hotel inventado');await pag.waitForSelector('#km-l-a button');await pag.click('#km-l-a button');await pag.waitForFunction('HG_ED.ruta.m===200400');
    /* un anexo firmado digitalmente por dos personas: sus firmas no cuentan como firmas de la hoja */
    const nota=await pag.evaluate(async()=>{
      const L=await apCargarPdfLib(),d=await L.PDFDocument.create(),pg=d.addPage([595,842]),x=d.context,f=await d.embedFont(L.StandardFonts.Helvetica);pg.drawText('DOCUMENTO INVENTADO FIRMADO',{x:60,y:760,size:14,font:f});
      const ws=['a','b'].map((n,i)=>{const ap=x.register(x.stream('0 0 1 rg 0 0 100 40 re f',{Type:'XObject',Subtype:'Form',BBox:[0,0,100,40]})),v=x.register(x.obj({Type:'Sig',ByteRange:[0,10,20,30]}));
        return x.register(x.obj({Type:'Annot',Subtype:'Widget',FT:'Sig',T:L.PDFString.of(n),V:v,F:4,Rect:[60+i*150,300,160+i*150,340],AP:{N:ap}}));});
      pg.node.set(L.PDFName.of('Annots'),x.obj(ws));d.catalog.set(L.PDFName.of('AcroForm'),x.obj({Fields:ws,SigFlags:3}));
      return Array.from(await d.save({useObjectStreams:false}));});
    const fN=path.join(TMP,'anexo_firmado.pdf');fs.writeFileSync(fN,Buffer.from(nota));
    await pag.setInputFiles('#hg-file',[fN]);await pag.waitForFunction('HG_ED.anex.length===1&&document.querySelectorAll(".hg-an").length===1');
    const no=await pag.evaluate(async()=>{const a=HG_ED.anex[0],h=apHgNorm(HG_ED);h.num='2026-099';const o=(await apDocArchivo(a)),bl=o&&o.blob?o.blob:o,buf=await bl.arrayBuffer(),b=await apHojaPdf(h,[{blob:bl,tipo:a.tipo,txt:a.txt}]),
      n0=apPdfFirmas(buf),n1=apPdfFirmas(b),d=await(await apCargarPdf()).getDocument({data:b}).promise,an=await(await d.getPage(2)).getAnnotations();return[n0,n1,an.map(z=>z.subtype).join()];});
    ok(JSON.stringify(no)==='[2,0,"Stamp,Stamp"]','las firmas digitales de un anexo se ven, pero no cuentan como firmas de la hoja '+JSON.stringify(no));
    await pag.click('#hg-ok');
    ok(await pag.evaluate(()=>{const h=S.hojas[S.hojas.length-1];return h.ruta.m===200400&&h.km===401&&JSON.stringify(apNorm(JSON.parse(apState())))===apState();}),'la ruta se guarda con la hoja y va en la copia');
    await pag.evaluate(()=>{apHgNueva();document.getElementById('km-de').focus();});ok((await pag.innerText('#km-l-de')).includes('Calle Inventada 3'),'en la siguiente hoja, propone las direcciones ya usadas');
    await pag.evaluate(()=>{HG_ED=null;renderHojas();});}
    const te=await pag.evaluate(()=>apHgAvisos(apHgNorm({nom:'TESORERA INVENTADA',obj:'x',sal:'2026-11-10',km:10,eurkm:.26})).join());
    ok(te.includes('Vº Bº lo firme otra persona'),'si la presenta la propia tesorería, recomienda que el Vº Bº lo firme otra persona');
    errTodos.push(...errores);await nav.close();}

  if(toca('7','Actualización desde la rev. 1 (migraciones rev2 y rev3: presupuesto, Modelo 347 y facturas)')){const{nav,pag,errores}=await abrir(chromium);
    await pag.evaluate(()=>{
      const v=apNuevo();v.partidas.forEach(p=>{delete p.n347;});delete v.presu;delete v.terceros;v.mig={};
      v.movs=[{id:'m1',f:'2026-10-28',fv:'2026-10-28',con:'ABONO TRANSFERENCIAS CENTRALES NUCLEARES ALMARAZ TR',mov:'',obs:'',imp:1600,sal:5000,div:'EUR',cat:'cuo_nom',man:0,reg:'s1',nota:'',src:'banco',k:'x',lote:'i1',sq:0}];
      const s=JSON.stringify(v);localStorage.setItem('ap_d1',s);localStorage.setItem('ap_saved',s);});
    await pag.reload();await pag.waitForFunction('typeof goTab==="function"&&!!document.getElementById("nav").children.length');await pag.waitForTimeout(600);
    const mg=await pag.evaluate(()=>({no:S.partidas.filter(p=>p.n347).map(p=>p.id).join(),todas:S.partidas.every(p=>p.n347===0||p.n347===1),presu:JSON.stringify(S.presu),ter:JSON.stringify(S.terceros),mig:S.mig.rev2,sucio:apDirty(),toast:document.getElementById('toast').innerText}));
    ok(mg.no==='cuotas,subv,impu,mint'&&mg.todas&&mg.presu==='{}'&&mg.ter==='[]'&&mg.mig===1,'rev2: cada partida dice si cuenta para el 347 (no cuentan cuotas, subvenciones, impuestos e internos) y llegan el presupuesto y los terceros vacíos');
    ok(!mg.sucio,'tras la actualización no aparece «Sin guardar»');
    ok(/Presupuesto/.test(mg.toast)&&/Modelo 347/.test(mg.toast)&&/Facturas/.test(mg.toast)&&/columna «Notas»/.test(mg.toast),'avisa de las novedades');
    ok(await pag.evaluate(()=>Array.isArray(S.docs)&&!S.docs.length&&S.mig.rev3===1),'rev3: llega la lista de facturas vacía');
    ok(await pag.evaluate(()=>S.mig.rev6===1&&S.nif===''&&S.reglas.find(r=>r.id==='s22').txt===apNuevo().reglas.find(r=>r.id==='s22').txt),'rev6: llega el NIF de la asociación (vacío) y el filtro de Lotes de Navidad con las palabras nuevas («OBSEQUIO NAVIDENO»…)');
    ok(await pag.evaluate(()=>S.mig.rev7===1&&!('des' in S.movs[0])),'rev7: los movimientos siguen con la descripción del banco');
    ok(await pag.evaluate(()=>S.mig.rev8===1),'rev8: llegan las propuestas aprendidas (sin cambiar los datos)');
    ok(await pag.evaluate(()=>S.mig.rev9===1&&apCat('mpt').p==='viaj'&&S.reglas.findIndex(r=>r.id==='s27')===S.reglas.findIndex(r=>r.id==='s26')+1&&S.reglas.find(r=>r.id==='s25').txt===apNuevo().reglas.find(r=>r.id==='s25').txt&&apMov('m1').cat==='cuo_nom'),'rev9: llegan el concepto «Reuniones con la empresa (MPT)», su filtro (detrás del de hojas de gastos) y las palabras nuevas de FELO');
    errTodos.push(...errores);await nav.close();}

  if(toca('7c','Actualización desde la rev. 8: notas «MPT…» y «comida FELO» (datos INVENTADOS)')){const{nav,pag,errores}=await abrir(chromium);
    await pag.evaluate(()=>{
      const mv=(id,f,obs,imp,cat,man)=>({id,f,fv:f,con:'TRANS BANCA VIRTUAL A ES7700000000000000000009',mov:'',obs,imp,sal:null,div:'EUR',cat:cat||'',man:man||0,reg:'',nota:'',src:'banco',k:id,lote:'',sq:0});
      const v=apNuevo();v.cats=v.cats.filter(c=>c.id!=='mpt');v.reglas=v.reglas.filter(r=>r.id!=='s27');
      v.reglas.find(r=>r.id==='s25').txt='REUNION FELO, REPRESENTACION FELO, GASTOS FELO, PAGOS FELO';
      v.mig={rev2:1,rev3:1,rev4:1,rev6:1,rev7:1,rev8:1};
      v.movs=[mv('t1','2023-01-03','MPT en Toledo',-50),mv('t2','2023-11-20','Comida de prueba MPT',-25),mv('t3','2024-03-21','Asamblea + varios + comida FELO',-900),
        mv('t4','2024-04-01','Reunión de la permanente de trabajo',-40),mv('t5','2024-05-01','Cena FELO',-60,'manu',1),mv('t6','2024-06-01','Reunión FELO Madrid',-300,'fed_reu')];
      const s=JSON.stringify(v);localStorage.setItem('ap_d1',s);localStorage.setItem('ap_saved',s);});
    await pag.reload();await pag.waitForFunction('typeof goTab==="function"&&!!document.getElementById("nav").children.length');await pag.waitForTimeout(600);
    const r=await pag.evaluate(()=>({cats:S.movs.map(m=>m.cat).join(),orden:S.cats.filter(c=>c.p==='viaj').map(c=>c.id).join(),toast:document.getElementById('toast').innerText,sucio:apDirty()}));
    ok(r.cats==='mpt,mpt,fed_reu,mpt,manu,fed_reu','las notas «MPT…» y «… permanente de trabajo» pasan a «Reuniones con la empresa (MPT)» y la de «comida FELO» a Federación › Reuniones y jornadas; lo puesto a mano no cambia '+r.cats);
    ok(r.orden==='km,aloj,manu,park,mpt','el concepto nuevo queda en Viajes y representación, detrás de los que había '+r.orden);
    ok(r.toast.includes('Reuniones con la empresa (MPT)')&&r.toast.includes('4 movimientos clasificados')&&!r.sucio,'avisa de la novedad y de cuántos movimientos ha clasificado (sin «Sin guardar») · '+r.toast);
    errTodos.push(...errores);await nav.close();}

  if(toca('7b','Propuestas aprendidas de lo ya clasificado (datos INVENTADOS: notas del PDF en unos años, sin notas en otros)')){const{nav,pag,errores}=await abrir(chromium);
    const IB_CAL='ES7700000000000000000001',IB_PER='ES7700000000000000000002';
    await pag.evaluate(([a,b])=>{
      const mv=(id,f,con,imp,cat,obs,man)=>({id,f,fv:f,con,mov:'',obs:obs||'',imp,sal:null,div:'EUR',cat:cat||'',man:man||0,reg:'',nota:'',src:'banco',k:id,lote:'',sq:0});
      S=apNuevo();apMigraciones();
      S.movs=[mv('c1','2023-12-15','TRANS BANCA VIRTUAL A '+a,-600,'','Calendarios 2024'),mv('c2','2024-12-20','TRANS BANCA VIRTUAL A '+a,-610,'','Calendarios 2025'),
        mv('c3','2025-12-09','TRANS BANCA VIRTUAL A '+a,-620),
        mv('p1','2024-03-01','TRANS BANCA VIRTUAL A '+b,-190,'','Corona'),mv('p2','2024-05-01','TRANS BANCA VIRTUAL A '+b,-200,'','Hoja gastos'),
        mv('p3','2024-06-01','TRANS BANCA VIRTUAL A '+b,-210,'','Hoja gastos'),mv('p4','2025-02-01','TRANS BANCA VIRTUAL A '+b,-220),mv('p5','2025-06-01','TRANS BANCA VIRTUAL A '+b,-230),
        mv('x1','2025-07-01','TARJETA DBTO SERVIRED 0000 COMPRA TIENDA NUEVA',-9)];
      apAplicar();stor();goMovs({});},[IB_CAL,IB_PER]);
    const p0=await pag.evaluate(()=>({cats:S.movs.map(m=>m.cat).join(),av:(document.getElementById('prop-ver')||{}).id||''}));
    ok(p0.cats==='cal,cal,,flor,km,km,,,'&&p0.av==='prop-ver','las notas clasifican los años anotados; los pagos sin nota quedan sin clasificar y Movimientos avisa de que hay propuestas '+p0.cats);
    await pag.click('#prop-ver');
    const p1=await pag.evaluate(()=>({n:AP_PROPS.length,t:[...document.querySelectorAll('ul.prop-l li')].map(li=>li.innerText)}));
    ok(p1.n===2&&p1.t[0].includes('2 de 3 veces fue')&&p1.t[0].includes('Hojas de gastos')&&p1.t[0].includes('Coronas y flores')&&p1.t[1].includes('las 2 veces anteriores fue')&&p1.t[1].includes('Calendarios y agendas')&&p1.t[1].includes('«Calendarios 2024»')&&p1.t[1].includes('09/12/2025'),'💡 propone por la cuenta: «Calendarios» (las 2 veces anteriores, por sus notas) y, para la que cobró cosas distintas, lo más repetido');
    ok(!p1.t.join(' ').includes('TIENDA NUEVA'),'sin nada parecido ya clasificado, no propone nada');
    // la cuenta que siempre fue «Calendarios»: 🪄 crea el filtro (sirve también para los próximos)
    const iCal=await pag.evaluate(()=>AP_PROPS.findIndex(p=>p.cat==='cal'));
    await pag.click('#prop-fil-'+iCal);
    ok(await pag.evaluate(a=>document.getElementById('rg-txt').value===a&&document.getElementById('rg-cat').value==='cal',IB_CAL),'«🪄 Crear el filtro» abre el filtro con la cuenta y el concepto ya puestos');
    await pag.click('#rg-ok');
    ok(await pag.evaluate(()=>{const m=apMov('c3');return m.cat==='cal'&&!m.man&&S.reglas.some(r=>!r.serie&&r.cat==='cal')&&apMov('c1').cat==='cal';}),'con el filtro, el pago de 2025 sin nota pasa a «Calendarios y agendas»');
    // la cuenta mixta: se ponen a mano los pendientes (un filtro cambiaría la corona)
    const iPer=await pag.evaluate(()=>AP_PROPS.findIndex(p=>p.cat==='km'));
    await pag.click('#prop-man-'+iPer);
    ok(await pag.evaluate(()=>['p4','p5'].every(id=>apMov(id).cat==='km'&&apMov(id).man===1)&&apMov('p1').cat==='flor'&&!S.reglas.some(r=>!r.serie&&r.cat==='km')),'para la cuenta que cobró cosas distintas, «✋ Ponerlos ahí» clasifica solo los pendientes (la corona sigue en su sitio)');
    ok(await pag.evaluate(()=>!document.querySelector('ul.prop-l')&&apPropuestas().length===0),'ya no queda ninguna propuesta');
    errTodos.push(...errores);await nav.close();}

  if(toca('7d','Afiliados (lista y FELO), actas y fiscalidad (rev. 16-17; lista, movimientos y reuniones INVENTADOS)')){const{nav,pag,errores}=await abrir(chromium);
   const IB_LUIS=cuentaInventada('00000000000000000001').iban,IB_ABOG='ES7700000000000000000099';
   const fCsv=path.join(TMP,'afiliados_prueba.csv');
   fs.writeFileSync(fCsv,'﻿Nº;Apellidos, Nombre;DNI;Fecha de alta;Fecha de baja;Forma de pago;IBAN\n'+
     '1;"PRUEBA UNO, ANA";00000001R;01/01/2020;;Nómina;\n2;"PRUEBA DOS, LUIS";00000002W;15/03/2025;;Banco;'+IB_LUIS+'\n'+
     '3;"PRUEBA TRES, EVA";00000003A;01/01/2018;30/06/2025;Nómina;\n4;"EJEMPLO CUATRO, JUAN CARLOS";;01/01/2019;;Banco;\n');
   await pag.evaluate(({IB_ABOG})=>{
     const ms=[];let sal=10000,i=0;
     const add=(f,con,imp,cat)=>{sal=Math.round((sal+imp)*100)/100;i++;ms.push({id:'t'+i,f,fv:f,con,mov:'',obs:'',imp,sal,div:'EUR',cat,man:cat?1:0,reg:'',nota:'',src:'prueba',k:'k'+i,lote:'',sq:i});};
     for(let m=1;m<=12;m++){const mm=String(m).padStart(2,'0');
       add('2025-'+mm+'-28','ABONO TRANSFERENCIAS CENTRALES NUCLEARES ALMARAZ TR',m<=6?30:15,'cuo_nom');}
     add('2025-12-31','LIQUIDACION INTERESES',3.5,'int');add('2025-03-15','TRANSFERENCIA A FEDERACION FELO',-90,'fed_cuo');
     add('2025-05-10','TRANSFERENCIA A '+IB_ABOG,-400,'abog');add('2026-02-10','VENTA DE PAPELETAS',150,'oing_o');
     ms.sort((a,b)=>a.f<b.f?-1:1);S.movs=ms;
     S.terceros=[{id:'ter_abog',n:'Abogado Inventado',nif:'00000004G',claves:[IB_ABOG],no:0,mot:''}];
     S.org='Asociación de Prueba';S.nif='G00000000';S.loc='Villaprueba';S.cargos={pres:'Presidenta Prueba',secr:'Secretario Prueba',teso:'Tesorera Prueba'};
     stor();goTab('afi');},{IB_ABOG});
   // La lista de afiliados: importarla de un CSV (la forma de pago y el IBAN que traiga no se guardan)
   await pag.setInputFiles('#af-file',fCsv);await pag.waitForSelector('#af-imp-ok');
   ok((await pag.innerText('#modal-body')).includes('He leído 4 afiliados'),'importar la lista de un CSV: lee los 4 afiliados (cabecera por nombre: «Apellidos, Nombre», DNI, alta, baja)');
   await pag.click('#af-imp-ok');
   let v=await pag.evaluate(()=>({n:S.socios.length,nom:S.socios.map(s=>s.n).sort().join('|'),luis:S.socios.find(s=>/LUIS/.test(s.n)),eva:S.socios.find(s=>/EVA/.test(s.n)),js:JSON.stringify(S.socios),alta:document.getElementById('af-n-alta').textContent,filas:document.querySelectorAll('#af-tabla tbody tr').length,cab:[...document.querySelectorAll('#af-tabla thead th')].map(t=>t.textContent).join(' ').trim(),t:document.getElementById('content').innerText}));
   ok(v.n===4&&v.nom==='ANA PRUEBA UNO|EVA PRUEBA TRES|JUAN CARLOS EJEMPLO CUATRO|LUIS PRUEBA DOS'&&v.luis.alta==='2025-03-15'&&v.eva.baja==='2025-06-30','los nombres quedan «Nombre Apellidos», con su alta y su baja');
   ok(!('pago' in v.luis)&&!('iban' in v.luis)&&!v.js.includes(IB_LUIS),'la forma de pago y el IBAN que traiga la lista no se guardan');
   ok(v.alta==='3'&&v.filas===3&&v.cab==='Nº Nombre DNI Alta Baja Correo Teléfono'&&!/Por el banco|Cuotas esperadas|Cuota de afiliado/.test(v.t),'de alta hoy: 3 (Eva se dio de baja); solo la lista, sin lo que aporta cada uno · '+v.cab);
   // Cuota de FELO (por afiliado)
   await pag.click('#af-felo-kpi');await pag.waitForSelector('#cu-f-ok');
   await pag.fill('#cu-f-desde','2020');await pag.fill('#cu-f-imp','30');await pag.click('#cu-f-ok');
   v=await pag.evaluate(()=>({c:JSON.stringify(S.cuotas),fe:apFeloEsperada('2025'),fp:apFeloPagada('2025'),m:document.getElementById('modal-body').innerText,k:document.getElementById('af-felo').textContent}));
   ok(v.c==='{"felo":[{"desde":"2020","imp":30}],"fcuenta":"ini"}','se apunta la cuota de FELO: 30 € por afiliado y año desde 2020');
   ok(v.fe===9000&&v.fp===9000&&/2025\t3\t30,00\s€\t90,00\s€\t90,00\s€\t0,00\s€/.test(v.m),'FELO 2025: 3 afiliados de alta el 1 de enero × 30 € = 90 €, y es lo que se pagó');
   ok(/^90,00\s€$/.test(v.k),'y la tarjeta de FELO 2026: 3 afiliados × 30 € = 90 € · '+v.k);
   await pag.click('#modal-body .factions .btn');
   // Una copia de la rev. 16 (con forma de pago, IBAN y cuota de afiliado) se abre sin esos datos
   v=await pag.evaluate(()=>({s:JSON.stringify(apSocioNorm({id:'x',n:'Persona Inventada',pago:'ban',iban:'ES0000000000000000000000'})),c:JSON.stringify(apCuotasNorm({aplo:[{desde:'2020-01',imp:15}],felo:[{desde:'2020',imp:30}],fcuenta:'fin',desf:1}))}));
   ok(v.s==='{"id":"x","n":"Persona Inventada","dni":"","num":"","alta":"","baja":"","email":"","tel":"","obs":""}'&&v.c==='{"felo":[{"desde":"2020","imp":30}],"fcuenta":"fin"}','una copia de la rev. 16 se abre sin la forma de pago, el IBAN ni la cuota de afiliado');
   // Un afiliado nuevo a mano y el aviso de repetido
   await pag.click('#af-nuevo');await pag.fill('#so-n','ANA PRUEBA UNO');await pag.click('#so-ok');
   ok(await pag.evaluate(()=>S.socios.length===4&&!!document.getElementById('so-ok')&&/Ya hay un afiliado/.test(document.getElementById('toast').textContent)),'si ya hay alguien con ese nombre, avisa antes de añadirlo');
   await pag.fill('#so-n','Nuevo Afiliado Inventado');await pag.fill('#so-alta','2026-11-01');await pag.click('#so-ok');
   ok(await pag.evaluate(()=>S.socios.length===5&&apSociosEn(apHoy()).length===4),'➕ Nuevo afiliado: queda en el censo');
   // Actas: convocatoria → acta → acuerdos
   await pag.evaluate(()=>goTab('actas'));await pag.click('#ac-nueva');
   await pag.fill('#ac-f','2025-11-20');await pag.dispatchEvent('#ac-f','change');
   await pag.fill('#ac-h1','17:00');await pag.fill('#ac-h2','17:30');await pag.fill('#ac-lugar','Sala de prueba');
   await pag.fill('#ac-orden','Lectura y aprobación del acta anterior\nCuentas de 2025\nRuegos y preguntas');
   v=await pag.evaluate(()=>({num:document.getElementById('ac-num').value,t:apActaConvocatoriaTxt(apActaLeerForm())}));
   ok(v.num==='2025-01'&&v.t.includes('jueves, 20 de noviembre de 2025')&&v.t.includes('a las 17:00 horas en primera convocatoria y a las 17:30 horas en segunda')&&v.t.includes('2. Cuentas de 2025')&&v.t.includes('Secretario Prueba'),'convocatoria: nº 2025-01 (el año de la reunión) y el texto para enviarla, con fecha, horas, lugar y orden del día');
   await pag.click('#ac-ok');
   ok(await pag.evaluate(()=>S.actas.length===1&&S.actas[0].est==='conv'&&S.actas[0].orden.length===3),'se guarda como «📢 Convocada»');
   await pag.evaluate(()=>apActaModal(S.actas[0].id));
   await pag.click('details.ac-censo summary');
   v=await pag.evaluate(()=>document.querySelectorAll('#ac-censo-l input').length);
   for(const n of['ANA PRUEBA UNO','LUIS PRUEBA DOS','JUAN CARLOS EJEMPLO CUATRO'])await pag.check(`#ac-censo-l input[value="${n}"]`);
   await pag.click('#ac-censo-ok');
   await pag.click('#ac-acu-mas');await pag.fill('#ac-acu .ac-t','Aprobar las cuentas de 2025');await pag.fill('#ac-acu .ac-si','12');await pag.fill('#ac-acu .ac-no','0');await pag.fill('#ac-acu .ac-abs','1');
   await pag.fill('#ac-acu .ac-resp','Tesorería');await pag.fill('#ac-acu .ac-plazo','2026-01-31');
   await pag.click('#ac-acu-mas');await pag.fill('#ac-acu .ac-acu:nth-child(2) .ac-t','Renovar la web');
   await pag.fill('#ac-des','Se presentan las cuentas.');await pag.selectOption('#ac-est','apro');await pag.click('#ac-ok');
   const ac=await pag.evaluate(()=>S.actas[0]);
   ok(v===3&&ac.asis.length===3&&ac.asis.includes('LUIS PRUEBA DOS')&&ac.acu.length===2&&ac.acu[0].si===12&&ac.acu[0].abs===1&&ac.acu[1].si===''&&ac.est==='apro'&&ac.fapro==='2026-12-02','el acta: asistentes elegidos del censo (los 3 de alta ese día), acuerdos con sus votos y «✅ Aprobada» (hoy)');
   v=await pag.evaluate(()=>apActaHtml(S.actas[0]));
   ok(v.includes('ACTA Nº 2025-01')&&v.includes('con la asistencia de 3 personas')&&v.includes('votos a favor: 12; en contra: 0; abstenciones: 1')&&v.includes('Renovar la web')&&v.includes('Fdo.: Presidenta Prueba')&&v.includes('Asociación de Prueba'),'el acta impresa: encabezado, asistencia, acuerdos con votaciones y firmas');
   await pag.evaluate(()=>apActaImprimir(S.actas[0].id));await pag.waitForTimeout(300);
   ok(await pag.evaluate(()=>AP_ULT_DOC.includes('<title>Acta 2025-01 Asamblea general ordinaria</title>')),'🖨️ prepara el acta como documento para imprimir');
   await pag.evaluate(()=>apActasLibro('2025'));await pag.waitForTimeout(200);
   ok(await pag.evaluate(()=>AP_ULT_DOC.includes('LIBRO DE ACTAS 2025')&&AP_ULT_DOC.split('ACTA Nº').length===2),'📚 Libro de actas del año');
   await pag.click('#ac-v-acu');
   v=await pag.evaluate(()=>({n:apAcuerdosPend(),tarde:document.querySelectorAll('#content td.neg').length,menu:document.getElementById('nav').innerText}));
   ok(v.n===2&&v.tarde===1&&/Actas\s*2 ⏳/.test(v.menu),'✅ Acuerdos: 2 pendientes (uno con el plazo pasado, en rojo) y el aviso en el menú');
   await pag.locator('#content input[type=checkbox]').first().click();await pag.waitForTimeout(200);
   ok(await pag.evaluate(()=>apAcuerdosPend()===1&&S.actas[0].acu.filter(x=>x.est==='hecho').length===1),'marcar un acuerdo como hecho');
   // Fiscalidad
   await pag.evaluate(()=>{FI.y='2025';goTab('fisc');});
   v=await pag.evaluate(()=>{const{l,is}=apFiscLista('2025'),apl=k=>l.find(o=>o.k===k).apl;return{is:document.getElementById('fi-is').textContent,ing:is.ing,noex:is.tnoex,c347:apl('347'),c200:apl('200'),c111:apl('111'),cert:apl('cert'),c180:apl('180'),sinCert:!document.getElementById('fi-cert')};});
   ok(v.is==='No se presenta'&&v.ing===27350&&v.noex===350&&v.c200===false,'Impuesto de Sociedades 2025: 273,50 € de ingresos y 3,50 € de intereses → no se presenta (art. 124.3)');
   ok(v.c347===false&&v.c111===true&&v.cert===false&&v.c180===false&&v.sinCert,'calendario 2025: el 347 no toca (nadie pasa de 3.005,06 €); el 111/190 sí (abogado con NIF de persona); los certificados de cuotas no (la cuota va en la nómina)');
   await pag.selectOption('#content select[aria-label^="Estado de «Modelo 347"]','no');
   await pag.selectOption('#content select[aria-label^="Estado de «Aprobar en asamblea"]','hecho');
   v=await pag.evaluate(()=>({f:JSON.stringify(S.fisc),pend:document.getElementById('fi-pend').textContent}));
   ok(v.f==='{"2025":{"347":{"e":"no","f":"","nota":""},"cuentas":{"e":"hecho","f":"2026-12-02","nota":""}}}','se marca lo hecho y lo que no hace falta (y se guarda) · '+v.f);
   await pag.evaluate(()=>{FI.y='2026';renderFiscal();});
   ok(await pag.evaluate(()=>document.getElementById('fi-is').textContent==='Revisar'),'2026: hay «Otros ingresos» (150 €) → el Impuesto de Sociedades sale «Revisar»');
   // Ajustes: datos de la asociación
   await pag.evaluate(()=>goTab('ajustes'));await pag.fill('#aj-dom','Calle Inventada 1');await pag.dispatchEvent('#aj-dom','change');
   ok(await pag.evaluate(()=>S.dom==='Calle Inventada 1'),'⚙️ Ajustes: domicilio, localidad y cargos de la asociación');
   // La copia guarda todo y se abre igual
   v=await pag.evaluate(()=>{const a=apState();S=apNorm(JSON.parse(a));return apState()===a;});
   ok(v,'una copia con afiliados, actas y fiscalidad se abre idéntica');
   errTodos.push(...errores);await nav.close();}

  if(toca('7e','Control de Hacienda: semáforo, avisos, registro, cierre y expediente (datos INVENTADOS)')){const fPdf=path.join(TMP,'control_extracto.pdf'),zip=path.join(TMP,'expediente.zip');
    await escribirPdf(chromium,htmlFactura('EXTRACTO INVENTADO','B22222228','31/12/2025','Movimientos','1,00 €'),fPdf);
    const{nav,pag,errores}=await abrir(chromium);
    await pag.evaluate(async()=>{
      let sal=1000;const mv=(id,f,con,imp,cat,mas)=>{sal=r2(sal+imp);return{id,f,fv:f,con,mov:'',obs:'',imp,sal,div:'EUR',cat,man:1,reg:'',nota:'',src:'banco',k:id,lote:'',sq:0,...mas};};
      S=apNuevo();S.nif='G00000000';S.loc='Pueblo Inventado';S.cargos.teso='Tesorera Inventada';
      S.movs=[mv('a0','2024-12-30','CUOTAS DE PRUEBA',100,'cuo_nom'),mv('b1','2025-01-28','ABONO TRANSFERENCIAS CUOTAS PRUEBA',500,'cuo_nom'),mv('b2','2025-02-03','LIQUIDACION INTERESES',2,'int'),
        mv('b3','2025-03-01','ADEUDO DIRECTO SEPA GESTORIA INVENTADA SL',-100,'gest'),mv('b4','2025-04-01','TARJETA DBTO SERVIRED 0000 COMPRA PAPELERIA PRUEBA',-50,'mat'),mv('b5','2025-05-01','TARJETA DBTO SERVIRED 0000 COMPRA HOTEL PRUEBA',-30,'aloj'),
        mv('b6','2025-05-02','COMISION TRANSFERENCIAS',-1.5,'com_tr'),mv('b7','2025-06-01','PAGO BIZUM A PERSONA PRUEBA',-20,'ogas_o',{nj:1}),mv('b8','2025-07-01','ADEUDO DIRECTO SEPA GESTORIA INVENTADA SL',-100,'gest'),mv('c1','2026-01-10','ABONO TRANSFERENCIAS CUOTAS PRUEBA',500,'cuo_nom')];
      S.movs.find(m=>m.id==='b7').cat=S.cats.find(c=>c.p==='ogas').id;apMigraciones();AP_LOG_SALTA='Inicio de la prueba';
      const d=async(id,num,f,tot,emi,nif,nfac,movs)=>{const o={id,nom:num+'.pdf',tipo:'application/pdf',tam:9,num,f,movs,nota:'',h:'huella'+id,imps:[tot],fechas:[f],nifs:[nif],lei:AP_LEI,esc:0,ocr:0,cl:'fac',hg:0,emi,nif,tot,nfac,iban:'',con:'Concepto de prueba',alta:''};S.docs.push(o);await apDocGuardarArchivo(o,new TextEncoder().encode('%PDF-'+id).buffer);};
      await d('d1','2025-001','2025-02-27',10000,'GESTORIA INVENTADA SL','B22222228','F-9',['b3']);await d('d2','2025-002','2025-04-01',6000,'PAPELERIA PRUEBA','B33333337','77',['b4']);await d('d3','2025-003','2025-06-29',10000,'GESTORIA INVENTADA SL','B22222228','F9',['b8']);
      stor();goTab('control');CTF.y='2025';renderControl();});
    const c=await pag.evaluate(()=>{const x=apCtl('2025');return{c:Object.fromEntries(x.l.map(l=>[l.m.id,l.c])),e:x.e,t:x.l.find(l=>l.m.id==='b4').t,av:apCtlAvisos('2025').map(a=>a.c+' '+a.t.replace(/<[^>]+>/g,'')),pc:document.getElementById('ctl-pc').innerText,log:S.log.length};});
    ok(JSON.stringify(c.c)==='{"b1":"n","b2":"n","b3":"v","b4":"a","b5":"r","b6":"n","b7":"a","b8":"v"}','semáforo: verde con su factura, amarillo si no cuadra o «no lleva» sin motivo, rojo si falta '+JSON.stringify(c.c));
    ok(c.t==='pagado 50,00 € y la factura es de 60,00 €'&&JSON.stringify(c.e)==='{"v":20000,"a":7000,"r":3000}'&&c.pc==='67 %','dice cuánto no cuadra y el gasto justificado: 200 de 300 € ('+c.pc+')');
    ok(c.av.length===1&&c.av[0].startsWith('r 2025-001 y 2025-003 (GESTORIA INVENTADA SL) tienen el mismo nº de factura')&&c.av[0].includes('pagos distintos'),'avisa de dos facturas con el mismo nº («F-9» y «F9») en pagos distintos');
    /* «no lleva justificante» pide un motivo */
    await pag.evaluate(()=>apCtlNoLleva('b7'));await pag.click('#ctl-nj-ok');const sinMot=await pag.evaluate(()=>!apMov('b7').njm);
    await pag.fill('#ctl-njm','Ya lo justifica otro documento');await pag.click('#ctl-nj-ok');
    ok(sinMot&&await pag.evaluate(()=>apCtl('2025').l.find(l=>l.m.id==='b7').c==='v'),'«no lleva justificante» pide un motivo y entonces queda en verde');
    await pag.evaluate(()=>apEditMov('b5'));await pag.check('#em-nj');await pag.click('#em-ok');
    ok(await pag.evaluate(()=>!apMov('b5').nj&&!document.getElementById('overlay').hidden),'también en ✏️ Movimientos');await pag.evaluate(()=>closeModal());
    /* registro de cambios */
    const lg=await pag.evaluate(()=>{const n0=S.log.length;apMov('b5').nota='una';stor();apMov('b5').nota='dos';stor();const a=S.log.slice(n0).map(l=>[l.c,l.a,l.b]);apMov('b5').nota='';stor();const vuelta=S.log.length-n0;
      const n1=S.log.length;S.movs.forEach(m=>{m.nota='x';});stor();const g=S.log.slice(n1).map(l=>l.o+' '+l.c);S.movs.forEach(m=>{m.nota='';});stor();return{ult:S.log[n0-1],a,vuelta,g};});
    ok(lg.ult.c==='por qué no lleva justificante'&&lg.ult.b==='Ya lo justifica otro documento','el registro apunta cada cambio con lo de antes y lo de después');
    ok(JSON.stringify(lg.a)==='[["nota","","dos"]]'&&lg.vuelta===0&&JSON.stringify(lg.g)==='["10 movimientos cambia: nota"]','lo escrito seguido es una sola línea, si se deja igual desaparece, y muchos a la vez se resumen '+JSON.stringify(lg.g));
    /* contabilidad mínima */
    await pag.setInputFiles('#ctl-ext',fPdf);await pag.waitForFunction('S.extr.length===1&&/control_extracto/.test(document.getElementById("ctl-min").innerText)');
    await pag.evaluate(()=>{apCtlMarca('2025','cuentas','hecho');apCtlBienes('2025');});await pag.fill('#ctl-inv','Ordenador · 12/03/2024 · 640,00 €');await pag.click('#ctl-inv-ok');
    const mi=await pag.evaluate(()=>apCtlMinimo('2025').map(o=>o.k+':'+o.ok).join(' '));
    ok(mi==='libro:true just:false extr:true cuentas:true imp:true inv:true','contabilidad mínima: libro, extracto, cuentas aprobadas, impuestos y bienes ✓; faltan justificantes · '+mi);
    /* libro y expediente */
    const li=await pag.evaluate(()=>apLibro('2025').map(l=>[l.n,l.ent,l.sal,l.jus,l.ren]));
    ok(JSON.stringify(li)===JSON.stringify([[1,50000,0,'Extracto','Exenta'],[2,200,0,'Extracto','No exenta'],[3,0,10000,'2025-001','Exenta'],[4,0,5000,'2025-002','Exenta'],[5,0,3000,'PENDIENTE','Exenta'],[6,0,150,'Extracto','Exenta'],[7,0,2000,'No lleva: Ya lo justifica otro documento','Exenta'],[8,0,10000,'2025-003','Exenta']]),'libro: cada movimiento con su número, su justificante y si la renta es exenta (los intereses, no)');
    const[dl]=await Promise.all([pag.waitForEvent('download'),pag.click('#ctl-exp')]);await dl.saveAs(zip);
    const z=await pag.evaluate(async b=>{const es=await apUnzip(Uint8Array.from(atob(b),c=>c.charCodeAt(0)).buffer),lib=await apCargarPdf(),d=await lib.getDocument({data:es[0].datos.slice()}).promise;let t='';for(let i=1;i<=d.numPages;i++)t+=(await(await d.getPage(i)).getTextContent()).items.map(x=>x.str).join(' ')+' ';
      const wb=XLSX.read(es[1].datos,{type:'array'}),h=XLSX.utils.sheet_to_json(wb.Sheets.Libro,{header:1});return{n:es.map(e=>e.nombre),t,hojas:wb.SheetNames.join(),fila:h[3],cs:new TextDecoder().decode(es[es.length-1].datos).split('\r\n')[0]};},fs.readFileSync(zip).toString('base64'));
    ok(dl.suggestedFilename()==='Expediente APLO 2025.zip'&&JSON.stringify(z.n.map(n=>n.replace('Expediente APLO 2025/','')))===JSON.stringify(['1 Cuentas y libro 2025.pdf','2 Libro 2025.xlsx','3 Extractos del banco/control_extracto.pdf','4 Justificantes/2025-001 GESTORIA INVENTADA SL 100,00 €.pdf','4 Justificantes/2025-002 PAPELERIA PRUEBA 50,00 €.pdf','4 Justificantes/2025-003 GESTORIA INVENTADA SL 100,00 €.pdf','Cambios.csv']),'expediente en un ZIP: cuentas y libro, Excel, extracto, justificantes por su número y cambios · '+z.n.length+' archivos');
    /* 1.100 + 502 − 301,50 = 1.300,50 */
    ok(['Saldo inicial','1.100,00 €','502,00 €','301,50 €','1.300,50 €','Diferencia 0,00 €','ingresos no exentos, 2,00 € (Intereses bancarios)','PENDIENTE','Falta la factura o el justificante','Bienes de la asociación: Ordenador'].every(x=>z.t.replace(/\s+/g,' ').includes(x)),'el resumen cuadra con el banco: 1.100,00 + 502,00 − 301,50 = 1.300,50 €');
    ok(z.hojas==='Libro,Documentos,Modelo 347'&&z.fila[4]==='GESTORIA INVENTADA SL'&&z.fila[5]==='B22222228'&&z.fila[9]===100&&z.fila[11]==='2025-001','el Excel lleva el libro con números de verdad (no texto), los documentos y el 347');
    /* cierre */
    await pag.evaluate(()=>{closeModal();apCtlCerrar('2025');});await pag.click('#ap-confirm-ok');
    const ce=await pag.evaluate(async()=>{const r={fin:S.cierres['2025'].fin,seg:[]};
      const prueba=async(n,fn)=>{closeModal();const a=apState();await fn();await new Promise(r=>setTimeout(r,150));r.seg.push(n+':'+(apState()===a&&!document.getElementById('overlay').hidden&&/está cerrado/.test(document.getElementById('modal-body').innerText)));};
      await prueba('concepto',()=>{apSetCat('b5','manu');});await prueba('borrar',()=>{S.movs=S.movs.filter(m=>m.id!=='b5');stor();});await prueba('factura',()=>{apDoc('d2').tot=5000;stor();});await prueba('añadir',()=>{S.movs.push({...apMov('b5'),id:'z9'});stor();});
      closeModal();apMov('c1').nota='de 2026';r.otro=stor()&&apMov('c1').nota;
      S.reglas.unshift({id:'zz',txt:'HOTEL PRUEBA',campo:'todo',signo:'',imp:null,cat:'manu',on:true});apMov('b5').man=1;apAplicar();r.filtro=stor()!==false&&apMov('b5').cat;return r;});
    ok(ce.fin===130050&&ce.seg.every(x=>x.endsWith('true')),'con el año cerrado no se puede cambiar un concepto, borrar, tocar una factura ni añadir: se deshace y lo dice '+ce.seg.join(' '));
    ok(ce.otro==='de 2026'&&ce.filtro==='aloj','lo de otros años sí se puede cambiar, y un filtro nuevo no toca el año cerrado');
    await pag.evaluate(()=>{goTab('control');apCtlReabrir('2025');});await pag.fill('#ctl-mot','Ha llegado una factura');await pag.click('#ctl-mot-ok');
    ok(await pag.evaluate(()=>!S.cierres['2025']&&S.log.some(l=>l.o==='🔓 Año 2025 reabierto'&&l.b==='Ha llegado una factura')&&(()=>{apSetCat('b5','manu');return apMov('b5').cat==='manu';})()),'se reabre con un motivo, que queda en el registro, y ya se puede cambiar');
    ok(await pag.evaluate(()=>JSON.stringify(apNorm(JSON.parse(apState())))===apState()),'la copia guardada y la abierta son idénticas');
    errTodos.push(...errores);await nav.close();}

  if(toca('8','Carpeta de la tesorería (simulada con el almacén privado del navegador, sirviendo la app por http)')){const port=8700+Math.floor(Math.random()*250),srv=spawn('python3',['-m','http.server',String(port),'--bind','127.0.0.1','--directory',path.join(RAIZ,'dist')],{stdio:'ignore'});
    for(let i=0;i<60;i++){try{if((await fetch('http://127.0.0.1:'+port+'/contabilidad_aplo.html')).ok)break;}catch(_){}await new Promise(r=>setTimeout(r,100));}
    const{nav,pag,errores}=await abrir(chromium,'http://127.0.0.1:'+port+'/contabilidad_aplo.html');
    const listar=()=>pag.evaluate(async()=>{const out=[];async function rec(d,r){for await(const[n,h]of d.entries()){const x=r?r+'/'+n:n;if(h.kind==='directory')await rec(h,x);else out.push(x);}}await rec(await navigator.storage.getDirectory(),'');return out.sort();});
    await pag.setInputFiles('#imp-file',path.join(TMP,'copia_docs.json'));await pag.waitForTimeout(500);
    await pag.evaluate(()=>goTab('docs'));await pag.setInputFiles('#doc-zip',path.join(TMP,'facturas.zip'));await pag.waitForFunction('document.getElementById("doc-res").innerText.includes("recuperados")',null,{timeout:20000});
    ok(await pag.evaluate(()=>!!document.getElementById('car-elegir')),'sin carpeta, 📎 Facturas ofrece «📁 Elegir la carpeta de la tesorería»');
    const c1=await pag.evaluate(async()=>{const r=await apCarpetaUsar(await navigator.storage.getDirectory());goTab('docs');return r;});
    const F='Facturas/',ya=[F+'2025/Servicios profesionales/2025-001 GESTORÍA PRUEBA SL 36,30 €.pdf',F+'2026/Viajes y representación/2026-001 HOTEL PRUEBA SL 140,00 €.pdf',F+'2026/Viajes y representación/2026-002 PARKING CENTRO 12,30 €.png'];
    ok(c1.escritos===3&&JSON.stringify(await listar())===JSON.stringify(ya),'al elegir la carpeta se copian las 3 facturas, ordenadas por año y partida: '+ya.map(x=>x.slice(9)).join(' · '));
    ok(await pag.evaluate(()=>document.getElementById('doc-alm').innerText.includes('se guarda sola en tu carpeta')),'📎 Facturas dice que cada factura se guarda sola en la carpeta, con su número');
    await pag.click('#save-btn');await pag.waitForTimeout(600);
    const g=await pag.evaluate(async()=>{const f=await apCarLeer(AP_CAR_DATOS);return{n:JSON.parse(await f.text()).datos.docs.length,t:document.getElementById('toast').innerText};});
    ok(g.n===3&&g.t.includes('Guardado en tu carpeta'),'💾 Guardar deja los datos en la carpeta (contabilidad_aplo_datos.json)');
    await pag.evaluate(async()=>{await apExtrGuardar(new File(['extracto'],'mayo 2026.pdf',{type:'application/pdf'}),['2025','2026']);stor();});
    ok((await listar()).some(x=>/Extractos\/2025-2026 mayo 2026 \([0-9a-f]{6}\)\.pdf$/.test(x))&&await pag.evaluate(async()=>{await apIdb('readwrite',st=>st.delete(S.extr[S.extr.length-1].id));return(await(await apArchLeer(S.extr[S.extr.length-1])).text())==='extracto';}),'el extracto del banco también se guarda en la carpeta (Extractos) y se lee de ahí');
    await pag.evaluate(()=>{S.extr.pop();stor();});
    ok(await pag.evaluate(async()=>{S.extr.push({id:'exq',nom:'q.pdf',tipo:'application/pdf',tam:3,h:await apHuella(new TextEncoder().encode('abc').buffer),y:['2026']});const x=S.extr[S.extr.length-1],antes=await apArchLeer(x),r=await apExtrGuardar(new File(['abc'],'q.pdf'),['2026']),d=await apArchLeer(x),n=S.extr.filter(e=>e.id==='exq').length;S.extr.pop();return!antes&&r&&!!d&&n===1;}),'si el archivo de un extracto falta en este ordenador, al añadirlo otra vez se recupera (sin repetirse)');
    await pag.evaluate(async()=>{const d=S.docs.find(d=>d.num==='2026-002');d.movs=[S.movs.find(m=>/MACONSA/.test(m.con)&&m.f.startsWith('2026')).id];stor();await apCarpetaOrdenar();});
    const l2=await listar();
    ok(l2.includes(F+'2026/Servicios profesionales/2026-002 GESTORÍA PRUEBA SL 36,30 €.png')&&!l2.some(x=>x.includes('PARKING')),'al cambiar el pago de una factura, su archivo se mueve y se renombra solo');
    await pag.evaluate(async()=>{apCarOrden('a');await apCarpetaOrdenar();});
    const l3=await listar();
    ok(l3.filter(x=>x.startsWith(F)).join('|')===[F+'2025/2025-001 GESTORÍA PRUEBA SL 36,30 €.pdf',F+'2026/2026-001 HOTEL PRUEBA SL 140,00 €.pdf',F+'2026/2026-002 GESTORÍA PRUEBA SL 36,30 €.png'].join('|'),'«Solo año»: las facturas pasan a Facturas/AAAA y las subcarpetas vacías desaparecen');
    await pag.evaluate(async()=>{S.docs=S.docs.filter(d=>d.num!=='2026-001');stor();await apCarpetaOrdenar();});
    ok((await listar()).includes(F+'Quitadas/2026-001 HOTEL PRUEBA SL 140,00 €.pdf'),'una factura quitada de la lista pasa a Facturas/Quitadas (no se borra)');
    await pag.evaluate(async()=>{apUndoDo();await apCarpetaOrdenar();});
    ok(JSON.stringify((await listar()).filter(x=>x.startsWith(F)))===JSON.stringify(ya),'↩️ Deshacer lo devuelve todo: la factura sale de Quitadas y cada archivo vuelve a su sitio');
    await pag.evaluate(()=>goTab('docs'));await pag.setInputFiles('#doc-file',path.join(TMP,'factura_correos.pdf'));await pag.waitForFunction('S.docs.length===4&&!!document.querySelector("#doc-res .doc-car")',null,{timeout:20000});
    const l4=await listar(),res4=await pag.evaluate(()=>document.getElementById('doc-res').innerText);
    ok(l4.includes(F+'2026/Administración y oficina/2026-003 CORREOS PRUEBA 88,72 €.pdf')&&!l4.some(x=>x.includes('Sin asociar')),'una factura nueva se asocia sola a su pago y se guarda al momento, con su número: Facturas/2026/Administración y oficina/2026-003 CORREOS PRUEBA 88,72 €.pdf');
    ok(res4.includes('Guardada en tu carpeta')&&res4.includes('2026 › Administración y oficina › 2026-003 CORREOS PRUEBA 88,72 €.pdf'),'y la app dice dónde ha quedado (cuando ya está escrita, no antes)');
    ok(await pag.evaluate(()=>{const d=S.docs.find(x=>x.num==='2026-003');AP_CAR.ok=false;const t=apDocCarTexto([d]);AP_CAR.ok=true;return t.includes('Conectar y guardarla')&&t.includes('2026-003 CORREOS PRUEBA');}),'con la carpeta desconectada, al adjuntar ofrece «🔌 Conectar y guardarla»');
    // con la fecha de otro año, la factura toma el nº de ese año y pasa a su carpeta
    const idC=await pag.evaluate(()=>S.docs.find(x=>x.num==='2026-003').id);
    await pag.evaluate(id=>apDocModal(id),idC);await pag.fill('#dc-f','2025-12-30');await pag.click('#dc-ok');
    await pag.evaluate(()=>apCarpetaOrdenar());
    const l5=await listar(),n5=await pag.evaluate(id=>apDoc(id).num,idC);
    ok(n5==='2025-002'&&l5.includes(F+'2025/Administración y oficina/2025-002 CORREOS PRUEBA 88,72 €.pdf')&&!l5.some(x=>x.includes('2026-003')),'una factura con fecha de 2025 (aunque se pague en 2026) pasa a ser la 2025-002 y va a Facturas/2025: '+n5);
    const lee=await pag.evaluate(async()=>{await apIdb('readwrite',st=>st.clear());const r=[];for(const d of S.docs)r.push(((await apDocArchivo(d))||{}).size===d.tam);return r;});
    ok(lee.length===4&&lee.every(Boolean),'sin la copia del navegador, cada factura se lee de la carpeta (comprobando que es el mismo archivo)');
    await pag.waitForTimeout(2300);
    await pag.evaluate(async()=>{const j=JSON.parse(await (await apCarLeer(AP_CAR_DATOS)).text());j.datos.org='APLO OTRO ORDENADOR';j.fecha='09/12/26, 10:00';await apCarEscribir(AP_CAR_DATOS,JSON.stringify(j));await apCarMirarDatos();goTab('resumen');});
    ok(await pag.evaluate(()=>!!document.getElementById('car-abrir')),'si en la carpeta hay datos más nuevos (guardados desde otro ordenador), lo avisa');
    await pag.click('#car-abrir');await pag.waitForTimeout(500);
    ok(await pag.evaluate(()=>S.org==='APLO OTRO ORDENADOR'&&!document.getElementById('car-abrir')),'y «📂 Abrir los de la carpeta» los carga');
    await pag.evaluate(()=>{AP_CAR.ok=false;goTab('resumen');});
    ok(await pag.evaluate(()=>!!document.getElementById('car-conectar')),'sin permiso (al abrir la app otro día), avisa con un botón «Conectar»');
    errTodos.push(...errores);await nav.close();srv.kill();}

  const real=path.join(PRIV,'extracto_aplo.pdf');
  if(!SOLO.split(',').includes('9')){}
  else if(fs.existsSync(real)){
    console.log('9) Escenario «datos» (el extracto real, pruebas/privado/extracto_aplo.pdf)');
    const{nav,pag,errores}=await abrir(chromium);
    await importar(pag,real);await pag.click('#imp-ok');
    const r=await pag.evaluate(()=>{const cu=apCuadre({y:'',m:''});return{n:S.movs.length,sin:S.movs.filter(m=>!m.cat).length,saltos:cu?cu.saltos.length:-1,ini:cu&&cu.ini,fin:cu&&cu.fin};});
    console.log(`    ${r.n} movimientos · ${r.n-r.sin} clasificados solos (${Math.round((r.n-r.sin)/r.n*100)} %) · saldo ${r.ini} → ${r.fin}`);
    ok(r.saltos===0,'el saldo del extracto real encaja movimiento a movimiento');
    const fe=path.join(PRIV,'esperado.json'),e=fs.existsSync(fe)?JSON.parse(fs.readFileSync(fe,'utf8')):null;
    if(e)ok(r.n===e.n&&r.ini===e.ini&&r.fin===e.fin,'cuadra con el extracto: '+e.n+' movimientos, saldo inicio y saldo fin iguales que en el PDF');
    /* extractos anuales con notas escritas a mano (pruebas/privado/anuales/movimientos_AAAA.pdf): sus notas se añaden */
    const anu=fs.existsSync(path.join(PRIV,'anuales'))?fs.readdirSync(path.join(PRIV,'anuales')).filter(f=>/\.pdf$/i.test(f)).sort():[];
    if(anu.length){
      for(const f of anu){await importar(pag,path.join(PRIV,'anuales',f));if(await pag.evaluate(()=>!document.getElementById('imp-ok').disabled))await pag.click('#imp-ok');}
      const q=await pag.evaluate(()=>({n:S.movs.length,obs:S.movs.filter(m=>m.obs).length,sin:S.movs.filter(m=>!m.cat).length,saltos:apCuadre({y:'',m:''}).saltos.length}));
      console.log(`    + ${anu.length} extractos anuales: ${q.obs} movimientos con nota · quedan ${q.sin} sin clasificar`);
      ok(q.n===r.n&&q.saltos===0,'los extractos anuales no duplican nada ('+q.n+' movimientos) y el saldo sigue encajando');
      if(e&&e.notas!=null)ok(q.obs===e.notas,'se añaden las '+e.notas+' notas escritas a mano en los extractos anuales');
    }
    if(e&&e.m347){const m=await pag.evaluate(ys=>{const o={};ys.forEach(y=>{o[y]=ap347(y).filter(f=>f.tot>300506&&!f.t.no).length;});return o;},Object.keys(e.m347));
      ok(JSON.stringify(m)===JSON.stringify(e.m347),'Modelo 347 del extracto real: terceros a declarar por año '+JSON.stringify(m));}
    await pag.evaluate(()=>{RF={y:'2026',m:'',ma:'t',det:true};});
    comparar('datos',await fotos(pag),path.join(PRIV,'referencias'));
    /* más extractos y facturas reales (esperado.json → «mas»: {extractos:[…], n, fin, facturas:[{archivo, emi, nif, f, nfac,
       tot, pago:[fecha, importe], cat}], m347:{AAAA:n}}): el lector de facturas con documentos de verdad */
    if(e&&e.mas){
      for(const x of e.mas.extractos||[]){await importar(pag,path.join(PRIV,x));await pag.click('#imp-ok');}
      const q=await pag.evaluate(()=>{const cu=apCuadre({y:'',m:''});return{n:S.movs.length,fin:cu&&cu.fin,saltos:cu?cu.saltos.length:-1};});
      if(e.mas.n)ok(q.n===e.mas.n&&q.fin===e.mas.fin&&q.saltos===0,'con el extracto nuevo: '+q.n+' movimientos, sin repetir ninguno, y el saldo sigue encajando');
      let k=await pag.evaluate(()=>S.docs.length);
      for(const fa of e.mas.facturas||[]){
        await pag.evaluate(()=>goTab('docs'));await pag.setInputFiles('#doc-file',path.join(PRIV,fa.archivo));
        k++;await pag.waitForFunction(n=>S.docs.length===n,k,{timeout:120000});await pag.waitForTimeout(200);   // un escaneo tarda (OCR)
        const d=await pag.evaluate(()=>{const d=S.docs[S.docs.length-1],m=apMov(d.movs[0]),t=m&&apTercero(m);return{emi:d.emi,nif:d.nif,f:d.f,nfac:d.nfac,tot:d.tot,pago:m?[m.f,m.imp]:null,cat:m&&m.cat,ter:t?[t.n,t.nif]:null};});
        ok(d.emi===fa.emi&&d.nif===fa.nif&&d.f===fa.f&&d.nfac===fa.nfac&&d.tot===fa.tot,'factura real «'+fa.archivo+'»: lee el proveedor, su NIF, la fecha, el nº y el total');
        if(fa.pago===null){   // no se puede asociar sola (p. ej. va dentro de un pago mayor): con la nota que diga el usuario, se propone
          ok(d.pago===null,'y no se asocia sola a ningún pago');
          if(fa.cand){const c=await pag.evaluate(nota=>{const d=S.docs[S.docs.length-1];return apDocCandidatos({...d,nota},1).map(x=>[x.m.f,x.m.imp])[0]||null;},fa.cand.nota);
            ok(JSON.stringify(c)===JSON.stringify(fa.cand.pago),'con la nota «'+fa.cand.nota+'», propone primero su pago '+JSON.stringify(c));}
          continue;}
        ok(JSON.stringify(d.pago)===JSON.stringify(fa.pago),'y se asocia sola a su pago');
        ok(d.ter&&d.ter[1]===fa.nif,'y queda en el Modelo 347 con su NIF');
        if(fa.cat)ok(d.cat===fa.cat,'y el pago se clasifica por lo que dice la factura');
      }
      if(e.mas.m347){const m=await pag.evaluate(ys=>{const o={};ys.forEach(y=>{o[y]=ap347(y).filter(f=>f.tot>300506&&!f.t.no).length;});return o;},Object.keys(e.mas.m347));
        ok(JSON.stringify(m)===JSON.stringify(e.mas.m347),'Modelo 347 con las facturas: terceros a declarar '+JSON.stringify(m));}
      comparar('datos_facturas',await fotos(pag),path.join(PRIV,'referencias'));
    }
    errTodos.push(...errores);await nav.close();
  }else console.log('9) Escenario «datos»: omitido (no hay pruebas/privado/extracto_aplo.pdf)');

  if(toca('10','Varias personas (servidor simulado: PostgreSQL + PostgREST como en Supabase; personas y datos INVENTADOS)')){const html=fs.readFileSync(path.join(RAIZ,'dist','contabilidad_aplo.html'),'utf8'),sqlApp=(html.match(/const AP_SRV_SQL=`([\s\S]*?)`;/)||[])[1];
   let srv=null;try{srv=sqlApp&&await require('./servidor_prueba.js').arrancarServidor(sqlApp);}catch(e){console.log('    ✗ el servidor de prueba no arranca: '+e.message);FALLOS++;}
   if(!srv)console.log('    (omitido: en este ordenador no hay PostgreSQL)');
   else{
    ok(true,'el código para Supabase se aplica dos veces seguidas sin errores');
    const PASS='clave-prueba-1',listo=p=>p.waitForFunction('SRV.listo&&!SRV.pend&&!SRV.subiendo',null,{timeout:20000});
    const fila=async sec=>(await srv.sql("select version,por,jsonb_array_length(datos->'movs') n,jsonb_array_length(datos->'docs') nd from datos where seccion=$1",[sec]))[0]||null;
    const entrar=async(p,email,registrar)=>{await p.waitForTimeout(250);await p.fill('#srv-email',email);await p.fill('#srv-pass',PASS);await p.click(registrar?'#srv-registrar':'#srv-entrar');};
    // Tesorería general: tenía sus datos en el navegador (copia inventada con 3 facturas)
    const A=await abrir(chromium),pa=A.pag;
    await pa.setInputFiles('#imp-file',path.join(TMP,'copia_docs.json'));await pa.waitForTimeout(500);
    await pa.evaluate(()=>goTab('docs'));await pa.setInputFiles('#doc-zip',path.join(TMP,'facturas.zip'));await pa.waitForFunction('document.getElementById("doc-res").innerText.includes("recuperados")',null,{timeout:20000});
    const local=await pa.evaluate(()=>({n:S.movs.length,nd:S.docs.length}));
    await pa.evaluate(()=>goTab('ajustes'));
    ok(await pa.evaluate(()=>!!document.getElementById('srv-copiar-sql')),'⚙️ Ajustes explica cómo preparar el servidor y da el código para Supabase');
    await pa.fill('#srv-url',srv.url);await pa.fill('#srv-key',srv.clave);await pa.click('#srv-conectar');
    await pa.waitForSelector('#srv-email');
    ok(await pa.evaluate(()=>!document.getElementById('nav').children.length),'al conectar pide entrar (sin entrar no se ve ninguna pestaña)');
    await entrar(pa,'tesoreria@prueba.es',true);await listo(pa);
    let v=await pa.evaluate(()=>({admin:SRV.yo.admin,sec:SRV.sec,n:S.movs.length,chip:document.getElementById('dirty-chip').textContent,secs:[...document.querySelectorAll('#srv-bar .chp')].map(b=>b.textContent)}));
    ok(v.admin&&v.sec==='almaraz'&&v.n===0&&v.chip.includes('Guardado')&&v.secs.join()==='Almaraz,Trillo','la primera persona en crear su usuario es la tesorería general: ve Almaraz y Trillo (vacías) · '+v.chip);
    await pa.evaluate(()=>goTab('ajustes'));await pa.click('#srv-subir-local');await pa.click('#ap-confirm-ok');
    await pa.waitForFunction(()=>S.docs.length&&S.docs.every(d=>d.srv)&&!SRV.pend&&!SRV.subiendo,null,{timeout:20000});
    let f=await fila('almaraz');
    ok(f&&f.n===local.n&&f.nd===local.nd&&f.por==='tesoreria@prueba.es'&&[...srv.archivos.keys()].filter(k=>k.startsWith('facturas/almaraz/')).length===local.nd,
      '«⬆️ Subirlos»: los '+local.n+' movimientos y las '+local.nd+' facturas (con sus PDF) de este navegador quedan en Almaraz, en el servidor');
    ok(await pa.waitForFunction(()=>(document.getElementById('srv-miembros')||{innerText:''}).innerText.includes('tesoreria@prueba.es'),null,{timeout:5000}).then(()=>true,()=>false),'⚙️ Ajustes › Personas lista a quien tiene usuario');
    const codigo=await pa.evaluate(()=>apSrvCodigo());
    // Tesorería de Trillo: con el código de conexión
    const T=await abrir(chromium),pt=T.pag;
    await pt.evaluate(()=>goTab('ajustes'));await pt.fill('#srv-url',codigo);
    ok(await pt.evaluate(u=>document.getElementById('srv-key').value&&document.getElementById('srv-url').value===u,srv.url),'el código de conexión rellena la dirección y la clave');
    await pt.click('#srv-conectar');await pt.waitForSelector('#srv-email');
    await pt.fill('#srv-email','trillo@prueba.es');await pt.fill('#srv-pass','123');await pt.click('#srv-registrar');
    ok((await pt.innerText('#srv-msg')).includes('al menos 6'),'una contraseña corta no vale');
    await entrar(pt,'trillo@prueba.es',true);await pt.waitForSelector('#srv-mirar');
    ok((await pt.innerText('#content')).includes('Falta que te den acceso'),'una persona nueva no ve nada hasta que la tesorería general le da acceso');
    await pa.evaluate(()=>goTab('ajustes'));await pa.waitForFunction(()=>(document.getElementById('srv-miembros')||{}).innerText.includes('trillo@prueba.es'));
    const idT=(await srv.sql("select id from miembros where email='trillo@prueba.es'"))[0].id;
    await pa.selectOption('#srv-papel-'+idT,'t_trillo');await pa.waitForTimeout(400);
    ok(JSON.stringify((await srv.sql("select ve,edita,admin from miembros where email='trillo@prueba.es'"))[0])==='{"ve":["trillo"],"edita":["trillo"],"admin":false}','Personas: se le da el papel «Tesorería de Trillo»');
    await pt.click('#srv-mirar');await listo(pt);
    v=await pt.evaluate(()=>({sec:SRV.sec,n:S.movs.length,secs:document.querySelectorAll('#srv-bar button.chp').length,miembros:!!document.getElementById('srv-miembros')}));
    ok(v.sec==='trillo'&&v.n===0&&v.secs===0&&(await pt.evaluate(()=>{goTab('ajustes');return!document.getElementById('srv-miembros');})),'Trillo entra en su sección (vacía), sin poder pasar a Almaraz ni ver las personas');
    const dT=await srv.rest('trillo@prueba.es',PASS,'/rest/v1/datos?select=seccion'),dN=await srv.rest(null,null,'/rest/v1/datos?select=seccion');
    const dF=await srv.rest('trillo@prueba.es',PASS,'/storage/v1/object/authenticated/facturas/'+[...srv.archivos.keys()][0].slice(9));
    ok(!JSON.stringify(dT.j).includes('almaraz')&&dN.st>=400&&dF.st>=400,'el propio servidor se lo impide: preguntando directamente, Trillo no recibe nada de Almaraz (ni sus facturas) y sin entrar no se recibe nada');
    const sinPermiso=await srv.rest('trillo@prueba.es',PASS,'/rest/v1/rpc/guardar',{body:JSON.stringify({p_sec:'almaraz',p_datos:{movs:[]},p_version:1})});
    const hazteAdmin=await srv.rest('trillo@prueba.es',PASS,'/rest/v1/miembros?id=eq.'+idT,{m:'PATCH',body:JSON.stringify({admin:true}),h:{Prefer:'return=representation'}});
    ok(sinPermiso.st===403&&(await fila('almaraz')).n===local.n&&!(await srv.sql('select admin from miembros where id=$1',[idT]))[0].admin,'ni puede guardar en Almaraz ni darse más permisos a sí misma');
    await importar(pt,path.join(TMP,'extracto_prueba.pdf'));await pt.click('#imp-ok');await listo(pt);
    const nT=await pt.evaluate(()=>S.movs.length);f=await fila('trillo');
    ok(nT>20&&f&&f.n===nT&&f.version>=1&&(await pt.innerText('#dirty-chip')).includes('Guardado'),'Trillo importa su extracto y se guarda solo en el servidor ('+nT+' movimientos, versión '+(f&&f.version)+')');
    await pt.waitForFunction('S.extr.length===1&&!SRV.pend',null,{timeout:15000}).catch(()=>{});
    ok(await pt.evaluate(async()=>{const x=S.extr[0];return!!x&&/^trillo\/extractos\//.test(x.srv)&&x.y.includes('2026')&&(await apArchLeer(x)).size===x.tam&&S.log.some(l=>/movimientos/.test(l.o)&&l.c==='añadidos'&&l.q);}),'al importar, el archivo del banco queda guardado (en el servidor, en Trillo) y el registro dice quién importó');
    await pt.evaluate(()=>goTab('docs'));await pt.setInputFiles('#doc-file',path.join(TMP,'factura_hotel.pdf'));
    await pt.waitForFunction(()=>S.docs.length===1&&S.docs[0].srv&&!SRV.pend&&!SRV.subiendo,null,{timeout:20000});
    for(let i=0;i<50&&!((await fila('trillo'))||{}).nd;i++)await pt.waitForTimeout(200);   // se guarda al poco (y quizá en dos veces)
    await listo(pt);const rutaT=await pt.evaluate(()=>S.docs[0].srv);
    ok(/^trillo\//.test(rutaT)&&srv.archivos.has('facturas/'+rutaT)&&(await fila('trillo')).nd===1,'su factura se guarda en el servidor, en la carpeta de Trillo');
    // La tesorería general ve Trillo y su factura
    await pa.click('#srv-sec-trillo');await listo(pa);
    v=await pa.evaluate(async()=>{const b=await apDocArchivoGuardado(S.docs[0]);return{sec:SRV.sec,n:S.movs.length,tam:b?b.size:0};});
    ok(v.sec==='trillo'&&v.n===nT&&v.tam>1000,'la tesorería general pasa a Trillo: ve sus '+v.n+' movimientos y abre su factura (se baja del servidor)');
    // Conflicto: los dos cambian a la vez
    await pa.evaluate(()=>{S.movs[0].nota='nota de la tesorería general';stor();});await listo(pa);
    await pt.evaluate(()=>{S.movs[1].nota='nota de Trillo';stor();});
    await pt.waitForSelector('#srv-cargar-suyos',{timeout:10000});
    ok((await pt.innerText('#modal-body')).includes('tesoreria@prueba.es'),'si otra persona guardó antes, no se pisa: sale «⚠ Otra persona ha guardado» y dice quién');
    await pt.click('#srv-cargar-suyos');await pt.waitForFunction(()=>SRV.listo&&/Cargados/.test(document.getElementById('toast').textContent));
    v=await pt.evaluate(()=>({a:S.movs[0].nota,b:S.movs[1].nota||'',chip:document.getElementById('dirty-chip').textContent}));
    ok(v.a==='nota de la tesorería general'&&!v.b&&v.chip.includes('Guardado'),'«Cargar los suyos» trae lo último del servidor'+(v.a==='nota de la tesorería general'&&!v.b?'':' '+JSON.stringify(v)));
    // Sin conexión: espera en el navegador y se sube al volver
    await T.pag.context().setOffline(true);
    await pt.evaluate(()=>{S.movs[2].nota='sin conexión';stor();});
    await pt.waitForFunction(()=>/Sin conexión/.test(document.getElementById('dirty-chip').textContent),null,{timeout:10000});
    ok(await pt.evaluate(()=>localStorage.getItem('ap_pend@trillo')!==null&&JSON.parse(localStorage.getItem('ap_d1@trillo')).movs[2].nota==='sin conexión'),'sin conexión, el cambio espera en el navegador («⚠ Sin conexión»)');
    await T.pag.context().setOffline(false);await pt.evaluate(()=>apSrvSubirYa());await listo(pt);
    ok((await srv.sql("select datos->'movs'->2->>'nota' x from datos where seccion='trillo'"))[0].x==='sin conexión','y al volver la conexión se sube');
    // Al volver a la app, quien tenía la sección abierta ve lo último
    ok(await pa.evaluate(()=>apSrvMirar())&&await pa.evaluate(()=>S.movs[2].nota==='sin conexión'),'al volver a la app, la tesorería general ve el último cambio de Trillo');
    // Presidencia: solo consulta
    const P=await abrir(chromium),pp=P.pag;
    await pp.evaluate(()=>goTab('ajustes'));await pp.fill('#srv-url',codigo);await pp.click('#srv-conectar');await pp.waitForSelector('#srv-email');
    await entrar(pp,'presidencia@prueba.es',true);await pp.waitForSelector('#srv-mirar');
    const idP=(await srv.sql("select id from miembros where email='presidencia@prueba.es'"))[0].id;
    await pa.evaluate(()=>goTab('ajustes'));await pa.waitForFunction(id=>!!document.getElementById('srv-papel-'+id),idP);
    await pa.selectOption('#srv-papel-'+idP,'consulta');await pa.waitForTimeout(400);
    await pp.click('#srv-mirar');await listo(pp);
    const verAntes=(await fila('almaraz')).version;
    await pp.evaluate(()=>{S.movs[0].nota='no debería guardarse';stor();});await pp.waitForTimeout(1600);
    v=await pp.evaluate(()=>({chip:document.getElementById('dirty-chip').textContent,toast:document.getElementById('toast').textContent,secs:document.querySelectorAll('#srv-bar button.chp').length}));
    ok(v.secs===2&&v.chip.includes('Solo consulta')&&v.toast.includes('Solo consulta')&&(await fila('almaraz')).version===verAntes,'presidencia ve las dos secciones, pero lo que cambie no se guarda (👁 Solo consulta)');
    // Secretaría de Trillo (rev. 16): cambia solo las actas y el censo (guardar_parte); si otro cambia lo demás a la vez, se juntan
    const Q=await abrir(chromium),pq=Q.pag;
    await pq.evaluate(()=>goTab('ajustes'));await pq.fill('#srv-url',codigo);await pq.click('#srv-conectar');await pq.waitForSelector('#srv-email');
    await entrar(pq,'secretaria@prueba.es',true);await pq.waitForSelector('#srv-mirar');
    const idS=(await srv.sql("select id from miembros where email='secretaria@prueba.es'"))[0].id;
    await pa.evaluate(()=>goTab('ajustes'));await pa.waitForFunction(id=>!!document.getElementById('srv-papel-'+id),idS);
    await pa.selectOption('#srv-papel-'+idS,'s_trillo');await pa.waitForTimeout(400);
    ok(JSON.stringify((await srv.sql('select ve,edita from miembros where id=$1',[idS]))[0])==='{"ve":["trillo"],"edita":["trillo:actas","trillo:socios"]}','Personas: «Secretaría de Trillo» ve Trillo y cambia solo sus actas y su censo');
    ok((await pa.innerText('#srv-miembros')).includes('cambia actas y censo de Trillo'),'⚙️ Personas lo dice: «ve Trillo · cambia actas y censo de Trillo»');
    await pq.click('#srv-mirar');await listo(pq);
    v=await pq.evaluate(()=>({sec:SRV.sec,bar:document.getElementById('srv-bar').innerText,chip:document.getElementById('dirty-chip').textContent}));
    ok(v.sec==='trillo'&&/solo las actas y el censo/.test(v.bar)&&v.chip.includes('Guardado'),'la secretaría entra en Trillo: «✏️ solo las actas y el censo de afiliados» · '+v.chip);
    const antes=await fila('trillo');
    await pq.evaluate(()=>{S.actas.push(apActaNorm({id:'acta_prueba',tipo:'ago',num:'2026-01',f:'2026-11-20',lugar:'Sala de prueba',orden:['Cuentas'],est:'borr',acu:[{id:'a1',t:'Aprobar las cuentas',si:10,no:0,abs:1}]}));stor();});
    await pq.waitForTimeout(300);await listo(pq);
    let d=(await srv.sql("select version,jsonb_array_length(datos->'actas') na,jsonb_array_length(datos->'movs') n,por from datos where seccion='trillo'"))[0];
    ok(d.na===1&&d.n===antes.n&&d.version===antes.version+1&&d.por==='secretaria@prueba.es','la secretaría guarda un acta: llega al servidor (solo la parte de las actas)');
    await pq.evaluate(()=>{S.movs[5].nota='no debería subirse';stor();});await pq.waitForTimeout(1700);await listo(pq);
    d=(await srv.sql("select version,datos->'movs'->5->>'nota' x from datos where seccion='trillo'"))[0];
    ok(d.x!=='no debería subirse'&&/solo se guardan/.test(await pq.innerText('#toast')),'si cambia un movimiento, no se sube y se le avisa («solo se guardan las actas y el censo…»)');
    const r1=await srv.rest('secretaria@prueba.es',PASS,'/rest/v1/rpc/guardar',{body:JSON.stringify({p_sec:'trillo',p_datos:{movs:[]},p_version:d.version})});
    const r2=await srv.rest('secretaria@prueba.es',PASS,'/rest/v1/rpc/guardar_parte',{body:JSON.stringify({p_sec:'trillo',p_parte:'movs',p_valor:[],p_version:d.version})});
    const r3=await srv.rest('secretaria@prueba.es',PASS,'/rest/v1/rpc/guardar_parte',{body:JSON.stringify({p_sec:'almaraz',p_parte:'actas',p_valor:[],p_version:(await fila('almaraz')).version})});
    const r4=await srv.rest('presidencia@prueba.es',PASS,'/rest/v1/rpc/guardar_parte',{body:JSON.stringify({p_sec:'trillo',p_parte:'actas',p_valor:[],p_version:d.version})});
    const r5=await srv.rest('secretaria@prueba.es',PASS,'/storage/v1/object/facturas/trillo/falsa.pdf',{body:'%PDF-1.4 falsa',h:{'Content-Type':'application/pdf'}});
    ok(r1.st>=400&&r2.st>=400&&r3.st>=400&&r4.st>=400&&r5.st>=400&&(await fila('trillo')).version===d.version,'el servidor no la deja guardar lo demás (ni toda la sección, ni los movimientos, ni Almaraz, ni facturas); a presidencia, ni las actas');
    v=await pq.evaluate(async()=>{const o={id:'ar_prueba',nom:'acta firmada.pdf',tipo:'application/pdf',tam:20,h:'abc123'};await apArchGuardar(o,new TextEncoder().encode('%PDF-1.4 acta').buffer,'actas',S.actas[0]);return o.srv||'';});
    ok(v==='trillo/actas/abc123.pdf'&&srv.archivos.has('facturas/trillo/actas/abc123.pdf'),'el acta firmada (PDF) sí la puede subir: «trillo/actas/…»');
    // A la vez: la tesorería de Trillo cambia un movimiento y la secretaría da de alta un afiliado
    await pt.evaluate(()=>{S.movs[6].nota='nota de la tesorería de Trillo';stor();});await pt.waitForTimeout(300);await listo(pt);
    await pq.evaluate(()=>{S.socios.push(apSocioNorm({id:'so_prueba',n:'Afiliada Inventada Uno',dni:'00000000T',alta:'2020-01-01'}));stor();});
    await pq.waitForTimeout(300);await listo(pq);
    await pt.evaluate(()=>{S.movs[7].nota='otra nota de Trillo';stor();});await pt.waitForTimeout(300);await listo(pt);
    d=(await srv.sql("select jsonb_array_length(datos->'socios') ns,jsonb_array_length(datos->'actas') na,datos->'movs'->6->>'nota' a,datos->'movs'->7->>'nota' b from datos where seccion='trillo'"))[0];
    v=await pt.evaluate(()=>({ns:S.socios.length,modal:!!document.getElementById('srv-cargar-suyos')}));
    ok(d.ns===1&&d.na===1&&d.a==='nota de la tesorería de Trillo'&&d.b==='otra nota de Trillo'&&v.ns===1&&!v.modal,'si la secretaría y la tesorería cambian cosas distintas a la vez, se juntan solas (sin la ventana de conflicto) · '+JSON.stringify(d));
    errTodos.push(...Q.errores.filter(e=>!/status of 4\d\d/.test(e)));await Q.nav.close();
    // Al volver a abrir la app, sigue dentro y en la misma sección
    await pa.reload();await pa.waitForFunction('typeof SRV!=="undefined"&&SRV.listo',null,{timeout:20000});
    ok(await pa.evaluate(()=>SRV.sec==='trillo'&&S.movs.length>20),'al volver a abrir la app sigue dentro, en la sección que tenía abierta');
    // Salir, contraseña mal y «Usar sin servidor»
    await pt.evaluate(()=>apSrvSalir());await pt.waitForSelector('#srv-email');await pt.waitForTimeout(250);
    await pt.fill('#srv-email','trillo@prueba.es');await pt.fill('#srv-pass','otra-clave');await pt.click('#srv-entrar');
    await pt.waitForFunction(()=>/incorrectos/.test(document.getElementById('srv-msg').textContent));
    ok(await pt.evaluate(()=>!S.movs.length&&!localStorage.getItem('ap_srv_ses')),'«Salir» cierra la sesión; con una contraseña equivocada no entra');
    await pa.evaluate(()=>apSrvApagar());await pa.waitForTimeout(300);
    ok(await pa.evaluate(n=>!SRV.on&&S.movs.length===n,local.n),'«Usar sin servidor» vuelve a los datos de este navegador, que siguen intactos');
    ok((await srv.sql('select count(*)::int n from historial'))[0].n>=2,'el servidor guarda copias anteriores (historial)');
    for(const x of[A,T,P]){errTodos.push(...x.errores.filter(e=>!/ERR_INTERNET_DISCONNECTED|Failed to fetch|status of 4\d\d/.test(e)));await x.nav.close();}
    await srv.parar();
   }}

  if(errTodos.length){FALLOS++;console.log('  ✗ errores de JavaScript:\n      '+errTodos.slice(0,10).join('\n      '));}
  console.log('\nRESULTADO: '+(FALLOS?'✗ HAY DIFERENCIAS O FALLOS ('+FALLOS+') (revisar arriba)':'✓ TODO CORRECTO'));
  process.exit(FALLOS?1:0);
}
main().catch(e=>{console.error(e);process.exit(1);});
