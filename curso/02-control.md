# Decidir y repetir | 1 | Condiciones, funciones, ciclos y tus primeras listas.

## condiciones | Tomar decisiones con if | 13
Un programa útil hace cosas distintas según la situación. `if` ejecuta un bloque solo si la condición es verdadera:

```rust
fn main() {
    let temperatura = 31;
    if temperatura > 30 {
        println!("Hace calor");
    } else if temperatura > 18 {
        println!("Está agradable");
    } else {
        println!("Hace frío");
    }
}
```
```salida
Hace calor
```

Las comparaciones son `==`, `!=`, `<`, `>`, `<=` y `>=`. Se combinan con `&&` (y), `||` (o) y `!` (no). Ojo: `=` guarda, `==` compara.

La condición tiene que ser un `bool`. En Rust no existe eso de que el 0 cuente como falso.

### if entrega un valor
En Rust casi todo es una **expresión**: algo que produce un valor. `if` también, así que puedes guardarlo:

```rust
fn main() {
    let edad = 20;
    let tipo = if edad >= 18 { "adulto" } else { "menor" };
    println!("{tipo}");
}
```
```salida
adulto
```

Fíjate en que `"adulto"` no lleva punto y coma: es el valor que entrega el bloque. Ambas ramas deben entregar el mismo tipo.

::: quiz ¿Qué pasa con `let n = 1; if n { println!("sí"); }`?
- [ ] Imprime «sí»
- [ ] No imprime nada
- [x] No compila: la condición debe ser `bool`
> Rust pide decir lo que quieres comparar: `if n != 0`. Así desaparece toda una familia de errores comunes en otros lenguajes.
:::

::: salida ¿Qué imprime?
```rust
fn main() {
    let n = 15;
    let r = if n % 3 == 0 && n % 5 == 0 { "ambos" } else if n % 3 == 0 { "tres" } else { "nada" };
    println!("{r}");
}
```
```salida
ambos
```
> 15 es divisible por 3 y por 5, así que se cumple la primera condición y las demás ni se revisan.
:::

::: huecos Guarda el mayor de los dos.
```rust
fn main() {
    let (a, b) = (8, 3);
    let mayor = ⟦if⟧ a > b { ⟦a⟧ } ⟦else⟧ { b };
    println!("{mayor}"); // 8
}
```
> Como `if` entrega un valor, no necesitas una variable mutable que rellenar después.
:::

::: reto El precio de entrada a un acuario. Menores de 5 años: 0. De 65 en adelante: 5000. Menores de 18 o estudiantes: 8000. Los demás: 15000. Si alguien cumple varias, gana la primera de esta lista.
```rust inicio
pub fn entrada(edad: u32, estudiante: bool) -> u32 {
    todo!()
}
```
```rust solucion
pub fn entrada(edad: u32, estudiante: bool) -> u32 {
    if edad < 5 {
        0
    } else if edad >= 65 {
        5000
    } else if edad < 18 || estudiante {
        8000
    } else {
        15000
    }
}
```
```rust pruebas
#[test]
fn por_edad() {
    assert_eq!(entrada(4, false), 0);
    assert_eq!(entrada(5, false), 8000);
    assert_eq!(entrada(17, false), 8000);
    assert_eq!(entrada(18, false), 15000);
    assert_eq!(entrada(65, false), 5000);
}

#[test]
fn estudiantes() {
    assert_eq!(entrada(30, true), 8000);
    assert_eq!(entrada(3, true), 0);
    assert_eq!(entrada(70, true), 5000);
}
```
? Escribe las condiciones en el mismo orden del enunciado, con `if` y `else if`.
? «Menores de 18 o estudiantes» usa `||`.
? `estudiante` ya es un `bool`: basta con su nombre, sin `== true`.
:::

## funciones | Funciones | 8
Una **función** le pone nombre a un trozo de código para usarlo muchas veces. Recibe datos (**parámetros**) y puede devolver uno:

```rust
fn area(base: f64, altura: f64) -> f64 {
    base * altura
}

fn main() {
    println!("{}", area(3.0, 2.0));
    println!("{}", area(10.0, 0.5));
}
```
```salida
6
5
```

En la firma de una función los tipos son obligatorios. `-> f64` dice qué devuelve. Así, quien la usa sabe todo lo que necesita sin leer su interior.

La última línea, `base * altura`, no lleva punto y coma: es la expresión cuyo valor se devuelve. Si le pones punto y coma se convierte en una **sentencia**, que no entrega nada, y aparece uno de los errores más comunes al empezar:

```rust error=E0308
fn doble(n: i32) -> i32 {
    n * 2; // sobra el punto y coma
}

fn main() {
    println!("{}", doble(4));
}
```

`return` sirve para salir antes de tiempo:

```rust
fn dividir(a: i32, b: i32) -> i32 {
    if b == 0 {
        return 0;
    }
    a / b
}

fn main() {
    println!("{} {}", dividir(9, 3), dividir(9, 0));
}
```
```salida
3 0
```

Una función sin `->` devuelve `()`, que se llama *unit*: el tipo de «nada que contar».

::: huecos Completa la función que convierte grados Celsius a Fahrenheit.
```rust
fn a_fahrenheit(c⟦: f64⟧) ⟦-> f64⟧ {
    c * 1.8 + 32.0
}

fn main() {
    println!("{}", a_fahrenheit(100.0)); // 212
}
```
> Parámetro y retorno declaran su tipo. El cuerpo es una sola expresión sin punto y coma.
:::

::: quiz ¿Qué devuelve `fn f(n: i32) -> i32 { if n > 0 { return 1; } -1 }` cuando llamas `f(5)`?
- [x] `1`
- [ ] `-1`
- [ ] No compila
> `return 1` sale de inmediato. El `-1` solo se alcanza cuando `n` no es positivo.
:::

::: reto Escribe `es_bisiesto`. Un año es bisiesto si es divisible por 4, excepto los divisibles por 100, a menos que también lo sean por 400.
```rust inicio
pub fn es_bisiesto(anio: u32) -> bool {
    todo!("reemplaza esta línea por tu código")
}
```
```rust solucion
pub fn es_bisiesto(anio: u32) -> bool {
    (anio % 4 == 0 && anio % 100 != 0) || anio % 400 == 0
}
```
```rust pruebas
#[test]
fn comunes() {
    assert!(es_bisiesto(2024));
    assert!(!es_bisiesto(2023));
}

#[test]
fn siglos() {
    assert!(!es_bisiesto(1900));
    assert!(es_bisiesto(2000));
}
```
? El operador `%` da el resto: `anio % 4 == 0` significa «divisible por 4».
? Junta las reglas con `&&` y `||`. Usa paréntesis para que quede claro qué va con qué.
:::

## ciclos | Repetir con loop, while y for | 9
Hay tres formas de repetir.

`for` recorre algo de principio a fin. Es la que más vas a usar:

```rust
fn main() {
    for i in 1..4 {
        print!("{i} "); // print! no salta de línea
    }
    println!();
    for i in (1..=3).rev() {
        print!("{i} ");
    }
    println!("¡ya!");
}
```
```salida
1 2 3 
3 2 1 ¡ya!
```

`1..4` es un **rango** que no incluye el 4. `1..=4` sí lo incluye.

`while` repite mientras la condición se cumpla:

```rust
fn main() {
    let mut n = 100;
    let mut pasos = 0;
    while n > 1 {
        n /= 2;
        pasos += 1;
    }
    println!("{pasos}");
}
```
```salida
6
```

`loop` repite sin fin hasta que digas `break`. Tiene un truco: `break` puede entregar un valor.

```rust
fn main() {
    let mut intento = 0;
    let resultado = loop {
        intento += 1;
        if intento * intento > 50 {
            break intento;
        }
    };
    println!("{resultado}");
}
```
```salida
8
```

`continue` salta a la siguiente vuelta. Si tienes un ciclo dentro de otro, puedes ponerles etiquetas y salir del de afuera: `'afuera: for ... { for ... { break 'afuera; } }`.

::: salida ¿Qué imprime?
```rust
fn main() {
    let mut suma = 0;
    for i in 1..=5 {
        if i == 3 {
            continue;
        }
        suma += i;
    }
    println!("{suma}");
}
```
```salida
12
```
> Suma 1 + 2 + 4 + 5. Con `continue`, el 3 se salta.
:::

::: quiz ¿Cuántas vueltas da `for i in 0..5`?
- [ ] 4
- [x] 5
- [ ] 6
> Va de 0 a 4: cinco valores. El final de `..` queda fuera, y por eso `0..n` da exactamente `n` vueltas.
:::

::: reto Escribe `fizzbuzz`: para múltiplos de 3 devuelve `"Fizz"`, de 5 `"Buzz"`, de ambos `"FizzBuzz"` y, si no, el número como texto.
```rust inicio
pub fn fizzbuzz(n: u32) -> String {
    todo!()
}
```
```rust solucion
pub fn fizzbuzz(n: u32) -> String {
    if n % 15 == 0 {
        "FizzBuzz".to_string()
    } else if n % 3 == 0 {
        "Fizz".to_string()
    } else if n % 5 == 0 {
        "Buzz".to_string()
    } else {
        n.to_string()
    }
}
```
```rust pruebas
#[test]
fn del_uno_al_quince() {
    let todo: Vec<String> = (1..=15).map(fizzbuzz).collect();
    assert_eq!(
        todo.join(" "),
        "1 2 Fizz 4 Buzz Fizz 7 8 Fizz Buzz 11 Fizz 13 14 FizzBuzz"
    );
}
```
? `"texto".to_string()` convierte un texto fijo en un `String`. También funciona con números: `n.to_string()`.
? El orden importa: revisa primero el caso «ambos».
:::

## tuplas-arreglos | Tuplas y arreglos | 13
Una **tupla** agrupa valores de tipos distintos. Se lee por posición o desarmándola:

```rust
fn dividir(a: i32, b: i32) -> (i32, i32) {
    (a / b, a % b)
}

fn main() {
    let par = dividir(17, 5);
    println!("{} {}", par.0, par.1);
    let (cociente, resto) = dividir(20, 6);
    println!("{cociente} {resto}");
}
```
```salida
3 2
3 2
```

Un **arreglo** guarda varios valores del mismo tipo, con un tamaño fijo que forma parte del tipo: `[i32; 3]`.

```rust
fn main() {
    let notas = [4.0, 3.5, 5.0];
    let ceros = [0; 4]; // cuatro ceros
    println!("{} {} {:?}", notas[0], notas.len(), ceros);

    let mut suma = 0.0;
    for nota in notas {
        suma += nota;
    }
    println!("{:.2}", suma / notas.len() as f64);
}
```
```salida
4 3 [0, 0, 0, 0]
4.17
```

Las posiciones empiezan en 0. Si pides una que no existe, el programa se detiene de inmediato con un mensaje claro:

```rust panic
fn main() {
    let notas = [4.0, 3.5, 5.0];
    let pos = notas.iter().count(); // 3
    println!("{}", notas[pos]);
}
```

En C eso leería memoria ajena sin avisar, que es el origen de muchísimos agujeros de seguridad. Rust revisa cada acceso.

> ¿Una lista que crece? Eso es un `Vec`, y llega en el nivel 2, con las colecciones. Primero viene la idea que hace especial a Rust.

::: salida ¿Qué imprime?
```rust
fn main() {
    let puntos = [10, 20, 30, 40];
    let (primero, ultimo) = (puntos[0], puntos[puntos.len() - 1]);
    println!("{}", primero + ultimo);
}
```
```salida
50
```
> El último elemento está en `len() - 1` porque se cuenta desde cero.
:::

::: huecos Encuentra el mayor del arreglo.
```rust
fn main() {
    let datos = [3, 9, 4];
    let mut mayor = datos⟦[0]⟧;
    ⟦for⟧ d ⟦in⟧ datos {
        if d ⟦>⟧ mayor {
            mayor = d;
        }
    }
    println!("{mayor}"); // 9
}
```
> Partes del primer elemento y lo reemplazas cada vez que aparece uno más grande.
:::

::: reto Recibe las cinco notas de un estudiante y devuelve una tupla con la más baja y la más alta, en ese orden.
```rust inicio
pub fn extremos(notas: [i32; 5]) -> (i32, i32) {
    todo!()
}
```
```rust solucion
pub fn extremos(notas: [i32; 5]) -> (i32, i32) {
    let mut baja = notas[0];
    let mut alta = notas[0];
    for n in notas {
        if n < baja {
            baja = n;
        }
        if n > alta {
            alta = n;
        }
    }
    (baja, alta)
}
```
```rust pruebas
#[test]
fn encuentra_ambos() {
    assert_eq!(extremos([3, 9, 4, 1, 7]), (1, 9));
}

#[test]
fn casos_raros() {
    assert_eq!(extremos([5, 5, 5, 5, 5]), (5, 5));
    assert_eq!(extremos([-8, -2, -5, -9, -3]), (-9, -2));
}
```
? Empieza con las dos variables en `notas[0]`. Si empiezas en 0, fallan las notas negativas.
? Recorre el arreglo una vez y revisa las dos condiciones en cada vuelta.
? Una tupla se devuelve entre paréntesis: `(baja, alta)`.
:::
