// Quita el fondo de una foto con U²-Netp, en el propio dispositivo.
importScripts("../vendor/ort.wasm.min.js");
ort.env.wasm.numThreads = 1;
ort.env.wasm.wasmPaths = new URL("../vendor/", self.location.href).href;

const LADO = 320, MEDIA = [0.485, 0.456, 0.406], DESV = [0.229, 0.224, 0.225];
let sesion;
async function abrir() {
  if (!sesion) {
    importScripts("../vendor/u2netp.js");
    sesion = ort.InferenceSession.create(Uint8Array.from(atob(self.U2NETP), (c) => c.charCodeAt(0)), {
      executionProviders: ["wasm"],
    });
    self.U2NETP = "";
  }
  // Si falla, por ejemplo por falta de memoria, la siguiente foto lo vuelve a intentar.
  try { return await sesion; } catch (e) { sesion = null; throw e; }
}

async function mascara(foto) {
  const s = await abrir();
  const c = new OffscreenCanvas(LADO, LADO), x = c.getContext("2d", { willReadFrequently: true });
  x.drawImage(foto, 0, 0, LADO, LADO);
  const img = x.getImageData(0, 0, LADO, LADO), px = img.data, n = LADO * LADO;
  const t = new Float32Array(3 * n);
  for (let i = 0; i < n; i++)
    for (let k = 0; k < 3; k++) t[k * n + i] = (px[i * 4 + k] / 255 - MEDIA[k]) / DESV[k];
  const r = await s.run({ [s.inputNames[0]]: new ort.Tensor("float32", t, [1, 3, LADO, LADO]) });
  const m = r[s.outputNames[0]].data;
  let min = Infinity, max = -Infinity;
  for (const v of m) { if (v < min) min = v; if (v > max) max = v; }
  for (let i = 0; i < n; i++) {
    const v = (m[i] - min) / (max - min || 1);
    px[i * 4 + 3] = 255 * Math.min(1, Math.max(0, (v - 0.25) / 0.5));
  }
  x.putImageData(img, 0, 0);
  return c;
}

/** Unos 4000 píxeles opacos, en RGB seguido, para deducir el color. */
function muestrear(px) {
  const paso = Math.max(1, Math.floor(px.length / 4 / 12000)) * 4, m = [];
  for (let i = 0; i < px.length; i += paso) if (px[i + 3] > 220) m.push(px[i], px[i + 1], px[i + 2]);
  return m;
}

self.onmessage = async ({ data: { id, foto } }) => {
  try {
    const { width: w, height: h } = foto;
    const c = new OffscreenCanvas(w, h), x = c.getContext("2d", { willReadFrequently: true });
    x.drawImage(foto, 0, 0);
    x.globalCompositeOperation = "destination-in";
    x.imageSmoothingQuality = "high";
    x.drawImage(await mascara(foto), 0, 0, w, h);
    foto.close();
    const px = x.getImageData(0, 0, w, h).data;
    let x0 = w, y0 = h, x1 = -1, y1 = -1, dentro = 0;
    for (let y = 0; y < h; y++)
      for (let i = 0; i < w; i++)
        if (px[(y * w + i) * 4 + 3] > 40) {
          dentro++;
          if (i < x0) x0 = i; if (i > x1) x1 = i;
          if (y < y0) y0 = y; if (y > y1) y1 = y;
        }
    const parte = dentro / (w * h);
    if (parte < 0.04 || parte > 0.97) return self.postMessage({ id, recorte: null });
    const cw = x1 - x0 + 1, ch = y1 - y0 + 1;
    const f = new OffscreenCanvas(cw, ch);
    f.getContext("2d").drawImage(c, x0, y0, cw, ch, 0, 0, cw, ch);
    const recorte = await f.convertToBlob({ type: "image/webp", quality: 0.86 });
    self.postMessage({ id, recorte, muestra: muestrear(px) });
  } catch (e) {
    self.postMessage({ id, error: String(e?.message || e) });
  }
};
