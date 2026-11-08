import type { ServiceDefinition } from "./services.js";
import { SIFEN_NS, escapeXml } from "./xml.js";
import { SCHEMA_WS } from "./xsd.js";

/** Root element of each answer, as declared in the official WS_*.xsd files. */
export const RESPONSE_ROOT: Readonly<Record<string, string>> = {
  rEnviDe: "rRetEnviDe",
  rEnvioLote: "rResEnviLoteDe",
  rEnviConsLoteDe: "rResEnviConsLoteDe",
  rEnviConsDeRequest: "rEnviConsDeResponse",
  rEnviConsRUC: "rResEnviConsRUC",
  rEnviEventoDe: "rRetEnviEventoDe",
};

/** Path, under the control API, where the official XSD files are served. */
export const XSD_ROUTE = "/xsd/";

/** Only plain XSD file names: no folders, so nothing outside the schema directory can be read. */
export const isSchemaFileName = (name: string): boolean => /^[A-Za-z0-9_.-]+\.xsd$/.test(name) && !name.startsWith(".");

/**
 * WSDL 1.1 with a SOAP 1.2 document/literal binding for one service.
 *
 * It is written for this simulator, not copied from SIFEN: the messages are the official request and
 * response elements, imported from the same XSD files the simulator validates against, so clients
 * that generate code from a WSDL (JAX-WS, CXF, .NET svcutil, zeep) build exactly the envelopes it accepts.
 */
export function buildWsdl(definition: ServiceDefinition, path: string, baseUrl: string, controlPath: string): string {
  const request = definition.root;
  const response = RESPONSE_ROOT[request];
  const schema = SCHEMA_WS[request];
  if (!response || !schema) {
    throw new RangeError(`Sin WSDL para ${request}`);
  }

  const name = definition.name;
  const address = `${baseUrl}${path}`;
  const schemaLocation = `${baseUrl}${controlPath}${XSD_ROUTE}${schema}`;

  return `<?xml version="1.0" encoding="UTF-8"?>
<!-- sifen-sandbox: WSDL del simulador para ${escapeXml(name)}. No es el WSDL oficial de SIFEN. -->
<wsdl:definitions name="${escapeXml(name)}"
    targetNamespace="${SIFEN_NS}"
    xmlns:wsdl="http://schemas.xmlsoap.org/wsdl/"
    xmlns:soap12="http://schemas.xmlsoap.org/wsdl/soap12/"
    xmlns:xs="http://www.w3.org/2001/XMLSchema"
    xmlns:tns="${SIFEN_NS}">
  <wsdl:types>
    <xs:schema targetNamespace="${SIFEN_NS}-wsdl" elementFormDefault="qualified">
      <xs:import namespace="${SIFEN_NS}" schemaLocation="${escapeXml(schemaLocation)}"/>
    </xs:schema>
  </wsdl:types>
  <wsdl:message name="${request}Message">
    <wsdl:part name="parameters" element="tns:${request}"/>
  </wsdl:message>
  <wsdl:message name="${response}Message">
    <wsdl:part name="parameters" element="tns:${response}"/>
  </wsdl:message>
  <wsdl:portType name="${name}PortType">
    <wsdl:operation name="${name}">
      <wsdl:input message="tns:${request}Message"/>
      <wsdl:output message="tns:${response}Message"/>
    </wsdl:operation>
  </wsdl:portType>
  <wsdl:binding name="${name}Soap12Binding" type="tns:${name}PortType">
    <soap12:binding style="document" transport="http://schemas.xmlsoap.org/soap/http"/>
    <wsdl:operation name="${name}">
      <soap12:operation soapAction="" style="document"/>
      <wsdl:input><soap12:body use="literal"/></wsdl:input>
      <wsdl:output><soap12:body use="literal"/></wsdl:output>
    </wsdl:operation>
  </wsdl:binding>
  <wsdl:service name="${name}Service">
    <wsdl:port name="${name}Port" binding="tns:${name}Soap12Binding">
      <soap12:address location="${escapeXml(address)}"/>
    </wsdl:port>
  </wsdl:service>
</wsdl:definitions>
`;
}
