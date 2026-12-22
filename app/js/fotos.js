// De archivo a prenda: reduce la foto, la recorta y deduce su color.
import { compensarLuz, nombreColor } from "./modelo.js";
import { recortarCaja } from "./video.js";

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

/** Compensa la luz cálida o fría de lo que hay en un lienzo. */
function corregir(c) {
  const LADO = 100, mini = document.createElement("canvas");
  mini.width = mini.height = LADO;
  const m = mini.getContext("2d", { willReadFrequently: true });
  m.imageSmoothingQuality = "high";
  m.drawImage(c, 0, 0, LADO, LADO);
  const tablas = compensarLuz(m.getImageData(0, 0, LADO, LADO).data, LADO);
  if (!tablas) return;
  const x = c.getContext("2d"), img = x.getImageData(0, 0, c.width, c.height), px = img.data, [r, g, b] = tablas;
  for (let i = 0; i < px.length; i += 4) { px[i] = r[px[i]]; px[i + 1] = g[px[i + 1]]; px[i + 2] = b[px[i + 2]]; }
  x.putImageData(img, 0, 0);
}
/** Copia de una foto entera con la luz compensada. */
export async function corregirLuz(blob) {
  const b = await createImageBitmap(blob), c = document.createElement("canvas");
  c.width = b.width;
  c.height = b.height;
  c.getContext("2d").drawImage(b, 0, 0);
  b.close();
  corregir(c);
  return aBlob(c, "image/jpeg");
}

/** `luz: false` si la imagen ya viene corregida o es solo un trozo de otra. La foto original no se toca. */
export async function procesar(archivo, { luz = true } = {}) {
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
  if (luz) corregir(c);
  const r = await recortar(await createImageBitmap(c));
  if (r.error) console.warn("Recorte fallido:", r.error);
  return { original, recorte: r.recorte || null, color: r.muestra ? colorDominante(r.muestra) : "" };
}

const aBlob = (c, tipo) => new Promise((ok) => c.toBlob(ok, tipo, 0.9));

/** Gira una imagen 90, 180 o 270 grados en sentido horario. */
export async function girar(blob, giro) {
  const b = await createImageBitmap(blob), c = document.createElement("canvas"), tumbada = giro % 180 !== 0;
  c.width = tumbada ? b.height : b.width;
  c.height = tumbada ? b.width : b.height;
  const x = c.getContext("2d");
  x.translate(c.width / 2, c.height / 2);
  x.rotate((giro * Math.PI) / 180);
  x.drawImage(b, -b.width / 2, -b.height / 2);
  b.close();
  return aBlob(c, blob.type);
}

/** Recorte de lo que hay dentro de una caja; null si no sale bien. */
export const recortarDentro = async (blob, caja) => (await procesar(await recortarCaja(await corregirLuz(blob), caja), { luz: false })).recorte;

/** Hojas de 3 × 3 miniaturas numeradas desde 0, para comparar muchas prendas de una vez. */
export async function hojas(blobs) {
  const LADO = 360, salida = [];
  for (let i = 0; i < blobs.length; i += 9) {
    const c = document.createElement("canvas"), x = c.getContext("2d");
    c.width = c.height = LADO * 3;
    x.fillStyle = "#fff";
    x.fillRect(0, 0, c.width, c.height);
    for (const [j, blob] of blobs.slice(i, i + 9).entries()) {
      const b = await createImageBitmap(blob), k = Math.min((LADO - 8) / b.width, (LADO - 8) / b.height);
      const x0 = (j % 3) * LADO, y0 = Math.floor(j / 3) * LADO;
      x.drawImage(b, x0 + (LADO - b.width * k) / 2, y0 + (LADO - b.height * k) / 2, b.width * k, b.height * k);
      b.close();
      x.fillStyle = "#000";
      x.fillRect(x0 + 4, y0 + 4, 60, 42);
      x.fillStyle = "#fff";
      x.font = "bold 32px sans-serif";
      x.fillText(String(i + j), x0 + 14, y0 + 37);
    }
    salida.push(await aBlob(c, "image/jpeg"));
  }
  return salida;
}
