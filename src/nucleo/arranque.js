/* ARRANQUE: tema claro / oscuro, carga de datos y primera pestaña */
function isDark(){const t=document.documentElement.dataset.theme;if(t==='dark')return true;if(t==='light')return false;return!(window.matchMedia&&window.matchMedia('(prefers-color-scheme:light)').matches);}
function initTheme(){try{const t=localStorage.getItem('ap_theme');if(t)document.documentElement.dataset.theme=t;}catch(e){}updateThemeBtn();}
function toggleTheme(){const n=isDark()?'light':'dark';document.documentElement.dataset.theme=n;try{localStorage.setItem('ap_theme',n);}catch(e){}updateThemeBtn();}
function updateThemeBtn(){const b=document.getElementById('theme-btn');if(b)b.textContent=isDark()?'☀️':'🌙';}
function apInit(){
  initTheme();
  document.getElementById('imp-file').addEventListener('change',e=>{importData(e.target.files[0]);e.target.value='';});
  if(apSrvActivo()){apSrvArrancar();return;}   // con servidor: primero entrar (src/nucleo/servidor.js)
  load();apVerChip();apInitSaved();updTs();
  goTab('resumen');
  apCarpetaIniciar();
  if(AP_NOVEDAD)setTimeout(()=>toast(AP_NOVEDAD,true,7000),300);
}
apInit();
