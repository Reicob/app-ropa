// Almacén de la demo: vive en memoria y se reinicia al recargar. Misma interfaz que app/js/datos.js.
import { ROPA } from "../ropa.js";

export async function abrirAlmacen() {
  const fotos = new Map(ROPA.map((r) => [r.id, URL.createObjectURL(new Blob([r.svg], { type: "image/svg+xml" }))]));
  const ahora = Date.now();
  const cols = { prendas: new Map(), outfits: new Map(), uniones: new Map(), opiniones: new Map(), perfil: new Map(), compras: new Map() }, oyentes = {};
  ROPA.forEach(({ svg, ...r }, i) => cols.prendas.set(r.id, { ...r, original: r.id, recorte: r.id, conFondo: false, revisada: true, creada: ahora - i }));
  [["Domingo en el mercado", ["jersey-marinero", "vaquero-azul", "zapatillas-blancas", "gorra-marino"]],
    ["Cena de invierno", ["abrigo-camel", "jersey-burdeos", "pantalon-gris", "botas-marrones", "bufanda-rayas"]],
    ["Primer café", ["camisa-rayas", "chino-beige", "zapatillas-rojas", "cinturon-cuero"]],
  ].forEach(([nombre, prendas], i) => cols.outfits.set(`o${i}`, { id: `o${i}`, nombre, prendas, creado: ahora - i }));
  const avisar = (col) => oyentes[col]?.([...cols[col].values()], false);
  return {
    escuchar: (col, f) => { oyentes[col] = f; avisar(col); },
    guardar: async (col, doc) => { cols[col].set(doc.id, doc); avisar(col); },
    borrar: async (col, id) => { cols[col].delete(id); avisar(col); },
    subirFoto: async (blob) => { const ref = crypto.randomUUID(); fotos.set(ref, URL.createObjectURL(blob)); return ref; },
    borrarFoto: async (ref) => { fotos.delete(ref); },
    urlFoto: (ref) => fotos.get(ref) || "",
  };
}
