// Ropa dibujada para la demo. No son fotos de nadie: el repositorio es público.
const doblez = (d, o = 0.16, w = 7) => `<path d="${d}" fill="none" stroke="#000" stroke-opacity="${o}" stroke-width="${w}" stroke-linecap="round"/>`;
const costura = (d, c = "#fff", o = 0.45) => `<path d="${d}" fill="none" stroke="${c}" stroke-opacity="${o}" stroke-width="1.6" stroke-dasharray="5 4"/>`;
const pieza = (d, c) => `<path d="${d}" fill="${c}"/>`;
const boton = (x, y, c, r = 4.5) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/><circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="#000" stroke-opacity=".35"/>`;

const TRAMAS = {
  rayas: (c) => `<path d="M0 0H60V13H0z" fill="${c}"/>`,
  mil: (c) => `<path d="M0 0H3V60H0zM12 0H15V60H12zM24 0H27V60H24zM36 0H39V60H36zM48 0H51V60H48z" fill="${c}"/>`,
  cuadros: (c) => `<path d="M0 0H26V60H0z" fill="${c}" opacity=".45"/><path d="M0 0H60V26H0z" fill="${c}" opacity=".45"/><path d="M43 0V60M0 43H60" stroke="#fff" stroke-opacity=".5" stroke-width="2"/>`,
  punto: (c) => `<path d="M0 0l5 8 5-8M10 0l5 8 5-8M20 0l5 8 5-8M30 0l5 8 5-8M40 0l5 8 5-8M50 0l5 8 5-8M0 20l5 8 5-8M10 20l5 8 5-8M20 20l5 8 5-8M30 20l5 8 5-8M40 20l5 8 5-8M50 20l5 8 5-8M0 40l5 8 5-8M10 40l5 8 5-8M20 40l5 8 5-8M30 40l5 8 5-8M40 40l5 8 5-8M50 40l5 8 5-8" fill="none" stroke="${c}" stroke-width="2" opacity=".5"/>`,
};

/** Une silueta, trama, luz por la izquierda y detalles. */
function prenda(ancho, alto, silueta, color, { trama, tinta, dentro = "", encima = "", detras = "" } = {}) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ancho} ${alto}" width="${ancho * 2}" height="${alto * 2}"><defs>
<clipPath id="s"><path d="${silueta}"/></clipPath>
<linearGradient id="l"><stop offset="0" stop-color="#fff" stop-opacity=".2"/><stop offset=".42" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".26"/></linearGradient>
${trama ? `<pattern id="t" width="60" height="60" patternUnits="userSpaceOnUse">${TRAMAS[trama](tinta)}</pattern>` : ""}</defs>
${detras}<path d="${silueta}" fill="${color}" stroke="${color}" stroke-width="5" stroke-linejoin="round"/>
<g clip-path="url(#s)">${trama ? `<path d="M0 0H${ancho}V${alto}H0z" fill="url(#t)"/>` : ""}${dentro}<path d="M0 0H${ancho}V${alto}H0z" fill="url(#l)"/></g>${encima}</svg>`;
}

const LARGA = "M148 44Q200 66 252 44L304 64Q334 82 342 134L374 384Q350 398 326 394L298 206L304 446Q200 458 96 446L102 206L74 394Q50 398 26 384L58 134Q66 82 96 64Z";
const PLIEGUES = doblez("M102 206Q110 150 96 116") + doblez("M298 206Q290 150 304 116") + doblez("M120 420Q150 340 128 260", 0.08, 14) + doblez("M286 430Q250 350 276 250", 0.1, 16) + doblez("M52 250Q74 262 88 246", 0.13) + doblez("M348 250Q326 264 312 246", 0.13) + doblez("M150 200Q200 224 258 196", 0.06, 12);

const camiseta = (c, o = {}) => prenda(400, 470, "M146 40Q200 66 254 40L304 58Q344 92 380 156L322 194L297 164L302 438Q200 450 98 438L103 164L78 194L20 156Q56 92 96 58Z", c, {
  ...o, dentro: doblez("M103 164Q108 120 98 92") + doblez("M297 164Q292 120 302 92") + doblez("M130 420Q160 330 134 240", 0.08, 14) + doblez("M280 424Q244 340 270 230", 0.1, 16) + costura("M100 426Q200 438 300 426", "#000", 0.3) + (o.dentro || ""),
  encima: pieza("M146 40Q200 108 254 40L242 35Q200 82 158 35Z", o.cuello || c) + pieza("M146 40Q200 108 254 40L242 35Q200 82 158 35Z", "#0002") + pieza("M158 35Q200 82 242 35Q200 50 158 35Z", "#0007"),
});
const camisa = (c, o = {}) => prenda(400, 470, LARGA, c, {
  ...o, dentro: PLIEGUES + `<path d="M190 60H212V460H190z" fill="#fff" opacity=".1"/>` + doblez("M212 80V450", 0.22, 2) + doblez("M66 356Q46 360 30 354", 0.25, 2) + doblez("M334 356Q354 360 370 354", 0.25, 2) + `<path d="M232 170H282V214L257 226L232 214Z" fill="#0000000d" stroke="#000" stroke-opacity=".28" stroke-width="1.6"/>`,
  encima: pieza("M158 38Q200 60 242 38L200 84Z", "#0006") + `<g stroke="#000" stroke-opacity=".28" stroke-width="1.6">${pieza("M156 32L200 84L168 118L138 56Z", c)}${pieza("M244 32L200 84L232 118L262 56Z", c)}</g>` + [130, 188, 246, 304, 362, 420].map((y) => boton(201, y, o.botones || "#f4f1ea")).join(""),
});
const jersey = (c, o = {}) => prenda(400, 470, LARGA, c, {
  ...o, dentro: PLIEGUES + `<path d="M90 418H310V470H90zM20 356L82 366L78 410L10 400zM380 356L318 366L322 410L390 400z" fill="#000" opacity=".15"/>` + Array.from({ length: 27 }, (_, i) => doblez(`M${98 + i * 8} 420V452`, 0.2, 2)).join(""),
  encima: pieza("M148 44Q200 112 252 44L238 34Q200 80 162 34Z", c) + pieza("M148 44Q200 112 252 44L238 34Q200 80 162 34Z", "#0003") + pieza("M162 34Q200 80 238 34Q200 48 162 34Z", "#0007"),
});
const sudadera = (c, o = {}) => prenda(400, 500, LARGA, c, {
  ...o, dentro: PLIEGUES + `<path d="M140 318H260L286 402H114Z" fill="#0000001a" stroke="#000" stroke-opacity=".3" stroke-width="2.5"/><path d="M90 420H310V470H90zM20 356L82 366L78 410L10 400zM380 356L318 366L322 410L390 400z" fill="#000" opacity=".15"/>` + (o.dentro || ""),
  encima: pieza("M132 62Q122 10 200 8Q278 10 268 62Q240 116 200 128Q160 116 132 62Z", c) + pieza("M132 62Q122 10 200 8Q278 10 268 62Q240 116 200 128Q160 116 132 62Z", "#0002") + pieza("M156 54Q160 28 200 26Q240 28 244 54Q226 88 200 102Q174 88 156 54Z", "#0007")
    + `<path d="M178 104Q172 150 180 196M222 104Q230 146 220 184" fill="none" stroke="#f3efe8" stroke-width="5" stroke-linecap="round"/>`,
});
const cazadora = (c, o = {}) => prenda(400, 470, LARGA, c, {
  ...o, dentro: PLIEGUES + `<path d="M90 416H310V470H90zM20 356L82 366L78 410L10 400zM380 356L318 366L322 410L390 400z" fill="#000" opacity=".25"/>` + doblez("M200 60V452", 0.5, 7) + `<path d="M200 60V452" stroke="#d9d4cc" stroke-width="2.5" stroke-dasharray="3 3"/>` + doblez("M128 290L154 352", 0.45, 4) + doblez("M272 290L246 352", 0.45, 4),
  encima: `<g stroke="#000" stroke-opacity=".35" stroke-width="2">${pieza("M154 34Q176 48 198 50V96Q160 92 138 66Z", c)}${pieza("M246 34Q224 48 202 50V96Q240 92 262 66Z", c)}</g>` + pieza("M154 34Q200 56 246 34Q200 40 154 34Z", "#0008"),
});
const abrigo = (c, o = {}) => prenda(400, 640, "M150 40Q200 58 250 40L302 62Q334 80 342 132L374 404Q350 418 326 414L298 210L322 610Q200 626 78 610L102 210L74 414Q50 418 26 404L58 132Q66 80 98 62Z", c, {
  ...o, dentro: PLIEGUES + doblez("M212 250L216 620", 0.4, 3) + doblez("M130 600Q150 450 136 350", 0.1, 18) + doblez("M286 600Q260 460 274 340", 0.12, 18) + `<path d="M116 392H168V410H114zM240 392H292L294 410H242z" fill="#0003" stroke="#000" stroke-opacity=".3" stroke-width="2"/>`,
  encima: pieza("M160 38L204 230L240 38Q200 56 160 38Z", o.forro || "#0009") + `<g stroke="#000" stroke-opacity=".4" stroke-width="2.5" stroke-linejoin="round">${pieza("M156 32L206 246L134 170L148 142L118 128L138 58Z", c)}${pieza("M244 32L206 246L268 170L254 142L284 128L262 58Z", c)}</g>` + [276, 336].map((y) => boton(176, y, "#1c1412", 7) + boton(236, y, "#1c1412", 7)).join(""),
});
const pantalon = (c, o = {}) => prenda(300, 560, "M72 22H228Q240 130 252 250L262 536Q216 548 172 540L152 214H148L128 540Q84 548 38 536L48 250Q60 130 72 22Z", c, {
  ...o, dentro: `<path d="M0 0H300V50H0z" fill="#000" opacity=".12"/>` + doblez("M66 50H234", 0.3, 2) + doblez("M150 50V200", 0.28, 3) + doblez("M150 206Q120 226 92 222", 0.16) + doblez("M152 206Q184 228 212 220", 0.16) + (o.raya ? doblez("M92 90L84 536", 0.2, 3) + doblez("M210 90L218 536", 0.2, 3) : doblez("M58 350Q90 366 124 348", 0.12, 9) + doblez("M174 352Q214 368 246 348", 0.14, 9))
    + doblez("M78 54Q84 94 58 112", 0.32, 2.5) + doblez("M222 54Q216 94 242 112", 0.32, 2.5) + (o.vaquero ? costura("M84 54Q90 98 58 118", "#e2a45c", 0.9) + costura("M216 54Q210 98 242 118", "#e2a45c", 0.9) + costura("M138 52V150Q142 166 150 170", "#e2a45c", 0.9) + costura("M40 524Q84 536 128 528M172 528Q216 536 262 524", "#e2a45c", 0.9) + `<path d="M62 180Q88 160 116 200L112 330Q84 350 58 320ZM184 200Q212 160 238 180L242 320Q214 350 188 330Z" fill="#fff" opacity=".1"/>` : ""),
  encima: boton(150, 36, o.vaquero ? "#c98a45" : "#2a2422", 5),
});
const zapatilla = (c, suela, marca) => {
  const una = `<path d="M28 178Q20 120 38 82Q70 70 104 84Q142 122 214 138Q270 146 276 186Z" fill="${c}"/><path d="M28 178Q20 120 38 82Q56 76 74 77Q60 130 74 180Z" fill="${marca}"/><path d="M196 136Q264 142 276 186H190Q200 160 196 136Z" fill="#0000001c"/><path d="M96 180Q150 172 172 128L146 116Q128 158 84 164Z" fill="${marca}"/><path d="M38 82Q70 70 104 84Q80 98 40 94Z" fill="#0008"/><path d="M112 96L92 112M130 108L110 126M148 118L130 138" stroke="#fff" stroke-width="6" stroke-linecap="round"/><path d="M22 176H278Q290 206 268 212H36Q18 208 22 176Z" fill="${suela}"/><path d="M22 194H284" stroke="#000" stroke-opacity=".18" stroke-width="3"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 270" width="800" height="540"><g transform="translate(104 -30)"><g opacity=".999">${una}</g><path d="M22 70H290V214H22z" fill="none"/></g><g transform="translate(6 38)">${una}</g></svg>`;
};
const bota = (c, suela) => {
  const una = `<path d="M44 20H140Q136 90 150 128Q196 150 236 162Q262 172 262 208H40Q36 110 44 20Z" fill="${c}"/><path d="M96 24Q118 24 140 20Q136 90 150 128Q196 150 236 162Q262 172 262 208H190Q160 140 112 132Q90 90 96 24Z" fill="#0003"/><path d="M70 60Q88 90 112 118L104 136Q72 120 64 84Z" fill="#0005"/><path d="M52 26Q48 100 50 200" stroke="#fff" stroke-opacity=".25" stroke-width="6" fill="none"/><path d="M36 206H266V222H112V236H36Z" fill="${suela}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 380 290" width="760" height="580"><g transform="translate(100 0)">${una}</g><g transform="translate(0 42)">${una}</g></svg>`;
};
const gorra = (c, v) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 240" width="720" height="480"><path d="M58 158Q48 32 168 28Q276 32 276 150Q170 178 58 158Z" fill="${c}"/><path d="M168 28Q276 32 276 150Q240 160 206 164Q216 80 168 28Z" fill="#0003"/><path d="M168 28Q112 70 112 164" fill="none" stroke="#000" stroke-opacity=".3" stroke-width="3"/><path d="M206 158Q300 140 346 186Q352 204 326 202Q256 186 170 172Z" fill="${v}"/><path d="M206 158Q300 140 346 186Q290 160 176 172Z" fill="#fff" opacity=".18"/><circle cx="168" cy="28" r="8" fill="${v}"/></svg>`;
const bufanda = (c, f) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 280 420" width="560" height="840"><defs><pattern id="b" width="280" height="54" patternUnits="userSpaceOnUse"><path d="M0 0H280V16H0z" fill="${f}"/></pattern></defs><path d="M150 110L222 104L244 346L166 354Z" fill="${c}"/><path d="M150 110L222 104L244 346L166 354Z" fill="url(#b)"/><path d="M150 110L222 104L244 346L166 354Z" fill="#0003"/><path d="M84 110L164 110L148 380L58 372Z" fill="${c}"/><path d="M84 110L164 110L148 380L58 372Z" fill="url(#b)"/><path d="M50 84Q46 22 140 20Q234 22 230 84Q226 146 140 148Q54 146 50 84Z" fill="${c}"/><path d="M92 74Q100 52 140 50Q180 52 188 74Q178 98 140 100Q102 98 92 74Z" fill="#0006"/><path d="M62 104Q100 134 160 132M74 50Q100 30 150 30" fill="none" stroke="#000" stroke-opacity=".2" stroke-width="6" stroke-linecap="round"/><path d="${Array.from({ length: 12 }, (_, i) => `M${62 + i * 7.4} 373v26`).join("")}${Array.from({ length: 10 }, (_, i) => `M${170 + i * 8} 350v26`).join("")}" stroke="${c}" stroke-width="4"/></svg>`;
const cinturon = (c, h) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 340 250" width="680" height="500"><ellipse cx="170" cy="112" rx="142" ry="78" fill="none" stroke="${c}" stroke-width="38"/><ellipse cx="170" cy="112" rx="142" ry="78" fill="none" stroke="#000" stroke-opacity=".25" stroke-width="38" stroke-dasharray="360 400"/><ellipse cx="170" cy="126" rx="142" ry="78" fill="none" stroke="#fff" stroke-opacity=".25" stroke-width="2" stroke-dasharray="6 5"/><rect x="134" y="160" width="74" height="60" rx="9" fill="none" stroke="${h}" stroke-width="10"/><path d="M170 190H214" stroke="${h}" stroke-width="7" stroke-linecap="round"/></svg>`;

const f = (id, nombre, categoria, color, estilos, temporadas, svg) => ({ id, nombre, categoria, color, estilos, temporadas, svg });
export const ROPA = [
  f("sudadera-gris", "Sudadera gris jaspeada", "capa", "gris", ["casual", "deportivo"], ["otoño", "invierno"], sudadera("#a5a6aa", { trama: "punto", tinta: "#8a8b90" })),
  f("jersey-verde", "Jersey de lana botella", "capa", "verde", ["casual", "trabajo"], ["otoño", "invierno"], jersey("#1f5540", { trama: "punto", tinta: "#0d3325" })),
  f("jersey-marinero", "Jersey marinero", "capa", "beige", ["casual"], ["primavera", "otoño"], jersey("#efe6d3", { trama: "rayas", tinta: "#1d2b53" })),
  f("sudadera-mostaza", "Sudadera mostaza", "capa", "amarillo", ["casual"], ["otoño", "invierno"], sudadera("#dba12a")),
  f("jersey-burdeos", "Jersey burdeos", "capa", "rojo", ["elegante", "trabajo"], ["otoño", "invierno"], jersey("#7c1f33", { trama: "punto", tinta: "#54101f" })),
  f("camisa-blanca", "Camisa blanca", "arriba", "blanco", ["elegante", "trabajo"], [], camisa("#f8f7f4", { botones: "#dcd8d0" })),
  f("camisa-rayas", "Camisa de rayas azules", "arriba", "azul", ["trabajo", "casual"], [], camisa("#eef3fa", { trama: "mil", tinta: "#5b8cc9" })),
  f("camisa-cuadros", "Camisa de cuadros", "arriba", "rojo", ["casual"], ["otoño", "invierno"], camisa("#c9473f", { trama: "cuadros", tinta: "#2a1420" })),
  f("camiseta-negra", "Camiseta negra", "arriba", "negro", ["casual"], [], camiseta("#232327")),
  f("camiseta-bretona", "Camiseta bretona", "arriba", "blanco", ["casual"], ["primavera", "verano"], camiseta("#f7f4ec", { trama: "rayas", tinta: "#23407c", cuello: "#f7f4ec" })),
  f("camisa-vaquera", "Camisa vaquera", "arriba", "azul", ["casual"], ["primavera", "otoño"], camisa("#5d83ae", { botones: "#d9b27c" })),
  f("vaquero-azul", "Vaquero azul recto", "abajo", "azul marino", ["casual"], [], pantalon("#34507f", { vaquero: true })),
  f("chino-beige", "Chino beige", "abajo", "beige", ["casual", "trabajo"], ["primavera", "verano", "otoño"], pantalon("#cdb48b", { raya: true })),
  f("pantalon-gris", "Pantalón de vestir gris", "abajo", "gris", ["elegante", "trabajo"], ["otoño", "invierno"], pantalon("#5d6068", { raya: true })),
  f("vaquero-negro", "Vaquero negro", "abajo", "negro", ["casual", "fiesta"], [], pantalon("#28282d", {})),
  f("pantalon-oliva", "Pantalón oliva", "abajo", "verde", ["casual"], ["otoño"], pantalon("#646b42", {})),
  f("abrigo-camel", "Abrigo cruzado camel", "abrigo", "beige", ["elegante"], ["invierno"], abrigo("#bd8a52")),
  f("cazadora-marino", "Cazadora marino", "abrigo", "azul marino", ["casual"], ["otoño", "primavera"], cazadora("#27355c")),
  f("abrigo-negro", "Abrigo negro", "abrigo", "negro", ["elegante", "fiesta"], ["invierno"], abrigo("#26262b")),
  f("zapatillas-blancas", "Zapatillas blancas", "calzado", "blanco", ["casual"], [], zapatilla("#f6f4ef", "#e4dfd5", "#2d6b52")),
  f("botas-marrones", "Botas chelsea", "calzado", "marrón", ["elegante", "casual"], ["otoño", "invierno"], bota("#7b4a2b", "#2b1a12")),
  f("zapatillas-rojas", "Zapatillas retro", "calzado", "rojo", ["casual", "deportivo"], [], zapatilla("#b8322f", "#f3ead9", "#f3ead9")),
  f("gorra-marino", "Gorra marino", "complemento", "azul marino", ["casual", "deportivo"], [], gorra("#27355c", "#7c1f33")),
  f("bufanda-rayas", "Bufanda de rayas", "complemento", "gris", ["casual", "elegante"], ["invierno"], bufanda("#c9c6c2", "#7c1f33")),
  f("cinturon-cuero", "Cinturón de cuero", "complemento", "marrón", ["elegante", "trabajo"], [], cinturon("#6e4024", "#d9c08a")),
];
