# Traits y genéricos | 2 | Escribe código que sirve para muchos tipos sin perder velocidad.

## genericos | Genéricos | 12
¿Una función `mayor` para `i32`, otra para `f64` y otra para `char`? No hace falta. Un **genérico** es un tipo que se decide después:

```rust
fn mayor<T: PartialOrd + Copy>(datos: &[T]) -> T {
    let mut m = datos[0];
    for &d in datos {
        if d > m {
            m = d;
        }
    }
    m
}

struct Par<A, B> {
    a: A,
    b: B,
}

impl<A, B> Par<A, B> {
    fn voltear(self) -> Par<B, A> {
        Par { a: self.b, b: self.a }
    }
}

fn main() {
    println!("{} {} {}", mayor(&[3, 8, 1]), mayor(&[1.5, 0.2]), mayor(&['x', 'b']));
    let p = Par { a: 1, b: "uno" }.voltear();
    println!("{} {}", p.a, p.b);
}
```
```salida
8 1.5 x
uno 1
```

`T: PartialOrd + Copy` es un **límite**: «T puede ser cualquier tipo que se pueda comparar y copiar». Sin eso, el compilador rechaza `d > m`, porque no todo se puede comparar.

### No cuestan nada al ejecutar
El compilador genera una versión especializada por cada tipo que uses: `mayor` para `i32`, para `f64` y para `char`. Se llama **monomorfización**. El resultado es tan rápido como si las hubieras escrito a mano. Lo pagas con más tiempo de compilación y un ejecutable algo más grande.

A veces el compilador no puede adivinar el tipo y se lo dices con el «turbopez»: `"5".parse::<u8>()`.

::: quiz ¿Qué es la monomorfización?
- [ ] Convertir todos los tipos a uno solo mientras el programa corre
- [x] Generar una copia de la función por cada tipo concreto que se usa
- [ ] Revisar los tipos en cada llamada
> Por eso los genéricos de Rust no tienen costo en ejecución.
:::

::: huecos Haz genérica esta pila.
```rust
struct Pila⟦<T>⟧ {
    datos: Vec<⟦T⟧>,
}

impl⟦<T>⟧ Pila<T> {
    fn sacar(&mut self) -> ⟦Option<T>⟧ {
        self.datos.pop()
    }
}

fn main() {
    let mut p = Pila { datos: vec!['a', 'b'] };
    println!("{:?}", p.sacar()); // Some('b')
}
```
> `impl<T>` declara el genérico y `Pila<T>` lo usa. Sin el primero, Rust buscaría un tipo que se llame `T`.
:::

::: reto Escribe `posicion_mayor`, que da la posición del valor más alto en una lista de **cualquier** tipo que se pueda comparar. Si hay empate gana el primero, y si está vacía es `None`. Falta un límite en la firma.
```rust inicio
pub fn posicion_mayor<T>(v: &[T]) -> Option<usize> {
    todo!()
}
```
```rust solucion
pub fn posicion_mayor<T: PartialOrd>(v: &[T]) -> Option<usize> {
    if v.is_empty() {
        return None;
    }
    let mut mejor = 0;
    for i in 1..v.len() {
        if v[i] > v[mejor] {
            mejor = i;
        }
    }
    Some(mejor)
}
```
```rust pruebas
#[test]
fn sirve_para_varios_tipos() {
    assert_eq!(posicion_mayor(&[3, 8, 1]), Some(1));
    assert_eq!(posicion_mayor(&[1.5, 0.2]), Some(0));
    assert_eq!(posicion_mayor(&[String::from("a"), String::from("z")]), Some(1));
}

#[test]
fn bordes() {
    assert_eq!(posicion_mayor(&[7, 7, 7]), Some(0));
    assert_eq!(posicion_mayor::<i32>(&[]), None);
}
```
? El límite que permite usar `>` es `PartialOrd`.
? Guarda la **posición** del mejor, no el valor. Así no necesitas copiar nada y funciona con `String`.
? Compara `v[i] > v[mejor]` y avanza con `for i in 1..v.len()`.
:::

## traits | Traits: capacidades compartidas | 16
Un **trait** describe algo que un tipo *sabe hacer*. Se parece a una interfaz de otros lenguajes, con más poder.

```rust
trait Sonido {
    fn hacer(&self) -> String;

    // Con cuerpo: es el comportamiento por defecto.
    fn dos_veces(&self) -> String {
        format!("{0} {0}", self.hacer())
    }
}

struct Perro;
struct Robot(u8);

impl Sonido for Perro {
    fn hacer(&self) -> String {
        "guau".into()
    }
}

impl Sonido for Robot {
    fn hacer(&self) -> String {
        format!("bip{}", self.0)
    }
}

fn anunciar(x: &impl Sonido) {
    println!("{}", x.dos_veces());
}

fn main() {
    anunciar(&Perro);
    anunciar(&Robot(7));
}
```
```salida
guau guau
bip7 bip7
```

`&impl Sonido` significa «una referencia a cualquier cosa que implemente Sonido». Es una forma corta de `fn anunciar<T: Sonido>(x: &T)`.

Cuando los límites crecen, `where` los ordena:

```rust
use std::fmt::Display;

fn unir<T, U>(a: T, b: U) -> String
where
    T: Display + Clone,
    U: Display,
{
    format!("{a}{b}")
}

fn main() {
    println!("{}", unir("n", 1));
}
```
```salida
n1
```

Puedes implementar **tus traits para tipos ajenos** o **traits ajenos para tus tipos**. Lo que no puedes es implementar un trait ajeno para un tipo ajeno, para que dos librerías no se pisen. Es la *regla del huérfano*.

```rust
trait Gritar {
    fn gritar(&self) -> String;
}

impl Gritar for str {
    fn gritar(&self) -> String {
        self.to_uppercase() + "!"
    }
}

fn main() {
    println!("{}", "hola".gritar());
}
```
```salida
HOLA!
```

::: quiz ¿Cuál implementación rechaza el compilador en tu proyecto?
- [ ] `impl MiTrait for String`
- [ ] `impl Display for MiTipo`
- [x] `impl Display for Vec<i32>`
> Ni `Display` ni `Vec` son tuyos. La salida es envolverlo: `struct MiLista(Vec<i32>);`.
:::

::: huecos Implementa el trait y úsalo en una función genérica.
```rust
trait Area {
    fn area(&self) -> f64;
}

struct Cuadrado(f64);

impl ⟦Area for Cuadrado⟧ {
    fn area(&self) -> f64 {
        self.0 * self.0
    }
}

fn doble<T: ⟦Area⟧>(figura: &T) -> f64 {
    figura.area() * 2.0
}

fn main() {
    println!("{}", doble(&Cuadrado(3.0))); // 18
}
```
> El límite `T: Area` es lo que te permite llamar `figura.area()` dentro de la función.
:::

::: reto Dos formas de viajar. `Taxi` cobra 4000 más 1200 por kilómetro. `Bus` cobra 3000 fijos, y su ida y vuelta cuesta 5000. Completa el trait con `ida_y_vuelta`, que por defecto es el doble de `costo`, e impleméntalo para ambos.
```rust inicio nocompila
pub trait Viaje {
    fn costo(&self, km: u32) -> u32;
    // fn ida_y_vuelta, con cuerpo por defecto
}

pub struct Taxi;
pub struct Bus;

// impl Viaje para Taxi y para Bus

pub fn mas_barato(a: &impl Viaje, b: &impl Viaje, km: u32) -> u32 {
    // la ida y vuelta que cueste menos
    todo!()
}
```
```rust solucion
pub trait Viaje {
    fn costo(&self, km: u32) -> u32;

    fn ida_y_vuelta(&self, km: u32) -> u32 {
        self.costo(km) * 2
    }
}

pub struct Taxi;
pub struct Bus;

impl Viaje for Taxi {
    fn costo(&self, km: u32) -> u32 {
        4000 + 1200 * km
    }
}

impl Viaje for Bus {
    fn costo(&self, _km: u32) -> u32 {
        3000
    }

    fn ida_y_vuelta(&self, _km: u32) -> u32 {
        5000
    }
}

pub fn mas_barato(a: &impl Viaje, b: &impl Viaje, km: u32) -> u32 {
    a.ida_y_vuelta(km).min(b.ida_y_vuelta(km))
}
```
```rust pruebas
#[test]
fn cada_uno_cobra_a_su_manera() {
    assert_eq!(Taxi.costo(10), 16000);
    assert_eq!(Taxi.ida_y_vuelta(10), 32000);
    assert_eq!(Bus.costo(10), 3000);
    assert_eq!(Bus.ida_y_vuelta(10), 5000);
}

#[test]
fn compara() {
    struct Bici;
    impl Viaje for Bici {
        fn costo(&self, _: u32) -> u32 {
            0
        }
    }
    assert_eq!(mas_barato(&Taxi, &Bus, 10), 5000);
    assert_eq!(mas_barato(&Taxi, &Bici, 10), 0);
}
```
? Un método con cuerpo dentro del trait es el comportamiento por defecto, y puede llamar a `self.costo(km)`.
? `Taxi` solo escribe `costo`. `Bus` escribe los dos y reemplaza el de por defecto.
? `a.min(b)` da el menor de dos números.
:::

## traits-estandar | Los traits que verás a diario | 9
La librería estándar usa traits para todo. Implementarlos integra tus tipos con el resto del lenguaje.

Los que casi siempre se derivan:

- `Debug` permite `{:?}`. Ponlo en todos tus tipos.
- `Clone` y `Copy` permiten duplicar.
- `PartialEq` y `Eq` habilitan `==`.
- `PartialOrd` y `Ord` permiten comparar y ordenar.
- `Hash` permite usarlo como clave de un `HashMap`.
- `Default` da un valor inicial.

```rust
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, PartialOrd, Ord, Default)]
enum Nivel {
    #[default]
    Bajo,
    Medio,
    Alto,
}

fn main() {
    let mut v = vec![Nivel::Alto, Nivel::Bajo, Nivel::Medio];
    v.sort();
    println!("{v:?} {}", Nivel::Alto > Nivel::Medio);
    println!("{:?}", Nivel::default());
}
```
```salida
[Bajo, Medio, Alto] true
Bajo
```

¿Por qué hay `PartialEq` y `Eq`? Porque los decimales tienen un valor raro, `NaN`, que no es igual a sí mismo. `f64` solo cumple la versión parcial, y por eso no puede ser clave de un mapa ni ordenarse con `sort()`. Usa `v.sort_by(f64::total_cmp)`.

### Conversiones y operadores
```rust
use std::ops::Add;

#[derive(Debug, Clone, Copy, PartialEq)]
struct V2 {
    x: i32,
    y: i32,
}

impl Add for V2 {
    type Output = V2;
    fn add(self, o: V2) -> V2 {
        V2 { x: self.x + o.x, y: self.y + o.y }
    }
}

impl From<(i32, i32)> for V2 {
    fn from((x, y): (i32, i32)) -> Self {
        V2 { x, y }
    }
}

fn main() {
    let a = V2::from((1, 2));
    let b: V2 = (10, 20).into(); // From te regala into()
    println!("{:?}", a + b);
}
```
```salida
V2 { x: 11, y: 22 }
```

`type Output` es un **tipo asociado**: cada implementación decide cuál es. Si la conversión puede fallar, implementa `TryFrom`, que devuelve un `Result`.

::: quiz ¿Por qué no puedes usar `f64` como clave de un `HashMap`?
- [ ] Porque ocupa 8 bytes
- [x] Porque no implementa `Eq` ni `Hash`: `NaN` no es igual a sí mismo
- [ ] Porque los decimales no se pueden copiar
> Un mapa necesita que una clave sea igual a sí misma. Si no, guardarías algo que después no podrías encontrar.
:::

::: salida ¿Qué imprime?
```rust
#[derive(PartialEq, Eq, PartialOrd, Ord)]
struct Version {
    mayor: u32,
    menor: u32,
}

fn main() {
    let a = Version { mayor: 1, menor: 9 };
    let b = Version { mayor: 2, menor: 0 };
    println!("{} {}", a < b, a == b);
}
```
```salida
true false
```
> El `Ord` derivado compara campo por campo en el orden en que los declaraste, así que `mayor` decide primero.
:::

::: reto Implementa `TryFrom<&str>` para `Color`, a partir de textos como `"#ff8000"`.
```rust inicio
#[derive(Debug, PartialEq)]
pub struct Color {
    pub r: u8,
    pub g: u8,
    pub b: u8,
}

impl TryFrom<&str> for Color {
    type Error = String;

    fn try_from(texto: &str) -> Result<Self, Self::Error> {
        todo!()
    }
}
```
```rust solucion
#[derive(Debug, PartialEq)]
pub struct Color {
    pub r: u8,
    pub g: u8,
    pub b: u8,
}

impl TryFrom<&str> for Color {
    type Error = String;

    fn try_from(texto: &str) -> Result<Self, Self::Error> {
        let hex = texto.strip_prefix('#').ok_or("debe empezar con #")?;
        if hex.len() != 6 || !hex.is_ascii() {
            return Err("deben ser 6 dígitos".to_string());
        }
        let canal = |i: usize| u8::from_str_radix(&hex[i..i + 2], 16).map_err(|e| e.to_string());
        Ok(Color { r: canal(0)?, g: canal(2)?, b: canal(4)? })
    }
}
```
```rust pruebas
#[test]
fn valido() {
    assert_eq!(Color::try_from("#ff8000"), Ok(Color { r: 255, g: 128, b: 0 }));
}

#[test]
fn invalidos_sin_panic() {
    for malo in ["ff8000", "#ff80", "#gg0000", "#ñññ"] {
        assert!(Color::try_from(malo).is_err(), "{malo}");
    }
}
```
? `strip_prefix('#')` devuelve un `Option`. Con `ok_or("...")?` sales si falta.
? `u8::from_str_radix("ff", 16)` lee hexadecimal.
? `"ñññ"` mide 6 bytes. Si cortas por la mitad de una letra hay panic: revisa `is_ascii()` antes.
:::

## lifetimes | Lifetimes sin miedo | 18
Toda referencia tiene un **lifetime**: el tramo del programa donde es válida. Casi siempre el compilador lo deduce. A veces hay más de una posibilidad y te pide ayuda:

```rust error=E0106
fn mas_largo(a: &str, b: &str) -> &str {
    if a.len() >= b.len() { a } else { b }
}

fn main() {
    println!("{}", mas_largo("sol", "luna"));
}
```

¿El resultado viene de `a` o de `b`? Quien llama necesita saberlo para no soltar el dato antes de tiempo. Lo dices con una etiqueta que empieza con apóstrofo:

```rust
fn mas_largo<'a>(a: &'a str, b: &'a str) -> &'a str {
    if a.len() >= b.len() { a } else { b }
}

fn main() {
    println!("{}", mas_largo("sol", "luna"));
}
```
```salida
luna
```

Se lee así: «el resultado es válido mientras `a` y `b` lo sean». 

> Un lifetime **no alarga** la vida de nada. Es una descripción que el compilador verifica, como un tipo.

### Las reglas que te ahorran escribirlos
- Cada referencia de entrada recibe su propio lifetime.
- Si solo hay una de entrada, la salida usa esa.
- Si hay `&self`, la salida usa la de `self`.

Por eso `fn primera(s: &str) -> &str` no necesita nada.

### Structs que prestan
Si un struct guarda una referencia, tiene que declararlo:

```rust
struct Resaltado<'a> {
    parte: &'a str,
}

impl<'a> Resaltado<'a> {
    fn parte(&self) -> &'a str {
        self.parte
    }
}

fn main() {
    let novela = String::from("Llámame Ismael. Hace años...");
    let r = Resaltado { parte: novela.split('.').next().unwrap() };
    println!("{}", r.parte());
}
```
```salida
Llámame Ismael
```

`'static` es el lifetime de lo que vive durante todo el programa, como los textos literales. Si el compilador te sugiere `'static` para arreglar un error, casi nunca es lo que quieres: normalmente falta que alguien sea dueño del dato.

> Al empezar, guarda `String` en tus structs. Usa `&'a str` cuando de verdad necesites evitar copias, por ejemplo en un analizador de texto.

::: quiz ¿Qué hace `'a` en `fn f<'a>(x: &'a str) -> &'a str`?
- [ ] Alarga la vida de `x`
- [x] Le dice al compilador que el resultado no puede vivir más que `x`
- [ ] Reserva memoria para el resultado
> Conecta la salida con la entrada. No genera ningún código.
:::

::: quiz ¿Por qué `fn crear() -> &str { let s = String::from("x"); &s }` no se arregla con lifetimes?
- [x] Porque `s` se libera al salir de la función y no queda nada a qué apuntar
- [ ] Porque falta escribir `&'static s`
- [ ] Porque `String` no se puede devolver
> La solución es devolver la propiedad: `-> String`.
:::

::: huecos El resultado solo depende de `texto`. Dilo.
```rust
fn despues_de⟦<'a>⟧(texto: ⟦&'a str⟧, marca: &str) -> ⟦&'a str⟧ {
    match texto.split_once(marca) {
        Some((_, resto)) => resto,
        None => texto,
    }
}

fn main() {
    let t = String::from("clave=valor");
    let r = {
        let marca = String::from("=");
        despues_de(&t, &marca)
    }; // marca ya no existe, y no importa
    println!("{r}"); // valor
}
```
> Si `marca` llevara también `'a`, este `main` no compilaría. Etiqueta solo lo que de verdad está conectado.
:::

::: reto `Lector` entrega un texto palabra por palabra, sin copiar nada. Las pruebas guardan dos palabras a la vez, y con la firma actual eso no compila. Corrige la firma de `siguiente` y escribe el cuerpo.
```rust inicio nocompila
pub struct Lector<'a> {
    resto: &'a str,
}

impl<'a> Lector<'a> {
    pub fn nuevo(texto: &'a str) -> Self {
        Lector { resto: texto }
    }

    pub fn siguiente(&mut self) -> Option<&str> {
        todo!()
    }
}
```
```rust solucion
pub struct Lector<'a> {
    resto: &'a str,
}

impl<'a> Lector<'a> {
    pub fn nuevo(texto: &'a str) -> Self {
        Lector { resto: texto }
    }

    pub fn siguiente(&mut self) -> Option<&'a str> {
        let texto = self.resto.trim_start();
        if texto.is_empty() {
            return None;
        }
        let fin = texto.find(' ').unwrap_or(texto.len());
        self.resto = &texto[fin..];
        Some(&texto[..fin])
    }
}
```
```rust pruebas
#[test]
fn dos_palabras_vivas_a_la_vez() {
    let texto = String::from("  el mar  azul ");
    let mut l = Lector::nuevo(&texto);
    let a = l.siguiente();
    let b = l.siguiente();
    assert_eq!((a, b), (Some("el"), Some("mar")));
    assert_eq!(l.siguiente(), Some("azul"));
    assert_eq!(l.siguiente(), None);
    assert_eq!(l.siguiente(), None);
}

#[test]
fn las_palabras_viven_mas_que_el_lector() {
    let texto = String::from("sol y mar");
    let primera = {
        let mut l = Lector::nuevo(&texto);
        l.siguiente()
    };
    assert_eq!(primera, Some("sol"));
}
```
? Sin etiqueta, el resultado queda atado a `&mut self`. Pero la palabra sale del texto original, no del lector.
? La firma correcta termina en `Option<&'a str>`.
? `trim_start()` quita los espacios del comienzo y `find(' ')` da un `Option` con la posición del siguiente.
:::

## dyn | Objetos de trait: dyn | 9
Con genéricos, el tipo exacto se conoce al compilar. ¿Y si quieres una lista con tipos **distintos** que comparten un trait? Para eso existe `dyn`:

```rust
trait Dibujar {
    fn dibujar(&self) -> String;
}

struct Boton(String);
struct Linea;

impl Dibujar for Boton {
    fn dibujar(&self) -> String {
        format!("[{}]", self.0)
    }
}

impl Dibujar for Linea {
    fn dibujar(&self) -> String {
        "----".into()
    }
}

fn main() {
    let pantalla: Vec<Box<dyn Dibujar>> = vec![
        Box::new(Boton("OK".into())),
        Box::new(Linea),
    ];
    for c in &pantalla {
        println!("{}", c.dibujar());
    }
}
```
```salida
[OK]
----
```

`Box<dyn Dibujar>` es un puntero al montón con dos partes: la dirección del dato y la de una tabla de métodos (*vtable*). En cada llamada se consulta esa tabla para saber qué función ejecutar.

- **Genéricos** (`impl Trait`, `<T: Trait>`): se resuelven al compilar. Son lo más rápido y permiten optimizar a través de la llamada. Cada lista tiene un solo tipo.
- **`dyn Trait`**: se resuelve al ejecutar. Cuesta un salto indirecto. Permite mezclar tipos y elegirlos en ejecución, y genera menos código.
- **Un enum**: si conoces todas las variantes, suele ser más simple y rápido que `dyn`.

Para usarse con `dyn`, un trait debe ser *compatible*: sus métodos no pueden ser genéricos ni devolver `Self`. `Clone` no lo es, por ejemplo.

`impl Trait` también sirve en el retorno: «devuelvo algo que implementa esto y no te digo qué».

```rust
fn pares(hasta: u32) -> impl Iterator<Item = u32> {
    (0..=hasta).filter(|n| n % 2 == 0)
}

fn main() {
    println!("{:?}", pares(6).collect::<Vec<_>>());
}
```
```salida
[0, 2, 4, 6]
```

::: quiz Un editor carga complementos que no conoces al compilar y los guarda en una lista. ¿Qué usas?
- [ ] `Vec<T>` con `T: Complemento`
- [x] `Vec<Box<dyn Complemento>>`
- [ ] Un enum con todos los complementos
> Una lista genérica solo admite un tipo concreto, y un enum exige conocerlos todos.
:::

::: quiz ¿Por qué hace falta `Box` en `Box<dyn Dibujar>`?
- [x] Porque cada tipo mide distinto y el vector necesita elementos de tamaño fijo
- [ ] Porque los traits viven en el montón
- [ ] Porque `dyn` es más rápido dentro de una caja
> Un `Box<dyn T>` siempre mide dos punteros. También sirve `&dyn T` si solo prestas.
:::

::: reto Construye una cadena de validadores. `Reglas::revisar` devuelve los mensajes de todas las reglas que no se cumplen, en orden.
```rust inicio
pub trait Regla {
    fn error(&self, clave: &str) -> Option<String>;
}

pub struct LargoMinimo(pub usize);
pub struct ConNumero;

// impl Regla for LargoMinimo  -> "mínimo N caracteres"
// impl Regla for ConNumero    -> "falta un número"

#[derive(Default)]
pub struct Reglas {
    // tus campos
}

impl Reglas {
    pub fn con(self, regla: impl Regla + 'static) -> Self {
        todo!()
    }

    pub fn revisar(&self, clave: &str) -> Vec<String> {
        todo!()
    }
}

impl Regla for LargoMinimo {
    fn error(&self, clave: &str) -> Option<String> {
        todo!()
    }
}

impl Regla for ConNumero {
    fn error(&self, clave: &str) -> Option<String> {
        todo!()
    }
}
```
```rust solucion
pub trait Regla {
    fn error(&self, clave: &str) -> Option<String>;
}

pub struct LargoMinimo(pub usize);
pub struct ConNumero;

impl Regla for LargoMinimo {
    fn error(&self, clave: &str) -> Option<String> {
        (clave.chars().count() < self.0).then(|| format!("mínimo {} caracteres", self.0))
    }
}

impl Regla for ConNumero {
    fn error(&self, clave: &str) -> Option<String> {
        (!clave.chars().any(|c| c.is_ascii_digit())).then(|| "falta un número".to_string())
    }
}

#[derive(Default)]
pub struct Reglas {
    lista: Vec<Box<dyn Regla>>,
}

impl Reglas {
    pub fn con(mut self, regla: impl Regla + 'static) -> Self {
        self.lista.push(Box::new(regla));
        self
    }

    pub fn revisar(&self, clave: &str) -> Vec<String> {
        self.lista.iter().filter_map(|r| r.error(clave)).collect()
    }
}
```
```rust pruebas
#[test]
fn acumula_errores() {
    let r = Reglas::default().con(LargoMinimo(5)).con(ConNumero);
    assert_eq!(r.revisar("abc"), ["mínimo 5 caracteres", "falta un número"]);
    assert_eq!(r.revisar("abcdef"), ["falta un número"]);
    assert!(r.revisar("abcde1").is_empty());
}
```
? `Reglas` guarda un `Vec<Box<dyn Regla>>`.
? `con` recibe `self` y lo devuelve: declara el parámetro como `mut self`, agrega y retorna `self`.
? `filter_map` se queda solo con los `Some`.
:::
