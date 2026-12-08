/* DATOS INICIALES: partidas, conceptos y filtros de serie de APLO
   Cada movimiento se clasifica en un CONCEPTO, y cada concepto pertenece a una PARTIDA (el capítulo de las
   cuentas: Cuotas de afiliados, Viajes y representación, Servicios profesionales…). El tipo va en la partida:
   'i' = ingreso · 'g' = gasto · 'x' = no cuenta (traspasos entre cuentas propias de la asociación).
   Los ids son fijos (no se renumeran nunca): los usan los filtros de serie y las migraciones.
   OJO: el repositorio de GitHub es público. Aquí solo van nombres de empresas y comercios, nunca nombres de
   personas, IBAN ni datos de los afiliados (esos filtros los crea el usuario dentro de la app). */
const AP_PARTIDAS=[
  // [id, icono, nombre, tipo]
  ['cuotas','💶','Cuotas de afiliados','i'],
  ['subv','🤝','Subvenciones y donativos','i'],
  ['oing','💰','Otros ingresos','i'],
  ['seg','🛡️','Seguros','g'],
  ['asam','🗳️','Asambleas y reuniones','g'],
  ['viaj','🚗','Viajes y representación','g'],
  ['fed','🏛️','Federación (FELO)','g'],
  ['prof','⚖️','Servicios profesionales','g'],
  ['adm','📮','Administración y oficina','g'],
  ['aten','💐','Atenciones sociales','g'],
  ['com','📣','Comunicación','g'],
  ['banco','🏦','Gastos bancarios','g'],
  ['impu','🧾','Impuestos y tasas','g'],
  ['ogas','📦','Otros gastos','g'],
  ['mint','🔁','Movimientos internos','x'],
].map(([id,e,n,t])=>({id,e,n,t}));
/* Partidas que de entrada NO cuentan para el Modelo 347 (se puede cambiar en Ajustes): las cuotas de los afiliados,
   las subvenciones y donativos, los impuestos y tasas y los movimientos internos no son compras ni ventas a un
   proveedor. Lo que va o no en el 347 lo confirma la gestoría. */
const AP_NO347=['cuotas','subv','impu','mint'];
const AP_CONCEPTOS=[
  // [id, partida, nombre]
  ['cuo_nom','cuotas','Cuotas descontadas en nómina'],
  ['cuo_dir','cuotas','Cuotas pagadas directamente'],
  ['cuo_otr','cuotas','Atrasos y otras cuotas'],
  ['subv_emp','subv','Aportación de la empresa'],
  ['subv_pub','subv','Subvenciones públicas'],
  ['don','subv','Donativos'],
  ['fed_ing','oing','Abonos de la federación'],
  ['int','oing','Intereses bancarios'],
  ['dev','oing','Devoluciones y reintegros'],
  ['oing_o','oing','Otros ingresos'],
  ['seg_col','seg','Póliza colectiva'],
  ['seg_otr','seg','Otros seguros'],
  ['asam_com','asam','Comidas de asamblea'],
  ['asam_org','asam','Salas, material y organización'],
  ['km','viaj','Hojas de gastos de viaje (reembolsos)'],
  ['aloj','viaj','Alojamiento'],
  ['manu','viaj','Manutención (comidas y dietas)'],
  ['park','viaj','Aparcamiento, peajes y transporte'],
  ['mpt','viaj','Reuniones con la empresa (MPT)'],
  ['fed_cuo','fed','Cuota de la federación'],
  ['fed_reu','fed','Reuniones y jornadas'],
  ['abog','prof','Asesoría jurídica y abogados'],
  ['gest','prof','Gestoría y asesoría fiscal'],
  ['nota','prof','Notaría y registros'],
  ['corr','adm','Correos, sellos y apartado postal'],
  ['mat','adm','Material de oficina y pequeñas compras'],
  ['web','adm','Web, dominio y programas'],
  ['navidad','aten','Lotes de Navidad para los afiliados'],
  ['flor','aten','Coronas y flores'],
  ['regal','aten','Regalos y homenajes'],
  ['cal','com','Calendarios y agendas'],
  ['publ','com','Publicidad y merchandising'],
  ['com_tr','banco','Comisiones por transferencia'],
  ['cuo_tar','banco','Cuota de la tarjeta'],
  ['com_otr','banco','Otras comisiones'],
  ['imp_t','impu','Impuestos y tasas'],
  ['ogas_o','ogas','Otros gastos'],
  ['trasp','mint','Traspasos entre cuentas propias (no cuentan)'],
].map(([id,p,n])=>({id,p,n}));

/* Filtros de serie: [id, concepto, opciones separadas por comas, solo ingresos 'i' / solo gastos 'g' / '' cualquiera,
   dónde buscar ('con' = solo la descripción)]. En cada opción el movimiento debe contener todas sus palabras (en
   cualquier orden; artículos y preposiciones no cuentan). Gana el primero que encaja, así que el orden importa
   («COMISION TRANSFERENCIAS» va antes que «COMISION»; «HUERTA EXTREM», el restaurante de las asambleas, antes
   que los restaurantes en general). El id es fijo: uno nuevo lleva el siguiente número libre (el último es s27).
   Los filtros s22-s27 leen las notas que la tesorería anterior escribió sobre los extractos en PDF de 2022-2024
   («Jamones 2023», «Calendarios 2024», «Cuotas FELO 2021/2», «Reunión FELO…», «Hojas de gastos…», «MPT…»), que llegan como
   observaciones. Van detrás de los de comisiones, porque la comisión de una transferencia lleva su misma nota. */
/* Palabras que la rev. 6 añadió al filtro s22 (Lotes de Navidad), sobre todo para lo que dice la factura asociada */
const AP_PALABRAS_REV6=['OBSEQUIO NAVIDENO','OBSEQUIOS NAVIDENOS','REGALO NAVIDAD','REGALOS NAVIDAD','REGALO NAVIDENO','REGALOS NAVIDENOS',
  'LOTE NAVIDENO','LOTES NAVIDENOS','CESTA NAVIDAD','CESTA NAVIDENA','CESTAS NAVIDENAS'];
/* Palabras que la rev. 9 añadió al filtro s25 (Reuniones FELO): los gastos de las reuniones con la federación que las
   notas llaman de otra forma («Asamblea + … + comida FELO») */
const AP_PALABRAS_REV9=['COMIDA FELO','CENA FELO','VIAJE FELO','VIAJES FELO','JORNADA FELO','JORNADAS FELO','ASAMBLEA FELO'];
const AP_REGLAS_SERIE=[
  ['s1','cuo_nom','CENTRALES NUCLEARES, CNAT','i'],
  ['s2','fed_ing','FEDERACION ESPANOLA ASOCIAC, FEDERACION ESPANOLA ASOCIACIONES','i'],
  ['s3','int','INTERESES, LIQUIDACION INTERESES','i'],
  ['s4','subv_pub','SUBVENCION, SUBVENCIONES','i'],
  ['s5','don','DONATIVO, DONACION','i'],
  ['s10','com_tr','COMISION TRANSFERENCIAS, COMISION TRANSFERENCIA','g'],
  ['s11','cuo_tar','CUOTA TARJETA, CUOTA TARJ','g'],
  ['s22','navidad','JAMONES, JAMON, LOTES NAVIDAD, LOTE NAVIDAD, CESTAS NAVIDAD, '+AP_PALABRAS_REV6.join(', '),'g'],
  ['s23','cal','CALENDARIOS, CALENDARIO, AGENDAS, AGENDA','g'],
  ['s24','fed_cuo','CUOTAS FELO, CUOTA FELO','g'],
  ['s25','fed_reu','REUNION FELO, REPRESENTACION FELO, GASTOS FELO, PAGOS FELO, '+AP_PALABRAS_REV9.join(', '),'g'],
  ['s26','km','HOJA GASTOS, HOJAS GASTOS','g'],
  ['s27','mpt','MPT, PERMANENTE TRABAJO','g'],   // MPT: las reuniones con la empresa, en distintos sitios
  ['s6','corr','SOCIEDAD ESTATAL CORREOS, CORREOS, ESTANCO','g'],
  ['s7','gest','MACONSA, GESTORIA, ASESORIA FISCAL, MOD 347, MODELO 347','g'],
  ['s8','abog','ABOGADO, ABOGADOS, BUFETE, PROCURADOR, LETRADO','g'],
  ['s9','nota','NOTARIA, NOTARIO, REGISTRO MERCANTIL, REGISTRO ASOCIACIONES','g'],
  ['s12','com_otr','COMISION, COMISIONES, MANTENIMIENTO CUENTA, CUOTA MANTENIMIENTO','g'],
  ['s13','seg_col','WILLIS, SEGURO, SEGUROS, POLIZA, MAPFRE, ALLIANZ, AXA, ZURICH, GENERALI, CASER, REALE','g'],
  ['s14','asam_com','HUERTA EXTREM, HUERTA EXTREME','g'],
  ['s15','aloj','HOTEL, HOTELES, HOSTAL, PARADOR, BOOKING, APARTAMENTOS','g'],
  ['s16','park','PARKING, GARAJE, APARCAMIENTO, TAXI, RENFE, AUTOPISTA, PEAJE, ALSA, EMPARK, TELPARK, SABA, AVANZA, IRYO, OUIGO, CABIFY, UBER','g'],
  ['s17','manu','RESTAURANTE, RESTAURANT, RTE, MESON, BAR, CAFETERIA, CAFE, TABERNA, ASADOR, GASTRONOMIA, GASTRONOM, CERVECERIA, PIZZERIA, MARISQUERIA','g'],
  ['s18','flor','FLORISTERIA, FLORES, CORONA, CORONAS','g'],
  ['s19','mat','PAPELERIA, IMPRENTA, COPISTERIA, FERRETERIA, LIBRERIA, AMAZON, AMZN, LEROY MERLIN','g'],
  ['s20','web','DOMINIO, HOSTING, IONOS, ARSYS, DINAHOSTING, WIX','g'],
  ['s21','imp_t','AEAT, AGENCIA TRIBUTARIA, HACIENDA, AYUNTAMIENTO, TASA, TASAS, TRIBUTOS','g'],
];
