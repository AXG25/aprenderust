# Closures e iteradores | 2 | Transforma datos con cadenas cortas que compilan a ciclos rápidos.

## closures | Closures | 14
Un **closure** es una función sin nombre que puede usar variables de su alrededor:

```rust
fn main() {
    let factor = 3;
    let triplicar = |n: i32| n * factor;
    println!("{}", triplicar(5));

    let mut veces = 0;
    let mut contar = || veces += 1;
    contar();
    contar();
    println!("{veces}");
}
```
```salida
15
2
```

Una función normal no puede ver `factor`. Un closure **captura** lo que necesita de la forma menos exigente posible: por referencia, por referencia mutable o tomando la propiedad.

Según lo que haga con lo capturado, implementa uno de estos traits:

- `Fn`: solo lee. Se puede llamar muchas veces.
- `FnMut`: modifica lo capturado.
- `FnOnce`: consume lo capturado. Se puede llamar una sola vez.

Todo `Fn` sirve donde piden `FnMut`, y todo `FnMut` donde piden `FnOnce`. Al recibir un closure, pide lo más flexible que te alcance:

```rust
fn repetir(n: usize, mut accion: impl FnMut(usize)) {
    for i in 0..n {
        accion(i);
    }
}

fn multiplicador(factor: i32) -> impl Fn(i32) -> i32 {
    move |x| x * factor
}

fn main() {
    let mut suma = 0;
    repetir(4, |i| suma += i);
    println!("{suma} {}", multiplicador(10)(7));
}
```
```salida
6 70
```

`move` obliga al closure a quedarse con la propiedad de lo que captura. Hace falta cuando va a vivir más que la función donde nació, como aquí o al crear hilos.

::: quiz ¿Por qué `multiplicador` necesita `move`?
- [ ] Para que sea más rápido
- [x] Porque `factor` desaparece al terminar la función y el closure sigue vivo
- [ ] Porque `i32` no se puede copiar
> Sin `move` capturaría una referencia a una variable que ya no existe, y no compilaría.
:::

::: quiz ¿Qué trait cumple `move || drop(texto)`, donde `texto` es un `String`?
- [ ] `Fn`
- [ ] `FnMut`
- [x] Solo `FnOnce`
> La primera llamada consume `texto`. Una segunda no tendría qué soltar.
:::

::: huecos Recibe cualquier función de `i32` a `i32` y aplícala dos veces.
```rust
fn dos_veces(f: impl ⟦Fn(i32) -> i32⟧, x: i32) -> i32 {
    f(⟦f(x)⟧)
}

fn main() {
    println!("{}", dos_veces(⟦|n|⟧ n + 3, 10)); // 16
}
```
> También puedes pasar funciones normales: `dos_veces(i32::abs, -5)`.
:::

::: reto Dos funciones que devuelven closures. `componer(f, g)` da una que aplica `f` y después `g`. `contador(paso)` da una que cada vez entrega el siguiente múltiplo: `paso`, `2·paso`, `3·paso`...
```rust inicio
pub fn componer(f: impl Fn(i32) -> i32, g: impl Fn(i32) -> i32) -> impl Fn(i32) -> i32 {
    |x| x // reemplaza este closure
}

pub fn contador(paso: u32) -> impl FnMut() -> u32 {
    || 0 // reemplaza este closure
}
```
```rust solucion
pub fn componer(f: impl Fn(i32) -> i32, g: impl Fn(i32) -> i32) -> impl Fn(i32) -> i32 {
    move |x| g(f(x))
}

pub fn contador(paso: u32) -> impl FnMut() -> u32 {
    let mut total = 0;
    move || {
        total += paso;
        total
    }
}
```
```rust pruebas
#[test]
fn en_orden() {
    let h = componer(|x| x + 1, |x| x * 10);
    assert_eq!(h(2), 30);
    assert_eq!(h(0), 10);
}

#[test]
fn cada_contador_lleva_su_cuenta() {
    let mut de_a_dos = contador(2);
    let mut de_a_cinco = contador(5);
    assert_eq!((de_a_dos(), de_a_dos(), de_a_dos()), (2, 4, 6));
    assert_eq!(de_a_cinco(), 5);
}
```
? Los closures van a vivir más que la función: necesitan `move`.
? `componer` cabe en una línea: `move |x| g(f(x))`.
? En `contador`, crea `let mut total = 0;` antes del closure. Él se queda con esa variable y la recuerda entre llamadas.
:::

## iteradores | Iteradores | 15
Un **iterador** entrega elementos uno por uno. El trait completo cabe en una línea importante:

```rust fragmento
trait Iterator {
    type Item;
    fn next(&mut self) -> Option<Self::Item>;
    // ...y más de 70 métodos que salen gratis a partir de next
}
```

Un `for` es solo una forma cómoda de llamar a `next` hasta que devuelva `None`.

```rust
fn main() {
    let ventas = vec![120, 80, 200, 50];
    let total: i32 = ventas.iter().sum();
    let grandes: Vec<_> = ventas.iter().filter(|v| **v > 100).collect();
    let dobles: Vec<i32> = ventas.iter().map(|v| v * 2).collect();
    println!("{total} {grandes:?} {dobles:?}");
}
```
```salida
450 [120, 200] [240, 160, 400, 100]
```

Tres puertas de entrada, iguales a las tres formas del `for`:

- `iter()` entrega `&T`.
- `iter_mut()` entrega `&mut T`.
- `into_iter()` entrega `T` y consume la colección.

### Son perezosos
`map` y `filter` no hacen nada por sí solos. Solo arman una receta. El trabajo empieza con un **consumidor**: `collect`, `sum`, `for`, `count`, `fold`...

```rust
fn main() {
    let v = [1, 2, 3, 4, 5, 6];
    let r = v
        .iter()
        .map(|x| {
            print!("{x} ");
            x * x
        })
        .find(|x| *x > 8);
    println!("-> {r:?}");
}
```
```salida
1 2 3 -> Some(9)
```

Se detuvo en el 3: nunca calculó de más. Y en modo optimizado, el compilador funde la cadena en un solo ciclo, sin listas intermedias, tan rápido como el que escribirías a mano.

::: quiz ¿Qué hace la línea `v.iter().map(|x| println!("{x}"));` por sí sola?
- [ ] Imprime cada elemento
- [x] Nada: falta algo que consuma el iterador
- [ ] No compila
> El compilador te advierte: «iterators are lazy». Para efectos como imprimir, usa `for` o `for_each`.
:::

::: salida ¿Qué imprime?
```rust
fn main() {
    let r: Vec<i32> = (1..=10)
        .filter(|n| n % 3 == 0)
        .map(|n| n * n)
        .collect();
    println!("{r:?}");
}
```
```salida
[9, 36, 81]
```
> Pasan 3, 6 y 9, y cada uno se eleva al cuadrado.
:::

::: huecos Suma el largo de las palabras con más de tres letras.
```rust
fn main() {
    let palabras = ["sol", "luna", "marea"];
    let total: usize = palabras
        .⟦iter()⟧
        .⟦map⟧(|p| p.len())
        .⟦filter⟧(|n| *n > 3)
        .⟦sum()⟧;
    println!("{total}"); // 9
}
```
> Una cadena se lee de arriba abajo, como una receta: recorre, mide, filtra, suma.
:::

::: reto Escribe `iniciales`: la primera letra de cada palabra, en mayúscula. `"ana maría lópez"` da `"AML"`. Intenta hacerlo con una sola cadena de iteradores.
```rust inicio
pub fn iniciales(nombre: &str) -> String {
    todo!()
}
```
```rust solucion
pub fn iniciales(nombre: &str) -> String {
    nombre
        .split_whitespace()
        .filter_map(|p| p.chars().next())
        .flat_map(|c| c.to_uppercase())
        .collect()
}
```
```rust pruebas
#[test]
fn nombres() {
    assert_eq!(iniciales("ana maría lópez"), "AML");
    assert_eq!(iniciales("  óscar   ñañez "), "ÓÑ");
}

#[test]
fn vacio() {
    assert_eq!(iniciales("   "), "");
}
```
? `split_whitespace()` separa por espacios y se salta los repetidos.
? `p.chars().next()` da un `Option<char>`. `filter_map` se queda con los que existen.
? `to_uppercase()` puede dar más de un carácter, por eso usas `flat_map`. Al final, `collect()` arma el `String`.
:::

## adaptadores | Combinar iteradores | 9
Con una docena de adaptadores resuelves casi todo:

```rust
fn main() {
    let nombres = ["Ana", "Beto", "Caro"];
    let notas = [4.5, 3.0, 5.0];

    for (i, (nombre, nota)) in nombres.iter().zip(notas).enumerate() {
        println!("{i}: {nombre} {nota}");
    }

    let v = [1, 2, 3, 4, 5, 6, 7];
    println!("{:?}", v.iter().skip(1).step_by(2).collect::<Vec<_>>());
    println!("{:?}", v.iter().take_while(|x| **x < 4).collect::<Vec<_>>());
    println!("{:?}", v.chunks(3).map(|c| c.iter().sum::<i32>()).collect::<Vec<_>>());
    println!("{:?}", v.windows(2).map(|p| p[1] - p[0]).collect::<Vec<_>>());

    let (pares, impares): (Vec<i32>, Vec<i32>) = v.iter().partition(|x| *x % 2 == 0);
    println!("{pares:?} {impares:?}");
}
```
```salida
0: Ana 4.5
1: Beto 3
2: Caro 5
[2, 4, 6]
[1, 2, 3]
[6, 15, 7]
[1, 1, 1, 1, 1, 1]
[2, 4, 6] [1, 3, 5, 7]
```

`fold` es el más general: arrastra un acumulador por toda la secuencia. `flat_map` aplana lo que produce cada elemento.

```rust
use std::collections::HashMap;

fn main() {
    let producto = (1..=5).fold(1, |acc, n| acc * n);
    println!("{producto}");

    let frases = ["hola mar", "hola sol"];
    let palabras: Vec<_> = frases.iter().flat_map(|f| f.split(' ')).collect();
    println!("{palabras:?}");

    let mapa: HashMap<_, _> = [("a", 1), ("b", 2)].into_iter().collect();
    println!("{}", mapa["b"]);

    let mejor = palabras.iter().max_by_key(|p| p.len());
    println!("{mejor:?} {}", palabras.iter().any(|p| *p == "sol"));
}
```
```salida
120
["hola", "mar", "hola", "sol"]
2
Some("hola") true
```

`collect` puede construir muchas cosas: `Vec`, `String`, `HashMap`, `HashSet` o `Result<Vec<_>, _>`. El tipo que pides decide.

::: salida ¿Qué imprime?
```rust
fn main() {
    let texto: String = "rust".chars().rev().collect();
    let n = [3, 1, 2].iter().fold(0, |acc, d| acc * 10 + d);
    println!("{texto} {n}");
}
```
```salida
tsur 312
```
> `fold` arma el número dígito a dígito: 0 → 3 → 31 → 312.
:::

::: reto Escribe `top_palabras`: las `n` palabras más frecuentes en minúscula. En caso de empate, orden alfabético.
```rust inicio
pub fn top_palabras(texto: &str, n: usize) -> Vec<(String, usize)> {
    todo!()
}
```
```rust solucion
use std::collections::HashMap;

pub fn top_palabras(texto: &str, n: usize) -> Vec<(String, usize)> {
    let mut cuenta: HashMap<String, usize> = HashMap::new();
    for p in texto.split(|c: char| !c.is_alphanumeric()).filter(|p| !p.is_empty()) {
        *cuenta.entry(p.to_lowercase()).or_default() += 1;
    }
    let mut lista: Vec<_> = cuenta.into_iter().collect();
    lista.sort_by(|a, b| b.1.cmp(&a.1).then_with(|| a.0.cmp(&b.0)));
    lista.truncate(n);
    lista
}
```
```rust pruebas
#[test]
fn cuenta_y_ordena() {
    let r = top_palabras("Sol, mar. ¡Sol! luna mar sol", 2);
    assert_eq!(r, [("sol".to_string(), 3), ("mar".to_string(), 2)]);
}

#[test]
fn empates_alfabeticos() {
    let r = top_palabras("b a c", 5);
    let palabras: Vec<_> = r.iter().map(|(p, _)| p.as_str()).collect();
    assert_eq!(palabras, ["a", "b", "c"]);
}
```
? Separa con `split(|c: char| !c.is_alphanumeric())` y descarta los trozos vacíos.
? Cuenta con `entry(...).or_default()`.
? Para el desempate: `b.1.cmp(&a.1).then_with(|| a.0.cmp(&b.0))`.
:::

## tu-iterador | Escribe tu propio iterador | 8
Implementas `next` y recibes gratis todos los demás métodos:

```rust
struct Fibonacci {
    a: u64,
    b: u64,
}

impl Iterator for Fibonacci {
    type Item = u64;

    fn next(&mut self) -> Option<u64> {
        let actual = self.a;
        (self.a, self.b) = (self.b, self.a + self.b);
        Some(actual)
    }
}

fn main() {
    let fib = Fibonacci { a: 0, b: 1 };
    let pares: Vec<_> = fib.filter(|n| n % 2 == 0).take(5).collect();
    println!("{pares:?}");
}
```
```salida
[0, 2, 8, 34, 144]
```

Es un iterador infinito, y no hay problema porque nadie pide más de lo que necesita.

Para que un tipo tuyo funcione con `for x in &cosa`, implementa `IntoIterator`:

```rust
struct Playa {
    olas: Vec<u32>,
}

impl<'a> IntoIterator for &'a Playa {
    type Item = &'a u32;
    type IntoIter = std::slice::Iter<'a, u32>;

    fn into_iter(self) -> Self::IntoIter {
        self.olas.iter()
    }
}

fn main() {
    let p = Playa { olas: vec![2, 5] };
    for o in &p {
        println!("{o}");
    }
}
```
```salida
2
5
```

Cuando no quieras crear un struct, `std::iter::from_fn` y `successors` arman uno con un closure:

```rust
fn main() {
    let potencias = std::iter::successors(Some(1u8), |n| n.checked_mul(2));
    println!("{:?}", potencias.collect::<Vec<_>>());
}
```
```salida
[1, 2, 4, 8, 16, 32, 64, 128]
```

::: quiz ¿Cuántos métodos es obligatorio escribir para implementar `Iterator`?
- [x] Uno: `next`
- [ ] Dos: `next` y `size_hint`
- [ ] Más de 70
> También defines el tipo asociado `Item`. `size_hint` es opcional y ayuda a que `collect` reserve bien la memoria.
:::

::: reto Implementa un iterador `Collatz`: desde `n`, si es par sigue `n/2`; si es impar, `3n+1`. Termina después de entregar el 1.
```rust inicio
pub struct Collatz {
    // tus campos
}

impl Collatz {
    pub fn desde(n: u64) -> Self {
        todo!()
    }
}

impl Iterator for Collatz {
    type Item = u64;

    fn next(&mut self) -> Option<u64> {
        todo!()
    }
}
```
```rust solucion
pub struct Collatz {
    sigue: Option<u64>,
}

impl Collatz {
    pub fn desde(n: u64) -> Self {
        Collatz { sigue: Some(n) }
    }
}

impl Iterator for Collatz {
    type Item = u64;

    fn next(&mut self) -> Option<u64> {
        let n = self.sigue?;
        self.sigue = match n {
            0 | 1 => None,
            n if n % 2 == 0 => Some(n / 2),
            n => Some(3 * n + 1),
        };
        Some(n)
    }
}
```
```rust pruebas
#[test]
fn desde_seis() {
    let v: Vec<_> = Collatz::desde(6).collect();
    assert_eq!(v, [6, 3, 10, 5, 16, 8, 4, 2, 1]);
}

#[test]
fn desde_uno() {
    assert_eq!(Collatz::desde(1).count(), 1);
}
```
? Guarda un `Option<u64>` con el siguiente valor por entregar. `None` significa que ya terminó.
? `let n = self.sigue?;` sale con `None` cuando no queda nada.
:::
