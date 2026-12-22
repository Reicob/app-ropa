import test from "node:test";
import assert from "node:assert/strict";
import { armonia, componer, hacerPrincipal, limpiarAjuste, limpiarEtiquetas, limpiarGrupos, limpiarHallazgos, nombreColor, ponerPrenda, separar, sugerir, unir } from "../app/js/modelo.js";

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
    const o = sugerir(armario, { temporada: "verano", anterior });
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
