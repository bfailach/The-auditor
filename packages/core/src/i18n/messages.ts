import type { Lang } from "./lang.ts";

/**
 * The worker writes its log, its errors and some of its evidence in English, and the
 * database stores them that way. This turns them into the reader's language when they are
 * shown, so one audit reads correctly in both languages and older reports do too.
 *
 * Each pair is [English, Spanish]. {name} stands for anything, and is translated in turn.
 * The English side must match the text in the code: a test fails if it drifts apart.
 */
export const MESSAGES_ES: [en: string, es: string][] = [
  // Live log
  ["Address resolves to a public server", "La dirección apunta a un servidor público"],
  ["robots.txt allows auditing", "robots.txt permite la auditoría"],
  ["No robots.txt found; auditing politely", "No hay robots.txt; se audita con cortesía"],
  ["Opened the home page in headless Chromium", "Página de inicio abierta en Chromium"],
  ["Found {n} linked page to check", "Se encontró {n} página enlazada para revisar"],
  ["Found {n} linked pages to check", "Se encontraron {n} páginas enlazadas para revisar"],
  ["Security: HTTPS, headers, cookies, exposed files", "Seguridad: HTTPS, cabeceras, cookies, archivos expuestos"],
  ["Accessibility: axe-core on page {i} of {n} ({path})", "Accesibilidad: axe-core en la página {i} de {n} ({path})"],
  ["Couldn't check {path}: {error}", "No se pudo revisar {path}: {error}"],
  ["Accessibility and SEO checked on {n} page", "Accesibilidad y SEO revisados en {n} página"],
  ["Accessibility and SEO checked on {n} pages", "Accesibilidad y SEO revisados en {n} páginas"],
  ["SEO: links, sitemap, canonical tags", "SEO: enlaces, mapa del sitio, etiquetas canónicas"],
  ["Performance: Lighthouse on the home page", "Rendimiento: Lighthouse en la página de inicio"],
  ["Performance: Lighthouse gave no score", "Rendimiento: Lighthouse no dio puntuación"],
  ["Performance: Lighthouse score {n}", "Rendimiento: puntuación de Lighthouse {n}"],
  ["Lighthouse didn't finish: {error}", "Lighthouse no terminó: {error}"],
  ["Accessibility could not be measured, so it doesn't count towards the overall score", "No se pudo medir la accesibilidad, así que no cuenta para la puntuación general"],
  ["Performance could not be measured, so it doesn't count towards the overall score", "No se pudo medir el rendimiento, así que no cuenta para la puntuación general"],
  ["Blocked {n} request to private or internal addresses", "Se bloqueó {n} petición a direcciones privadas o internas"],
  ["Blocked {n} requests to private or internal addresses", "Se bloquearon {n} peticiones a direcciones privadas o internas"],
  ["The site reached the auditor's download limit, so some files were not loaded", "El sitio alcanzó el límite de descarga del auditor, así que algunos archivos no se cargaron"],
  ["Scoring and writing the report", "Calculando la puntuación y escribiendo el informe"],

  // Page errors
  ["{what} took longer than {n} s", "{what} tardó más de {n} s"],
  ["Reading the home page", "La lectura de la página de inicio"],
  ["Reading the page", "La lectura de la página"],
  ["The accessibility check", "La revisión de accesibilidad"],
  ["Redirects to {host}, which is not part of this site", "Redirige a {host}, que no es parte de este sitio"],
  ["another address", "otra dirección"],

  // Why an audit stopped
  ["The site took too long to audit, so the auditor stopped.", "La auditoría del sitio tardó demasiado, así que el auditor se detuvo."],
  ["Refused: {reason}.", "Rechazada: {reason}."],
  ["Refused after redirect: {reason}.", "Rechazada tras una redirección: {reason}."],
  ["port {port} is not allowed (only {ports})", "el puerto {port} no está permitido (solo {ports})"],
  ["80 and 443", "80 y 443"],
  ["{host} is an internal name", "{host} es un nombre interno"],
  ["{host} does not resolve", "{host} no existe o no responde"],
  ["{host} points to a private or internal address ({ip})", "{host} apunta a una dirección privada o interna ({ip})"],
  ["This site's robots.txt asks automated tools not to visit this page, so the auditor won't.", "El robots.txt de este sitio pide a las herramientas automáticas que no visiten esta página, así que el auditor no lo hará."],
  ["The home page didn't load: {error}", "La página de inicio no cargó: {error}"],
  ["The home page didn't load.", "La página de inicio no cargó."],
  ["The site answered {status} to the auditor's browser, which usually means it blocks automated visitors. Nothing was audited.", "El sitio respondió {status} al navegador del auditor, lo que suele significar que bloquea las visitas automáticas. No se auditó nada."],
  ["The site answered {status} to the auditor's browser. Nothing was audited.", "El sitio respondió {status} al navegador del auditor. No se auditó nada."],
  ["Audit cancelled.", "Auditoría cancelada."],
  ["Cancelled.", "Cancelada."],
  ["The audit stopped because of an internal error. Try again in a few minutes.", "La auditoría se detuvo por un error interno. Inténtalo de nuevo en unos minutos."],
  ["The audit took too long and was stopped. Try again.", "La auditoría tardó demasiado y se detuvo. Inténtalo de nuevo."],
  ["The audit could not be started. Try again in a minute.", "No se pudo iniciar la auditoría. Inténtalo de nuevo en un minuto."],

  // Starting and cancelling an audit
  ["Enter a website address.", "Escribe la dirección de un sitio web."],
  ["That doesn't look like a website address.", "Eso no parece la dirección de un sitio web."],
  ["Only http and https addresses can be audited.", "Solo se pueden auditar direcciones http y https."],
  ["Addresses with a user name or password can't be audited.", "No se pueden auditar direcciones con usuario o contraseña."],
  ["Use a full public address such as example.com.", "Usa una dirección pública completa, como example.com."],
  ["Only the standard web ports (80 and 443) can be audited.", "Solo se pueden auditar los puertos web estándar (80 y 443)."],
  ["Internal and private addresses can't be audited.", "No se pueden auditar direcciones internas ni privadas."],
  ["That address doesn't exist. Check the spelling.", "Esa dirección no existe. Revisa que esté bien escrita."],
  ["You've run {n} audits in the last hour. Try again a little later.", "Hiciste {n} auditorías en la última hora. Inténtalo de nuevo más tarde."],
  ["The auditor has reached today's limit. Try again tomorrow.", "El auditor alcanzó el límite de hoy. Inténtalo de nuevo mañana."],
  ["The auditor is busy with other audits. Try again in a minute.", "El auditor está ocupado con otras auditorías. Inténtalo de nuevo en un minuto."],
  ["Only the person who started an audit can cancel it, and only while it runs.", "Solo quien inició la auditoría puede cancelarla, y solo mientras está en curso."],
];

/** Evidence is mostly the site's own code and stays as it is. These are the auditor's words in it. */
export const EVIDENCE_ES: [en: string, es: string][] = [
  ["(missing)", "(falta)"],
  ["(no X-Frame-Options or frame-ancestors)", "(sin X-Frame-Options ni frame-ancestors)"],
  ["untrusted certificate", "certificado no confiable"],
  ["expires {date}", "vence el {date}"],
  ['"{title}" ({n} characters)', '"{title}" ({n} caracteres)'],
  ["{url} → no response", "{url} → sin respuesta"],
  // Lighthouse
  ["Est savings of {size}", "Ahorro estimado de {size}"],
];

/** What the known holes in vulnerable-libraries.ts allow. */
export const LIBRARY_RISKS_ES: Record<string, string> = {
  "cross-site scripting when passing HTML to DOM methods": "inyección de scripts (XSS) al pasar HTML a métodos del DOM",
  "prototype pollution in jQuery.extend": "contaminación de prototipos en jQuery.extend",
  "cross-site scripting through widget options": "inyección de scripts (XSS) por las opciones de los widgets",
  "cross-site scripting in checkboxradio labels": "inyección de scripts (XSS) en las etiquetas de checkboxradio",
  "cross-site scripting in tooltip and popover data-template": "inyección de scripts (XSS) en data-template de tooltip y popover",
  "cross-site scripting through <option> in <select>; AngularJS 1.x is also past end of life":
    "inyección de scripts (XSS) mediante <option> en <select>; además, AngularJS 1.x ya no recibe soporte",
  "command injection through template": "inyección de comandos mediante template",
  "slow parsing of long inputs (ReDoS)": "procesamiento lento de textos largos (ReDoS)",
  "remote code execution when compiling untrusted templates": "ejecución remota de código al compilar plantillas no confiables",
  "sanitiser bypass through deep nesting": "elusión del filtro mediante anidamiento profundo",
};

interface Pattern { re: RegExp; names: string[]; es: string }

const compile = (pairs: [string, string][]): Pattern[] =>
  pairs.map(([en, es]) => {
    const names: string[] = [];
    const source = en
      .split(/(\{\w+\})/)
      .map((part) => {
        const name = /^\{(\w+)\}$/.exec(part)?.[1];
        if (!name) return part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        names.push(name);
        return "(.+?)";
      })
      .join("");
    return { re: new RegExp(`^${source}$`), names, es };
  });

const messages = compile(MESSAGES_ES);
const evidence = compile(EVIDENCE_ES);

function translate(text: string, patterns: Pattern[], depth = 0): string {
  for (const { re, names, es } of patterns) {
    const m = re.exec(text);
    if (!m) continue;
    return es.replace(/\{(\w+)\}/g, (_, name) => {
      const value = m[names.indexOf(name) + 1] ?? "";
      return depth < 3 ? translate(value, patterns, depth + 1) : value;
    });
  }
  return text;
}

/** A log line, an error or a page error. Text nobody translated, such as a browser's own error, is left as it is. */
export const translateMessage = (text: string, lang: Lang): string => (lang === "en" ? text : translate(text, messages));

export function translateEvidence(text: string, lang: Lang): string {
  if (lang === "en") return text;
  for (const [en, es] of Object.entries(LIBRARY_RISKS_ES)) {
    if (text.includes(`: ${en} (`)) return text.replace(en, es).replace("; fixed in ", "; corregido en ");
  }
  return translate(text, evidence);
}
