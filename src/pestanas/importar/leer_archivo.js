/* IMPORTAR · LEER EL ARCHIVO: Excel (.xlsx / .xls, con SheetJS), PDF (con pdf.js), CSV o tabla HTML → filas de celdas
   El lector de Excel (SheetJS 0.18.5, el mismo que usa Portfolio Manager) se descarga solo cuando hace falta. */
const AP_XLSX_URL='https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';
let AP_XLSX_P=null;
function apCargarXlsx(){
  if(window.XLSX)return Promise.resolve(window.XLSX);
  if(AP_XLSX_P)return AP_XLSX_P;
  AP_XLSX_P=new Promise((res,rej)=>{
    const s=document.createElement('script');s.src=AP_XLSX_URL;
    s.onload=()=>window.XLSX?res(window.XLSX):rej(new Error('sin lector'));
    s.onerror=()=>{AP_XLSX_P=null;rej(new Error('sin conexión'));};
    document.head.appendChild(s);
  });
  return AP_XLSX_P;
}
async function apLeerArchivo(file){
  const buf=await file.arrayBuffer(),b=new Uint8Array(buf.slice(0,4));
  const zip=b[0]===0x50&&b[1]===0x4B,ole=b[0]===0xD0&&b[1]===0xCF;
  if(zip||ole){
    let X;
    try{X=await apCargarXlsx();}
    catch(e){throw new Error('Para leer archivos de Excel la app necesita conexión a internet (descarga el lector de Excel). Conéctate y vuelve a intentarlo, o descarga los movimientos en CSV.');}
    const wb=X.read(buf,{type:'array'});
    let best=null;
    wb.SheetNames.forEach(n=>{
      const filas=X.utils.sheet_to_json(wb.Sheets[n],{header:1,raw:true,defval:'',blankrows:true});
      const sc=(apCabecera(filas)?1e6:0)+filas.length;
      if(!best||sc>best.sc)best={n,filas,sc};
    });
    if(!best)throw new Error('El archivo no tiene ninguna hoja');
    return{filas:best.filas,hoja:best.n,tipo:zip?'Excel (.xlsx)':'Excel (.xls)',iban:apIban(best.filas.slice(0,15).map(r=>(r||[]).join(' ')).join(' '))};
  }
  const pdf=b[0]===0x25&&b[1]===0x50&&b[2]===0x44&&b[3]===0x46;   // «%PDF»
  if(pdf){
    const r=apPdfTabla(await apPdfPaginas(buf));
    if(!r.filas.length)throw new Error('No he encontrado una tabla de movimientos en el PDF (con columnas de fecha e importe). Si el banco permite descargarlos en Excel o CSV, prueba con ese archivo.');
    return{filas:r.filas,hoja:'',tipo:'PDF',iban:r.iban,titular:r.titular};
  }
  const txt=apTexto(buf);
  if(/^\s*</.test(txt))return{filas:apFilasHTML(txt),hoja:'',tipo:'Tabla HTML'};
  return{filas:apCSV(txt),hoja:'',tipo:'Texto (CSV)'};
}
function apTexto(buf){
  try{return new TextDecoder('utf-8',{fatal:true}).decode(buf).replace(/^﻿/,'');}
  catch(e){return new TextDecoder('windows-1252').decode(buf);}
}
function apFilasHTML(txt){
  const d=new DOMParser().parseFromString(txt,'text/html');
  return[...d.querySelectorAll('tr')].map(tr=>[...tr.children].map(td=>td.textContent.replace(/\s+/g,' ').trim()));
}
/* CSV con separador ; , o tabulador (se elige el que más aparece) y comillas */
function apCSV(txt){
  const muestra=txt.split(/\r?\n/).slice(0,30).join('\n');
  const cnt=ch=>muestra.split(ch).length-1;
  const sep=[';','\t',','].sort((a,b)=>cnt(b)-cnt(a))[0];
  const out=[];let row=[],cur='',q=false;
  for(let i=0;i<txt.length;i++){
    const ch=txt[i];
    if(q){if(ch==='"'){if(txt[i+1]==='"'){cur+='"';i++;}else q=false;}else cur+=ch;}
    else if(ch==='"')q=true;
    else if(ch===sep){row.push(cur);cur='';}
    else if(ch==='\n'||ch==='\r'){if(ch==='\r'&&txt[i+1]==='\n')i++;row.push(cur);out.push(row);row=[];cur='';}
    else cur+=ch;
  }
  if(cur||row.length){row.push(cur);out.push(row);}
  return out.map(r=>r.map(c=>c.trim()));
}
