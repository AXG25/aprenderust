# Colecciones y errores | 2 | Listas que crecen, texto, mapas y programas que fallan bien.

## vec | Vec: la lista que crece | 8
`Vec<T>` guarda valores del mismo tipo, uno tras otro, en el montón. Es la colección que usarás el 90 % del tiempo.

```rust
fn main() {
    let mut v = vec![3, 1, 2];
    v.push(9);
    v.sort();
    println!("{v:?} {}", v.len());
    println!("{:?} {:?}", v.first(), v.get(10));
    println!("{:?}", v.pop());

    for x in &mut v {
        *x *= 10;
    }
    println!("{v:?}");
}
```
```salida
[1, 2, 3, 9] 4
Some(1) None
Some(9)
[10, 20, 30]
```

`v[10]` detiene el programa si no existe. `v.get(10)` te entrega un `Option` para que decidas.

Hay tres maneras de recorrer:

- `for x in &v` presta cada elemento para leer.
- `for x in &mut v` presta para modificar.
- `for x in v` consume el vector y te da la propiedad de cada elemento.

### Capacidad
Cuando un `Vec` se llena, pide un espacio más grande (normalmente el doble) y muda todo. Si sabes cuántos elementos vienen, reserva de una vez con `Vec::with_capacity(n)`.

La regla de los préstamos te protege justo ahí:

```rust error=E0502
fn main() {
    let mut v = vec![1, 2, 3];
    let primero = &v[0];
    v.push(4); // puede mudar todo a otro lugar
    println!("{primero}");
}
```

::: quiz ¿Qué hace `for x in v` si `v` es un `Vec<String>`?
- [ ] Presta cada texto y `v` sigue disponible después
- [x] Consume `v`: cada `x` es dueño de su texto
- [ ] Clona cada texto
> Para conservar el vector usa `for x in &v`.
:::

::: salida ¿Qué imprime?
```rust
fn main() {
    let mut v = vec![5, 6, 7, 8];
    v.remove(1);
    v.retain(|x| x % 2 == 1);
    v.insert(0, 1);
    println!("{v:?}");
}
```
```salida
[1, 5, 7]
```
> `remove(1)` quita el 6, `retain` conserva los impares (5 y 7) e `insert(0, 1)` pone el 1 al inicio.
:::

::: reto Escribe `sin_repetidos`: devuelve los valores en su orden original, dejando solo la primera aparición de cada uno.
```rust inicio
pub fn sin_repetidos(v: &[i32]) -> Vec<i32> {
    todo!()
}
```
```rust solucion
use std::collections::HashSet;

pub fn sin_repetidos(v: &[i32]) -> Vec<i32> {
    let mut vistos = HashSet::new();
    let mut salida = Vec::new();
    for &x in v {
        if vistos.insert(x) {
            salida.push(x);
        }
    }
    salida
}
```
```rust pruebas
#[test]
fn conserva_el_orden() {
    assert_eq!(sin_repetidos(&[3, 1, 3, 2, 1]), vec![3, 1, 2]);
    assert_eq!(sin_repetidos(&[]), Vec::<i32>::new());
}
```
? Puedes empezar con `salida.contains(&x)`. Funciona, aunque revisa toda la lista en cada vuelta.
? `HashSet::insert` devuelve `true` solo si el valor no estaba. Con eso resuelves en una pasada.
:::

## texto | Texto y UTF-8 | 8
Los textos de Rust son siempre UTF-8 válido. Una letra puede ocupar entre 1 y 4 bytes, y eso explica algo que sorprende a todos:

```rust
fn main() {
    let s = "año";
    println!("{} bytes", s.len());
    println!("{} caracteres", s.chars().count());
    for c in s.chars() {
        print!("[{c}]");
    }
    println!();
}
```
```salida
4 bytes
3 caracteres
[a][ñ][o]
```

Por eso `s[0]` no compila: ¿querías el byte o la letra? Rust te pide decirlo: `s.bytes()`, `s.chars()` o un trozo `&s[0..1]`. Si el trozo corta una letra por la mitad, el programa se detiene.

Construir textos:

```rust
fn main() {
    let mut s = String::new();
    s.push_str("sal");
    s.push('!');
    let t = format!("{s} y {}", "mar".to_uppercase());
    println!("{t}");

    let linea = "  ana, beto ,caro ";
    let nombres: Vec<&str> = linea.split(',').map(|x| x.trim()).collect();
    println!("{nombres:?} {}", nombres.join("-"));
    println!("{}", "uno dos".replace("dos", "2"));
}
```
```salida
sal! y MAR
["ana", "beto", "caro"] ana-beto-caro
uno 2
```

`split` no copia nada: cada nombre es un `&str` que apunta a `linea`. Separar un archivo de un gigabyte no duplica el gigabyte.

> Un «carácter» para una persona puede ser varios `char`: la bandera 🇨🇴 son dos. Si necesitas contar lo que ve el usuario, existe la librería `unicode-segmentation`.

::: quiz ¿Cuánto da `"ñandú".len()`?
- [ ] 5
- [ ] 6
- [x] 7
> `len` cuenta bytes. `ñ` y `ú` ocupan dos cada una: 2 + 1 + 1 + 1 + 2 = 7.
:::

::: reto Escribe `es_palindromo`: ignora espacios, signos y mayúsculas. Debe funcionar con tildes tal como vienen.
```rust inicio
pub fn es_palindromo(texto: &str) -> bool {
    todo!()
}
```
```rust solucion
pub fn es_palindromo(texto: &str) -> bool {
    let letras: Vec<char> = texto
        .chars()
        .filter(|c| c.is_alphanumeric())
        .flat_map(|c| c.to_lowercase())
        .collect();
    letras.iter().eq(letras.iter().rev())
}
```
```rust pruebas
#[test]
fn si() {
    assert!(es_palindromo("Anita lava la tina"));
    assert!(es_palindromo("¡Ñoñ!"));
    assert!(es_palindromo(""));
}

#[test]
fn no() {
    assert!(!es_palindromo("Rust"));
}
```
? Primero arma un `Vec<char>` solo con las letras, en minúscula.
? `c.is_alphanumeric()` dice si es letra o número. `c.to_lowercase()` puede dar varios caracteres, por eso conviene `flat_map` o un `for` interno.
? Luego compara el vector con su versión al revés.
:::

## hashmap | HashMap: buscar por clave | 14
Un `HashMap<K, V>` asocia claves con valores y encuentra cualquiera casi al instante, sin importar el tamaño:

```rust
use std::collections::HashMap;

fn main() {
    let mut edades = HashMap::new();
    edades.insert("Ana", 30);
    edades.insert("Beto", 25);
    edades.insert("Ana", 31); // reemplaza

    println!("{:?} {:?}", edades.get("Ana"), edades.get("Zoe"));
    println!("{}", edades.contains_key("Beto"));
    edades.remove("Beto");
    println!("{}", edades.len());
}
```
```salida
Some(31) None
true
1
```

`use` trae un nombre de un módulo para no escribir la ruta completa.

### entry: si está, úsalo; si no, créalo
Este patrón lo usarás todo el tiempo:

```rust
use std::collections::HashMap;

fn main() {
    let texto = "sol mar sol luna mar sol";
    let mut cuenta: HashMap<&str, i32> = HashMap::new();
    for palabra in texto.split(' ') {
        *cuenta.entry(palabra).or_insert(0) += 1;
    }
    let mut lista: Vec<_> = cuenta.into_iter().collect();
    lista.sort_by(|a, b| b.1.cmp(&a.1));
    println!("{lista:?}");
}
```
```salida
[("sol", 3), ("mar", 2), ("luna", 1)]
```

`or_insert(0)` devuelve una referencia `&mut` al valor, y con `*` lo aumentas. Busca una sola vez en lugar de dos.

El recorrido de un `HashMap` no tiene orden fijo. Si lo necesitas ordenado por clave, usa `BTreeMap`. Si solo quieres saber «¿está o no está?», usa `HashSet`.

::: huecos Agrupa las palabras por su largo.
```rust
use std::collections::HashMap;

fn main() {
    let mut grupos: HashMap<usize, Vec<&str>> = HashMap::⟦new⟧();
    for p in ["sol", "mar", "luna"] {
        grupos.⟦entry⟧(p.len()).⟦or_default()¦or_insert_with(Vec::new)¦or_insert(vec![])⟧.push(p);
    }
    println!("{:?}", grupos.get(&3)); // Some(["sol", "mar"])
}
```
> `or_default()` crea el valor por defecto del tipo, que para `Vec` es la lista vacía.
:::

::: quiz Necesitas recorrer usuarios siempre en orden alfabético por nombre. ¿Qué usas?
- [ ] `HashMap`
- [x] `BTreeMap`
- [ ] `HashSet`
> `BTreeMap` mantiene las claves ordenadas y además permite pedir rangos: `mapa.range("a".."c")`.
:::

::: reto Vende `n` unidades de un producto. Si no existe o no alcanza, devuelve `false` sin cambiar nada. Si alcanza, réstalas y, cuando queden 0, quita el producto del inventario.
```rust inicio
use std::collections::HashMap;

pub fn vender(inventario: &mut HashMap<String, u32>, producto: &str, n: u32) -> bool {
    todo!()
}
```
```rust solucion
use std::collections::HashMap;

pub fn vender(inventario: &mut HashMap<String, u32>, producto: &str, n: u32) -> bool {
    let Some(quedan) = inventario.get_mut(producto) else {
        return false;
    };
    if *quedan < n {
        return false;
    }
    *quedan -= n;
    if *quedan == 0 {
        inventario.remove(producto);
    }
    true
}
```
```rust pruebas
#[cfg(test)]
mod pruebas {
    use super::*;

    fn inventario() -> HashMap<String, u32> {
        HashMap::from([("pan".to_string(), 3), ("café".to_string(), 1)])
    }

    #[test]
    fn vende() {
        let mut i = inventario();
        assert!(vender(&mut i, "pan", 2));
        assert_eq!(i.get("pan"), Some(&1));
    }

    #[test]
    fn no_alcanza_o_no_existe() {
        let mut i = inventario();
        assert!(!vender(&mut i, "pan", 4));
        assert!(!vender(&mut i, "queso", 1));
        assert_eq!(i, inventario());
    }

    #[test]
    fn lo_agotado_desaparece() {
        let mut i = inventario();
        assert!(vender(&mut i, "café", 1));
        assert!(!i.contains_key("café"));
    }
}
```
? `get_mut` devuelve un `Option<&mut u32>`: el valor, prestado para cambiarlo.
? Con `let Some(quedan) = ... else { return false; };` sales temprano si no existe.
? Revisa que alcance antes de restar y quita el producto al final, con `remove`.
:::

## result | Result y el operador ? | 16
Hay dos clases de problemas. Los **errores esperables** (el archivo no existe, el usuario escribió letras en vez de números) se devuelven como un valor:

```rust fragmento
enum Result<T, E> {
    Ok(T),
    Err(E),
}
```

Los **errores del programador** (un índice imposible, una promesa rota) usan `panic!`, que detiene todo.

```rust
fn main() {
    let bien: Result<i32, _> = "42".parse::<i32>();
    let mal = "cuarenta".parse::<i32>();
    println!("{bien:?}");
    match mal {
        Ok(n) => println!("{n}"),
        Err(e) => println!("Error: {e}"),
    }
}
```
```salida
Ok(42)
Error: invalid digit found in string
```

No hay excepciones que aparezcan de la nada. Si una función puede fallar, su firma lo dice, y el compilador te avisa cuando ignoras un `Result`.

### El operador ?
Revisar cada resultado con `match` cansa. `?` hace lo mismo en un carácter: si es `Ok`, saca el valor; si es `Err`, sale de la función devolviendo ese error.

```rust
use std::num::ParseIntError;

fn sumar(a: &str, b: &str) -> Result<i32, ParseIntError> {
    let x: i32 = a.parse()?;
    let y: i32 = b.parse()?;
    Ok(x + y)
}

fn main() {
    println!("{:?}", sumar("2", "3"));
    println!("{}", sumar("2", "tres").is_err());
}
```
```salida
Ok(5)
true
```

`?` solo sirve dentro de funciones que devuelven `Result` u `Option`. `main` también puede devolver un `Result`:

```rust
use std::error::Error;

fn main() -> Result<(), Box<dyn Error>> {
    let n: i32 = "10".parse()?;
    let f: f64 = "2.5".parse()?; // otro tipo de error, y también funciona
    println!("{}", n as f64 * f);
    Ok(())
}
```
```salida
25
```

`Box<dyn Error>` significa «cualquier error». Es cómodo para programas pequeños.

::: quiz ¿Qué hace `?` cuando encuentra un `Err(e)`?
- [ ] Imprime el error y sigue
- [ ] Detiene el programa
- [x] Devuelve `Err(e)` desde la función actual
> Y además convierte `e` al tipo de error de la función si existe la conversión. Eso lo aprovechas en la siguiente lección.
:::

::: huecos Lee `clave=valor` y devuelve el número.
```rust
use std::error::Error;

fn leer(linea: &str) -> ⟦Result⟧<i32, Box<dyn Error>> {
    let (_, valor) = linea.split_once('=').ok_or("falta el =")⟦?⟧;
    ⟦Ok⟧(valor.trim().parse()⟦?⟧)
}

fn main() {
    println!("{:?} {}", leer("puerto = 80").ok(), leer("puerto").is_err()); // Some(80) true
}
```
> `ok_or` convierte un `Option` en `Result`. Un `&str` se convierte solo en `Box<dyn Error>` gracias a `?`.
:::

::: salida ¿Qué imprime?
```rust
fn main() {
    let textos = ["1", "x", "3"];
    let todos: Result<Vec<i32>, _> = textos.iter().map(|t| t.parse::<i32>()).collect();
    let buenos: Vec<i32> = textos.iter().filter_map(|t| t.parse().ok()).collect();
    println!("{} {buenos:?}", todos.is_ok());
}
```
```salida
false [1, 3]
```
> `collect` hacia un `Result` se detiene en el primer error. `filter_map` con `ok()` descarta los que fallan.
:::

::: reto Escribe `sumar_linea`: suma números separados por comas, aunque tengan espacios alrededor. Si alguno no sirve, el error dice cuál: `"«x» no es un número"`.
```rust inicio
pub fn sumar_linea(linea: &str) -> Result<i32, String> {
    todo!()
}
```
```rust solucion
pub fn sumar_linea(linea: &str) -> Result<i32, String> {
    let mut total = 0;
    for parte in linea.split(',') {
        let parte = parte.trim();
        let n: i32 = parte.parse().map_err(|_| format!("«{parte}» no es un número"))?;
        total += n;
    }
    Ok(total)
}
```
```rust pruebas
#[test]
fn suma() {
    assert_eq!(sumar_linea("1, 2,3"), Ok(6));
    assert_eq!(sumar_linea(" -4 "), Ok(-4));
}

#[test]
fn dice_cual_fallo() {
    assert_eq!(sumar_linea("1, dos, 3"), Err("«dos» no es un número".to_string()));
    assert_eq!(sumar_linea("1,,3"), Err("«» no es un número".to_string()));
}
```
? Separa con `split(',')` y limpia cada parte con `trim()`.
? `parse()` devuelve su propio error. `map_err(|_| format!(...))` lo cambia por tu texto.
? Después de `map_err` pon `?`, y al final devuelve `Ok(total)`.
:::

## errores-propios | Tus propios errores | 9
En un programa serio, quien llama a tu función necesita distinguir qué falló. Un enum lo dice perfecto:

```rust
use std::{fmt, num::ParseIntError};

#[derive(Debug)]
enum ErrorConfig {
    Falta(String),
    Numero(ParseIntError),
}

impl fmt::Display for ErrorConfig {
    fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
        match self {
            Self::Falta(clave) => write!(f, "falta la clave «{clave}»"),
            Self::Numero(e) => write!(f, "número inválido: {e}"),
        }
    }
}

impl std::error::Error for ErrorConfig {}

// Esto le enseña a ? cómo convertir un error en otro.
impl From<ParseIntError> for ErrorConfig {
    fn from(e: ParseIntError) -> Self {
        Self::Numero(e)
    }
}

fn puerto(texto: &str) -> Result<u16, ErrorConfig> {
    let valor = texto
        .strip_prefix("puerto=")
        .ok_or_else(|| ErrorConfig::Falta("puerto".into()))?;
    Ok(valor.parse()?) // ParseIntError se convierte solo
}

fn main() {
    println!("{:?}", puerto("puerto=8080").unwrap());
    println!("{}", puerto("host=x").unwrap_err());
    println!("{}", puerto("puerto=99999").unwrap_err());
}
```
```salida
8080
falta la clave «puerto»
número inválido: number too large to fit in target type
```

Los `impl ... for ...` son *traits*, el tema del próximo módulo. Por ahora quédate con la idea: `Display` para mostrarlo, `From` para que `?` convierta.

Es bastante texto repetitivo, así que casi todo el mundo usa dos librerías:

- **thiserror**, para librerías: genera `Display` y `From` a partir de anotaciones.
- **anyhow**, para aplicaciones: un error que acepta todo y deja agregar contexto.

```rust crate=thiserror,anyhow
use anyhow::Context;

#[derive(Debug, thiserror::Error)]
enum ErrorPago {
    #[error("saldo insuficiente: faltan {0}")]
    SinSaldo(u32),
    #[error("monto inválido")]
    Monto(#[from] std::num::ParseIntError),
}

fn pagar(monto: &str, saldo: u32) -> Result<u32, ErrorPago> {
    let m: u32 = monto.parse()?;
    saldo.checked_sub(m).ok_or(ErrorPago::SinSaldo(m.saturating_sub(saldo)))
}

fn main() -> anyhow::Result<()> {
    println!("{}", pagar("30", 100).context("pagando la cuenta")?);
    println!("{}", pagar("130", 100).unwrap_err());
    Ok(())
}
```
```salida
70
saldo insuficiente: faltan 30
```

> ¿`panic!` o `Result`? Si quien llama puede hacer algo al respecto, `Result`. Si seguir significaría que tu programa tiene un bug, `panic!`.

::: quiz ¿Para qué sirve `impl From<ParseIntError> for MiError`?
- [ ] Para imprimir el error bonito
- [x] Para que `?` convierta un `ParseIntError` en `MiError` automáticamente
- [ ] Para que `MiError` se pueda clonar
> `?` llama a `From::from` sobre el error antes de devolverlo.
:::

::: reto Escribe `leer_hora`, que convierte `"HH:MM"` en minutos desde la medianoche y dice exactamente qué falló.
```rust inicio
#[derive(Debug, PartialEq)]
pub enum ErrorHora {
    Formato,          // no tiene la forma A:B
    Numero,           // alguna parte no es un número
    FueraDeRango,     // hora > 23 o minutos > 59
}

pub fn leer_hora(texto: &str) -> Result<u32, ErrorHora> {
    todo!()
}
```
```rust solucion
#[derive(Debug, PartialEq)]
pub enum ErrorHora {
    Formato,
    Numero,
    FueraDeRango,
}

pub fn leer_hora(texto: &str) -> Result<u32, ErrorHora> {
    let (h, m) = texto.split_once(':').ok_or(ErrorHora::Formato)?;
    let h: u32 = h.parse().map_err(|_| ErrorHora::Numero)?;
    let m: u32 = m.parse().map_err(|_| ErrorHora::Numero)?;
    if h > 23 || m > 59 {
        return Err(ErrorHora::FueraDeRango);
    }
    Ok(h * 60 + m)
}
```
```rust pruebas
#[test]
fn validas() {
    assert_eq!(leer_hora("00:00"), Ok(0));
    assert_eq!(leer_hora("23:59"), Ok(1439));
}

#[test]
fn invalidas() {
    assert_eq!(leer_hora("1230"), Err(ErrorHora::Formato));
    assert_eq!(leer_hora("ab:10"), Err(ErrorHora::Numero));
    assert_eq!(leer_hora("24:00"), Err(ErrorHora::FueraDeRango));
}
```
? `texto.split_once(':')` te da un `Option` con las dos partes.
? `map_err(|_| ErrorHora::Numero)` cambia un error por otro y te deja usar `?`.
:::
