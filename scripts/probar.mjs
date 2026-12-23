// Compila y ejecuta con rustc cada bloque del curso y comprueba salidas, errores y respuestas.
// Uso: node scripts/probar.mjs [regex de archivo, p. ej. "0[4-7]"]
// Los bloques con crate=... usan crates/, un proyecto de cargo compilado con tokio, thiserror, anyhow y rayon.
import { readdirSync, readFileSync, writeFileSync, mkdirSync, rmSync } from "node:fs";
import { execFile } from "node:child_process";
import assert from "node:assert/strict";
import { leerModulo, HUECO, normal, huecoBien, salidaBien, agendar } from "../web/parser.js";

assert(huecoBien("& mut  i32", "&mut i32") && huecoBien("-> f64", "->f64") && !huecoBien("mutx", "mut x"));
assert(huecoBien("&str", "&String¦&str") && salidaBien("a \nb\n", "a\nb") && !salidaBien("a b", "a\nb"));
{
  const a = agendar(undefined, true, 0), b = agendar(a, true, 5);
  assert.equal(a.prox, 864e5); assert.deepEqual(b, a);
  assert.equal(agendar(a, true, 864e5).caja, 2);
  assert.deepEqual(agendar(a, false, 9), { ok: true, caja: 0, prox: 9 });
}

const run = (cmd, args, opt) => new Promise(r => execFile(cmd, args, { timeout: 60000, ...opt }, (e, out, err) => r({ code: e ? e.code ?? 1 : 0, out, err })));
const T = new URL(`../tmp-${process.pid}/`, import.meta.url).pathname;
rmSync(T, { recursive: true, force: true }); mkdirSync(T);
const fallos = [], tareas = []; let n = 0;

function prueba(donde, src, { error, panic, nocorre, crate, salida, tests } = {}) {
  tareas.push(async () => {
    const id = "p" + n++, f = T + id + ".rs", bin = T + id;
    writeFileSync(f, src);
    const args = ["--edition", "2024", "-o", bin, f, "--cap-lints", "warn"];
    if (tests) args.push("--test"); else if (!/fn main\(/.test(src)) args.push("--crate-type", "lib");
    if (crate) args.push("-L", `dependency=${CRATES}`, ...crate.split(",").flatMap(c => ["--extern", `${c}=${externo(c)}`]));
    const c = await run("rustc", args);
    const mal = m => fallos.push(`✗ ${donde}: ${m}\n${src}\n`);
    if (error) return c.code === 0 ? mal(`debía fallar con ${error}`) : error !== true && !c.err.includes(error) ? mal(`esperaba ${error}:\n${c.err}`) : 0;
    if (c.code) return mal("no compila:\n" + c.err);
    const avisos = c.err.match(/^warning: (?!.*(never used|unused|never read|never constructed|warnings? emitted)).*$/gm);
    if (avisos) console.log(`  aviso ${donde}: ${avisos.join("; ")}`);
    if (nocorre || (!tests && !/fn main\(/.test(src))) return;
    const r = await run(bin, []);
    if (panic) return r.code !== 101 && mal("debía entrar en panic");
    if (r.code) return mal(`falló al correr (${r.code}):\n${r.out}${r.err}`);
    if (salida !== undefined && !salidaBien(r.out, salida)) mal(`salida real:\n${r.out}`);
    if (salida === undefined && !tests && r.out.trim() && !donde.includes("huecos")) console.log(`  sin salida declarada ${donde}: ${JSON.stringify(r.out.slice(0, 90))}`);
  });
}
const CRATES = new URL("../crates/target/debug/deps", import.meta.url).pathname;
const externo = c => CRATES + "/" + readdirSync(CRATES).find(f => f.startsWith(`lib${c}-`) && /\.(rlib|so)$/.test(f));

const filtro = process.argv[2] ?? "", ids = new Set(); let lecs = 0, ejs = 0;
for (const f of readdirSync(new URL("../curso/", import.meta.url)).sort()) {
  const m = leerModulo(readFileSync(new URL("../curso/" + f, import.meta.url), "utf8"));
  assert(m.titulo && m.nivel && m.desc && m.lecciones.length, f);
  for (const l of m.lecciones) {
    assert(/^[a-z0-9-]+$/.test(l.id) && !ids.has(l.id) && l.min > 0, `id ${l.id}`); ids.add(l.id); lecs++;
    assert(l.bloques.some(b => b.t === "ej"), `${l.id} sin ejercicios`);
    if (!new RegExp(filtro).test(f)) { ejs += l.bloques.filter(b => b.t === "ej").length; continue; }
    const bloque = (b, extra = "") => {
      if (b.t !== "codigo" || b.lang !== "rust" || b.attrs.includes("fragmento")) return;
      const o = Object.fromEntries(b.attrs.map(a => { const [k, v] = a.split("="); return [k, v ?? true]; }));
      prueba(`${l.id}${extra}`, b.src, { ...o, salida: b.salida });
    };
    l.bloques.forEach(b => {
      if (b.t !== "ej") return bloque(b);
      ejs++;
      const q = ` [${b.tipo}] ${b.enunciado.slice(0, 50)}`, cod = b.bloques.filter(x => x.t === "codigo");
      if (b.tipo === "quiz") { assert.equal(b.opciones.filter(o => o.ok).length, 1, l.id + q); assert(b.nota, l.id + q); b.bloques.forEach(x => bloque(x, q)); }
      else if (b.tipo === "salida") { assert(b.nota && cod[0].salida, l.id + q); bloque(cod[0], q); }
      else if (b.tipo === "huecos") {
        const h = [...cod[0].src.matchAll(HUECO)].map(x => x[1].split("¦")); assert(h.length && b.nota, l.id + q);
        for (let k = 0; k < Math.max(...h.map(x => x.length)); k++) { let j = 0; bloque({ ...cod[0], src: cod[0].src.replace(HUECO, () => { const a = h[j++]; return a[Math.min(k, a.length - 1)]; }) }, q); }
      } else if (b.tipo === "reto") {
        const de = k => { const x = cod.find(c => c.attrs.includes(k)); assert(x, `${l.id}${q} sin ${k}`); return x.src; };
        assert(b.pistas.length, l.id + q);
        prueba(l.id + q, de("solucion") + "\n\n" + de("pruebas"), { tests: true });
        prueba(l.id + q + " (inicio)", de("inicio") + "\n\n" + de("pruebas"), { tests: true, nocorre: true, error: cod.find(c => c.attrs.includes("inicio")).attrs.includes("nocompila") });
      } else assert.fail(`tipo ${b.tipo}`);
    });
  }
}
await Promise.all(Array.from({ length: 4 }, async () => { while (tareas.length) await tareas.shift()(); }));
rmSync(T, { recursive: true, force: true });
console.log(fallos.join("\n"));
console.log(`${lecs} lecciones, ${ejs} ejercicios, ${n} programas compilados, ${fallos.length} fallos`);
process.exit(fallos.length ? 1 : 0);
