import test from "node:test";
import assert from "node:assert/strict";
import { armonia, choques, limpiarRasgos, compensarLuz, componer, fotoSuelta, fotosPuestas, hacerPrincipal, haySuelta, marcarPuesta, limpiarAjuste, limpiarEtiquetas, limpiarGrupos, limpiarHallazgos, nombreColor, ponerPrenda, separar, sugerir, tandasPorComparar, unir, fusionarGrupos } from "../app/js/modelo.js";

let n = 0;
const prenda = (categoria, mas = {}) => ({ id: `p${n++}`, categoria, color: "negro", estilos: ["casual"], temporadas: [], ...mas });
const cats = (o) => o.map((p) => p.categoria).sort();

test("reconoce colores habituales de ropa", () => {
  const casos = { negro: [20, 20, 22], blanco: [245, 245, 242], gris: [130, 132, 135], "azul marino": [28, 40, 80],
    azul: [50, 110, 220], beige: [217, 198, 165], marrón: [110, 70, 40], rojo: [200, 30, 40], verde: [50, 140, 70], rosa: [240, 150, 180] };
  for (const [nombre, rgb] of Object.entries(casos)) assert.equal(nombreColor(...rgb), nombre);
});

test("un vestido sustituye a arriba y abajo, y al revés", () => {
  const conjunto = [prenda("arriba"), prenda("abajo"), prenda("calzado")];
  const conVestido = ponerPrenda(conjunto, prenda("vestido"));
  assert.deepEqual(cats(conVestido), ["calzado", "vestido"]);
  assert.deepEqual(cats(ponerPrenda(conVestido, prenda("abajo"))), ["abajo", "calzado"]);
});

test("una prenda por categoría y hasta tres complementos", () => {
  const b = prenda("arriba");
  assert.deepEqual(ponerPrenda([prenda("arriba")], b), [b]);
  const comp = [1, 2, 3, 4].map(() => prenda("complemento"));
  assert.deepEqual(comp.reduce(ponerPrenda, []), comp.slice(1));
});

test("la sugerencia respeta las prendas fijas", () => {
  const fija = prenda("vestido");
  const armario = [fija, prenda("arriba"), prenda("abajo"), prenda("calzado"), prenda("vestido")];
  for (let i = 0; i < 20; i++) {
    const o = sugerir(armario, { fijas: [fija] });
    assert.ok(o.includes(fija));
    assert.ok(!cats(o).includes("arriba") && !cats(o).includes("abajo"));
  }
});

test("la sugerencia filtra por temporada y cambia respecto a la anterior", () => {
  const verano = prenda("arriba", { temporadas: ["verano"] }), invierno = prenda("arriba", { temporadas: ["invierno"] });
  const armario = [verano, invierno, prenda("abajo"), prenda("abajo"), prenda("calzado"), prenda("abrigo")];
  let anterior = [];
  for (let i = 0; i < 20; i++) {
    const o = sugerir(armario, { temporada: "verano", recientes: [anterior.map((p) => p.id)] });
    assert.ok(o.includes(verano) && !cats(o).includes("abrigo"));
    assert.notDeepEqual(new Set(o), new Set(anterior));
    anterior = o;
  }
});

test("la sugerencia funciona con un armario vacío o incompleto", () => {
  assert.deepEqual(sugerir([]), []);
  assert.deepEqual(cats(sugerir([prenda("calzado")])), ["calzado"]);
});

test("los neutros combinan mejor que dos colores que chocan", () => {
  assert.ok(armonia("negro", "rojo") > armonia("rojo", "verde"));
});

test("descarta etiquetas inventadas por la IA", () => {
  assert.equal(limpiarEtiquetas({ categoria: "paraguas" }), null);
  assert.deepEqual(limpiarEtiquetas({ nombre: " Polo ", categoria: "arriba", color: "turquesa", estilos: ["casual", "punk"], temporadas: "verano" }),
    { nombre: "Polo", categoria: "arriba", estilos: ["casual"], temporadas: [] });
});

test("todas las prendas caben en el tablero", () => {
  const o = ["arriba", "abajo", "capa", "abrigo", "calzado", "complemento", "complemento", "complemento"].map((c) => prenda(c));
  for (const { caja: [x, y, w, h] } of componer(o)) assert.ok(x >= 0 && y >= 0 && x + w <= 100 && y + h <= 100);
});

test("descarta hallazgos de vídeo con fotogramas o cajas imposibles", () => {
  const base = { nombre: "Polo", categoria: "arriba", color: "azul" };
  const buena = { foto: 1, caja: [100, 100, 600, 700] };
  const r = limpiarHallazgos([
    { ...base, vistas: [buena, { foto: 9, caja: [0, 0, 500, 500] }, { foto: 0, caja: [500, 0, 100, 900] }, null] },
    { ...base, vistas: [{ foto: 0, caja: [0, 0, 1200, 500] }] },
    { ...base, categoria: "mesa", vistas: [buena] },
  ], 3);
  assert.equal(r.length, 1);
  assert.deepEqual(r[0].vistas, [buena]);
  assert.deepEqual(limpiarHallazgos({ error: 1 }, 3), []);
});

test("unir y separar conserva cada prenda entera", () => {
  const foto = (id) => prenda("abajo", { id, original: `o-${id}`, recorte: `r-${id}`, conFondo: false });
  const [a, b, c] = ["a", "b", "c"].map(foto);
  const unida = unir(a, [unir(b, [c])]);
  assert.deepEqual(unida.vistas, [{ ...b }, c]);
  assert.deepEqual(unir(unida, [b]).vistas.length, 2);
  const [queda, sale] = separar(unida, "b");
  assert.deepEqual(sale, b);
  assert.deepEqual(queda.vistas, [c]);
  const cambiada = hacerPrincipal(unida, "c");
  assert.equal(cambiada.original, "o-c");
  assert.equal(cambiada.vistas.find((v) => v.id === "c").original, "o-a");
  assert.equal(cambiada.id, "a");
});

test("las propuestas de unión descartan grupos inválidos, viejos o ya vistos", () => {
  const lista = ["a", "b", "c", "d"].map((id) => ({ id })), nuevas = new Set(["b", "d"]);
  const r = [{ prendas: [0, 1, 1], principal: 1 }, { prendas: [1, 3] }, { prendas: [0, 2], principal: 0 }, { prendas: [3, 99] }, null];
  assert.deepEqual(limpiarGrupos(r, lista, nuevas, []), [{ ids: ["a", "b"], principal: "b" }]);
  assert.deepEqual(limpiarGrupos(r.slice(0, 1), lista, nuevas, [{ ids: ["a", "b", "c"], estado: "no" }]), []);
});

test("el ajuste gira solo prendas solas y recorta solo las puestas", () => {
  const caja = [100, 100, 500, 500];
  assert.deepEqual(limpiarAjuste({ puesta: true, giro: 90, caja }), { puesta: true, giro: 0, caja });
  assert.deepEqual(limpiarAjuste({ puesta: false, giro: 270, caja }), { puesta: false, giro: 270, caja: null });
  assert.deepEqual(limpiarAjuste({ giro: 45 }), { puesta: false, giro: 0, caja: null });
});

test("elige la foto que enseña la prenda sola", () => {
  const plana = { id: "s", original: "o1", recorte: "r1", conFondo: false };
  const puesta = { id: "w", original: "o2", recorte: "r2", conFondo: false, puesta: true };
  assert.equal(fotoSuelta(plana), plana);
  assert.equal(fotoSuelta(puesta), null, "el recorte de una foto puesta incluye a la persona");
  const recortada = { ...puesta, limpia: true };
  assert.equal(fotoSuelta(recortada), recortada);
  assert.equal(fotoSuelta({ ...puesta, vistas: [plana] }), plana);
  const conFondo = { ...plana, conFondo: true, vistas: [recortada] };
  assert.equal(fotoSuelta(conFondo), conFondo, "si se ha elegido ver el fondo, se respeta");
});

test("relaciona las fotos sueltas y puestas de una prenda", () => {
  const p = { id: "s", original: "o1", recorte: "r1", vistas: [{ id: "w", original: "o2", recorte: "r2", puesta: true, limpia: true }] };
  assert.deepEqual(fotosPuestas(p).map((f) => f.id), ["w"]);
  assert.ok(haySuelta(p));
  const cambiada = marcarPuesta(p, "", true);
  assert.deepEqual(fotosPuestas(cambiada).map((f) => f.id), ["s", "w"]);
  assert.ok(!haySuelta(cambiada));
  assert.equal(marcarPuesta(p, "w", false).vistas[0].limpia, false);
  const girada = hacerPrincipal(p, "w");
  assert.equal(girada.puesta, true);
  assert.equal(girada.vistas[0].puesta, false);
});

test("al agrupar, la principal es la foto de la prenda sola", () => {
  const lista = [{ id: "w", puesta: true }, { id: "s" }];
  assert.equal(limpiarGrupos([{ prendas: [0, 1], principal: 0 }], lista, new Set(["w"]), [])[0].principal, "s");
});

test("compensa la luz cálida y deja en paz la neutra", () => {
  const foto = (rgb) => { const px = []; for (let i = 0; i < 400; i++) px.push(...rgb, 255); return px; };
  const [r, g, b] = compensarLuz(foto([210, 185, 160]), 20);
  const antes = 210 - 160, despues = r[210] - b[160];
  assert.ok(despues < antes / 2 && despues > 0, `diferencia ${despues}`);
  assert.ok(Math.abs(g[185] - 185) < 8, "no cambia el brillo");
  assert.equal(r[0], 0);
  assert.equal(compensarLuz(foto([200, 200, 200]), 20), null);
  assert.equal(compensarLuz(foto([200, 30, 30]), 20), null, "un fondo rojo no es un blanco mal iluminado");
});

test("en una tanda grande, cada prenda nueva se compara con todas", () => {
  const viejas = Array.from({ length: 30 }, () => prenda("capa")), nuevas = Array.from({ length: 50 }, () => prenda("arriba"));
  const ids = new Set(nuevas.map((p) => p.id)), vistos = new Set();
  const tandas = tandasPorComparar([...viejas, ...nuevas, prenda("abajo")], ids, 36);
  for (const t of tandas) {
    assert.ok(t.length <= 36);
    for (const a of t) for (const b of t) vistos.add(`${a.id} ${b.id}`);
  }
  for (const a of nuevas) for (const b of [...viejas, ...nuevas]) assert.ok(vistos.has(`${a.id} ${b.id}`));
  assert.equal(tandasPorComparar(viejas, ids, 36).length, 0);
});

test("junta los grupos que comparten prendas", () => {
  const r = fusionarGrupos([{ ids: ["a", "b"], principal: "a" }, { ids: ["c", "d"], principal: "c" }, { ids: ["b", "c"], principal: "b" }]);
  assert.deepEqual(r, [{ ids: ["a", "b", "c", "d"], principal: "a" }]);
});

const borreguito = () => prenda("abrigo", { nombre: "Borreguito", temporadas: ["invierno"], rasgos: { capucha: false, cuello: "alto", grosor: "grueso", corte: "ceñido" } });

test("una chaqueta ceñida o de cuello alto no va sobre capuchas ni volumen", () => {
  const b = borreguito(), alta = { ...b, id: "alta", rasgos: { cuello: "alto", corte: "amplio", grosor: "medio" } };
  const capucha = prenda("capa", { nombre: "Sudadera con capucha" }), fina = prenda("capa", { rasgos: { grosor: "fino" } });
  assert.equal(choques([b, capucha])[0].fuera, b, "da igual el orden");
  assert.equal(choques([capucha, alta]).length, 1);
  assert.equal(choques([prenda("capa"), b]).length, 1, "un jersey normal ya abulta");
  assert.equal(choques([fina, b]).length, 0);
  assert.equal(choques([prenda("arriba"), prenda("abajo"), b]).length, 0);
  assert.equal(choques([capucha, prenda("abrigo", { rasgos: { corte: "amplio" } })]).length, 0);
  assert.deepEqual(limpiarRasgos({ capucha: "sí", cuello: "alto", corte: "raro" }), { cuello: "alto" });
});

test("las sugerencias respetan las capas y reparten las chaquetas", () => {
  const b = borreguito(), otras = [1, 2, 3].map(() => prenda("abrigo", { temporadas: ["primavera", "otoño"], rasgos: { corte: "amplio" } }));
  const armario = [b, ...otras, prenda("arriba"), prenda("abajo"), prenda("abajo"), prenda("calzado"),
    prenda("capa", { nombre: "Sudadera con capucha" }), prenda("capa"), prenda("capa")];
  const recientes = [], cuenta = {};
  for (let i = 0; i < 400; i++) {
    const o = sugerir(armario, { temporada: "invierno", recientes });
    assert.equal(choques(o).length, 0);
    recientes.unshift(o.map((p) => p.id));
    recientes.length = Math.min(recientes.length, 10);
    for (const p of o) cuenta[p.id] = (cuenta[p.id] || 0) + 1;
  }
  for (const a of [b, ...otras]) assert.ok(cuenta[a.id] > 25 && cuenta[a.id] < 180, `${a.nombre || a.id}: ${cuenta[a.id]}`);
});

test("en invierno casi no sale una chaqueta que abriga poco", () => {
  const poco = prenda("abrigo", { temporadas: ["otoño"], rasgos: { calor: "poco" } }), medio = prenda("abrigo", { temporadas: ["invierno"] });
  const armario = [poco, medio, prenda("arriba"), prenda("abajo")];
  const veces = (p) => { let n = 0; for (let i = 0; i < 300; i++) n += sugerir(armario, { temporada: "invierno" }).includes(p); return n; };
  assert.ok(veces(poco) * 2 < veces(medio));
});
