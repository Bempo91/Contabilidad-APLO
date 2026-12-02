# Mapa del código

Generado con `python3 mapa.py`. Orden = orden de montaje (`src/orden.txt`).

| Archivo | Líneas | De qué trata | Funciones (primeras) |
|---|---:|---|---|
| `src/plantilla/1_cabecera.html` | 11 |  |  |
| `src/estilos/general.css` | 152 |  |  |
| `src/estilos/pestanas.css` | 148 |  |  |
| `src/plantilla/2_cuerpo.html` | 42 |  |  |
| `src/nucleo/formato.js` | 73 | FORMATO: números y fechas en es-ES («1.234,56 €», dd/mm/aaaa), textos seguros, avisos y ventanas | N, E, ES, EK, P, cents, r2, FD … (+12) |
| `src/nucleo/datos_iniciales.js` | 103 | DATOS INICIALES: partidas, conceptos y filtros de serie de APLO | datos: AP_PARTIDAS, AP_CONCEPTOS, AP_REGLAS_SERIE |
| `src/nucleo/estado_y_guardado.js` | 213 | ESTADO Y GUARDADO: datos en localStorage, punto de restauración (Guardar / Deshacer) y archivo de copia | apVerChip, apNuevo, apSyncTipos, apNorm, load, apMigraciones, apState, stor … (+13) |
| `src/nucleo/copia.js` | 15 | COPIA COMPLETA: lo que descarga 💾 Guardar y lo que abre 📂 | apBackupPayload, importData |
| `src/nucleo/filtros_motor.js` | 91 | MOTOR DE FILTROS: decide el concepto (y con él la partida) de cada movimiento | apReEsc, apOpciones, apCompila, apCumple, apTextos, apEncaja, apReglasActivas, apClasifica … (+3) |
| `src/nucleo/navegacion.js` | 63 | NAVEGACIÓN: menú lateral, cambio de pestaña y utilidades comunes a las pestañas | renderNav, goTab, apCat, apPar, apParDe, apCatLbl, apParLbl, apCatOpts … (+4) |
| `src/nucleo/graficos.js` | 57 | GRÁFICO DE COLUMNAS: SVG dibujado a tamaño real (se redibuja al cambiar el ancho), con globo al pasar | apNice, apColumnas, apColumnasDibuja, apTipShow, apTipHide |
| `src/pestanas/resumen.js` | 278 | RESUMEN: las cuentas de la asociación por partida y concepto (ingresos, gastos y resultado), el estado de | apEnPer, apTipoMov, apClaves, apStats, apMesesEntre, apCuadre, apResumenFiltros, apPeriodoTxt … (+17) |
| `src/pestanas/movimientos.js` | 185 | MOVIMIENTOS: lista con buscador y filtros, cambio de concepto a mano, selección múltiple, crear un filtro a | goMovs, apMovsFiltrados, renderMovs, apMovsLista, apFiltroDe, apFilaMov, apMov, apSetCat … (+14) |
| `src/pestanas/importar/leer_archivo.js` | 68 | IMPORTAR · LEER EL ARCHIVO: Excel (.xlsx / .xls, con SheetJS), PDF (con pdf.js), CSV o tabla HTML → filas de c | apCargarXlsx, apLeerArchivo, apTexto, apFilasHTML, apCSV |
| `src/pestanas/importar/extracto.js` | 124 | IMPORTAR · ENTENDER EL EXTRACTO (Caja Almendralejo, BBVA, Santander y cualquiera con columnas parecidas) | apCelTxt, apCabecera, apNumero, apHayImporte, apFecha, apParsear, apCronologico, apSaltos … (+4) |
| `src/pestanas/importar/pdf.js` | 215 | IMPORTAR · LEER UN PDF DE MOVIMIENTOS | apCargarPdf, apPdfPaginas, apPdfPegar, apPdfPartir, apPdfCampo, apPdfCabecera, apPdfEsFecha, apPdfEsImporte … (+3) |
| `src/pestanas/importar/pestana.js` | 165 | IMPORTAR · PESTAÑA: elegir el archivo, revisar la vista previa (columnas, repetidos, saldos, cuántos se | renderImportar, apImpArchivo, apImpProcesar, apImpMapa, apImpFilaCab, apImpPrev, apImportar, apLotesHTML … (+6) |
| `src/pestanas/filtros.js` | 103 | FILTROS: tus filtros (con prioridad, se pueden ordenar) y los de serie; ventana para crear / editar | renderFiltros, apTablaReglas, apReaplicar, apReglaOn, apReglaMover, apReglaModal, apReglaLeer, apReglaSimula … (+4) |
| `src/pestanas/ajustes.js` | 99 | AJUSTES: nombre de la asociación, partidas y conceptos (crear, renombrar, mover, ordenar, borrar) y datos | renderAjustes, apAjOrg, apParSet, apParMover, apParNueva, apParBorrar, apCatSet, apCatNueva … (+4) |
| `src/nucleo/ejemplo.js` | 31 | DATOS DE EJEMPLO: unos meses inventados de la cuenta de una asociación, para probar la app sin datos reales. | apEjemploMovs, apCargarEjemplo, apQuitarEjemplo |
| `src/nucleo/arranque.js` | 13 | ARRANQUE: tema claro / oscuro, carga de datos y primera pestaña | isDark, initTheme, toggleTheme, updateThemeBtn, apInit |
| `src/plantilla/3_final.html` | 4 |  |  |
