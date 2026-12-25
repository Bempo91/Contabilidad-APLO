# Mapa del código

Generado con `python3 mapa.py`. Orden = orden de montaje (`src/orden.txt`).

| Archivo | Líneas | De qué trata | Funciones (primeras) |
|---|---:|---|---|
| `src/plantilla/1_cabecera.html` | 11 |  |  |
| `src/estilos/general.css` | 152 |  |  |
| `src/estilos/pestanas.css` | 331 |  |  |
| `src/plantilla/2_cuerpo.html` | 43 |  |  |
| `src/nucleo/formato.js` | 77 | FORMATO: números y fechas en es-ES («1.234,56 €», dd/mm/aaaa), textos seguros, avisos y ventanas | N, E, ES, EK, P, cents, r2, FD … (+13) |
| `src/nucleo/datos_iniciales.js` | 115 | DATOS INICIALES: partidas, conceptos y filtros de serie de APLO | datos: AP_PARTIDAS, AP_NO347, AP_CONCEPTOS, AP_PALABRAS_REV6, AP_PALABRAS_REV9, AP_REGLAS_SERIE |
| `src/nucleo/estado_y_guardado.js` | 345 | ESTADO Y GUARDADO: datos en localStorage, punto de restauración (Guardar / Deshacer) y archivo de copia | apNombreApp, apVerChip, apNuevo, apSyncTipos, apNorm, load, apMigraciones, apAnadirPalabras … (+15) |
| `src/nucleo/copia.js` | 16 | COPIA COMPLETA: lo que descarga 💾 Guardar y lo que abre 📂 | apBackupPayload, importData |
| `src/nucleo/filtros_motor.js` | 126 | MOTOR DE FILTROS: decide el concepto (y con él la partida) de cada movimiento | apReEsc, apOpciones, apCompila, apCumple, apDocsTexto, apTextos, apEncaja, apReglasActivas … (+5) |
| `src/nucleo/terceros.js` | 107 | TERCEROS (para el Modelo 347): con quién es cada movimiento. | apIbanFmt, apTerLbl, apTerceroAuto, apTerMapa, apTercero, apTercerosTodos, apFechasFactura, ap347 … (+4) |
| `src/nucleo/afiliados.js` | 87 | AFILIADOS: la lista de afiliados de la sección y la cuota de FELO (cuota federativa por afiliado). | apSocioNorm, apCuotasNorm, apSocio, apFinMes, apSocioActivo, apSocioEnMes, apSociosEn, apCuotaFelo … (+8) |
| `src/nucleo/lector_facturas.js` | 358 | LECTOR DE FACTURAS: saca de un PDF lo que hace falta para asociarlo a su pago y para el Modelo 347: | apNifValido, apCccIban, apCuentasEnTexto, apCuentaEnTexto, apNormCuentas, apCuentasPropias, apDocLeer, apDocLeerPdf … (+18) |
| `src/nucleo/documentos.js` | 324 | DOCUMENTOS (facturas y justificantes): dónde se guardan los PDF, qué se lee de ellos y cómo se empaquetan. | apDocTipo, apDocExt, apAssets, apIdbDocs, apIdb, apDocGuardarArchivo, apDocArchivo, apDocArchivoGuardado … (+22) |
| `src/nucleo/pdf_crear.js` | 163 | CREAR PDF en el navegador, con pdf-lib 1.17.1 (se carga solo al hacer falta, como pdf.js): la hoja de gastos c | apCargarPdfLib, apPdfTxt, apPdfLineas, apPdfCabe, apFotoJpg, apPdfAnexar, apPdfFirmaFija, apPdfFirmaCampos … (+2) |
| `src/nucleo/control.js` | 152 | CONTROL: que cada pago quede justificado y que lo ya presentado no cambie sin dejar rastro. Lo enseña ✅ Contro | apQuien, apLogPon, apLogDif, apLogComparar, apCerrado, apCierreHuella, apCtlGuardia, apCierreDatos … (+7) |
| `src/nucleo/expediente.js` | 109 | EXPEDIENTE DE UN AÑO: un ZIP con todo lo que hay que enseñar si Hacienda pregunta: | apLibro, apExpPdf, apDocTipoTxt, apExpDocs, apExpXlsx, apLogCsv, apExpediente |
| `src/nucleo/carpeta.js` | 208 | CARPETA DE LA TESORERÍA: una carpeta del ordenador o de Google Drive (con «Google Drive para ordenador», que l | apCarNavegadorNo, apCarEsBrave, apCarChrome, apCarPosible, apCarIdb, apCarGuardarH, apCarLeerH, apNomArchivo … (+24) |
| `src/nucleo/servidor_sql.js` | 186 | SERVIDOR (Supabase): el código que el usuario pega UNA vez en «SQL Editor» de su proyecto de Supabase (botón | datos: AP_SRV_SQL |
| `src/nucleo/servidor.js` | 501 | SERVIDOR: varias personas con la misma app (Supabase, gratis, en Europa). | apSrvPosible, apSrvCfg, apSrvCfgPon, apSrvActivo, apK, apSecNombre, apSrvHost, apSrvCodigo … (+67) |
| `src/nucleo/rutas.js` | 73 | RUTAS EN COCHE: buscar dos direcciones y saber cuántos kilómetros hay (hojas de gastos). | apKmPosible, apKmPedir, apKmCoord, apKmTitulo, apKmDeCarto, apKmDePhoton, apKmBuscar, apKmSitio … (+2) |
| `src/nucleo/navegacion.js` | 84 | NAVEGACIÓN: menú lateral, cambio de pestaña y utilidades comunes a las pestañas | renderNav, apTabVisible, goTab, apCat, apPar, apParDe, apCatLbl, apParLbl … (+7) |
| `src/nucleo/graficos.js` | 57 | GRÁFICO DE COLUMNAS: SVG dibujado a tamaño real (se redibuja al cambiar el ancho), con globo al pasar | apNice, apColumnas, apColumnasDibuja, apTipShow, apTipHide |
| `src/pestanas/resumen.js` | 311 | RESUMEN: las cuentas de la asociación por partida y concepto (ingresos, gastos y resultado), el estado de | apEnPer, apTipoMov, apClaves, apStats, apMesesEntre, apCuadre, apResumenFiltros, apPeriodoTxt … (+20) |
| `src/pestanas/movimientos.js` | 345 | MOVIMIENTOS: lista con buscador y filtros, cambio de concepto a mano, selección múltiple, crear un filtro a | goMovs, apMovsFiltrados, renderMovs, apMovsLista, apFiltroDe, apPropHTML, apPropFiltro, apPropAMano … (+33) |
| `src/pestanas/facturas.js` | 426 | FACTURAS: los PDF (o fotos) de facturas y justificantes, numerados por año («2026-001») y asociados a sus pago | renderFacturas, apDocsFiltrados, apMovCorto, apDocDatos, apDocPagado, apDocDescuadre, apDocDescuadreTxt, apFilaDoc … (+30) |
| `src/pestanas/hojas.js` | 398 | HOJAS DE GASTOS: se rellena en la app la «Hoja de justificación de gastos» de APLO, se le anexan los tickets y | apHgNorm, apHgRutaNorm, apHgRutaKm, apHgRutaTxt, apHgcNorm, apHg, apHgTot, apHgAvisos … (+48) |
| `src/pestanas/presupuesto.js` | 82 | PRESUPUESTO: lo que la asamblea aprueba para cada año, partida a partida (cuánto se espera ingresar y gastar), | apPresu, apHayPresu, apPresuTot, apAnioPasado, apTituloPresu, renderPresupuesto, apTablaPresu, apPresuSet … (+3) |
| `src/pestanas/modelo347.js` | 57 | MODELO 347: los terceros (proveedores, entidades…) con los que la asociación ha tenido más de 3.005,06 € de | apTitulo347, render347, apTabla347, apTexto347, apCopiar347 |
| `src/pestanas/afiliados.js` | 165 | AFILIADOS: la lista de afiliados de la sección (alta, baja y datos de contacto) y la cuota de FELO por afiliad | apPuedeCambiar, apAvisoSoloVer, apAfAnios, renderAfiliados, apAfListaHTML, apAfFiltrados, apAfTablaPintar, apSocioModal … (+11) |
| `src/pestanas/actas.js` | 271 | ACTAS: convocatorias, actas de asambleas y reuniones de la sección, sus acuerdos (con seguimiento) y el acta f | apActaNorm, apActa, apActaTit, apActaNum, apActasAnios, apAcuerdosPend, apOrgDoc, apFechaLarga … (+30) |
| `src/pestanas/fiscal.js` | 106 | FISCALIDAD: lo que hay que presentar cada año (calendario) y si toca o no el Impuesto de Sociedades. | apFiscAnios, apFiscDe, apFiscPon, apDiagIS, apFiscProfesionales, apFiscAlquiler, apFiscLista, renderFiscal … (+3) |
| `src/pestanas/control.js` | 102 | CONTROL: cómo está cada año de cara a una comprobación de Hacienda. Contabilidad mínima, semáforo de los pagos | renderControl, apLogHTML, apCtlMarca, apCtlBienes, apCtlNoLleva, apNjLista, apCtlNoLlevaOk, apCtlCerrar … (+4) |
| `src/pestanas/importar/leer_archivo.js` | 68 | IMPORTAR · LEER EL ARCHIVO: Excel (.xlsx / .xls, con SheetJS), PDF (con pdf.js), CSV o tabla HTML → filas de c | apCargarXlsx, apLeerArchivo, apTexto, apFilasHTML, apCSV |
| `src/pestanas/importar/extracto.js` | 124 | IMPORTAR · ENTENDER EL EXTRACTO (Caja Almendralejo, BBVA, Santander y cualquiera con columnas parecidas) | apCelTxt, apCabecera, apNumero, apHayImporte, apFecha, apParsear, apCronologico, apSaltos … (+4) |
| `src/pestanas/importar/pdf.js` | 215 | IMPORTAR · LEER UN PDF DE MOVIMIENTOS | apCargarPdf, apPdfPaginas, apPdfPegar, apPdfPartir, apPdfCampo, apPdfCabecera, apPdfEsFecha, apPdfEsImporte … (+3) |
| `src/pestanas/importar/pestana.js` | 169 | IMPORTAR · PESTAÑA: elegir el archivo, revisar la vista previa (columnas, repetidos, saldos, cuántos se | renderImportar, apImpArchivo, apImpProcesar, apImpMapa, apImpFilaCab, apImpPrev, apImportar, apLotesHTML … (+6) |
| `src/pestanas/filtros.js` | 103 | FILTROS: tus filtros (con prioridad, se pueden ordenar) y los de serie; ventana para crear / editar | renderFiltros, apTablaReglas, apReaplicar, apReglaOn, apReglaMover, apReglaModal, apReglaLeer, apReglaSimula … (+4) |
| `src/pestanas/ajustes.js` | 119 | AJUSTES: nombre de la asociación, partidas y conceptos (crear, renombrar, mover, ordenar, borrar) y datos | renderAjustes, apAjSet, apAjNif, apAjOrg, apParSet, apParMover, apParNueva, apParBorrar … (+6) |
| `src/nucleo/ejemplo.js` | 31 | DATOS DE EJEMPLO: unos meses inventados de la cuenta de una asociación, para probar la app sin datos reales. | apEjemploMovs, apCargarEjemplo, apQuitarEjemplo |
| `src/nucleo/arranque.js` | 16 | ARRANQUE: tema claro / oscuro, carga de datos y primera pestaña | isDark, initTheme, toggleTheme, updateThemeBtn, apInit |
| `src/plantilla/3_final.html` | 4 |  |  |
