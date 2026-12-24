/* COPIA COMPLETA: lo que descarga 💾 Guardar y lo que abre 📂 */
function apBackupPayload(){return{app:'contabilidad-aplo',ver:AP_VER,fecha:apAhora(),datos:S};}
function importData(file){
  if(!file)return;
  if(SRV.on&&(!SRV.listo||!SRV.edita)){toast('👁 Solo consulta: no puedes abrir una copia en esta sección',false);return;}
  const fr=new FileReader();
  fr.onload=()=>{
    let j;try{j=JSON.parse(fr.result);}catch(e){toast('Ese archivo no es una copia válida (no es JSON)',false);return;}
    const d=j&&j.app==='contabilidad-aplo'?j.datos:(j&&Array.isArray(j.movs)?j:null);
    if(!d||!Array.isArray(d.movs)){toast('Ese archivo no es una copia de Contabilidad APLO',false);return;}
    AP_LOG_SALTA='📂 Copia abierta: '+file.name+(j.fecha?' (guardada el '+j.fecha+')':'');S=apNorm(d);apMigraciones();stor();goTab(TAB);
    toast('📂 Copia cargada: '+N(S.movs.length)+' movimientos · si no era la buena, pulsa Deshacer',true);
  };
  fr.readAsText(file);
}
