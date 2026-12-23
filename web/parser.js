// Convierte los .md de curso/ en datos. Lo usan la página (app.js) y las pruebas (probar.mjs).
// Formato: "# Módulo | nivel | descripción", "## id | título | minutos", bloques ``` y ejercicios ":::".

export const HUECO = /⟦(.*?)⟧/g; // ⟦respuesta⟧ o ⟦respuesta¦otra válida⟧

export function leerModulo(texto) {
  const lineas = texto.replace(/\r/g, "").split("\n");
  let i = 0;
  const campos = (l, n) => l.slice(n).split(" | ").map(s => s.trim());
  const [titulo, nivel, desc] = campos(lineas[i++], 2);
  const mod = { titulo, nivel: +nivel, desc, lecciones: [] };
  let lec;

  const cerca = () => {
    const [lang, ...attrs] = lineas[i++].slice(3).trim().split(" ");
    const src = [];
    while (lineas[i] !== "```") {
      if (i >= lineas.length) throw new Error(`Bloque sin cerrar en «${titulo}»`);
      src.push(lineas[i++]);
    }
    i++;
    return { t: "codigo", lang, attrs, src: src.join("\n") };
  };

  // Junta párrafos y bloques de código hasta que `fin` diga basta.
  const cuerpo = fin => {
    const out = [];
    while (i < lineas.length && !fin(lineas[i])) {
      if (lineas[i].startsWith("```")) {
        const c = cerca(), previo = out.at(-1);
        if (c.lang === "salida" && previo?.t === "codigo") previo.salida = c.src;
        else out.push(c);
      } else {
        const l = lineas[i++];
        if (out.at(-1)?.t === "md") out.at(-1).texto += "\n" + l;
        else if (l.trim()) out.push({ t: "md", texto: l });
      }
    }
    return out;
  };

  const ejercicio = () => {
    const [, tipo, enunciado] = lineas[i++].match(/^::: (\w+) (.*)$/);
    const ej = { t: "ej", tipo, enunciado, opciones: [], pistas: [], nota: "" };
    ej.bloques = cuerpo(l => /^(- \[|> |\? |:::)/.test(l));
    for (; lineas[i] !== ":::"; i++) {
      const l = lineas[i];
      if (l === undefined) throw new Error(`Ejercicio sin cerrar: ${enunciado}`);
      if (l.startsWith("- [")) ej.opciones.push({ ok: l[3] === "x", texto: l.slice(6) });
      else if (l.startsWith("> ")) ej.nota = l.slice(2);
      else if (l.startsWith("? ")) ej.pistas.push(l.slice(2));
      else if (l.trim()) throw new Error(`Línea inesperada en «${enunciado}»: ${l}`);
    }
    i++;
    return ej;
  };

  while (i < lineas.length) {
    if (lineas[i].startsWith("## ")) {
      const [id, t, min] = campos(lineas[i++], 3);
      mod.lecciones.push(lec = { id, titulo: t, min: +min, bloques: [] });
    } else if (lineas[i].startsWith("::: ")) lec.bloques.push(ejercicio());
    else if (lec) lec.bloques.push(...cuerpo(l => /^(## |::: )/.test(l)));
    else i++;
  }
  return mod;
}

// Compara código sin que importen los espacios que Rust ignora.
export const normal = s => s.trim().replace(/\s+/g, " ").replace(/ ?([^\p{L}\p{N}_ ]) ?/gu, "$1");
// El teclado del celular cambia las comillas rectas por curvas.
const rectas = s => s.replace(/[“”]/g, '"').replace(/[‘’]/g, "'");
export const huecoBien = (dado, valido) => valido.split("¦").some(v => normal(v) === normal(rectas(dado)));
export const salidaBien = (dada, buena) => {
  const f = s => rectas(s).split("\n").map(l => l.trimEnd()).join("\n").trim();
  return f(dada) === f(buena);
};

// Repaso espaciado: cada acierto a tiempo aleja el siguiente repaso, cada fallo lo trae a hoy.
const DIAS = [0, 1, 3, 7, 16, 35, 90];
export function agendar(prev, bien, ahora) {
  if (!bien) return { ok: !!prev?.ok, caja: 0, prox: ahora };
  if (prev && prev.prox > ahora) return { ...prev, ok: true };
  const caja = Math.min((prev?.caja ?? 0) + 1, DIAS.length - 1);
  return { ok: true, caja, prox: ahora + DIAS[caja] * 864e5 };
}
