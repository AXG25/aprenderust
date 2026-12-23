# Aprende Rust

Curso de Rust en español, desde cero hasta nivel avanzado: 92 lecciones y 226 ejercicios.
Se instala en el celular y funciona sin internet: https://aprenderust.axg25.com

## Carpetas

| Carpeta | Qué tiene |
|---|---|
| `curso/` | Las lecciones, un archivo por módulo |
| `web/` | La página: `index.html`, `app.js` y `parser.js`, que lee las lecciones. También el video de presentación |
| `web/pwa/` | Lo que la hace instalable y sin conexión: service worker, manifiesto e íconos |
| `scripts/` | Armar y probar |
| `crates/` | Proyecto de cargo para los ejemplos que usan librerías |

## Cambiar algo

```sh
node scripts/probar.mjs       # compila y corre todo el código del curso (necesita Rust)
node scripts/empacar.mjs      # arma dist/: la app, el curso en un solo HTML, practica.zip y la copia para el artifact
node scripts/probar-app.cjs   # la prueba como en un celular y sin red (necesita Playwright)
```

La primera vez, corre `cargo build` dentro de `crates/`.

## Publicar

EasyPanel la construye desde la rama `main` con el `Dockerfile`: proyecto `aprenderust`, servicio `web`.
Después de subir un cambio, toca **Deploy** en ese servicio.

El progreso se guarda en cada celular, atado a la dirección. Si la dirección cambia, se empieza de cero.
