import test from "node:test";
import assert from "node:assert/strict";
import { marcar, plazo, porSemanas } from "../app/js/compras.js";

const ahora = new Date(2026, 11, 24, 18).getTime();
const a = (d, h) => new Date(2026, 11, d, h).getTime();

test("el plazo se dice según el día", () => {
  assert.equal(plazo(a(24, 23), ahora), "Acaba hoy sobre las 23:00");
  assert.equal(plazo(a(25, 23), ahora), "Acaba mañana sobre las 23:00");
  assert.equal(plazo(a(26, 23), ahora), "Acaba el sábado 26");
  assert.equal(plazo(a(24, 17), ahora), "Ya ha acabado");
  assert.equal(plazo(undefined, ahora), "");
});
test("primero la semana más nueva, y lo acabado al final", () => {
  const l = porSemanas([
    { id: "v", semana: "2026-12-20", orden: 1 }, { id: "fin", semana: "2026-12-24", orden: 1, caduca: a(24, 10) },
    { id: "b", semana: "2026-12-24", orden: 3 }, { id: "a", semana: "2026-12-24", orden: 2 },
  ], ahora);
  assert.deepEqual(l.map((s) => s.piezas.map((c) => c.id)), [["a", "b", "fin"], ["v"]]);
});
test("cambiar el veredicto borra el motivo, y repetirlo lo quita", () => {
  const c = marcar({ id: "x", veredicto: "descarta", motivo: "precio", marcada: 1 }, "encaja");
  assert.equal(c.veredicto, "encaja");
  assert.ok(!("motivo" in c));
  assert.deepEqual(marcar(c, "encaja"), { id: "x" });
});
