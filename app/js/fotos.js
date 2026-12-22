// De archivo a prenda: reduce la foto, la recorta y deduce su color.
import { nombreColor } from "./modelo.js";

const LADO_MAX = 1000;
let worker, turno = 0;
const esperas = new Map();

function recortar(foto) {
  if (!worker) {
    worker = new Worker(new URL("./recorte-worker.js", import.meta.url));
    worker.onmessage = ({ data }) => { esperas.get(data.id)?.(data); esperas.delete(data.id); };
    worker.onerror = () => { esperas.forEach((f) => f({ error: "worker" })); esperas.clear(); worker = null; };
  }
  return new Promise((ok) => { esperas.set(++turno, ok); worker.postMessage({ id: turno, foto }, [foto]); });
}

function colorDominante(m) {
  const votos = {};
  for (let i = 0; i < m.length; i += 3) {
    const c = nombreColor(m[i], m[i + 1], m[i + 2]);
    votos[c] = (votos[c] || 0) + 1;
  }
  return Object.keys(votos).sort((a, b) => votos[b] - votos[a])[0] || "";
}

/** Identifica el archivo por su contenido, para no importarlo dos veces. */
export async function huella(archivo) {
  const h = await crypto.subtle.digest("SHA-256", await archivo.arrayBuffer());
  return [...new Uint8Array(h)].slice(0, 12).map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function procesar(archivo) {
  const bruta = await createImageBitmap(archivo);
  const k = Math.min(1, LADO_MAX / Math.max(bruta.width, bruta.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bruta.width * k);
  c.height = Math.round(bruta.height * k);
  const x = c.getContext("2d");
  x.fillStyle = "#fff";
  x.fillRect(0, 0, c.width, c.height);
  x.imageSmoothingQuality = "high";
  x.drawImage(bruta, 0, 0, c.width, c.height);
  bruta.close();
  const original = await new Promise((ok) => c.toBlob(ok, "image/jpeg", 0.86));
  const r = await recortar(await createImageBitmap(c));
  if (r.error) console.warn("Recorte fallido:", r.error);
  return { original, recorte: r.recorte || null, color: r.muestra ? colorDominante(r.muestra) : "" };
}
