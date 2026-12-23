# Proyectos de verdad | 3 | Organiza, prueba, documenta y diseña código que otros puedan usar.

## modulos | Módulos y visibilidad | 15
Cuando `main.rs` crece, lo divides en **módulos**. Todo es privado salvo que digas `pub`:

```rust
mod banco {
    pub struct Cuenta {
        saldo: i64, // privado: solo este módulo lo toca
    }

    impl Cuenta {
        pub fn nueva() -> Self {
            Cuenta { saldo: 0 }
        }

        pub fn depositar(&mut self, monto: u32) {
            self.saldo += i64::from(monto);
            registro::anotar(monto);
        }

        pub fn saldo(&self) -> i64 {
            self.saldo
        }
    }

    mod registro {
        pub fn anotar(monto: u32) {
            println!("+{monto}");
        }
    }
}

use banco::Cuenta;

fn main() {
    let mut c = Cuenta::nueva();
    c.depositar(20);
    println!("{}", c.saldo());
}
```
```salida
+20
20
```

Como `saldo` es privado, fuera de `banco` nadie puede escribir `c.saldo = 1_000_000`. Las reglas del negocio viven en un solo lugar.

### De módulos a archivos
Si escribes `mod banco;` sin llaves, Rust busca `src/banco.rs`. Los submódulos de `banco` van en la carpeta `src/banco/`:

```consola
src/
├── main.rs          mod banco;
├── banco.rs         mod registro;
└── banco/
    └── registro.rs
```

Las rutas se escriben así:

- `crate::banco::Cuenta` empieza en la raíz del proyecto.
- `super::algo` sube un nivel.
- `pub(crate)` significa visible en todo el proyecto y no fuera de él.
- `pub use banco::Cuenta;` vuelve a publicar un nombre para que tus usuarios no tengan que conocer tu organización interna.

Un **crate** es la unidad que compila Rust: un programa (`main.rs`) o una librería (`lib.rs`). Es buena costumbre poner la lógica en `lib.rs` y dejar `main.rs` pequeño, porque así puedes probarla.

::: quiz Quieres que una función se use en todo tu proyecto y no aparezca en la librería publicada.
- [ ] `pub fn`
- [x] `pub(crate) fn`
- [ ] `fn` a secas
> `fn` a secas solo se ve en su módulo y en los que estén dentro de él.
:::

::: huecos Completa las rutas.
```rust
mod mar {
    ⟦pub¦pub(crate)⟧ mod fauna {
        pub fn cangrejo() -> &'static str {
            ⟦super¦crate::mar⟧::nombre()
        }
    }

    fn nombre() -> &'static str {
        "Ferris"
    }
}

⟦use⟧ mar::fauna::cangrejo;

fn main() {
    println!("{}", cangrejo()); // Ferris
}
```
> Un módulo hijo puede usar lo privado de su padre. Al revés no.
:::

::: reto Crea el módulo `termostato` con un tipo `Termostato` cuyo campo sea **privado**. `nuevo()` empieza en 20 grados, `subir` y `bajar` cambian de a uno sin salirse de 10 a 30, y `grados` lo consulta.
```rust inicio nocompila
pub mod termostato {
    // tu struct y su impl
}
```
```rust solucion
pub mod termostato {
    pub struct Termostato {
        grados: i32, // sin pub: solo este módulo lo cambia
    }

    impl Termostato {
        pub fn nuevo() -> Self {
            Termostato { grados: 20 }
        }

        pub fn subir(&mut self) {
            self.grados = (self.grados + 1).min(30);
        }

        pub fn bajar(&mut self) {
            self.grados = (self.grados - 1).max(10);
        }

        pub fn grados(&self) -> i32 {
            self.grados
        }
    }
}
```
```rust pruebas
use termostato::Termostato;

#[test]
fn sube_y_baja() {
    let mut t = Termostato::nuevo();
    t.subir();
    t.subir();
    t.bajar();
    assert_eq!(t.grados(), 21);
}

#[test]
fn respeta_los_topes() {
    let mut t = Termostato::nuevo();
    for _ in 0..50 {
        t.subir();
    }
    assert_eq!(t.grados(), 30);
    for _ in 0..50 {
        t.bajar();
    }
    assert_eq!(t.grados(), 10);
}
```
? El struct y sus métodos llevan `pub`. El campo no.
? Un método y un campo pueden llamarse igual: `self.grados` es el campo y `t.grados()` el método.
? `(self.grados + 1).min(30)` sube sin pasar de 30.
:::

## cargo-fondo | Cargo a fondo | 8
`Cargo.toml` describe tu proyecto:

```toml
[package]
name = "tienda"
version = "0.1.0"
edition = "2024"

[dependencies]
serde = { version = "1", features = ["derive"] }
tokio = { version = "1", features = ["full"], optional = true }

[dev-dependencies]          # solo para pruebas y ejemplos
proptest = "1"

[features]                  # partes que se activan a pedido
default = []
servidor = ["dep:tokio"]

[profile.release]
lto = true                  # optimiza entre crates, compila más lento
codegen-units = 1
```

Las librerías vienen de [crates.io](https://crates.io) y su documentación está en [docs.rs](https://docs.rs). Agregas una con `cargo add serde --features derive`.

- `"1"` significa «1.x compatible»: desde 1.0.0 y antes de 2.0.0.
- En versiones `0.x`, el segundo número cuenta como mayor: `"0.4"` no aceptará 0.5.
- `Cargo.lock` anota la versión exacta usada. Súbelo al repositorio.

### Workspaces
Varios crates en un mismo repositorio comparten compilación y versiones:

```toml
[workspace]
members = ["nucleo", "cli", "servidor"]
resolver = "3"

[workspace.dependencies]
serde = "1"                 # cada miembro usa serde.workspace = true
```

### Herramientas que se usan a diario
```consola
cargo fmt                 # formato estándar, sin discusiones
cargo clippy              # cientos de consejos; léelos, enseñan mucho
cargo doc --open          # documentación de tu proyecto y sus dependencias
cargo tree                # de dónde sale cada dependencia
cargo update              # sube versiones dentro de lo permitido
cargo add / cargo remove
```

> Corre `cargo clippy` desde tu primer proyecto. Es como tener a alguien con experiencia revisando cada línea.

::: quiz Tienes `rand = "0.8"` y sale la versión 0.9. ¿Qué hace `cargo update`?
- [ ] Sube a 0.9
- [x] Se queda en la última 0.8.x
- [ ] Da error
> En versiones 0.x, cambiar el segundo número se considera incompatible.
:::

::: quiz ¿Qué hace `optional = true` junto con una *feature*?
- [ ] Instala la dependencia si hay internet
- [x] Solo la compila cuando alguien activa esa feature
- [ ] La incluye únicamente en pruebas
> Así, quien no necesita el servidor no paga el tiempo de compilar `tokio`.
:::

## pruebas | Pruebas y documentación | 19
Las pruebas vienen incluidas. Se escriben junto al código y corren con `cargo test`:

```rust
/// Divide y redondea hacia arriba.
///
/// # Panics
/// Si `b` es cero.
///
/// ```
/// assert_eq!(techo(7, 2), 4);
/// ```
pub fn techo(a: u32, b: u32) -> u32 {
    a.div_ceil(b)
}

#[cfg(test)]
mod pruebas {
    use super::*;

    #[test]
    fn redondea_arriba() {
        assert_eq!(techo(7, 2), 4);
        assert_eq!(techo(8, 2), 4, "exacto no debe subir");
    }

    #[test]
    #[should_panic]
    fn cero_no_vale() {
        techo(1, 0);
    }

    #[test]
    fn con_result() -> Result<(), std::num::ParseIntError> {
        let n: u32 = "9".parse()?;
        assert_eq!(techo(n, 5), 2);
        Ok(())
    }
}
```

- `#[cfg(test)]` hace que ese módulo solo exista al probar.
- Los comentarios `///` son **documentación** en Markdown. Sus ejemplos también se ejecutan con `cargo test`, así que nunca quedan desactualizados.
- Los archivos en `tests/` son **pruebas de integración**: usan tu librería desde afuera, como lo haría un cliente.

```consola
cargo test                    # todas
cargo test redondea           # las que contienen ese texto
cargo test -- --nocapture     # muestra los println!
```

### Pruebas de propiedades
En vez de ejemplos sueltos, describes una regla que siempre debe cumplirse y la herramienta busca un caso que la rompa. Con `proptest`:

```rust fragmento
proptest! {
    #[test]
    fn invertir_dos_veces_es_igual(v: Vec<i32>) {
        let mut w = v.clone();
        w.reverse();
        w.reverse();
        prop_assert_eq!(v, w);
    }
}
```

Para código que recibe datos de afuera, `cargo fuzz` va más lejos: genera millones de entradas raras buscando un panic.

> Haz las cosas fáciles de probar: separa la lógica pura de la que lee archivos o la red. Una función que recibe `impl Read` se prueba con `&b"texto"[..]`, sin tocar el disco.

::: quiz ¿Por qué los ejemplos en `///` se ejecutan con `cargo test`?
- [x] Para garantizar que la documentación siga siendo cierta
- [ ] Porque son más rápidos que las pruebas normales
- [ ] Para medir el rendimiento
> Si cambias la función y olvidas el ejemplo, la prueba falla.
:::

::: huecos Completa el módulo de pruebas.
```rust
fn triple(n: i32) -> i32 {
    n * 3
}

⟦#[cfg(test)]⟧
mod pruebas {
    use ⟦super::*¦super::triple⟧;

    ⟦#[test]⟧
    fn multiplica() {
        ⟦assert_eq!⟧(triple(4), 12);
    }
}
```
> `super::*` trae todo lo del módulo de arriba, incluso lo privado. Por eso las pruebas unitarias pueden revisar detalles internos.
:::

::: reto `comprimir` pasa la prueba del ejemplo, pero tiene un error que solo aparece con ciertos textos. Escribe `descomprimir` y deja que la prueba de ida y vuelta lo encuentre. Corrígelo sin cambiar el `u8`.
```rust inicio
/// "aaab" se guarda como [('a', 3), ('b', 1)]
pub fn comprimir(texto: &str) -> Vec<(char, u8)> {
    let mut grupos: Vec<(char, u8)> = vec![];
    for c in texto.chars() {
        match grupos.last_mut() {
            Some((otra, n)) if *otra == c => *n += 1,
            _ => grupos.push((c, 1)),
        }
    }
    grupos
}

pub fn descomprimir(grupos: &[(char, u8)]) -> String {
    todo!()
}
```
```rust solucion
/// "aaab" se guarda como [('a', 3), ('b', 1)]
pub fn comprimir(texto: &str) -> Vec<(char, u8)> {
    let mut grupos: Vec<(char, u8)> = vec![];
    for c in texto.chars() {
        match grupos.last_mut() {
            // Un grupo lleno no puede crecer más: sigue uno nuevo.
            Some((otra, n)) if *otra == c && *n < u8::MAX => *n += 1,
            _ => grupos.push((c, 1)),
        }
    }
    grupos
}

pub fn descomprimir(grupos: &[(char, u8)]) -> String {
    grupos.iter().flat_map(|&(c, n)| std::iter::repeat_n(c, n.into())).collect()
}
```
```rust pruebas
#[test]
fn ejemplo() {
    assert_eq!(comprimir("aaab"), [('a', 3), ('b', 1)]);
    assert_eq!(descomprimir(&[('a', 3), ('b', 1)]), "aaab");
}

// Una prueba de propiedades hecha a mano: 200 textos inventados.
#[test]
fn ida_y_vuelta() {
    let mut azar: u64 = 1;
    for _ in 0..200 {
        let mut texto = String::new();
        for _ in 0..4 {
            azar = azar * 75 % 65537;
            let letra = ['a', 'b', 'ñ'][azar as usize % 3];
            texto.extend(std::iter::repeat_n(letra, azar as usize % 300));
        }
        assert_eq!(descomprimir(&comprimir(&texto)), texto);
    }
}
```
? Escribe primero `descomprimir`: por cada grupo, repite la letra `n` veces.
? Lee el panic de la prueba: `attempt to add with overflow`. ¿Cuánto es lo máximo que guarda un `u8`?
? Cuando un grupo llega a 255, la siguiente letra igual debe empezar otro grupo.
:::

## disenar-api | Diseñar con tipos | 10
La marca de un buen programa en Rust es que usarlo mal **no compila**. Tres patrones para lograrlo.

### Newtype
Un tipo nuevo alrededor de otro, con una puerta de entrada que valida:

```rust
#[derive(Debug, Clone, PartialEq)]
pub struct Correo(String);

impl Correo {
    pub fn nuevo(texto: &str) -> Result<Self, String> {
        match texto.split_once('@') {
            Some((u, d)) if !u.is_empty() && d.contains('.') => Ok(Self(texto.to_lowercase())),
            _ => Err(format!("«{texto}» no parece un correo")),
        }
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }
}

fn enviar(a: &Correo) {
    println!("enviado a {}", a.as_str());
}

fn main() {
    enviar(&Correo::nuevo("Ana@Mar.co").unwrap());
    println!("{:?}", Correo::nuevo("ana"));
}
```
```salida
enviado a ana@mar.co
Err("«ana» no parece un correo")
```

Validas **una vez**, en la entrada. Si tienes un `Correo`, ya es válido: ninguna otra función necesita volver a revisar. La idea se conoce como *parse, don't validate*.

### Builder
Para tipos con muchas opciones:

```rust
#[derive(Debug, Default)]
struct Peticion {
    url: String,
    reintentos: u32,
    seguro: bool,
}

impl Peticion {
    fn a(url: impl Into<String>) -> Self {
        Self { url: url.into(), ..Default::default() }
    }
    fn reintentos(mut self, n: u32) -> Self {
        self.reintentos = n;
        self
    }
    fn seguro(mut self) -> Self {
        self.seguro = true;
        self
    }
}

fn main() {
    println!("{:?}", Peticion::a("/api").reintentos(3).seguro());
}
```
```salida
Peticion { url: "/api", reintentos: 3, seguro: true }
```

### Typestate
El estado se vuelve parte del tipo, así que las operaciones fuera de orden no existen:

```rust error=E0599
use std::marker::PhantomData;

struct Cerrada;
struct Abierta;

struct Puerta<Estado> {
    _estado: PhantomData<Estado>,
}

impl Puerta<Cerrada> {
    fn nueva() -> Self {
        Puerta { _estado: PhantomData }
    }
    fn abrir(self) -> Puerta<Abierta> {
        Puerta { _estado: PhantomData }
    }
}

impl Puerta<Abierta> {
    fn cruzar(&self) {
        println!("pasaste");
    }
}

fn main() {
    let p = Puerta::nueva();
    p.abrir().cruzar(); // bien
    Puerta::nueva().cruzar(); // no existe cruzar() en una puerta cerrada
}
```

`PhantomData` ocupa cero bytes: todo esto desaparece al compilar.

::: quiz ¿Qué ganas con el tipo `Correo` frente a usar `String` en todas partes?
- [ ] Ocupa menos memoria
- [x] Cualquier función que reciba un `Correo` sabe que ya fue validado
- [ ] Se puede imprimir más fácil
> La validación queda registrada en el tipo, y el compilador no deja pasar un `String` cualquiera.
:::

::: reto Diseña `Porcentaje`, que solo admite de 0 a 100. `nuevo` devuelve `Option`, `de` aplica el porcentaje a un monto (redondeando hacia abajo) y `complemento` devuelve lo que falta para 100.
```rust inicio
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Porcentaje(u8);

impl Porcentaje {
    pub fn nuevo(n: u8) -> Option<Self> {
        todo!()
    }

    pub fn de(self, monto: u64) -> u64 {
        todo!()
    }

    pub fn complemento(self) -> Self {
        todo!()
    }
}
```
```rust solucion
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Porcentaje(u8);

impl Porcentaje {
    pub fn nuevo(n: u8) -> Option<Self> {
        (n <= 100).then_some(Self(n))
    }

    pub fn de(self, monto: u64) -> u64 {
        // u128 evita desbordar con montos enormes
        (u128::from(monto) * u128::from(self.0) / 100) as u64
    }

    pub fn complemento(self) -> Self {
        Self(100 - self.0)
    }
}
```
```rust pruebas
#[test]
fn rango() {
    assert!(Porcentaje::nuevo(100).is_some());
    assert!(Porcentaje::nuevo(101).is_none());
}

#[test]
fn aplica() {
    let p = Porcentaje::nuevo(19).unwrap();
    assert_eq!(p.de(1050), 199);
    assert_eq!(p.complemento(), Porcentaje::nuevo(81).unwrap());
}

#[test]
fn no_desborda() {
    assert_eq!(Porcentaje::nuevo(100).unwrap().de(u64::MAX), u64::MAX);
}
```
? `(n <= 100).then_some(Self(n))` devuelve `Some` solo si se cumple.
? `monto * 19` puede no caber en un `u64`. Haz la cuenta en `u128` y convierte al final.
? `100 - self.0` nunca es negativo, porque el constructor ya garantizó el rango.
:::
