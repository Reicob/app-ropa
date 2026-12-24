// Lo que se le pide a Claude. Usa la cuenta de quien abre la página: no hay clave de API.
import {
  CALORES, CATEGORIAS, COLORES, CORTES, CUELLOS, ESTILOS, GROSORES, REGLA_CAPAS, TEMPORADAS, choques, describirRasgos, limpiarAjuste, limpiarEtiquetas, limpiarHallazgos,
} from "./modelo.js";
import { CORTES_ABAJO, DIBUJOS, MAX_ACENTOS, REGLA_ESTILO, describirDiseno, describirOpiniones } from "./estilo.js";

let sample = null, maxFotos = 0;

export async function prepararIA() {
  sample = window.claude?.use ? await claude.use("sample") : null;
  const limites = sample ? await sample.limits().catch(() => null) : null;
  maxFotos = limites?.images?.maxCount || 0;
  return { texto: Boolean(sample), fotos: maxFotos > 0 };
}
export const fotosPorTanda = () => Math.min(maxFotos, 5);

const CAMPOS = `- categoria: ${CATEGORIAS.map((c) => `${c.id} (${c.nombre})`).join(", ")}
- color, el dominante de la prenda y no del fondo. Es el color real de la tela, sin el tono que le dé la luz: ${Object.keys(COLORES).join(", ")}
- estilos, uno o dos: ${ESTILOS.join(", ")}
- temporadas en las que se lleva: ${TEMPORADAS.join(", ")}
- rasgos, solo para prendas de torso y abrigos; en las demás, null. Sirven para saber qué cabe debajo de qué. capucha: true o false; cuello: ${Object.keys(CUELLOS).join(", ")} (alto si tapa el cuello al cerrarse); grosor: ${Object.keys(GROSORES).join(", ")}; corte: ${Object.keys(CORTES).join(", ")}; calor, lo que abriga de verdad: ${Object.keys(CALORES).join(", ")} (el borreguito o el punto abierto dejan pasar el viento y abrigan poco como chaqueta)
- corte, solo en pantalones, faldas y calzado; en lo demás, null: ${Object.keys(CORTES_ABAJO).join(", ")}. En un pantalón, la anchura de la pierna; en el calzado, ceñido si es fino y bajo, amplio si es voluminoso
- dibujo: ${Object.keys(DIBUJOS).join(", ")}. llamativo si un estampado, un bordado grande o unos colores vivos son lo primero que se ve; detalle si es un logo, un ribete o un bordado pequeño
- acentos, hasta ${MAX_ACENTOS} colores secundarios que se vean bien a distancia, de la misma lista que color; [] si no hay`;

/** Etiqueta hasta `fotosPorTanda()` fotos. Devuelve { ficha, ajuste } por foto; la ficha es null si no se reconoce. */
export async function etiquetar(fotos) {
  const r = await sample.json(
    `Hay ${fotos.length} foto(s), cada una de una prenda de ropa de un armario personal. Etiqueta la prenda principal de cada foto.
Responde solo con un array JSON de ${fotos.length} objetos, en el mismo orden que las fotos:
{"nombre": "nombre corto en español, p. ej. Camisa vaquera", "categoria": "...", "color": "...", "estilos": ["..."], "temporadas": ["..."], "rasgos": {"capucha": false, "cuello": "...", "grosor": "...", "corte": "...", "calor": "..."}, "corte": null, "dibujo": "...", "acentos": [], "puesta": false, "giro": 0, "caja": [x0, y0, x1, y1]}
${CAMPOS}
- puesta: true si la lleva puesta una persona; false si la prenda está sola
- giro: grados en sentido horario (0, 90, 180 o 270) que hay que girar la foto para que el cuello o la cintura de la prenda quede arriba
- caja: rectángulo ajustado que encierra solo la prenda, sin cabeza, manos ni pies, en milésimas del ancho (x) y del alto (y) de la foto, con el origen arriba a la izquierda
Si hay una persona, la prenda principal es la que más destaca: ignora la ropa interior y los calcetines.`,
    // Sin caché: si una foto no se reconoce, volver a pulsar tiene que preguntar de nuevo.
    { images: fotos, cache: false },
  );
  return fotos.map((_, i) => {
    const e = Array.isArray(r) ? r[i] : null;
    return { ficha: limpiarEtiquetas(e), ajuste: limpiarAjuste(e) };
  });
}

/** Compara prendas en hojas de miniaturas numeradas. Devuelve [{ prendas: [índices], principal }]. */
export const agrupar = (hojas, prendas) => sample.json(
  `Estas ${hojas.length} hojas muestran ${prendas.length} fotos numeradas de ropa de una misma persona. A veces hay varias fotos de la misma prenda: extendida, puesta, por detrás o de lado. Encuentra qué fotos son de la misma prenda exacta.
Fíjate en bordados, estampados, bolsillos, costuras, cierres y corte. La luz cambia mucho el color entre fotos: un azul marino puede parecer negro. Dos prendas parecidas pero distintas no van juntas; si dudas, no las agrupes.
Etiquetas orientativas, que pueden fallar: ${prendas.map((p, i) => `${i} ${p.nombre}`).join("; ")}.
Responde solo con un array JSON, o [] si no hay ninguna repetida: [{"prendas": [números de las fotos], "principal": número}]
- principal: la foto donde la prenda se ve más entera y destaca mejor del fondo; si hay varias, la de la prenda sola`,
  { images: hojas, cache: false },
);

/**
 * Busca prendas en los fotogramas de un vídeo. Cada hallazgo trae su ficha y
 * hasta tres `vistas` { foto, caja } con el índice del fotograma. Si Claude falla
 * a mitad, devuelve lo encontrado hasta entonces junto con el `error`.
 */
export async function buscarPrendas(fotos, armario, avance) {
  const n = maxFotos, hallazgos = [];
  const lista = (l) => l.map((p) => `${p.nombre} (${p.color || "sin color"})`).join("; ") || "ninguna";
  for (let i = 0; i < fotos.length; i += n) {
    avance(i / fotos.length);
    const tanda = fotos.slice(i, i + n);
    let r;
    try {
      r = await sample.json(
        `Son ${tanda.length} fotogramas seguidos, numerados de 0 a ${tanda.length - 1}, de un vídeo en el que una persona enseña su ropa desplegada. Haz una lista de las prendas, el calzado y los complementos que se ven, cada uno una sola vez aunque salga en varios fotogramas. Un par de zapatos es una prenda. Ignora muebles, ropa de cama, perchas y lo que solo asome por un borde.
Ya encontradas en este vídeo, no las repitas: ${lista(hallazgos)}.
Ya guardadas en su armario: ${lista(armario)}.
Responde solo con un array JSON, o [] si no hay ninguna:
{"nombre": "nombre corto en español, p. ej. Camisa vaquera", "categoria": "...", "color": "...", "estilos": ["..."], "temporadas": ["..."], "rasgos": {"capucha": false, "cuello": "...", "grosor": "...", "corte": "...", "calor": "..."}, "corte": null, "dibujo": "...", "acentos": [], "repetida": "nombre de la prenda guardada que parece ser la misma, o vacío", "vistas": [{"foto": 0, "caja": [x0, y0, x1, y1]}]}
${CAMPOS}
- vistas: de una a tres, primero donde la prenda se vea más entera y nítida
- caja: rectángulo que encierra toda la prenda, en milésimas del ancho (x) y del alto (y) del fotograma, con el origen arriba a la izquierda`,
        { images: tanda, cache: false },
      );
    } catch (error) { return { hallazgos, error }; }
    for (const h of limpiarHallazgos(r, tanda.length))
      hallazgos.push({ ...h, vistas: h.vistas.map((v) => ({ ...v, foto: v.foto + i })) });
  }
  return { hallazgos, error: null };
}

/** Pide tres outfits para una ocasión, usando solo prendas del armario. */
export async function proponer(prendas, { ocasion, temporada, fijas, opiniones = [] }, signal) {
  const linea = (p, i) =>
    `${i}. ${p.nombre} | ${p.categoria} | ${p.color || "color sin indicar"} | ${(p.estilos || []).join(", ")} | ${(p.temporadas || []).join(", ")} | ${describirRasgos(p)} | ${describirDiseno(p)}`;
  const gustos = describirOpiniones(opiniones, prendas);
  const r = await sample.json(
    `Eres estilista. Propón 3 outfits distintos usando solo prendas de este armario.
Ocasión: ${ocasion || "día normal"}. Temporada: ${temporada || "cualquiera"}.
${fijas.length ? `Todos deben incluir las prendas ${fijas.map((f) => prendas.indexOf(f)).join(", ")}.` : ""}
Cada outfit lleva como mucho una prenda de cada categoría (hasta 3 complementos). Un vestido sustituye a arriba y abajo. Incluye calzado si hay.
${REGLA_CAPAS}
${REGLA_ESTILO}
${gustos ? `Lo que ha opinado de otros conjuntos, y manda sobre lo anterior:\n${gustos}\n` : ""}Varía entre propuestas: no repitas la misma chaqueta o el mismo pantalón si hay otros que encajen.

Armario (número. nombre | categoría | color | estilos | temporadas | cómo sienta | diseño):
${prendas.map(linea).join("\n")}

Responde solo con un array JSON: [{"nombre": "título corto en español", "prendas": [números], "porque": "una frase en español"}]`,
    { signal, cache: false },
  );
  const ideas = (Array.isArray(r) ? r : [])
    .map((o) => ({
      nombre: String(o?.nombre || "Outfit").slice(0, 60),
      porque: String(o?.porque || "").slice(0, 240),
      prendas: [...new Set(Array.isArray(o?.prendas) ? o.prendas : [])].map((n) => prendas[n]).filter(Boolean),
    }))
    .filter((o) => o.prendas.length > 1);
  // Si Claude se salta la regla de las capas, esa idea no se enseña. Lo que ha fijado la persona se respeta.
  return ideas.filter((o) => choques(o.prendas).every((c) => fijas.includes(c.dentro) && fijas.includes(c.fuera)));
}

export function textoError(e) {
  return {
    not_granted: "No has dado permiso para usar Claude en esta página. Recarga si quieres activarlo.",
    sampling_disabled: "Claude no está disponible para tu cuenta en esta página.",
    rate_limited: "Has llegado al límite de uso de Claude. Prueba más tarde.",
    session_expired: "Tu sesión ha caducado. Vuelve a entrar en Claude.",
    quota_exceeded: "El almacén está lleno. Elimina prendas que ya no uses para seguir guardando.",
    quota_or_state: "El almacén está lleno. Elimina prendas que ya no uses para seguir guardando.",
  }[e?.code] || "Claude no ha podido responder. Prueba otra vez.";
}
