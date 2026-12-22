// Lo que se le pide a Claude. Usa la cuenta de quien abre la página: no hay clave de API.
import { CATEGORIAS, COLORES, ESTILOS, TEMPORADAS, limpiarEtiquetas, limpiarHallazgos } from "./modelo.js";

let sample = null, maxFotos = 0;

export async function prepararIA() {
  sample = window.claude?.use ? await claude.use("sample") : null;
  const limites = sample ? await sample.limits().catch(() => null) : null;
  maxFotos = limites?.images?.maxCount || 0;
  return { texto: Boolean(sample), fotos: maxFotos > 0 };
}
export const fotosPorTanda = () => Math.min(maxFotos, 5);

const CAMPOS = `- categoria: ${CATEGORIAS.map((c) => `${c.id} (${c.nombre})`).join(", ")}
- color, el dominante de la prenda y no del fondo: ${Object.keys(COLORES).join(", ")}
- estilos, uno o dos: ${ESTILOS.join(", ")}
- temporadas en las que se lleva: ${TEMPORADAS.join(", ")}`;

/** Etiqueta hasta `fotosPorTanda()` fotos. Devuelve una ficha, o null, por foto. */
export async function etiquetar(fotos) {
  const r = await sample.json(
    `Hay ${fotos.length} foto(s), cada una de una prenda de ropa de un armario personal. Etiqueta la prenda principal de cada foto.
Responde solo con un array JSON de ${fotos.length} objetos, en el mismo orden que las fotos:
{"nombre": "nombre corto en español, p. ej. Camisa vaquera", "categoria": "...", "color": "...", "estilos": ["..."], "temporadas": ["..."]}
${CAMPOS}`,
    { images: fotos, modelTier: "quick" },
  );
  return fotos.map((_, i) => limpiarEtiquetas(Array.isArray(r) ? r[i] : null));
}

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
{"nombre": "nombre corto en español, p. ej. Camisa vaquera", "categoria": "...", "color": "...", "estilos": ["..."], "temporadas": ["..."], "repetida": "nombre de la prenda guardada que parece ser la misma, o vacío", "vistas": [{"foto": 0, "caja": [x0, y0, x1, y1]}]}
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
export async function proponer(prendas, { ocasion, temporada, fijas }, signal) {
  const linea = (p, i) =>
    `${i}. ${p.nombre} | ${p.categoria} | ${p.color || "color sin indicar"} | ${(p.estilos || []).join(", ")} | ${(p.temporadas || []).join(", ")}`;
  const r = await sample.json(
    `Eres estilista. Propón 3 outfits distintos usando solo prendas de este armario.
Ocasión: ${ocasion || "día normal"}. Temporada: ${temporada || "cualquiera"}.
${fijas.length ? `Todos deben incluir las prendas ${fijas.map((f) => prendas.indexOf(f)).join(", ")}.` : ""}
Cada outfit lleva como mucho una prenda de cada categoría (hasta 3 complementos). Un vestido sustituye a arriba y abajo. Incluye calzado si hay.

Armario (número. nombre | categoría | color | estilos | temporadas):
${prendas.map(linea).join("\n")}

Responde solo con un array JSON: [{"nombre": "título corto en español", "prendas": [números], "porque": "una frase en español"}]`,
    { signal, cache: false },
  );
  return (Array.isArray(r) ? r : [])
    .map((o) => ({
      nombre: String(o?.nombre || "Outfit").slice(0, 60),
      porque: String(o?.porque || "").slice(0, 240),
      prendas: [...new Set(Array.isArray(o?.prendas) ? o.prendas : [])].map((n) => prendas[n]).filter(Boolean),
    }))
    .filter((o) => o.prendas.length > 1);
}

export function textoError(e) {
  return {
    not_granted: "No has dado permiso para usar Claude en esta página. Recarga si quieres activarlo.",
    sampling_disabled: "Claude no está disponible para tu cuenta en esta página.",
    rate_limited: "Has llegado al límite de uso de Claude. Prueba más tarde.",
    session_expired: "Tu sesión ha caducado. Vuelve a entrar en Claude.",
  }[e?.code] || "Claude no ha podido responder. Prueba otra vez.";
}
