import {
  CALORES, CATEGORIAS, COLORES, CORTES, CUELLOS, ESTILOS, GROSORES, TEMPORADAS, aplicarAjuste, choques, componer, fichaPendiente, fotoSuelta, fotosPuestas, fusionarGrupos,
  hacerPrincipal, haySuelta, limpiarGrupos, marcarPuesta, ponerPrenda, rasgosDe, separar, sinModelo, sinTildes, soloCambios, sugerir,
  tandasPorComparar, tieneRasgos, unir,
} from "./modelo.js";
import { CORTES_ABAJO, CORTES_CALZADO, DIBUJOS, MAX_ACENTOS, disenoDe, llevaCorte } from "./estilo.js";
import { crearPortada, fondo } from "./portada.js";
import { abrirAlmacen } from "./datos.js";
import { corregirLuz, girar, hojas, huella, procesar, recortarDentro } from "./fotos.js";
import { fotogramas, recortarCaja } from "./video.js";
import { agrupar, buscarPrendas, etiquetar, fotosPorTanda, prepararIA, proponer, textoError } from "./ia.js";
import { montarCompras } from "./compras.js";
import { montarTallas } from "./tallas.js";
import { montarModista } from "./modista.js";

const $ = (id) => document.getElementById(id);
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const mayus = (t) => t[0].toUpperCase() + t.slice(1);
const opciones = (lista, vacia) =>
  `<option value="">${vacia}</option>` + lista.map((v) => `<option value="${v}">${mayus(v)}</option>`).join("");

let almacen, ia = { texto: false, fotos: false };
let prendas = [], pendientes = [], uniones = [], outfits = [], opiniones = [], cargado = false, ocupado = false;
let borrador = [], fijas = new Set(), editando = null, cajon = "arriba", ideas = [], abierta = null, modo = "sueltas";

// Una prenda unida a otra sigue respondiendo por su id.
const porId = (id) => prendas.find((p) => p.id === id) || prendas.find((p) => p.vistas?.some((v) => v.id === id));
const reales = (ids) => [...new Set(ids.map(porId))].filter((p) => p?.categoria);
const puestas = () => reales(borrador);
/** Las que se pueden enseñar en un outfit: clasificadas y con una imagen sin nadie dentro. */
const combinables = () => prendas.filter((p) => p.categoria && fotoSuelta(p));
/** Sugiere un outfit y lo recuerda, para no insistir con las mismas prendas en la portada ni en el taller. */
const recientes = [];
function combinar(opciones) {
  const o = sugerir(combinables(), { ...opciones, recientes, opiniones });
  recientes.unshift(o.map((p) => p.id));
  recientes.length = Math.min(recientes.length, 10);
  return o;
}
const refFoto = (f) => (sinModelo(f) ? f.recorte : f.original);
/** Esa foto en concreto. */
const imagenFoto = (f, alt = "") =>
  `<img loading="lazy" src="${esc(almacen.urlFoto(refFoto(f)))}" alt="${esc(alt)}"${sinModelo(f) ? "" : ' class="foto"'}>`;
/** La foto que mejor enseña la prenda sola. */
const imagen = (p, alt = "") => imagenFoto(fotoSuelta(p) || p, alt);

function avisar(texto) { $("aviso").textContent = texto || ""; $("aviso").hidden = !texto; }
function progreso(texto, valor = 0) {
  $("progreso").hidden = !texto;
  $("progreso").firstElementChild.textContent = texto || "";
  $("progreso").lastElementChild.value = valor;
}
/** Ejecuta una acción de guardado y avisa si falla. */
async function intentar(f) {
  try { await f(); return true; } catch (e) {
    avisar(e?.code === "quota_exceeded" || e?.code === "quota_or_state"
      ? "El almacén está lleno. Elimina prendas que ya no uses para seguir guardando."
      : "No se ha podido guardar el cambio. Prueba otra vez.");
    return false;
  }
}

// ---------- Armario ----------
const VACIO = `<div class="vacio"><h2>Cuelga aquí tu ropa</h2>
<p>Haz una foto a cada prenda, sola y también puesta para ver el corte. Claude las recorta, las clasifica y las cuelga en su sitio.</p>
<p>Si prefieres ir más rápido, extiende la ropa y grábala despacio con el móvil: tú confirmas qué prendas son tuyas.</p></div>`;

let pintarPortada;
function pintarArmario() {
  if (!cargado) return;
  pintarPortada(combinables());
  const llevadas = prendas.flatMap(fotosPuestas).length;
  $("modos").hidden = !llevadas && modo === "sueltas";
  for (const b of $("modos").children) b.setAttribute("aria-pressed", b.dataset.modo === modo);
  if (!prendas.length) { $("barras").innerHTML = pendientes.length ? "" : VACIO; return; }
  const q = sinTildes($("f-buscar").value.trim()), color = $("f-color").value, temp = $("f-temporada").value;
  const vistas = prendas.filter((p) =>
    (!q || sinTildes(p.nombre).includes(q)) && (!color || p.color === color) &&
    (!temp || !p.temporadas?.length || p.temporadas.includes(temp)));
  const bloque = (id, nombre, lista) => !lista.length ? "" :
    `<div class="seccion" id="s-${id}"><h2>${nombre} <span>${lista.length}</span></h2><div class="colgadas${lista.length > 4 ? " grande" : ""}">${lista.map((p) =>
      `<button class="prenda ${fondo(p)}" data-prenda="${esc(p.id)}"><b>${imagen(p)}</b>${fotosPuestas(p).length ? `<i>${fotosPuestas(p).length === 1 ? "1 puesta" : `${fotosPuestas(p).length} puestas`}</i>` : ""}<span>${esc(p.nombre)}</span></button>`).join("")}</div></div>`;
  if (modo === "puestas") { $("barras").innerHTML = puestasHTML(vistas); return; }
  $("barras").innerHTML =
    bloque("sin", "Sin clasificar", vistas.filter((p) => !p.categoria)) +
    CATEGORIAS.map((c) => bloque(c.id, c.nombre, vistas.filter((p) => p.categoria === c.id))).join("") ||
    '<p class="nota">Ninguna prenda coincide con esos filtros.</p>';
}
/** Cada foto puesta, con la prenda suelta a la que corresponde. */
function puestasHTML(lista) {
  const tarjeta = (p, f) => `<div class="llevada ${fondo(p)}">
<button data-prenda="${esc(p.id)}" data-foto="${esc(f === p ? "" : f.id)}" data-entera="1" aria-label="Foto puesta de ${esc(p.nombre)}"><img loading="lazy" src="${esc(almacen.urlFoto(f.original))}" alt=""></button>
<button data-prenda="${esc(p.id)}" data-foto="suelta">${fotoSuelta(p) ? imagen(p) : ""}<span>${esc(p.nombre)}${haySuelta(p) ? "" : "<small>Falta su foto suelta</small>"}</span></button></div>`;
  const bloque = (id, nombre, suyas) => {
    const con = suyas.filter((p) => fotosPuestas(p).length), sin = suyas.filter((p) => !fotosPuestas(p).length);
    return !suyas.length ? "" : `<div class="seccion" id="s-${id}"><h2>${nombre} <span>${con.length} de ${suyas.length} con foto puesta</span></h2>
${con.length ? `<div class="colgadas">${con.flatMap((p) => fotosPuestas(p).map((f) => tarjeta(p, f))).join("")}</div>` : ""}
${sin.length ? `<p class="nota">Sin foto puesta: ${sin.map((p) => esc(p.nombre)).join(", ")}.</p>` : ""}</div>`;
  };
  return CATEGORIAS.map((c) => bloque(c.id, c.nombre, lista.filter((p) => p.categoria === c.id))).join("") ||
    '<p class="nota">Ninguna prenda coincide con esos filtros.</p>';
}
const pintarBotonEtiquetar = () => {
  $("b-etiquetar").hidden = !ia.fotos || ocupado || !prendas.some((p) => !p.categoria);
  $("b-repetidas").hidden = !ia.fotos || ocupado || prendas.some((p) => !p.categoria) || !sinComparar().length;
  $("b-revisar").hidden = !ia.fotos || ocupado || pendientesDeUnir().length > 0 || !prendas.some((p) => p.categoria && !p.revisada);
};

const pausa = (ms) => new Promise((ok) => setTimeout(ok, ms));
const LLENO = ["quota_exceeded", "quota_or_state"];
/** Repite una operación que falla por un corte pasajero. Si no hay remedio, lanza el error. */
async function insistir(f, inutil = LLENO) {
  for (let i = 1; ; i++) {
    try { return await f(); } catch (e) {
      if (i === 3 || inutil.includes(e?.code)) throw e;
      await pausa(i * 1500);
    }
  }
}

/**
 * Cada foto queda guardada en cuanto se recorta, y Claude las clasifica por tandas
 * mientras se recortan las siguientes. Si la carga se corta, basta con volver a
 * elegir las mismas fotos: las que ya están se saltan.
 */
async function importar(archivos) {
  const imagenes = [...archivos].filter((f) => f.type.startsWith("image/") || /\.(hei[cf])$/i.test(f.name));
  if (!cargado || ocupado) return avisar(ocupado ? "Espera a que termine la carga en curso." : "El armario aún se está abriendo.");
  if (!imagenes.length) return avisar("No hay fotos en lo que has elegido.");
  ocupado = true;
  avisar("");
  pintarBotonEtiquetar();
  const ilegibles = [], conocidas = new Set(prendas.flatMap((p) => [p.id, ...(p.vistas || []).map((v) => v.id)]));
  const etiquetado = { sin: 0, error: null }, notas = [];
  let repetidas = 0, sinRecorte = 0, anadidas = 0, sinGuardar = 0, seguidas = 0, tanda = [], enCurso = Promise.resolve(), lleno = false;
  const clasificar = async () => {
    const lista = tanda;
    tanda = [];
    await enCurso;
    enCurso = etiquetarTanda(lista, etiquetado);
  };
  for (const [i, f] of imagenes.entries()) {
    progreso(`Guardando foto ${i + 1} de ${imagenes.length}. No cierres la página.`, i / imagenes.length);
    let id, r;
    try {
      id = await huella(f);
      if (conocidas.has(id)) { repetidas++; continue; }
      r = await procesar(f);
    } catch { ilegibles.push(f.name); continue; }
    try {
      const original = await insistir(() => almacen.subirFoto(r.original));
      const recorte = r.recorte ? await insistir(() => almacen.subirFoto(r.recorte)) : "";
      const prenda = {
        id, nombre: f.name.replace(/\.[^.]+$/, "").slice(0, 60) || "Prenda", categoria: "", color: r.color,
        estilos: [], temporadas: [], original, recorte, conFondo: false, creada: Date.now() + i,
      };
      await insistir(() => almacen.guardar("prendas", prenda));
      conocidas.add(id);
      anadidas++;
      seguidas = 0;
      if (!r.recorte) sinRecorte++;
      tanda.push({ prenda, foto: r.original });
    } catch (e) {
      console.warn("Guardar foto:", e);
      sinGuardar++;
      lleno = LLENO.includes(e?.code);
      // Tres fallos seguidos no son mala suerte: no merece la pena seguir.
      if (lleno || ++seguidas === 3) { sinGuardar += imagenes.length - i - 1; break; }
    }
    if (ia.fotos && tanda.length >= fotosPorTanda()) await clasificar();
  }
  if (ia.fotos && tanda.length) await clasificar();
  if (ia.fotos && anadidas) progreso("Claude está clasificando las últimas fotos", 0.98);
  await enCurso;
  if (sinGuardar) notas.push(lleno
    ? `El almacén está lleno. Sin guardar: ${sinGuardar}.`
    : `Sin guardar por un corte de conexión: ${sinGuardar}. Vuelve a elegir las mismas fotos: las que ya están se saltan.`);
  if (anadidas) notas.push(`Fotos añadidas: ${anadidas}.`);
  if (repetidas) notas.push(`Ya estaban en el armario: ${repetidas}.`);
  if (sinRecorte) notas.push(`Se muestran con su fondo porque no se han podido recortar: ${sinRecorte}.`);
  if (ilegibles.length) notas.push(`No se han podido abrir: ${ilegibles.join(", ")}. Si son HEIC, conviértelas a JPG.`);
  if (anadidas && !ia.fotos) notas.push("Toca cada prenda para indicar su categoría.");
  if (anadidas && ia.fotos) {
    anotarEtiquetado(etiquetado, notas);
    if (!etiquetado.error) await buscarRepetidas(notas);
  }
  terminar(notas.join("\n"));
}
function terminar(texto) {
  ocupado = false;
  progreso("");
  avisar(texto);
  pintarTodo();
}

// Sin permiso, sin cuota o sin sesión, repetir la petición no sirve de nada.
const SIN_REMEDIO = ["not_granted", "sampling_disabled", "rate_limited", "session_expired"];
// Fallos de esas fotos en concreto: las demás tandas pueden seguir.
const DE_LA_TANDA = ["image_rejected", "refused", "empty_completion"];
/** Clasifica hasta `fotosPorTanda()` prendas. No lanza: lo que falle queda contado en `cuenta`. */
async function etiquetarTanda(lista, cuenta) {
  if (cuenta.error) { cuenta.sin += lista.length; return; }
  const legibles = [];
  for (const { prenda, foto } of lista) {
    try { legibles.push({ prenda, foto: await corregirLuz(foto || await leerFoto(prenda.original)) }); }
    catch (e) { console.warn("Leer foto:", e); cuenta.sin++; }
  }
  if (!legibles.length) return;
  let fichas;
  try { fichas = await insistir(() => etiquetar(legibles.map((l) => l.foto)), [...SIN_REMEDIO, ...DE_LA_TANDA]); }
  catch (e) {
    console.warn("Clasificar:", e);
    cuenta.sin += legibles.length;
    if (e?.code !== "invalid_json" && !DE_LA_TANDA.includes(e?.code)) cuenta.error = e;
    return;
  }
  for (const [j, { ficha, ajuste }] of fichas.entries()) {
    if (!ficha) { cuenta.sin++; continue; }
    const actual = prendas.find((p) => p.id === legibles[j].prenda.id);
    if (!actual) continue;
    try { await ajustar(actual, ajuste, fichaPendiente(ficha, legibles[j].prenda, actual)); }
    catch (e) {
      console.warn("Ajustar:", e);
      cuenta.sin++;
      if (LLENO.includes(e?.code)) cuenta.error = e;
    }
  }
}
function anotarEtiquetado({ sin, error }, notas) {
  if (error) notas.push(textoError(error));
  if (sin) notas.push(`Sin clasificar: ${sin}. Pulsa «Etiquetar con Claude» para seguir donde se quedó, o toca cada una para elegir su categoría.`);
}
async function etiquetarTodas(lista, notas) {
  const n = fotosPorTanda(), cuenta = { sin: 0, error: null };
  for (let i = 0; i < lista.length; i += n) {
    progreso(`Claude está clasificando la ropa: ${i} de ${lista.length}`, i / lista.length);
    await etiquetarTanda(lista.slice(i, i + n), cuenta);
  }
  anotarEtiquetado(cuenta, notas);
  return !cuenta.error;
}

async function leerFoto(ref) {
  const r = await fetch(almacen.urlFoto(ref));
  if (!r.ok) throw new Error(`Foto no disponible: ${r.status}`);
  return r.blob();
}

/**
 * Endereza la foto o recorta solo la prenda, guarda el resultado y retira los archivos
 * que sustituye. `ficha` son las etiquetas, para una prenda sin clasificar. Devuelve la
 * prenda guardada, o null si se ha eliminado mientras tanto.
 */
async function ajustar(prenda, { giro = 0, caja = null, puesta = Boolean(caja) || Boolean(prenda.puesta) }, ficha) {
  const nueva = { puesta, revisada: true, original: prenda.original, recorte: prenda.recorte };
  if (giro) {
    nueva.original = await almacen.subirFoto(await girar(await leerFoto(prenda.original), giro));
    if (prenda.recorte) nueva.recorte = await almacen.subirFoto(await girar(await leerFoto(prenda.recorte), giro));
  } else if (caja) {
    const recorte = await recortarDentro(await leerFoto(prenda.original), caja);
    if (recorte) Object.assign(nueva, { recorte: await almacen.subirFoto(recorte), limpia: true });
  }
  // Una foto puesta sin recortar no sirve para los outfits: se puede volver a intentar.
  if (nueva.puesta && !nueva.limpia) nueva.revisada = false;
  const { prenda: guardar, usadas } = aplicarAjuste(prendas, prenda, nueva, ficha);
  if (guardar) await almacen.guardar("prendas", guardar);
  // Sobran las fotos sustituidas o, si la prenda ha cambiado entretanto, las recién hechas.
  const [sobran, quedan] = usadas ? [prenda, nueva] : [nueva, prenda];
  for (const k of ["original", "recorte"]) if (sobran[k] && sobran[k] !== quedan[k]) await almacen.borrarFoto(sobran[k]).catch(() => {});
  return guardar;
}

const sinComparar = () => prendas.filter((p) => p.categoria && !p.comparada);
/** Busca fotos de la misma prenda entre las que aún no se han comparado y el resto del armario. */
async function buscarRepetidas(notas) {
  const nuevas = new Set(sinComparar().map((p) => p.id));
  const tandas = tandasPorComparar(prendas, nuevas, fotosPorTanda() * 9);
  let grupos = [], entero = true;
  for (const [i, lista] of tandas.entries()) {
    progreso(`Claude está buscando fotos de la misma prenda: ${i} de ${tandas.length}`, i / tandas.length);
    try {
      const fotos = [];
      for (const p of lista) fotos.push(await leerFoto(p.original));
      const hojasLista = await hojas(fotos);
      const r = await insistir(() => agrupar(hojasLista, lista), SIN_REMEDIO);
      grupos = fusionarGrupos([...grupos, ...limpiarGrupos(r, lista, nuevas, uniones)]);
    } catch (e) {
      notas.push(`No se han comparado todas las fotos. ${textoError(e)} Puedes seguir después con «Buscar repetidas».`);
      entero = false;
      break;
    }
  }
  await intentar(async () => {
    for (const g of grupos) {
      // Si alguna ya estaba en una propuesta sin contestar, se amplía esa.
      const previa = uniones.find((u) => u.estado === "pendiente" && u.ids.some((id) => g.ids.includes(id)));
      if (previa) previa.ids = [...new Set([...previa.ids, ...g.ids])];
      await insistir(() => almacen.guardar("uniones", previa || { ...g, id: crypto.randomUUID(), estado: "pendiente" }));
    }
    if (entero) for (const id of nuevas) {
      const p = porId(id);
      if (p?.id === id) await insistir(() => almacen.guardar("prendas", { ...p, comparada: true }));
    }
  });
  const n = pendientesDeUnir().length;
  if (n) notas.push(`Posibles prendas repetidas: ${n}. Confirma si son la misma.`);
}

/** Clasifica las prendas que diga `cuales` y busca repetidas entre lo que falte por comparar. */
async function repasar(cuales, comparar, sinNotas = "") {
  if (ocupado) return;
  ocupado = true;
  pintarBotonEtiquetar();
  const notas = [];
  progreso("Preparando las fotos");
  const bien = await etiquetarTodas(prendas.filter(cuales).map((prenda) => ({ prenda })), notas);
  if (bien && comparar) await buscarRepetidas(notas);
  terminar(notas.join("\n") || sinNotas);
}
const revisarFotos = () => repasar((p) => p.categoria && !p.revisada, false, "Recortes revisados.");
const etiquetarPendientes = () => repasar((p) => !p.categoria, true);
const compararPendientes = () => repasar(() => false, true, "No hay prendas repetidas.");

// ---------- Uniones ----------
const deUnion = (u) => reales(u.ids);
const pendientesDeUnir = () => uniones.filter((u) => u.estado === "pendiente" && deUnion(u).length > 1);

function pintarUniones() {
  if (!cargado) return;
  const lista = pendientesDeUnir();
  // Las casillas que se hayan cambiado sobreviven a que lleguen datos nuevos.
  const antes = new Map([...document.querySelectorAll("#uniones input")].map((e) => [e.id, e.checked]));
  const marca = (id, defecto) => (antes.get(id) ?? defecto ? " checked" : "");
  $("uniones").innerHTML = !lista.length ? "" :
    `<div class="seccion"><h2>¿Es la misma prenda? <span>${lista.length} por revisar</span></h2>
<p class="nota">Al unirlas, la prenda cuelga una sola vez y guarda todas sus fotos. Después puedes separarlas desde su ficha.</p>
${lista.length > 1 ? '<button data-union-accion="todas">Unir todas</button>' : ""}
<div class="uniones">${lista.map((u) => {
      const suyas = deUnion(u), principal = porId(u.principal) || suyas[0];
      return `<div class="union" data-union="${esc(u.id)}"><h3>${esc(principal.nombre)}</h3><div>${suyas.map((p) => {
        const s = `u-${esc(u.id)}-${esc(p.id)}`;
        return `<div>${imagenFoto(p, p.nombre)}<label><input type="checkbox" id="${s}-si" value="${esc(p.id)}"${marca(`${s}-si`, true)}> Es la misma</label><label><input type="radio" id="${s}-pr" name="pr-${esc(u.id)}" value="${esc(p.id)}"${marca(`${s}-pr`, p === principal)}> Principal</label></div>`;
      }).join("")}</div><div class="barra"><button class="fuerte" data-union-accion="si">Unir</button><button data-union-accion="no">No son la misma</button></div></div>`;
    }).join("")}</div></div>`;
}

async function unirPrendas(principal, otras) {
  const unida = unir(principal, otras);
  await almacen.guardar("prendas", unida);
  for (const p of otras) await almacen.borrar("prendas", p.id);
  return unida;
}
async function resolverUnion(id, accion) {
  const u = uniones.find((x) => x.id === id), tarjeta = document.querySelector(`[data-union="${CSS.escape(id)}"]`);
  if (!u || !tarjeta) return true;
  return intentar(async () => {
    if (accion === "no") return almacen.guardar("uniones", { ...u, estado: "no" });
    const marcadas = [...tarjeta.querySelectorAll("[type=checkbox]:checked")].map((e) => porId(e.value)).filter(Boolean);
    const elegida = porId(tarjeta.querySelector("[type=radio]:checked")?.value);
    const principal = marcadas.includes(elegida) ? elegida : marcadas[0];
    if (marcadas.length < 2) return avisar("Marca al menos dos fotos de la misma prenda para unirlas.");
    const unida = await unirPrendas(principal, marcadas.filter((p) => p !== principal));
    await almacen.guardar("uniones", { ...u, estado: "unida" });
    if (principal.id === u.principal && !principal.revisada && (u.giro || u.caja)) await ajustar(unida, u);
  });
}
async function unirTodas() {
  const lista = pendientesDeUnir().map((u) => u.id);
  let bien = true;
  for (const [i, id] of lista.entries()) {
    progreso(`Uniendo ${i + 1} de ${lista.length}`, i / lista.length);
    bien = await resolverUnion(id, "si");
    if (!bien) break;
  }
  progreso("");
  if (bien) avisar("Prendas unidas.");
}

// ---------- Vídeo y confirmación ----------
async function importarVideo(archivo) {
  if (!cargado || ocupado) return avisar(ocupado ? "Espera a que termine la carga en curso." : "El armario aún se está abriendo.");
  if (!ia.fotos) return avisar("Para buscar prendas en un vídeo hace falta Claude, y no está disponible aquí. Puedes añadir fotos.");
  ocupado = true;
  avisar("");
  pintarBotonEtiquetar();
  let nota = "", imagenes = [], hallazgos = [], anadidas = 0;
  progreso("Buscando las imágenes más nítidas del vídeo");
  try { imagenes = await fotogramas(archivo, (n) => progreso("Buscando las imágenes más nítidas del vídeo", n)); }
  catch (e) { console.warn("Vídeo:", e); }
  if (!imagenes.length) nota = "Este navegador no puede abrir el vídeo. Prueba a subirlo desde el móvil con el que lo grabaste.";
  else {
    const mirando = (n) => progreso(`Claude está buscando prendas en ${imagenes.length} imágenes. Puede tardar varios minutos; no cierres la página.`, n);
    const r = await buscarPrendas(imagenes, [...prendas, ...pendientes], mirando);
    hallazgos = r.hallazgos;
    if (r.error) nota = textoError(r.error) + (hallazgos.length ? "\nEl vídeo se ha revisado solo en parte. Confirma lo que ha encontrado." : "");
    else if (!hallazgos.length) nota = "No se ha encontrado ropa en el vídeo. Prueba con más luz y más despacio.";
  }
  for (const [i, { vistas, ...ficha }] of hallazgos.entries()) {
    progreso(`Recortando prenda ${i + 1} de ${hallazgos.length}`, i / hallazgos.length);
    const bien = await intentar(async () => {
      const guardadas = [];
      for (const { foto, caja } of vistas) {
        const r = await procesar(await recortarCaja(await corregirLuz(imagenes[foto]), caja), { luz: false });
        guardadas.push({ original: await almacen.subirFoto(r.original), recorte: r.recorte ? await almacen.subirFoto(r.recorte) : "" });
      }
      const [primera, ...otras] = guardadas;
      await almacen.guardar("prendas", {
        color: "", ...ficha, ...primera, otras, id: crypto.randomUUID(), conFondo: false, pendiente: true, creada: Date.now() + i,
      });
      anadidas++;
    });
    if (!bien) break;
  }
  ocupado = false;
  progreso("");
  if (nota) avisar(nota);
  else if (anadidas && anadidas === hallazgos.length) avisar(`Prendas encontradas: ${anadidas}. Confirma cuáles son tuyas.`);
  pintarBotonEtiquetar();
}

const campo = (id, cual) => document.querySelector(`[data-duda="${CSS.escape(id)}"] [name=${cual}]`);
function pintarDudas() {
  if (!cargado) return;
  // Lo que se haya escrito en las tarjetas sobrevive a que lleguen datos nuevos.
  const escrito = new Map(pendientes.map((p) => [p.id, { nombre: campo(p.id, "nombre")?.value, categoria: campo(p.id, "categoria")?.value }]));
  const buscar = (p) => `https://www.google.com/search?udm=2&q=${encodeURIComponent(`${p.nombre} ${p.color || ""}`.trim())}`;
  $("revisar").innerHTML = !pendientes.length ? "" :
    `<div class="seccion"><h2>¿Son tuyas? <span>${pendientes.length} por confirmar</span></h2><div class="dudas">${pendientes.map((p) =>
      `<div class="duda" data-duda="${esc(p.id)}">${imagen(p, p.nombre)}
${p.repetida ? `<p>Se parece a una que ya tienes: ${esc(p.repetida)}</p>` : ""}
<input name="nombre" maxlength="60" aria-label="Nombre" value="${esc(escrito.get(p.id)?.nombre ?? p.nombre)}">
<select name="categoria" aria-label="Categoría">${CATEGORIAS.map((c) => `<option value="${c.id}"${c.id === (escrito.get(p.id)?.categoria ?? p.categoria) ? " selected" : ""}>${c.nombre}</option>`).join("")}</select>
<div class="barra"><button class="fuerte" data-accion="si">Sí, añadir</button><button data-accion="no">No</button></div>
<div class="barra">${p.otras?.length ? '<button data-accion="otra">Otra imagen</button>' : ""}<button data-accion="foto">Cambiar foto</button></div>
<p><a href="${esc(buscar(p))}" target="_blank" rel="noopener">Buscar una igual en Google</a></p></div>`).join("")}</div></div>`;
}
const borrarFotos = async (vistas) => {
  for (const ref of vistas.flatMap((v) => [v.original, v.recorte])) if (ref) await almacen.borrarFoto(ref).catch((e) => console.warn("Borrar foto:", e));
};
let cambiandoFoto = null;
async function resolverDuda(id, accion) {
  const p = pendientes.find((x) => x.id === id);
  if (!p) return;
  if (accion === "foto") { cambiandoFoto = id; $("i-cambio").click(); return; }
  const escrito = { nombre: campo(id, "nombre").value.trim() || p.nombre, categoria: campo(id, "categoria").value };
  const { otras = [], pendiente, repetida, ...ficha } = p;
  await intentar(async () => {
    if (accion === "no") {
      await almacen.borrar("prendas", id);
      await borrarFotos([p, ...otras]);
    } else if (accion === "si") {
      await almacen.guardar("prendas", { ...ficha, ...escrito });
      await borrarFotos(otras);
    } else {
      const [siguiente, ...resto] = otras;
      await almacen.guardar("prendas", { ...p, ...escrito, ...siguiente, otras: [...resto, { original: p.original, recorte: p.recorte }] });
    }
  });
}
async function cambiarFoto(archivo) {
  const p = pendientes.find((x) => x.id === cambiandoFoto);
  if (!p || !archivo) return;
  const escrito = { nombre: campo(p.id, "nombre").value.trim() || p.nombre, categoria: campo(p.id, "categoria").value };
  let r;
  try { r = await procesar(archivo); } catch { return avisar("No se ha podido abrir esa foto. Prueba con un JPG o un PNG."); }
  await intentar(async () => {
    const original = await almacen.subirFoto(r.original), recorte = r.recorte ? await almacen.subirFoto(r.recorte) : "";
    await almacen.guardar("prendas", { ...p, ...escrito, original, recorte, otras: [{ original: p.original, recorte: p.recorte }, ...(p.otras || [])] });
  });
}

// ---------- Ficha ----------
let vista = ""; // Id de la foto adicional que se está viendo; vacío para la principal.
let entera = false; // Si de una foto puesta se ve entera o solo la prenda recortada.
function verFotoFicha() {
  const v = abierta.vistas?.find((x) => x.id === vista);
  if (!v) vista = "";
  const f = v || { ...abierta, conFondo: $("p-fondo").checked };
  if (!f.puesta || !f.limpia) entera = Boolean(f.puesta);
  $("p-foto").src = almacen.urlFoto(entera ? f.original : refFoto(f));
  $("p-puesta").checked = Boolean(f.puesta);
  // De una foto puesta y recortada salen dos imágenes: la prenda sola y la foto entera.
  const imagenes = [{ ...abierta, id: "" }, ...(abierta.vistas || [])].flatMap((x) =>
    [...(x.puesta && !x.limpia ? [] : [{ x, puesta: false }]), ...(x.puesta ? [{ x, puesta: true }] : [])]);
  $("p-vistas").innerHTML = imagenes.length < 2 ? "" : imagenes.map(({ x, puesta }, i) =>
    `<button type="button" data-vista="${esc(x.id)}"${puesta ? ' data-entera="1"' : ""} aria-pressed="${x.id === vista && puesta === entera}" aria-label="Foto ${i + 1}, ${puesta ? "puesta" : "suelta"}">${imagenFoto(puesta ? { ...x, recorte: "" } : x)}<small>${puesta ? "Puesta" : "Suelta"}</small></button>`).join("");
  $("p-principal").hidden = $("p-separar").hidden = !v;
  $("p-girar").hidden = Boolean(v);
  $("p-fondo-l").hidden = Boolean(v) || !abierta.recorte || Boolean(abierta.puesta);
  $("p-borrar").textContent = "Eliminar";
}
/** Aplica un cambio de fotos a la ficha abierta sin tocar lo que se esté escribiendo. */
async function cambiarFicha(f) {
  const botones = document.querySelectorAll("#ficha button");
  botones.forEach((b) => { b.disabled = true; });
  const antes = abierta;
  await intentar(async () => {
    const nueva = await f(prendas.find((p) => p.id === antes.id) || antes);
    if (abierta !== antes || !nueva) return;
    abierta = nueva;
    $("p-fondo").checked = fichaInicial.conFondo = Boolean(nueva.conFondo);
    vista = "";
  });
  botones.forEach((b) => { b.disabled = false; });
  if (abierta) { opcionesUnir(); verFotoFicha(); }
}
function opcionesUnir() {
  const otras = prendas.filter((p) => p.id !== abierta.id && p.categoria === abierta.categoria);
  $("p-unir").innerHTML = '<option value="">Es la misma que…</option>' + otras.map((p) => `<option value="${esc(p.id)}">${esc(p.nombre)}</option>`).join("");
  $("p-unir-l").hidden = !otras.length;
}
const pares = (o) => Object.entries(o).map(([id, nombre]) => `<option value="${id}">${nombre}</option>`).join("");
/** Cómo sienta: solo en prendas de torso. Si se cambia la categoría, se parte de lo normal en la nueva. */
function ponerRasgos(p) {
  const r = rasgosDe(p), d = disenoDe(p), corte = llevaCorte(p.categoria);
  $("p-corte-abajo-l").hidden = !corte;
  $("p-corte-abajo").innerHTML = pares(p.categoria === "calzado" ? CORTES_CALZADO : CORTES_ABAJO);
  if (corte) $("p-corte-abajo").value = d.corte;
  $("p-dibujo").value = d.dibujo;
  for (let i = 0; i < MAX_ACENTOS; i++) $(`p-acento${i}`).value = d.acentos[i] || "";
  $("p-rasgos").hidden = !r;
  if (!r) return;
  $("p-capucha").checked = r.capucha;
  for (const k of ["cuello", "grosor", "corte", "calor"]) $(`p-${k}`).value = r[k];
}
const leerRasgos = () => ({ capucha: $("p-capucha").checked, cuello: $("p-cuello").value, grosor: $("p-grosor").value, corte: $("p-corte").value, calor: $("p-calor").value });
const leerDiseno = () => ({
  dibujo: $("p-dibujo").value,
  acentos: [...new Set(Array.from({ length: MAX_ACENTOS }, (_, i) => $(`p-acento${i}`).value))].filter((c) => c && c !== $("p-color").value),
  ...(llevaCorte($("p-categoria").value) ? { corte: $("p-corte-abajo").value } : {}),
});
const leerFicha = () => {
  const marcadas = (campo) => [...document.querySelectorAll(`#ficha [name=${campo}]:checked`)].map((e) => e.value);
  return {
    nombre: $("p-nombre").value.trim(), categoria: $("p-categoria").value, color: $("p-color").value,
    estilos: marcadas("estilos"), temporadas: marcadas("temporadas"), conFondo: $("p-fondo").checked,
    ...(tieneRasgos($("p-categoria").value) ? { rasgos: leerRasgos() } : {}), ...leerDiseno(),
  };
};
let fichaInicial = {}; // Lo que ponía la ficha al abrirla, para guardar solo lo que se toque.
/** `foto` es el id de una de sus vistas, "" para la principal o "suelta" para la que la enseña sola. */
function abrirFicha(p, foto = "", completa = false) {
  abierta = p;
  entera = completa;
  $("p-nombre").value = p.nombre;
  $("p-categoria").value = p.categoria;
  $("p-color").value = p.color || "";
  const casillas = (campo, valores) => valores.map((v) =>
    `<label><input type="checkbox" name="${campo}" value="${v}"${p[campo]?.includes(v) ? " checked" : ""}> ${mayus(v)}</label>`).join("");
  $("p-estilos").innerHTML = casillas("estilos", ESTILOS);
  $("p-temporadas").innerHTML = casillas("temporadas", TEMPORADAS);
  $("p-fondo").checked = p.conFondo;
  ponerRasgos(p);
  const suelta = fotoSuelta(p) || p;
  vista = foto === "suelta" ? (suelta === p ? "" : suelta.id) : foto;
  opcionesUnir();
  verFotoFicha();
  fichaInicial = leerFicha();
  $("ficha").returnValue = "";
  $("ficha").showModal();
}
async function cerrarFicha() {
  const accion = $("ficha").returnValue, p = abierta;
  abierta = null;
  if (!p || !["guardar", "usar"].includes(accion)) return;
  // Mientras la ficha estaba abierta, Claude ha podido clasificar la prenda o cambiar su foto.
  const actual = prendas.find((x) => x.id === p.id);
  if (!actual) return avisar("Esa prenda ya no está en el armario.");
  const cambiada = { ...actual, ...soloCambios(fichaInicial, leerFicha()) };
  cambiada.nombre ||= actual.nombre;
  if (!(await intentar(() => almacen.guardar("prendas", cambiada))) || accion !== "usar") return;
  if (!cambiada.categoria) return avisar("Elige una categoría para poder usarla en un outfit.");
  borrador = ponerPrenda(puestas().filter((x) => x.id !== p.id), cambiada).map((x) => x.id);
  cajon = cambiada.categoria;
  location.hash = "crear";
  pintarCrear();
}
async function borrarPrenda() {
  const p = abierta, n = (p.vistas?.length || 0) + 1;
  if ($("p-borrar").textContent === "Eliminar") {
    $("p-borrar").textContent = n > 1 ? `Confirmar: eliminar con sus ${n} fotos` : "Confirmar: eliminar";
    return;
  }
  $("ficha").close("cerrar");
  await intentar(async () => {
    await almacen.borrar("prendas", p.id);
    await borrarFotos([p, ...(p.vistas || [])]);
  });
}

// ---------- Crear ----------
const tableroHTML = (lista, etiqueta) => componer(lista).map(({ prenda, caja: [x, y, w, h] }) =>
  `<${etiqueta} class="pieza" style="left:${x}%;top:${y}%;width:${w}%;height:${h}%"${etiqueta === "button" ? ` data-cambiar="${prenda.categoria}" aria-label="Cambiar ${esc(prenda.nombre)}"` : ""}>${imagen(prenda, prenda.nombre)}</${etiqueta}>`).join("");

function pintarCrear() {
  if (!cargado) return;
  const o = puestas();
  // Si una prenda se ha unido a otra, desde aquí cuenta la que la contiene.
  borrador = o.map((p) => p.id);
  fijas = new Set(reales([...fijas]).map((p) => p.id));
  $("tablero").innerHTML = o.length ? tableroHTML(o, "button")
    : `<p>${prendas.some((p) => p.categoria) ? "Elige prendas o pulsa «Combinar por mí»." : "Añade y clasifica prendas en el armario para empezar."}</p>`;
  $("puestas").innerHTML = o.map((p) =>
    `<li><span>${esc(p.nombre)}</span><button data-fijar="${esc(p.id)}" aria-pressed="${fijas.has(p.id)}">${fijas.has(p.id) ? "Fijada" : "Fijar"}</button><button data-quitar="${esc(p.id)}" aria-label="Quitar ${esc(p.nombre)}">Quitar</button></li>`).join("");
  const pegas = choques(o);
  $("c-pega").hidden = !pegas.length;
  $("c-pega").textContent = pegas.map((c) => `«${c.fuera.nombre}» no encaja sobre «${c.dentro.nombre}»: ${c.motivo}.`).join(" ");
  $("b-guardar").textContent = editando ? "Guardar cambios" : "Guardar";
  $("b-guardar").disabled = $("b-vaciar").disabled = !o.length;
  const ropa = combinables(), faltan = prendas.filter((p) => p.categoria && !fotoSuelta(p)).length;
  $("c-falta").hidden = !faltan;
  $("c-falta").textContent = `Prendas que no salen aquí porque solo tienen foto puesta: ${faltan}. Añade una foto suelta o pulsa «Mejorar recortes» en el armario.`;
  $("b-combinar").disabled = !ropa.length;
  const usadas = CATEGORIAS.filter((c) => ropa.some((p) => p.categoria === c.id));
  if (usadas.length && !usadas.some((c) => c.id === cajon)) cajon = usadas[0].id;
  $("cajones").innerHTML = usadas.map((c) =>
    `<button data-cajon="${c.id}" aria-pressed="${c.id === cajon}">${c.nombre}</button>`).join("");
  $("bandeja").innerHTML = ropa.filter((p) => p.categoria === cajon).map((p) =>
    `<button class="${fondo(p)}" data-poner="${esc(p.id)}" aria-pressed="${borrador.includes(p.id)}" aria-label="${esc(p.nombre)}" title="${esc(p.nombre)}">${imagen(p)}</button>`).join("");
}
function pintarIdeas() {
  $("ideas").innerHTML = ideas.map((o, i) =>
    `<div class="idea"><h3>${esc(o.nombre)}</h3><p>${esc(o.porque)}</p><button data-idea="${i}">Ver en el tablero</button></div>`).join("");
}
function vaciar() { borrador = []; fijas.clear(); editando = null; $("c-nombre").value = ""; pintarCrear(); }

let peticion = null;
async function pedirIdeas(ev) {
  ev.preventDefault();
  if (peticion) return peticion.abort();
  const lista = combinables();
  if (lista.length < 2) return avisar("Clasifica al menos dos prendas para pedir ideas.");
  const boton = $("pedir").querySelector("button");
  peticion = new AbortController();
  boton.textContent = "Parar";
  avisar("");
  ideas = [];
  $("ideas").innerHTML = '<p class="nota" role="status">Claude está mirando tu armario…</p>';
  try {
    ideas = await proponer(lista, {
      ocasion: $("c-ocasion").value.trim(), temporada: $("c-temporada").value, fijas: puestas().filter((p) => fijas.has(p.id)), opiniones,
    }, peticion.signal);
    if (!ideas.length) avisar("Claude no ha encontrado una combinación. Prueba con otra ocasión.");
  } catch (e) { if (e?.code !== "cancelled") avisar(textoError(e)); }
  peticion = null;
  boton.textContent = "Pedir ideas a Claude";
  pintarIdeas();
}

async function guardarOutfit() {
  const previo = outfits.find((o) => o.id === editando);
  const doc = {
    id: previo?.id || crypto.randomUUID(), nombre: $("c-nombre").value.trim() || `Outfit ${outfits.length + 1}`,
    prendas: puestas().map((p) => p.id), creado: previo?.creado || Date.now(),
  };
  $("b-guardar").disabled = true;
  if (await intentar(() => almacen.guardar("outfits", doc))) { vaciar(); avisar(`Guardado: ${doc.nombre}.`); location.hash = "outfits"; }
  else $("b-guardar").disabled = false;
}

// ---------- Guardados ----------
function pintarOutfits() {
  if (!cargado) return;
  $("guardados").innerHTML = outfits.map((o) => {
    const lista = reales(o.prendas), faltan = o.prendas.filter((id) => !porId(id)?.categoria).length;
    return `<article><div>${tableroHTML(lista, "div")}</div><h2>${esc(o.nombre)}</h2>${faltan ? `<p class="nota">Prendas que ya no están en el armario: ${faltan}</p>` : ""}
<div class="barra"><button data-abrir="${esc(o.id)}">Editar</button><button data-borrar="${esc(o.id)}" class="peligro">Eliminar</button></div></article>`;
  }).join("") || '<p class="nota">Aún no hay outfits guardados. Crea uno y aparecerá aquí.</p>';
}

// ---------- Modista ----------
let modista = null;
/** Se llama cuando el armario ya está cargado, para que pueda sugerir desde el principio. */
const abrirModista = () => {
  modista ??= montarModista({
    almacen, porId, imagen,
    datos: () => ({ prendas: combinables(), outfits, tablero: puestas(), opiniones }),
    leerFoto: (p) => leerFoto(refFoto(fotoSuelta(p) || p)),
    verOutfit: (lista, nombre) => {
      borrador = lista.map((p) => p.id);
      fijas.clear();
      editando = null;
      $("c-nombre").value = nombre.slice(0, 60);
      location.hash = "crear";
      pintarCrear();
    },
  });
};

// ---------- Eventos ----------
const alPulsar = (id, atributo, f) => $(id).addEventListener("click", (ev) => {
  const b = ev.target.closest(`[data-${atributo}]`);
  if (b) f(b.dataset[atributo], b);
});
function navegar() {
  const v = ["armario", "crear", "outfits", "compras"].find((x) => `#${x}` === location.hash) || "armario";
  document.body.dataset.vista = v;
  for (const s of document.querySelectorAll("main > section")) s.hidden = s.id !== `v-${v}`;
  for (const a of document.querySelectorAll("nav a"))
    a.hash === `#${v}` ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current");
}
function preparar() {
  pintarPortada = crearPortada({
    tablero: (lista) => tableroHTML(lista, "div"), combinar,
    usar: (lista) => { vaciar(); borrador = lista.map((p) => p.id); location.hash = "crear"; pintarCrear(); },
    opinar: (o) => intentar(() => almacen.guardar("opiniones", { id: crypto.randomUUID(), creada: Date.now(), ...o })),
  });
  $("f-color").innerHTML = opciones(Object.keys(COLORES), "Todos los colores");
  $("p-color").innerHTML = opciones(Object.keys(COLORES), "Sin indicar");
  $("f-temporada").innerHTML = $("c-temporada").innerHTML = opciones(TEMPORADAS, "Todo el año");
  $("c-estilo").innerHTML = opciones(ESTILOS, "Cualquier estilo");
  $("p-categoria").innerHTML = '<option value="">Sin clasificar</option>' + CATEGORIAS.map((c) => `<option value="${c.id}">${c.nombre}</option>`).join("");

  for (const n of ["carpeta", "fotos"]) {
    $(`b-${n}`).onclick = () => $(`i-${n}`).click();
    $(`i-${n}`).onchange = (e) => { importar([...e.target.files]); e.target.value = ""; };
  }
  $("b-video").onclick = () => $("i-video").click();
  $("i-video").onchange = (e) => { const [f] = e.target.files; e.target.value = ""; if (f) importarVideo(f); };
  $("i-cambio").onchange = (e) => { const [f] = e.target.files; e.target.value = ""; cambiarFoto(f); };
  $("revisar").addEventListener("click", async (ev) => {
    const b = ev.target.closest("[data-accion]"), tarjeta = ev.target.closest("[data-duda]");
    if (!b) return;
    b.disabled = true;
    await resolverDuda(tarjeta.dataset.duda, b.dataset.accion);
    b.disabled = false;
  });
  addEventListener("dragover", (e) => e.preventDefault());
  addEventListener("drop", async (e) => { e.preventDefault(); const f = await soltados(e.dataTransfer); if (f.length) importar(f); });
  $("b-etiquetar").onclick = etiquetarPendientes;
  $("b-repetidas").onclick = compararPendientes;
  addEventListener("beforeunload", (e) => { if (ocupado) e.preventDefault(); });
  for (const id of ["f-buscar", "f-color", "f-temporada"]) $(id).oninput = pintarArmario;
  alPulsar("barras", "prenda", (id, b) => abrirFicha(porId(id), b.dataset.foto, Boolean(b.dataset.entera)));
  alPulsar("modos", "modo", (m) => { modo = m; pintarArmario(); });

  $("p-dibujo").innerHTML = pares(DIBUJOS);
  for (let i = 0; i < MAX_ACENTOS; i++) $(`p-acento${i}`).innerHTML = opciones(Object.keys(COLORES), "Ninguno");
  $("p-cuello").innerHTML = pares(CUELLOS);
  $("p-grosor").innerHTML = pares(GROSORES);
  $("p-corte").innerHTML = pares(CORTES);
  $("p-calor").innerHTML = pares(CALORES);
  $("p-categoria").onchange = () => ponerRasgos({ ...abierta, categoria: $("p-categoria").value });
  $("p-fondo").onchange = verFotoFicha;
  $("p-borrar").onclick = borrarPrenda;
  alPulsar("p-vistas", "vista", (id, b) => { vista = id; entera = Boolean(b.dataset.entera); verFotoFicha(); });
  $("p-puesta").onchange = () => {
    const puesta = $("p-puesta").checked, cual = vista;
    cambiarFicha(async (p) => {
      const nueva = marcarPuesta(p, cual, puesta);
      await almacen.guardar("prendas", nueva);
      return nueva;
    });
  };
  $("p-girar").onclick = () => cambiarFicha((p) => ajustar(p, { giro: 90 }));
  $("p-principal").onclick = () => cambiarFicha(async (p) => {
    const nueva = hacerPrincipal(p, vista);
    await almacen.guardar("prendas", nueva);
    return nueva;
  });
  $("p-separar").onclick = () => cambiarFicha(async (p) => {
    const [queda, sale] = separar(p, vista);
    await almacen.guardar("prendas", sale);
    await almacen.guardar("prendas", queda);
    return queda;
  });
  $("p-unir-b").onclick = () => { const otra = prendas.find((p) => p.id === $("p-unir").value); if (otra) cambiarFicha((p) => unirPrendas(p, [otra])); };
  $("b-revisar").onclick = revisarFotos;
  $("uniones").addEventListener("click", async (ev) => {
    const b = ev.target.closest("[data-union-accion]");
    if (!b || ocupado) return;
    ocupado = true;
    pintarBotonEtiquetar();
    document.querySelectorAll("#uniones button").forEach((x) => { x.disabled = true; });
    if (b.dataset.unionAccion === "todas") await unirTodas();
    else await resolverUnion(b.closest("[data-union]").dataset.union, b.dataset.unionAccion);
    ocupado = false;
    pintarTodo();
  });
  $("ficha").onclose = cerrarFicha;

  const irACajon = (c) => { cajon = c; pintarCrear(); };
  alPulsar("tablero", "cambiar", irACajon);
  alPulsar("cajones", "cajon", irACajon);
  alPulsar("puestas", "fijar", (id) => { fijas.has(id) ? fijas.delete(id) : fijas.add(id); pintarCrear(); });
  const quitar = (id) => { borrador = borrador.filter((x) => x !== id); fijas.delete(id); pintarCrear(); };
  alPulsar("puestas", "quitar", quitar);
  alPulsar("bandeja", "poner", (id) => {
    if (borrador.includes(id)) return quitar(id);
    borrador = ponerPrenda(puestas(), porId(id)).map((p) => p.id);
    fijas = new Set([...fijas].filter((x) => borrador.includes(x)));
    pintarCrear();
  });
  $("b-combinar").onclick = () => {
    borrador = combinar({
      fijas: puestas().filter((p) => fijas.has(p.id)), temporada: $("c-temporada").value, estilo: $("c-estilo").value,
    }).map((p) => p.id);
    pintarCrear();
  };
  $("pedir").onsubmit = pedirIdeas;
  alPulsar("ideas", "idea", (i) => {
    borrador = ideas[i].prendas.reduce(ponerPrenda, []).map((p) => p.id);
    fijas.clear();
    $("c-nombre").value = ideas[i].nombre;
    pintarCrear();
    $("tablero").scrollIntoView({ block: "nearest" });
  });
  $("b-vaciar").onclick = vaciar;
  $("b-guardar").onclick = guardarOutfit;

  alPulsar("guardados", "abrir", (id) => {
    const o = outfits.find((x) => x.id === id);
    borrador = o.prendas.filter(porId);
    fijas.clear();
    editando = id;
    $("c-nombre").value = o.nombre;
    location.hash = "crear";
    pintarCrear();
  });
  alPulsar("guardados", "borrar", (id, b) => {
    if (b.textContent === "Eliminar") { b.textContent = "Confirmar"; return; }
    if (editando === id) editando = null;
    intentar(() => almacen.borrar("outfits", id));
  });
  addEventListener("hashchange", navegar);
  document.querySelector("nav").addEventListener("click", () => { if (!ocupado) avisar(""); });
}

/** Archivos soltados en la página, entrando en las carpetas. */
async function soltados(dt) {
  const entradas = [...dt.items].map((i) => i.webkitGetAsEntry?.()).filter(Boolean);
  if (!entradas.length) return [...dt.files];
  const salida = [];
  const recorrer = async (e) => {
    if (e.isFile) return salida.push(await new Promise((ok, mal) => e.file(ok, mal)));
    const lector = e.createReader();
    for (let lote; (lote = await new Promise((ok, mal) => lector.readEntries(ok, mal))).length;)
      for (const h of lote) await recorrer(h);
  };
  for (const e of entradas) await recorrer(e);
  return salida;
}

// ---------- Arranque ----------
let repintar = 0;
function pintarTodo() {
  clearTimeout(repintar);
  repintar = 0;
  pintarUniones(); pintarDudas(); pintarArmario(); pintarCrear(); pintarOutfits(); pintarBotonEtiquetar();
}
async function arrancar(estado = {}) {
  modo = estado.modo || modo;
  borrador = estado.borrador || [];
  fijas = new Set(estado.fijas);
  editando = estado.editando || null;
  preparar();
  $("c-nombre").value = estado.nombre || "";
  $("c-ocasion").value = estado.ocasion || "";
  navegar();
  const lento = setTimeout(() => avisar("El armario tarda en abrirse. Comprueba tu conexión."), 10000);
  const listos = new Set();
  const recibir = (col, asignar) => (docs, deCache) => {
    asignar(docs);
    if (deCache && !docs.length) return; // Aún no se sabe si está vacío de verdad.
    listos.add(col);
    if (listos.size < 4) return;
    if (!cargado) { cargado = true; clearTimeout(lento); avisar(""); abrirModista(); }
    // Durante una carga llegan muchos cambios seguidos: se pintan juntos.
    if (!ocupado) pintarTodo();
    else repintar ||= setTimeout(pintarTodo, 1500);
  };
  const fallo = () => { clearTimeout(lento); avisar("Se ha perdido la conexión con el armario. Recarga la página."); };
  try {
    almacen = await abrirAlmacen();
    montarCompras({ almacen, esc, guardar: (doc) => intentar(() => almacen.guardar("compras", doc)), alFallar: fallo });
    montarTallas(almacen, (doc) => intentar(() => almacen.guardar("perfil", doc)), fallo);
    almacen.escuchar("prendas", recibir("prendas", (d) => {
      d.sort((a, b) => b.creada - a.creada);
      prendas = d.filter((p) => !p.pendiente);
      pendientes = d.filter((p) => p.pendiente);
    }), fallo);
    almacen.escuchar("uniones", recibir("uniones", (d) => { uniones = d; }), fallo);
    almacen.escuchar("opiniones", recibir("opiniones", (d) => { opiniones = d; }), fallo);
    almacen.escuchar("outfits", recibir("outfits", (d) => { outfits = d.sort((a, b) => b.creado - a.creado); }), fallo);
  } catch (e) {
    clearTimeout(lento);
    $("barras").innerHTML = "";
    avisar(e.message);
  }
  ia = await prepararIA();
  $("pedir").hidden = !ia.texto;
  pintarBotonEtiquetar();
}

const hot = window.claude?.hot;
hot?.snapshot?.(() => ({
  modo, borrador, fijas: [...fijas], editando, nombre: $("c-nombre").value, ocasion: $("c-ocasion").value,
}));
hot?.ready ? hot.ready(arrancar) : arrancar(hot?.data);
