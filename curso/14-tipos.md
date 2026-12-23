# El sistema de tipos a fondo | 4 | Varianza, GATs, HRTB y las reglas que explican los errores más raros.

## varianza | Varianza y PhantomData | 10
`&'static str` vive más que `&'a str`, así que puedes usarlo donde pidan el segundo. Decimos que `'static` es **subtipo** de `'a`. La **varianza** responde: ¿esa relación se conserva dentro de otro tipo?

- **Covariante** (se conserva): `&'a T`, `Box<T>`, `Vec<T>`, `fn() -> T`.
- **Invariante** (tiene que ser exactamente el mismo): `&mut T` respecto a `T`, `Cell<T>`, `*mut T`.
- **Contravariante** (se invierte): los argumentos de función, `fn(T)`.

¿Por qué `&mut T` es invariante? Porque si no, podrías meter un dato de vida corta donde se espera uno eterno:

```rust error=E0597
fn guardar<'a>(lugar: &mut &'a str, nuevo: &'a str) {
    *lugar = nuevo;
}

fn main() {
    let mut eterno: &'static str = "siempre";
    {
        let corto = String::from("un rato");
        guardar(&mut eterno, &corto);
    }
    println!("{eterno}"); // leería memoria liberada
}
```

Con `Vec<&'a str>` detrás de un `&mut` pasa lo mismo. Si un lifetime «debería servir» y el compilador se niega, busca un `&mut` o un `Cell` en el camino: ahí suele estar la invarianza.

### PhantomData
Todo parámetro de tipo tiene que usarse. Cuando es solo lógico, `PhantomData` lo declara y de paso define la varianza:

```rust
use std::marker::PhantomData;

#[derive(Debug)]
struct Id<T> {
    n: u32,
    _tipo: PhantomData<fn() -> T>, // covariante y siempre Send + Sync
}

impl<T> Id<T> {
    fn nuevo(n: u32) -> Self {
        Id { n, _tipo: PhantomData }
    }
}

struct Usuario;
struct Pedido;

fn buscar(id: Id<Usuario>) -> u32 {
    id.n
}

fn main() {
    println!("{}", buscar(Id::nuevo(7)));
    let _p: Id<Pedido> = Id::nuevo(7);
    // buscar(_p); // no compila: es un Id<Pedido>
}
```
```salida
7
```

Las formas usuales:

- `PhantomData<T>`: «soy dueño de un T».
- `PhantomData<&'a T>`: «presto un T durante `'a`».
- `PhantomData<fn() -> T>`: solo una etiqueta, no afecta `Send` ni `Sync`.
- `PhantomData<*mut ()>`: quita `Send` y `Sync` a propósito.

::: quiz ¿Por qué `&mut &'a str` es invariante en `'a`?
- [ ] Porque `str` no tiene tamaño
- [x] Porque a través de él se puede escribir, y escribir un dato más corto dejaría una referencia colgante
- [ ] Porque `&mut` no se puede copiar
> Solo leer es seguro con cualquier dato que viva de más. Escribir exige que el tipo sea exacto.
:::

::: quiz Tienes un struct con un `*const T` y quieres que preste durante `'a`. ¿Qué campo agregas?
- [ ] `PhantomData<T>`
- [x] `PhantomData<&'a T>`
- [ ] Ninguno, los punteros crudos ya llevan lifetime
> Así funciona `std::slice::Iter`: punteros crudos por velocidad, y un `PhantomData<&'a T>` que mantiene el préstamo a salvo.
:::

## hrtb-gats | HRTB y GATs | 10
### Lifetimes para cualquiera
¿Qué significa `F: Fn(&str) -> &str`? El lifetime no lo elige quien llama a tu función, porque cada llamada a `f` tendrá uno distinto. La forma completa lo deja claro:

```rust
fn aplicar<F>(f: F) -> usize
where
    F: for<'a> Fn(&'a str) -> &'a str, // para todo 'a
{
    let local = String::from("  hola  ");
    f(&local).len() // un lifetime que no existe fuera de aquí
}

fn main() {
    println!("{}", aplicar(str::trim));
}
```
```salida
4
```

`for<'a>` se llama *higher-ranked trait bound* (HRTB). Con `Fn(&T)` se escribe solo. Lo necesitas a mano en traits propios, por ejemplo `T: for<'de> Deserialize<'de>`: «se puede leer desde cualquier texto, sin quedarse con referencias a él».

### Tipos asociados genéricos
`Iterator` tiene una limitación: `next(&mut self) -> Option<Self::Item>` no puede devolver algo prestado de `self`, porque `Item` no menciona ese lifetime. Un **GAT** lo permite, con un tipo asociado que tiene sus propios parámetros:

```rust
trait IterPrestado {
    type Item<'a>
    where
        Self: 'a;

    fn sigue<'a>(&'a mut self) -> Option<Self::Item<'a>>;
}

/// Ventanas mutables que se cruzan: imposible con Iterator.
struct Ventanas<'d, T> {
    datos: &'d mut [T],
    pos: usize,
    n: usize,
}

impl<'d, T> IterPrestado for Ventanas<'d, T> {
    type Item<'a> = &'a mut [T] where Self: 'a;

    fn sigue<'a>(&'a mut self) -> Option<&'a mut [T]> {
        let v = self.datos.get_mut(self.pos..self.pos + self.n)?;
        self.pos += 1;
        Some(v)
    }
}

fn main() {
    let mut d = [1, 1, 1, 1];
    let mut v = Ventanas { datos: &mut d, pos: 0, n: 2 };
    while let Some(w) = v.sigue() {
        w[1] += w[0]; // suma acumulada en el mismo arreglo
    }
    println!("{d:?}");
}
```
```salida
[1, 2, 3, 4]
```

Cada ventana tiene que soltarse antes de pedir la siguiente. Eso es justo lo que la hace segura.

> La señal de que necesitas un GAT: escribes un trait y el tipo que devuelve un método depende del `&self` de esa llamada.

::: quiz ¿Quién elige `'a` en `F: for<'a> Fn(&'a str)`?
- [ ] Quien llama a la función genérica
- [x] Cada llamada a `f`: tiene que servir para todos
- [ ] El compilador, siempre `'static`
> Con `fn g<'a, F: Fn(&'a str)>`, en cambio, lo elegiría quien llama a `g`, y no podrías pasarle una variable local tuya.
:::

::: quiz ¿Por qué `Iterator` no puede entregar ventanas mutables que se cruzan?
- [x] Porque nada impide guardar dos a la vez, y serían dos `&mut` a lo mismo
- [ ] Porque los slices no son iterables
- [ ] Porque `windows` es muy lento
> `collect` guardaría todas juntas. Con un GAT, cada préstamo termina antes del siguiente.
:::

## coherencia | Coherencia e impl generales | 9
Para cada par (trait, tipo) existe **una sola** implementación en todo el programa. A eso se le llama *coherencia*, y explica varias restricciones.

### Implementar para todos
Una *blanket impl* cubre todos los tipos que cumplan algo. Es como se logra que `to_string()` funcione en todo lo que tenga `Display`:

```rust
use std::fmt::Display;

trait Marco {
    fn marco(&self) -> String;
}

impl<T: Display + ?Sized> Marco for T {
    fn marco(&self) -> String {
        format!("<{self}>")
    }
}

fn main() {
    println!("{} {} {}", 5.marco(), "mar".marco(), 'x'.marco());
}
```
```salida
<5> <mar> <x>
```

El precio es que ya no puedes agregar un `impl Marco for MiTipo` distinto si `MiTipo` tiene `Display`: habría dos. Rust todavía no tiene *especialización* estable.

Es un patrón útil para **extender** traits ajenos. Así funciona `itertools`: `trait Itertools: Iterator` más `impl<T: Iterator + ?Sized> Itertools for T {}`.

### Traits sellados
Si publicas un trait y no quieres que otros lo implementen, para poder agregarle métodos sin romper a nadie:

```rust
mod sellado {
    pub trait Sellado {}
}

pub trait Unidad: sellado::Sellado {
    const NOMBRE: &'static str;
}

pub struct Metro;
impl sellado::Sellado for Metro {}
impl Unidad for Metro {
    const NOMBRE: &'static str = "m";
}

fn main() {
    println!("{}", Metro::NOMBRE);
}
```
```salida
m
```

`Sellado` es público dentro de un módulo privado: desde afuera nadie puede nombrarlo.

### ¿Tipo asociado o parámetro genérico?
- **Tipo asociado** (`trait Iterator { type Item; }`): cada tipo tiene una sola respuesta. Se escribe y se infiere mejor.
- **Parámetro** (`trait From<T>`): un mismo tipo puede implementarlo muchas veces.

::: quiz Tienes `impl<T: Display> Marco for T`. ¿Puedes agregar `impl Marco for String`?
- [ ] Sí, el más específico gana
- [x] No: chocan, porque `String` ya tiene `Display`
- [ ] Sí, con `#[override]`
> Eso sería especialización, que aún es experimental.
:::

::: quiz `Add` se define como `trait Add<Rhs = Self> { type Output; }`. ¿Por qué `Rhs` es parámetro y `Output` asociado?
- [x] Porque un tipo puede sumarse con varios, y cada combinación da un único resultado
- [ ] Porque `Output` siempre es igual a `Self`
- [ ] Es solo una costumbre
> Puedes tener `Fecha + Dias` y `Fecha + Horas`, y cada una con su propia salida.
:::

::: reto Crea el trait de extensión `Estadistica`, disponible en **cualquier** iterador de `f64`, con `media()` que devuelve `None` si no hay datos y recorre una sola vez.
```rust inicio nocompila
pub trait Estadistica: Iterator<Item = f64> {
    fn media(self) -> Option<f64>
    where
        Self: Sized;
}

// tu impl general aquí
```
```rust solucion
pub trait Estadistica: Iterator<Item = f64> {
    fn media(self) -> Option<f64>
    where
        Self: Sized;
}

impl<I: Iterator<Item = f64>> Estadistica for I {
    fn media(self) -> Option<f64> {
        let (suma, n) = self.fold((0.0, 0u32), |(s, n), x| (s + x, n + 1));
        (n > 0).then(|| suma / f64::from(n))
    }
}
```
```rust pruebas
#[test]
fn media_de_cualquier_iterador() {
    assert_eq!([1.0, 2.0, 6.0].into_iter().media(), Some(3.0));
    assert_eq!((1..=4).map(f64::from).media(), Some(2.5));
    assert_eq!(std::iter::empty::<f64>().media(), None);
}
```
? La forma es `impl<I: Iterator<Item = f64>> Estadistica for I { ... }`.
? Un `fold` con una tupla `(suma, cuenta)` recorre una sola vez.
:::
