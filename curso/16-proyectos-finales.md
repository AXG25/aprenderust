# Proyectos finales | 4 | Cinco programas completos que juntan todo lo anterior.

## proyecto-grep | Buscador de texto: mini grep | 40
Vas a construir una herramienta de terminal que busca un texto en archivos, como `grep`. Aquí se practica la forma de un programa real: lógica en `lib.rs`, entrada y salida en `main.rs`, errores claros y pruebas sin tocar el disco.

```consola
$ minigrep --ignorar-mayusculas sol poema.txt
3: El Sol se hunde en el mar
9: y un girasol lo mira
```

Un esqueleto para empezar en tu computador, con `cargo new minigrep`:

```rust nocorre
use std::io::{self, BufRead, BufReader, Write};
use std::{env, fs::File, process::ExitCode};

fn buscar(entrada: impl BufRead, patron: &str, mut salida: impl Write) -> io::Result<usize> {
    let mut n = 0;
    for (i, linea) in entrada.lines().enumerate() {
        let linea = linea?;
        if linea.contains(patron) {
            writeln!(salida, "{}: {linea}", i + 1)?;
            n += 1;
        }
    }
    Ok(n)
}

fn main() -> ExitCode {
    let args: Vec<String> = env::args().skip(1).collect();
    let [patron, ruta] = args.as_slice() else {
        eprintln!("uso: minigrep PATRON ARCHIVO");
        return ExitCode::from(2);
    };
    let r = File::open(ruta).and_then(|f| buscar(BufReader::new(f), patron, io::stdout().lock()));
    match r {
        Ok(0) => ExitCode::from(1), // convención de grep: 1 = sin resultados
        Ok(_) => ExitCode::SUCCESS,
        Err(e) => {
            eprintln!("minigrep: {ruta}: {e}");
            ExitCode::from(2)
        }
    }
}
```

Como `buscar` recibe `impl BufRead` e `impl Write`, puedes probarla con textos en memoria.

### Hazlo crecer
- Lee de la entrada estándar si no hay archivo, para usarlo con tuberías: `cat x | minigrep sol`.
- Agrega opciones con el crate `clap` y su `derive`: `-i`, `-n`, `-r`.
- Recorre carpetas con `walkdir` y reparte los archivos con `rayon`.
- Colorea las coincidencias solo si la salida es una terminal (`std::io::IsTerminal`).
- Usa `regex` en vez de `contains`.
- Compáralo con `ripgrep`, que está escrito en Rust. Su código es una gran lectura.

::: reto El corazón del buscador: `coincidencias` devuelve el número de línea (desde 1) y la línea. Con `ignorar` en `true`, no distingue mayúsculas.
```rust inicio
pub fn coincidencias<'t>(texto: &'t str, patron: &str, ignorar: bool) -> Vec<(usize, &'t str)> {
    todo!()
}
```
```rust solucion
pub fn coincidencias<'t>(texto: &'t str, patron: &str, ignorar: bool) -> Vec<(usize, &'t str)> {
    let buscado = if ignorar { patron.to_lowercase() } else { patron.to_string() };
    texto
        .lines()
        .enumerate()
        .filter(|(_, l)| {
            if ignorar { l.to_lowercase().contains(&buscado) } else { l.contains(&buscado) }
        })
        .map(|(i, l)| (i + 1, l))
        .collect()
}
```
```rust pruebas
const T: &str = "El Sol cae\nla luna sube\nun girasol";

#[test]
fn exacto() {
    assert_eq!(coincidencias(T, "sol", false), [(3, "un girasol")]);
}

#[test]
fn sin_mayusculas() {
    assert_eq!(coincidencias(T, "SOL", true), [(1, "El Sol cae"), (3, "un girasol")]);
}

#[test]
fn el_resultado_no_depende_del_patron() {
    let r = {
        let p = String::from("luna");
        coincidencias(T, &p, false)
    };
    assert_eq!(r.len(), 1);
}
```
? `texto.lines().enumerate()` te da el índice, que empieza en cero.
? Convierte el patrón a minúsculas una sola vez, fuera del ciclo.
? La firma solo marca `'t` en `texto`. Por eso el último test compila.
:::

## proyecto-kv | Base de datos clave-valor | 60
Construye un almacén que sobrevive a un corte de luz. El diseño se llama **Bitcask** y es sorprendentemente simple:

- Todo cambio se **agrega al final** de un archivo. Nunca se modifica lo ya escrito.
- En memoria hay un `HashMap` de clave a posición en el archivo.
- Leer es una búsqueda en el mapa y un salto en el disco.
- Al abrir, se recorre el archivo para rehacer el mapa.
- De vez en cuando se **compacta**: se copian solo los valores vigentes a un archivo nuevo.

El formato de cada registro:

```consola
┌──────────┬───────────┬───────────┬───────┬───────┐
│ crc  u32 │ clave u32 │ valor u32 │ clave │ valor │
└──────────┴───────────┴───────────┴───────┴───────┘
```

Un valor de largo `u32::MAX` marca un borrado. El `crc` detecta registros a medio escribir, que es justo lo que queda después de un corte.

### Etapas
- **1.** `set`, `get` y `del` con el mapa en memoria y el archivo como bitácora.
- **2.** Recuperación: al abrir, relee todo. Si el último registro está incompleto o su `crc` no coincide, corta el archivo ahí con `set_len`.
- **3.** Durabilidad: `sync_data()` después de escribir. Mide cuánto cuesta y ofrece agrupar varias escrituras.
- **4.** Compactación: escribe un archivo nuevo, sincronízalo y reemplázalo con `fs::rename`, que es atómico.
- **5.** Concurrencia: un escritor y muchos lectores, con `RwLock` o un archivo por segmento.
- **6.** Un servidor TCP con Tokio que hable un subconjunto del protocolo de Redis.

Para probar la etapa 2 de verdad, corta el archivo en **cada** byte posible y verifica que siempre abra con todo lo que estaba completo.

::: reto Escribe `leer_todo`: interpreta registros `[largo_clave u8][largo_valor u8][clave][valor]` y devuelve el mapa final junto con la cantidad de bytes válidos. Se detiene sin error en el primer registro incompleto. Un valor vacío borra la clave.
```rust inicio
use std::collections::HashMap;

pub fn leer_todo(datos: &[u8]) -> (HashMap<Vec<u8>, Vec<u8>>, usize) {
    todo!()
}
```
```rust solucion
use std::collections::HashMap;

fn registro(d: &[u8]) -> Option<(&[u8], &[u8], usize)> {
    let [lc, lv, resto @ ..] = d else { return None };
    let (lc, lv) = (usize::from(*lc), usize::from(*lv));
    let clave = resto.get(..lc)?;
    let valor = resto.get(lc..lc + lv)?;
    Some((clave, valor, 2 + lc + lv))
}

pub fn leer_todo(datos: &[u8]) -> (HashMap<Vec<u8>, Vec<u8>>, usize) {
    let mut mapa = HashMap::new();
    let mut pos = 0;
    while let Some((clave, valor, n)) = registro(&datos[pos..]) {
        if valor.is_empty() {
            mapa.remove(clave);
        } else {
            mapa.insert(clave.to_vec(), valor.to_vec());
        }
        pos += n;
    }
    (mapa, pos)
}
```
```rust pruebas
#[cfg(test)]
mod pruebas {
    use super::*;

    fn reg(k: &str, v: &str) -> Vec<u8> {
        let mut r = vec![k.len() as u8, v.len() as u8];
        r.extend(k.bytes().chain(v.bytes()));
        r
    }

    #[test]
    fn gana_el_ultimo_y_borra() {
        let d = [reg("a", "1"), reg("b", "2"), reg("a", "3"), reg("b", "")].concat();
        let (m, n) = leer_todo(&d);
        assert_eq!(n, d.len());
        assert_eq!(m.get(&b"a"[..]), Some(&b"3".to_vec()));
        assert_eq!(m.len(), 1);
    }

    #[test]
    fn cortado_en_cualquier_byte() {
        let a = reg("clave", "valor");
        let d = [a.clone(), reg("otra", "cosa")].concat();
        for corte in 0..d.len() {
            let (m, n) = leer_todo(&d[..corte]);
            let completos = usize::from(corte >= a.len());
            assert_eq!((m.len(), n), (completos, completos * a.len()), "corte {corte}");
        }
    }
}
```
? Separa el trabajo: una función que lee **un** registro y devuelve `Option<(clave, valor, bytes)>`.
? `slice.get(a..b)?` devuelve `None` si se sale, sin panic.
? Un patrón útil: `let [lc, lv, resto @ ..] = datos else { return None };`
:::

## proyecto-lenguaje | Tu propio lenguaje | 60
Un intérprete junta enums, `match`, recursión, errores con posición y rendimiento. Las piezas en orden:

- **Analizador léxico**: texto a tokens. `"2 + x"` → `[Num(2), Mas, Id("x")]`.
- **Analizador sintáctico**: tokens a árbol. La técnica de *Pratt* maneja precedencias en unas 40 líneas.
- **Evaluador**: recorre el árbol con un entorno de variables.
- **Compilador a bytecode**: el árbol se convierte en una lista plana de instrucciones.
- **Máquina virtual**: un ciclo que las ejecuta sobre una pila. Suele ser varias veces más rápida que recorrer el árbol.

Una máquina virtual mínima cabe en una pantalla:

```rust
#[derive(Clone, Copy)]
enum Op {
    Num(f64),
    Sumar,
    Mult,
    Duplicar,
}

#[derive(Debug)]
struct PilaVacia;

fn ejecutar(programa: &[Op]) -> Result<f64, PilaVacia> {
    let mut pila: Vec<f64> = Vec::with_capacity(16);
    let sacar = |p: &mut Vec<f64>| p.pop().ok_or(PilaVacia);
    for op in programa {
        let r = match *op {
            Op::Num(n) => n,
            Op::Sumar => sacar(&mut pila)? + sacar(&mut pila)?,
            Op::Mult => sacar(&mut pila)? * sacar(&mut pila)?,
            Op::Duplicar => *pila.last().ok_or(PilaVacia)?,
        };
        pila.push(r);
    }
    sacar(&mut pila)
}

fn main() {
    use Op::*;
    // (2 + 3) al cuadrado
    println!("{:?}", ejecutar(&[Num(2.0), Num(3.0), Sumar, Duplicar, Mult]));
    println!("{:?}", ejecutar(&[Sumar]));
}
```
```salida
Ok(25.0)
Err(PilaVacia)
```

### Hazlo crecer
- Variables, `si`, `mientras` y funciones con sus propios marcos.
- Errores que subrayen el código fuente, como los de Rust. Mira el crate `ariadne`.
- Un modo interactivo (REPL) con `rustyline`.
- `cargo fuzz` sobre el analizador: nunca debe entrar en panic, sin importar el texto.
- El libro *Crafting Interpreters* es gratis y se traduce muy bien a Rust.

::: reto Escribe `calcular`: evalúa expresiones con `+ - * /`, paréntesis, precedencia y signo negativo. Devuelve `None` ante cualquier error de sintaxis.
```rust inicio
pub fn calcular(texto: &str) -> Option<f64> {
    todo!()
}
```
```rust solucion
struct Lector<'a> {
    s: &'a [u8],
    i: usize,
}

impl Lector<'_> {
    fn ver(&mut self) -> Option<u8> {
        while self.s.get(self.i) == Some(&b' ') {
            self.i += 1;
        }
        self.s.get(self.i).copied()
    }

    // suma := producto (('+' | '-') producto)*
    fn suma(&mut self) -> Option<f64> {
        let mut v = self.producto()?;
        while let Some(op @ (b'+' | b'-')) = self.ver() {
            self.i += 1;
            let d = self.producto()?;
            v = if op == b'+' { v + d } else { v - d };
        }
        Some(v)
    }

    // producto := atomo (('*' | '/') atomo)*
    fn producto(&mut self) -> Option<f64> {
        let mut v = self.atomo()?;
        while let Some(op @ (b'*' | b'/')) = self.ver() {
            self.i += 1;
            let d = self.atomo()?;
            v = if op == b'*' { v * d } else { v / d };
        }
        Some(v)
    }

    // atomo := '-' atomo | '(' suma ')' | número
    fn atomo(&mut self) -> Option<f64> {
        match self.ver()? {
            b'-' => {
                self.i += 1;
                Some(-self.atomo()?)
            }
            b'(' => {
                self.i += 1;
                let v = self.suma()?;
                (self.ver()? == b')').then(|| self.i += 1)?;
                Some(v)
            }
            _ => {
                let resto = &self.s[self.i..];
                let n = resto.iter().take_while(|c| c.is_ascii_digit() || **c == b'.').count();
                self.i += n;
                std::str::from_utf8(&resto[..n]).ok()?.parse().ok()
            }
        }
    }
}

pub fn calcular(texto: &str) -> Option<f64> {
    let mut l = Lector { s: texto.as_bytes(), i: 0 };
    let v = l.suma()?;
    l.ver().is_none().then_some(v) // no debe sobrar nada
}
```
```rust pruebas
#[test]
fn precedencia() {
    assert_eq!(calcular("2 + 3 * 4"), Some(14.0));
    assert_eq!(calcular("(2 + 3) * 4"), Some(20.0));
    assert_eq!(calcular("10 - 4 - 3"), Some(3.0));
    assert_eq!(calcular("-(1.5 + 0.5) * -2"), Some(4.0));
}

#[test]
fn errores() {
    for malo in ["", "2 +", "(1", "1 2", "a", "1..2", "2)", "ñ"] {
        assert_eq!(calcular(malo), None, "{malo:?}");
    }
}
```
? Usa *descenso recursivo*: una función por nivel. `suma` llama a `producto`, que llama a `atomo`.
? `atomo` reconoce un número, un signo menos o un paréntesis, y dentro del paréntesis vuelve a llamar a `suma`.
? Al final revisa que no sobre texto. Si no, `"1 2"` daría 1.
:::

## proyecto-servidor | Servidor web desde cero | 60
Antes de usar un framework, construye uno pequeño. Primero con hilos y después con async, para sentir la diferencia.

```rust nocorre
use std::io::{BufRead, BufReader, Write};
use std::net::{TcpListener, TcpStream};
use std::sync::{mpsc, Arc, Mutex};
use std::{thread, time::Duration};

fn atender(mut c: TcpStream) -> std::io::Result<()> {
    c.set_read_timeout(Some(Duration::from_secs(5)))?; // un cliente lento no nos detiene
    let mut linea = String::new();
    BufReader::new(&c).read_line(&mut linea)?;
    let (estado, cuerpo) = match linea.split(' ').nth(1) {
        Some("/") => ("200 OK", "Hola desde Rust\n"),
        _ => ("404 Not Found", "No existe\n"),
    };
    write!(c, "HTTP/1.1 {estado}\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{cuerpo}", cuerpo.len())
}

fn main() -> std::io::Result<()> {
    let (tx, rx) = mpsc::sync_channel::<TcpStream>(64); // con límite
    let rx = Arc::new(Mutex::new(rx));
    for _ in 0..4 {
        let rx = Arc::clone(&rx);
        thread::spawn(move || loop {
            // La guardia se suelta al terminar esta línea, antes de atender.
            let Ok(c) = rx.lock().unwrap().recv() else { break };
            if let Err(e) = atender(c) {
                eprintln!("{e}");
            }
        });
    }
    for c in TcpListener::bind("127.0.0.1:8080")?.incoming() {
        tx.send(c?).unwrap();
    }
    Ok(())
}
```

### Etapas
- **1.** Corre lo de arriba y visita `http://127.0.0.1:8080`.
- **2.** Analiza la petición completa: método, ruta, cabeceras y cuerpo, con límites de tamaño.
- **3.** Un enrutador: `ruta("GET", "/usuarios/{id}", manejador)`.
- **4.** Apagado ordenado: deja de aceptar, termina lo pendiente y sale.
- **5.** Reescríbelo con Tokio y compara ambos con `oha` o `wrk` a 10 000 conexiones.
- **6.** Pásalo a `axum`, el framework más usado, con `sqlx` para la base de datos, `tracing` para los registros y `tower` para límites de tiempo.

Lo que hace que un servicio esté listo de verdad: pruebas que levantan el servidor en el puerto 0, límites en todo lo que llega de afuera, métricas y una imagen de contenedor pequeña con un binario estático (`x86_64-unknown-linux-musl`).

::: reto Escribe `enrutar`: compara una ruta con un patrón como `/usuarios/{id}/fotos/{n}` y devuelve los valores capturados en orden, o `None` si no coincide.
```rust inicio
pub fn enrutar<'r>(patron: &str, ruta: &'r str) -> Option<Vec<&'r str>> {
    todo!()
}
```
```rust solucion
pub fn enrutar<'r>(patron: &str, ruta: &'r str) -> Option<Vec<&'r str>> {
    let mut p = patron.split('/');
    let mut r = ruta.split('/');
    let mut valores = Vec::new();
    loop {
        match (p.next(), r.next()) {
            (None, None) => return Some(valores),
            (Some(a), Some(b)) if a.starts_with('{') && a.ends_with('}') => {
                if b.is_empty() {
                    return None;
                }
                valores.push(b);
            }
            (Some(a), Some(b)) if a == b => {}
            _ => return None,
        }
    }
}
```
```rust pruebas
#[test]
fn captura() {
    assert_eq!(enrutar("/usuarios/{id}/fotos/{n}", "/usuarios/7/fotos/2"), Some(vec!["7", "2"]));
    assert_eq!(enrutar("/", "/"), Some(vec![]));
}

#[test]
fn no_coincide() {
    assert_eq!(enrutar("/usuarios/{id}", "/usuarios"), None);
    assert_eq!(enrutar("/usuarios/{id}", "/usuarios/"), None);
    assert_eq!(enrutar("/usuarios/{id}", "/usuarios/7/x"), None);
    assert_eq!(enrutar("/a", "/b"), None);
}
```
? Separa ambos textos por `/` y recórrelos a la par.
? `zip` se detiene en el más corto y oculta que sobran partes. Haz `match (p.next(), r.next())` para verlo.
:::

## seguir | Seguir hasta el fondo | 20
Llegaste. Lo que queda no se aprende leyendo, se aprende construyendo y leyendo código de otros.

### Contribuye
El camino más rápido para mejorar es que alguien revise tu código. [This Week in Rust](https://this-week-in-rust.org) publica cada semana tareas para quien empieza. Las de `clippy` son muy buenas: aprendes el compilador por dentro escribiendo reglas pequeñas.

### Lee código excelente
- **ripgrep**: una aplicación de terminal impecable y rapidísima.
- **tokio**: el módulo `sync` está lleno de comentarios sobre orden de memoria.
- **hashbrown**: la tabla hash de la librería estándar, con SIMD y `unsafe` muy bien documentado.
- **serde**: diseño de traits en su máxima expresión.
- **axum**: cómo lograr una interfaz simple con tipos complejos.

### Libros y recursos
- [The Rust Reference](https://doc.rust-lang.org/reference/): las reglas exactas del lenguaje.
- [The Rustonomicon](https://doc.rust-lang.org/nomicon/): el libro oficial de `unsafe`.
- [Rust Atomics and Locks](https://marabos.nl/atomics/): concurrencia de bajo nivel, gratis en línea.
- *Rust for Rustaceans*, de Jon Gjengset: el paso de intermedio a avanzado. Su canal de YouTube escribe librerías completas en vivo.
- [Rust Performance Book](https://nnethercote.github.io/perf-book/): técnicas de optimización probadas en el propio compilador.

### Elige un rumbo
- **Servicios web**: axum, sqlx, tracing, OpenTelemetry.
- **Sistemas embebidos**: embassy, probe-rs, RTIC.
- **Juegos y gráficos**: Bevy, wgpu.
- **WebAssembly**: wasm-bindgen, Leptos, el modelo de componentes.
- **Datos**: Arrow, DataFusion, Polars.
- **El compilador**: la [guía de desarrollo de rustc](https://rustc-dev-guide.rust-lang.org) está abierta a todos.

> Si puedes explicarle a otra persona por qué `&mut T` es invariante, o por qué soltar un futuro lo cancela, ya sabes más que la mayoría de quienes usan Rust a diario.

::: quiz Encuentras un bloque `unsafe` sin comentario `// SAFETY:` en un crate del que dependes. ¿Qué es lo más útil?
- [ ] Dejar de usar Rust
- [x] Leerlo, probarlo con Miri y abrir un issue o un PR que documente o corrija la condición
- [ ] Copiar el crate a tu proyecto
> Así se construye la confianza en el ecosistema, y es una primera contribución excelente.
:::
