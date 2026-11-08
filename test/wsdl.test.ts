import { DOMParser } from "@xmldom/xmldom";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { RESPONSE_ROOT } from "../src/wsdl.js";
import { NS, PATHS, consultaRucRequest, start, type Running } from "./helpers.js";

const WSDL_NS = "http://schemas.xmlsoap.org/wsdl/";
const SOAP12_WSDL_NS = "http://schemas.xmlsoap.org/wsdl/soap12/";
const XS_NS = "http://www.w3.org/2001/XMLSchema";

let sandbox: Running;

beforeAll(async () => {
  sandbox = await start();
});
afterAll(() => sandbox.close());

const parse = (xml: string) => new DOMParser().parseFromString(xml, "application/xml");
const first = (doc: ReturnType<typeof parse>, ns: string, name: string) => doc.getElementsByTagNameNS(ns, name)[0];

describe("WSDL", () => {
  for (const [label, path] of Object.entries(PATHS)) {
    it(`${label}: GET devuelve un WSDL que apunta al mismo servicio y a los XSD oficiales`, async () => {
      const response = await fetch(`${sandbox.base}${path}?wsdl`);
      expect(response.status).toBe(200);
      expect(response.headers.get("content-type")).toContain("text/xml");

      const doc = parse(await response.text());
      const definitions = doc.documentElement;
      expect(definitions?.namespaceURI).toBe(WSDL_NS);
      expect(definitions?.getAttribute("targetNamespace")).toBe(NS);

      const address = first(doc, SOAP12_WSDL_NS, "address");
      expect(address?.getAttribute("location")).toBe(`${sandbox.base}${path}`);

      const binding = first(doc, SOAP12_WSDL_NS, "binding");
      expect(binding?.getAttribute("style")).toBe("document");

      const parts = [...Array.from(doc.getElementsByTagNameNS(WSDL_NS, "part"))].map((part) => part.getAttribute("element")?.replace("tns:", ""));
      expect(parts).toHaveLength(2);
      const [request, answer] = parts as [string, string];
      expect(RESPONSE_ROOT[request]).toBe(answer);

      // El XSD importado existe en el simulador y declara los dos elementos del mensaje.
      const location = first(doc, XS_NS, "import")?.getAttribute("schemaLocation") ?? "";
      expect(location.startsWith(`${sandbox.base}/__sandbox/xsd/`)).toBe(true);
      const schema = await fetch(location);
      expect(schema.status).toBe(200);
      const schemaText = await schema.text();
      expect(schemaText).toContain(`name="${request}"`);
      expect(schemaText).toContain(`name="${answer}"`);
    });
  }

  it("sin ?wsdl también responde el WSDL, y el POST sigue funcionando", async () => {
    const wsdl = await fetch(`${sandbox.base}${PATHS.consultaRuc}`);
    expect(wsdl.status).toBe(200);
    expect(await wsdl.text()).toContain("siConsRUCService");

    const answer = await sandbox.post(PATHS.consultaRuc, consultaRucRequest("80000001"));
    expect(answer.status).toBe(200);
    expect(answer.body).toContain("rResEnviConsRUC");
  });

  it("los XSD incluidos se resuelven por ruta relativa", async () => {
    const included = await fetch(`${sandbox.base}/__sandbox/xsd/SIFEN_Types_v141.xsd`);
    expect(included.status).toBe(200);
  });

  it("no deja leer archivos fuera de la carpeta de esquemas", async () => {
    for (const name of ["..%2Fpackage.json", "../package.json", "package.json", ".hidden.xsd", "no-existe.xsd"]) {
      const response = await fetch(`${sandbox.base}/__sandbox/xsd/${name}`);
      expect(response.status, name).toBe(404);
    }
  });

  it("otros métodos siguen dando 405", async () => {
    const response = await fetch(`${sandbox.base}${PATHS.recibe}`, { method: "PUT", body: "x" });
    expect(response.status).toBe(405);
  });
});
