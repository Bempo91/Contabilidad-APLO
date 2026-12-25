# Contabilidad APLO

App para llevar la tesorería de la asociación a partir de los movimientos de su cuenta del banco, ordenados por
**partidas** y, dentro de cada una, por **conceptos**.

- **Importa** el «Extracto de movimientos» en PDF de Caja Almendralejo (o un Excel, CSV o PDF de otros bancos). Lo
  repetido no se duplica y comprueba que el saldo cuadra movimiento a movimiento. Lee también las notas escritas a
  mano sobre el PDF.
- **Clasifica sola** cada movimiento (cuotas, comisiones, Correos, gestoría, asambleas, viajes…) con filtros que
  puedes crear y ordenar; para las transferencias, por el IBAN de quien cobra. Lo que no sepa clasificar lo pones
  tú a mano.
- **Movimientos**: la descripción es la del banco, pero puedes cambiarla (pulsando sobre ella) para poner de qué se
  trata; la del banco se sigue viendo debajo. Si su filtro clasifica otros movimientos, la app pregunta si les pones
  también esa descripción. En la columna **Notas** están las notas escritas sobre el PDF y las tuyas.
- **Aprende de lo ya clasificado**: si a una cuenta se le pagó siempre lo mismo (por ejemplo, según las notas del
  tesorero anterior), propone clasificar igual los pagos nuevos a esa cuenta.
- **Resumen**: ingresos y gastos por partida y concepto, resultado del año, estado de cuentas (saldo inicial →
  saldo final, comparado con el del banco), mes a mes y año a año. Se puede imprimir para la asamblea.
- **Presupuesto** por partida para cada año, comparado con lo real (ejecutado, lo que queda, si alguna partida va
  por encima de lo previsto).
- **Facturas**: guarda los PDF (o fotos) de facturas y justificantes y los numera por año. Lee en el PDF el proveedor,
  su NIF, la fecha, el nº, el total y la cuenta donde se paga (y las hojas de gastos: quién la firma, para qué y el total); con eso la asocia sola a su pago (o te lo propone), apunta
  el proveedor y su NIF en el Modelo 347 y clasifica el pago por lo que dice la factura. Dice qué pagos no tienen
  justificante y los descarga todos en un ZIP ordenado. Los **escaneos y fotos** se leen como imagen (abriendo la app
  desde el ordenador; dentro de claude.ai se escriben los datos a mano). Mientras escribes el total o la fecha de una
  factura, te propone su pago. Un pago puede llevar **varias facturas** (dice si entre todas suman lo pagado), y
  cada factura se puede **eliminar** (🗑).
- **Hojas de gastos**: rellena la hoja de justificación de gastos de la asociación, le anexa los tickets y facturas y lo saca todo en
  **un solo PDF** con casillas para firmar digitalmente. Prepara el correo para enviarla y, cuando vuelve firmada, la guarda
  con su número y la une a su pago. Los **kilómetros** se calculan solos con las direcciones de salida y llegada (CartoCiudad y
  OpenStreetMap; necesita internet y solo se les envía la dirección).
- **Control** de cara a Hacienda: qué pagos están justificados, avisos (facturas repetidas, importes que no cuadran), el **expediente del
  año** en un ZIP (cuentas, libro de ingresos y gastos, extractos y justificantes), el cierre del año y el registro de cambios.
- **Modelo 347**: quién pasa de 3.005,06 € al año (pagos y cobros, por trimestres), con nombre y NIF de cada tercero
  y la lista preparada para copiarla y enviarla a la gestoría.
- **Afiliados**: la lista de afiliados de la sección (alta, baja y contacto), escrita a mano o importada de un Excel o
  CSV, y la cuota de **FELO** por afiliado comparada con lo pagado. No dice cuánto aporta cada afiliado: la cuota es la
  misma para todos y la empresa la descuenta en nómina y transfiere el total a cada sección.
- **Actas**: convocatorias (con el texto para enviarlas), actas de asambleas y reuniones con asistentes, acuerdos y
  votaciones, seguimiento de los acuerdos pendientes, el acta firmada adjunta y el libro de actas del año, listo para
  imprimir.
- **Fiscalidad**: lo que hay que presentar cada año y hasta cuándo (Modelo 347, Impuesto de Sociedades, retenciones…),
  y si toca según lo apuntado (por ejemplo, si la asociación queda exenta de presentar el Impuesto de Sociedades).
  Siempre a confirmar con la gestoría.
- **Varias personas** (opcional): la app se conecta a un servidor gratuito en Europa (Supabase) y cada persona entra
  con su correo y contraseña. Cada sección (Almaraz, Trillo) tiene sus propios datos y facturas; la tesorería general
  decide quién ve y quién cambia cada una (tesorería de una sección, secretaría —que cambia solo las actas y el censo—,
  presidencia en consulta). Lo comprueba
  el propio servidor, no solo la app. Los cambios se guardan solos; si dos personas cambian cosas distintas a la vez, se
  juntan, y si cambian lo mismo, la app pregunta antes de pisar nada. Se prepara una sola vez desde ⚙️ Ajustes.

Es un único archivo, [`dist/contabilidad_aplo.html`](dist/contabilidad_aplo.html): se abre con doble clic en el
navegador. Sin servidor, los datos se quedan en el navegador; **💾 Guardar** descarga una copia de seguridad. Con Chrome o Edge
puedes elegir una **carpeta de la tesorería** (en tu ordenador o en Google Drive): la app guarda allí los datos y,
nada más adjuntarla, cada factura con su número: `Facturas/2026/Partida/2026-001 Proveedor importe.pdf`.

Para programadores: ver [`CLAUDE.md`](CLAUDE.md) y [`MAPA.md`](MAPA.md).
