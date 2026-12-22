// Saca de un vídeo los fotogramas más nítidos y distintos entre sí.
import { esParecida } from "./modelo.js";

const MAX_FOTOGRAMAS = 24, LADO_MAX = 1600, MINI = 96;

const esperar = (el, evento, ms = 8000) =>
  new Promise((ok, mal) => {
    const t = setTimeout(() => fin(mal, new Error(`sin ${evento}`)), ms);
    const bien = () => fin(ok), error = () => fin(mal, new Error("vídeo ilegible"));
    const fin = (f, v) => {
      clearTimeout(t);
      el.removeEventListener(evento, bien);
      el.removeEventListener("error", error);
      f(v);
    };
    el.addEventListener(evento, bien);
    el.addEventListener("error", error);
  });

/** Grises del fotograma en pequeño y cuánto contraste fino tiene. */
function medir(x) {
  const px = x.getImageData(0, 0, MINI, MINI).data, g = new Float32Array(MINI * MINI);
  for (let i = 0; i < g.length; i++) g[i] = px[i * 4] * 0.3 + px[i * 4 + 1] * 0.6 + px[i * 4 + 2] * 0.1;
  let nitidez = 0;
  for (let y = 1; y < MINI - 1; y++)
    for (let i = 1; i < MINI - 1; i++) {
      const k = y * MINI + i;
      nitidez += Math.abs(4 * g[k] - g[k - 1] - g[k + 1] - g[k - MINI] - g[k + MINI]);
    }
  return { nitidez, firma: g };
}

/** Devuelve imágenes JPEG en orden. `avance` recibe un valor de 0 a 1. */
export async function fotogramas(archivo, avance) {
  const v = document.createElement("video"), url = URL.createObjectURL(archivo);
  v.muted = v.playsInline = true;
  v.preload = "auto";
  try {
    const listo = esperar(v, "loadeddata", 20000);
    v.src = url;
    v.load();
    // En iPhone no se dibuja nada hasta que el vídeo arranca.
    v.play().then(() => v.pause(), () => {});
    await listo;
    v.pause();
    let dura = v.duration;
    if (!Number.isFinite(dura)) { // Algunas grabaciones no traen la duración hasta saltar al final.
      const s = esperar(v, "seeked");
      v.currentTime = 1e7;
      await s;
      dura = v.currentTime;
    }
    const k = Math.min(1, LADO_MAX / Math.max(v.videoWidth, v.videoHeight));
    const lienzo = (w, h) => Object.assign(document.createElement("canvas"), { width: w, height: h });
    const grande = lienzo(Math.round(v.videoWidth * k), Math.round(v.videoHeight * k)), gx = grande.getContext("2d");
    const mini = lienzo(MINI, MINI), mx = mini.getContext("2d", { willReadFrequently: true });
    const tramo = Math.max(1.4, dura / MAX_FOTOGRAMAS), salida = [];
    for (let t0 = 0; t0 < dura; t0 += tramo) {
      let mejor = null;
      for (const parte of [0.15, 0.5, 0.85]) {
        const s = esperar(v, "seeked");
        v.currentTime = Math.min(t0 + tramo * parte, Math.max(0, dura - 0.05));
        await s;
        mx.drawImage(v, 0, 0, MINI, MINI);
        const m = medir(mx);
        if (!mejor || m.nitidez > mejor.nitidez) { mejor = m; gx.drawImage(v, 0, 0, grande.width, grande.height); }
      }
      avance(Math.min(1, (t0 + tramo) / dura));
      const previo = salida.at(-1), igual = previo && esParecida(previo.firma, mejor.firma);
      if (igual && previo.nitidez >= mejor.nitidez) continue;
      if (igual) salida.pop();
      salida.push({ ...mejor, foto: await new Promise((ok) => grande.toBlob(ok, "image/jpeg", 0.88)) });
    }
    return salida.map((f) => f.foto);
  } finally {
    v.removeAttribute("src");
    v.load();
    URL.revokeObjectURL(url);
  }
}

/** Recorta una caja [x0, y0, x1, y1], en milésimas, con algo de margen. */
export async function recortarCaja(foto, [x0, y0, x1, y1]) {
  const b = await createImageBitmap(foto);
  const mx = (x1 - x0) * 0.06, my = (y1 - y0) * 0.06;
  const a = (n, lado) => Math.round((Math.min(1000, Math.max(0, n)) / 1000) * lado);
  const x = a(x0 - mx, b.width), y = a(y0 - my, b.height);
  const c = document.createElement("canvas");
  c.width = Math.max(1, a(x1 + mx, b.width) - x);
  c.height = Math.max(1, a(y1 + my, b.height) - y);
  c.getContext("2d").drawImage(b, -x, -y);
  b.close();
  return new Promise((ok) => c.toBlob(ok, "image/jpeg", 0.92));
}
