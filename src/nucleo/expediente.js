/* EXPEDIENTE DE UN AÑO: un ZIP con todo lo que hay que enseñar si Hacienda pregunta:
   Expediente APLO AAAA/
     1 Cuentas y libro AAAA.pdf   resumen de cuentas, libro de ingresos y gastos, documentos, Modelo 347 y lo pendiente
     2 Libro AAAA.xlsx            lo mismo en Excel, para la gestoría
     3 Extractos del banco/…      los originales que se guardaron al importar
     4 Justificantes/AAAA-NNN …   los documentos de los pagos del año, por su número
     Cambios.csv                  el registro de cambios */
/* Filas del libro: una por movimiento, numeradas por orden de fecha */
function apLibro(y){
  const mp=apTerMapa();
  return apCtl(y).l.map((x,i)=>{const m=x.m,c=apCat(m.cat),p=c&&apPar(c.p),t=apTercero(m,mp),d=x.ds.find(d=>d.emi),e=cents(m.imp);
    return{n:i+1,f:m.f,des:apDes(m),con:m.con,ter:(t&&t.e&&t.e.n)||(d&&d.emi)||(t&&t.k!=='§BANCO'&&!/^ES\d{22}$/.test(t.k)?t.n:t&&t.k==='§BANCO'?'El banco':''),nif:(t&&t.nif)||(d&&d.nif)||'',
      par:p?p.n:'Sin clasificar',cat:c?c.n:'',ent:e>0?e:0,sal:e<0?-e:0,saldo:m.sal==null?null:cents(m.sal),
      jus:x.ds.length?x.ds.map(d=>d.num).join(', '):x.c==='r'?'PENDIENTE':m.nj?'No lleva: '+(m.njm||'sin motivo'):x.c==='n'?'Extracto':'',
      ren:c&&c.t==='x'?'—':e>0?AP_NOEX.includes(m.cat)?'No exenta':m.cat?'Exenta':'Por ver':'Exenta',c:x.c,por:x.t,m};});
}
/* Tablas en PDF: páginas apaisadas con la cabecera repetida. cols: [{t, w (parte del ancho), al:'d'}] */
class ApPdfTabla{
  constructor(L,doc,fn,fb,pie){Object.assign(this,{L,doc,fn,fb,pie,W:841.92,H:595.32,mx:34,y:0,pg:null});}
  pag(){this.pg=this.doc.addPage([this.W,this.H]);this.y=this.H-38;}
  sitio(h){if(!this.pg||this.y-h<34){this.pag();return true;}return false;}
  tx(t,x,y,s,f,col){this.pg.drawText(apPdfTxt(t).replace(/\n/g,' '),{x,y,size:s,font:f||this.fn,color:col||this.L.rgb(.1,.1,.13)});}
  tit(t,s){s=s||13;this.sitio(s+60);this.y-=s+4;this.tx(t,this.mx,this.y,s,this.fb);this.y-=8;}
  par(t,s){s=s||9;apPdfLineas(t,this.fn,s,this.W-2*this.mx).forEach(l=>{this.sitio(s+4);this.y-=s+3.5;this.tx(l,this.mx,this.y,s);});this.y-=4;}
  tabla(cols,filas,o){
    o=o||{};const s=o.s||7.2,an=(o.w||1)*(this.W-2*this.mx),tw=cols.reduce((a,c)=>a+c.w,0),ws=cols.map(c=>c.w/tw*an),lh=s+2.2,g=this.L.rgb(.78,.8,.85);
    const cab=()=>{this.sitio(lh+20);this.y-=lh+5;this.pg.drawRectangle({x:this.mx,y:this.y-3.5,width:an,height:lh+5,color:this.L.rgb(.9,.92,.96)});let x=this.mx;
      cols.forEach((c,i)=>{const w=this.fb.widthOfTextAtSize(apPdfTxt(c.t),s);this.tx(c.t,c.al==='d'?x+ws[i]-w-3:x+3,this.y,s,this.fb);x+=ws[i];});this.y-=3.5;};
    cab();
    filas.forEach(f=>{
      const neg=f.neg,fo=neg?this.fb:this.fn,ls=(f.c||f).map((v,i)=>cols[i].al==='d'?[apPdfTxt(v)]:apPdfLineas(v,fo,s,ws[i]-6).slice(0,3)),h=Math.max(...ls.map(l=>l.length))*lh+3;
      if(this.y-h<34){this.pag();cab();}
      let x=this.mx;ls.forEach((l,i)=>{l.forEach((t,j)=>{const w=fo.widthOfTextAtSize(t,s);this.tx(t,cols[i].al==='d'?x+ws[i]-w-3:x+3,this.y-lh*(j+1)+1.5,s,fo,f.rojo&&/PENDIENTE|Falta/.test(t)?this.L.rgb(.75,.1,.1):null);});x+=ws[i];});
      this.y-=h;this.pg.drawLine({start:{x:this.mx,y:this.y},end:{x:this.mx+an,y:this.y},thickness:.4,color:g});
    });
    this.y-=10;
  }
  fin(){const ps=this.doc.getPages();ps.forEach((p,i)=>{const t=apPdfTxt(this.pie)+' · página '+(i+1)+' de '+ps.length;p.drawText(t,{x:this.mx,y:18,size:7,font:this.fn,color:this.L.rgb(.4,.4,.45)});});}
}
async function apExpPdf(y){
  const L=await apCargarPdfLib(),doc=await L.PDFDocument.create(),fn=await doc.embedFont(L.StandardFonts.Helvetica),fb=await doc.embedFont(L.StandardFonts.HelveticaBold);
  const org=apOrgDoc(),T=new ApPdfTabla(L,doc,fn,fb,org+(S.nif?' · NIF '+S.nif:'')+' · Ejercicio '+y+' · Preparado el '+FD(apHoy())),e=c=>N(c/100,2)+' €';
  const li=apLibro(y),d=apCierreDatos(y),st=apStats({y}),x=apCtl(y),ci=S.cierres[y];
  T.pag();T.tit(org+' · Cuentas del ejercicio '+y,16);
  T.par([S.hgc.nom||AP_ORG_LARGO,S.nif?'NIF '+S.nif:'',[S.dom,S.loc].filter(Boolean).join(', ')].filter(Boolean).join(' · ')+'.');
  T.par(ci?'Ejercicio cerrado el '+FD(ci.f)+'.':'Ejercicio sin cerrar: puede haber cambios.');
  T.tit('1. Resumen de cuentas');
  const man=S.movs.filter(m=>m.src==='mano'&&m.f.startsWith(y)).reduce((s,m)=>s+cents(m.imp),0),cu=d.ini==null?null:d.ini+d.ent-d.sal-man;
  T.tabla([{t:'Banco',w:5},{t:'Importe',w:2,al:'d'}],[['Saldo inicial',d.ini==null?'—':e(d.ini)],['+ Entradas',e(d.ent)],['- Salidas',e(d.sal)],...(man?[[man>0?'- Entradas en efectivo (apuntadas a mano)':'+ Salidas en efectivo (apuntadas a mano)',e(Math.abs(man))]]:[]),{c:['= Saldo final calculado',cu==null?'—':e(cu)],neg:true},['Saldo final según el banco',d.fin==null?'—':e(d.fin)],['Diferencia',cu==null?'—':e(cu-d.fin)]],{w:.45,s:8.5});
  const pa=(tipo,k)=>{const f=S.partidas.filter(p=>p.t===tipo&&st.par[p.id]).map(p=>[p.n,e(st.par[p.id].t)]);if(st.par[k])f.push(['Sin clasificar',e(st.par[k].t)]);return f;};
  T.tabla([{t:'Ingresos por partida',w:5},{t:'Importe',w:2,al:'d'}],[...pa('i','_i'),{c:['Total ingresos',e(st.i)],neg:true}],{w:.45,s:8.5});
  T.tabla([{t:'Gastos por partida',w:5},{t:'Importe',w:2,al:'d'}],[...pa('g','_g'),{c:['Total gastos',e(st.g)],neg:true},{c:[st.i-st.g<0?'Resultado (déficit)':'Resultado (superávit)',e(st.i-st.g)],neg:true}],{w:.45,s:8.5});
  const nx=li.filter(l=>l.ren==='No exenta'),tnx=nx.reduce((s,l)=>s+l.ent,0);
  T.par('Rentas exentas y no exentas (Impuesto sobre Sociedades): ingresos no exentos, '+e(tnx)+(nx.length?' ('+[...new Set(nx.map(l=>l.cat))].join(', ')+')':'')+'; el resto de los ingresos, exentos. Todos los gastos se consideran de la actividad exenta.');
  const just=x.tot?x.e.v/x.tot*100:100;T.par('Justificación de los gastos: '+N(just,1)+' % del importe con su justificante revisado; por revisar, '+e(x.e.a)+'; sin justificante, '+e(x.e.r)+'.');
  const inv=apFiscDe(y,'inv').nota;if(inv)T.par('Bienes de la asociación: '+inv.split('\n').join('; ')+'.');
  T.y-=34;T.sitio(20);T.tx('Tesorería'+(S.cargos.teso?': '+S.cargos.teso:''),T.mx+40,T.y,9);T.tx('Vº Bº Presidencia'+(S.cargos.pres?': '+S.cargos.pres:''),T.mx+400,T.y,9);
  T.pag();T.tit('2. Libro de ingresos y gastos de '+y);
  T.tabla([{t:'Nº',w:2.4},{t:'Fecha',w:4.6},{t:'Descripción',w:17},{t:'Tercero',w:11},{t:'NIF',w:5.4},{t:'Partida › concepto',w:14},{t:'Entra',w:5.6,al:'d'},{t:'Sale',w:5.6,al:'d'},{t:'Saldo',w:6,al:'d'},{t:'Justificante',w:9},{t:'Renta',w:4.8}],
    [...li.map(l=>({c:[l.n,FD(l.f),l.des,l.ter,l.nif,l.par+(l.cat?' › '+l.cat:''),l.ent?N(l.ent/100,2):'',l.sal?N(l.sal/100,2):'',l.saldo==null?'':N(l.saldo/100,2),l.jus,l.ren].map(String),rojo:l.c==='r'})),{c:['','','Total','','','',N(d.ent/100,2),N(d.sal/100,2),'','',''],neg:true}],{s:6.6});
  const ds=apExpDocs(y);T.pag();T.tit('3. Facturas y justificantes');
  T.tabla([{t:'Nº',w:3.4},{t:'Tipo',w:4},{t:'Fecha',w:4},{t:'Proveedor o persona',w:11},{t:'NIF',w:4.6},{t:'Nº de factura',w:6},{t:'Concepto',w:14},{t:'Total',w:4.6,al:'d'},{t:'Apunte del libro',w:6}],
    ds.length?ds.map(z=>[z.num,apDocTipoTxt(z),FD(z.f),z.emi||z.nom,z.nif||'',z.nfac||'',[z.con,z.nota].filter(Boolean).join(' · '),z.tot?N(z.tot/100,2):'',li.filter(l=>z.movs.includes(l.m.id)).map(l=>l.n).join(', ')||'sin pago']):[['','','','(ninguno)','','','','','']],{s:6.8});
  const u=cents(AP_UMBRAL_347),f7=ap347(y).filter(f=>f.tot>u&&!f.t.no);T.tit('4. Operaciones con terceros de más de 3.005,06 € (Modelo 347)');
  T.tabla([{t:'Clave',w:5},{t:'Tercero',w:14},{t:'NIF',w:5},{t:'1T',w:4,al:'d'},{t:'2T',w:4,al:'d'},{t:'3T',w:4,al:'d'},{t:'4T',w:4,al:'d'},{t:'Total',w:4.6,al:'d'}],f7.length?f7.map(f=>[f.cl==='A'?'A (compras)':'B (ventas)',f.t.n,f.t.nif||'FALTA',...f.q.map(q=>q?N(q/100,2):''),N(f.tot/100,2)]):[['','(nadie los supera)','','','','','','']],{s:7});
  const pe=x.l.map((z,i)=>({z,i})).filter(({z})=>z.c==='r'||z.c==='a');T.tit('5. Pendiente de resolver');
  if(pe.length)T.tabla([{t:'Apunte',w:3},{t:'Fecha',w:4},{t:'Descripción',w:18},{t:'Importe',w:5,al:'d'},{t:'Qué falta',w:22}],pe.map(({z,i})=>[String(i+1),FD(z.m.f),apDes(z.m),N(z.m.imp,2),z.t]),{s:7});else T.par('Nada: todos los pagos están justificados.');
  T.fin();doc.setTitle(apPdfTxt('Cuentas y libro '+y+' · '+org));doc.setAuthor(apPdfTxt(S.org||'APLO'));doc.setCreator('Contabilidad APLO');return doc.save();
}
function apDocTipoTxt(d){return d.hg?'Hoja de gastos':d.cl==='fac'?'Factura':'Justificante';}
/* Documentos del expediente: los de los pagos del año y los numerados en él que no tengan pago */
function apExpDocs(y){const ids=new Set(S.movs.filter(m=>m.f.startsWith(y)).map(m=>m.id));return S.docs.filter(d=>d.movs.some(i=>ids.has(i))||(!d.movs.some(apMov)&&apDocAnio(d)===y)).sort((a,b)=>a.num<b.num?-1:1);}
async function apExpXlsx(y){
  const X=await apCargarXlsx(),wb=X.utils.book_new(),fe=f=>{if(!f)return'';const[a,b,c]=f.split('-').map(Number);return{t:'n',v:Math.round((Date.UTC(a,b-1,c)-Date.UTC(1899,11,30))/864e5),z:'dd/mm/yyyy'};},eu=c=>c==null||c===''?'':{t:'n',v:c/100,z:'#,##0.00'};
  const hoja=(n,fs,ws)=>{const h=X.utils.aoa_to_sheet(fs);h['!cols']=ws.map(w=>({wch:w}));h['!autofilter']={ref:'A1:'+X.utils.encode_col(ws.length-1)+fs.length};X.utils.book_append_sheet(wb,h,n);};
  const li=apLibro(y),u=cents(AP_UMBRAL_347);
  hoja('Libro',[['Nº','Fecha','Descripción','Descripción del banco','Tercero','NIF','Partida','Concepto','Entra','Sale','Saldo','Justificante','Renta','Estado'],...li.map(l=>[l.n,fe(l.f),l.des,l.con,l.ter,l.nif,l.par,l.cat,l.ent?eu(l.ent):'',l.sal?eu(l.sal):'',eu(l.saldo),l.jus,l.ren,{v:'Justificado',a:'Revisar: '+l.por,r:l.por,n:l.por}[l.c]])],[5,11,40,40,28,12,26,30,11,11,12,18,10,36]);
  hoja('Documentos',[['Nº','Tipo','Fecha','Proveedor','NIF','Nº de factura','Concepto','Nota','Total','Apuntes del libro','Huella del archivo (SHA-256)'],...apExpDocs(y).map(d=>[d.num,apDocTipoTxt(d),fe(d.f),d.emi||'',d.nif||'',d.nfac||'',d.con||'',d.nota||'',d.tot?eu(d.tot):'',li.filter(l=>d.movs.includes(l.m.id)).map(l=>l.n).join(', '),d.h||''])],[10,14,11,30,12,16,40,24,11,12,66]);
  hoja('Modelo 347',[['Clave','Tercero','NIF','1T','2T','3T','4T','Total','¿Se declara?'],...ap347(y).map(f=>[f.cl,f.t.n,f.t.nif||'',...f.q.map(eu),eu(f.tot),f.t.no?'No'+(f.t.mot?': '+f.t.mot:''):f.tot>u?'Sí':'No llega'])],[7,34,13,11,11,11,11,12,22]);
  return new Uint8Array(X.write(wb,{type:'array',bookType:'xlsx'}));
}
function apLogCsv(){
  /* un texto que empieza por = + - @ Excel lo tomaría por una fórmula */
  const c=v=>{v=String(v==null?'':v);if(/^[=+\-@]/.test(v)&&!/^[+\-−]?[\d.,]+( €)?$/.test(v))v="'"+v;return'"'+v.replace(/"/g,'""')+'"';};
  return'\ufeff'+[['Cuándo','Quién','Qué','Cambio','Antes','Después'],...S.log.map(x=>[x.t,x.q,x.o,x.c==='alta'?'añadido':x.c==='baja'?'quitado':x.c,x.a,x.b])].map(f=>f.map(c).join(';')).join('\r\n');
}
async function apExpediente(y){
  toast('⏳ Preparando el expediente de '+y+'…',true,120000);
  const base='Expediente '+(S.org||'APLO')+' '+y+'/',ar=[],mal=[],u8=async b=>new Uint8Array(await b.arrayBuffer()),pon=(n,d)=>ar.push({nombre:base+n,datos:d});
  try{
    pon('1 Cuentas y libro '+y+'.pdf',new Uint8Array(await apExpPdf(y)));
    try{pon('2 Libro '+y+'.xlsx',await apExpXlsx(y));}catch(e){mal.push('el Excel ('+(e.message||e)+')');}
    const usados=new Set(),libre=n=>{let k=n,i=2;while(usados.has(k))k=n.replace(/(\.[a-z0-9]+)?$/i,' ('+(i++)+')$1');usados.add(k);return k;};
    for(const x of S.extr.filter(x=>x.y.includes(y))){const b=await apArchLeer(x);if(b)pon(libre('3 Extractos del banco/'+apNomArchivo(x.nom)),await u8(b));else mal.push('el extracto «'+x.nom+'»');}
    for(const d of apExpDocs(y)){const b=await apDocArchivo(d);if(b)pon(libre('4 Justificantes/'+apDocNombreZip(d).split('/').pop()),await u8(b));else mal.push('el archivo de '+d.num);}
    if(S.log.length)pon('Cambios.csv',new TextEncoder().encode(apLogCsv()));
  }catch(e){toast('⚠ No se ha podido preparar: '+(e.message||e),false,8000);return null;}
  const ok=await apDescargar(base.slice(0,-1)+'.zip',apZip(ar));
  document.getElementById('toast').hidden=true;
  const x=apCtl(y),ex=S.extr.some(z=>z.y.includes(y));
  if(ok)openModal(`<div class="mtitle">📦 Expediente de ${esc(y)}<button class="mclose" onclick="closeModal()" aria-label="Cerrar">✕</button></div>
    <div class="note ok">✓ Descargado «<b>${esc(base.slice(0,-1))}.zip</b>» con ${N(ar.length)} archivos.</div>
    ${mal.length?`<div class="note warn">⚠ Falta ${mal.map(esc).join(', ')}.</div>`:''}${ex?'':'<div class="note warn">⚠ No lleva el extracto del banco: añade su PDF en «Contabilidad mínima» y vuelve a descargarlo.</div>'}
    ${x.t.r+x.t.a?`<p class="mtext">Quedan <b>${N(x.t.r)}</b> pagos sin justificante y <b>${N(x.t.a)}</b> por revisar: van en la lista «Pendiente de resolver».</p>`:''}
    <p class="mtext" style="margin-top:8px">Guárdalo con el acta que aprobó las cuentas. Lleva datos personales: no lo envíes por canales abiertos.</p>
    <div class="factions"><button class="btn bp-btn" onclick="closeModal()">Hecho</button></div>`,'sm');
  return ar;
}
