// Catálogo de las reglas simuladas. Cada una cita de dónde sale: nada de reglas inventadas.
// MT = Manual Técnico SIFEN v150 (septiembre de 2019). NT = Nota Técnica.
// Guía = "Recomendaciones y mejores prácticas para SIFEN" de la DNIT (octubre de 2024).
// El detalle de cada nota está en docs/NOTAS-TECNICAS.md.

export type RuleEffect = "A" | "AO" | "R";

export interface Rule {
  code: string;
  message: string;
  effect: RuleEffect;
  source: string;
}

const rule = (code: string, message: string, effect: RuleEffect, source: string): Rule => ({
  code,
  message,
  effect,
  source,
});

const list: Rule[] = [
  // Forma del área de datos
  rule("0100", "Fallo de schema XML del área de datos", "R", "MT §12.2.3 AB01"),
  rule("0101", "Fallo de schema: no existe el campo raíz esperado para el mensaje", "R", "MT §12.2.3 AB02"),
  rule("0104", "Existe algún namespace diferente del namespace estándar del DE", "R", "MT §12.2.3 AB05"),
  rule("0105", "Existe(n) carácter(es) de edición en el inicio o en el final del mensaje, o entre los campos XML", "R", "MT §12.2.3 AB06"),
  rule("0106", "Utilizado prefijo en el namespace", "R", "MT §12.2.3 AB07"),
  rule("0107", "Utilizada codificación diferente de UTF-8", "R", "MT §12.2.3 AB08"),
  // Certificado y firma
  rule("0120", "Certificado inválido", "R", "MT §12.2.4 AC01, NT 16"),
  rule("0140", "Firma difiere del estándar", "R", "MT §12.2.5 AD01, NT 16"),
  rule("0141", "Valor de la firma (SignatureValue) diferente del calculado por el PKI", "R", "MT §12.2.5 AD02, NT 16"),
  rule("0142", "RUC del certificado utilizado para firmar no pertenece al Contribuyente emisor", "R", "MT §12.2.5 AD03"),
  // Mensajes de entrada
  // El manual reserva 0100 para los fallos de esquema, pero el ejemplo real de la Guía (p. 11)
  // devuelve 0160 cuando un campo del DE tiene un valor inválido. Se sigue la Guía para el DE.
  rule("0160", "XML malformado", "R", "MT §12.2.6 AE01, Guía p. 11"),
  rule("0161", "Servidor de procesamiento momentáneamente sin respuesta", "R", "MT §12.2.6 AE02"),
  rule("0162", "Servidor de procesamiento paralizado, sin tiempo de regreso", "R", "MT §12.2.6 AE03"),
  rule("0163", "Versión del formato del WS no soportada", "R", "MT §12.2.6 AE04"),
  // Tamaños
  rule("0200", "Mensaje de datos de entrada del WS siRecepDE superior a 1000 KB", "R", "MT §12.3.1.1 BA01"),
  rule("0270", "Mensaje de datos de entrada del WS siRecepLoteDE superior a 10.000 KB", "R", "MT §12.3.2.1 BD01"),
  rule("0320", "Mensaje de datos de entrada del WS siResultLoteDE superior a 1000 KB", "R", "MT §12.3.3.1 BG01"),
  rule("0380", "Mensaje de datos de entrada del WS siConsDE superior a 1000 KB", "R", "MT §12.3.4.1 BJ01"),
  rule("0460", "Mensaje de datos de entrada del WS siConsRUC superior a 1000 KB", "R", "MT §12.3.5.1 BM01"),
  rule("0560", "Mensaje de datos de entrada del WS siRecepEvento superior a 1000 KB", "R", "MT §12.3.6.1 BS01"),
  // Resultados de los servicios
  rule("0260", "Autorización del DE satisfactoria", "A", "MT §12.3.1.3 BC01"),
  rule("0300", "Lote recibido con éxito", "A", "MT §12.3.2.3 BF01"),
  rule("0301", "Lote no encolado para procesamiento", "R", "MT §12.3.2.3 BF02, Guía p. 6"),
  rule("0360", "Número del Lote inexistente", "R", "MT §9.3 Tabla F, Guía p. 10"),
  rule("0361", "Lote en procesamiento", "R", "MT §12.3.3.3 BI02, Guía p. 11"),
  rule("0362", "Procesamiento de lote concluido", "A", "MT §12.3.3.3 BI03, Guía p. 11"),
  rule("0364", "Consulta extemporánea de Lote", "R", "Guía p. 10 (48 horas)"),
  rule("0420", "Documento No Existe en SIFEN o ha sido Rechazado", "R", "MT §9.4 Tabla G, Guía p. 12"),
  // El manual se contradice: §12.3.4.3 da 0421 como "CDC encontrado"; §9.4 Tabla G y el
  // cuadro del protocolo de respuesta dan 0422. La Guía (p. 13) confirma 0422.
  rule("0422", "CDC encontrado", "A", "MT §9.4 Tabla G, Guía p. 13"),
  rule("0500", "RUC inexistente", "R", "MT §12.3.5.3 BO01"),
  rule("0501", "RUC no tiene permiso para utilizar el WS", "R", "MT §12.3.5.3 BO02"),
  rule("0502", "RUC encontrado", "A", "MT §9.6 Tabla H"),
  rule("0600", "Evento registrado correctamente", "A", "MT §12.3.6.3 BU01"),
  // Formato del DE
  rule("1000", "CDC no correspondiente con las informaciones del XML", "R", "MT §12.4 A002"),
  rule("1001", "CDC duplicado", "R", "MT §12.4 A002a"),
  rule("1002", "Documento electrónico duplicado", "R", "MT §12.4 A002b"),
  rule("1003", "DV del CDC inválido", "R", "MT §12.4 A003"),
  rule("1004", "La fecha y hora de la firma digital es adelantada", "R", "MT §12.4 A004a"),
  rule("1005", "Transmisión extemporánea del DE", "AO", "MT §12.4 A004b, §6.2.1 (72 horas)"),
  rule("1050", "Tipo de emisión inválido en esta etapa", "R", "MT §12.4 B002"),
  rule("1051", "Descripción del tipo de emisión no corresponde al código", "R", "MT §12.4 B003"),
  rule("1100", "Descripción del tipo de documento electrónico no corresponde al código", "R", "MT §12.4 C003"),
  rule("1101", "Número de timbrado inválido", "R", "MT §12.4 C004"),
  rule("1103", "El número de timbrado no se encuentra vigente a la fecha de emisión del comprobante", "R", "MT §12.4 C004b"),
  rule("1104", "El número de timbrado informado no se encuentra en estado ACTIVO", "R", "MT §12.4 C004c"),
  rule("1109", "Número de documento ha sido inutilizado anteriormente", "R", "MT §12.4 C007"),
  rule("1150", "La fecha y hora de emisión del DE informada es inválida por retraso", "R", "MT §12.4 D002 (720 horas)"),
  rule("1151", "La fecha y hora de emisión del DE informada es inválida por envío adelantado", "R", "MT §12.4 D002f (120 horas)"),
  rule("1156", "Fecha y hora de emisión del DE es anterior a la fecha de lanzamiento del sistema", "R", "MT §12.4 D002a"),
  rule("1250", "RUC del emisor inexistente", "R", "MT §12.4 D101"),
  rule("1252", "El RUC del emisor se encuentra inactivo", "R", "MT §12.4 D101b"),
  rule("1253", "Dígito Verificador del RUC del emisor incorrecto", "R", "MT §12.4 D102"),
  rule("1264", "RUC del emisor no está habilitado para utilizar este tipo de servicio", "R", "MT §12.4 D101c"),
  // Receptor y operación
  rule("1213", "Moneda de la operación no corresponde al tipo de documento informado", "R", "NT 12 D022"),
  rule("1216", "Tipo de transacción no requerido para el tipo de documento electrónico seleccionado", "R", "NT 6 D011a"),
  rule("1300", "El tipo de operación no compatible con la naturaleza del receptor", "R", "NT 10 D202"),
  rule("1314", "Es obligatorio informar el número de documento de identidad del receptor", "R", "NT 23 D210"),
  rule("1321", "Tipo de documento de identidad del receptor incorrecto para el total general de la operación en guaraníes", "R", "MT §12.4 D208c, NT 21, NT 24"),
  rule("1331", "El adquiriente del comprobante de venta informado no se encuentra identificado. Favor verifique el dato ingresado.", "R", "NT 23 D208e"),
  rule("1333", "Tipo de documento de identidad del receptor incorrecto para el tipo de operación", "R", "NT 23 D208f"),
  rule("1334", "El número de documento de identidad del receptor no es requerido", "R", "NT 23 D210b"),
  rule("1335", "El tipo de documento de identidad del receptor es requerido", "R", "NT 23 D208g"),
  // Nota de crédito y de débito
  rule("1450", "Para el tipo de documento electrónico seleccionado es obligatorio informar el grupo de campos que componen la Nota Crédito/Débito Electrónica NCE – NDE", "R", "MT §12.4 E400"),
  rule("1451", "Para el tipo de documento electrónico seleccionado no se requiere informar el grupo de campos que componen la Nota Crédito/Débito Electrónica NCE – NDE", "R", "MT §12.4 E400a"),
  rule("1452", "Descripción del motivo de emisión no corresponde al código", "R", "MT §12.4 E402"),
  // Cálculos de ítems, IVA y totales
  rule("1850", "Grupo de los campos que describen los precios, descuentos y valor total por ítem es obligatorio", "R", "MT §12.4 E720"),
  rule("1851", "Grupo de los campos que describen los precios, descuentos y valor total por ítem no requerido", "R", "MT §12.4 E720a"),
  rule("1852", "Porcentaje de descuento particular por ítem no informado", "R", "MT §12.4 EA003"),
  rule("1853", "Error en el cálculo del valor total de la operación por ítem", "R", "MT §12.4 EA008"),
  rule("1857", "Valor total de la operación por ítem en guaraníes no informado", "R", "MT §12.4 EA009"),
  rule("1858", "Error en el cálculo del valor total de la operación por ítem en guaraníes", "R", "MT §12.4 EA009a"),
  rule("1859", "Error en el cálculo del valor total bruto de la operación por ítem", "R", "MT §12.4 E727"),
  rule("1861", "Error en el cálculo del porcentaje de descuento particular por ítem", "R", "MT §12.4 EA003a"),
  rule("1900", "Grupo de los campos que describen el IVA de la operación es obligatorio", "R", "MT §12.4 E730"),
  rule("1901", "Grupo de los campos que describen el IVA de la operación no requerido para el tipo de documento electrónico seleccionado", "R", "MT §12.4 E730a"),
  rule("1902", "Grupo de los campos que describen el IVA de la operación no requerido para el tipo de impuesto al consumo afectado seleccionado", "R", "MT §12.4 E730b"),
  rule("1903", "Descripción de la forma de afectación tributaria del IVA no corresponde al código", "R", "MT §12.4 E732"),
  rule("1904", "Proporción gravada del IVA incorrecta para forma de afectación Gravado IVA", "R", "MT §12.4 E733"),
  rule("1905", "Proporción gravada del IVA incorrecta para forma de afectación Exonerado o Exento", "R", "MT §12.4 E733a"),
  rule("1906", "Proporción gravada del IVA incorrecta para forma de afectación Gravado Parcial", "R", "MT §12.4 E733b"),
  rule("1907", "Tasa del IVA es incorrecta para forma de afectación Exonerado o Exento", "R", "MT §12.4 E734"),
  rule("1908", "Tasa del IVA es incorrecta para la forma de afectación Gravado IVA o Gravado parcial", "R", "MT §12.4 E734a"),
  rule("1909", "Error en el cálculo de la base gravada del IVA por ítem para forma de afectación Exonerado o Exento", "R", "MT §12.4 E735"),
  rule("1910", "Error en el cálculo de la base gravada del IVA por ítem para tasa del 5%", "R", "MT §12.4 E735a, NT 13"),
  rule("1911", "Error en el cálculo de la base gravada del IVA por ítem para tasa del 10%", "R", "MT §12.4 E735b, NT 13"),
  rule("1912", "Error en el cálculo de la liquidación del IVA por ítem para forma de afectación Exonerado o Exento", "R", "MT §12.4 E736"),
  rule("1913", "Error en el cálculo de la liquidación del IVA por ítem para forma de afectación Gravado IVA o Gravado Parcial", "R", "MT §12.4 E736a"),
  rule("1921", "Error en el cálculo de la base exenta por ítem", "R", "NT 13 E737"),
  rule("2350", "Grupo de los campos que describen los subtotales y totales de la transacción documentada es obligatorio para el tipo de documento electrónico seleccionado", "R", "MT §12.4 F001"),
  rule("2351", "Grupo de los campos que describen los subtotales y totales de la transacción documentada no es permitido para el tipo de documento electrónico seleccionado", "R", "MT §12.4 F001a"),
  rule("2352", "Subtotal de operaciones exentas de IVA no informado", "R", "MT §12.4 F002"),
  rule("2353", "Cálculo del subtotal de la operación exenta incorrecto", "R", "MT §12.4 F002a, NT 13"),
  rule("2354", "Subtotal de operaciones exoneradas de IVA no informado", "R", "MT §12.4 F003"),
  rule("2355", "Cálculo del subtotal de la operación exonerada incorrecto", "R", "MT §12.4 F003a"),
  rule("2356", "Subtotal de operaciones gravadas al 5% de IVA no informado", "R", "MT §12.4 F004"),
  rule("2357", "Cálculo del subtotal de la operación gravada al 5% incorrecto", "R", "MT §12.4 F004a, NT 13"),
  rule("2358", "Subtotal de operaciones gravadas al 10% de IVA no informado", "R", "MT §12.4 F005"),
  rule("2359", "Cálculo del subtotal de la operación gravada al 10% incorrecto", "R", "MT §12.4 F005a, NT 13"),
  rule("2362", "Cálculo del total de la operación incorrecto", "R", "MT §12.4 F008"),
  rule("2363", "Cálculo del total descuento por ítem incorrecto", "R", "MT §12.4 F009"),
  rule("2364", "Cálculo del descuento sobre el total de la operación incorrecto", "R", "MT §12.4 F011, NT 1"),
  rule("2365", "Cálculo del total general de la operación incorrecto", "R", "MT §12.4 F014, NT 1"),
  rule("2366", "Si se informan operaciones gravadas al 5%, es obligatorio reportar la liquidación del IVA de dichas operaciones", "R", "MT §12.4 F015"),
  rule("2367", "Cálculo de la liquidación del IVA a la tasa del 5% incorrecto", "R", "MT §12.4 F015a"),
  rule("2368", "Si se informan operaciones gravadas al 10%, es obligatorio reportar la liquidación del IVA de dichas operaciones", "R", "MT §12.4 F016"),
  rule("2369", "Cálculo de la liquidación del IVA a la tasa del 10% incorrecto", "R", "MT §12.4 F016a"),
  rule("2370", "Es obligatorio informar la liquidación total del IVA", "R", "MT §12.4 F017"),
  rule("2371", "Cálculo de la liquidación total del IVA incorrecto", "R", "MT §12.4 F017a"),
  rule("2372", "Si se informan operaciones gravadas al 5%, es obligatorio reportar el total de la base gravada de dichas operaciones", "R", "MT §12.4 F018"),
  rule("2373", "Cálculo total base gravada al 5% incorrecto", "R", "MT §12.4 F018a"),
  rule("2374", "Si se informan operaciones gravadas al 10%, es obligatorio reportar el total de la base gravada de dichas operaciones", "R", "MT §12.4 F019"),
  rule("2375", "Cálculo total base gravada al 10% incorrecto", "R", "MT §12.4 F019a"),
  rule("2376", "Es obligatorio informar el total de la base gravada de IVA", "R", "MT §12.4 F020"),
  rule("2377", "Cálculo del total de la base gravada del IVA incorrecto", "R", "MT §12.4 F020a"),
  rule("2382", "Si se informan operaciones con moneda extranjera, es obligatorio reportar el total general de la operación en guaraníes", "R", "MT §12.4 F023"),
  rule("2383", "Cálculo del total descuento global por ítem incorrecto", "R", "NT 1 F033"),
  rule("2384", "Cálculo del total anticipo por ítem incorrecto", "R", "NT 1 F034"),
  rule("2385", "Cálculo del total general de la operación en guaraníes incorrecto para la condición del tipo de cambio global", "R", "MT §12.4 F023a"),
  rule("2386", "Cálculo del total general de la operación en guaraníes incorrecto para la condición del tipo de cambio por ítem", "R", "MT §12.4 F023b"),
  rule("2387", "Cálculo del total anticipo global por ítem incorrecto", "R", "NT 1 F035"),
  rule("2388", "Cálculo del total anticipos de la operación incorrecto", "R", "NT 1 F012"),
  // Documento asociado. El manual da 2416 también a "CDC no informado" y 2419 también a un CDC en
  // un impreso: para esos casos se usan 2402 (H004) y 2418 (H004c), que dicen lo mismo.
  rule("2400", "Documento asociado es obligatorio para el tipo de documento electrónico seleccionado", "R", "MT §12.4 H001, NT 23"),
  rule("2401", "Descripción del tipo de documento asociado no corresponde al código", "R", "MT §12.4 H003"),
  rule("2402", "Número de CDC del DTE referenciado no informado", "R", "MT §12.4 H004"),
  rule("2403", "Número de CDC del DTE referenciado inexistente", "R", "MT §12.4 H004a"),
  rule("2404", "El CDC informado corresponde a un DTE cancelado", "R", "MT §12.4 H004b"),
  rule("2414", "No informar el grupo de documento asociado", "R", "MT §12.4 H001a"),
  rule("2415", "Cantidad incorrecta de documento(s) asociado(s)", "R", "MT §12.4 H001b"),
  rule("2416", "Tipo de documento asociado obligatorio para el tipo de documento electrónico", "R", "MT §12.4 H002"),
  rule("2417", "Sumatoria de los documentos asociados supera el monto total del documento electrónico referenciado", "R", "MT §12.4 H004d"),
  rule("2418", "Número de CDC no requerido para el tipo de documento asociado", "R", "MT §12.4 H004c"),
  rule("2419", "Número de timbrado no requerido para el tipo de documento asociado", "R", "MT §12.4 H005a"),
  rule("2420", "Código de establecimiento no requerido para el tipo de documento asociado", "R", "MT §12.4 H006a"),
  rule("2421", "Código de punto de expedición no requerido para el tipo de documento asociado", "R", "MT §12.4 H007a"),
  rule("2422", "Número del documento no requerido para el tipo de documento asociado", "R", "MT §12.4 H008a"),
  rule("2423", "Tipo de documento impreso no requerido para el tipo de documento asociado", "R", "MT §12.4 H009a"),
  rule("2434", "Tipo de documento asociado no requerido para el tipo de documento electrónico", "R", "MT §12.4 H002a"),
  // Así está en el manual, con el "del para el".
  rule("2438", "Moneda de la operación informada no coincidente con la moneda del para el documento asociado", "R", "MT §12.4 H004f"),
  rule("2439", "El CDC asociado no corresponde al emisor del documento electrónico", "R", "NT 10 H004g, NT 23"),
  rule("2441", "El CDC asociado no corresponde al receptor del documento electrónico", "R", "NT 10 H004h"),
  rule("2443", "El RUC Fusionado no corresponde al emisor del CDC asociado", "R", "NT 23 H018"),
  rule("2444", "El RUC Fusionado no requerido", "R", "NT 23 H018a"),
  rule("2450", "Certificado digital no vigente al momento de firma del DE", "R", "NT 16 I002"),
  rule("2500", "QR no es coincidente con el archivo XML", "R", "MT §12.4 J002"),
  rule("2501", "El hash del código QR incluido en la cadena de caracteres no corresponde al calculado", "R", "MT §12.4 J002a, §13.8.3, NT 10"),
  rule("2502", "URL de consulta de código QR es inválida", "R", "MT §12.4 J002b, §13.8.2, NT 10"),
  // Evento de cancelación
  rule("4000", "La versión no corresponde", "R", "MT §11.6.1 GDE005"),
  rule("4001", "CDC inválido", "R", "MT §11.6.1 GEC002"),
  rule("4002", "CDC no existente en el SIFEN", "R", "MT §11.6.1 GEC002a"),
  rule("4003", "CDC ya se encuentra con el mismo evento solicitado", "R", "MT §11.6.1 GEC002b"),
  rule("4008", "Fecha de firma digital del evento inválida", "R", "MT §11.6.1 GDE004"),
  rule("4009", "Plazo de solicitud de cancelación de una FE extemporáneo", "R", "MT §11.6.1 GDE004a (48 horas)"),
  rule("4010", "Plazo de solicitud de cancelación distinto a una FE es extemporáneo", "R", "MT §11.6.1 GDE004b (168 horas)"),
  // Evento de inutilización
  rule("4052", "Número de timbrado no corresponde al contribuyente", "R", "MT §11.6.2 GEI002a"),
  rule("4065", "Existe DTE en el rango informado", "R", "MT §11.6.2 GEI005"),
  rule("4066", "Existe número inutilizado en el rango solicitado", "R", "MT §11.6.2 GEI005a"),
  rule("4067", "Cantidad de números en el rango es inválida", "R", "MT §11.6.2 GEI006 (hasta 1000 números)"),
  rule("4068", "Número final de rango es inválido", "R", "MT §11.6.2 GEI006a"),
  rule("4069", "Firmador no autorizado para realizar evento", "R", "MT §11.6.2 GDE008"),
  rule("4071", "Fecha de firma digital del evento inválida", "R", "MT §11.6.2 GDE004"),
];

export const RULES: Readonly<Record<string, Rule>> = Object.fromEntries(list.map((r) => [r.code, r]));

export interface RuleHit {
  code: string;
  message: string;
  effect: RuleEffect;
  source: string;
  detail?: string;
}

export function hit(code: string, detail?: string): RuleHit {
  const found = RULES[code];
  if (!found) throw new Error(`Regla desconocida: ${code}`);
  return { ...found, ...(detail ? { detail } : {}) };
}
