# App ropa

Armario virtual: grabas un vídeo de tu ropa o cargas fotos, la app encuentra las prendas, recorta el fondo, las clasifica y te deja crear y guardar outfits.

## Cómo funciona

- **Vídeo.** Se eligen los fotogramas más nítidos (hasta 24), Claude localiza las prendas y cada una queda por confirmar, con otras imágenes para elegir.
- **Fotos.** Cada foto se reduce, se recorta en el propio dispositivo y se cuelga en su categoría. Volver a cargar la misma carpeta solo añade las fotos nuevas.
- **Varias fotos por prenda.** La app compara las fotos nuevas con el armario y propone unir las que muestran la misma prenda, sola o puesta. Nada se une sin confirmarlo, y se puede separar después desde la ficha.
- **Sueltas y puestas.** El armario se ve de las dos formas: cada prenda sola, o cada foto puesta junto a la prenda a la que corresponde. Los outfits usan siempre la imagen sin nadie dentro.
- **Color.** La app compensa el tono de la luz tomando como blanco el fondo de la foto. La foto original no cambia y el color se puede corregir a mano.
- **Tandas grandes.** Cada foto se guarda en cuanto se recorta. Si la carga se corta, se vuelven a elegir las mismas fotos y se saltan las que ya están.
- **Clasificación.** Claude pone nombre, categoría, color, estilo y temporada. Todo se puede corregir tocando la prenda.
- **Capas.** Cada prenda de torso guarda capucha, cuello, grosor, corte y cuánto abriga. Las sugerencias no ponen una chaqueta ceñida o de cuello alto sobre algo que no cabe debajo, y con frío evitan las que abrigan poco. Se corrige en la ficha.
- **Outfits.** A mano, con «Combinar por mí» (reglas de color, estilo y temporada, sin IA) o pidiendo ideas a Claude para una ocasión.
- **Estilo.** Las sugerencias tienen en cuenta el volumen, los dibujos, los toques de color y lo que se lleva esta temporada. Las reglas salen de varias webs de moda: [docs/reglas-de-estilo.md](docs/reglas-de-estilo.md).
- **Opiniones.** «Me gusta» y «No me lo pondría» en el outfit del día. Lo que se marca pesa más que las reglas de estilo y llega también a Claude y al modista.
- **Monsieur Hilván.** Un modista francés con monóculo que conoce el armario: propone conjuntos, opina del outfit en curso y resuelve dudas de costura. Se le puede adjuntar una foto. La charla se guarda y se puede borrar.

## Dónde se ejecuta

Es una web estática, sin compilación, en `app/`.

| | Página de Claude | En local |
|---|---|---|
| Prendas y fotos | Base de datos y archivos de la página | IndexedDB de ese navegador |
| Vídeo, clasificación e ideas con Claude | Sí, con la cuenta de quien la abre | No; se añaden fotos y se clasifican a mano |

En local, con Node instalado: `npm start` y abre http://localhost:8080. Pruebas de las reglas: `npm test`.

## Código

- `app/js/modelo.js`: categorías, colores, reglas de combinación y disposición del tablero.
- `app/js/estilo.js`: reglas de estilo, tendencias con fecha de caducidad y aprendizaje de las opiniones.
- `app/js/datos.js`: almacenamiento, en la nube o en el navegador.
- `app/js/fotos.js` y `recorte-worker.js`: importación y recorte.
- `app/js/video.js`: fotogramas y recorte de cada prenda encontrada.
- `app/js/ia.js`: peticiones a Claude.
- `app/js/modista.js`, `modista-reglas.js` y `app/modista.css`: el asistente. Sus colores son las variables `--mo-*`.
- `app/js/app.js`: interfaz.

**No subas fotos de prendas a este repositorio.** `.gitignore` excluye `fotos/`.

## Terceros

En `app/vendor/`: [ONNX Runtime Web](https://www.npmjs.com/package/onnxruntime-web) 1.31.1 (MIT) y el modelo U²-Netp de [U²-Net](https://github.com/xuebinqin/U-2-Net) (Apache 2.0), tomado del paquete npm `@rmbg/model-u2netp` 0.0.1 y guardado en base64 dentro de `u2netp.js`.

## Aspecto

Vestidor parisino: burdeos, espejo azul cielo y fichas rosas o azules según la ropa sea oscura o clara. Los colores y tipografías son las variables del principio de `app/estilos.css`; `app/js/portada.js` pinta el outfit del día, los saltos a categorías y las muestras de color.

Para ver el diseño sin tocar ningún armario, `sh demo/montar.sh /tmp/demo` monta la app con ropa dibujada.
