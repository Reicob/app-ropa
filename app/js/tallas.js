// Las tallas y los topes de precio de quien usa el armario. Se guardan en
// `perfil/tallas` y los lee Claude al preparar la selección de compras.

const DOC = "tallas";
const NUMEROS = ["altura", "topePrenda", "topeSemana"];
const TEXTOS = ["cenida", "suelta", "cintura", "largo", "pantalon", "calzado", "notas"];

/** Prepara el formulario. `guardar(doc)` devuelve si se ha podido guardar. */
export function montarTallas(almacen, guardar, alFallar) {
  const dialogo = document.getElementById("tallas"), form = dialogo.querySelector("form");
  const boton = document.getElementById("b-tallas"), error = document.getElementById("t-error");
  const enviar = form.querySelector(".fuerte");
  let perfil = {};

  almacen.escuchar("perfil", (docs, deCache) => {
    // Hasta saber qué hay guardado no se abre: un formulario vacío lo pisaría.
    if (deCache && !docs.length) return;
    perfil = docs.find((d) => d.id === DOC) || {};
    boton.hidden = false;
  }, alFallar);

  boton.onclick = () => {
    for (const campo of [...TEXTOS, ...NUMEROS]) form.elements[campo].value = perfil[campo] ?? "";
    error.hidden = true;
    dialogo.showModal();
  };
  form.querySelector("[data-cerrar]").onclick = () => dialogo.close();
  form.onsubmit = async (ev) => {
    ev.preventDefault();
    const doc = { ...perfil, id: DOC, cambiado: Date.now() };
    for (const campo of TEXTOS) doc[campo] = form.elements[campo].value.trim();
    for (const campo of NUMEROS) doc[campo] = form.elements[campo].valueAsNumber || null;
    enviar.disabled = true;
    const bien = await guardar(doc);
    enviar.disabled = false;
    error.hidden = bien;
    if (bien) dialogo.close();
  };
}
