// Portada del vestidor: el outfit del día en el espejo, los saltos a cada categoría y las muestras de color.
import { CATEGORIAS, COLORES } from "./modelo.js";
import { MOTIVOS, razones } from "./estilo.js";

const $ = (id) => document.getElementById(id);
const CLARAS = new Set(["blanco", "beige", "gris", "amarillo"]);
/** Fondo de la ficha: azul cielo para la ropa clara y rosa para la oscura, para que siempre destaque. */
export const fondo = (p) => (CLARAS.has(p.color) ? "cielo" : "rosa");

const temporadaDe = (fecha) => ["invierno", "primavera", "verano", "otoño"][Math.floor(((fecha.getMonth() + 1) % 12) / 3)];

/**
 * `tablero(lista)` devuelve el HTML del conjunto, `combinar(opciones)` propone uno, `usar(lista)` lo lleva al taller
 * y `opinar(opinion)` guarda lo que le parece y devuelve si se ha podido.
 * Devuelve la función que repinta la portada cuando cambian las prendas.
 */
export function crearPortada({ tablero, combinar, usar, opinar }) {
  let ropa = [], ids = [];
  const lista = () => ids.map((id) => ropa.find((p) => p.id === id)).filter(Boolean);
  const proponer = () => {
    ids = combinar({ temporada: temporadaDe(new Date()) }).map((p) => p.id);
  };
  const pintarEspejo = () => {
    const o = lista();
    $("d-luna").innerHTML = `<div>${tablero(o)}</div>`;
    $("d-prendas").replaceChildren(...o.map((p) => {
      const li = document.createElement("li");
      li.textContent = p.nombre;
      return li;
    }));
    const porque = razones(o);
    $("d-porque").textContent = porque.length ? `Por qué: ${porque.join(". ")}.` : "";
    // El formulario de lo que falla habla de este conjunto: si el conjunto cambia, se cierra.
    const clave = o.map((p) => p.id).join();
    if (clave === pintado) return;
    pintado = clave;
    abrirFalla(false);
    $("d-si").disabled = false;
    $("d-culpables").replaceChildren(...o.map((p) => {
      const l = document.createElement("label"), c = document.createElement("input");
      Object.assign(c, { type: "checkbox", value: p.id });
      l.append(c, ` ${p.nombre}`);
      return l;
    }));
  };
  let pintado = "";
  function abrirFalla(si) {
    $("d-falla").hidden = !si;
    $("d-no").setAttribute("aria-expanded", si);
  }
  $("d-motivo").innerHTML = '<option value="">Sin indicar</option>' + Object.entries(MOTIVOS).map(([k, v]) => `<option value="${k}">${v}</option>`).join("");
  $("d-si").onclick = async () => {
    $("d-si").disabled = true;
    if (await opinar({ prendas: [...ids], gusta: true })) $("d-gracias").textContent = "Anotado. Haré más conjuntos en esta línea.";
    else $("d-si").disabled = false;
  };
  $("d-no").onclick = () => { $("d-gracias").textContent = ""; abrirFalla($("d-falla").hidden); };
  $("d-falla").onsubmit = async (ev) => {
    ev.preventDefault();
    const enviar = $("d-falla").querySelector("button");
    if (enviar.disabled) return;
    enviar.disabled = true;
    const culpables = [...$("d-culpables").querySelectorAll(":checked")].map((c) => c.value);
    const bien = await opinar({ prendas: [...ids], gusta: false, culpables, motivo: $("d-motivo").value, texto: $("d-texto").value.trim() });
    enviar.disabled = false;
    if (!bien) return;
    $("d-falla").reset();
    proponer();
    pintarEspejo();
    abrirFalla(false);
    $("d-gracias").textContent = "Anotado. Lo tendré en cuenta desde ahora.";
    $("d-otra").focus();
  };
  $("d-fecha").textContent = new Date().toLocaleDateString("es", { weekday: "long", day: "numeric", month: "long" });
  $("d-otra").onclick = () => { $("d-gracias").textContent = ""; proponer(); pintarEspejo(); };
  $("d-usar").onclick = () => usar(lista());

  $("saltos").onclick = (ev) => {
    const b = ev.target.closest("[data-salto]");
    if (b) $(`s-${b.dataset.salto}`)?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };
  $("muestras").onclick = (ev) => {
    const b = ev.target.closest("[data-color]");
    if (!b) return;
    $("f-color").value = b.dataset.color === $("f-color").value ? "" : b.dataset.color;
    $("f-color").dispatchEvent(new Event("input"));
  };
  // El menú de añadir se cierra al elegir o al pulsar fuera.
  addEventListener("click", (ev) => { if (!ev.target.closest("#anadir > summary")) $("anadir").open = false; });
  $("anadir").addEventListener("keydown", (ev) => {
    if (ev.key === "Escape") { $("anadir").open = false; $("anadir").firstElementChild.focus(); }
  });

  return (prendas) => {
    ropa = prendas.filter((p) => p.categoria);
    const hay = ropa.some((p) => p.categoria === "vestido") || new Set(ropa.map((p) => p.categoria)).size > 1;
    $("portada").hidden = !hay;
    if (hay && (!ids.length || lista().length < ids.length)) proponer();
    if (hay) pintarEspejo();
    $("saltos").innerHTML = CATEGORIAS.filter((c) => ropa.some((p) => p.categoria === c.id))
      .map((c) => `<button data-salto="${c.id}">${c.nombre}</button>`).join("");
    const color = $("f-color").value;
    $("muestras").innerHTML = Object.keys(COLORES).filter((c) => c === color || ropa.some((p) => p.color === c)).map((c) =>
      `<button data-color="${c}" style="--c:${COLORES[c]}" aria-pressed="${c === color}" aria-label="Color ${c}" title="${c}"></button>`).join("");
  };
}
