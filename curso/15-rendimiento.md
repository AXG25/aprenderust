# Rendimiento | 4 | Medir primero, entender la memoria y saber qué optimiza el compilador por ti.

## medir | Medir antes de tocar | 9
Dos reglas antes de optimizar cualquier cosa:

- **Compila con `--release`.** La diferencia con el modo de desarrollo suele ser de 10 a 100 veces. La mayoría de los «Rust es lento» se resuelven aquí.
- **No adivines.** Un perfil te dice dónde se va el tiempo, y casi nunca es donde creías.

### Comparar dos versiones: criterion
```rust fragmento
use criterion::{criterion_group, criterion_main, Criterion};
use std::hint::black_box;

fn banco(c: &mut Criterion) {
    let datos: Vec<u64> = (0..10_000).collect();
    c.bench_function("suma", |b| b.iter(|| black_box(&datos).iter().sum::<u64>()));
}

criterion_group!(benches, banco);
criterion_main!(benches);
```

`black_box` impide que el compilador note que no usas el resultado y borre todo el trabajo. Criterion repite la medida, hace estadística y te dice si el cambio es real o ruido.

### Encontrar el punto caliente
```consola
cargo install samply
cargo build --profile profiling
samply record ./target/profiling/mi-programa   # abre un flamegraph en el navegador
```

```toml
[profile.profiling]
inherits = "release"
debug = true          # conserva los nombres de las funciones
```

### Ajustes del compilador
```toml
[profile.release]
lto = "fat"           # optimiza a través de todos los crates
codegen-units = 1     # menos paralelismo al compilar, mejor resultado
panic = "abort"       # sin código de recuperación, binario más pequeño
```

`RUSTFLAGS="-C target-cpu=native"` aprovecha las instrucciones de tu procesador, a cambio de que el ejecutable quizá no corra en otro más viejo.

> El orden que rinde: mejor algoritmo, luego menos asignaciones, luego mejor distribución en memoria y al final los ajustes finos.

::: quiz Tu programa en Rust va más lento que uno en Python. ¿Qué revisas primero?
- [ ] Si falta `unsafe`
- [x] Si lo compilaste con `--release`
- [ ] Si usas `Vec` en vez de arreglos
> Sin optimizar, las cadenas de iteradores y las abstracciones no se funden y todo es mucho más lento.
:::

::: quiz ¿Para qué sirve `black_box` en una medición?
- [ ] Para medir memoria
- [x] Para que el compilador no elimine un cálculo cuyo resultado nadie usa
- [ ] Para aislar el programa de otros procesos
> Sin eso podrías estar midiendo una función vacía.
:::

## asignaciones | Menos asignaciones | 18
Pedir memoria al montón cuesta decenas de nanosegundos. Dentro de un ciclo caliente, es lo primero que hay que quitar.

```rust
use std::fmt::Write;

// Una asignación (o más) por línea
fn lento(v: &[(&str, u32)]) -> String {
    let mut s = String::new();
    for (k, n) in v {
        s += &format!("{k}={n};");
    }
    s
}

// Una sola, al principio
fn mejor(v: &[(&str, u32)]) -> String {
    let mut s = String::with_capacity(v.len() * 16);
    for (k, n) in v {
        write!(s, "{k}={n};").unwrap(); // escribir en un String no falla
    }
    s
}

fn main() {
    let v = [("a", 1), ("b", 2)];
    println!("{} {}", mejor(&v), lento(&v) == mejor(&v));
}
```
```salida
a=1;b=2; true
```

Lo que más rinde:

- **Reutiliza el búfer.** Declara el `Vec` o el `String` fuera del ciclo y haz `clear()` en cada vuelta: conserva la capacidad.
- **`with_capacity`** cuando sepas el tamaño aproximado.
- **No hagas `collect` a mitad de camino** solo para volver a iterar.
- **Presta**: `&str` en lugar de `String`, y `Cow` si solo a veces cambia.
- **`std::mem::take(&mut x)`** saca un valor dejando el vacío en su lugar, sin clonar.
- **`Box<str>`, `Arc<str>`** para textos que no cambian; `smallvec` o `compact_str` para datos casi siempre pequeños.

Leer un archivo línea por línea, reutilizando:

```rust
use std::io::{self, BufRead};

fn contar_largas(mut r: impl BufRead) -> io::Result<usize> {
    let mut linea = String::new();
    let mut n = 0;
    while r.read_line(&mut linea)? > 0 {
        n += usize::from(linea.trim_end().len() > 3);
        linea.clear(); // conserva la memoria para la siguiente
    }
    Ok(n)
}

fn main() -> io::Result<()> {
    println!("{}", contar_largas(&b"sol\nmarea\nluna\n"[..])?);
    Ok(())
}
```
```salida
2
```

> Envuelve siempre archivos y conexiones en `BufReader` y `BufWriter`. Sin ellos, cada lectura pequeña es una llamada al sistema operativo. Con `println!` en un ciclo grande, usa `let mut o = io::stdout().lock();`.

::: quiz ¿Qué hace `linea.clear()`?
- [ ] Libera la memoria
- [x] Deja el largo en cero y conserva la memoria reservada
- [ ] Crea un `String` nuevo
> Por eso la siguiente lectura casi nunca necesita pedir memoria.
:::

::: huecos Saca los pendientes sin clonar y sin dejar el struct inválido.
```rust
#[derive(Default)]
struct Cola {
    pendientes: Vec<String>,
}

impl Cola {
    fn vaciar(⟦&mut self⟧) -> Vec<String> {
        std::mem::⟦take⟧(⟦&mut⟧ self.pendientes)
    }
}

fn main() {
    let mut c = Cola { pendientes: vec!["a".into()] };
    println!("{} {}", c.vaciar().len(), c.pendientes.len()); // 1 0
}
```
> `take` intercambia el valor por `Default::default()`. Un `Vec` vacío no reserva memoria, así que es prácticamente gratis.
:::

::: reto Escribe `escapar`, que prepara un texto para HTML: `<` pasa a `&lt;`, `>` a `&gt;` y `&` a `&amp;`. Si no hay nada que cambiar, presta el original sin pedir memoria. Si hay, la pide **una sola vez**. Las pruebas cuentan cada petición.
```rust inicio
use std::borrow::Cow;

pub fn escapar(texto: &str) -> Cow<'_, str> {
    todo!()
}
```
```rust solucion
use std::borrow::Cow;

fn cambio(b: u8) -> Option<&'static str> {
    match b {
        b'<' => Some("&lt;"),
        b'>' => Some("&gt;"),
        b'&' => Some("&amp;"),
        _ => None,
    }
}

pub fn escapar(texto: &str) -> Cow<'_, str> {
    // Primera pasada: el tamaño exacto. Segunda: escribir.
    let largo: usize = texto.bytes().map(|b| cambio(b).map_or(1, str::len)).sum();
    if largo == texto.len() {
        return Cow::Borrowed(texto);
    }
    let mut s = String::with_capacity(largo);
    let mut desde = 0;
    for (i, b) in texto.bytes().enumerate() {
        if let Some(nuevo) = cambio(b) {
            s.push_str(&texto[desde..i]);
            s.push_str(nuevo);
            desde = i + 1;
        }
    }
    s.push_str(&texto[desde..]);
    Cow::Owned(s)
}
```
```rust pruebas
#[cfg(test)]
mod pruebas {
    use super::*;
    use std::alloc::{GlobalAlloc, Layout, System};
    use std::cell::Cell;

    thread_local!(static PEDIDOS: Cell<usize> = const { Cell::new(0) });

    /// Usa el asignador del sistema y cuenta los pedidos de cada hilo.
    struct Contador;

    // SAFETY: todo el trabajo lo hace System; aquí solo se cuenta.
    unsafe impl GlobalAlloc for Contador {
        unsafe fn alloc(&self, l: Layout) -> *mut u8 {
            PEDIDOS.set(PEDIDOS.get() + 1);
            unsafe { System.alloc(l) }
        }
        unsafe fn dealloc(&self, p: *mut u8, l: Layout) {
            unsafe { System.dealloc(p, l) }
        }
    }

    #[global_allocator]
    static A: Contador = Contador;

    fn contar(texto: &str) -> (Cow<'_, str>, usize) {
        let antes = PEDIDOS.get();
        let r = escapar(texto);
        (r, PEDIDOS.get() - antes)
    }

    #[test]
    fn sin_cambios_no_pide_memoria() {
        assert_eq!(contar("mar, sol y ñame"), ("mar, sol y ñame".into(), 0));
        assert_eq!(contar(""), ("".into(), 0));
    }

    #[test]
    fn un_solo_pedido() {
        assert_eq!(contar("<b>año & mar</b>"), ("&lt;b&gt;año &amp; mar&lt;/b&gt;".into(), 1));
        let feo = "<&>".repeat(1000);
        let (r, pedidos) = contar(&feo);
        assert_eq!((r.len(), pedidos), (13_000, 1));
    }
}
```
? `Cow::Borrowed(texto)` presta y `Cow::Owned(s)` entrega uno nuevo.
? Haz dos pasadas: la primera calcula cuánto medirá el resultado y la segunda escribe en un `String::with_capacity(largo)`.
? Los tres símbolos ocupan un byte, así que puedes recorrer con `bytes()` y copiar los tramos intermedios enteros.
:::

## cache | La memoria caché manda | 17
Una lectura de la caché L1 tarda cerca de 1 ns. Ir a la memoria principal, cerca de 100. El procesador trae los datos en bloques de 64 bytes (*líneas*) y adivina los siguientes si los recorres en orden.

Por eso un `Vec` recorrido de corrido le gana a una lista enlazada o a un árbol, aunque hagan «las mismas operaciones».

### Arreglo de structs o struct de arreglos
```rust
// AoS: cada partícula junta. Bien si usas todos los campos a la vez.
#[allow(dead_code)]
struct Particula {
    x: f32,
    v: f32,
    nombre: [u8; 56],
}

// SoA: cada campo en su propio Vec. Bien si recorres pocos campos.
struct Particulas {
    x: Vec<f32>,
    v: Vec<f32>,
}

impl Particulas {
    fn avanzar(&mut self, dt: f32) {
        for (x, v) in self.x.iter_mut().zip(&self.v) {
            *x += v * dt;
        }
    }
}

fn main() {
    println!("{} bytes por partícula", size_of::<Particula>());
    let mut p = Particulas { x: vec![0.0, 1.0], v: vec![2.0, 4.0] };
    p.avanzar(0.5);
    println!("{:?}", p.x);
}
```
```salida
64 bytes por partícula
[1.0, 3.0]
```

En la primera forma, cada línea de caché trae 8 bytes útiles y 56 que no usas. En la segunda, los 64 son útiles, y además el compilador puede procesar varios a la vez con instrucciones **SIMD**.

### Compartir por accidente
Si dos hilos escriben en variables distintas que caen en la misma línea de caché, se la pelean sin parar. Es el *false sharing*. Se evita separándolas:

```rust
use std::sync::atomic::AtomicU64;

#[repr(align(64))]
struct Contador(#[allow(dead_code)] AtomicU64);

fn main() {
    println!("{}", size_of::<[Contador; 4]>());
}
```
```salida
256
```

`crossbeam_utils::CachePadded` hace esto con el tamaño correcto para cada procesador.

> Para elegir colección: `Vec` por defecto. Un `Vec` ordenado con `binary_search` le gana a un `HashMap` con pocos elementos. Si el hash pesa en tu perfil y las claves no vienen de extraños, cambia el hasher por el de `rustc-hash` o `ahash`.

::: quiz Tienes un millón de registros de 200 bytes y sumas un solo campo `f32` todo el tiempo. ¿Qué ayuda más?
- [ ] Meter cada registro en una `Box`
- [x] Guardar ese campo en su propio `Vec<f32>`
- [ ] Usar una lista enlazada
> Pasas de leer 200 MB a leer 4 MB, y en orden.
:::

::: quiz Dos hilos incrementan contadores distintos de un mismo `[AtomicU64; 2]` y juntos van más lento que uno solo. ¿Por qué?
- [ ] Los atómicos no funcionan en paralelo
- [x] Ambos contadores están en la misma línea de caché
- [ ] Falta un `Mutex`
> Cada escritura le quita la línea al otro núcleo. Sepáralos con `align(64)` o suma en variables locales y combina al final.
:::

::: reto Una cuadrícula guardada en **un solo** `Vec`, fila tras fila. `en` lee una celda, `poner` la cambia y dice si existía, y `fila` presta una fila completa sin copiarla. Cuidado con una columna que se sale: no debe caer en la fila siguiente.
```rust inicio
pub struct Cuadricula {
    ancho: usize,
    celdas: Vec<u8>,
}

impl Cuadricula {
    pub fn nueva(ancho: usize, alto: usize) -> Self {
        todo!()
    }

    pub fn en(&self, x: usize, y: usize) -> Option<u8> {
        todo!()
    }

    pub fn poner(&mut self, x: usize, y: usize, valor: u8) -> bool {
        todo!()
    }

    pub fn fila(&self, y: usize) -> Option<&[u8]> {
        todo!()
    }
}
```
```rust solucion
pub struct Cuadricula {
    ancho: usize,
    celdas: Vec<u8>,
}

impl Cuadricula {
    pub fn nueva(ancho: usize, alto: usize) -> Self {
        Cuadricula { ancho, celdas: vec![0; ancho * alto] }
    }

    fn indice(&self, x: usize, y: usize) -> Option<usize> {
        if x >= self.ancho {
            return None;
        }
        y.checked_mul(self.ancho)?.checked_add(x)
    }

    pub fn en(&self, x: usize, y: usize) -> Option<u8> {
        self.celdas.get(self.indice(x, y)?).copied()
    }

    pub fn poner(&mut self, x: usize, y: usize, valor: u8) -> bool {
        let celda = self.indice(x, y).and_then(|i| self.celdas.get_mut(i));
        celda.map(|c| *c = valor).is_some()
    }

    pub fn fila(&self, y: usize) -> Option<&[u8]> {
        let desde = self.indice(0, y)?;
        self.celdas.get(desde..desde.checked_add(self.ancho)?)
    }
}
```
```rust pruebas
#[test]
fn guarda_y_lee() {
    let mut c = Cuadricula::nueva(3, 2);
    assert!(c.poner(2, 0, 7) && c.poner(0, 1, 9));
    assert_eq!((c.en(2, 0), c.en(0, 1), c.en(1, 1)), (Some(7), Some(9), Some(0)));
    assert_eq!(c.fila(0), Some(&[0, 0, 7][..]));
    assert_eq!(c.fila(1), Some(&[9, 0, 0][..]));
}

#[test]
fn salirse_no_cae_en_otra_fila() {
    let mut c = Cuadricula::nueva(3, 2);
    assert!(!c.poner(3, 0, 5));
    assert_eq!(c.fila(1), Some(&[0, 0, 0][..]));
    assert_eq!((c.en(3, 0), c.en(0, 2), c.fila(2)), (None, None, None));
    assert_eq!(c.en(0, usize::MAX), None);
}
```
? La celda (x, y) está en `y * ancho + x`. Escríbelo una sola vez, en una función aparte.
? Revisar que el índice quepa en el `Vec` no alcanza: con `x` igual a `ancho`, cae en la fila siguiente.
? `checked_mul` y `checked_add` dan `None` si el número se pasa, y combinan bien con `?`.
:::

## costo-cero | Abstracciones sin costo | 9
Rust promete que lo que no usas no lo pagas, y que lo que usas no lo podrías escribir mejor a mano. Vale la pena saber cómo lo logra y dónde se rompe.

### Límites de los arreglos
`v[i]` revisa el índice en cada acceso. El compilador elimina esa revisión cuando puede demostrar que sobra. Ayúdalo:

```rust
// Revisa a[i] y b[i] en cada vuelta
pub fn punto_1(a: &[f32], b: &[f32]) -> f32 {
    let mut s = 0.0;
    for i in 0..a.len() {
        s += a[i] * b[i];
    }
    s
}

// Sin índices, sin revisiones
pub fn punto_2(a: &[f32], b: &[f32]) -> f32 {
    a.iter().zip(b).map(|(x, y)| x * y).sum()
}

// Una sola revisión al principio basta para todas las demás
pub fn cuatro(v: &[u32]) -> u32 {
    let v = &v[..4];
    v[0] + v[1] + v[2] + v[3]
}

fn main() {
    println!("{} {}", punto_1(&[1.0, 2.0], &[3.0, 4.0]), punto_2(&[1.0, 2.0], &[3.0, 4.0]));
    println!("{}", cuatro(&[1, 2, 3, 4, 5]));
}
```
```salida
11 11
10
```

Míralo tú: en [godbolt.org](https://godbolt.org) pegas la función, eliges Rust con `-C opt-level=3` y ves el ensamblador. Localmente existe `cargo asm`.

### Estático o dinámico
- **Monomorfizar** permite integrar la función en quien la llama (*inlining*), y eso habilita casi todas las demás optimizaciones. A cambio, el binario crece.
- **`dyn`** cuesta un salto indirecto. Lo caro no es el salto, es perder el *inlining*. Fuera de ciclos calientes no se nota.

Un truco para tener ambas cosas: capa genérica mínima por fuera y cuerpo concreto por dentro.

```rust
use std::path::Path;

pub fn extension(p: impl AsRef<Path>) -> Option<String> {
    fn interna(p: &Path) -> Option<String> { // se compila una sola vez
        Some(p.extension()?.to_str()?.to_lowercase())
    }
    interna(p.as_ref())
}

fn main() {
    println!("{:?} {:?}", extension("a.RS"), extension(String::from("b")));
}
```
```salida
Some("rs") None
```

La librería estándar lo hace en `fs::read` y muchas otras.

### Pistas al compilador
`#[inline]` permite integrar una función desde otro crate; las genéricas ya lo permiten. `#[cold]` marca caminos raros, como los de error. Úsalos solo después de medir.

::: quiz ¿Por qué `zip` suele ser más rápido que recorrer con `a[i] * b[i]`?
- [ ] Porque usa varios hilos
- [x] Porque el largo se decide una vez y no hay que revisar cada índice
- [ ] Porque evita copiar los datos
> Sin revisiones en medio, el ciclo también se puede vectorizar con mayor facilidad.
:::

::: quiz ¿Cuál es el costo principal de `dyn Trait` en un ciclo muy caliente?
- [ ] La asignación en el montón de cada llamada
- [x] Que el compilador no puede integrar la función en el ciclo
- [ ] Que bloquea un candado
> Una llamada a través de la vtable no asigna nada. Lo que se pierde son las optimizaciones que vienen después de integrar.
:::

## no-std | Sin sistema operativo: no_std | 19
Rust también corre en microcontroladores de 16 KB, en núcleos de sistemas operativos y dentro del navegador. La librería estándar está hecha de capas:

- **`core`**: tipos, traits, iteradores, `Option`, atómicos. No necesita nada.
- **`alloc`**: `Box`, `Vec`, `String`, `Arc`. Necesita alguien que administre memoria.
- **`std`**: archivos, red, hilos, reloj. Necesita un sistema operativo.

Con `#![no_std]` usas solo `core`:

```rust fragmento
#![no_std]
#![no_main]

use cortex_m_rt::entry;
use panic_halt as _; // qué hacer si hay un panic: detenerse

#[entry]
fn main() -> ! {
    let p = pac::Peripherals::take().unwrap();
    let gpio = p.GPIOA.split();
    let mut led = gpio.pa5.into_push_pull_output();
    loop {
        led.toggle();
        cortex_m::asm::delay(8_000_000);
    }
}
```

El tipo `!` significa que la función nunca regresa. Y `into_push_pull_output()` es el *typestate* que viste antes: un pin configurado como entrada no tiene el método `toggle`.

### Hacer tu librería compatible
Muchos crates funcionan con y sin `std`:

```rust
#![cfg_attr(not(feature = "std"), no_std)]

/// CRC-8 sin asignaciones: sirve en un servidor o en un sensor.
pub fn crc8(datos: &[u8]) -> u8 {
    datos.iter().fold(0, |crc, &b| {
        (0..8).fold(crc ^ b, |c, _| if c & 0x80 != 0 { (c << 1) ^ 0x07 } else { c << 1 })
    })
}
```

```toml
[features]
default = ["std"]
std = []
```

Para empezar con hardware: una **Raspberry Pi Pico** o una placa **ESP32**, el [Embedded Rust Book](https://docs.rust-embedded.org/book/), `probe-rs` para cargar y depurar, y `embassy`, que lleva `async` a los microcontroladores sin necesidad de un sistema operativo.

::: quiz Tu función usa `Vec`, pero no archivos ni hilos. ¿Qué necesita en un entorno `no_std`?
- [ ] Nada más que `core`
- [x] `extern crate alloc` y un asignador de memoria global
- [ ] Un sistema operativo pequeño
> `alloc` contiene las colecciones. Quien arma el programa final elige el asignador.
:::

::: quiz ¿Qué significa `fn main() -> !`?
- [ ] Que puede fallar
- [ ] Que no recibe argumentos
- [x] Que nunca termina
> En un microcontrolador no hay a dónde volver. `panic!`, `loop {}` y `process::exit` también tienen ese tipo.
:::

::: reto Una cola circular de tamaño fijo, usando solo `core`: la que tendría un sensor para guardar lecturas. `meter` devuelve el valor con `Err` si está llena, y `sacar` entrega el más antiguo. Al llegar al final del arreglo, sigue por el principio.
```rust inicio
pub struct Cola<T, const N: usize> {
    datos: [Option<T>; N],
    inicio: usize,
    largo: usize,
}

impl<T, const N: usize> Cola<T, N> {
    pub const fn nueva() -> Self {
        Cola { datos: [const { None }; N], inicio: 0, largo: 0 }
    }

    pub fn meter(&mut self, valor: T) -> Result<(), T> {
        todo!()
    }

    pub fn sacar(&mut self) -> Option<T> {
        todo!()
    }
}
```
```rust solucion
pub struct Cola<T, const N: usize> {
    datos: [Option<T>; N],
    inicio: usize,
    largo: usize,
}

impl<T, const N: usize> Cola<T, N> {
    pub const fn nueva() -> Self {
        Cola { datos: [const { None }; N], inicio: 0, largo: 0 }
    }

    pub fn meter(&mut self, valor: T) -> Result<(), T> {
        if self.largo == N {
            return Err(valor);
        }
        self.datos[(self.inicio + self.largo) % N] = Some(valor);
        self.largo += 1;
        Ok(())
    }

    pub fn sacar(&mut self) -> Option<T> {
        if self.largo == 0 {
            return None;
        }
        let valor = self.datos[self.inicio].take();
        self.inicio = (self.inicio + 1) % N;
        self.largo -= 1;
        valor
    }
}
```
```rust pruebas
#[test]
fn en_orden_y_con_limite() {
    let mut c: Cola<&str, 2> = Cola::nueva();
    assert_eq!((c.meter("a"), c.meter("b")), (Ok(()), Ok(())));
    assert_eq!(c.meter("c"), Err("c"));
    assert_eq!((c.sacar(), c.sacar(), c.sacar()), (Some("a"), Some("b"), None));
}

#[test]
fn da_la_vuelta() {
    let mut c: Cola<u32, 3> = Cola::nueva();
    for n in 0..100 {
        c.meter(n).unwrap();
        c.meter(n + 1000).unwrap();
        assert_eq!(c.sacar(), Some(n));
        assert_eq!(c.sacar(), Some(n + 1000));
    }
    assert_eq!(c.sacar(), None);
}

#[test]
fn casos_limite() {
    let mut nada: Cola<u8, 0> = Cola::nueva();
    assert_eq!((nada.meter(1), nada.sacar()), (Err(1), None));
    static _VACIA: Cola<u8, 4> = Cola::nueva(); // se crea al compilar
}
```
? El primer espacio libre está en `(inicio + largo) % N`.
? Revisa si está llena antes de calcular el resto. Con `N` igual a 0, `% N` es un panic.
? `take()` saca el valor del `Option` y deja `None` en su lugar.
:::
