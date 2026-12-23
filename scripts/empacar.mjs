// Arma las versiones sin conexión: dist/aprende-rust.html (un solo archivo), dist/practica.zip (retos con cargo)
// y dist/app/ (la app instalable en el celular, que el Dockerfile publica).
import { readFileSync as leer, writeFileSync as escribir, mkdirSync, rmSync, readdirSync, cpSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { leerModulo } from "../web/parser.js";
process.chdir(new URL("..", import.meta.url).pathname);
rmSync("dist", { recursive: true, force: true });
mkdirSync("dist/practica/tests", { recursive: true }); mkdirSync("dist/practica/src");

const curso = Object.fromEntries(readdirSync("curso").sort().map(f => [f.replace(".md", ""), leer("curso/" + f, "utf8")]));
let html = leer("web/index.html", "utf8");
const bajar = u => execFileSync("curl", ["-sSf", "-m", "30", "-A", "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/130 Safari/537.36", u]);

// Fuentes: solo el alfabeto latino; un mismo archivo variable cubre varios pesos.
const enlace = html.match(/<link rel="stylesheet" href="(https:\/\/fonts[^"]+)">/);
const fuentes = {};
for (const [, b] of bajar(enlace[1]).toString().matchAll(/\/\* latin \*\/\s*@font-face \{([^}]+)\}/g)) {
  const v = k => b.match(new RegExp(k + ": ([^;]+);"))[1], url = b.match(/url\(([^)]+)\)/)[1];
  (fuentes[url] ??= { familia: v("font-family"), estilo: v("font-style"), pesos: [] }).pesos.push(+v("font-weight"));
}
assert.equal(Object.keys(fuentes).length, 4);
const css = Object.entries(fuentes).map(([u, f]) => `@font-face{font-family:${f.familia};font-style:${f.estilo};font-weight:${Math.min(...f.pesos)} ${Math.max(...f.pesos)};src:url(data:font/woff2;base64,${bajar(u).toString("base64")}) format("woff2")}`).join("\n");

const js = leer("web/parser.js", "utf8").replace(/^export /gm, "") + leer("web/app.js", "utf8").replace(/^import .*\n/, "");
assert(!js.includes("</script"));
html = html.replace(enlace[0], () => `<style>\n${css}\n</style>`)
  .replace('<script type="module" src="app.js"></script>', () => `<script>self.CURSO = ${JSON.stringify(curso).replace(/</g, "\\u003c")}</script>\n<script type="module">\n${js}</script>`);
assert(!/(src|href)="(?!#|https:|\$|data:)[^"]*\.(js|css|md)"/.test(html));
escribir("dist/aprende-rust.html", html.replace('src="video.mp4" poster="video.jpg"', 'src="https://aprenderust.axg25.com/video.mp4"')); // el archivo suelto no trae el video

// La app: el mismo archivo, con ícono propio y un service worker que lo guarda en el celular.
cpSync("web/pwa", "dist/app", { recursive: true }); for (const f of ["video.mp4", "video.jpg"]) cpSync("web/" + f, "dist/app/" + f);
const app = html.replace("<head>", () => `<head>
<meta name="robots" content="noindex">
<link rel="manifest" href="manifest.json">
<link rel="icon" href="icono-192.png">
<link rel="apple-touch-icon" href="icono-apple.png">
<meta name="theme-color" content="#ffffff">
<script>self.APP = true; navigator.storage?.persist?.(); navigator.serviceWorker?.register("sw.js");</script>`);
assert(app.includes("self.APP"));
escribir("dist/app/index.html", app);
// La versión sale del contenido: si algo cambia, el celular baja todo de nuevo; si no, no baja nada.
const suma = createHash("sha256"); for (const f of readdirSync("dist/app").sort()) suma.update(leer("dist/app/" + f));
escribir("dist/app/sw.js", leer("web/pwa/sw.js", "utf8").replace("VERSION", () => suma.digest("hex").slice(0, 12)));

// Los mismos archivos sueltos, para el artifact de claude.ai.
mkdirSync("dist/artifact"); for (const f of ["index.html", "app.js", "parser.js", "video.mp4", "video.jpg"]) cpSync("web/" + f, "dist/artifact/" + f);
cpSync("curso", "dist/artifact/curso", { recursive: true });

const retos = [], rotos = [];
for (const t of Object.values(curso)) for (const l of leerModulo(t).lecciones) {
  const suyos = l.bloques.filter(b => b.tipo === "reto"); assert(suyos.length < 2, l.id);
  for (const r of suyos) {
    const de = k => r.bloques.find(b => b.attrs?.includes(k)).src;
    escribir(`dist/practica/tests/${l.id}.rs`, `// ${l.titulo}\n// ${r.enunciado.replace(/\n/g, " ")}\n// Corre: cargo test --test ${l.id}\n\n${de("inicio")}\n\n${de("pruebas")}\n`);
    retos.push(l.id); if (r.bloques.find(b => b.attrs?.includes("inicio")).attrs.includes("nocompila")) rotos.push(l.id);
  }
}
escribir("dist/practica/Cargo.toml", `[package]\nname = "practica"\nversion = "0.1.0"\nedition = "2024"\n\n[lints.rust]\nunused = "allow"\n`);
escribir("dist/practica/src/main.rs", `// Pega aquí cualquier ejemplo del curso y corre: cargo run\nfn main() {\n    println!("Hola, mundo");\n}\n`);
escribir("dist/practica/LEEME.md", `# Práctica sin internet

Una sola vez, con internet:

1. Instala Rust desde https://rustup.rs. En Windows también te pedirá las herramientas de C++ de Visual Studio.
2. Solo para los ejemplos que usan librerías (async con Tokio, rayon, anyhow, thiserror), dentro de esta carpeta:

       cargo add tokio --features full
       cargo add rayon anyhow thiserror
       cargo build

Después, sin internet:

- **Ejemplos:** pega el código en \`src/main.rs\` y corre \`cargo run\`.
- **Retos:** abre \`tests/<reto>.rs\`, completa el código y corre \`cargo test --test <reto>\`. Al principio fallan, y estos ni siquiera compilan (así deben empezar): ${rotos.join(", ")}.
- **Documentación oficial:** \`rustup doc\` abre los libros y la referencia que ya quedaron en tu computador.

Retos, en orden: ${retos.join(", ")}.
`);
execFileSync("zip", ["-qr", "practica.zip", "practica"], { cwd: "dist" });
console.log(`${retos.length} retos, ${(html.length / 1024).toFixed(0)} KB`);
