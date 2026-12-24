// Datos y reglas del armario. Sin DOM: se prueba con `node --test`.
import { afinidadEstilo, ajuste as ajusteEstilo, aprender, esVaquero, limpiarDiseno } from "./estilo.js";

export const CATEGORIAS = [
  { id: "arriba", nombre: "Camisetas y camisas", cuelga: true },
  { id: "capa", nombre: "Jerséis y sudaderas", cuelga: true },
  { id: "abrigo", nombre: "Chaquetas y abrigos", cuelga: true },
  { id: "vestido", nombre: "Vestidos y monos", cuelga: true },
  { id: "abajo", nombre: "Pantalones y faldas", cuelga: true },
  { id: "calzado", nombre: "Calzado", cuelga: false },
  { id: "complemento", nombre: "Complementos", cuelga: false },
];
export const COLORES = {
  negro: "#1b1b1d", blanco: "#ffffff", gris: "#8c8f94", beige: "#d9c6a5", marrón: "#7a4f2e",
  "azul marino": "#1d2b53", azul: "#2f6fde", verde: "#3b8b4e", amarillo: "#f2c230",
  naranja: "#ee7b28", rojo: "#cf2a30", rosa: "#ee8fb0", morado: "#7a4bb0",
  granate: "#6d1f2c", celeste: "#9cc4e8",
};
export const ESTILOS = ["casual", "elegante", "deportivo", "trabajo", "fiesta"];
export const TEMPORADAS = ["primavera", "verano", "otoño", "invierno"];
export const MAX_COMPLEMENTOS = 3;

const NEUTROS = new Set(["negro", "blanco", "gris", "beige", "marrón", "azul marino"]);
const RUEDA = { rojo: 0, naranja: 1, amarillo: 2, verde: 4, azul: 7, morado: 9, rosa: 11, granate: 0, celeste: 7 };
const esCategoria = (id) => CATEGORIAS.some((c) => c.id === id);

/** Nombre del color más parecido a un RGB de 0 a 255. */
export function nombreColor(r, g, b) {
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  const v = max / 255, s = max ? d / max : 0;
  let h = 0;
  if (d) h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h *= 60;
  if (v < 0.2) return "negro";
  if (s < 0.13) return v > 0.82 ? "blanco" : v < 0.3 ? "negro" : "gris";
  if (h >= 190 && h < 260) return v < 0.45 ? (s < 0.25 ? "gris" : "azul marino") : v > 0.75 && s < 0.45 ? "celeste" : "azul";
  if (h >= 12 && h < 50 && s < 0.45 && v > 0.65) return "beige";
  if (h >= 10 && h < 50 && v < 0.65) return "marrón";
  if (h < 12 || h >= 345) return s < 0.5 && v > 0.7 ? "rosa" : v < 0.5 ? "granate" : "rojo";
  if (h < 40) return "naranja";
  if (h < 68) return "amarillo";
  if (h < 190) return "verde";
  if (h < 300) return "morado";
  return "rosa";
}

const aLineal = (v) => (v <= 10.3 ? v / 3294.6 : ((v / 255 + 0.055) / 1.055) ** 2.4);
const aSrgb = (v) => 255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);

/**
 * Tablas para compensar el color de la luz de una foto, o null si no hace falta.
 * Toma como blanco lo más claro del borde (sábana, pared), que no es la prenda.
 * Corrige solo una parte, porque ese fondo casi nunca es blanco puro.
 * `px` son los píxeles RGBA de la foto reducida a `lado` × `lado`.
 */
export function compensarLuz(px, lado, fuerza = 0.7) {
  const margen = lado * 0.18, claros = [];
  for (let y = 0; y < lado; y++)
    for (let x = 0; x < lado; x++) {
      if (x >= margen && x < lado - margen && y >= margen && y < lado - margen) continue;
      const i = (y * lado + x) * 4, rgb = [px[i], px[i + 1], px[i + 2]];
      if (Math.max(...rgb) >= 250 || Math.min(...rgb) <= 15) continue; // Quemados o a oscuras.
      const l = rgb.map(aLineal);
      if (Math.max(...l) < Math.min(...l) * 4) claros.push(l); // Un fondo de color no sirve de blanco.
    }
  if (claros.length < lado) return null;
  const suma = (l) => l[0] + l[1] + l[2];
  claros.sort((a, b) => suma(b) - suma(a)).length = Math.ceil(claros.length / 4);
  const luz = [0, 1, 2].map((k) => claros.map((l) => l[k]).sort((a, b) => a - b)[claros.length >> 1]);
  const gan = luz.map((v) => Math.min(1.6, Math.max(0.6, luz[1] / v)) ** fuerza);
  if (gan.every((g) => Math.abs(g - 1) < 0.03)) return null;
  const brillo = (l) => l[0] * 0.2126 + l[1] * 0.7152 + l[2] * 0.0722;
  const igual = brillo(luz) / brillo(luz.map((v, k) => v * gan[k]));
  return gan.map((g) => Uint8ClampedArray.from({ length: 256 }, (_, v) => aSrgb(Math.min(1, aLineal(v) * g * igual))));
}

/** Convierte en ficha válida lo que devuelva la IA; null si no sirve. */
export function limpiarEtiquetas(e) {
  if (!e || typeof e !== "object" || !esCategoria(e.categoria)) return null;
  const rasgos = tieneRasgos(e.categoria) && limpiarRasgos(e.rasgos);
  const lista = (v, validos) => (Array.isArray(v) ? validos.filter((x) => v.includes(x)) : []);
  return {
    nombre: String(e.nombre || "Prenda").trim().slice(0, 60) || "Prenda",
    categoria: e.categoria,
    ...(e.color in COLORES ? { color: e.color } : {}),
    estilos: lista(e.estilos, ESTILOS),
    temporadas: lista(e.temporadas, TEMPORADAS),
    ...(rasgos && Object.keys(rasgos).length ? { rasgos } : {}),
    ...limpiarDiseno(e, e.categoria, COLORES),
  };
}

/** Añade una prenda al outfit y retira las que ocupan su sitio. */
export function ponerPrenda(outfit, prenda) {
  if (outfit.some((p) => p.id === prenda.id)) return outfit;
  const fuera = (p) => {
    if (prenda.categoria === "vestido") return ["vestido", "arriba", "abajo"].includes(p.categoria);
    if (p.categoria === "vestido") return ["arriba", "abajo"].includes(prenda.categoria);
    return prenda.categoria !== "complemento" && p.categoria === prenda.categoria;
  };
  let resto = outfit.filter((p) => !fuera(p));
  if (prenda.categoria === "complemento") {
    const comp = resto.filter((p) => p.categoria === "complemento");
    if (comp.length >= MAX_COMPLEMENTOS) resto = resto.filter((p) => p !== comp[0]);
  }
  return [...resto, prenda];
}

export function armonia(a, b) {
  if (!a || !b) return 0.6;
  const na = NEUTROS.has(a), nb = NEUTROS.has(b);
  if (na && nb) return a === b ? 0.75 : 0.95;
  if (na || nb) return 1;
  if (a === b) return 0.65;
  const d = Math.abs(RUEDA[a] - RUEDA[b]), dist = Math.min(d, 12 - d);
  return dist <= 1 ? 0.7 : dist >= 5 ? 0.5 : dist === 4 ? 0.3 : 0.4;
}

/** El color con el que cuenta para combinar: un vaquero azul hace de neutro. */
const colorDe = (p) => (esVaquero(p) ? "azul marino" : p.color);

/** Nota de 0 a 1 según los colores y los estilos, de dos en dos. */
export function puntuar(outfit) {
  let suma = 0, pares = 0;
  for (let i = 0; i < outfit.length; i++)
    for (let j = i + 1; j < outfit.length; j++) {
      const a = outfit[i], b = outfit[j];
      suma += armonia(colorDe(a), colorDe(b)) * 0.5 + afinidadEstilo(a.estilos, b.estilos) * 0.5;
      pares++;
    }
  return pares ? suma / pares : 0;
}

// ---------- Capas ----------
export const CUELLOS = { bajo: "Bajo o redondo", camisa: "De camisa o solapa", alto: "Alto" };
export const GROSORES = { fino: "Fino", medio: "Medio", grueso: "Grueso" };
export const CORTES = { "ceñido": "Ceñido", recto: "Recto", amplio: "Amplio" };
export const CALORES = { poco: "Poco", medio: "Medio", mucho: "Mucho" };
const CAPAS = ["arriba", "vestido", "capa", "abrigo"]; // De dentro afuera.
export const tieneRasgos = (categoria) => CAPAS.includes(categoria);

const RASGOS_NORMALES = {
  arriba: { cuello: "bajo", grosor: "fino", corte: "recto", calor: "poco" },
  vestido: { cuello: "bajo", grosor: "fino", corte: "recto", calor: "poco" },
  capa: { cuello: "bajo", grosor: "medio", corte: "recto", calor: "medio" },
  abrigo: { cuello: "camisa", grosor: "medio", corte: "recto", calor: "medio" },
};
/** Cómo sienta una prenda de torso; lo que no conste se supone por su categoría y su nombre. Null para el resto. */
export const rasgosDe = (p) => (tieneRasgos(p.categoria)
  ? { capucha: /capucha/i.test(p.nombre || ""), ...RASGOS_NORMALES[p.categoria], ...p.rasgos } : null);

export function limpiarRasgos(r) {
  if (!r || typeof r !== "object") return null;
  const uno = (campo, validos) => (Object.hasOwn(validos, r[campo]) ? { [campo]: r[campo] } : {});
  return {
    ...(typeof r.capucha === "boolean" ? { capucha: r.capucha } : {}),
    ...uno("cuello", CUELLOS), ...uno("grosor", GROSORES), ...uno("corte", CORTES), ...uno("calor", CALORES),
  };
}

/** Por qué una prenda no puede ir encima de otra: { motivo, nota }. Con nota 1 no cabe; con menos, solo abulta. */
function roce(a, b) {
  const [dentro, fuera] = CAPAS.indexOf(a.categoria) < CAPAS.indexOf(b.categoria) ? [a, b] : [b, a];
  const d = rasgosDe(dentro), f = rasgosDe(fuera);
  if (!d || !f || dentro.categoria === fuera.categoria) return null;
  const no = (motivo, nota = 1) => ({ dentro, fuera, motivo, nota });
  if (f.cuello === "alto" && d.capucha) return no("la capucha no cabe bajo un cuello alto");
  if (f.cuello === "alto" && d.cuello === "alto") return no("se juntan dos cuellos altos");
  if (f.corte === "ceñido" && d.grosor !== "fino") return no("va ceñida y debajo hay una prenda con volumen");
  if (f.corte === "ceñido" && d.corte === "amplio") return no("va ceñida y la de debajo es amplia");
  if (d.grosor === "grueso" && (f.corte === "recto" || f.grosor === "grueso")) return no("abulta mucho", 0.2);
  return null;
}
const roces = (outfit) => outfit.flatMap((a, i) => outfit.slice(i + 1).map((b) => roce(a, b))).filter(Boolean);
/** Las parejas del outfit que no se pueden llevar una encima de otra. */
export const choques = (outfit) => roces(outfit).filter((r) => r.nota === 1);

/** Los rasgos en palabras, para Claude. */
export function describirRasgos(p) {
  const r = rasgosDe(p);
  return r ? `${r.capucha ? "con capucha, " : ""}cuello ${r.cuello}, ${r.grosor}, corte ${r.corte}, abriga ${r.calor}` : "";
}
export const REGLA_CAPAS = "Las capas tienen que caber una encima de otra. Una prenda de cuello alto no va sobre una con capucha ni sobre otro cuello alto. Una prenda ceñida solo va sobre prendas finas que no sean amplias. Sobre una prenda gruesa, mejor un abrigo amplio que no sea grueso. Con frío, el abrigo tiene que abrigar: lo que abriga poco no sirve de abrigo de invierno. Si ninguna chaqueta encaja, deja el conjunto sin chaqueta.";

const VECINAS = { invierno: ["otoño"], "otoño": ["invierno", "primavera"], primavera: ["otoño", "verano"], verano: ["primavera"] };

/**
 * Propone un outfit. Respeta `fijas`, solo pone capas que quepan unas sobre otras
 * y prefiere la ropa de la temporada, aunque admite la de la vecina. Elige al azar
 * entre las mejores combinaciones y da menos peso a lo que salió en `recientes`,
 * que son listas de ids, de la última a la más antigua. `opiniones` son las de la
 * persona sobre conjuntos anteriores y mandan sobre las reglas de estilo.
 */
export function sugerir(prendas, { fijas = [], temporada = "", estilo = "", recientes = [], opiniones = [], fecha = new Date(), azar = Math.random } = {}) {
  const gusto = aprender(opiniones, prendas);
  const ajuste = (p) => (!temporada || !p.temporadas?.length || p.temporadas.includes(temporada) ? 1
    : p.temporadas.some((t) => VECINAS[temporada].includes(t)) ? 0.6 : 0);
  const vale = (p) => ajuste(p) > 0 && (!estilo || !p.estilos?.length || p.estilos.includes(estilo));
  const de = (cat) => {
    const todas = prendas.filter((p) => p.categoria === cat);
    const buenas = todas.filter(vale);
    return buenas.length ? buenas : ["arriba", "abajo", "calzado"].includes(cat) ? todas : [];
  };
  const grupos = Object.fromEntries(CATEGORIAS.map((c) => [c.id, de(c.id)]));
  const veces = new Map();
  recientes.forEach((ids, i) => ids.forEach((id) => veces.set(id, (veces.get(id) || 0) + 1 / (1 + i / 3))));
  // Lo que abriga una chaqueta pesa según el frío que haga.
  const calienta = (p) => (["capa", "abrigo"].includes(p.categoria)
    && { invierno: { poco: 0.15, mucho: 1.5 }, verano: { medio: 0.4, mucho: 0.1 } }[temporada]?.[rasgosDe(p).calor]) || 1;
  const peso = (p) => (ajuste(p) || 0.3) * calienta(p) / (1 + 2 * (veces.get(p.id) || 0));
  const elegir = (lista, valor) => {
    let r = azar() * lista.reduce((n, x) => n + valor(x), 0);
    return lista.find((x) => (r -= valor(x)) < 0) || lista.at(-1);
  };
  const hay = (cat) => fijas.some((p) => p.categoria === cat);
  const frio = temporada === "invierno" ? 0.9 : temporada === "verano" ? 0 : 0.45;
  const clave = (ids) => [...ids].sort().join();
  const ultima = clave(recientes[0] || []);
  const vistos = new Map();
  for (let i = 0; i < 200; i++) {
    let o = [...fijas];
    const anadir = (cat, prob = 1) => {
      if (hay(cat) || azar() >= prob) return;
      const caben = grupos[cat].filter((p) => !choques([p, ...o]).some((c) => c.dentro === p || c.fuera === p));
      if (caben.length) o = ponerPrenda(o, elegir(caben, peso));
    };
    const conjunto = grupos.arriba.length && grupos.abajo.length;
    const conVestido = hay("vestido") ||
      (!hay("arriba") && !hay("abajo") && grupos.vestido.length > 0 && (!conjunto || azar() < 0.3));
    if (conVestido) anadir("vestido");
    else { anadir("arriba"); anadir("abajo"); }
    anadir("calzado");
    // Unas veces manda el abrigo y otras el jersey, para que ninguno deje siempre fuera al otro.
    for (const cat of azar() < 0.5 ? ["capa", "abrigo"] : ["abrigo", "capa"]) anadir(cat, frio);
    anadir("complemento", 0.5);
    const id = clave(o.map((p) => p.id));
    if (!o.length) continue;
    if (vistos.has(id)) { vistos.get(id).veces++; continue; }
    vistos.set(id, { o, veces: 1, nota: puntuar(o) + ajusteEstilo(o, fecha) + gusto(o) - roces(o).reduce((n, r) => n + r.nota, 0) - (id === ultima ? 5 : 0) });
  }
  if (!vistos.size) return [];
  const mejor = Math.max(...[...vistos.values()].map((v) => v.nota));
  return elegir([...vistos.values()], (v) => v.veces * Math.exp((v.nota - mejor) * 8)).o;
}

/** Posición de cada prenda en el tablero, en % de su ancho y su alto. */
export function componer(outfit) {
  const tiene = (c) => outfit.some((p) => p.categoria === c);
  const izquierda = tiene("abrigo") || tiene("capa");
  const derecha = tiene("complemento") || tiene("calzado");
  const x = izquierda ? 35 : derecha ? 16 : 28;
  const w = izquierda ? 38 : 46;
  let n = 0;
  return outfit.map((prenda) => {
    const caja = {
      arriba: [x, 4, w, 44], abajo: [x, tiene("arriba") ? 47 : 24, w, 49], vestido: [x, 5, w, 88],
      abrigo: [2, 4, 34, tiene("capa") ? 46 : 58], capa: [2, tiene("abrigo") ? 52 : 8, 33, 42],
      calzado: [izquierda ? 73 : 66, 74, izquierda ? 25 : 30, 21],
    }[prenda.categoria] || [izquierda ? 75 : 68, 5 + 23 * n++, izquierda ? 22 : 27, 20];
    return { prenda, caja };
  });
}

/** Dos fotogramas, en grises, que muestran casi lo mismo. */
export function esParecida(a, b) {
  let suma = 0;
  for (let i = 0; i < a.length; i++) suma += Math.abs(a[i] - b[i]);
  return suma / a.length < 7;
}

const cajaValida = (c) => Array.isArray(c) && c.length === 4 &&
  c.every((n) => Number.isFinite(n) && n >= 0 && n <= 1000) && c[2] - c[0] > 30 && c[3] - c[1] > 30;

/** Cómo hay que tratar la foto de una prenda, según la IA. */
export function limpiarAjuste(e) {
  const puesta = e?.puesta === true;
  return {
    puesta,
    giro: !puesta && [90, 180, 270].includes(e?.giro) ? e.giro : 0,
    caja: puesta && cajaValida(e.caja) ? e.caja : null,
  };
}

const FAMILIAS = [["arriba", "capa", "abrigo", "vestido"], ["abajo"], ["calzado"], ["complemento"]];

/**
 * Listas de hasta `max` prendas entre las que buscar repetidas. Si una familia no
 * cabe en una, se parte en bloques y se cruzan de dos en dos, para que toda prenda
 * nueva se compare con todas las demás.
 */
export function tandasPorComparar(prendas, nuevas, max) {
  return FAMILIAS.flatMap((f) => {
    const suyas = prendas.filter((p) => f.includes(p.categoria));
    const lista = [...suyas.filter((p) => nuevas.has(p.id)), ...suyas.filter((p) => !nuevas.has(p.id))];
    if (lista.length < 2 || !nuevas.has(lista[0].id)) return [];
    if (lista.length <= max) return [lista];
    const mitad = Math.floor(max / 2), bloques = [];
    for (let i = 0; i < lista.length; i += mitad) bloques.push(lista.slice(i, i + mitad));
    return bloques.flatMap((a, i) => (nuevas.has(a[0].id) ? bloques.slice(i + 1).map((b) => [...a, ...b]) : []));
  });
}

/** Junta los grupos que comparten alguna prenda. Manda la principal del primero. */
export function fusionarGrupos(grupos) {
  const salida = [];
  for (const g of grupos) {
    const toca = salida.filter((o) => o.ids.some((id) => g.ids.includes(id)));
    const [base, ...resto] = toca.length ? toca : [{ ...g, ids: [] }];
    base.ids = [...new Set([base, ...resto, g].flatMap((o) => o.ids))];
    if (!toca.length) salida.push(base);
    for (const r of resto) salida.splice(salida.indexOf(r), 1);
  }
  return salida;
}

/**
 * Convierte los grupos que da la IA (índices de `lista`) en propuestas de unión.
 * Ignora los que no tocan nada nuevo y los que ya se propusieron.
 */
export function limpiarGrupos(r, lista, nuevas, previas) {
  const usadas = new Set();
  return (Array.isArray(r) ? r : []).flatMap((g) => {
    const ids = [...new Set(Array.isArray(g?.prendas) ? g.prendas : [])].map((n) => lista[n]?.id).filter((id) => id && !usadas.has(id));
    const repetida = previas.some((u) => ids.every((id) => u.ids.includes(id)));
    if (ids.length < 2 || repetida || !ids.some((id) => nuevas.has(id))) return [];
    ids.forEach((id) => usadas.add(id));
    // De principal, mejor una foto de la prenda sola.
    const suyas = ids.map((id) => lista.find((p) => p.id === id));
    const elegida = suyas.find((p) => p === lista[g.principal]) || suyas[0];
    return [{ ids, principal: (elegida.puesta && suyas.find((p) => !p.puesta) || elegida).id }];
  });
}

/** Une prendas en una: las demás quedan enteras dentro de `vistas`, para poder separarlas. */
export function unir(principal, otras) {
  const vistas = new Map((principal.vistas || []).map((v) => [v.id, v]));
  for (const { vistas: suyas = [], ...p } of otras) for (const v of [p, ...suyas]) if (v.id !== principal.id) vistas.set(v.id, v);
  return { ...principal, vistas: [...vistas.values()] };
}

/** Saca una vista de la prenda. Devuelve [la prenda, la que se separa]. */
export function separar(prenda, id) {
  return [{ ...prenda, vistas: prenda.vistas.filter((v) => v.id !== id) }, prenda.vistas.find((v) => v.id === id)];
}

/**
 * ¿Hay un recorte en el que se ve solo la prenda? El de una foto puesta incluye a
 * la persona, salvo que se haya hecho dentro de la caja de la prenda (`limpia`).
 */
export const sinModelo = (f) => Boolean(f.recorte) && !f.conFondo && (!f.puesta || Boolean(f.limpia));

const fotosDe = (p) => [p, ...(p.vistas || [])];
/** La foto que enseña la prenda sin nadie dentro; null si solo hay fotos puestas sin recortar. */
export const fotoSuelta = (p) =>
  fotosDe(p).find((f) => sinModelo(f) || (f.conFondo && !f.puesta)) || fotosDe(p).find((f) => !f.puesta) || null;
/** Las fotos en las que se ve la prenda puesta. */
export const fotosPuestas = (p) => fotosDe(p).filter((f) => f.puesta);
export const haySuelta = (p) => fotosDe(p).some((f) => !f.puesta);

/** Cambia si en una foto (la principal o una de las vistas) la prenda sale puesta. */
export const marcarPuesta = (p, id, puesta) => (id
  ? { ...p, vistas: p.vistas.map((v) => (v.id === id ? { ...v, puesta, limpia: false } : v)) }
  : { ...p, puesta, limpia: false, ...(puesta ? { revisada: false } : {}) }); // Hay que volver a recortarla.

/** Texto para buscar: sin tildes ni mayúsculas. */
export const sinTildes = (t) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** Los campos de `ahora` que no valen lo mismo que en `antes`. */
export const soloCambios = (antes, ahora) =>
  Object.fromEntries(Object.entries(ahora).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(antes[k])));

/** Lo que falta por poner en `ahora` de una ficha pedida cuando la prenda estaba como en `antes`: lo tocado a mano manda. */
export const fichaPendiente = (ficha, antes, ahora) => {
  if (ahora.categoria) return {};
  const tocado = soloCambios(antes, ahora);
  return Object.fromEntries(Object.entries(ficha).filter(([k]) => !(k in tocado)));
};

/**
 * Clasificar y recortar tarda, y mientras tanto la prenda se puede editar, unir o
 * eliminar. Aplica el resultado sobre cómo está ahora en `prendas`: la `ficha`, si
 * sigue sin clasificar, y las `fotos`, si son de la misma imagen que se leyó en `previa`.
 * Devuelve la prenda que hay que guardar (null si ya no existe) y si las fotos se han usado.
 */
export function aplicarAjuste(prendas, previa, fotos, ficha = {}) {
  let usadas = false;
  const poner = (p) => {
    usadas = p.original === previa.original && p.recorte === previa.recorte && Boolean(p.puesta) === Boolean(previa.puesta);
    return { ...p, ...fichaPendiente(ficha, previa, p), ...(usadas ? fotos : {}) };
  };
  const suya = prendas.find((p) => p.id === previa.id);
  const duena = !suya && prendas.find((p) => p.vistas?.some((v) => v.id === previa.id));
  const prenda = suya ? poner(suya)
    : duena ? { ...duena, vistas: duena.vistas.map((v) => (v.id === previa.id ? poner(v) : v)) } : null;
  return { prenda, usadas };
}

const DE_FOTO = ["original", "recorte", "conFondo", "revisada", "puesta", "limpia"];
/** Cambia la foto principal por la de una de sus vistas. */
export function hacerPrincipal(prenda, id) {
  const de = (p) => Object.fromEntries(DE_FOTO.map((k) => [k, p[k] ?? (k === "recorte" ? "" : false)]));
  const vista = prenda.vistas.find((v) => v.id === id);
  return { ...prenda, ...de(vista), vistas: prenda.vistas.map((v) => (v === vista ? { ...v, ...de(prenda) } : v)) };
}

/** Valida lo que la IA dice haber visto en un vídeo de `total` fotogramas. */
export function limpiarHallazgos(r, total) {
  return (Array.isArray(r) ? r : []).flatMap((e) => {
    const ficha = limpiarEtiquetas(e);
    const vistas = (Array.isArray(e?.vistas) ? e.vistas : []).filter((v) => {
      const { foto, caja } = v || {};
      return Number.isInteger(foto) && foto >= 0 && foto < total && cajaValida(caja);
    }).slice(0, 3);
    return ficha && vistas.length ? [{ ...ficha, vistas, repetida: typeof e.repetida === "string" ? e.repetida.slice(0, 60) : "" }] : [];
  });
}
