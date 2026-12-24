import test from "node:test";
import assert from "node:assert/strict";
import { aplicarAjuste, marcarPuesta, sinTildes, soloCambios } from "../app/js/modelo.js";

const prenda = (mas = {}) => ({ id: "a", nombre: "IMG_1", categoria: "", original: "o1", recorte: "r1", ...mas });
const ficha = { nombre: "Jersey verde", categoria: "capa", color: "verde" };
const fotos = { original: "o2", recorte: "r2", revisada: true };

test("al guardar una ficha solo cuentan los campos que se han tocado", () => {
  const antes = { nombre: "IMG_1", categoria: "", estilos: ["casual"], acentos: [] };
  assert.deepEqual(soloCambios(antes, { ...antes, nombre: "Mi jersey", acentos: [] }), { nombre: "Mi jersey" });
  assert.deepEqual(soloCambios(antes, { ...antes, estilos: [], rasgos: { capucha: true } }), { estilos: [], rasgos: { capucha: true } });
});

test("el ajuste de Claude se aplica sobre la prenda tal como está al terminar", () => {
  const previa = prenda();
  assert.deepEqual(aplicarAjuste([prenda()], previa, fotos, ficha), { prenda: prenda({ ...ficha, ...fotos }), usadas: true });
  const aMano = prenda({ nombre: "A mano", categoria: "arriba" });
  assert.deepEqual(aplicarAjuste([aMano], previa, fotos, ficha).prenda, { ...aMano, ...fotos }, "lo escrito a mano manda");
  const soloNombre = prenda({ nombre: "A mano" });
  assert.deepEqual(aplicarAjuste([soloNombre], previa, fotos, ficha).prenda, { ...soloNombre, ...ficha, ...fotos, nombre: "A mano" });
});

test("el ajuste no pisa una foto que ha cambiado mientras tanto", () => {
  const girada = prenda({ original: "o9", recorte: "r9" });
  assert.deepEqual(aplicarAjuste([girada], prenda(), fotos, ficha), { prenda: { ...girada, ...ficha }, usadas: false });
  const marcada = prenda({ puesta: true });
  assert.equal(aplicarAjuste([marcada], prenda(), fotos, ficha).usadas, false);
});

test("el ajuste no resucita una prenda eliminada y sigue a la que se ha unido a otra", () => {
  assert.deepEqual(aplicarAjuste([], prenda(), fotos, ficha), { prenda: null, usadas: false });
  const duena = { id: "b", nombre: "Dueña", categoria: "capa", vistas: [prenda(), { id: "c" }] };
  const r = aplicarAjuste([duena], prenda(), fotos, ficha);
  assert.equal(r.prenda.id, "b");
  assert.equal(r.prenda.vistas[0].original, "o2");
  assert.deepEqual(r.prenda.vistas[1], { id: "c" });
});

test("marcar la foto principal como puesta la deja pendiente de recortar", () => {
  assert.equal(marcarPuesta(prenda({ revisada: true }), "", true).revisada, false);
  assert.equal(marcarPuesta(prenda({ revisada: true }), "", false).revisada, true);
});

test("la búsqueda no distingue tildes ni mayúsculas", () => {
  assert.equal(sinTildes("Pantalón CEÑIDO"), "pantalon cenido");
});
