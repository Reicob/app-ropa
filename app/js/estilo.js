// Lo que sabe de estilo el algoritmo: proporción, dibujo, color, tendencias y las
// opiniones de quien usa el armario. Sin DOM: se prueba con `node --test`.
// Las fuentes de cada regla están en docs/reglas-de-estilo.md.

export const DIBUJOS = { liso: "Liso", detalle: "Con algún detalle", llamativo: "Llamativo" };
/** El corte de pantalones, faldas y calzado. El de las prendas de torso está en sus rasgos. */
export const CORTES_ABAJO = { "ceñido": "Ajustado", recto: "Recto", amplio: "Ancho" };
export const CORTES_CALZADO = { "ceñido": "Fino", recto: "Normal", amplio: "Voluminoso" };
export const llevaCorte = (categoria) => ["abajo", "calzado"].includes(categoria);
export const MOTIVOS = { capas: "Las capas no encajan", colores: "Los colores", proporcion: "El volumen o el corte", mezcla: "Son estilos que no pegan", otro: "Otra cosa" };
export const MAX_ACENTOS = 2;

const FAMILIA = {
  "azul marino": "azul", celeste: "azul", rojo: "granate", marrón: "beige",
};
const familia = (color) => FAMILIA[color] || color;
const NEUTRAS = new Set(["negro", "blanco", "gris", "beige"]);
/** El vaquero y el azul marino combinan como un neutro. */
const esNeutro = (p) => NEUTRAS.has(familia(p.color)) || p.color === "azul marino" || esVaquero(p);
export const esVaquero = (p) => /vaquer|tejan|denim/i.test(p.nombre || "") && familia(p.color) === "azul";

/** Corte, dibujo y colores secundarios. Lo que no conste se deduce del nombre. */
export function disenoDe(p) {
  const n = p.nombre || "";
  return {
    corte: (llevaCorte(p.categoria) ? p.corte : p.rasgos?.corte)
      || (/\banch[oa]s?\b|wide|baggy|oversize/i.test(n) ? "amplio" : /pitillo|skinny|slim|ceñid|ajustad/i.test(n) ? "ceñido" : "recto"),
    dibujo: p.dibujo
      || (/drag[oó]n|estrella|color ?block|estampad|gr[aá]fic|floral/i.test(n) ? "llamativo" : /bordad|raya|cuadro|logo/i.test(n) ? "detalle" : "liso"),
    acentos: p.acentos || [],
  };
}
/** Valida lo que la IA diga del diseño. Solo devuelve lo que sirve. */
export function limpiarDiseno(e, categoria, colores) {
  const acentos = Array.isArray(e?.acentos) ? [...new Set(e.acentos)].filter((c) => c !== e.color && Object.hasOwn(colores, c)).slice(0, MAX_ACENTOS) : [];
  return {
    ...(llevaCorte(categoria) && Object.hasOwn(CORTES_ABAJO, e?.corte) ? { corte: e.corte } : {}),
    ...(Object.hasOwn(DIBUJOS, e?.dibujo) ? { dibujo: e.dibujo } : {}),
    ...(acentos.length ? { acentos } : {}),
  };
}
/** El diseño en palabras, para Claude. */
export function describirDiseno(p) {
  const d = disenoDe(p);
  const corte = llevaCorte(p.categoria) ? [`${p.categoria === "calzado" ? "forma" : "corte"} ${(p.categoria === "calzado" ? CORTES_CALZADO : CORTES_ABAJO)[d.corte].toLowerCase()}`] : [];
  return [...corte, DIBUJOS[d.dibujo].toLowerCase(), ...(d.acentos.length ? [`toques en ${d.acentos.join(" y ")}`] : [])].join(", ");
}

// ---------- Estilos ----------
const MEZCLA = {
  "casual elegante": 0.7, "casual trabajo": 0.75, "elegante trabajo": 0.9, "casual deportivo": 0.75,
  "deportivo elegante": 0.25, "deportivo trabajo": 0.2, "elegante fiesta": 0.8, "casual fiesta": 0.5,
};
/** De 0 a 1, lo bien que se mezclan los estilos de dos prendas. */
export function afinidadEstilo(a = [], b = []) {
  if (!a.length || !b.length) return 0.6;
  return Math.max(...a.flatMap((x) => b.map((y) => (x === y ? 1 : MEZCLA[[x, y].sort().join(" ")] ?? 0.3))));
}

// ---------- Tendencias ----------
/**
 * Lo que se lleva esta temporada. Pesa poco y caduca solo, así que al renovarlo
 * basta con cambiar esta lista. `vale` mira una prenda.
 */
export const TENDENCIAS = [
  { hasta: "2027-03-20", texto: "La chaqueta de piel es una de las prendas de la temporada", vale: (p) => p.categoria === "abrigo" && /piel|cuero/i.test(p.nombre || "") },
  { hasta: "2027-03-20", texto: "El pantalón de pinzas o de vestir se lleva también con ropa informal", vale: (p) => p.categoria === "abajo" && /pinzas|vestir/i.test(p.nombre || "") },
  { hasta: "2027-03-20", texto: "El punto con textura en tono crudo se lleva este invierno", vale: (p) => p.categoria === "capa" && /punto|lana|mohair|acanalad/i.test(p.nombre || "") && ["blanco", "beige"].includes(p.color) },
  { hasta: "2027-03-20", texto: "Los tonos vino animan un conjunto neutro", vale: (p) => p.color === "granate" },
];

// ---------- Reglas de conjunto ----------
/** Ajustes a la nota de un conjunto: [{ clave, nota, texto }]. Los positivos explican por qué funciona. */
export function evaluar(outfit, fecha = new Date()) {
  const r = [], di = (clave, nota, texto) => r.push({ clave, nota, texto });
  const ropa = outfit.filter((p) => p.categoria !== "complemento");
  const de = (c) => ropa.find((p) => p.categoria === c);
  const abajo = de("abajo"), capa = de("capa"), abrigo = de("abrigo"), calzado = de("calzado");
  const fuera = abrigo || capa || de("arriba");
  const corte = (p) => disenoDe(p).corte;

  // Proporción: algo recogido compensa lo ancho.
  if (abajo && fuera) {
    if (corte(abajo) === "amplio") {
      if (corte(fuera) !== "amplio") di("proporcion", 0.06, "El pantalón ancho se equilibra con una parte de arriba más recogida");
      else if (abrigo && capa && corte(capa) === "amplio") di("proporcion", -0.1, "Todo es ancho y se pierde la silueta");
      else di("proporcion", -0.04, "Ancho arriba y abajo");
    } else if (corte(fuera) === "amplio") di("proporcion", 0.05, "La parte de arriba amplia va con un pantalón más recogido");
  }
  if (abajo && calzado && corte(abajo) === "amplio") {
    if (corte(calzado) === "ceñido") di("calzado", 0.05, "Un calzado fino aligera el pantalón ancho");
    if (corte(calzado) === "amplio") di("calzado", -0.05, "Zapatilla voluminosa con pantalón ancho");
  }

  // Dibujo: un solo protagonista.
  const llamativas = ropa.filter((p) => disenoDe(p).dibujo === "llamativo");
  if (llamativas.length > 1) di("dibujo", -0.25 * (llamativas.length - 1), "Hay más de una prenda llamativa y compiten");
  else if (llamativas.length === 1 && ropa.length > 2 && ropa.filter((p) => disenoDe(p).dibujo === "detalle").length < 2)
    di("dibujo", 0.06, `${llamativas[0].nombre || "La prenda llamativa"} es la protagonista y el resto acompaña`);

  // Color: pocas familias, y los toques se repiten.
  // La camiseta que queda debajo de un jersey apenas se ve: no cuenta.
  const seVe = ropa.filter((p) => !(capa && p.categoria === "arriba"));
  const conColor = seVe.filter((p) => p.color);
  const familias = new Set(conColor.map((p) => familia(p.color)));
  const vivos = new Set([
    ...conColor.filter((p) => !esNeutro(p)).map((p) => familia(p.color)),
    ...seVe.flatMap((p) => disenoDe(p).acentos.slice(0, 1)).filter((c) => !NEUTRAS.has(familia(c)) && c !== "azul marino").map(familia),
  ]);
  if (familias.size > 3) di("colores", -0.05 * (familias.size - 3), "Hay muchos colores a la vez");
  if (vivos.size > 2) di("colores", -0.08 * (vivos.size - 2), "Hay demasiados toques de color distintos");
  let eco = null;
  for (const a of seVe) for (const c of disenoDe(a).acentos) {
    if (NEUTRAS.has(familia(c))) continue;
    eco ||= seVe.find((b) => b !== a && familia(b.color) === familia(c) && !esVaquero(b)) && { a, c };
  }
  if (eco) di("eco", 0.09, `El ${eco.c} de ${eco.a.nombre || "una prenda"} se repite en otra prenda`);
  const cuenta = (f) => conColor.filter((p) => familia(p.color) === f);
  const tono = [...familias].map(cuenta).find((l) => l.length > 2);
  if (tono) {
    if (new Set(tono.map((p) => p.color)).size > 1) di("tono", 0.04, "Juega con varios tonos del mismo color");
    else if (!llamativas.length) di("tono", -0.08, "Demasiadas prendas del mismo tono, queda plano");
  }
  if (vivos.size === 1 && conColor.length > 2 && conColor.filter((p) => !esNeutro(p)).length === 1)
    di("base", 0.04, `Base neutra con ${conColor.find((p) => !esNeutro(p)).color} como único color`);

  const hoy = fecha.toISOString().slice(0, 10);
  TENDENCIAS.filter((t) => t.hasta >= hoy && ropa.some(t.vale)).slice(0, 2).forEach((t) => di("tendencia", 0.03, t.texto));
  return r;
}
export const ajuste = (outfit, fecha) => evaluar(outfit, fecha).reduce((n, r) => n + r.nota, 0);
/** Hasta dos motivos por los que un conjunto funciona, del que más pesa al que menos. */
export const razones = (outfit, fecha) => evaluar(outfit, fecha).filter((r) => r.nota > 0).sort((a, b) => b.nota - a.nota).slice(0, 2).map((r) => r.texto);

export const REGLA_ESTILO = "Criterios de estilo, por detrás de lo que la persona haya dicho que le gusta o no. Una sola prenda llamativa por conjunto, y el resto liso. Un pantalón ancho pide algo más recogido arriba y un calzado fino; evita que pantalón, sudadera y chaqueta sean anchos a la vez. Hasta tres familias de color, contando el calzado; el vaquero y el azul marino valen como neutros. Queda bien repetir el toque de color de una prenda en otra. Si todo va en el mismo tono, varía la claridad o la textura. Un pantalón de vestir se puede llevar con punto o zapatillas; la ropa deportiva y la elegante casan mal.";

// ---------- Opiniones ----------
/*
 * Una opinión: { prendas: [ids], gusta, motivo, culpables: [ids], texto }.
 * Lo que falla pesa más que lo que gusta, y más cuanto más concreto se dice.
 */
const par = (a, b) => [a, b].sort().join(" ");
const parejas = (l) => l.flatMap((a, i) => l.slice(i + 1).map((b) => [a, b]));
const claveColor = (a, b) => (a.color && b.color ? par(a.color.replace(" ", "_"), b.color.replace(" ", "_")) : "");
const visible = (o) => ["abrigo", "capa", "arriba", "vestido"].map((c) => o.find((p) => p.categoria === c)).find(Boolean);
const silueta = (o) => {
  const f = visible(o), a = o.find((p) => p.categoria === "abajo");
  return f && a ? `${disenoDe(f).corte} ${disenoDe(a).corte}` : "";
};
const DE_CAPAS = new Set(["arriba", "capa", "abrigo", "vestido"]);

/** Con las opiniones, devuelve una función que da el ajuste de un conjunto. `prendas` es el armario. */
export function aprender(opiniones = [], prendas = []) {
  const porId = new Map(prendas.flatMap((p) => [p, ...(p.vistas || [])].map((v) => [v.id, p])));
  const pares = new Map(), colores = new Map(), siluetas = new Map(), enteros = new Map();
  const suma = (m, k, n) => k && m.set(k, (m.get(k) || 0) + n);
  const clave = (o) => o.map((p) => p.id).sort().join();
  for (const op of opiniones) {
    const de = (ids) => [...new Set((ids || []).map((id) => porId.get(id)).filter(Boolean))];
    const o = de(op.prendas);
    if (o.length < 2 || o.length < new Set(op.prendas).size) continue; // Falta alguna prenda: ya no se sabe qué fallaba.
    enteros.set(clave(o), op.gusta ? 0.15 : -5);
    if (op.gusta) { for (const [a, b] of parejas(o)) suma(pares, par(a.id, b.id), 0.03); continue; }
    const mal = de(op.culpables).filter((p) => o.includes(p));
    let l = parejas(o);
    if (mal.length > 1) l = parejas(mal);
    else if (mal.length) l = l.filter((x) => x.includes(mal[0]));
    if (op.motivo === "capas" && mal.length < 2) { const c = l.filter((x) => x.every((p) => DE_CAPAS.has(p.categoria))); if (c.length) l = c; }
    for (const [a, b] of l) {
      suma(pares, par(a.id, b.id), -0.6 / l.length);
      if (op.motivo === "colores" && a.color !== b.color) suma(colores, claveColor(a, b), -0.2 / l.length);
    }
    if (op.motivo === "proporcion") suma(siluetas, silueta(o), -0.05);
  }
  if (!enteros.size) return () => 0;
  const tope = (n, max) => Math.max(-max, Math.min(max / 3, n));
  return (o) => {
    let n = enteros.get(clave(o)) || 0;
    for (const [a, b] of parejas(o)) n += tope(pares.get(par(a.id, b.id)) || 0, 0.6) + tope(colores.get(claveColor(a, b)) || 0, 0.2);
    return n + tope(siluetas.get(silueta(o)) || 0, 0.15);
  };
}

/** Las últimas opiniones en frases, para Claude. `nombre` da el texto de cada prenda. */
export function describirOpiniones(opiniones = [], prendas = [], nombre = (p) => p.nombre) {
  const nombres = (ids) => (ids || []).map((id) => prendas.find((p) => p.id === id || p.vistas?.some((v) => v.id === id))).filter(Boolean).map(nombre).join(", ");
  return [...opiniones].sort((a, b) => (b.creada || 0) - (a.creada || 0)).slice(0, 25).map((o) => {
    const l = nombres(o.prendas), mal = nombres(o.culpables);
    if (!l) return "";
    if (o.gusta) return `- Le gusta: ${l}.`;
    return `- No le convence: ${l}.${mal ? ` Lo que falla: ${mal}.` : ""}${MOTIVOS[o.motivo] && o.motivo !== "otro" ? ` Motivo: ${MOTIVOS[o.motivo].toLowerCase()}.` : ""}${o.texto ? ` Dice: «${o.texto}».` : ""}`;
  }).filter(Boolean).join("\n");
}
