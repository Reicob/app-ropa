// Dónde se guarda el armario. En claude.ai: base de datos y fotos privadas de la
// página, iguales en móvil y ordenador. Fuera de ahí: IndexedDB de este navegador.

const NO_DISPONIBLE = "No se puede abrir el almacén de este armario. Inicia sesión en Claude y recarga.";

async function enNube() {
  const [db, fotos] = await Promise.all([claude.use("db"), claude.use("assets")]);
  if (!db || !fotos) throw new Error(NO_DISPONIBLE);
  return {
    escuchar: (col, alCambiar, alFallar) =>
      db.collection(col).onSnapshot(
        (s) => alCambiar(s.docs.map((d) => ({ ...d.data(), id: d.id })), s.metadata.fromCache),
        alFallar,
      ),
    guardar: (col, { id, ...resto }) => db.doc(`${col}/${id}`).set(resto),
    borrar: (col, id) => db.doc(`${col}/${id}`).delete(),
    subirFoto: async (blob) => (await fotos.upload(blob)).id,
    borrarFoto: (ref) => fotos.delete(ref),
    urlFoto: (ref) => `/_blob/${encodeURIComponent(ref)}`,
  };
}

async function enNavegador() {
  const bd = await new Promise((ok, mal) => {
    const r = indexedDB.open("armario", 5);
    r.onupgradeneeded = () => ["prendas", "outfits", "fotos", "uniones", "opiniones", "perfil", "compras"]
      .filter((n) => !r.result.objectStoreNames.contains(n)).forEach((n) => r.result.createObjectStore(n));
    r.onsuccess = () => ok(r.result);
    r.onerror = () => mal(r.error);
  });
  const pedir = (almacen, modo, f) =>
    new Promise((ok, mal) => {
      const r = f(bd.transaction(almacen, modo).objectStore(almacen));
      r.onsuccess = () => ok(r.result);
      r.onerror = () => mal(r.error);
    });
  const urls = new Map(), oyentes = {};
  const claves = await pedir("fotos", "readonly", (s) => s.getAllKeys());
  const blobs = await pedir("fotos", "readonly", (s) => s.getAll());
  claves.forEach((k, i) => urls.set(k, URL.createObjectURL(blobs[i])));
  const avisar = async (col) => oyentes[col]?.(await pedir(col, "readonly", (s) => s.getAll()), false);
  return {
    escuchar: (col, alCambiar) => { oyentes[col] = alCambiar; avisar(col); },
    guardar: async (col, doc) => { await pedir(col, "readwrite", (s) => s.put(doc, doc.id)); await avisar(col); },
    borrar: async (col, id) => { await pedir(col, "readwrite", (s) => s.delete(id)); await avisar(col); },
    subirFoto: async (blob) => {
      const ref = crypto.randomUUID();
      await pedir("fotos", "readwrite", (s) => s.put(blob, ref));
      urls.set(ref, URL.createObjectURL(blob));
      return ref;
    },
    borrarFoto: async (ref) => {
      await pedir("fotos", "readwrite", (s) => s.delete(ref));
      URL.revokeObjectURL(urls.get(ref));
      urls.delete(ref);
    },
    urlFoto: (ref) => urls.get(ref) || "",
  };
}

export const abrirAlmacen = () => (window.claude?.use ? enNube() : enNavegador());
