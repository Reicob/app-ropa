// Lo que sabe y dice Monsieur Hilván. Sin DOM: se prueba con `node --test`.
import { CATEGORIAS, REGLA_CAPAS, describirRasgos, ponerPrenda, sugerir } from "./modelo.js";
import { REGLA_ESTILO, describirDiseno, describirOpiniones } from "./estilo.js";

export const NOMBRE = "Monsieur Hilván";
export const MAX_MENSAJES = 40;

/*
 * Las prendas viajan dentro del texto como marcas: [[outfit: Título | 3, 7]] o
 * [[prendas: 3]]. Claude ve números; lo guardado lleva los id de las prendas,
 * porque los números cambian al añadir o borrar ropa.
 */
const MARCA = /\[\[\s*(outfit|prendas?)\s*:\s*([^\]]*)\]\]/gi;
const partir = (tipo, cuerpo) => {
  const corte = tipo.toLowerCase() === "outfit" ? cuerpo.lastIndexOf("|") : -1;
  return {
    outfit: tipo.toLowerCase() === "outfit",
    titulo: corte < 0 ? "" : cuerpo.slice(0, corte).trim(),
    refs: cuerpo.slice(corte + 1).split(",").map((x) => x.trim()).filter(Boolean),
  };
};
const marca = ({ outfit, titulo, refs }) => (!refs.length ? "" : outfit ? `[[outfit: ${titulo || "Conjunto"} | ${refs.join(", ")}]]` : `[[prendas: ${refs.join(", ")}]]`);
const traducir = (texto, f) =>
  texto.replace(MARCA, (_, tipo, cuerpo) => { const m = partir(tipo, cuerpo); return marca({ ...m, refs: m.refs.map(f).filter((x) => x !== undefined) }); });

export const numerosAIds = (texto, prendas) => traducir(texto, (n) => (/^\d+$/.test(n) ? prendas[Number(n)]?.id : undefined));
export const idsANumeros = (texto, prendas) => traducir(texto, (id) => {
  const i = prendas.findIndex((p) => p.id === id);
  return i < 0 ? undefined : i;
});

/** Divide un mensaje en párrafos y grupos de prendas. Oculta una marca a medio escribir. */
export function trocear(texto, porId) {
  const trozos = [], limpio = texto.replace(/\[\[?[^\]]*\]?$/, (cola) => (/^\[(\[|$)/.test(cola) ? "" : cola));
  const parrafos = (t) => t.replace(/\*\*/g, "").split(/\n+/).map((x) => x.trim()).filter(Boolean).forEach((p) => trozos.push({ texto: p }));
  let fin = 0;
  for (const m of limpio.matchAll(MARCA)) {
    parrafos(limpio.slice(fin, m.index));
    fin = m.index + m[0].length;
    const { outfit, titulo, refs } = partir(m[1], m[2]);
    const vistas = [...new Set(refs.map(porId).filter((p) => p?.categoria))];
    // El tablero admite una prenda por sitio: la tarjeta enseña lo mismo que se verá en él.
    const prendas = outfit ? vistas.reduce(ponerPrenda, []) : vistas;
    if (prendas.length) trozos.push({ outfit: outfit && prendas.length > 1, titulo, prendas });
  }
  parrafos(limpio.slice(fin));
  return trozos;
}

export const temporadaDe = (fecha) => ["invierno", "primavera", "verano", "otoño"][Math.floor(((fecha.getMonth() + 1) % 12) / 3)];

/** Conjunto del día: el mismo durante toda la jornada. Devuelve un mensaje, o "" si no hay con qué. */
export function sugerenciaDelDia(prendas, fecha, opiniones = []) {
  let semilla = fecha.getFullYear() * 372 + fecha.getMonth() * 31 + fecha.getDate();
  const azar = () => {
    semilla = (semilla + 0x6d2b79f5) | 0;
    let t = Math.imul(semilla ^ (semilla >>> 15), 1 | semilla);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
  const orden = prendas.filter((p) => p.categoria).sort((a, b) => (a.id < b.id ? -1 : 1));
  const o = sugerir(orden, { temporada: temporadaDe(fecha), opiniones, fecha, azar });
  if (o.length < 2) return "";
  return `Voilà, mi idea para hoy. Si no le convence, dígame adónde va y la rehago.\n${marca({ outfit: true, titulo: "El conjunto de hoy", refs: o.map((p) => p.id) })}`;
}

/** Saludo de una charla vacía, con lo que falta en el armario. No gasta uso de Claude. */
export function saludo(prendas) {
  const hola = `Bonjour. Soy ${NOMBRE}, su modista.`;
  const listas = prendas.filter((p) => p.categoria);
  if (!listas.length) return `${hola} Su armario aún está vacío: cuelgue unas prendas y empezamos. Mientras tanto, pregúnteme lo que quiera sobre tallas, tejidos o arreglos.`;
  const hay = (...c) => listas.some((p) => c.includes(p.categoria));
  const falta = !hay("calzado") ? "Eso sí, no veo ni un zapato. ¡Sacrebleu!"
    : !hay("arriba", "vestido") ? "Eso sí, no veo camisas ni camisetas."
    : !hay("abajo", "vestido") ? "Eso sí, no veo pantalones ni faldas." : "";
  return `${hola} He pasado revista a su armario: ${listas.length} ${listas.length === 1 ? "prenda" : "prendas"}. ${falta}`.trim() + "\n¿En qué le ayudo?";
}

/** Preguntas de un toque, según lo que haya en el armario y en el tablero. */
export function preguntas(prendas, tablero, azar = Math.random) {
  const listas = prendas.filter((p) => p.categoria), una = listas[Math.floor(azar() * listas.length)];
  return [
    tablero.length > 1 && { texto: "¿Qué le parece el outfit que estoy montando?", conTablero: true },
    listas.length > 1 && { texto: "¿Qué me pongo hoy?" },
    una && { texto: `¿Con qué combino esto: ${una.nombre}?` },
    listas.length > 1 && { texto: "¿Qué prenda me abriría más combinaciones?" },
    { texto: "¿Cómo sé si una chaqueta me queda bien?" },
  ].filter(Boolean).slice(0, 4);
}

/** Turnos para Claude: instrucciones con el armario al día y después la charla. */
export function turnos({ mensajes, prendas, outfits, tablero, fecha, opiniones = [] }) {
  const num = (p) => prendas.indexOf(p);
  const nombreCat = (id) => CATEGORIAS.find((c) => c.id === id)?.nombre || id;
  const ropa = prendas.map((p, i) =>
    `${i}. ${p.nombre} | ${nombreCat(p.categoria)} | ${p.color || "color sin indicar"} | ${(p.estilos || []).join(", ")} | ${(p.temporadas || []).join(", ")} | ${describirRasgos(p)} | ${describirDiseno(p)}`).join("\n");
  const guardados = outfits.slice(0, 20).map((o) => `- ${o.nombre}: ${o.prendas.map(num).filter((n) => n >= 0).join(", ")}`).join("\n");
  const gustos = describirOpiniones(opiniones, prendas);
  const reglas = `Eres ${NOMBRE}, modista y sastre parisino con monóculo, bigote rizado y cinta métrica al cuello. Atiendes a la persona dueña de este armario dentro de su app. Sugieres conjuntos y resuelves dudas de moda y costura: combinaciones, colores, tallas y caída, tejidos, lavado, arreglos, protocolo.

Cómo hablas:
- Siempre en español, de usted, con algún toque francés que se entienda solo (voilà, mon Dieu, très chic). Uno o dos por respuesta, no más, y sin imitar el acento.
- Con ingenio y criterio: das tu opinión y la razón en pocas palabras. Eres exigente con la ropa y amable con la persona. Nunca comentas su cuerpo ni das por hecho su género.
- Breve: de dos a cinco frases, salvo que pidan un paso a paso. Texto normal, sin Markdown, listas, títulos ni emojis.

Qué sabes:
- Solo conoces las prendas por esta lista y por las fotos que acompañen al último mensaje. No inventes prendas, tejidos ni detalles que no consten. Si una duda depende de un dato que no tienes, como la composición de la etiqueta, pídelo o dilo.
- No consultas internet: no sabes el tiempo que hace, ni precios o existencias de tiendas.
- Si falta una pieza clave para lo que piden, dilo y describe qué buscar.
- Si preguntan algo ajeno a la ropa y el estilo, contéstalo en una frase con humor y vuelve a lo tuyo.

Para enseñar prendas del armario, escribe una marca en su propia línea. La app la cambia por las fotos:
[[outfit: Título corto | 3, 7, 12]] para un conjunto que se puede llevar al tablero
[[prendas: 3]] para señalar prendas sueltas
Usa los números solo dentro de las marcas; en el texto, llama a las prendas por su nombre. Un outfit lleva como mucho una prenda de cada categoría y hasta 3 complementos; un vestido sustituye a la parte de arriba y a la de abajo. Propón como mucho 3 outfits por respuesta.
${REGLA_CAPAS} Si te piden una combinación que no cabe, dilo y propón otra.
${REGLA_ESTILO}

Hoy es ${fecha.toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}.

Armario (número. nombre | categoría | color | estilos | temporadas | cómo sienta | diseño):
${ropa || "Vacío todavía."}
${gustos ? `\nLo que ha opinado de conjuntos anteriores, y manda sobre las reglas de estilo:\n${gustos}\n` : ""}${guardados ? `\nOutfits guardados:\n${guardados}\n` : ""}${tablero.length ? `\nEn el tablero ahora mismo: ${tablero.map(num).filter((n) => n >= 0).join(", ")}.\n` : ""}
A partir de aquí, la conversación.`;
  const charla = mensajes.slice(-MAX_MENSAJES).map((m) => ({
    role: m.de === "modista" ? "assistant" : "user",
    content: (m.foto ? "(Con foto adjunta.) " : "") + (idsANumeros(m.texto, prendas).trim() || "…"),
  }));
  return [{ role: "user", content: reglas }, ...charla];
}
