// La selección semanal de compras. La prepara Claude fuera de la app y aquí se
// decide pieza a pieza. Cada una es un documento `compras/<id>`:
// { semana: "AAAA-MM-DD", orden, tipo, nombre, precio, antes?, tallas, nota, url, caduca?, foto?, veredicto?, motivo?, marcada? }

export const VEREDICTOS = { encaja: "Me encaja", descarta: "La descarto" };
export const PEGAS = { precio: "Es cara", estilo: "No es mi estilo", repetida: "Ya tengo algo así", talla: "La talla o el corte", otro: "Otra cosa" };

const euros = (n) => n.toLocaleString("es", { style: "currency", currency: "EUR" });
const dia = (f, opciones) => f.toLocaleDateString("es", opciones);
const haAcabado = (c, ahora) => Boolean(c.caduca) && c.caduca <= ahora;

/** Hasta cuándo dura una oferta, dicho como se diría hoy. */
export function plazo(caduca, ahora = Date.now()) {
  if (!caduca) return "";
  if (caduca <= ahora) return "Ya ha acabado";
  const fin = new Date(caduca), manana = new Date(ahora);
  manana.setDate(manana.getDate() + 1);
  const hora = fin.toLocaleTimeString("es", { hour: "numeric", minute: "2-digit" });
  if (fin.toDateString() === new Date(ahora).toDateString()) return `Acaba hoy sobre las ${hora}`;
  if (fin.toDateString() === manana.toDateString()) return `Acaba mañana sobre las ${hora}`;
  return `Acaba el ${dia(fin, { weekday: "long" })} ${fin.getDate()}`;
}

/** Las selecciones de la más nueva a la más vieja. Dentro, lo que ya ha acabado va al final. */
export function porSemanas(compras, ahora = Date.now()) {
  const semanas = new Map();
  for (const c of compras) semanas.set(c.semana, [...(semanas.get(c.semana) || []), c]);
  return [...semanas].sort(([a], [b]) => (a < b ? 1 : -1)).map(([semana, piezas]) => ({
    semana,
    piezas: piezas.sort((a, b) => haAcabado(a, ahora) - haAcabado(b, ahora) || (a.orden || 0) - (b.orden || 0)),
  }));
}

/** El documento con el veredicto nuevo. Repetir el mismo lo quita. */
export function marcar(compra, veredicto) {
  const { veredicto: antes, motivo, marcada, ...resto } = compra;
  return antes === veredicto ? resto : { ...resto, veredicto, marcada: Date.now() };
}

export function montarCompras({ almacen, guardar, esc, alFallar }) {
  const zona = document.getElementById("compras");
  let compras = [];

  const enlace = (c) => /^https:\/\//.test(c.url || "")
    ? `<a href="${esc(c.url)}" target="_blank" rel="noopener noreferrer">${esc(c.nombre)}</a>` : esc(c.nombre);
  const pieza = (c, ahora) => `<li class="${haAcabado(c, ahora) ? "acabada" : ""}" data-compra="${esc(c.id)}">
${c.foto ? `<img loading="lazy" src="${esc(almacen.urlFoto(c.foto))}" alt="">` : ""}
<div><p class="tipo">${esc(c.tipo)}</p><h3>${enlace(c)}</h3>
<p>${[c.nota, c.tallas].filter(Boolean).map(esc).join(" ")}</p>
<p class="plazo">${esc(plazo(c.caduca, ahora))}</p></div>
<p class="precio">${c.precio ? euros(c.precio) : ""}${c.antes ? ` <s>${euros(c.antes)}</s>` : ""}</p>
<div class="barra">${Object.entries(VEREDICTOS).map(([v, texto]) => `<button data-veredicto="${v}" aria-pressed="${c.veredicto === v}">${texto}</button>`).join("")}
${c.veredicto === "descarta" ? `<select aria-label="Por qué la descartas"><option value="">¿Por qué?</option>${Object.entries(PEGAS).map(([k, t]) => `<option value="${k}"${c.motivo === k ? " selected" : ""}>${t}</option>`).join("")}</select>` : ""}</div></li>`;

  function pintar() {
    const ahora = Date.now();
    zona.innerHTML = porSemanas(compras, ahora).map(({ semana, piezas }) => {
      const si = piezas.filter((c) => c.veredicto === "encaja");
      const total = si.reduce((n, c) => n + (c.precio || 0), 0);
      return `<section><h3 class="semana">Selección del ${esc(dia(new Date(`${semana}T12:00`), { day: "numeric", month: "long" }))}</h3>
${si.length ? `<p class="nota">${si.length === 1 ? "Te encaja 1 pieza" : `Te encajan ${si.length} piezas`}: ${euros(total)} en total.</p>` : ""}
<ol>${piezas.map((c) => pieza(c, ahora)).join("")}</ol></section>`;
    }).join("") || '<p class="nota">Aún no hay ninguna selección. La próxima aparecerá aquí.</p>';
  }

  zona.onclick = async (ev) => {
    const boton = ev.target.closest("[data-veredicto]");
    if (!boton) return;
    const { compra } = boton.closest("[data-compra]").dataset, { veredicto } = boton.dataset;
    await guardar(marcar(compras.find((c) => c.id === compra), veredicto));
    // Al guardar se repinta la lista: el foco vuelve al mismo botón.
    zona.querySelector(`[data-compra="${CSS.escape(compra)}"] [data-veredicto="${veredicto}"]`)?.focus({ preventScroll: true });
  };
  zona.onchange = (ev) => {
    const { compra } = ev.target.closest("[data-compra]").dataset;
    guardar({ ...compras.find((c) => c.id === compra), motivo: ev.target.value });
  };

  almacen.escuchar("compras", (docs, deCache) => {
    if (deCache && !docs.length) return;
    compras = docs;
    pintar();
  }, alFallar);
}
