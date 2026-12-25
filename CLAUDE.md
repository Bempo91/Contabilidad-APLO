# Contabilidad APLO · instrucciones para Claude

App para llevar la **tesorería de APLO** (asociación profesional / sindicato del personal con licencia de operación
de centrales nucleares) a partir de los movimientos de su cuenta en **Caja Almendralejo**. Cada movimiento se
clasifica en una **partida** (Cuotas de afiliados, Viajes y representación, Federación (FELO)…) y, dentro de ella,
en un **concepto**. Es **un único archivo HTML** (HTML + CSS + JavaScript, sin servidor) que se abre en el navegador
y guarda los datos en `localStorage`. El código está dividido en piezas en `src/` y `build.py` las junta en
`dist/contabilidad_aplo.html`, que es la app que usa el usuario. Está hecha con el mismo sistema que sus otras
apps (Portfolio Manager y Gastos de Casa): de ahí sale casi todo el código.

## ⚠ El repositorio es PÚBLICO

Nunca subas a GitHub datos reales: extractos, IBAN, nombres de afiliados o de miembros de la junta, cifras de la
cuenta, copias de seguridad (`contabilidad_aplo_datos.json`). Todo eso va en `pruebas/privado/` (está en
`.gitignore`). En `src/` solo van nombres de empresas y comercios (filtros de serie); los filtros con IBAN o
nombres de personas los crea el usuario dentro de la app y se quedan en su navegador y en su copia. Las pruebas
comprueban que la app montada no lleva el IBAN ni la dirección de la cuenta real. Si el usuario lo pide, se le puede
recomendar hacer el repositorio privado (GitHub → Settings → Danger Zone → Change visibility).

## El usuario

- Habla español y es **neófito en programación**: explicaciones sencillas, sin jerga, con analogías si ayudan.
  Le interesan las finanzas y la libertad financiera. Lleva la tesorería de la asociación.
- Toda la interfaz está en español (formato es-ES: «1.234,56 €», fechas dd/mm/aaaa).
- Valora la precisión: las cifras deben cuadrar con los extractos del banco. Si un dato parece incoherente, se
  señala; no se «arregla» en silencio.

## Qué hace

1. **Importar** el extracto del banco. Sobre todo el **«Extracto de movimientos» en PDF de Caja Almendralejo**
   (columnas Fecha · Concepto · Valoración · Debe / Haber · Saldo; el concepto en una o dos líneas, la segunda dice
   a quién va o de quién viene el dinero, a menudo con su IBAN). También Excel, CSV o PDF de otros bancos con
   columnas parecidas (BBVA, Santander, Trade Republic…: el lector viene de Gastos de Casa). La cabecera se busca por
   nombre. Los repetidos no se duplican (clave fecha + importe + saldo + descripción + nº de repetición) y se
   comprueba que el saldo encaja movimiento a movimiento.
   - **PDF** (`src/pestanas/importar/pdf.js`, con pdf.js 3.11.174 de cdnjs): rehace la tabla por posiciones. En Caja
     Almendralejo los títulos van centrados y la descripción empieza antes que su título «Concepto»: el texto que
     queda a la derecha de las fechas pasa a la columna siguiente, y el que cae encima del título de una sola
     columna va a esa columna.
   - **Notas escritas a mano sobre el PDF** (anotaciones FreeText): la tesorería anterior anotó los extractos de
     2022-2024 («Jamones 2023», «Calendarios 2024», «Cuotas FELO 2021/2», «Corona…», «Reunión FELO…», «Hojas de
     gastos…»). pdf.js las da aparte (`getAnnotations`); cada nota se copia en todas las filas que tapa su recuadro
     (si tapa pagos e ingresos, solo en los pagos) y llega como observaciones (`m.obs`). Si un movimiento ya estaba
     importado sin nota, al importar el PDF anotado se le añade la nota («✅ Añadir N notas») y se vuelve a clasificar.
   - Varias cuentas: cada movimiento lleva `cta` (nombre propuesto con el banco del IBAN y sus últimos dígitos). Las
     cuentas salen solo de lo importado (lo añadido a mano no es ninguna cuenta).
2. **Clasificar** cada movimiento en un **concepto** con **filtros** (palabras → concepto). Primero los del usuario
   (en su orden), después los de serie. Lo puesto a mano (`man=1`) nunca lo cambia un filtro. Un filtro tiene
   opciones separadas por comas; cada opción pide todas sus palabras sueltas, en cualquier orden y sin contar
   artículos ni preposiciones. Para las transferencias lo útil es el **IBAN** de quien cobra: 🪄 lo propone solo, y
   un IBAN escrito con espacios se junta. Motor: `src/nucleo/filtros_motor.js`.
3. **Resumen**: ingresos y gastos por partida con el desglose de cada concepto (o «Solo partidas»), resultado
   (superávit / déficit), **estado de cuentas** (saldo inicial + ingresos − gastos ± internos − apuntes a mano =
   saldo final, comparado con el del banco), gastos mes a mes, año a año (con el saldo a fin de año y cada partida
   por año) y detalle mes a mes por partida. Botón 🖨️ Imprimir (CSS `@media print`) para la asamblea; en el visor
   de artefactos, que no deja imprimir, descarga el resumen como una página lista para imprimir (`apHtmlImprimir`,
   con la capacidad `downloads`, la misma que usa 💾 Guardar).
4. **Extraordinarios** (⚡, campo `ext`): suman en todos los totales y en el resultado, pero no en las medias al
   mes, en el gráfico mes a mes ni en la comparación entre años.
   **Descripción y notas** (rev7, `src/pestanas/movimientos.js`): la columna «Descripción» enseña `apDes(m)` = la que
   escribe el usuario (`m.des`, pulsando sobre ella en la fila o en ✏️) o, si no hay, la del banco (`m.con`, que nunca
   se cambia: sirve para los repetidos y el 347; se ve debajo con 🏦). Vacía o igual a la del banco = sin `des`. Los
   filtros leen también `des` (en «todo»): al cambiarla, el movimiento se vuelve a clasificar si no está puesto a mano.
   La columna «Notas» enseña la del extracto (🖍️ `m.obs`, la escrita sobre el PDF, `apObsUtil`) y la del usuario
   (📝 `m.nota`, que se escribe pulsando en la celda; los filtros no la leen). En la fila: Intro guarda, Esc deshace.
   **La misma descripción para los demás** (rev10, `apDesOtrosPreguntar`): al cambiar la descripción (en la fila o en ✏️),
   si el filtro de ese movimiento (`apFiltroDelMov`: el que lo clasificó o, si está a mano, el primero que encaja) clasifica
   otros, pregunta si se les pone también (o, si se vació, si vuelven a la del banco). Solo salen los que cambiarían;
   marcados los que tenían la del banco o la misma que este, sin marcar los que tienen una propia distinta. «Solo este» o
   «Cambiar N más»; luego se vuelven a clasificar (`apPonerDes` pone la descripción a uno).
   **💡 Propuestas aprendidas** (rev8, `apPropuestas` en `filtros_motor.js`, se ven en Movimientos): para lo sin
   clasificar, mira a quién va (`apTerceroAuto`: IBAN o comercio, y el signo) y cómo se clasificó lo demás de ese mismo
   tercero (a mano, filtros, facturas o las notas del PDF). Así las notas de 2022-2024 sirven para 2025 en adelante. Si
   siempre fue igual → «🪄 Crear el filtro» (ventana del filtro, con su vista previa); si fue de varias cosas → «✋ Ponerlos
   ahí» solo para los pendientes (un filtro cambiaría los otros). «No» las oculta en esa sesión (`AP_PROP_NO`).
5. **🎯 Presupuesto** (`src/pestanas/presupuesto.js`): lo que aprueba la asamblea para cada año, por partida
   (`S.presu = {'2026': {idPartida: euros}}`), comparado con lo real: ejecutado, lo que queda y una barra con una
   rayita en la parte del año que ha pasado (dorado si un gasto va por delante; rojo si se pasa). «📋 Copiar el de
   AAAA» y «✨ Rellenar con lo real de AAAA» (redondeado a 10 €). Viendo un año entero con presupuesto, el Resumen
   añade las columnas «Presupuesto» y «Ejecutado» en las filas de partida y lo dice en las tarjetas.
6. **🧾 Modelo 347** (`src/nucleo/terceros.js` + `src/pestanas/modelo347.js`): por año, lo pagado (clave A) y lo
   cobrado (clave B) a cada tercero, por trimestres; marca a quien pasa de **3.005,06 €** (`AP_UMBRAL_347`). El banco
   no da el NIF: cada movimiento tiene un identificador automático (`apTerceroAuto`: el IBAN si lo trae, o el nombre
   que da el banco sin «ADEUDO DIRECTO SEPA», «TARJETA DBTO SERVIRED … COMPRA», etc.; comisiones e intereses → «el
   banco»). Las fichas `S.terceros = [{id,n,nif,claves,no,mot}]` le ponen nombre y NIF, juntan varios
   identificadores en un tercero y marcan los que no se declaran. Cada partida tiene `n347` (1 = no cuenta; de
   entrada no cuentan cuotas, subvenciones y donativos, impuestos e internos: `AP_NO347`), editable en Ajustes.
   «📋 Copiar la lista para la gestoría» (texto con tabuladores). En Movimientos, `MF.ter` filtra por tercero.
   Qué va o no en el 347 lo decide la gestoría: la app solo hace la cuenta.
7. **📎 Facturas** (`src/nucleo/documentos.js` + `src/pestanas/facturas.js`): PDF o fotos de facturas y
   justificantes, numerados por año («2026-001», por la fecha de la factura leída en el PDF o la del pago; si en ✏️ la
   fecha pasa a otro año y el nº no se ha tocado, toma el siguiente de ese año) y asociados
   a uno o varios pagos (`S.docs[].movs`). El mismo archivo (misma huella SHA-256) no se guarda dos veces.
   - **Lector de facturas** (`src/nucleo/lector_facturas.js`, rev6): pdf.js da el texto con posiciones → filas y trozos
     (columnas); se sacan tipo (`cl`: `fac` factura · `jus` justificante), proveedor (`emi`; en un justificante, el
     beneficiario), su NIF (`nif`, comprobado con su letra o dígito de control: `apNifValido`; un DNI sin el 0 se
     completa), fecha (`f`, también «27 de octubre de 2026»), nº (`nfac`), total (`tot`, céntimos; «4000.00 €» con
     punto también), IBAN donde se paga (`iban`) y concepto (`con`). El NIF de la asociación (`S.nif`, en Ajustes) no
     es el del proveedor: si está vacío, se apunta solo con el que va junto al nombre de la asociación. `lei` = versión
     del lector (`AP_LEI`): las leídas con una anterior se vuelven a leer con «🔎 Leerlas ahora».
   - **Hojas de gastos** (rev8, `hg`=1, `AP_LEI` 7): «HOJA DE (JUSTIFICACIÓN DE) GASTOS», «NOTA/LIQUIDACIÓN DE GASTOS»… Son
     justificantes (`cl` `jus`, no van al 347); `emi` = quien la firma («D.:», «Nombre:»…, que puede ir en otra casilla),
     `con` = «Hoja de gastos · <Objeto del gasto / Motivo>» (así la lee el filtro de serie s26 → Hojas de gastos de viaje).
     No traen cuenta: se asocian solas si hay UN ÚNICO pago con ese total desde la fecha de la hoja y en 120 días
     (`apDocSeguro`, razón «el único pago con ese importe»). Al asociarla, la ficha del 347 de esa cuenta toma el nombre de
     quien firma (si no tenía), y con eso su próxima hoja también encaja por la cuenta (`apDocCandidatos`: ficha por NIF
     o, sin NIF, por nombre).
   - **Escaneos y fotos** (rev11, `AP_LEI` 8, `apDocLeer`): un PDF casi sin texto (menos de 30 letras, o sin ningún
     importe y menos de 300: a veces solo trae el texto de la firma digital) o una foto se lee con **OCR** (Tesseract.js
     5.1.1 y el idioma español, de cdn.jsdelivr.net, cargados solo al hacer falta; `apOcrCargar`, `apOcrTrabajador`,
     `apDocOcr`): cada página a 300 ppp, palabras → trozos con posición, y luego el mismo `apDocAnalizar`. El documento
     guarda `esc` (era un escaneo) y `ocr` (se pudo leer). **Dentro de claude.ai no funciona** (el visor no deja cargar
     nada de otros sitios): `AP_OCR_NO` guarda el motivo, el documento queda con `lei` 0 y sin datos, y la app pide
     escribirlos en ✏️. No vuelve a salir «por leer» en esa sesión ni si ya tiene datos escritos a mano (`d.man`, que
     pone 💾 Guardar de ✏️): `apDocsPorLeer`. Al releer las revisadas a mano solo se rellena lo vacío. Una hoja de gastos se
     reconoce también por sus casillas (DESGLOSE DE GASTOS, TOTAL GASTOS, OBJETO DEL VIAJE, LOCOMOCIÓN…; a menudo el
     título queda tapado por el tique grapado). Quien firma: primero «D.:», «Don», «Solicitante»…; «Nombre» después y
     nunca «Nombre cliente» (el del tique). Las pruebas sirven los archivos de Tesseract desde
     `pruebas/librerias/node_modules` y hacen un escaneo inventado (una foto de la página metida en un PDF).
   - **Casar con el pago** (`apDocCandidatos`): mismo total, misma cuenta (un número de cuenta de 20 dígitos sin IBAN,
     como «TRANSFERENCIA INT / A 3001…», cuenta como su IBAN: `apCccIban`, `apCuentasEnTexto`), mismo NIF (ficha del
     tercero), mismo nombre (sin palabras genéricas como HOTEL o RESTAURANTE) y cercanía de fechas. Si uno encaja
     seguro (`apDocSeguro`: mismo total + cuenta, NIF o nombre, ≤120 días, sin otro igual) se asocia solo al añadirla;
     si no, se propone (💡).
     Rev11: otro importe del PDF (una línea) solo cuenta a ≤120 días; **tema** (+30): una palabra del concepto o de la
     nota de la factura (≥5 letras, sin HOJA, GASTOS…: `AP_DOC_TEMA_NO`) en la nota o la descripción del pago
     («Asamblea + …»); **parte** (+15): un cargo MAYOR, de la misma persona o del mismo tema, de 3 días antes a 60
     después (puede reembolsar varias hojas a la vez).
   - **Mientras se escribe** (rev11, `DOC_BORR`, `apDocFormLeer`, `apDocBorrador`, `apDocFormCambia`): en ✏️, al
     escribir el total, la fecha, el proveedor, el NIF o la nota, la lista de pagos propuestos (`#dc-cand`) se rehace con
     lo escrito sin guardar; «Asociar» no pierde lo escrito.
   - **Pagos cercanos** (rev13, `AP_DOC_CERCA` = 9, `apDocCandHTML`): en ✏️, debajo de los 💡 propuestos (solo los que
     encajan por importe, cuenta, NIF, nombre o tema), los 9 pagos (cargos) más cercanos a la fecha de la factura, por
     orden de fecha, con una línea en el día de la factura (`apDocMarcaFecha`), «N días antes/después» y «📎 ya tiene
     otra factura». Los ingresos, con el buscador.
   - **Varias facturas en un pago** (rev11): `apDocDescuadre` mira el grupo (los documentos que comparten pago cuadran
     si entre todos suman lo pagado; `apDocDescuadreTxt`). Al añadir varias a la vez sin pago, `apDocsJuntas` las junta
     por NIF (o IBAN) y, si entre todas suman UN pago (mismo total y cuenta, NIF o nombre, ≤120 días, libre), las asocia.
     El 📎 de un pago abre siempre `apDocVerVarios`: sus documentos, lo que suman frente al pago y «📎 Adjuntar otra».
   - **🗑 Eliminar** (rev11, `apDocBorrar`): en cada fila y en ✏️, con confirmación (dice qué pagos se quedan sin ella).
     Es lo mismo que «Quitar» (ver abajo): ↩️ Deshacer la recupera.
   - **Al asociarla** (`apDocTrasAsociar`): el proveedor y su NIF se apuntan en la ficha del tercero del 347
     (`apDocA347`: nunca cambia un nombre o NIF ya puestos, avisa si no coinciden; si otra ficha ya tiene ese NIF, junta
     el pago con ella) y el pago se vuelve a clasificar leyendo también la factura (`apTextos`: proveedor, concepto y
     nota de sus documentos van en «todo»). En el 347, un pago con factura cuenta por la fecha de la factura.
   - Al añadir: resumen de lo leído, el pago, el 347, el concepto y dónde ha quedado en la carpeta (o el botón para
     elegir la carpeta de la app). Desde un pago (📎 en Movimientos) sale en una ventana. 👁 dibuja el PDF con pdf.js dentro de la
   app (el visor de artefactos no deja abrir PDF). En Movimientos: botón 📎 en cada pago, filtro «📎 Pagos sin
   justificante» (`apNecesitaJust`: cargos de partidas de gasto salvo «Gastos bancarios», y no marcados `m.nj`) y,
   en ✏️, «Este pago no lleva justificante».
   - **Dónde va el archivo** (nunca dentro de `S` ni de la copia 💾): en claude.ai, en el almacén del artefacto
     (capacidad `assets`, `d.a` = id, se lee con `fetch('/_blob/'+id)`); abriendo el HTML suelto o si eso falla, en
     el IndexedDB `ap_docs` del navegador (`d.loc=1`).
   - **📦 ZIP** (escrito y leído por la propia app, sin comprimir): «AAAA/AAAA-NNN Tercero importe.pdf» y
     `facturas_aplo.json` (id, nº, archivo), que sirve para devolver cada archivo a su factura con «📂 Recuperar de un
     ZIP» (también lee ZIP comprimidos si el navegador tiene `DecompressionStream`).
   - **📁 Carpeta de la tesorería** (`src/nucleo/carpeta.js`): una carpeta del ordenador o de Google Drive (con «Google
     Drive para ordenador», que la muestra como una unidad más; el usuario prefiere Google Drive, no OneDrive) que el usuario
     elige con «📁 Elegir la carpeta de la tesorería» (Ajustes o Facturas). Solo con Chrome o Edge y la app abierta
     como archivo desde el ordenador (`showDirectoryPicker`; dentro de claude.ai no se puede). La app guarda allí
     `contabilidad_aplo_datos.json` (💾 Guardar) y cada factura en `Facturas/AAAA/Partida/AAAA-NNN Tercero importe.pdf`
     (`S.carOrden`: `'ap'` año y partida, `'a'` solo año; el ZIP usa el mismo orden, `apDocNombreZip`). El año de la
     carpeta es el del nº de la factura (`apDocAnio`: el de su fecha, aunque se pague al año siguiente); el importe, el
     del pago (sin pago, el total de la factura). Al adjuntar, `apDocsSubir` la guarda en la carpeta al momento (si está
     desconectada intenta pedir permiso; si el navegador no deja, «🔌 Conectar y guardarla») y el aviso `.doc-car`
     (`apDocCarTexto`, se refresca con `apDocCarRellenar` al terminar de ordenar) dice la ruta solo cuando ya está
     escrita (`AP_CAR.en`: nº → ruta). Cada archivo se
     reconoce por el nº al principio del nombre (y su huella): `apCarpetaOrdenar` (se lanza sola tras cada cambio, desde
     `stor()`) copia lo que falta, mueve lo que cambió de pago o partida, pasa a `Facturas/Quitadas` lo que ya no está en
     la lista y quita las subcarpetas vacías; nunca borra nada que no haya movido. El navegador guarda también su copia
     (IndexedDB) y la carpeta es el último recurso para leer (`apDocArchivo`). El acceso se recuerda (IndexedDB
     `ap_carpeta`) pero el navegador pide permiso en cada sesión: aviso «Conectar» arriba (`apBannerCarpeta`). Si la
     copia de datos de la carpeta es más nueva que el último guardado de este navegador (otro ordenador con Drive),
     ofrece abrirla. Las pruebas la simulan con el almacén privado del navegador (OPFS), sirviendo la app por http.
   - Nunca se borra un archivo guardado sin que el usuario lo pida: «Quitar» / 🗑 Eliminar solo saca la factura de la lista (así
     ↩️ Deshacer funciona) y «🧹 Liberar espacio» borra los archivos del navegador que ya no son de ninguna factura
     y, de claude.ai, solo los de facturas quitadas en ese mismo navegador (`ap_docs_quitados`), porque en otro
     ordenador puede haber otra lista.
8. **🌐 Varias personas (servidor)** (rev15, `src/nucleo/servidor.js` + `src/nucleo/servidor_sql.js`): opcional. APLO tiene
   dos **secciones** sindicales, Almaraz y Trillo (`AP_SECCIONES`); el usuario es tesorero de Almaraz y consolida la
   tesorería general. Con servidor, la app se guarda en **Supabase** (gratis, proyecto en Frankfurt: la afiliación
   sindical es dato especialmente protegido del RGPD, art. 9, y nunca va a GitHub).
   - **Servidor**: `AP_SRV_SQL` es el código que el usuario pega en «SQL Editor» de Supabase (se puede pegar otra vez sin
     romper nada: si lo cambias, que siga siendo así, y dile al usuario que lo vuelva a pegar). Tablas `miembros` (una
     fila por usuario: `admin`, `ve[]`, `edita[]`; el primer usuario es admin; un usuario nuevo entra sin nada), `datos`
     (una fila por sección con todo su `S` en jsonb y `version`) e `historial` (copia anterior, como mucho una cada 30
     min, las 100 últimas). Se guarda con `guardar(sección, datos, versión)`: si la versión no es la última → error
     «conflicto». Row Level Security en todo (`puede(sección, escribir)`) y en el almacén `facturas` (carpeta = sección):
     lo que no le toca a alguien, el servidor ni se lo da.
   - **Papeles** (`AP_PAPELES`, ⚙️ Ajustes › Personas, solo admin, generados de `AP_SECCIONES`): Tesorería general
     (admin), Tesorería de X (`t_x`: ve y cambia X), Secretaría de X (`s_x`: ve X y `edita` `['x:actas','x:socios']`),
     Secretaría general (`secre`: las partes de las dos), Presidencia / junta (consulta), Sin acceso.
   - **Partes** (rev16, `AP_SRV_PARTES`): quien no cambia la sección entera pero tiene `x:actas` / `x:socios` en `edita`
     (`SRV.partes`, `apSrvSube()`) sube solo esas claves de `S` con `guardar_parte(sección, parte, valor, versión)`
     (SECURITY DEFINER, `puede_parte`, `jsonb_set`, también con versión → «conflicto»). Lo demás que cambie no se sube
     (aviso una vez). Las actas firmadas van a `facturas/<sección>/actas/<huella>.<ext>` (`apSrvSubirRuta`; política de
     Storage con `(storage.foldername(name))[2]='actas'`). La primera vez que alguien que cambia la sección entera la abre
     sin fila en el servidor, se crea (así la secretaría tiene dónde guardar).
   - **Juntar** (rev16, `apSrvJuntar`): `SRV.base` = lo que hay en el servidor en `SRV.ver` (`apSrvPlano`). En un
     conflicto se mira qué claves de `S` ha cambiado cada uno respecto a `base`; si no tocan la misma, se juntan solas y
     se vuelve a subir (`nid` = el mayor, `mig` se suman). La tesorería solo junta sola si uno de los dos ha cambiado
     únicamente partes sueltas (`AP_SRV_SUELTAS`: actas, socios, fisc); si no, la ventana de siempre. ⚙️ Ajustes avisa a
     la tesorería general si el servidor tiene el código de una revisión anterior (`apSrvSqlAlDia`).
   - **Cliente**: config `ap_srv` `{url,key,off}` (se pasa a otros con el código `aplo1:`+base64, `apSrvCodigo`), sesión
     `ap_srv_ses` (GoTrue: `/auth/v1/token`, `/signup`), sección abierta `ap_srv_sec`. Con servidor, las claves del navegador
     llevan la sección (`apK(k)` → `'ap_d1@trillo'`, también `ap_saved`, `ap_ts`…); `ap_pend@sección` = hay cambios sin
     subir (con la versión de la que partían) y `ap_ver@sección`. Cada `stor()` → `apSrvTrasCambio` → se sube a los 1,2 s
     (`apSrvPronto`/`apSrvSubirYa`); conflicto → ventana «Cargar los suyos» / «Subir los míos encima»; sin conexión espera
     y lo reintenta; al volver a la pestaña mira si alguien guardó (`apSrvMirar`). Quien solo consulta puede tocar pero no
     se sube nada (aviso y etiqueta «👁 Solo consulta»). Las facturas van a `facturas/<sección>/<huella>.<ext>` (`d.srv`;
     también se guarda copia en IndexedDB); la carpeta del ordenador no se usa con servidor. «⬆️ Subirlos» lleva a la
     sección lo que había en el navegador sin servidor (`apSrvSubirLocal`; `ap_srv_subido`). «Usar sin servidor»
     (`apSrvApagar`) vuelve a lo de siempre. **Dentro de claude.ai no funciona** (`apSrvPosible`: el visor no deja conectar
     con otros sitios): hay que abrir el archivo desde el ordenador.
   - **Pruebas**: `pruebas/servidor_prueba.js` imita Supabase en local (PostgreSQL de `/usr/lib/postgresql`, que como root
     se arranca con el usuario `nobody`, en `pruebas/tmp/pg`; PostgREST en `pruebas/librerias/bin/`, se descarga solo; y
     una pasarela en Node que hace de Auth y Storage) con `pruebas/supabase_simulado.sql`. Si no hay PostgreSQL, se omiten.
   - **Próximas fases** pedidas por el usuario: consolidado de las cuentas de Almaraz + Trillo (el censo ya se suma:
     «🏛️ APLO entero» en Afiliados).
9. **👥 Afiliados** (rev16; simplificada en rev17, `src/nucleo/afiliados.js` + `src/pestanas/afiliados.js`): **solo la lista**
   de afiliados `S.socios` `[{id,n,dni,num,alta,baja,email,tel,obs}]` (`apSocioNorm`; ids con `apIdUnico`, que no chocan
   aunque la secretaría cree a la vez) y la cuota de FELO `S.cuotas` `{felo:[{desde:'aaaa',imp}],fcuenta:'ini'|'fin'|'med'}`.
   **No se guarda cuánto aporta cada afiliado ni cómo paga** (decisión del usuario, rev17): la cuota es la misma en Almaraz y
   Trillo, la empresa la descuenta en nómina a todos y transfiere el total a la cuenta de cada sección (concepto `cuo_nom`).
   Por eso no hay forma de pago, IBAN, cuotas esperadas por mes ni reconocimiento de transferencias de afiliados; una copia
   antigua que los traiga los pierde al abrirse (`apSocioNorm`, `apCuotasNorm`). De alta un día = `alta<=f<baja`; cuenta en
   un mes si estuvo de alta algún día. FELO = afiliados (el 1 de enero, el 31 de diciembre o la media) × cuota, frente a lo
   pagado (`fed_cuo`): tarjeta en la pestaña y ventana `apAfFeloModal` (importe, quién cuenta, año a año). Importa la lista
   de un Excel/CSV con la cabecera por nombre (`AP_SOC_COLS`; «Apellidos, Nombre» → «Nombre Apellidos»; lo demás que traiga,
   como forma de pago o IBAN, no se guarda). Con servidor y varias secciones, «🏛️ APLO entero» suma los afiliados de todas.
   **Nombres de afiliados = dato protegido**: nunca en GitHub; las pruebas usan nombres inventados.
10. **📜 Actas** (rev16, `src/pestanas/actas.js`): `S.actas` (`apActaNorm`; forma en el comentario del archivo): convocatoria
   (texto para copiar, `apActaConvocatoriaTxt`), asistentes (o «👥 Elegir del censo»), desarrollo, acuerdos con votos,
   responsable, plazo y hecho; estado convocada / borrador / aprobada; nº por año (`2026-01`, el año de la reunión); acta
   firmada adjunta (`arch`, como las facturas: servidor, claude.ai, IndexedDB y `Actas/AAAA/` en la carpeta; «🧹 Liberar
   espacio» no las toca). «✅ Acuerdos» lista los pendientes (aviso en el menú). Imprime el acta, la convocatoria y el
   «📚 Libro de actas» del año con `apImprimirDoc(titulo, html)` (resumen.js: marco oculto + print; en el visor, descarga
   la página; `AP_ULT_DOC` = el último, para las pruebas). Datos de la asociación para los documentos en ⚙️ Ajustes:
   `S.dom`, `S.loc`, `S.cargos {pres,secr,teso}`.
11. **🏛️ Fiscalidad** (rev16, `src/pestanas/fiscal.js`): por ejercicio, lo que hay que presentar (cuentas y presupuesto en
   asamblea, cuotas sindicales en la Renta, 347, Impuesto de Sociedades, 111/190, 115/180, IVA, 036, estatutos) con su plazo,
   si toca (deducido de lo apuntado) y su estado `S.fisc[año][clave] = {e:'hecho'|'no'|'',f,nota}`; en rojo / dorado lo
   que toca y ha pasado o vence en 30 días. **Impuesto de Sociedades** (`apDiagIS`): sindicatos y asociaciones son
   parcialmente exentos y no lo presentan si (art. 124.3 LIS) ingresos ≤ 75.000 €, rentas no exentas ≤ 2.000 € y todas
   con retención (`int` sí; `oing_o` → «Revisar»). 111/190 si se paga a profesionales con NIF de persona (ficha del 347).
   Cuotas sindicales en la Renta (art. 19.2.d LIRPF): «No toca»; como la empresa las descuenta en nómina, el dato lo da ella
   (la rev16 hacía certificados por afiliado; se quitaron en la rev17). Es una ayuda: lo confirma la gestoría (se dice en la
   pestaña).
12. **🚗 Hojas de gastos** (rev18, `src/pestanas/hojas.js` + `src/nucleo/pdf_crear.js`): se rellena en la app la «Hoja de
   justificación de gastos» de APLO, con las mismas casillas y en el mismo sitio que la plantilla. `S.hojas` (forma en el comentario del
   archivo; `apHgNorm`), `HG_ED` = la que se rellena. `num` es un nº de justificante: `apDocNum` mira también las hojas, así que queda
   reservado. Los tickets (`anex`, archivo guardado con `apArchGuardar`; «🧹 Liberar espacio» no los toca) se leen con `apDocLeer` para
   proponer importe y línea (`apHgLinea`); cada línea suma sus tickets salvo que se escriba un importe (`apHgTot`, céntimos).
   `apHgAvisos`: tickets que faltan, kilometraje a más de 0,26 €/km (`AP_KM_EXENTO`), quien la presenta = tesorería.
   - **Km con el mapa** (rev20, `src/nucleo/rutas.js` + `apKm…` en `hojas.js`): dos direcciones → `h.ruta {de,a,iv,m,s}` y los km van solos a
     su casilla (`apHgRutaKm`: ida y vuelta, redondeado al km; se pueden cambiar a mano y avisa si no coinciden). Direcciones: CartoCiudad (IGN; calles
     y pueblos, que sin coordenadas se piden con `find`) y Photon (OpenStreetMap; hoteles y sitios; a ratos corta la conexión: segundo intento).
     Km: OSRM en dos servidores. Gratis, sin clave y con CORS (comprobado en vivo el 25-12-2026). Solo se les envía el texto de la dirección. Son de uso
     ocasional: no quitar la espera (`AP_KM_ESPERA`) ni la memoria. En claude.ai no funcionan (`apKmPosible`). La ruta sale en el PDF bajo los km si
     coinciden (`apHgRutaTxt`). Las pruebas simulan los servicios. El €/km **no se toca** hasta que se decida cómo tributa (lo pidió el usuario).
   - Al anexar un PDF firmado digitalmente, sus firmas pasan a ser un dibujo (`apPdfFirmaFija`) para que no cuenten como firmas de la hoja.
   - **PDF** (`apHojaPdf`, pdf-lib 1.17.1 de cdnjs o jsdelivr, `apCargarPdfLib`): la hoja + los tickets (`apPdfAnexar`: PDF página a página,
     fotos derechas y a 2.000 px; un PDF protegido, como imagen) + dos casillas de firma vacías (`apPdfFirmaCampos`). Las letras de serie no
     admiten emojis (`apPdfTxt`). Las **direcciones de la cabecera no van en el código**: `S.hgc.cab`, las escribe el usuario. Desde la rev20 la cabecera es el membrete de la
     plantilla general de documentos de APLO (`AP_LOGO` + `AP_ORG_MEMB`): logotipo a la izquierda; título, nombre y direcciones a la derecha.
   - **Enviar**: una página no puede adjuntar un archivo a un correo: descarga el PDF y abre Gmail o el programa de correo ya escrito; con
     `navigator.canShare`, «📤 Compartir» lo lleva adjunto. `env` = fecha; si se cambia después, se borra.
   - **La firmada** (`apHgFirmada`, o añadida en Facturas: se reconoce por su nº): cuenta las firmas digitales (`apPdfFirmas`, `d.fir`), pasa a `S.docs` con el mismo
     nº (`hg` 1, `hoja` = id de la hoja) y se une a su pago; si aún no está, `apHgBuscarPagos` lo busca al importar el extracto.
   - Afiliados y Actas no salen en el menú si están vacías (`apTabVisible`, `S.verAfi` en Ajustes): las lleva otra web de la asociación.
13. **✅ Control** (rev19, `src/nucleo/control.js` + `src/nucleo/expediente.js` + `src/pestanas/control.js`): cómo está cada año de cara a
   Hacienda. Decisión del usuario: **sin libro diario, mayor ni balance**; en su lugar, una **contabilidad mínima** (`apCtlMinimo`): libro de
   ingresos y gastos, justificantes, extractos originales, resumen aprobado en asamblea, impuestos (347 e IS) y lista de bienes
   (`S.fisc[año].inv.nota`).
   - **Semáforo** `apCtlMov(m,apDocsPorMov())`: `v` justificado · `a` revisar (no cuadra, sin NIF, falta el archivo, una sola firma, «no lleva»
     sin motivo) · `r` falta · `n` no necesita. «No lleva justificante» (`m.nj`) pide siempre un motivo (`m.njm`). `apCtlAvisos`: saldos,
     facturas repetidas (mismo NIF y nº, o misma fecha y total), sin pago, hojas sin firmar, 347 sin NIF, apuntes a mano.
   - **Registro** `S.log` (máx. `AP_LOG_MAX`): lo escribe `stor()` (`apCtlGuardia` → `apLogComparar`) comparando `S` con lo guardado en el
     navegador; no hay que apuntar nada a mano. Muchos iguales a la vez = una línea. `AP_LOG_SALTA='texto'` antes de `stor()` cuando se cambia
     todo de golpe. Con servidor, al juntar se suman los dos registros (`apSrvJuntar`; es una clave libre).
   - **Cierre** `S.cierres[año]`: un cambio que toque un año cerrado (`apCierreHuella`: movimientos, documentos de sus pagos, presupuesto) se
     deshace entero y **`stor()` devuelve false**: si algo posterior depende de haberlo guardado, míralo. `apAplicar` se salta los años cerrados.
     Para cerrar o reabrir (con motivo), `AP_CTL_PASO`. Es una protección de la app, no del servidor.
   - **Extractos** `S.extr`: al importar se guarda el archivo del banco (navegador, claude.ai, servidor o `Extractos/` de la carpeta).
   - **Expediente** `apExpediente(y)`: ZIP con el PDF (cuentas, libro numerado, documentos, 347, pendiente; `ApPdfTabla`), el Excel para la
     gestoría, los extractos, los justificantes y `Cambios.csv`. `apLibro(y)` da las filas (renta exenta / no exenta: `AP_NOEX`).

Fechas: `f` es la «Fecha» (la del apunte, la que sigue el saldo) y cuenta para los meses; `fv` es la
«Valoración» (en compras con tarjeta suele ser el día de la compra).

## Estructura

```
src/orden.txt      orden de montaje de las piezas (¡importa!)
src/plantilla/     cabecera, cuerpo y final del HTML
src/estilos/       CSS (general y pestañas, con el de imprimir)
src/nucleo/        crear PDF (hoja de gastos), control (semáforo, registro, cierre), expediente del año, formato, partidas/conceptos y filtros de serie, estado y Guardar/Deshacer, copia, motor de
                   filtros, terceros (Modelo 347), afiliados (la lista y la cuota de FELO), lector de facturas, documentos (facturas: almacén, casar con el
                   pago, ZIP), carpeta de la tesorería, servidor (varias personas) y su código SQL, rutas (direcciones y km con el mapa), navegación,
                   gráfico de columnas, datos de ejemplo, arranque
src/pestanas/      resumen, movimientos, facturas, hojas (de gastos), presupuesto, modelo347, afiliados, actas, fiscal, control, importar/ (leer
                   archivo, entender el extracto, PDF, pestaña), filtros, ajustes
dist/contabilidad_aplo.html  la app montada (no editar a mano)
build.py           monta la app
mapa.py            regenera MAPA.md (qué hay en cada archivo y sus funciones)
pruebas/probar.js  comprobaciones automáticas (ver abajo)
pruebas/servidor_prueba.js + supabase_simulado.sql  Supabase simulado para probar el modo servidor
```

**Empieza siempre por `MAPA.md`** para localizar el archivo que toca. Para buscar una función:
`grep -rn "function nombre" src`.

### Reglas del código (importantes)

- Todas las piezas comparten **un único ámbito global** (no hay módulos ni `import`). Las funciones se «elevan»,
  pero las `const`/`let` de nivel superior y el código que se ejecuta al cargar dependen del orden de
  `src/orden.txt`. No reordenes sin motivo. Archivo nuevo → añádelo a `src/orden.txt` (build.py avisa).
- Prefijo propio: funciones `ap…`, constantes `AP_…`, claves de `localStorage` `ap_…` (para no mezclarse con Gastos
  de Casa, que usa `gc`: si las dos se abren como archivo en el mismo navegador comparten `localStorage`).
- Nunca edites `dist/contabilidad_aplo.html` a mano: se regenera con `python3 build.py`.
- Todo texto que venga del banco o del usuario se escapa con `esc()` antes de meterlo en el HTML.
- Sumas de dinero siempre en **céntimos** (`cents()`), para que cuadren al céntimo.
- El visor de artefactos no permite `alert/confirm/prompt`: usa `openModal()` y `apConfirm()`.

### Convenciones de la app

- Números con `N(x,d)` (como máximo 2 decimales), importes con `E(x)` («1.234,56 €»), con signo `ES(x)`,
  fechas con `FD(iso)`.
- Versión: `AP_VER` y `AP_DATE` en `src/nucleo/estado_y_guardado.js`. La revisión va **en el nombre de la app**
  («📒 Contabilidad APLO · Rev. N» en la barra lateral y en el título de la pestaña) y la fecha debajo («Actualizada
  el dd-mm-aaaa»). **Cada cambio que se entrega sube la revisión** (rev2, rev3…) y la fecha (zona Europe/Madrid).
- Datos en `localStorage`: `ap_d1` (todo: `S`), `ap_saved` (último Guardar), `ap_theme`. 💾 Guardar descarga la
  copia `contabilidad_aplo_datos.json` y fija el punto de restauración; ↩️ Deshacer vuelve a él; 📂 abre una copia
  (`importData()`).
- Forma de los datos: comentario al principio de `estado_y_guardado.js`. **Partidas** `S.partidas` `{id,e,n,t}`
  (el tipo `t` va en la partida: `i` ingreso, `g` gasto, `x` no cuenta) y **conceptos** `S.cats` `{id,p,n,t}` (`p` =
  partida; `t` se copia de la partida con `apSyncTipos()`: llámala tras cambiar partidas). `m.cat` es el id del
  concepto. En los filtros de la lista de Movimientos, `'p:ID'` es toda una partida y `'_'` sin clasificar.
  `apNorm()` completa datos antiguos. Si cambias la forma de guardar algo, añade la migración en `apMigraciones()`
  (se anota en `S.mig`); se ejecuta al cargar y al abrir una copia. Los campos de `apNuevo` van en el mismo orden
  que los de `apNorm` (si no, una copia abierta no sería idéntica a la guardada). Migraciones hechas: **rev2**
  (`S.mig.rev2`): `n347` en cada partida (según `AP_NO347`), `S.presu` y `S.terceros`. **rev3** (`S.mig.rev3`):
  `S.docs` (facturas). **rev4** (`S.mig.rev4`): `S.carOrden` (`'ap'`). **rev6** (`S.mig.rev6`): `S.nif` (NIF de la asociación), palabras nuevas en
  el filtro s22 (`AP_PALABRAS_REV6`: «OBSEQUIO NAVIDENO»…) y, en las fichas del 347, el IBAN de los pagos con número de
  cuenta de 20 dígitos (antes se identificaban por su nombre: `apTerceroAuto(m,true)`). **rev7** (`S.mig.rev7`): solo
  el aviso de la novedad (descripción propia `m.des` y columna «Notas»; `des` solo existe si el usuario la escribe).
  **rev8** (`S.mig.rev8`): solo el aviso de las propuestas aprendidas (si hay alguna). Los documentos ganan `hg`.
  **rev9** (`S.mig.rev9`): concepto `mpt` «Reuniones con la empresa (MPT)» (partida Viajes y representación; la MPT son
  las reuniones con la empresa en distintos sitios) con su filtro de serie `s27` (detrás de s26), palabras nuevas en s25
  (`AP_PALABRAS_REV9`: «COMIDA FELO»…; los gastos de las reuniones con FELO, la Federación Española de Licencias de
  Operación, van a Federación › Reuniones y jornadas) y se vuelven a aplicar los filtros. `apAnadirPalabras(id,lista)`
  añade opciones a un filtro de serie. **rev10**: sin migración (la misma descripción para los demás movimientos del filtro). **rev11**: sin
  migración; los documentos ganan `esc`, `ocr` y `man` (y `AP_LEI` 8 vuelve a leer las facturas antiguas). **rev12**: sin
  migración; avisos claros de que, sin carpeta elegida, las facturas están solo en el navegador (`#doc-alm` y
  `apDocCarTexto`, con el botón «📁 Elegir la carpeta de la app») y, si el navegador no deja elegir carpetas
  (`apCarNavegadorNo`: abierta como archivo en Firefox, Safari…), que la abra con Chrome o Edge (`apCarChrome()`). **rev13**: sin migración
  (los pagos más cercanos a la fecha de la factura, en ✏️). **rev14**: sin migración; en **Brave** (`apCarEsBrave`:
  `navigator.brave`), que trae apagada la File System Access API, los avisos explican cómo encenderla
  (`brave://flags/#file-system-access-api` → Enabled → Relaunch: `apCarChrome()`), y se avisa de que la raíz de una
  unidad («C:\», «G:\») no se puede elegir (Chromium la bloquea): una carpeta dentro. **rev15**: sin migración; modo
  servidor (ver «Varias personas» arriba). **rev16** (`S.mig.rev16`): solo el aviso de las pestañas nuevas; `apNorm` añade
  `dom`, `loc`, `cargos`, `socios`, `cuotas`, `actas` y `fisc` (ver 9-11 arriba). El código del servidor cambia
  (`guardar_parte`): hay que volver a pegarlo en Supabase. **rev17**: sin migración; Afiliados queda en la lista y la
  cuota de FELO (ver 9 arriba): `apSocioNorm` quita `pago` e `iban`, y `apCuotasNorm` quita `aplo` y `desf`. **rev18**
  (`S.mig.rev18`): solo el aviso; `apNorm` añade `hojas`, `hgc` y `verAfi` (ver 12 arriba). **rev19** (`S.mig.rev19`): solo el
  aviso; `apNorm` añade `cierres`, `extr` y `log`, y los movimientos ganan `njm` (ver 13 arriba). **rev20** (`S.mig.rev20`): solo el aviso; las hojas ganan `ruta`
  (ver 12 arriba).
- Partidas, conceptos y filtros de serie: `src/nucleo/datos_iniciales.js`. Solo se cargan en un perfil nuevo;
  «Recuperar los filtros de serie» (Ajustes) añade los que falten. Cada filtro de serie tiene un **id fijo**
  (`s1`…`s27`, el último es s27): no se renumeran nunca; uno nuevo lleva el siguiente número libre y, para que llegue
  a los perfiles que ya existen, se añade con una migración. Los ids NO siguen el orden de la lista (la posición es
  la prioridad: las comisiones van antes que los filtros que leen las notas del PDF, porque la comisión de una
  transferencia lleva su misma nota).
- Lo que se sabe de la cuenta (importes, a quién corresponde cada IBAN, pagos que cambian de año) NO se escribe
  aquí, que es público: se lo cuentas al usuario en el chat. Las notas de los PDF anotados lo explican casi todo.
  Si algo no cuadra (un pago anual que cae en enero del año siguiente, un ingreso del mismo pagador que no se sabe
  qué es), se señala al usuario.

## Cómo hacer un cambio (siempre igual)

1. Localiza el archivo en `MAPA.md` y haz el cambio en `src/`.
2. Sube `AP_VER`/`AP_DATE` en `src/nucleo/estado_y_guardado.js`.
3. `python3 build.py`
4. `node pruebas/probar.js` (menos de 1 min; cada parte en su proceso, a la vez; `--solo=5,6e` pasa solo esas: 8 y 10 necesitan el 5; si no encuentra `playwright`, `NODE_PATH=$(npm root -g) node …`). Monta la
   app, comprueba la sintaxis y la recorre en Chromium con la fecha fijada y sin internet: perfil vacío, datos de
   ejemplo y un extracto INVENTADO con el formato del PDF de Caja Almendralejo (lo imprime Chromium), con
   comprobaciones concretas de cifras por partida y concepto, cuadre, repetidos, filtros por IBAN, notas del PDF,
   apuntes a mano, extraordinarios, copia, deshacer, Ajustes, presupuesto, Modelo 347 y facturas (PDF inventados:
   pago propuesto, adjuntar desde un pago, ZIP y recuperarlo en un navegador limpio); el lector de facturas (facturas
   inventadas con varias maquetaciones, un justificante y un extracto con «TRANSFERENCIA INT / A cuenta»); la carpeta de la tesorería
   (simulada); la actualización desde la rev. 1; varias personas con un Supabase simulado (tesorería general, Trillo y
   presidencia: quién ve qué, conflictos, sin conexión; y la secretaría: solo actas y censo, y cambios a la vez que se juntan); afiliados (la lista desde un CSV, sin forma de pago ni IBAN, y FELO), actas (convocatoria, acuerdos, impresión) y fiscalidad (Impuesto de Sociedades, calendario); control (semáforo, avisos, registro, cierre y expediente); y compara el texto de cada pestaña con las «fotos» de `pruebas/referencias/`. Las pruebas usan el modo
   «HTML suelto» (IndexedDB): el almacén de claude.ai (`assets`) no se puede probar aquí.
   - Si hay diferencias, **revísalas una a una**: las esperadas por el cambio se aceptan con
     `node pruebas/probar.js --actualizar`; cualquier otra es un fallo que hay que arreglar.
   - Para cambios con cálculos, añade comprobaciones concretas en `probar.js` (siempre con datos inventados).
5. `python3 mapa.py`
6. Commit con un mensaje en español que diga qué cambia para el usuario, y push.
7. Entrega: `dist/contabilidad_aplo.html`.
   - **No la subas a Google Drive**: el usuario guarda él mismo cada revisión en su ordenador (C:). Dásela como archivo
     adjunto en el chat (con el nombre «Contabilidad APLO · Rev. N.html» que dice `build.py`; en la app, `apNombreApp()`).
     Si algún día pide volver a subirla a Drive (carpeta APLO › 02. Tesorería y contabilidad, que comparte otra persona:
     ahí solo va la app, sin datos), súbela sin convertirla a documento de Google y manda a la papelera la anterior.
   - Si la sesión puede publicar artefactos, actualiza el artefacto del usuario
   «Contabilidad APLO» (slug `1faa3525-31d5-4f5c-b891-66741e3fc9a7`, con las capacidades `downloads` (💾 Guardar,
   🖨️ Imprimir, ⬇️ y 📦 de las facturas) y `assets` (los PDF de las facturas) declaradas) con ese archivo, sin crear uno nuevo, y cambia su título a
   «Contabilidad APLO · Rev. N». El artefacto es privado del usuario: no lo compartas tú.

## Datos del usuario para las pruebas

`pruebas/privado/` no se sube a GitHub. Si existe `pruebas/privado/extracto_aplo.pdf` (el extracto de Caja
Almendralejo de toda la historia), las pruebas lo importan, comprueban que el saldo encaja y comparan sus cifras con
`pruebas/privado/referencias/`; con `pruebas/privado/esperado.json` (`{"n":…, "ini":…, "fin":…, "notas":…,
"m347":{"AAAA":n}}`) comprueban además el número de movimientos, los saldos inicial y final, cuántos terceros hay que
declarar en el 347 cada año y cuántas notas se añaden desde los
extractos anuales anotados de `pruebas/privado/anuales/movimientos_AAAA.pdf`. Con `"mas":{"extractos":[…], "n", "fin",
"facturas":[{"archivo","emi","nif","f","nfac","tot","pago":[fecha,importe],"cat"}], "m347"}` importan además extractos más
nuevos y facturas reales (`pruebas/privado/facturas/`) y comprueban que cada factura se lee, se asocia sola a su pago y
queda en el 347 (referencia `datos_facturas`). En una sesión nueva no estarán:
están en el Google Drive del usuario (el extracto completo y los extractos de cada año); si la sesión no tiene
acceso a Drive, pídeselos. La primera ejecución con datos
nuevos solo crea la referencia; hazla **antes** de tocar nada.
