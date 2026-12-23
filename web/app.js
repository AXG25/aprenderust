import { leerModulo, HUECO, huecoBien, salidaBien, agendar } from "./parser.js";

const ARCHIVOS = ["01-primeros-pasos", "02-control", "03-ownership", "03b-tesoro", "04-modelar", "05-colecciones-errores",
  "06-traits", "07-funcional", "07b-cuentas", "08-proyectos", "09-punteros", "10-concurrencia", "10b-buscador", "11-async", "12-unsafe",
  "13-macros", "14-tipos", "15-rendimiento", "16-proyectos-finales"];
const LOCAL = self.CURSO; // versión descargada (empacar.mjs): trae los textos dentro del HTML
const NIVELES = [
  ["La orilla", "Nivel 1: fundamentos. No necesitas haber programado antes.",
    `<svg viewBox="0 0 230 150" aria-hidden="true"><g stroke="#111" stroke-width="5" stroke-linejoin="round"><path fill="#ff6b3d" d="M62 122 78 44h74l16 78Z"/><path fill="#fff" d="M73 68h84l5 24H68Z"/><path fill="none" stroke-width="7" d="M80 44c4-34 66-34 70 0"/><path fill="#6ea4ff" d="M186 124V72h-10V44c0-16 30-16 30 0v28h-10v52Z"/><path fill="#ff9fc8" d="M34 30l7 15 16 2-12 11 3 17-14-8-14 8 3-17L11 47l16-2Z"/></g><path stroke="#111" stroke-width="5" stroke-linecap="round" d="M20 124h192"/></svg>`],
  ["El arrecife", "Nivel 2: construir. Modelas datos, manejas errores y escribes código que se reutiliza.",
    `<svg viewBox="0 0 230 140" aria-hidden="true"><g fill="none" stroke-linecap="round"><g stroke="#111" stroke-width="23"><path d="M60 128V78M60 100C40 96 32 82 34 60M60 88C80 82 88 66 84 44"/><path d="M160 128V70M160 104c-16-4-24-16-22-34M160 92c18-4 26-18 24-40"/></g><path stroke="#ff6b3d" stroke-width="13" d="M60 128V78M60 100C40 96 32 82 34 60M60 88C80 82 88 66 84 44"/><path stroke="#ff9fc8" stroke-width="13" d="M160 128V70M160 104c-16-4-24-16-22-34M160 92c18-4 26-18 24-40"/></g><path fill="#ffcf33" stroke="#111" stroke-width="5" stroke-linejoin="round" d="M106 22c16-18 42-18 56 2-14 20-40 20-56 2L88 12v28Z"/><circle cx="146" cy="20" r="4" fill="#111"/></svg>`],
  ["Mar abierto", "Nivel 3: oficio. Código organizado y probado, memoria compartida y varios hilos a la vez.",
    `<svg viewBox="-4 -8 238 126" aria-hidden="true"><g stroke="#111" stroke-width="5" stroke-linejoin="round"><path fill="#fff" d="M8 72C14 34 60 18 104 26c38 6 60 26 84 22 10-2 14-14 10-30 12 4 18 12 18 20 6-6 10-8 14-8 0 20-14 36-32 44-22 28-70 40-116 34C36 104 6 96 8 72Z"/><path fill="#ff9fc8" d="M9 76c20 14 60 20 98 12-10 12-20 20-26 20C36 104 10 98 9 76Z"/></g><circle cx="46" cy="58" r="6" fill="#111"/><path fill="none" stroke="#111" stroke-width="6" stroke-linecap="round" d="M70 14c0-10-6-14-14-14M74 14c0-10 6-14 14-14"/></svg>`],
  ["El abyssmo", "Nivel 4: avanzado. Lo que pasa por dentro, y cómo construirlo tú.",
    `<svg viewBox="0 0 234 140" aria-hidden="true"><path fill="none" stroke="#f6f2ff" stroke-width="6" d="M118 52C108 12 60 8 40 40"/><g stroke="#f6f2ff" stroke-width="5" stroke-linejoin="round"><path fill="#ffcf33" stroke="#111" d="m40 14 7 15 16-6-6 16 15 7-15 7 6 16-16-6-7 15-7-15-16 6 6-16-15-7 15-7-6-16 16 6Z"/><path fill="#ff5fa2" d="M64 92c4-34 40-50 78-42 24 6 38 20 48 32l36-24c-6 24-6 42 0 62l-36-20c-14 20-40 34-72 32-30-2-50-14-54-40Z"/></g><path fill="#1d1147" d="M66 92c20-4 40 0 56 12-14 10-32 14-46 10-6-6-10-14-10-22Z"/><path fill="#fff" d="m72 92 5 12 5-12 5 13 5-12 5 13 5-10ZM78 114l4-10 5 11 5-10 5 9Z"/><circle cx="126" cy="76" r="11" fill="#fff" stroke="#111" stroke-width="4"/><circle cx="123" cy="77" r="4.5" fill="#111"/></svg>`],
];
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`);

/* ---------- Tema ----------
   Claro siempre, aunque el celular esté en oscuro; el oscuro se elige con el botón y se recuerda. */
const ponerTema = oscuro => {
  document.documentElement.dataset.tema = oscuro ? "oscuro" : "claro";
  $("#tema").setAttribute("aria-pressed", oscuro);
  $('meta[name="theme-color"]')?.setAttribute("content", oscuro ? "#15122e" : "#ffffff");
};
ponerTema(document.documentElement.dataset.tema === "oscuro");
$("#tema").onclick = () => {
  const oscuro = document.documentElement.dataset.tema !== "oscuro";
  ponerTema(oscuro);
  try { localStorage.setItem("tema", oscuro ? "oscuro" : "claro"); } catch {}
};

/* ---------- Texto y código ---------- */
const enLinea = s => {
  const cods = [];
  return esc(s.replace(/`([^`]+)`/g, (_, c) => `\u0001${cods.push(c) - 1}\u0001`))
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*([^*\s][^*]*)\*/g, "<em>$1</em>")
    .replace(/\[([^\]]+)\]\((https:\/\/[^)\s]+)\)/g, '<a href="$2">$1</a>')
    .replace(/\u0001(\d+)\u0001/g, (_, i) => `<code>${esc(cods[i])}</code>`);
};
const prosa = texto => texto.split(/\n{2,}|\n(?=### )/).flatMap(p => {
  p = p.trim();
  if (!p) return "";
  const titulo = p.match(/^#{1,4} (.*)\n?([\s\S]*)$/);
  if (titulo) return [`<h3>${enLinea(titulo[1])}</h3>`, titulo[2] ? prosa(titulo[2]) : ""];
  if (p.startsWith("> ")) return `<p class="nota">${enLinea(p.replace(/^> ?/gm, ""))}</p>`;
  const i = p.search(/^- /m);
  if (i >= 0) return (i ? `<p>${enLinea(p.slice(0, i))}</p>` : "") +
    `<ul>${p.slice(i).split(/^- /m).slice(1).map(l => `<li>${enLinea(l.trim())}</li>`).join("")}</ul>`;
  return `<p>${enLinea(p)}</p>`;
}).join("");

const RUST = new RegExp([
  /(?<c>\/\/[^\n]*)/, /(?<s>b?c?"(?:\\[\s\S]|[^"\\])*"|b?'(?:\\[^']+|[^'\\\n])')/, /(?<l>'[a-z_]\w*)/,
  /(?<m>#!?\[[^\]]*\]|\b[a-z_]\w*!(?!=))/, /(?<n>\b0x[\da-f_]+\b|\b\d[\d_]*(?:\.\d+)?(?:[iuf](?:8|16|32|64|128|size))?\b)/,
  /(?<k>\b(?:as|async|await|break|const|continue|crate|dyn|else|enum|extern|false|fn|for|if|impl|in|let|loop|match|mod|move|mut|pub|raw|ref|return|safe|self|static|struct|super|trait|true|type|union|unsafe|use|where|while)\b)/,
  /(?<t>\b(?:[A-Z]\w*|[iu](?:8|16|32|64|128|size)|f32|f64|bool|char|str)\b)/, /(?<f>\b[a-z_]\w*(?=\())/,
].map(r => r.source).join("|"), "g");
const pintar = (src, lang) => {
  if (lang !== "rust") return esc(src).replace(lang === "toml" || lang === "consola" ? /(^|\s)(# [^\n]*)/g : /$^/, '$1<span class="c">$2</span>');
  let out = "", pos = 0;
  for (const m of src.matchAll(RUST)) {
    const [clase] = Object.entries(m.groups).find(([, v]) => v !== undefined);
    out += esc(src.slice(pos, m.index)) + `<span class="${clase}">${esc(m[0])}</span>`;
    pos = m.index + m[0].length;
  }
  return out + esc(src.slice(pos));
};
const playground = src => "https://play.rust-lang.org/?" + new URLSearchParams({ version: "stable", mode: "debug", edition: "2024", code: src });

const caja = (b, { verSalida = true, html, acciones = true } = {}) => {
  const err = b.attrs.find(a => a.startsWith("error")), cod = err?.split("=")[1];
  const corre = acciones && b.lang === "rust" && !b.attrs.includes("fragmento");
  const aviso = err ? `<b>No compila${cod ? `: <a href="https://doc.rust-lang.org/error_codes/${cod}.html">${cod}</a>` : ""}</b>` : b.attrs.includes("panic") ? "<b>Entra en panic</b>" : "";
  return `<div class="cod-caja"><pre tabindex="0">${html ?? pintar(b.src, b.lang)}</pre>` +
    (acciones ? `<div class="barra">${corre ? `<a href="${esc(playground(b.src))}" target="_blank" rel="noopener">Ejecutar en Playground</a>` : ""}<button type="button" data-copiar="${esc(b.src)}">Copiar</button>${aviso}</div>` : "") +
    (verSalida && b.salida !== undefined ? `<div class="sal"><span>Salida</span><pre tabindex="0">${esc(b.salida)}</pre></div>` : "") + `</div>`;
};
const bloque = b => b.t === "md" ? prosa(b.texto) : caja(b);
// Respuestas de Claude: mismo formato que las lecciones, siempre escapado.
const rico = t => t.split(/(```[^\n]*\n[\s\S]*?(?:\n```|$))/).map(p => {
  const m = p.match(/^```(\w*)[^\n]*\n([\s\S]*?)(?:\n```)?$/);
  return m ? caja({ lang: m[1] || "rust", attrs: [], src: m[2] }) : prosa(p);
}).join("");

document.addEventListener("click", async e => {
  const b = e.target.closest("[data-copiar]");
  if (!b) return;
  const antes = b.dataset.antes ??= b.textContent;
  try { await navigator.clipboard.writeText(b.dataset.copiar); b.textContent = "Copiado"; }
  catch { b.textContent = "Selecciona el texto y cópialo"; }
  setTimeout(() => b.textContent = antes, 1800);
});

/* ---------- Progreso ----------
   S[leccion] = { t, ej: { [n]: {ok, caja, prox} }, cod: { [n]: "código del reto" } }
   shortcut: n es la posición del ejercicio en su lección; agrega los nuevos al final o el progreso guardado se corre. */
const CLAVE = "rust-a-fondo";
let S = {}, ref = null;
try { S = JSON.parse(localStorage.getItem(CLAVE)) ?? {}; } catch {}
const reg = id => S[id] ??= { t: 0, ej: {}, cod: {} };
const colas = {};
const subir = id => {
  if (!ref) return;
  clearTimeout(colas[id]?.reloj);
  const c = colas[id] ??= { cadena: Promise.resolve() };
  c.reloj = setTimeout(() => c.cadena = c.cadena.then(() => ref.doc(id).set(structuredClone(S[id]))).catch(() => estado("No pude guardar en tu cuenta. Tu avance sigue en este navegador.")), 700);
};
const local = () => { try { localStorage.setItem(CLAVE, JSON.stringify(S)); } catch {} };
const guardar = id => { reg(id).t = Date.now(); local(); subir(id); pendientes(); };
const estado = t => { const e = $("#guardado"); if (e) e.textContent = t; };

async function conectar() {
  try {
    const [db, user] = await Promise.all([window.claude?.use("db"), window.claude?.use("user")]);
    const id = db && user && await user.id();
    if (!id) return;
    const col = db.collection("data/users/" + id);
    ref = { doc: x => db.doc(`data/users/${id}/${x}`) };
    let subido = false;
    col.onSnapshot(snap => {
      let cambio = false;
      const remoto = {};
      for (const d of snap.docs) {
        const v = d.data(); remoto[d.id] = v.t;
        if (v.t > (S[d.id]?.t ?? 0)) { S[d.id] = structuredClone(v); cambio = true; }
      }
      if (!snap.metadata.fromCache && !subido) {
        subido = true; // lo hecho sin conexión que la nube aún no tiene
        for (const k in S) if (S[k].t > (remoto[k] ?? 0)) subir(k);
      }
      if (cambio) { local(); pendientes(); if (!escribiendo()) ruta(false); }
    }, () => {});
  } catch {}
}
const escribiendo = () => /TEXTAREA|INPUT/.test(document.activeElement?.tagName) || vistaActiva === "repaso" || charla.length > 0;

/* ---------- Video ---------- */
const cine = $("#video"), peli = $("#video video");
$("#ver-video").onclick = () => { if (peli.error) peli.load(); $("#video p").hidden = true; cine.showModal(); peli.play().catch(() => {}); };
cine.onclose = () => peli.pause();
peli.onerror = () => { $("#video p").hidden = false; };

/* ---------- Curso ---------- */
let mods = [], lecs = [];
const ejs = l => l.bloques.filter(b => b.t === "ej");
const hechos = l => ejs(l).filter((_, i) => S[l.id]?.ej[i]?.ok).length;
const lista = l => hechos(l) === ejs(l).length;
const punto = l => `<span class="punto ${lista(l) ? "hecha" : hechos(l) ? "medio" : ""}" role="img" aria-label="${lista(l) ? "Completa" : hechos(l) ? "En progreso" : "Sin empezar"}"></span>`;
const siguiente = () => {
  const ult = lecs.reduce((a, l, i) => (S[l.id]?.t ?? 0) > (S[lecs[a]?.id]?.t ?? 0) ? i : a, -1);
  return [...lecs.slice(Math.max(ult, 0)), ...lecs].find(l => !lista(l));
};
const vencidos = () => lecs.flatMap(l => ejs(l).map((ej, i) => ({ l, ej, i })))
  .filter(({ l, ej, i }) => { const r = S[l.id]?.ej[i]; return r && ej.tipo !== "reto" && r.prox <= Date.now(); });
const pendientes = () => $("#pend").textContent = vencidos().length || "";

function pintarMapa() {
  const sig = siguiente(), n = lecs.filter(lista).length, empezo = lecs.some(l => S[l.id]);
  $("#resumen").textContent = empezo
    ? `Llevas ${n} de ${lecs.length} lecciones. ${sig ? "La siguiente te espera más abajo." : "Llegaste al fondo: terminaste el curso."}`
    : `${lecs.length} lecciones, desde tu primer programa hasta async, unsafe y macros. Empieza en la arena y baja a tu ritmo.`;
  $("#continuar").textContent = !sig ? "Volver al inicio" : empezo ? `Seguir: ${sig.titulo}` : "Empezar desde cero";
  $("#continuar").href = "#" + (sig ?? lecs[0]).id;
  $("#niveles").innerHTML = NIVELES.map(([nombre, desc, dibujo], k) => {
    const suyos = mods.filter(m => m.nivel === k + 1);
    return `<section class="nivel n${k + 1}">${k ? `<svg class="ola" viewBox="0 0 1200 32" preserveAspectRatio="none" aria-hidden="true"><path style="fill:var(--f)" d="M0 34V16C50-4 100-4 150 16s100 20 150 0 100-20 150 0 100 20 150 0 100-20 150 0 100 20 150 0 100-20 150 0 100 20 150 0v18Z"/><path fill="none" stroke="#111" stroke-width="3" vector-effect="non-scaling-stroke" d="M0 16C50-4 100-4 150 16s100 20 150 0 100-20 150 0 100 20 150 0 100-20 150 0 100 20 150 0 100-20 150 0 100 20 150 0"/></svg>` : ""}
      <header><div><h2>${nombre}</h2><p>${desc}</p></div>${dibujo}</header>
      <div class="modulos">${suyos.map(m => `<div><h3>${esc(m.titulo)}</h3><p>${esc(m.desc)}</p><ul>${m.lecciones.map(l =>
        `<li><a href="#${l.id}" ${l === sig ? 'class="sigue"' : ""}>${l === sig ? '<svg aria-hidden="true"><use href="#cangrejo"/></svg>' : punto(l)}<span>${enLinea(l.titulo)}</span><small>${l.min} min</small></a></li>`).join("")}</ul></div>`).join("")}</div></section>`;
  }).join("");
}

/* ---------- Ejercicios ---------- */
const NOMBRE = { quiz: "Pregunta", salida: "Predice la salida", huecos: "Completa el código", reto: "Reto" };
const revuelto = (n, semilla) => {
  const h = i => { let x = 2166136261; for (const c of semilla + i) x = Math.imul(x ^ c.charCodeAt(), 16777619); return (x ^ x >>> 13) >>> 0; };
  return Array.from({ length: n }, (_, i) => i).sort((a, b) => h(a) - h(b));
};
const resultado = (caja, bien, html) => { const r = caja.querySelector(".res"); r.className = "res" + (bien ? "" : " falla"); r.innerHTML = html; };

function ejercicio(l, ej, i, alResolver) {
  const el = document.createElement("section"), id = `${l.id}-${i}`;
  el.className = "ej";
  const marcar = r => {
    reg(l.id).ej[i] = r; guardar(l.id);
    el.querySelector(".punto").classList.toggle("hecha", !!r.ok);
    if (r.ok) alResolver?.();
  };
  const responder = bien => marcar(agendar(S[l.id]?.ej[i], bien, Date.now()));
  const yaOk = S[l.id]?.ej[i]?.ok;
  el.innerHTML = `<h3><span class="punto ${yaOk ? "hecha" : ""}" aria-hidden="true"></span>${NOMBRE[ej.tipo]}</h3><p class="enun">${enLinea(ej.enunciado)}</p><div class="zona"></div><p class="res" role="status"></p>`;
  const zona = el.querySelector(".zona"), cod = ej.bloques.find(b => b.t === "codigo");
  const revelable = () => zona.querySelector(".ver").hidden = false;

  if (ej.tipo === "quiz") {
    zona.innerHTML = ej.bloques.map(bloque).join("") + `<div class="ops">${revuelto(ej.opciones.length, id).map(k => `<button type="button" data-k="${k}">${enLinea(ej.opciones[k].texto)}</button>`).join("")}</div>`;
    zona.querySelector(".ops").onclick = e => {
      const b = e.target.closest("button"); if (!b) return;
      const bien = ej.opciones[b.dataset.k].ok;
      b.classList.add(bien ? "si" : "no"); b.disabled = true;
      if (bien) zona.querySelectorAll(".ops button").forEach(x => x.disabled = true);
      resultado(el, bien, bien ? `<b>Correcto.</b> ${enLinea(ej.nota)}` : "<b>No es esa.</b> Descártala y prueba otra.");
      responder(bien);
    };
  } else if (ej.tipo === "salida" || ej.tipo === "huecos") {
    const esSalida = ej.tipo === "salida", resp = [];
    // Los huecos se marcan con caracteres privados para que el coloreado no los toque.
    const src = esSalida ? cod.src : cod.src.replace(HUECO, (_, r) => String.fromCharCode(0xE000 + resp.push(r) - 1));
    const html = pintar(src, "rust").replace(/[\uE000-\uE0FF]/g, c => {
      const k = c.charCodeAt() - 0xE000, ancho = Math.max(...resp[k].split("¦").map(x => x.length));
      return `<input class="hueco" id="${id}-h${k}" aria-label="Espacio ${k + 1}" style="width:calc(${Math.max(ancho, 2)}ch + 20px)" autocapitalize="off" autocomplete="off" autocorrect="off" spellcheck="false">`;
    });
    zona.innerHTML = `<form>${caja(cod, { verSalida: false, html, acciones: false })}` +
      (esSalida ? `<label for="${id}-s">Tu respuesta</label><textarea id="${id}-s" rows="3" style="font-family:var(--mono)" autocapitalize="off" autocomplete="off" autocorrect="off" spellcheck="false"></textarea>` : "") +
      `<div class="acc"><button class="fuerte">Comprobar</button><button type="button" class="ver" hidden>Ver la respuesta</button></div></form>`;
    const campos = [...zona.querySelectorAll(".hueco")];
    const cerrar = () => zona.querySelectorAll("button").forEach(b => b.disabled = true);
    zona.querySelector("form").onsubmit = e => {
      e.preventDefault();
      const buenos = esSalida ? [salidaBien(zona.querySelector("textarea").value, cod.salida)] : campos.map((c, k) => huecoBien(c.value, resp[k]));
      campos.forEach((c, k) => { c.classList.toggle("si", buenos[k]); c.classList.toggle("no", !buenos[k]); c.setAttribute("aria-invalid", !buenos[k]); });
      const bien = buenos.every(Boolean);
      resultado(el, bien, bien ? `<b>Correcto.</b> ${enLinea(ej.nota)}` : esSalida ? "<b>Todavía no.</b> Sigue el programa línea por línea y vuelve a intentarlo."
        : `<b>Todavía no.</b> ${buenos.filter(x => !x).length === 1 ? "Falta un espacio" : `Faltan ${buenos.filter(x => !x).length} espacios`} por corregir.`);
      if (bien) cerrar(); else revelable();
      responder(bien);
    };
    zona.querySelector(".ver").onclick = () => {
      if (esSalida) zona.querySelector("textarea").value = cod.salida;
      campos.forEach((c, k) => { c.value = resp[k].split("¦")[0]; c.classList.remove("no"); c.removeAttribute("aria-invalid"); });
      cerrar();
      resultado(el, true, `${enLinea(ej.nota)} Volverá mañana en tu repaso.`);
      marcar({ ok: true, caja: 0, prox: Date.now() + 864e5 });
    };
  } else {
    const de = k => ej.bloques.find(b => b.attrs?.includes(k)).src;
    const base = de("inicio"), prue = de("pruebas");
    zona.innerHTML = `<label for="${id}-c">Tu código</label>
      <textarea class="cod" id="${id}-c" rows="${Math.min(26, base.split("\n").length + 4)}" autocapitalize="off" autocomplete="off" autocorrect="off" spellcheck="false" aria-describedby="${id}-a"></textarea>
      <p class="menor" id="${id}-a"><span class="teclado">Tab agrega sangría. Para salir del editor con el teclado, presiona Esc y luego Tab. </span>Tu código se guarda solo.</p>
      <div class="acc"><a class="boton fuerte" target="_blank" rel="noopener">Probar en Playground</a><button type="button" class="revisar" hidden>Pedir revisión a Claude</button><button type="button" class="pista-b">Dame una pista</button><button type="button" class="listo">Pasó las pruebas</button></div>
      ${self.APP ? `<p class="menor">Sin internet no se puede ejecutar: tu código queda guardado aquí y lo pruebas cuando vuelva la conexión.</p>` : LOCAL ? `<p class="menor">Sin internet: copia todo en <code>practica/tests/${l.id}.rs</code> y corre <code>cargo test --test ${l.id}</code> dentro de la carpeta <code>practica</code>. <button type="button" class="todo" data-copiar>Copiar código y pruebas</button></p>` : ""}
      <div class="pistas"></div><div class="revision" role="status"></div>
      <details><summary>Ver las pruebas</summary>${caja({ lang: "rust", attrs: ["fragmento"], src: prue })}</details>
      <details><summary>Ver una solución</summary>${caja({ lang: "rust", attrs: [], src: de("solucion") })}<button type="button" class="reiniciar">Volver a empezar el reto</button></details>`;
    const ta = zona.querySelector("textarea"), ir = zona.querySelector("a.boton"), todo = zona.querySelector(".todo"), enlazar = () => { const src = ta.value + "\n\n" + prue; ir.href = playground(src); if (todo) todo.dataset.copiar = src; };
    ta.value = S[l.id]?.cod[i] ?? base; enlazar();
    const cambiar = () => { reg(l.id).cod[i] = ta.value; guardar(l.id); enlazar(); };
    ta.oninput = cambiar;
    let suelta = false;
    ta.onkeydown = e => {
      const ini = ta.value.lastIndexOf("\n", ta.selectionStart - 1) + 1;
      if (e.key === "Escape") return void (suelta = true);
      const meter = e.key === "Tab" && !e.shiftKey && !suelta ? "    "
        : e.key === "Enter" && !e.isComposing ? "\n" + ta.value.slice(ini, ta.selectionStart).match(/^ */)[0] + (/\{\s*$/.test(ta.value.slice(ini, ta.selectionStart)) ? "    " : "") : null;
      suelta = false;
      if (meter === null) return;
      e.preventDefault();
      // execCommand conserva Ctrl+Z; setRangeText es el respaldo.
      if (!document.execCommand("insertText", false, meter)) { ta.setRangeText(meter, ta.selectionStart, ta.selectionEnd, "end"); cambiar(); }
    };
    let p = 0;
    zona.querySelector(".pista-b").onclick = e => {
      zona.querySelector(".pistas").insertAdjacentHTML("beforeend", `<p class="nota pista">${enLinea(ej.pistas[p++])}</p>`);
      if (p === ej.pistas.length) e.target.disabled = true; else e.target.textContent = `Otra pista (quedan ${ej.pistas.length - p})`;
    };
    zona.querySelector(".listo").onclick = () => { responder(true); resultado(el, true, "<b>Reto completado.</b> Compara tu versión con la solución: suele haber más de un buen camino."); };
    zona.querySelector(".reiniciar").onclick = () => { ta.value = base; cambiar(); ta.focus(); };
    conClaude(() => {
      const b = zona.querySelector(".revisar"); b.hidden = false;
      b.onclick = () => preguntar([{ role: "user", content: `${GUIA}\n\nEl estudiante pide revisión de este reto: ${ej.enunciado}\n\nSu código:\n\`\`\`rust\n${ta.value}\n\`\`\`\n\nPruebas:\n\`\`\`rust\n${prue}\n\`\`\`\n\nNo puedes compilar: razona paso a paso y dilo si no estás seguro. Primero di si crees que compila y pasa las pruebas. Luego señala lo más importante por corregir, con la línea exacta, y guía con preguntas o pistas. No escribas la solución completa.` }], zona.querySelector(".revision"), b);
    });
  }
  return el;
}

/* ---------- Tutor ---------- */
const GUIA = "Eres tutor de Rust para alguien que habla español y aprende desde cero. Responde en español claro y breve, con ejemplos pequeños que compilen en la edición 2024. No uses tablas. Si el estudiante parte de una idea equivocada, corrígela con amabilidad.";
let sample = null, charla = [];
const espera = [];
const conClaude = f => sample ? f() : espera.push(f);
(async () => { try { sample = await window.claude?.use("sample"); } catch {} if (sample) espera.splice(0).forEach(f => f()); })();

async function preguntar(mensajes, destino, boton) {
  boton.disabled = true;
  destino.innerHTML = '<p class="menor">Pensando…</p>';
  try {
    const { text } = await sample(mensajes, { cache: false, onText: ({ text }) => destino.innerHTML = rico(text) });
    destino.innerHTML = rico(text);
    return text;
  } catch (e) {
    destino.innerHTML = `<p>${e?.code === "not_granted" ? "Para usar el tutor tienes que darle permiso a esta página cuando te lo pida." : e?.code === "rate_limited" ? "Llegaste al límite de mensajes por ahora. Intenta de nuevo en unos minutos." : "No pude conectar con Claude. Revisa tu conexión e inténtalo otra vez."}</p>`;
  } finally { boton.disabled = false; }
}

const textoDe = l => l.bloques.map(b => b.t === "md" ? b.texto : b.t === "codigo" ? "```rust\n" + b.src + "\n```" : "").join("\n");

/* Cada quien lleva su duda, con la lección y su código, a la IA que ya usa. En el artifact, además, Claude responde ahí mismo. */
const IAS = [["ChatGPT", "https://chatgpt.com/"], ["Claude", "https://claude.ai/new"], ["Gemini", "https://gemini.google.com/app"]];
function tutor(l) {
  const el = document.createElement("section");
  el.className = "tutor";
  el.innerHTML = `<h2>¿Algo no quedó claro?</h2><div class="hilo"></div><form><label for="${l.id}-duda">Escribe tu duda y llévala a la IA que uses</label><textarea id="${l.id}-duda" rows="2"></textarea><div class="acc"><button class="fuerte">Copiar duda y lección</button><button type="button" class="aqui" hidden>Preguntar aquí a Claude</button></div></form><div class="llevar" role="status"></div>`;
  const ta = el.querySelector("textarea"), hilo = el.querySelector(".hilo"), sal = el.querySelector(".llevar"), aqui = el.querySelector(".aqui");
  const pedir = q => {
    const reto = l.bloques.find(b => b.tipo === "reto"), mio = Object.values(S[l.id]?.cod ?? {})[0];
    return `${GUIA}\n\nLa lección «${l.titulo}» dice:\n${textoDe(l)}` + (reto && mio ? `\n\nEl reto de la lección: ${reto.enunciado}\nMi código hasta ahora:\n\`\`\`rust\n${mio}\n\`\`\`` : "") + `\n\nMi pregunta: ${q}`;
  };
  el.querySelector("form").onsubmit = async e => {
    e.preventDefault();
    const q = ta.value.trim(); if (!q) return ta.focus();
    const pedido = pedir(q);
    let copiado = true; try { await navigator.clipboard.writeText(pedido); } catch { copiado = false; }
    sal.innerHTML = `<p>${copiado ? "<b>Copiado.</b> Abre tu IA y pégalo:" : "No pude copiarlo solo. Mantén presionado el texto, cópialo y pégalo en tu IA:"}</p>${copiado ? "" : '<textarea rows="5" readonly aria-label="Texto para tu IA"></textarea>'}<div class="acc">${IAS.map(([n, u]) => `<a class="boton" href="${u}" target="_blank" rel="noopener noreferrer">${n}</a>`).join("")}${LOCAL && navigator.share ? '<button type="button">Otra app</button>' : ""}</div><p class="menor">Usas tu propia cuenta y necesitas internet. La IA puede equivocarse: confírmalo en el Playground.</p>`;
    if (!copiado) sal.querySelector("textarea").value = pedido;
    const otra = sal.querySelector("button"); if (otra) otra.onclick = () => navigator.share({ text: pedido }).catch(() => {}); // cancelar no es un error
  };
  aqui.onclick = async () => {
    const q = ta.value.trim(); if (!q) return ta.focus();
    const yo = document.createElement("p"), r = document.createElement("div");
    yo.className = "msj yo"; yo.textContent = q; r.className = "msj"; r.setAttribute("role", "status");
    hilo.append(yo, r); ta.value = ""; borrar(ta.id);
    const previa = charla;
    previa.push({ role: "user", content: previa.length ? q : pedir(q) });
    const t = await preguntar([...previa], r, aqui);
    if (t) previa.push({ role: "assistant", content: t }); else { previa.pop(); ta.value = q; }
  };
  conClaude(() => aqui.hidden = false);
  return el;
}

/* ---------- Borradores: sobreviven a una recarga y a cerrar la app en el celular ---------- */
let borr = {};
try { borr = JSON.parse(localStorage.getItem("borradores")) ?? {}; } catch {}
const fijar = () => { try { localStorage.setItem("borradores", JSON.stringify(borr)); } catch {} };
const borrar = id => { delete borr[id]; fijar(); };
$("#vista").addEventListener("input", e => { if (e.target.id && !e.target.matches(".cod")) { borr[e.target.id] = e.target.value; fijar(); } });
const restaurar = () => document.querySelectorAll("#vista input,#vista textarea:not(.cod)").forEach(c => { if (borr[c.id]) c.value = borr[c.id]; });

/* ---------- Vistas ---------- */
let vistaActiva = "";
function verLeccion(l) {
  const m = mods.find(m => m.lecciones.includes(l)), k = m.lecciones.indexOf(l), i = lecs.indexOf(l), v = $("#vista");
  v.innerHTML = `<header class="cab n${m.nivel}"><p><a href="#">${esc(m.titulo)}</a></p><h1 tabindex="-1">${enLinea(l.titulo)}</h1><p>Lección ${k + 1} de ${m.lecciones.length} del módulo, unos ${l.min} minutos</p></header><article class="cuerpo"></article>`;
  const c = v.querySelector(".cuerpo"); let n = 0;
  const fin = document.createElement("p"); fin.setAttribute("role", "status");
  const revisar = () => fin.innerHTML = lista(l) ? "<strong>Lección completa.</strong> Las preguntas volverán en tu repaso cuando estés a punto de olvidarlas." : "";
  for (const b of l.bloques) b.t === "ej" ? c.append(ejercicio(l, b, n++, revisar)) : c.insertAdjacentHTML("beforeend", bloque(b));
  revisar();
  const nav = document.createElement("nav"); nav.className = "pie"; nav.setAttribute("aria-label", "Lecciones");
  nav.innerHTML = (lecs[i - 1] ? `<a class="boton" href="#${lecs[i - 1].id}">Anterior</a>` : "") + (lecs[i + 1] ? `<a class="boton fuerte" href="#${lecs[i + 1].id}">Sigue «${enLinea(lecs[i + 1].titulo)}»</a>` : `<a class="boton fuerte" href="#">Volver al mapa</a>`);
  const g = document.createElement("p"); g.id = "guardado"; g.className = "menor"; g.setAttribute("role", "status");
  charla = [];
  c.append(fin, nav, g, tutor(l));
}

function verRepaso() {
  const v = $("#vista"), cola = vencidos(), total = cola.length;
  v.innerHTML = `<header class="cab n2"><h1 tabindex="-1">Repaso</h1><p>Lo que ya respondiste vuelve en 1, 3, 7, 16 y 35 días. Si fallas, vuelve antes.</p></header><div class="cuerpo"></div>`;
  const c = v.querySelector(".cuerpo");
  const paso = () => {
    const x = cola.shift();
    if (!x) {
      const prox = lecs.flatMap(l => Object.values(S[l.id]?.ej ?? {}).map(r => r.prox)).filter(p => p > Date.now()).sort((a, b) => a - b)[0];
      c.innerHTML = `<p class="enun" style="margin-top:20px">${total ? "Terminaste el repaso de hoy." : "No tienes nada para repasar ahora."}</p><p>${prox ? `Lo próximo llega el ${new Date(prox).toLocaleDateString("es", { weekday: "long", day: "numeric", month: "long" })}.` : "Responde ejercicios en las lecciones y aparecerán aquí en el momento justo."}</p><a class="boton fuerte" href="#">Ir al mapa</a>`;
      return;
    }
    c.innerHTML = `<p style="margin-top:20px">Quedan ${cola.length + 1}. De la lección <a href="#${x.l.id}">${enLinea(x.l.titulo)}</a>.</p>`;
    const sig = document.createElement("button"); sig.className = "fuerte"; sig.textContent = cola.length ? "Siguiente" : "Terminar"; sig.hidden = true; sig.onclick = () => { paso(); c.querySelector("button,input,textarea,a")?.focus(); };
    c.append(ejercicio(x.l, x.ej, x.i, () => sig.hidden = false), sig);
  };
  paso();
}

function ruta(mover = true) {
  const h = location.hash.slice(1), l = lecs.find(l => l.id === h);
  vistaActiva = l ? l.id : h === "repaso" ? h : "mapa";
  $("#mapa").hidden = vistaActiva !== "mapa"; $("#vista").hidden = vistaActiva === "mapa";
  for (const [id, v] of [["#ir-mapa", "mapa"], ["#ir-repaso", "repaso"]]) vistaActiva === v ? $(id).setAttribute("aria-current", "page") : $(id).removeAttribute("aria-current");
  if (l) verLeccion(l); else if (h === "repaso") verRepaso(); else { $("#vista").innerHTML = ""; pintarMapa(); }
  restaurar();
  if (mover) { scrollTo(0, 0); $(vistaActiva === "mapa" ? "#t-mapa" : "#vista h1").focus({ preventScroll: true }); }
}

async function cargar() {
  let n = 0;
  const aviso = $("#cargando");
  try {
    mods = await Promise.all(ARCHIVOS.map(async a => {
      const leer = async () => { const r = await fetch(`curso/${a}.md`); if (!r.ok) throw new Error(a); return r.text(); };
      const m = leerModulo(LOCAL?.[a] ?? await leer());
      aviso.textContent = `Cargando el curso: ${++n} de ${ARCHIVOS.length} módulos`;
      return m;
    }));
  } catch (e) {
    aviso.innerHTML = 'No pude cargar las lecciones. Revisa tu conexión. <button type="button">Reintentar</button>';
    aviso.querySelector("button").onclick = cargar;
    console.error(e); return;
  }
  lecs = mods.flatMap(m => m.lecciones);
  pendientes(); ruta(location.hash.length > 1);
  addEventListener("hashchange", () => ruta());
  // Un enlace al mapa cuando ya no hay hash no dispara hashchange.
  document.addEventListener("click", e => { if (e.target.closest('a[href="#"]') && !location.hash) scrollTo(0, 0); });
  conectar();
}
if (location.hash.length > 1) $("#mapa").hidden = true;
cargar();
