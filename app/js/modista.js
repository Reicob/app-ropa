// Monsieur Hilván: botón flotante y charla. Se monta solo con `montarModista`.
import { textoError } from "./ia.js";
import { MAX_MENSAJES, NOMBRE, numerosAIds, preguntas, saludo, sugerenciaDelDia, trocear, turnos } from "./modista-reglas.js";

// Los colores salen de las variables --mo-* de modista.css.
const lado = `<path d="M100 112c-9-5-20-2-28 5-7 6-15 3-14-4-7 7-3 18 10 18 14 0 26-5 32-12z" fill="var(--mo-pelo)"/>`;
export const RETRATO = `<svg viewBox="0 0 200 200" aria-hidden="true">
<path d="M14 200c2-32 34-46 66-54h40c32 8 64 22 66 54z" fill="var(--mo-traje)"/>
<path d="M120 146c32 8 64 22 66 54h-50z" fill="#0003"/>
<path d="M78 146l22 54 22-54z" fill="var(--mo-camisa)"/>
<path d="M78 145l-14 17 13 7-4 8 25 23zM122 145l14 17-13 7 4 8-25 23z" fill="var(--mo-solapa)"/>
<path d="M84 122h32v24q-16 14-32 0z" fill="var(--mo-piel)"/><path d="M84 128q16 16 32 0v8q-16 14-32 4z" fill="var(--mo-sombra)"/>
<g fill="none" stroke-width="10"><path d="M80 143c-14 14-22 32-23 57M120 143c14 14 22 32 23 57" stroke="var(--mo-cinta)"/><path d="M80 143c-14 14-22 32-23 57M120 143c14 14 22 32 23 57" stroke="#3a2a10" stroke-dasharray="1.4 5.6"/></g>
<path d="M100 157l-19-10v21zM100 157l19-10v21z" fill="var(--mo-lazo)"/><rect x="95" y="151" width="10" height="12" rx="3" fill="var(--mo-lazo)"/><rect x="95" y="151" width="10" height="12" rx="3" fill="#0003"/>
<g fill="var(--mo-piel)"><circle cx="61" cy="90" r="9"/><circle cx="139" cy="90" r="9"/><path d="M62 78c-2-44 78-44 76 0 1 36-14 62-38 63-24-1-39-27-38-63z"/></g>
<path d="M121 46c14 6 18 18 17 32 1 36-14 62-38 63 22-12 32-46 21-95z" fill="var(--mo-sombra)" opacity=".55"/>
<path d="M58 86c-9-42 18-64 52-62 30 0 40 30 32 62-3-14-7-22-13-28-20 5-42 2-52-6-9 8-14 18-19 34z" fill="var(--mo-pelo)"/><path d="M77 52c10-12 26-17 44-15-16 1-29 6-36 18z" fill="#fff3"/>
<path d="M72 76q10-8 19-2" fill="none" stroke="var(--mo-pelo)" stroke-width="4.5" stroke-linecap="round"/><path d="M106 66q13-9 25 0" fill="none" stroke="var(--mo-pelo)" stroke-width="4.5" stroke-linecap="round"/>
<g class="mo-ojos"><ellipse cx="82" cy="88" rx="7" ry="5.5" fill="#fff"/><circle cx="83" cy="88" r="3.8" fill="#2b2018"/><ellipse cx="118" cy="88" rx="8" ry="7" fill="#fff"/><circle cx="118" cy="88" r="4.6" fill="#2b2018"/></g>
<path d="M99 88c0 9-7 14-5 19 3 4 10 4 12 0" fill="none" stroke="var(--mo-sombra)" stroke-width="4" stroke-linecap="round"/>
<path d="M93 124q7 5 14 0" fill="none" stroke="#8d3b32" stroke-width="3.5" stroke-linecap="round"/>
${lado}<g transform="matrix(-1 0 0 1 200 0)">${lado}</g>
<path d="M93 132q7-3 14 0l-7 19z" fill="var(--mo-pelo)"/>
<path d="M133 96c18 20 2 48 20 78" fill="none" stroke="var(--mo-oro)" stroke-width="2.2"/>
<circle cx="118" cy="88" r="17" fill="#cfe9f544" stroke="var(--mo-oro)" stroke-width="4"/><path class="mo-brillo" d="M108 84q3-7 10-8" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/>
</svg>`;

const CHARLA = "charla", AVISO = "modista-idea";
const recordar = {
  leer: () => { try { return localStorage.getItem(AVISO); } catch { return null; } },
  guardar: (v) => { try { localStorage.setItem(AVISO, v); } catch { /* sin almacenamiento, la idea sale en cada visita */ } },
};

/**
 * Añade el asistente a la página. No hace nada si Claude no está disponible.
 * - almacen: el de datos.js; la charla se guarda en `modista/charla`.
 * - datos(): { prendas, outfits, tablero, opiniones } en ese momento; prendas ya clasificadas.
 * - porId(id): la prenda que responde por ese id.
 * - imagen(prenda, alt): HTML de su foto.
 * - leerFoto(prenda): Promise<Blob> de su foto, para enseñársela a Claude.
 * - verOutfit(prendas, nombre): lleva el conjunto al tablero.
 * Devuelve { abrir, preguntar(texto) }, o null.
 */
export async function montarModista({ almacen, datos, porId, imagen, leerFoto, verOutfit }) {
  const sample = window.claude?.use ? await claude.use("sample") : null;
  if (!sample) return null;
  const fotos = (await sample.limits().catch(() => null))?.images;

  const raiz = document.createElement("div");
  raiz.className = "modista";
  raiz.innerHTML = `
<div class="mo-idea" hidden><button type="button" class="mo-idea-ver">¿Le enseño el conjunto que he pensado para hoy?</button><button type="button" class="mo-idea-no" aria-label="Ahora no">×</button></div>
<button type="button" class="mo-abrir" aria-expanded="false" aria-controls="mo-panel" aria-label="Hablar con ${NOMBRE}, su modista">${RETRATO}</button>
<section id="mo-panel" class="mo-panel" role="dialog" aria-label="${NOMBRE}" hidden>
  <div class="mo-cabecera"><div class="mo-retrato">${RETRATO}</div><div><h2>${NOMBRE}</h2><p>Su modista</p><button type="button" class="mo-nueva">Borrar charla</button></div>
    <button type="button" class="mo-cerrar" aria-label="Cerrar">×</button></div>
  <div class="mo-charla" role="log" tabindex="0" aria-label="Conversación"></div>
  <div class="mo-preguntas" role="group" aria-label="Preguntas rápidas"></div>
  <form class="mo-pie">
    <p class="mo-adjunta" hidden><span></span><button type="button">Quitar</button></p>
    <button type="button" class="mo-foto" aria-label="Adjuntar una foto"${fotos ? "" : " hidden"}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h4l1.5-2.5h5L16 8h4v11H4z"/><circle cx="12" cy="13" r="3.4"/></svg></button>
    <textarea id="mo-texto" rows="1" maxlength="1500" placeholder="Pregúntele algo" aria-label="Mensaje para ${NOMBRE}"></textarea>
    <button type="submit" class="mo-enviar">Enviar</button>
    <input type="file" id="mo-archivo" accept="${fotos?.mediaTypes?.join(",") || "image/*"}" hidden>
  </form>
</section>`;
  document.body.append(raiz);
  const $ = (s) => raiz.querySelector(s);
  const panel = $(".mo-panel"), charla = $(".mo-charla"), caja = $("#mo-texto");

  let mensajes = [], guardada = 0, peticion = null, adjunta = null, fallo = null, sugeridas = [];
  let cargada = false, vaciada = false; // Hasta leer la charla guardada no se escribe, para no pisarla.

  // ---------- Pintar ----------
  function burbuja(m) {
    const div = document.createElement("div");
    div.className = `mo-msg mo-${m.de}`;
    if (m.foto) { const f = document.createElement("small"); f.textContent = "Foto adjunta"; div.append(f); }
    for (const t of m.de === "modista" ? trocear(m.texto, porId) : [{ texto: m.texto }]) {
      if (t.texto) { const p = document.createElement("p"); p.textContent = t.texto; div.append(p); continue; }
      const fig = document.createElement("figure");
      const pie = document.createElement("figcaption");
      pie.textContent = t.titulo || t.prendas.map((p) => p.nombre).join(", ");
      const tira = document.createElement("div");
      tira.innerHTML = t.prendas.map((p) => imagen(p, p.nombre)).join("");
      fig.append(tira, pie);
      if (t.outfit) {
        const b = document.createElement("button");
        b.type = "button";
        b.textContent = "Ver en el tablero";
        b.onclick = () => { verOutfit(t.prendas, t.titulo || "Conjunto"); cerrar(); };
        fig.append(b);
      }
      div.append(fig);
    }
    return div;
  }
  const alFinal = () => { charla.scrollTop = charla.scrollHeight; };
  function pintar() {
    if (panel.hidden) return;
    const lista = mensajes.length ? mensajes : [{ de: "modista", texto: saludo(datos().prendas) }];
    charla.replaceChildren(...lista.map(burbuja));
    if (fallo) {
      const div = document.createElement("div");
      div.className = "mo-msg mo-fallo";
      const p = document.createElement("p");
      p.textContent = fallo.texto;
      div.append(p);
      if (fallo.fotos) {
        const b = document.createElement("button");
        b.type = "button";
        b.textContent = "Reintentar";
        b.onclick = () => responder(fallo.fotos);
        div.append(b);
      }
      charla.append(div);
    }
    sugeridas = peticion || mensajes.at(-1)?.de === "yo" ? [] : preguntas(datos().prendas, datos().tablero);
    $(".mo-preguntas").replaceChildren(...sugeridas.map((s, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.dataset.i = i;
      b.textContent = s.texto;
      return b;
    }));
    $(".mo-nueva").hidden = !mensajes.length;
    $(".mo-nueva").textContent = "Borrar charla";
    alFinal();
  }
  function pintarEnvio() {
    $(".mo-enviar").textContent = peticion ? "Parar" : "Enviar";
    raiz.classList.toggle("mo-pensando", Boolean(peticion));
  }
  function pintarAdjunta() {
    $(".mo-adjunta").hidden = !adjunta;
    $(".mo-adjunta span").textContent = adjunta?.name || "";
  }

  // ---------- Conversar ----------
  async function guardar() {
    if (!cargada) return;
    mensajes = mensajes.slice(-MAX_MENSAJES);
    guardada = Date.now();
    try { await almacen.guardar("modista", { id: CHARLA, mensajes, guardada }); }
    catch (e) { console.warn("La charla no se ha guardado:", e); }
  }
  async function responder(imagenes) {
    if (peticion) return;
    const control = peticion = new AbortController();
    fallo = null;
    pintar();
    pintarEnvio();
    const { prendas, outfits, tablero, opiniones } = datos();
    let viva = burbuja({ de: "modista", texto: "Déjeme ver…" });
    viva.classList.add("mo-espera");
    viva.setAttribute("role", "status");
    charla.append(viva);
    alFinal();
    let texto = "";
    try {
      const r = await sample(turnos({ mensajes, prendas, outfits, tablero, opiniones, fecha: new Date() }), {
        cache: false, signal: control.signal, ...(imagenes.length ? { images: imagenes } : {}),
        onText: ({ text }) => {
          if (peticion !== control) return;
          const pegado = charla.scrollHeight - charla.scrollTop - charla.clientHeight < 60;
          const nueva = burbuja({ de: "modista", texto: numerosAIds(text, prendas) });
          viva.replaceWith(nueva);
          viva = nueva;
          if (pegado) alFinal();
        },
      });
      texto = r.text + (r.truncated ? "\nMe he extendido demasiado. Pídame que siga." : "");
    } catch (e) {
      texto = e?.text || "";
      const definitivo = ["not_granted", "sampling_disabled"].includes(e?.code);
      if (peticion === control && e?.code !== "cancelled") {
        fallo = {
          texto: e?.code === "image_rejected" ? "No he podido abrir esa foto. Pruebe con un JPG o un PNG." : textoError(e),
          fotos: definitivo || e?.code === "image_rejected" || texto ? null : imagenes,
        };
      }
    }
    if (peticion !== control) return; // Se borró la charla mientras respondía.
    peticion = null;
    const final = numerosAIds(texto, prendas).trim();
    if (final) { mensajes.push({ de: "modista", texto: final }); guardar(); }
    pintar();
    pintarEnvio();
  }
  function decir(texto, imagenes = [], foto = false) {
    if (peticion || !texto) return;
    mensajes.push({ de: "yo", texto, ...(foto ? { foto } : {}) });
    guardar();
    responder(imagenes);
  }
  async function decirSugerida({ texto, conTablero }) {
    const suyas = conTablero && fotos ? datos().tablero.slice(0, fotos.maxCount) : [];
    decir(texto, await Promise.all(suyas.map(leerFoto)).catch(() => []));
  }

  // ---------- Abrir y cerrar ----------
  function abrir() {
    panel.hidden = false;
    $(".mo-idea").hidden = true;
    raiz.classList.add("mo-abierta");
    $(".mo-abrir").setAttribute("aria-expanded", "true");
    if (!peticion) pintar(); else alFinal();
    // En el móvil, el foco abriría el teclado encima de la charla.
    (matchMedia("(pointer: fine)").matches ? caja : charla).focus();
  }
  function cerrar() {
    panel.hidden = true;
    raiz.classList.remove("mo-abierta");
    $(".mo-abrir").setAttribute("aria-expanded", "false");
    $(".mo-abrir").focus();
  }

  $(".mo-abrir").onclick = () => (panel.hidden ? abrir() : cerrar());
  $(".mo-cerrar").onclick = cerrar;
  panel.addEventListener("keydown", (e) => { if (e.key === "Escape") cerrar(); });
  $(".mo-pie").onsubmit = (e) => {
    e.preventDefault();
    if (peticion) return peticion.abort();
    const texto = caja.value.trim() || (adjunta ? "¿Qué le parece?" : "");
    if (!texto) return;
    const foto = adjunta;
    caja.value = "";
    adjunta = null;
    pintarAdjunta();
    decir(texto, foto ? [foto] : [], Boolean(foto));
  };
  caja.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" || e.shiftKey || e.isComposing) return;
    e.preventDefault();
    if (!peticion) $(".mo-pie").requestSubmit();
  });
  $(".mo-preguntas").onclick = (e) => { const b = e.target.closest("button"); if (b) decirSugerida(sugeridas[b.dataset.i]); };
  $(".mo-foto").onclick = () => $("#mo-archivo").click();
  $("#mo-archivo").onchange = (e) => { adjunta = e.target.files[0] || null; e.target.value = ""; pintarAdjunta(); caja.focus(); };
  $(".mo-adjunta button").onclick = () => { adjunta = null; pintarAdjunta(); };
  $(".mo-nueva").onclick = (e) => {
    if (e.target.textContent === "Borrar charla") { e.target.textContent = "Confirmar"; return; }
    peticion?.abort();
    peticion = fallo = null;
    mensajes = [];
    vaciada = true;
    guardar();
    pintar();
    pintarEnvio();
  };

  // ---------- Idea del día ----------
  const hoy = new Date().toDateString();
  const idea = () => sugerenciaDelDia(datos().prendas, new Date(), datos().opiniones);
  $(".mo-idea-ver").onclick = () => {
    recordar.guardar(hoy);
    const texto = idea();
    if (texto && !peticion) { mensajes.push({ de: "modista", texto }); guardar(); }
    abrir();
  };
  $(".mo-idea-no").onclick = () => { recordar.guardar(hoy); $(".mo-idea").hidden = true; };
  $(".mo-idea").hidden = recordar.leer() === hoy || !idea();

  almacen.escuchar("modista", (docs, deCache) => {
    const doc = docs.find((d) => d.id === CHARLA);
    if (!cargada) {
      if (deCache) return;
      cargada = true;
      // Lo que se haya dicho mientras cargaba va detrás de lo que ya había.
      const nuevos = mensajes;
      mensajes = [...(vaciada ? [] : doc?.mensajes || []), ...nuevos];
      guardada = doc?.guardada || 0;
      if (nuevos.length || vaciada) guardar();
      if (!peticion) pintar();
      return;
    }
    if (!doc || peticion || doc.guardada <= guardada) return;
    guardada = doc.guardada;
    mensajes = doc.mensajes || [];
    pintar();
  }, () => {});

  return { abrir, preguntar: (texto) => { abrir(); decir(texto); } };
}
