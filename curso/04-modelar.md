# Modelar datos | 2 | Crea tus propios tipos y deja que el compilador revise todos los casos.

## structs | Structs: agrupar datos con nombre | 14
Un **struct** junta datos relacionados y le pone nombre a cada uno:

```rust
#[derive(Debug, Clone)]
struct Libro {
    titulo: String,
    paginas: u32,
    leido: bool,
}

fn main() {
    let mut libro = Libro {
        titulo: String::from("Rust a fondo"),
        paginas: 300,
        leido: false,
    };
    libro.leido = true;
    println!("{} tiene {} páginas", libro.titulo, libro.paginas);

    let otro = Libro { titulo: String::from("Tomo 2"), ..libro.clone() };
    println!("{otro:?}");
}
```
```salida
Rust a fondo tiene 300 páginas
Libro { titulo: "Tomo 2", paginas: 300, leido: true }
```

- `#[derive(Debug, Clone)]` le pide al compilador que escriba por ti el código para mostrarlo con `{:?}` y para clonarlo.
- `..libro.clone()` rellena los campos que no mencionaste.
- Si una variable se llama igual que el campo, puedes abreviar: `Libro { titulo, paginas, leido }`.

El struct es dueño de sus campos. Cuando él se libera, ellos también.

También hay structs de tupla, sin nombres de campo: `struct Metros(f64);`. Parecen poca cosa, pero evitan sumar metros con segundos, porque son tipos distintos.

::: huecos Completa el struct y su creación.
```rust
⟦#[derive(Debug)]⟧
struct Punto {
    x: i32,
    y: i32,
}

fn main() {
    let y = 7;
    let p = Punto { x: 3, ⟦y¦y: y¦y: 7⟧ };
    println!("{p:?}"); // Punto { x: 3, y: 7 }
}
```
> `{:?}` necesita que el tipo implemente `Debug`, y derivarlo es una línea.
:::

::: quiz Con `let b = Libro { leido: true, ..a };`, ¿qué pasa con `a`?
- [ ] Sigue completa
- [x] Su `titulo` se movió a `b`, así que `a` ya no se puede usar entera
- [ ] Se clona automáticamente
> `titulo` es un `String` y se mueve. Los campos `Copy`, como `paginas`, se copian y aún puedes leer `a.paginas`.
:::

::: reto Agrega a `Caja` los campos `ancho`, `alto` y `fondo`, los tres `u32`. Después completa `volumen` y `acostar`, que devuelve una caja nueva con el ancho y el alto intercambiados.
```rust inicio nocompila
#[derive(Debug, Clone, PartialEq)] // PartialEq permite comparar con ==
pub struct Caja {
    // tus campos
}

pub fn volumen(c: &Caja) -> u32 {
    todo!()
}

pub fn acostar(c: &Caja) -> Caja {
    todo!()
}
```
```rust solucion
#[derive(Debug, Clone, PartialEq)] // PartialEq permite comparar con ==
pub struct Caja {
    ancho: u32,
    alto: u32,
    fondo: u32,
}

pub fn volumen(c: &Caja) -> u32 {
    c.ancho * c.alto * c.fondo
}

pub fn acostar(c: &Caja) -> Caja {
    Caja { ancho: c.alto, alto: c.ancho, fondo: c.fondo }
}
```
```rust pruebas
#[test]
fn mide() {
    assert_eq!(volumen(&Caja { ancho: 2, alto: 3, fondo: 4 }), 24);
}

#[test]
fn acostarla_no_cambia_la_original() {
    let c = Caja { ancho: 2, alto: 5, fondo: 1 };
    let a = acostar(&c);
    assert_eq!(a, Caja { ancho: 5, alto: 2, fondo: 1 });
    assert_eq!(volumen(&a), volumen(&c));
    assert_eq!(acostar(&a), c);
}
```
? Cada campo va como `nombre: tipo,` dentro de las llaves del struct.
? A través de la referencia lees los campos con un punto: `c.ancho`.
? `acostar` crea una `Caja { ... }` nueva, con `ancho: c.alto`.
:::

## metodos | Métodos con impl | 8
Las funciones que pertenecen a un tipo van en un bloque `impl`:

```rust
struct Cuenta {
    titular: String,
    saldo: i64,
}

impl Cuenta {
    // Función asociada: no recibe self. Se usa como constructor.
    fn nueva(titular: &str) -> Self {
        Self { titular: titular.to_string(), saldo: 0 }
    }

    fn saldo(&self) -> i64 {
        self.saldo
    }

    fn depositar(&mut self, monto: i64) {
        self.saldo += monto;
    }

    fn cerrar(self) -> String {
        format!("{} retiró {}", self.titular, self.saldo)
    }
}

fn main() {
    let mut c = Cuenta::nueva("Ana");
    c.depositar(50);
    println!("{}", c.saldo());
    println!("{}", c.cerrar());
    // c ya no existe: cerrar se quedó con ella
}
```
```salida
50
Ana retiró 50
```

El primer parámetro cuenta toda la historia:

- `&self` solo mira.
- `&mut self` modifica.
- `self` consume: después de llamarlo, el valor ya no está.

Que `cerrar` tome `self` hace **imposible** depositar en una cuenta cerrada. El error aparece al compilar y no un viernes en la noche.

`Self` es un alias del tipo. `Cuenta::nueva` se llama con `::` porque no parte de una cuenta existente. Por costumbre, el constructor principal se llama `new`.

::: quiz ¿Qué forma de `self` usarías en un método `largo` que solo consulta un dato?
- [ ] `self`
- [x] `&self`
- [ ] `&mut self`
> Pide siempre lo mínimo. Con `&self` se puede llamar aunque solo tengas una referencia de lectura.
:::

::: reto Crea el tipo `Semaforo` con un contador de cupos: `nuevo(n)`, `libres()`, `entrar()` que devuelve `true` si había cupo, y `salir()`, que nunca supera el máximo.
```rust inicio
pub struct Semaforo {
    // tus campos
}

impl Semaforo {
    pub fn nuevo(cupos: u32) -> Self {
        todo!()
    }

    pub fn libres(&self) -> u32 {
        todo!()
    }

    pub fn entrar(&mut self) -> bool {
        todo!()
    }

    pub fn salir(&mut self) {
        todo!()
    }
}
```
```rust solucion
pub struct Semaforo {
    maximo: u32,
    libres: u32,
}

impl Semaforo {
    pub fn nuevo(cupos: u32) -> Self {
        Self { maximo: cupos, libres: cupos }
    }

    pub fn libres(&self) -> u32 {
        self.libres
    }

    pub fn entrar(&mut self) -> bool {
        if self.libres == 0 {
            return false;
        }
        self.libres -= 1;
        true
    }

    pub fn salir(&mut self) {
        if self.libres < self.maximo {
            self.libres += 1;
        }
    }
}
```
```rust pruebas
#[test]
fn se_llena() {
    let mut s = Semaforo::nuevo(1);
    assert!(s.entrar());
    assert!(!s.entrar());
    assert_eq!(s.libres(), 0);
}

#[test]
fn no_pasa_del_maximo() {
    let mut s = Semaforo::nuevo(2);
    s.salir();
    assert_eq!(s.libres(), 2);
}
```
? Necesitas dos campos: el máximo y los que quedan libres.
? Ojo con restar cuando `libres` es 0: un `u32` no puede ser negativo y el programa entraría en panic.
:::

## enums | Enums y match | 17
Un **enum** es un tipo que puede ser una de varias alternativas. Lo potente es que cada alternativa puede llevar sus propios datos:

```rust
enum Figura {
    Circulo(f64),
    Rectangulo { base: f64, altura: f64 },
    Punto,
}

fn area(f: &Figura) -> f64 {
    match f {
        Figura::Circulo(r) => 3.14 * r * r,
        Figura::Rectangulo { base, altura } => base * altura,
        Figura::Punto => 0.0,
    }
}

fn main() {
    let figuras = [
        Figura::Circulo(1.0),
        Figura::Rectangulo { base: 2.0, altura: 3.0 },
        Figura::Punto,
    ];
    for f in &figuras {
        println!("{}", area(f));
    }
}
```
```salida
3.14
6
0
```

`match` compara un valor con varios **patrones** y ejecuta el primero que coincida. Además extrae los datos de adentro.

Y revisa que cubras **todos** los casos. Si mañana agregas `Triangulo`, cada `match` incompleto deja de compilar y te señala exactamente dónde falta trabajo:

```rust error=E0004
enum Luz {
    Roja,
    Amarilla,
    Verde,
}

fn avanzar(l: Luz) -> bool {
    match l {
        Luz::Verde => true,
        Luz::Roja => false,
    }
}

fn main() {
    println!("{}", avanzar(Luz::Amarilla));
}
```

Un `_` cubre «todo lo demás». Es cómodo, pero apaga esa alarma. Úsalo cuando de verdad te dé igual qué más pueda aparecer.

> Diseña para que los estados imposibles no se puedan escribir. En vez de un struct con `conectado: bool` y `sesion: Option<String>`, que admite combinaciones absurdas, usa `enum Estado { Desconectado, Conectado { sesion: String } }`.

::: quiz Agregas una variante a un enum y diez `match` dejan de compilar. ¿Qué significa?
- [ ] Que conviene poner `_` en todos
- [x] Que el compilador encontró los diez lugares donde falta decidir qué hacer
- [ ] Que los enums no se pueden modificar
> Es una de las razones por las que cambiar código grande en Rust da tranquilidad.
:::

::: salida ¿Qué imprime?
```rust
fn clasificar(n: i32) -> &'static str {
    match n {
        0 => "cero",
        1..=9 => "un dígito",
        x if x < 0 => "negativo",
        _ => "grande",
    }
}

fn main() {
    println!("{}, {}, {}", clasificar(7), clasificar(-3), clasificar(10));
}
```
```salida
un dígito, negativo, grande
```
> Los patrones pueden ser rangos y llevar una condición extra con `if`. Se prueban en orden.
:::

::: huecos Completa el `match` que extrae los datos de cada mensaje.
```rust
enum Mensaje {
    Texto(String),
    Mover { x: i32, y: i32 },
    Salir,
}

fn describir(m: &Mensaje) -> String {
    ⟦match⟧ m {
        Mensaje::Texto(⟦t⟧) => format!("dice {t}"),
        Mensaje::Mover { ⟦x, y¦x, ..⟧ } => format!("va a {x}"),
        Mensaje::Salir ⟦=>⟧ "se va".to_string(),
    }
}

fn main() {
    println!("{}", describir(&Mensaje::Mover { x: 1, y: 2 })); // va a 1
}
```
> Con `..` ignoras los campos que no necesitas. Así también evitas la advertencia por `y` sin usar.
:::

::: reto Aplica los movimientos a un saldo, en orden. Un depósito suma y un retiro resta. Una transferencia resta el monto más 500 de comisión, salvo que `a` sea `"ahorros"`: esas no cobran comisión.
```rust inicio
pub enum Movimiento {
    Deposito(i64),
    Retiro(i64),
    Transferencia { a: String, monto: i64 },
}

pub fn saldo_final(inicial: i64, movimientos: &[Movimiento]) -> i64 {
    todo!()
}
```
```rust solucion
pub enum Movimiento {
    Deposito(i64),
    Retiro(i64),
    Transferencia { a: String, monto: i64 },
}

pub fn saldo_final(inicial: i64, movimientos: &[Movimiento]) -> i64 {
    let mut saldo = inicial;
    for m in movimientos {
        match m {
            Movimiento::Deposito(n) => saldo += n,
            Movimiento::Retiro(n) => saldo -= n,
            Movimiento::Transferencia { a, monto } if a == "ahorros" => saldo -= monto,
            Movimiento::Transferencia { monto, .. } => saldo -= monto + 500,
        }
    }
    saldo
}
```
```rust pruebas
#[cfg(test)]
mod pruebas {
    use super::*;
    use Movimiento::*;

    #[test]
    fn suma_y_resta() {
        assert_eq!(saldo_final(1000, &[Deposito(500), Retiro(200)]), 1300);
        assert_eq!(saldo_final(1000, &[]), 1000);
    }

    #[test]
    fn comision() {
        let a_ana = Transferencia { a: "Ana".to_string(), monto: 1000 };
        let a_ahorros = Transferencia { a: "ahorros".to_string(), monto: 1000 };
        assert_eq!(saldo_final(5000, &[a_ana]), 3500);
        assert_eq!(saldo_final(5000, &[a_ahorros]), 4000);
    }
}
```
? Un `match` dentro de un `for`, con un brazo por variante.
? Un brazo puede llevar una condición: `Transferencia { a, monto } if a == "ahorros" => ...`.
? Con `Transferencia { monto, .. }` tomas solo el campo que te interesa.
:::

## option | Option: cuando puede no haber nada | 15
Muchos lenguajes usan `null` para «no hay valor», y olvidarse de revisarlo rompe programas a diario. Rust no tiene `null`. Tiene un enum:

```rust fragmento
enum Option<T> {
    Some(T),
    None,
}
```

La `T` significa «cualquier tipo». Un `Option<String>` **no es** un `String`: el compilador te obliga a abrir la caja y pensar en el caso vacío.

```rust
fn buscar(nombres: &[&str], letra: char) -> Option<usize> {
    for (i, n) in nombres.iter().enumerate() {
        if n.starts_with(letra) {
            return Some(i);
        }
    }
    None
}

fn main() {
    let nombres = ["Ana", "Beto", "Caro"];
    match buscar(&nombres, 'B') {
        Some(i) => println!("Está en {i}"),
        None => println!("No está"),
    }

    // Si solo te interesa un caso
    if let Some(i) = buscar(&nombres, 'C') {
        println!("Caro está en {i}");
    }

    // Un valor por defecto
    println!("{}", buscar(&nombres, 'Z').unwrap_or(99));
}
```
```salida
Está en 1
Caro está en 2
99
```

`let else` es ideal para salir temprano y dejar el camino principal sin sangrías:

```rust
fn primer_numero(texto: &str) -> i32 {
    let Some(palabra) = texto.split(' ').next() else {
        return 0;
    };
    let Ok(n) = palabra.parse() else {
        return 0;
    };
    n
}

fn main() {
    println!("{} {}", primer_numero("42 gatos"), primer_numero("gatos"));
}
```
```salida
42 0
```

### Transformar sin abrir la caja
```rust
fn main() {
    let precio: Option<u32> = Some(100);
    let con_iva = precio.map(|p| p * 119 / 100);
    println!("{con_iva:?}");
    println!("{:?}", precio.filter(|p| *p > 500));
    println!("{:?}", precio.and_then(|p| p.checked_sub(200)));
}
```
```salida
Some(119)
None
None
```

`map` aplica una operación si hay algo. `and_then` encadena operaciones que también pueden devolver `None`. Lo que está entre barras, `|p| ...`, es una función sin nombre; pronto le dedicamos una lección.

> `unwrap()` saca el valor o detiene el programa si es `None`. En ejemplos y pruebas está bien. En código real prefiere `expect("explica por qué nunca falla")` o maneja el caso.

::: salida ¿Qué imprime?
```rust
fn main() {
    let a: Option<i32> = Some(4);
    let b: Option<i32> = None;
    println!("{:?} {:?} {}", a.map(|x| x * 2), b.map(|x| x * 2), b.unwrap_or(1));
}
```
```salida
Some(8) None 1
```
> `map` sobre `None` no hace nada y sigue siendo `None`.
:::

::: quiz ¿Por qué `Option<i32>` es más seguro que un `null`?
- [ ] Porque ocupa menos memoria
- [x] Porque no puedes usarlo como `i32` sin decidir antes qué hacer con `None`
- [ ] Porque nunca está vacío
> El tipo hace visible la posibilidad de ausencia, y el compilador no deja pasarla por alto.
:::

::: huecos Usa `let else` para salir si no hay nombre.
```rust
fn saludar(nombre: Option<&str>) -> String {
    let ⟦Some(n)⟧ = nombre ⟦else⟧ {
        return "Hola, desconocido".to_string();
    };
    format!("Hola, {n}")
}

fn main() {
    println!("{} / {}", saludar(Some("Ana")), saludar(None));
}
```
> El bloque del `else` tiene que salir: con `return`, `break`, `continue` o un `panic!`.
:::

::: reto Escribe `segundo_mayor`: el segundo valor más alto **distinto**. En `[9, 9, 4]` es 4. Si no existe, `None`.
```rust inicio
pub fn segundo_mayor(v: &[i32]) -> Option<i32> {
    todo!()
}
```
```rust solucion
pub fn segundo_mayor(v: &[i32]) -> Option<i32> {
    let mut primero: Option<i32> = None;
    let mut segundo: Option<i32> = None;
    for &n in v {
        if primero.is_none_or(|p| n > p) {
            segundo = primero;
            primero = Some(n);
        } else if Some(n) != primero && segundo.is_none_or(|s| n > s) {
            segundo = Some(n);
        }
    }
    segundo
}
```
```rust pruebas
#[test]
fn hay_segundo() {
    assert_eq!(segundo_mayor(&[3, 9, 7]), Some(7));
    assert_eq!(segundo_mayor(&[9, 9, 4]), Some(4));
    assert_eq!(segundo_mayor(&[-5, -1, -3]), Some(-3));
    assert_eq!(segundo_mayor(&[1, 2]), Some(1));
}

#[test]
fn no_hay() {
    assert_eq!(segundo_mayor(&[]), None);
    assert_eq!(segundo_mayor(&[5, 5, 5]), None);
}
```
? Lleva dos variables `Option<i32>`, el primero y el segundo, y empieza ambas en `None`.
? Cuando aparece uno más alto que el primero, el primero de antes pasa a ser el segundo.
? `opcion.is_none_or(|x| n > x)` da `true` si está vacía o si `n` supera lo que hay adentro. Un `match` también sirve.
:::

## patrones | Patrones a fondo | 7
Los patrones aparecen por todo Rust: en `match`, `let`, `if let`, `for` y hasta en los parámetros. Estos son los que más rinden:

```rust
fn describir(v: &[i32]) -> String {
    match v {
        [] => "vacío".into(),
        [x] => format!("solo {x}"),
        [a, .., z] if a == z => format!("empieza y termina en {a}"),
        [a, resto @ ..] => format!("{a} y {} más", resto.len()),
    }
}

fn main() {
    println!("{}", describir(&[]));
    println!("{}", describir(&[5]));
    println!("{}", describir(&[1, 2, 1]));
    println!("{}", describir(&[1, 2, 3]));

    let edad = 15;
    match edad {
        0 | 1 => println!("bebé"),
        n @ 13..=17 => println!("adolescente de {n}"),
        _ => println!("otra edad"),
    }
}
```
```salida
vacío
solo 5
empieza y termina en 1
1 y 2 más
adolescente de 15
```

- `|` une alternativas.
- `n @ 13..=17` guarda el valor **y** revisa que esté en el rango.
- `[a, resto @ ..]` separa el primero del resto.

Para una pregunta de sí o no, `matches!` lo resume: `matches!(luz, Luz::Roja | Luz::Amarilla)`.

Y desde la edición 2024 puedes encadenar condiciones con `if let`:

```rust
fn main() {
    let dato = Some("42");
    if let Some(t) = dato && let Ok(n) = t.parse::<i32>() && n > 10 {
        println!("{n} sirve");
    }
}
```
```salida
42 sirve
```

::: salida ¿Qué imprime?
```rust
fn main() {
    let punto = (0, 5);
    let texto = match punto {
        (0, 0) => "origen".to_string(),
        (0, y) => format!("eje y en {y}"),
        (x, 0) => format!("eje x en {x}"),
        _ => "otro lado".to_string(),
    };
    println!("{texto}");
}
```
```salida
eje y en 5
```
> El segundo patrón exige que `x` sea 0 y captura cualquier `y`.
:::

::: reto Modela una calculadora. Completa `evaluar` para que recorra la expresión y devuelva `None` si hay una división por cero.
```rust inicio
pub enum Expr {
    Num(i64),
    Suma(Box<Expr>, Box<Expr>),
    Mult(Box<Expr>, Box<Expr>),
    Div(Box<Expr>, Box<Expr>),
}

pub fn evaluar(e: &Expr) -> Option<i64> {
    // Box<Expr> es un puntero al montón. Puedes pasarlo tal cual: evaluar(a)
    todo!()
}
```
```rust solucion
pub enum Expr {
    Num(i64),
    Suma(Box<Expr>, Box<Expr>),
    Mult(Box<Expr>, Box<Expr>),
    Div(Box<Expr>, Box<Expr>),
}

pub fn evaluar(e: &Expr) -> Option<i64> {
    match e {
        Expr::Num(n) => Some(*n),
        Expr::Suma(a, b) => evaluar(a)?.checked_add(evaluar(b)?),
        Expr::Mult(a, b) => evaluar(a)?.checked_mul(evaluar(b)?),
        Expr::Div(a, b) => evaluar(a)?.checked_div(evaluar(b)?),
    }
}
```
```rust pruebas
#[cfg(test)]
mod pruebas {
    use super::*;
    use Expr::*;

    fn n(x: i64) -> Box<Expr> {
        Box::new(Num(x))
    }

    #[test]
    fn opera() {
        // (2 + 3) * 4
        let e = Mult(Box::new(Suma(n(2), n(3))), n(4));
        assert_eq!(evaluar(&e), Some(20));
    }

    #[test]
    fn division_por_cero() {
        let e = Suma(n(1), Box::new(Div(n(1), n(0))));
        assert_eq!(evaluar(&e), None);
    }
}
```
? Un `match` con cuatro brazos. En los tres últimos, evalúa primero los dos lados.
? El signo `?` después de un `Option` significa: si es `None`, sal de la función devolviendo `None`; si no, dame el valor.
? `a.checked_div(b)` devuelve `None` cuando `b` es 0.
:::
