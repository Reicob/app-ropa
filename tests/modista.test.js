import test from "node:test";
import assert from "node:assert/strict";
import { idsANumeros, numerosAIds, preguntas, saludo, sugerenciaDelDia, temporadaDe, trocear, turnos } from "../app/js/modista-reglas.js";

const ropa = [
  { id: "aa", nombre: "Camisa", categoria: "arriba", color: "blanco" },
  { id: "bb", nombre: "Vaquero", categoria: "abajo", color: "azul" },
  { id: "cc", nombre: "Polo", categoria: "arriba", color: "negro" },
];
const porId = (id) => ropa.find((p) => p.id === id);

test("las marcas guardan ids y sobreviven a que cambie el orden", () => {
  const guardado = numerosAIds("Voilà:\n[[outfit: Noche | 0, 1, 99]]", ropa);
  assert.equal(guardado, "Voilà:\n[[outfit: Noche | aa, bb]]");
  assert.equal(idsANumeros(guardado, [...ropa].reverse()), "Voilà:\n[[outfit: Noche | 2, 1]]");
  assert.equal(idsANumeros("[[prendas: aa]]", []), "");
});

test("trocea texto y prendas, y la tarjeta coincide con lo que admite el tablero", () => {
  const t = trocear("Mire **esto**:\n[[outfit: Noche | aa, bb, cc]]\n¿Le gusta?", porId);
  assert.deepEqual(t.map((x) => x.texto || x.prendas.map((p) => p.id).join()), ["Mire esto:", "bb,cc", "¿Le gusta?"]);
  assert.equal(t[1].outfit, true);
  assert.equal(trocear("[[prenda: aa]]", porId)[0].outfit, false);
});

test("no enseña una marca a medio escribir", () => {
  for (const cola of ["[", "[[", "[[outfit: No", "[[outfit: Noche | aa, bb]"]) assert.deepEqual(trocear(`Hola\n${cola}`, porId), [{ texto: "Hola" }]);
  assert.deepEqual(trocear("Talla [M]", porId), [{ texto: "Talla [M]" }]);
});

test("la idea del día no cambia durante la jornada y pide al menos dos prendas", () => {
  const dia = new Date(2026, 11, 22, 9), tarde = new Date(2026, 11, 22, 21);
  assert.match(sugerenciaDelDia(ropa, dia), /\[\[outfit: .* \| \w+, \w+\]\]/);
  assert.equal(sugerenciaDelDia(ropa, dia), sugerenciaDelDia([...ropa].reverse(), tarde));
  assert.equal(sugerenciaDelDia([ropa[0]], dia), "");
});

test("sabe la temporada por la fecha", () => {
  assert.deepEqual([0, 2, 5, 8, 11].map((m) => temporadaDe(new Date(2026, m, 15))), ["invierno", "primavera", "verano", "otoño", "invierno"]);
});

test("saludo y preguntas se adaptan al armario", () => {
  assert.match(saludo([]), /vacío/);
  assert.match(saludo(ropa), /3 prendas.*zapato/);
  assert.equal(preguntas([], []).length, 1);
  assert.equal(preguntas(ropa, ropa.slice(0, 2))[0].conTablero, true);
});

test("los turnos empiezan y acaban en la persona y llevan el armario", () => {
  const t = turnos({ mensajes: [{ de: "modista", texto: "[[prendas: bb]]" }, { de: "yo", texto: "¿Y esto?", foto: true }], prendas: ropa, outfits: [], tablero: [ropa[1]], fecha: new Date(2026, 11, 22) });
  assert.deepEqual(t.map((x) => x.role), ["user", "assistant", "user"]);
  assert.match(t[0].content, /1\. Vaquero[\s\S]*tablero ahora mismo: 1\./);
  assert.equal(t[1].content, "[[prendas: 1]]");
  assert.match(t[2].content, /foto adjunta/);
});
