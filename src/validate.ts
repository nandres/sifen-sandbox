import type { Element } from "@xmldom/xmldom";

import { cdcBody, isCdcCheckDigitValid, isCdcShape, modulo11 } from "./identifiers.js";
import { checkQr } from "./qr.js";
import { hit, type RuleHit } from "./rules.js";
import { verifySignature } from "./signature.js";
import { checkAmounts, fixed, show } from "./totals.js";
import type { Numbering, Store } from "./store.js";
import { HOUR, parseLocal } from "./time.js";
import { DSIG_NS, MalformedXmlError, SIFEN_NS, XSI_NS, descendant, descendants, parseXml, text } from "./xml.js";
import { SCHEMA_DE, type SchemaSet } from "./xsd.js";

export type DocumentStatus = "Aprobado" | "Aprobado con observación" | "Rechazado";

export interface DocumentOutcome {
  status: DocumentStatus;
  results: RuleHit[];
  cdc?: string;
  digest?: string;
  protAut?: string;
  /** Avisos que no cambian la respuesta; quedan en el historial del simulador. */
  notes?: string[];
}

export interface ValidationContext {
  store: Store;
  schemas: SchemaSet;
  cscs: ReadonlyMap<string, string>;
  checkCertificateRuc: boolean;
}

const TIPOS_DE: Readonly<Record<string, string>> = {
  "1": "Factura electrónica",
  "2": "Factura electrónica de exportación",
  "3": "Factura electrónica de importación",
  "4": "Autofactura electrónica",
  "5": "Nota de crédito electrónica",
  "6": "Nota de débito electrónica",
  "7": "Nota de remisión electrónica",
  "8": "Comprobante de retención electrónico",
};
const TIPOS_EMISION: Readonly<Record<string, string>> = { "1": "Normal", "2": "Contingencia" };
const MOTIVOS_NOTA: Readonly<Record<string, string>> = {
  "1": "Devolución y Ajuste de precios",
  "2": "Devolución",
  "3": "Descuento",
  "4": "Bonificación",
  "5": "Crédito incobrable",
  "6": "Recupero de costo",
  "7": "Recupero de gasto",
  "8": "Ajuste de precio",
};
const TIPOS_ASOCIADO: Readonly<Record<string, string>> = { "1": "Electrónico", "2": "Impreso", "3": "Constancia Electrónica" };
/**
 * Qué se puede asociar a cada tipo de documento (MT §12.4 H001a): el tipo con que empieza el CDC si el
 * asociado es electrónico, o el tipo de documento impreso (H009). A una factura, una nota de remisión o
 * una factura de anticipo; a las notas de crédito, de débito y de remisión, solo una factura.
 */
const ASOCIABLES: Readonly<Record<string, { cdc: readonly string[]; impreso: readonly string[] }>> = {
  "1": { cdc: ["07", "01"], impreso: ["4", "1"] },
  "5": { cdc: ["01"], impreso: ["1"] },
  "6": { cdc: ["01"], impreso: ["1"] },
  "7": { cdc: ["01"], impreso: ["1"] },
};
/** Campos del documento impreso que no van en un asociado electrónico o en una constancia (MT §12.4 H005a a H009a). */
const SOLO_IMPRESO: readonly (readonly [string, string])[] = [
  ["dNTimDI", "2419"],
  ["dEstDocAso", "2420"],
  ["dPExpDocAso", "2421"],
  ["dNumDocAso", "2422"],
  ["iTipoDocAso", "2423"],
];
const TEST_LEGEND = "DOCUMENTO ELECTRÓNICO SIN VALOR COMERCIAL NI FISCAL - GENERADO EN AMBIENTE DE PRUEBA";
const SYSTEM_LAUNCH = Date.parse("2018-11-22T00:00:00-03:00");

const rejected = (rejection: RuleHit, cdc?: string, digest?: string): DocumentOutcome => ({
  status: "Rechazado",
  results: [rejection],
  ...(cdc ? { cdc } : {}),
  ...(digest ? { digest } : {}),
});

function checkForm(rde: string): RuleHit | undefined {
  if (rde !== rde.trim() || />\s+</.test(rde)) {
    return hit("0105", "Hay espacios o saltos de línea entre los campos del XML");
  }
  if (/<\/?[\w.-]+:[\w.-]+[\s>/]/.test(rde)) return hit("0106", "Hay elementos con prefijo; deben usar el namespace por defecto");

  const namespaces = [...rde.matchAll(/\sxmlns(?::[\w.-]+)?\s*=\s*["']([^"']*)["']/g)].map((m) => m[1] ?? "");
  const unexpected = namespaces.find((ns) => ![SIFEN_NS, DSIG_NS, XSI_NS].includes(ns));
  return unexpected === undefined ? undefined : hit("0104", `Namespace no esperado: ${unexpected}`);
}

function checkIssuer(de: Element, ctx: ValidationContext, sync: boolean): RuleHit | undefined {
  const ruc = text(de, "dRucEm") ?? "";
  const dv = text(de, "dDVEmi") ?? "";
  if (modulo11(ruc) !== Number(dv)) return hit("1253", `Para el RUC ${ruc} el dígito es ${modulo11(ruc)}, no ${dv}`);

  const entry = ctx.store.ruc(ruc);
  if (!entry.existe) return hit("1250", `RUC ${ruc}`);
  if (entry.estado !== "ACT") return hit("1252", `RUC ${ruc} en estado ${entry.estado}`);
  if (sync && !entry.usaServicioSincrono) return hit("1264", `RUC ${ruc}`);
  return undefined;
}

// La NT 21 fijó 35 millones desde 2024 y la NT 24, 7 millones desde 2025, en los dos ambientes.
function innominadoLimit(now: number): number {
  if (now >= Date.parse("2025-01-01T00:00:00-03:00")) return 7_000_000;
  if (now >= Date.parse("2024-01-01T00:00:00-03:00")) return 35_000_000;
  return 60_000_000;
}

function checkOperation(de: Element, now: number): RuleHit | undefined {
  const tipo = text(de, "iTiDE");
  if (text(de, "iTipTra") && tipo !== "1" && tipo !== "4") return hit("1216");
  if (tipo === "4" && text(de, "cMoneOpe") !== "PYG") return hit("1213");

  const receiver = descendant(de, "gDatRec");
  if (!receiver) return undefined;
  const natural = text(receiver, "iNatRec");
  const operation = text(receiver, "iTiOpe");
  const idType = text(receiver, "iTipIDRec");
  const idNumber = text(receiver, "dNumIDRec");

  if (tipo !== "4" && natural === "2" && operation !== "2" && operation !== "4") {
    return hit("1300", "Un receptor no contribuyente debe tener operación B2C o B2F");
  }
  if (natural === "2" && !idType) return hit("1335");
  if (natural === "2" && operation !== "4" && !idNumber) return hit("1314");
  if (natural === "1" && idNumber) return hit("1334");
  if (idType === "5") {
    if (tipo === "5" || tipo === "6" || tipo === "7") return hit("1331", "Innominado no se admite en notas de crédito, débito o remisión");
    if (operation !== "2") return hit("1333", "Innominado solo se admite en operaciones B2C");
    const limit = innominadoLimit(now);
    const total = Math.max(Number(text(de, "dTotalGs") ?? 0), Number(text(de, "dTotGralOpe") ?? 0));
    if (text(de, "iTipTra") !== "13" && total >= limit) {
      return hit("1321", `Innominado se admite por debajo de ${limit.toLocaleString("es-PY")} guaraníes`);
    }
  }
  return undefined;
}

function checkDates(de: Element, now: number): RuleHit | undefined {
  const issued = parseLocal(text(de, "dFeEmiDE"));
  if (issued === undefined) return hit("1150", "dFeEmiDE no se pudo interpretar");
  if (issued < SYSTEM_LAUNCH) return hit("1156");
  if (now - issued > 720 * HOUR) return hit("1150", "La emisión tiene más de 720 horas");
  if (issued - now > 120 * HOUR) return hit("1151", "La emisión está más de 120 horas adelantada");
  return undefined;
}

function checkTimbrado(de: Element, ctx: ValidationContext): RuleHit | undefined {
  const ruc = text(de, "dRucEm") ?? "";
  const numero = text(de, "dNumTim") ?? "";
  const start = parseLocal(text(de, "dFeIniT"));
  const issued = parseLocal(text(de, "dFeEmiDE"));
  if (start !== undefined && issued !== undefined && issued < start) {
    return hit("1103", "La emisión es anterior al inicio de vigencia del timbrado");
  }
  // Sin timbrados cargados se aceptan todos: nada de esto existe fuera de la base de la DNIT.
  const ownTimbrados = [...ctx.store.timbrados.values()].filter((t) => t.ruc === ruc);
  if (ownTimbrados.length === 0) return undefined;
  const found = ownTimbrados.find((t) => t.numero === numero);
  if (!found) return hit("1101", `Timbrado ${numero} no corresponde al RUC ${ruc}`);
  if (!found.activo) return hit("1104", `Timbrado ${numero}`);
  return undefined;
}

export function timbradoKey(de: Element): string {
  return ["iTiDE", "dNumTim", "dNumDoc", "iTipEmi", "dEst", "dPunExp", "dSerieNum"].map((name) => text(de, name) ?? "").join("|");
}

/** La numeración de un DE o de un evento de inutilización: los dos usan los mismos nombres de campo. */
export function numberingOf(root: Element): Numbering {
  return {
    tipo: text(root, "iTiDE") ?? "",
    timbrado: text(root, "dNumTim") ?? "",
    establecimiento: text(root, "dEst") ?? "",
    punto: text(root, "dPunExp") ?? "",
    serie: text(root, "dSerieNum") ?? "",
  };
}

/** Quién recibe el documento: el RUC si es contribuyente; si no, su documento de identidad. */
function receiverOf(de: Element): string {
  const receiver = descendant(de, "gDatRec");
  if (!receiver) return "";
  if (text(receiver, "iNatRec") === "1") return `RUC ${text(receiver, "dRucRec") ?? ""}`;
  return `documento tipo ${text(receiver, "iTipIDRec") ?? ""} n.º ${text(receiver, "dNumIDRec") ?? ""}`;
}

/** E5: el grupo de la nota de crédito o de débito va en esos dos tipos y en ningún otro (MT §12.4 E400 a E402). */
function checkCreditNote(de: Element, tipo: string): RuleHit | undefined {
  const group = descendant(de, "gCamNCDE");
  const nota = tipo === "5" || tipo === "6";
  if (nota && !group) return hit("1450");
  if (!group) return undefined;
  if (!nota) return hit("1451");
  const motivo = text(group, "iMotEmi") ?? "";
  const expected = MOTIVOS_NOTA[motivo];
  return text(group, "dDesMotEmi") === expected ? undefined : hit("1452", `Para ${motivo} es "${expected ?? ""}"`);
}

/**
 * Grupo H, en el orden del manual. Del documento asociado electrónico se valida todo lo que tiene
 * código; de los impresos y las constancias, solo su tipo y los campos que no les corresponden.
 */
function checkAssociated(de: Element, tipo: string, store: Store): RuleHit | undefined {
  const groups = descendants(de, "gCamDEAsoc");
  if (groups.length === 0) return ["4", "5", "6", "8"].includes(tipo) ? hit("2400") : undefined;
  for (const group of groups) {
    const kind = wrongKind(tipo, group);
    if (kind) return kind;
  }
  if (groups.length > 1 && ["4", "5", "6"].includes(tipo)) {
    return hit("2415", `Llegaron ${groups.length}; este tipo de documento lleva uno solo`);
  }
  for (const group of groups) {
    const problem = checkAssociatedGroup(de, tipo, group, store);
    if (problem) return problem;
  }
  return undefined;
}

/** H001a: el tipo del asociado sale del comienzo del CDC o, si es impreso, del H009. */
function wrongKind(tipo: string, group: Element): RuleHit | undefined {
  const allowed = ASOCIABLES[tipo];
  if (!allowed) return undefined;
  const cdc = text(group, "dCdCDERef");
  const printed = text(group, "iTipoDocAso");
  switch (text(group, "iTipDocAso")) {
    case "1":
      if (!cdc || allowed.cdc.includes(cdc.slice(0, 2))) return undefined;
      return hit("2414", `El CDC asociado empieza con ${cdc.slice(0, 2)}; para este tipo de documento va ${allowed.cdc.join(" o ")}`);
    case "2":
      if (!printed || allowed.impreso.includes(printed)) return undefined;
      return hit("2414", `El documento impreso es de tipo ${printed}; para este tipo de documento va ${allowed.impreso.join(" o ")}`);
    default:
      return undefined;
  }
}

function checkAssociatedGroup(de: Element, tipo: string, group: Element, store: Store): RuleHit | undefined {
  const kind = text(group, "iTipDocAso") ?? "";
  const cdc = text(group, "dCdCDERef");
  if (tipo === "4" && kind !== "3") return hit("2416", "La autofactura se asocia a una constancia electrónica");
  if (["1", "5", "6", "7"].includes(tipo) && kind === "3") return hit("2434", "Este tipo de documento no se asocia a una constancia");
  if (text(group, "dDesTipDocAso") !== TIPOS_ASOCIADO[kind]) return hit("2401", `Para ${kind} es "${TIPOS_ASOCIADO[kind] ?? ""}"`);
  if (kind === "1" && !cdc) return hit("2402");
  if (kind !== "1" && cdc) return hit("2418", "El CDC va solo si el documento asociado es electrónico");
  if (kind === "1" && cdc) {
    const problem = checkAssociatedDocument(de, tipo, group, cdc, store);
    if (problem) return problem;
  }
  if (kind !== "2") {
    const extra = SOLO_IMPRESO.find(([name]) => text(group, name) !== undefined);
    if (extra) return hit(extra[1], `${extra[0]} va solo si el documento asociado es impreso`);
  }
  const fusionado = text(group, "dRucFus");
  if (fusionado && cdc) {
    const issuer = store.documents.get(cdc)?.ruc;
    if (issuer !== undefined && issuer !== fusionado) return hit("2443", `El CDC asociado es del RUC ${issuer}`);
  }
  if (fusionado && !["5", "6", "7"].includes(tipo)) return hit("2444", "dRucFus va solo en notas de crédito, de débito o de remisión");
  return undefined;
}

/** H004a a H004h: el asociado electrónico tiene que estar aprobado en el simulador y corresponder a este documento. */
function checkAssociatedDocument(de: Element, tipo: string, group: Element, cdc: string, store: Store): RuleHit | undefined {
  const associated = store.documents.get(cdc);
  if (!associated) return hit("2403", `El simulador no tiene aprobado el CDC ${cdc}`);
  if (associated.cancelled) return hit("2404", `CDC ${cdc}`);
  const invoice = associated.tipo === "1";
  if (tipo === "5" && invoice) {
    // Cuentan esta nota y las anteriores que siguen vigentes; una nota cancelada deja de restar.
    const notes = [...store.documents.values()].filter((d) => d.tipo === "5" && !d.cancelled && d.asociados.includes(cdc));
    const credited = notes.reduce((sum, note) => sum + fixed(note.total), fixed(text(de, "dTotGralOpe")));
    if (credited > fixed(associated.total)) {
      return hit("2417", `Con esta, las notas de crédito suman ${show(credited)} y la factura es de ${associated.total}`);
    }
  }
  const currency = text(de, "cMoneOpe") ?? "";
  if (["1", "5", "6"].includes(tipo) && invoice && associated.moneda !== currency) {
    return hit("2438", `La factura asociada está en ${associated.moneda} y este documento en ${currency}`);
  }
  // NT 23: con una fusión, el asociado puede ser del RUC fusionado.
  if (associated.ruc !== text(de, "dRucEm") && associated.ruc !== text(group, "dRucFus")) {
    return hit("2439", `El CDC asociado es del RUC ${associated.ruc}`);
  }
  const receiver = receiverOf(de);
  if (associated.receptor !== receiver) {
    return hit("2441", `El documento asociado es para ${associated.receptor}; este, para ${receiver}`);
  }
  return undefined;
}

/** Valida un rDE en el orden del manual y registra el documento si queda aprobado. */
export async function validateDocument(rde: string, ctx: ValidationContext, options: { sync: boolean }): Promise<DocumentOutcome> {
  const form = checkForm(rde);
  if (form) return rejected(form);

  let document;
  try {
    document = parseXml(rde);
  } catch (error) {
    if (error instanceof MalformedXmlError) return rejected(hit("0160", error.message.slice(0, 200)));
    throw error;
  }
  if (document.documentElement?.localName !== "rDE") return rejected(hit("0101", "La raíz debe ser rDE"));

  const version = text(document, "dVerFor");
  if (version !== undefined && version !== "150") return rejected(hit("0163", `dVerFor es ${version}; se simula la versión 150`));

  const schema = await ctx.schemas.validate(SCHEMA_DE, rde);
  if (!schema.valid) return rejected(hit("0160", schema.errors[0]?.slice(0, 200)));

  const de = descendant(document, "DE") as Element;
  const cdc = de.getAttribute("Id") ?? "";

  const signature = verifySignature(rde, cdc);
  if (signature.rejection) return rejected(signature.rejection, isCdcShape(cdc) ? cdc : undefined);
  const digest = signature.digest ?? "";
  // NT 16: el RUC va en SerialNumber (persona jurídica) o en SubjectAlternativeName (persona física).
  const certificate = signature.certificate;
  if (ctx.checkCertificateRuc && !`${certificate?.subject}${certificate?.altName}`.includes(text(de, "dRucEm") ?? "")) {
    return rejected(hit("0142", certificate?.subject), cdc, digest);
  }

  if (!isCdcCheckDigitValid(cdc)) return rejected(hit("1003", `CDC ${cdc}`), cdc, digest);
  const issuedText = text(de, "dFeEmiDE") ?? "";
  const body = cdcBody({
    iTiDE: text(de, "iTiDE") ?? "",
    dRucEm: text(de, "dRucEm") ?? "",
    dDVEmi: text(de, "dDVEmi") ?? "",
    dEst: text(de, "dEst") ?? "",
    dPunExp: text(de, "dPunExp") ?? "",
    dNumDoc: text(de, "dNumDoc") ?? "",
    iTipCont: text(de, "iTipCont") ?? "",
    fecha: issuedText.slice(0, 10).replaceAll("-", ""),
    iTipEmi: text(de, "iTipEmi") ?? "",
    dCodSeg: text(de, "dCodSeg") ?? "",
  });
  if (body !== cdc.slice(0, 43)) {
    return rejected(hit("1000", `El CDC debería empezar con ${body}`), cdc, digest);
  }

  const tipoEmision = text(de, "iTipEmi") ?? "";
  if (tipoEmision === "2") return rejected(hit("1050", "La contingencia todavía no está habilitada"), cdc, digest);
  const descEmision = text(de, "dDesTipEmi");
  if (descEmision !== TIPOS_EMISION[tipoEmision]) {
    return rejected(hit("1051", `Para ${tipoEmision} es "${TIPOS_EMISION[tipoEmision] ?? ""}"`), cdc, digest);
  }
  const tipo = text(de, "iTiDE") ?? "";
  const descTipo = text(de, "dDesTiDE");
  if (descTipo !== TIPOS_DE[tipo]) return rejected(hit("1100", `Para ${tipo} es "${TIPOS_DE[tipo] ?? ""}"`), cdc, digest);

  const { store } = ctx;
  if (store.documents.has(cdc)) return rejected(hit("1001", `CDC ${cdc}`), cdc, digest);
  const key = timbradoKey(de);
  const duplicateOf = store.timbradoKeys.get(key);
  if (duplicateOf) return rejected(hit("1002", `Coincide con el CDC ${duplicateOf}`), cdc, digest);
  const numeracion = numberingOf(de);
  const numero = Number(text(de, "dNumDoc") ?? "");
  const disabled = store.disabledOverlap(numeracion, numero, numero);
  if (disabled) {
    return rejected(hit("1109", `El número ${numero} está en el rango inutilizado del ${disabled.desde} al ${disabled.hasta}`), cdc, digest);
  }

  const now = store.now();
  const signed = parseLocal(text(de, "dFecFirma"));
  if (signed !== undefined && signed > now) return rejected(hit("1004"), cdc, digest);

  const dates = checkDates(de, now);
  if (dates) return rejected(dates, cdc, digest);
  const issuer = checkIssuer(de, ctx, options.sync);
  if (issuer) return rejected(issuer, cdc, digest);
  const operation = checkOperation(de, now);
  if (operation) return rejected(operation, cdc, digest);
  const timbrado = checkTimbrado(de, ctx);
  if (timbrado) return rejected(timbrado, cdc, digest);
  const creditNote = checkCreditNote(de, tipo);
  if (creditNote) return rejected(creditNote, cdc, digest);

  const amounts = checkAmounts(de);
  if (amounts) return rejected(amounts, cdc, digest);
  const associated = checkAssociated(de, tipo, store);
  if (associated) return rejected(associated, cdc, digest);

  if (certificate && signed !== undefined && (signed < certificate.validFrom || signed > certificate.validTo)) {
    return rejected(hit("2450", "Certificado expirado o todavía no vigente a la fecha de la firma"), cdc, digest);
  }

  const receiver = text(de, "dRucRec");
  const qr = checkQr(
    text(document, "dCarQR"),
    {
      cdc,
      fechaEmision: issuedText,
      receptor: receiver ? `dRucRec=${receiver}` : `dNumIDRec=${text(de, "dNumIDRec") ?? "0"}`,
      totalGeneral: text(de, "dTotGralOpe") ?? "0",
      totalIva: text(de, "dTotIVA") ?? "0",
      items: descendants(de, "gCamItem").length,
      digest,
    },
    ctx.cscs,
  );
  if (qr) return rejected(qr, cdc, digest);

  const results: RuleHit[] = [];
  if (signed !== undefined && now - signed > 72 * HOUR) {
    results.push(hit("1005", "Pasaron más de 72 horas desde la firma"));
  }
  const status: DocumentStatus = results.length > 0 ? "Aprobado con observación" : "Aprobado";
  if (results.length === 0) results.push(hit("0260"));

  // Guía de Pruebas de la DNIT, §2. No figura como validación con código: queda como aviso.
  const notes = [text(de, "dNomEmi"), text(de, "dDesProSer")].every((value) => value?.includes(TEST_LEGEND))
    ? []
    : [`En el ambiente oficial de pruebas, dNomEmi y el primer ítem deben decir "${TEST_LEGEND}"`];

  const protAut = store.nextProtAut();
  store.documents.set(cdc, {
    cdc,
    xml: rde,
    digest,
    protAut,
    status,
    ruc: text(de, "dRucEm") ?? "",
    tipo,
    numeracion,
    numero,
    moneda: text(de, "cMoneOpe") ?? "",
    total: text(de, "dTotGralOpe") ?? "0",
    receptor: receiverOf(de),
    asociados: descendants(de, "gCamDEAsoc").flatMap((group) => text(group, "dCdCDERef") ?? []),
    approvedAt: now,
    cancelled: false,
  });
  store.timbradoKeys.set(key, cdc);
  return { status, results, cdc, digest, protAut, ...(notes.length ? { notes } : {}) };
}
