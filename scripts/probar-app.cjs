// Prueba la app como en un celular: la abre con internet, la cierra del todo y la reabre sin red.
//   node scripts/probar-app.cjs            prueba dist/app en este computador
//   node scripts/probar-app.cjs https://…  prueba la que está publicada
const { chromium, devices } = require("playwright"), assert = require("node:assert/strict"), { spawn } = require("node:child_process"), { mkdtempSync, readdirSync, readFileSync, rmSync } = require("node:fs"), { tmpdir } = require("node:os");
const CURSO = __dirname + "/../curso/", LECCIONES = readdirSync(CURSO).flatMap(f => readFileSync(CURSO + f, "utf8").match(/^## .+ \| \d+$/gm)).length;
(async () => {
  const url = process.argv[2] ?? "http://127.0.0.1:8793/", local = !process.argv[2], perfil = mkdtempSync(tmpdir() + "/rust-app-");
  const servidor = local && spawn("python3", ["-m", "http.server", "8793", "-d", __dirname + "/../dist/app"], { stdio: "ignore" });
  if (local) await new Promise(r => setTimeout(r, 800));
  const { huecoBien, salidaBien } = await import("../web/parser.js");
  assert(huecoBien("“hola”", '"hola"') && salidaBien("[“a”, ‘b’]", `["a", 'b']`) && !huecoBien("ola", '"hola"'));
  const abrir = o => chromium.launchPersistentContext(perfil, { ...devices["Pixel 7"], viewport: { width: 360, height: 740 }, colorScheme: "dark", ...o });
  const errores = [], vigilar = p => { p.on("pageerror", e => errores.push(e.message)); return p; };
  const fondo = p => p.evaluate(() => getComputedStyle(document.body).backgroundColor), CLARO = "rgb(255, 255, 255)", OSCURO = "rgb(21, 18, 46)";
  let ctx;
  try {
    ctx = await abrir(); let p = vigilar(await ctx.newPage());
    await p.goto(url); await p.waitForSelector(".modulos a");
    await p.waitForFunction(async () => navigator.serviceWorker.controller && (await (await caches.open((await caches.keys())[0])).keys()).length === 6, null, { timeout: 30000 });
    // Claro aunque el celular esté en oscuro; el botón lo cambia y se recuerda al reabrir.
    assert.equal(await fondo(p), CLARO); await p.click("#tema"); assert.equal(await fondo(p), OSCURO);
    // El video no se baja hasta que lo piden, corre y se detiene al cerrar.
    const peli = f => p.$eval("#video video", f); assert.equal(await peli(v => v.networkState), 1); // NETWORK_IDLE
    await p.click("#ver-video"); await p.waitForFunction(() => document.querySelector("#video video").currentTime > .5); assert(!await p.locator("#video p").isVisible());
    await p.screenshot({ path: __dirname + "/../dist/video.png" }); await p.click("#video form button"); await p.waitForFunction(() => document.querySelector("#video video").paused, null, { timeout: 1000 });
    const cdp = await ctx.newCDPSession(p);
    assert.deepEqual((await cdp.send("Page.getAppManifest")).errors, []);
    const pegas = (await cdp.send("Page.getInstallabilityErrors")).installabilityErrors.map(e => e.errorId).filter(e => e !== "in-incognito");
    assert.deepEqual(pegas, []);
    await p.goto(url + "#condiciones"); await p.locator(".ej textarea:not(.cod)").fill("a medias"); // respuesta sin terminar
    await p.goto(url + "#ciclos"); await p.locator("textarea.cod").fill("// mi código"); await p.waitForTimeout(3000); // Chromium tarda un momento en pasar a disco lo que guarda el service worker
    assert(!await p.locator(".teclado").isVisible()); assert.match(await p.locator(".ej:has(.cod)").innerText(), /Sin internet no se puede ejecutar/);
    await ctx.close();

    servidor && servidor.kill(); // sin red de verdad: servidor apagado, o un proxy que no existe
    ctx = await abrir(local ? {} : { proxy: { server: "http://127.0.0.1:9" } }); p = vigilar(await ctx.newPage());
    await p.goto(url); await p.waitForSelector(".modulos a");
    assert.equal(await p.evaluate(() => fetch("no-existe?" + Math.random()).then(() => "con red", () => "sin red")), "sin red");
    await p.click("#ver-video"); await p.locator("#video p").waitFor(); await p.click("#video form button"); // sin red, avisa
    assert.equal(await fondo(p), OSCURO); assert.equal(await p.getAttribute("#tema", "aria-pressed"), "true"); await p.click("#tema"); assert.equal(await fondo(p), CLARO);
    const ids = await p.$$eval(".modulos a", a => a.map(x => x.getAttribute("href").slice(1))); assert.equal(ids.length, LECCIONES);
    for (const id of ids) {
      await p.evaluate(h => { location.hash = h; }, id);
      await p.waitForFunction(h => document.querySelector("#vista .pie") && document.querySelector(`#vista [id^="${h}-"]`), id);
      assert(!await p.evaluate(() => document.documentElement.scrollWidth > innerWidth), "se sale de la pantalla: " + id);
    }
    await p.goto(url + "#ciclos"); assert.equal(await p.locator("textarea.cod").inputValue(), "// mi código");
    await p.goto(url + "#condiciones"); assert.equal(await p.locator(".ej textarea:not(.cod)").inputValue(), "a medias");
    await p.locator(".ej textarea:not(.cod)").fill("ambos"); await p.locator(".ej:has(textarea:not(.cod)) .fuerte").click(); assert.match(await p.locator(".ej:has(textarea:not(.cod)) .res").innerText(), /Correcto/);
    // La duda sale con la lección, el reto y el código propio, lista para pegar en cualquier IA.
    await ctx.grantPermissions(["clipboard-read", "clipboard-write"]); await p.goto(url + "#ciclos");
    await p.locator(".tutor textarea").fill("¿Por qué <b>loop</b>?"); await p.locator(".tutor .fuerte").click(); await p.waitForSelector(".llevar a");
    const pedido = await p.evaluate(() => navigator.clipboard.readText());
    for (const x of ["Mi pregunta: ¿Por qué <b>loop</b>?", "// mi código", "fizzbuzz", "```rust"]) assert(pedido.includes(x), "falta en lo copiado: " + x);
    assert.deepEqual(await p.$$eval(".llevar a", a => a.map(x => x.textContent)), ["ChatGPT", "Claude", "Gemini"]);
    assert(!await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)); await p.locator(".tutor").screenshot({ path: __dirname + "/../dist/tutor.png" });
    await p.goto(url); await p.waitForSelector(".modulos a"); await p.screenshot({ path: __dirname + "/../dist/celular" + (local ? "" : "-vivo") + ".png" });
    assert.deepEqual(errores, []);
    console.log(`Instalable. Cerrada y reabierta sin red: ${LECCIONES} lecciones, código y respuestas conservados, 0 errores.`);
  } finally { await ctx?.close(); servidor && servidor.kill(); rmSync(perfil, { recursive: true, force: true }); }
})().catch(e => { console.error(e); process.exit(1); });
