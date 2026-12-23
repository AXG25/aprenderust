# Macros y cómputo al compilar | 4 | Código que escribe código, y trabajo que se hace antes de ejecutar.

## macro-rules | macro_rules! | 9
Una macro recibe **código** y produce código, antes de que el compilador revise los tipos. Por eso `println!` puede aceptar cualquier cantidad de argumentos.

`macro_rules!` funciona como un `match` sobre sintaxis:

```rust
macro_rules! mayor {
    ($x:expr) => { $x };
    ($x:expr, $($resto:expr),+) => {{
        let a = $x;
        let b = mayor!($($resto),+);
        if a > b { a } else { b }
    }};
}

fn main() {
    println!("{}", mayor!(3, 9, 4));
    println!("{}", mayor!(1 + 1));
}
```
```salida
9
2
```

- `$x:expr` captura una expresión y la llama `$x`. Otros tipos de trozo: `ident` (un nombre), `ty` (un tipo), `literal`, `pat` (un patrón), `block` y `tt` (cualquier pieza suelta).
- `$( ... ),+` repite una o más veces, separado por comas. Con `*` es cero o más; con `?`, cero o una.
- Las reglas se prueban en orden.

Las llaves dobles `{{ }}` hacen falta porque las de afuera son de la macro y las de adentro crean un bloque.

Un clásico, `HashMap` literal:

```rust
macro_rules! mapa {
    ($($k:expr => $v:expr),* $(,)?) => {
        ::std::collections::HashMap::from([$(($k, $v)),*])
    };
}

fn main() {
    let m = mapa! {
        "ana" => 30,
        "beto" => 25,
    };
    println!("{} {}", m["ana"], m.len());
}
```
```salida
30 2
```

`$(,)?` acepta la coma final. Las rutas completas, con `::std`, evitan problemas si alguien tiene un módulo con el mismo nombre.

### Higiene
Una variable creada dentro de la macro no choca con las tuyas, aunque se llamen igual. En `mayor!`, la variable `a` es distinta de cualquier `a` tuya.

> Antes de escribir una macro pregúntate si una función genérica alcanza. Las macros se justifican con argumentos variables, sintaxis propia o para no repetir muchos `impl`. Con `cargo expand` ves el código que generan.

::: quiz ¿Qué captura `$t:ty`?
- [ ] Un texto
- [x] Un tipo, como `Vec<u8>`
- [ ] Cualquier expresión
> Lo usas para generar implementaciones: `impl MiTrait for $t { ... }`.
:::

::: huecos Implementa el trait para muchos tipos de una vez.
```rust
trait Bytes {
    const N: usize;
}

macro_rules! con_bytes {
    ($⟦(⟧$t:⟦ty⟧),*) => {
        $(impl Bytes for ⟦$t⟧ {
            const N: usize = size_of::<$t>();
        })⟦*⟧
    };
}

con_bytes!(u8, u16, u64);

fn main() {
    println!("{}", u8::N + u16::N + u64::N); // 11
}
```
> La librería estándar usa este patrón por todas partes para los tipos numéricos.
:::

::: reto Escribe la macro `suma_de!` que admite expresiones sueltas o con peso: `suma_de!(2, 3 => 10, 4)` vale 2 + 3×10 + 4.
```rust inicio nocompila
#[macro_export]
macro_rules! suma_de {
    () => { 0 };
    // agrega tus reglas
}
```
```rust solucion
#[macro_export]
macro_rules! suma_de {
    () => { 0 };
    ($x:expr => $peso:expr $(, $($resto:tt)*)?) => {
        $x * $peso + $crate::suma_de!($($($resto)*)?)
    };
    ($x:expr $(, $($resto:tt)*)?) => {
        $x + $crate::suma_de!($($($resto)*)?)
    };
}
```
```rust pruebas
#[test]
fn mezcla() {
    assert_eq!(suma_de!(), 0);
    assert_eq!(suma_de!(5), 5);
    assert_eq!(suma_de!(2, 3 => 10, 4), 36);
    assert_eq!(suma_de!(1 + 1 => 2, 1,), 5);
}
```
? La técnica se llama *tt muncher*: cada regla procesa el primer elemento y se llama a sí misma con el resto.
? Captura el resto con `$($resto:tt)*`.
? `$x:expr` queda agrupado: `1 + 1 => 2` se calcula como `(1 + 1) * 2`.
:::

## proc-macros | Macros procedurales | 9
`#[derive(Serialize)]`, `#[tokio::main]` y `sqlx::query!` son **macros procedurales**: funciones de Rust que el compilador ejecuta mientras compila. Reciben una lista de tokens y devuelven otra.

Hay tres clases:

- `#[derive(Algo)]` agrega código junto a un tipo.
- `#[atributo]` reemplaza lo que decora.
- `algo!(...)` se usa como una macro normal, con sintaxis libre.

Viven en su propio crate, con `proc-macro = true` en su `Cargo.toml`. Casi siempre se apoyan en `syn`, que convierte tokens en un árbol, y `quote`, que hace lo contrario.

Un `derive` completo que genera un método `campos()`:

```rust fragmento
use proc_macro::TokenStream;
use quote::quote;
use syn::{parse_macro_input, Data, DeriveInput, Error};

#[proc_macro_derive(Campos)]
pub fn derivar_campos(entrada: TokenStream) -> TokenStream {
    let tipo = parse_macro_input!(entrada as DeriveInput);
    let nombre = &tipo.ident;
    let (impl_g, ty_g, donde) = tipo.generics.split_for_impl();

    let Data::Struct(datos) = &tipo.data else {
        return Error::new_spanned(&tipo, "Campos solo funciona con structs")
            .to_compile_error()
            .into();
    };
    let campos = datos.fields.iter().filter_map(|c| c.ident.as_ref()).map(|i| i.to_string());

    quote! {
        impl #impl_g #nombre #ty_g #donde {
            pub fn campos() -> &'static [&'static str] {
                &[#(#campos),*]
            }
        }
    }
    .into()
}
```

Y del otro lado:

```rust fragmento
#[derive(Campos)]
struct Usuario {
    nombre: String,
    edad: u8,
}

// Usuario::campos() == ["nombre", "edad"]
```

- Dentro de `quote!`, `#algo` inserta una variable y `#( ... ),*` repite.
- `split_for_impl` hace que funcione con structs genéricos.
- Los errores se devuelven como `compile_error!` apuntando al lugar exacto. Un `panic!` ahí daría un mensaje inútil.

El costo es real: `syn` tarda en compilar y cada macro se ejecuta en cada compilación. Prueba los mensajes de error con el crate `trybuild`.

::: quiz ¿Qué recibe y qué devuelve una macro procedural?
- [ ] Recibe valores y devuelve valores
- [x] Recibe tokens y devuelve tokens
- [ ] Recibe tipos ya verificados y devuelve código binario
> Se ejecuta antes de la revisión de tipos. No puede preguntar «¿este campo implementa Clone?»; solo ve cómo está escrito.
:::

::: quiz Tu derive recibe un enum y solo sabe manejar structs. ¿Qué es lo correcto?
- [ ] Hacer `panic!`
- [ ] No generar nada
- [x] Devolver un `compile_error!` que señale el tipo
> Con `syn::Error::new_spanned(...)` el mensaje aparece subrayando el código de quien la usó.
:::

## const | const fn y const generics | 17
Una `const fn` puede ejecutarse **mientras se compila**. El resultado queda grabado en el programa:

```rust
const fn tabla_cuadrados<const N: usize>() -> [u32; N] {
    let mut t = [0; N];
    let mut i = 0;
    while i < N { // for todavía no se permite en const fn
        t[i] = (i * i) as u32;
        i += 1;
    }
    t
}

static CUADRADOS: [u32; 8] = tabla_cuadrados(); // ya calculada en el binario

fn main() {
    println!("{:?}", CUADRADOS);
}
```
```salida
[0, 1, 4, 9, 16, 25, 36, 49]
```

`const N: usize` es un **const generic**: un parámetro que no es un tipo sino un valor. Permite escribir código para arreglos de cualquier tamaño, y que el compilador revise que los tamaños encajen:

```rust
#[derive(Debug, PartialEq)]
struct Matriz<const F: usize, const C: usize>([[i32; C]; F]);

impl<const F: usize, const C: usize> Matriz<F, C> {
    // Solo compila si las columnas de una son las filas de la otra.
    fn por<const K: usize>(&self, o: &Matriz<C, K>) -> Matriz<F, K> {
        let mut r = [[0; K]; F];
        for (f, fila) in r.iter_mut().enumerate() {
            for (k, celda) in fila.iter_mut().enumerate() {
                *celda = (0..C).map(|c| self.0[f][c] * o.0[c][k]).sum();
            }
        }
        Matriz(r)
    }
}

fn main() {
    let a = Matriz([[1, 2, 3], [4, 5, 6]]); // 2×3
    let b = Matriz([[1], [0], [1]]);        // 3×1
    println!("{:?}", a.por(&b));            // 2×1
}
```
```salida
Matriz([[4], [10]])
```

Multiplicar una de 2×3 por otra de 2×3 no es un error al ejecutar: no compila.

### Revisar al compilar
Un `assert!` en un contexto constante detiene la **compilación**:

```rust error=E0080
struct Bufer<const N: usize>;

impl<const N: usize> Bufer<N> {
    const REVISION: () = assert!(N.is_power_of_two(), "N debe ser potencia de 2");

    fn nuevo() -> Self {
        const { Self::REVISION };
        Bufer
    }
}

fn main() {
    let _ = Bufer::<100>::nuevo();
}
```

`const { ... }` obliga a evaluar ese bloque al compilar.

::: quiz ¿Cuándo se calcula `static T: [u32; 8] = tabla_cuadrados();`?
- [ ] La primera vez que se usa
- [ ] Al iniciar el programa
- [x] Al compilar
> El arreglo ya terminado queda dentro del ejecutable. Para algo que solo se puede calcular al ejecutar, usa `LazyLock`.
:::

::: huecos Suma los elementos de un arreglo de cualquier tamaño.
```rust
fn sumar<⟦const N: usize⟧>(v: [i32; ⟦N⟧]) -> i32 {
    v.iter().sum()
}

⟦const⟧ fn cubo(n: u32) -> u32 {
    n * n * n
}

const LADO: u32 = cubo(3);

fn main() {
    println!("{} {LADO}", sumar([1, 2, 3])); // 6 27
}
```
> `N` se deduce del argumento, igual que un tipo genérico.
:::

::: reto Escribe `fnv1a`, una función de hash sencilla que se pueda ejecutar **al compilar**. Empieza en `0x811c9dc5`. Por cada byte: primero `^` con el byte y después multiplica por `0x01000193`, dando la vuelta si se pasa.
```rust inicio nocompila
pub fn fnv1a(texto: &str) -> u32 {
    todo!()
}
```
```rust solucion
pub const fn fnv1a(texto: &str) -> u32 {
    let bytes = texto.as_bytes();
    let mut h = 0x811c_9dc5_u32;
    let mut i = 0;
    while i < bytes.len() {
        h = (h ^ bytes[i] as u32).wrapping_mul(0x0100_0193);
        i += 1;
    }
    h
}
```
```rust pruebas
#[cfg(test)]
mod pruebas {
    use super::*;

    // Estas constantes obligan a calcularlo al compilar.
    const VACIO: u32 = fnv1a("");
    const FOOBAR: u32 = fnv1a("foobar");
    const INICIAR: u32 = fnv1a("iniciar");
    const PARAR: u32 = fnv1a("parar");

    #[test]
    fn valores_conocidos() {
        assert_eq!(VACIO, 0x811c9dc5);
        assert_eq!(fnv1a("a"), 0xe40c292c);
        assert_eq!(FOOBAR, 0xbf9cf968);
    }

    #[test]
    fn sirve_en_un_match() {
        let orden = |t: &str| match fnv1a(t) {
            INICIAR => 1,
            PARAR => 2,
            _ => 0,
        };
        assert_eq!((orden("iniciar"), orden("parar"), orden("nada")), (1, 2, 0));
    }
}
```
? Para usarla en una constante, la función tiene que ser `const fn`.
? `for` no está permitido ahí. Recorre `texto.as_bytes()` con `while` y un índice.
? Tampoco sirve `u32::from`. Convierte con `as u32` y multiplica con `wrapping_mul`.
:::
