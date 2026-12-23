# Primeros pasos | 1 | Qué es un programa, cómo guardar datos y cómo mostrarlos.

## hola-mundo | Tu primer programa | 6
Un **programa** es una lista de instrucciones que el computador sigue en orden. Tú las escribes en un archivo de texto, el **código fuente**, usando un lenguaje como Rust.

El procesador no entiende Rust. Entiende números. El **compilador**, que se llama `rustc`, lee tu código, revisa que tenga sentido y lo traduce a un archivo que el procesador sí puede ejecutar.

```rust
fn main() {
    println!("Hola, mundo");
}
```
```salida
Hola, mundo
```

Pieza por pieza:

- `fn main()` declara una **función** llamada `main`. Todo programa ejecutable en Rust empieza ahí.
- Las llaves `{ }` encierran lo que hace la función.
- `println!` muestra una línea de texto en pantalla. El signo `!` indica que es una *macro*, una herramienta que escribe código por ti. Por ahora úsala sin preocuparte del signo.
- El texto va entre comillas dobles y la instrucción termina con punto y coma.

Las líneas que empiezan con `//` son **comentarios**: notas para personas que el compilador ignora.

> Presiona «Ejecutar en Playground» en cualquier ejemplo. Se abre el compilador oficial de Rust en tu navegador con el código listo: solo dale a Run. Cambia algo, rómpelo y mira qué pasa.

::: quiz ¿Qué hace el compilador?
- [ ] Ejecuta tu código línea por línea mientras lo lees
- [x] Revisa tu código y lo traduce a algo que el procesador puede ejecutar
- [ ] Corrige automáticamente los errores de tu programa
> Rust es un lenguaje compilado: primero se traduce todo y después se ejecuta. Si el compilador encuentra un problema, no hay programa que ejecutar, y eso te ahorra muchos errores en producción.
:::

::: salida ¿Qué imprime este programa? Escríbelo tal cual.
```rust
fn main() {
    println!("uno");
    // println!("dos");
    println!("tres");
}
```
```salida
uno
tres
```
> La segunda instrucción está comentada, así que el compilador la ignora.
:::

::: huecos Completa el programa para que salude.
```rust
fn ⟦main⟧() {
    ⟦println!⟧("Hola, Rust")⟦;⟧
}
```
> `main` es el punto de entrada, `println!` lleva signo de exclamación porque es una macro y cada instrucción cierra con punto y coma.
:::

## variables | Variables y mutabilidad | 8
Una **variable** es un nombre para un dato. Se crea con `let`:

```rust
fn main() {
    let edad = 30;
    println!("Tengo {edad} años");
}
```
```salida
Tengo 30 años
```

Dentro del texto, `{edad}` se reemplaza por el valor de la variable.

En Rust las variables son **inmutables** por defecto: una vez les das un valor, no cambia. Si lo intentas, el programa no compila:

```rust error=E0384
fn main() {
    let puntos = 10;
    puntos = 20;
    println!("{puntos}");
}
```

Parece una molestia, pero es una promesa muy útil: si lees `let puntos = 10`, sabes que seguirá valiendo 10 más abajo. Cuando de verdad necesites cambiarla, lo dices con `mut`:

```rust
fn main() {
    let mut puntos = 10;
    puntos = puntos + 5;
    puntos += 1; // forma corta de puntos = puntos + 1
    println!("{puntos}");
}
```
```salida
16
```

### Volver a declarar un nombre
Puedes usar `let` otra vez con el mismo nombre. Es una variable nueva que **tapa** a la anterior (en inglés, *shadowing*), y hasta puede tener otro tipo de dato:

```rust
fn main() {
    let espacios = "   ";
    let espacios = espacios.len();
    println!("{espacios}");
}
```
```salida
3
```

Para valores fijos que se conocen antes de ejecutar existe `const`. Se escribe en mayúsculas y siempre lleva su tipo: `const MAXIMO: u32 = 100;`.

::: quiz ¿Por qué no compila `let x = 1; x = 2;`?
- [x] Porque `x` es inmutable: faltó `mut`
- [ ] Porque `x` debe ir en mayúsculas
- [ ] Porque los números no se pueden reasignar en Rust
> El arreglo es `let mut x = 1;`. El compilador incluso te lo sugiere en el mensaje de error.
:::

::: salida ¿Qué imprime?
```rust
fn main() {
    let x = 5;
    let x = x * 2;
    {
        let x = 100;
        println!("{x}");
    }
    println!("{x}");
}
```
```salida
100
10
```
> El `x` de adentro vive solo dentro de sus llaves. Al salir vuelve a verse el `x` de afuera, que vale 10. Ninguna variable cambió: hay tres distintas.
:::

::: huecos Haz que el contador pueda cambiar.
```rust
fn main() {
    let ⟦mut⟧ contador = 0;
    contador ⟦+=⟧ 1;
    println!("{contador}"); // imprime 1
}
```
> `mut` autoriza el cambio y `+=` suma y guarda en un solo paso.
:::

## tipos-basicos | Números, texto y verdadero o falso | 9
Cada dato tiene un **tipo**, que dice qué es y qué se puede hacer con él. Rust suele deducirlo, pero puedes escribirlo tú con dos puntos:

```rust
fn main() {
    let vidas: i32 = 3;          // entero, puede ser negativo
    let poblacion: u64 = 8_000;  // entero sin signo, nunca negativo
    let precio: f64 = 19.99;     // número con decimales
    let activo: bool = true;     // verdadero o falso
    let inicial: char = 'R';     // un solo carácter, comillas simples
    let nombre: &str = "Ferris"; // texto, comillas dobles
    println!("{vidas} {poblacion} {precio} {activo} {inicial} {nombre}");
}
```
```salida
3 8000 19.99 true R Ferris
```

El número del tipo son los **bits** que ocupa. Un `u8` guarda de 0 a 255; un `i8`, de -128 a 127. Si no dices nada, Rust usa `i32` para enteros y `f64` para decimales. Para contar elementos y posiciones se usa `usize`.

### Los tipos no se mezclan solos
Rust no convierte números a escondidas. Sumar un `i32` y un `f64` es un error; conviertes tú con `as`:

```rust
fn main() {
    let cantidad = 3;
    let precio = 2.5;
    let total = cantidad as f64 * precio;
    println!("{total}");
    println!("{}", 7 / 2);   // división entera: descarta los decimales
    println!("{}", 7 % 2);   // resto de la división
    println!("{}", 7.0 / 2.0);
}
```
```salida
7.5
3
1
3.5
```

> Cuidado: `as` recorta sin avisar. `300 as u8` da 44. Cuando el número puede no caber, usa `u8::try_from(300)`, que te avisa. Lo verás en la lección de errores.

Si una suma se sale del rango de su tipo, en modo de desarrollo el programa se detiene con un error (*panic*). En modo optimizado da la vuelta al otro extremo. Si quieres un comportamiento concreto, pídelo: `checked_add`, `wrapping_add` o `saturating_add`.

::: quiz ¿Qué tipo usarías para la edad de una persona, que nunca es negativa ni pasa de 255?
- [ ] `f64`
- [ ] `i8`
- [x] `u8`
- [ ] `char`
> `u8` va de 0 a 255. `i8` solo llega a 127, que se queda justo, y gasta la mitad del rango en negativos.
:::

::: salida ¿Qué imprime?
```rust
fn main() {
    let a = 17 / 5;
    let b = 17 % 5;
    println!("{a} y sobran {b}");
}
```
```salida
3 y sobran 2
```
> Entre enteros, `/` descarta los decimales y `%` da lo que sobra: 17 = 3 × 5 + 2.
:::

::: huecos Calcula el promedio con decimales.
```rust
fn main() {
    let suma: i32 = 7;
    let cuantos: i32 = 2;
    let promedio = suma ⟦as f64⟧ / cuantos as f64;
    println!("{promedio}"); // 3.5
}
```
> Hay que convertir antes de dividir. Si divides como enteros obtienes 3 y los decimales ya se perdieron.
:::

## formato | Mostrar información | 6
`println!` acepta huecos `{}` que se rellenan en orden, por nombre o por posición. Después de `:` pones cómo quieres verlo:

```rust
fn main() {
    let nombre = "Ana";
    let nota = 4.5678;
    println!("{} sacó {}", nombre, nota);
    println!("{nombre} sacó {nota:.2}"); // dos decimales
    println!("[{:>6}]", 42);             // a la derecha, ancho 6
    println!("[{:<6}]", 42);             // a la izquierda
    println!("[{:06}]", 42);             // rellena con ceros
    println!("{:b} {:x}", 10, 255);      // binario y hexadecimal
}
```
```salida
Ana sacó 4.5678
Ana sacó 4.57
[    42]
[42    ]
[000042]
1010 ff
```

Hay dos formas de mostrar un valor:

- `{}` es para personas. Solo funciona con tipos que definieron cómo mostrarse.
- `{:?}` es para depurar. Funciona con listas y casi todo lo demás. `{:#?}` lo reparte en varias líneas.

```rust
fn main() {
    let texto = "hola";
    let lista = [1, 2, 3];
    println!("{texto} {texto:?} {lista:?}");
    let copia = dbg!(2 + 3); // muestra archivo, línea, expresión y valor
    println!("{copia}");
}
```
```salida
hola "hola" [1, 2, 3]
5
```

`dbg!` es tu mejor amigo cuando algo no cuadra: imprime la expresión junto con su valor en la salida de errores y te devuelve el valor. `format!` funciona igual que `println!`, pero en vez de mostrar el texto te lo entrega.

::: salida ¿Qué imprime?
```rust
fn main() {
    let pi = 3.14159;
    println!("{pi:.1}|{:>4}|{:03}", 7, 5);
}
```
```salida
3.1|   7|005
```
> `.1` deja un decimal, `>4` alinea a la derecha en cuatro espacios y `03` rellena con ceros hasta tres dígitos.
:::

::: quiz Quieres imprimir el arreglo `[1, 2, 3]`. ¿Cuál funciona?
- [ ] `println!("{}", lista)`
- [x] `println!("{:?}", lista)`
- [ ] `println!(lista)`
> Los arreglos no tienen una única forma «para personas», así que no aceptan `{}`. Con `{:?}` ves su forma de depuración.
:::

## tu-taller | Instalar Rust y leer errores | 8
Puedes hacer todo el curso con el Playground. Para proyectos de verdad, instala Rust en tu computador con `rustup`, la herramienta oficial. Está en [rustup.rs](https://rustup.rs). En Linux y macOS:

```consola
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
```

Con eso llega **Cargo**, que crea proyectos, los compila, descarga librerías y corre pruebas:

```consola
cargo new hola     # crea la carpeta hola/ con todo listo
cd hola
cargo run          # compila y ejecuta
cargo check        # solo revisa errores, es mucho más rápido
cargo run --release  # versión optimizada
```

Dentro hay dos piezas: `Cargo.toml`, con el nombre y las dependencias del proyecto, y `src/main.rs`, con tu código. Como editor, VS Code con la extensión **rust-analyzer** te muestra tipos y errores mientras escribes.

### El compilador es tu profesor
Los mensajes de Rust son largos porque explican. Mira este:

```consola
error[E0384]: cannot assign twice to immutable variable `x`
 --> src/main.rs:3:5
  |
2 |     let x = 5;
  |         - first assignment to `x`
3 |     x = 6;
  |     ^^^^^ cannot assign twice to immutable variable
  |
help: consider making this binding mutable
  |
2 |     let mut x = 5;
  |         +++
```

Léelo en este orden:

- **La primera línea** dice qué pasó.
- **La flecha** `-->` dice dónde: archivo, línea y columna.
- **Los subrayados** muestran las partes del código que chocan entre sí.
- **`help`** propone un arreglo, que casi siempre sirve.

El código `E0384` tiene una explicación completa: `rustc --explain E0384`.

> Cuando salgan veinte errores, arregla el primero y vuelve a compilar. Muchos de los demás suelen ser consecuencia de ese.

::: quiz Quieres saber si tu proyecto tiene errores, sin ejecutarlo y lo más rápido posible.
- [ ] `cargo run`
- [x] `cargo check`
- [ ] `cargo new`
- [ ] `cargo build --release`
> `cargo check` hace todas las revisiones y se salta la generación del ejecutable, que es lo más lento.
:::

::: quiz En un mensaje de error, ¿qué te dice la línea que empieza con `-->`?
- [ ] La solución
- [ ] El código para buscar ayuda
- [x] El archivo, la línea y la columna del problema
> En la mayoría de editores puedes hacer clic en esa ruta y te lleva directo al lugar.
:::
