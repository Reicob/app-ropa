import test from "node:test";
import assert from "node:assert/strict";
import { afinidadEstilo, ajuste, aprender, describirOpiniones, disenoDe, evaluar, limpiarDiseno, razones, TENDENCIAS } from "../app/js/estilo.js";
import { COLORES, puntuar, sugerir } from "../app/js/modelo.js";

let n = 0;
const prenda = (categoria, mas = {}) => ({ id: `e${n++}`, categoria, nombre: categoria, color: "negro", estilos: ["casual"], temporadas: [], ...mas });
const ancho = { rasgos: { corte: "amplio" } };
const claves = (o) => evaluar(o).map((r) => `${r.clave}${r.nota > 0 ? "+" : "-"}`);

test("deduce el diseño del nombre y respeta lo que diga la ficha", () => {
  assert.deepEqual(disenoDe(prenda("abajo", { nombre: "Vaqueros anchos dragón" })), { corte: "amplio", dibujo: "llamativo", acentos: [] });
  assert.equal(disenoDe(prenda("abajo", { nombre: "Vaqueros anchos dragón", dibujo: "liso", corte: "recto" })).corte, "recto");
  assert.deepEqual(limpiarDiseno({ corte: "amplio", dibujo: "raro", color: "rojo", acentos: ["rojo", "azul", "turquesa"] }, "arriba", COLORES), { acentos: ["azul"] });
});

test("todo ancho puntúa menos que un pantalón ancho con algo recogido", () => {
  const abajo = prenda("abajo", { corte: "amplio" });
  const todo = [abajo, prenda("capa", ancho), prenda("abrigo", ancho)], bien = [abajo, prenda("capa"), prenda("abrigo")];
  assert.ok(ajuste(bien) > ajuste(todo));
  assert.ok(claves(todo).includes("proporcion-") && claves(bien).includes("proporcion+"));
});

test("dos prendas llamativas compiten y una sola es protagonista", () => {
  const a = prenda("abajo", { dibujo: "llamativo" }), b = prenda("capa", { dibujo: "llamativo" }), liso = prenda("capa"), z = prenda("calzado");
  assert.ok(claves([a, b, z]).includes("dibujo-"));
  assert.ok(claves([a, liso, z]).includes("dibujo+"));
});

test("premia repetir un toque de color y lo explica", () => {
  const o = [prenda("calzado", { nombre: "Zapatillas", color: "blanco", acentos: ["granate"] }), prenda("abajo", { color: "granate" }), prenda("capa", { color: "gris" })];
  assert.ok(razones(o).some((t) => /granate de Zapatillas/.test(t)));
});

test("el vaquero azul hace de neutro", () => {
  const verde = prenda("capa", { color: "verde" });
  assert.ok(puntuar([verde, prenda("abajo", { nombre: "Vaqueros", color: "azul" })]) > puntuar([verde, prenda("abajo", { nombre: "Chino", color: "azul" })]));
});

test("lo elegante va mejor con lo casual que con lo deportivo", () => {
  assert.ok(afinidadEstilo(["elegante"], ["casual"]) > afinidadEstilo(["deportivo"], ["elegante"]));
});

test("las tendencias caducan", () => {
  const o = [prenda("abrigo", { nombre: "Chaqueta de polipiel" }), prenda("abajo")];
  const hay = (f) => evaluar(o, new Date(f)).some((r) => r.clave === "tendencia");
  assert.ok(hay("2026-12-22") && !hay("2030-01-01"));
  assert.ok(TENDENCIAS.every((t) => /^\d{4}-\d\d-\d\d$/.test(t.hasta)));
});

test("aprende de lo que no gusta y de lo que gusta", () => {
  const [a, b, c, d] = [prenda("abrigo"), prenda("capa"), prenda("abajo"), prenda("calzado")], ropa = [a, b, c, d];
  const ids = ropa.map((p) => p.id);
  const mal = aprender([{ prendas: ids, gusta: false, culpables: [a.id, b.id], motivo: "capas" }], ropa);
  assert.ok(mal(ropa) < -4);
  assert.ok(mal([a, b]) < -0.5);
  assert.equal(mal([a, c]), 0);
  assert.ok(aprender([{ prendas: ids, gusta: true }], ropa)([a, b]) > 0);
  assert.equal(aprender([{ prendas: [...ids, "borrada"], gusta: false }], ropa)(ropa), 0);
});

test("una pareja rechazada casi no vuelve a salir", () => {
  const a = prenda("abrigo"), a2 = prenda("abrigo"), b = prenda("capa"), ropa = [a, a2, b, prenda("capa"), prenda("arriba"), prenda("abajo"), prenda("abajo")];
  const opiniones = [{ prendas: [a.id, b.id, ropa[5].id], gusta: false, culpables: [a.id, b.id] }];
  const veces = (ops) => { let k = 0; for (let i = 0; i < 200; i++) { const o = sugerir(ropa, { temporada: "invierno", opiniones: ops }); k += o.includes(a) && o.includes(b); } return k; };
  const antes = veces([]), despues = veces(opiniones);
  assert.ok(antes > 20 && despues < antes / 4, `${antes} y ${despues}`);
});

test("cuenta las opiniones a Claude con los nombres de las prendas", () => {
  const a = prenda("abrigo", { nombre: "Parka" }), b = prenda("capa", { nombre: "Jersey" });
  const t = describirOpiniones([{ prendas: [a.id, b.id], gusta: false, culpables: [a.id], motivo: "colores", texto: "parece un saco", creada: 1 }], [a, b]);
  assert.match(t, /No le convence: Parka, Jersey\. Lo que falla: Parka\. Motivo: los colores\. Dice: «parece un saco»/);
});
