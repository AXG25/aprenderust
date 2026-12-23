# Proyecto: las cuentas del paseo | 2 | Un programa que lee un archivo y dice quién le debe a quién.

## cuentas-leer | Paso 1: de una línea a un dato | 15
Tres amigos vuelven de un paseo. Cada uno pagó cosas distintas y nadie sabe quién le debe a quién. Tu programa leerá un archivo así:

```consola
# Paseo a la playa
Ana, 60000, almuerzo
Beto, 30000, gasolina
Ana, 15000, helados
Caro, 0, nada
```

Y responderá esto:

```consola
Beto le paga 5.000 a Ana
Caro le paga 35.000 a Ana
```

El camino, en cinco pasos:

- **1.** Convertir una línea en un `Gasto`.
- **2.** Leer el archivo entero y decir en qué línea está el error.
- **3.** Calcular el saldo de cada persona.
- **4.** Decidir los pagos.
- **5.** Mostrarlo bonito y juntar el programa.

### Tu tipo con parse
Ya usaste `"42".parse::<i32>()`. Funciona porque `i32` implementa el trait `FromStr`. Si lo implementas para tu tipo, `parse` también lo sabe crear:

```rust
use std::str::FromStr;

#[derive(Debug)]
struct Punto {
    x: i32,
    y: i32,
}

impl FromStr for Punto {
    type Err = String;

    fn from_str(texto: &str) -> Result<Self, Self::Err> {
        let (x, y) = texto.split_once(',').ok_or("falta la coma")?;
        let numero = |t: &str| t.trim().parse::<i32>().map_err(|e| e.to_string());
        Ok(Punto { x: numero(x)?, y: numero(y)? })
    }
}

fn main() {
    println!("{:?}", "3, 4".parse::<Punto>());
    println!("{:?}", "3".parse::<Punto>());
}
```
```salida
Ok(Punto { x: 3, y: 4 })
Err("falta la coma")
```

> Convierte el texto en tipos lo antes posible, en la entrada del programa. De ahí en adelante trabajas con datos que ya sabes que son correctos.

::: reto Implementa `FromStr` para `Gasto`, a partir de `"Ana, 60000, almuerzo"`. Quita los espacios de los lados. Si no hay tres partes o el nombre está vacío, el error es `Formato`. Si el monto no es un número, es `Monto` con lo que venía escrito.
```rust inicio
use std::str::FromStr;

#[derive(Debug, Clone, PartialEq)]
pub struct Gasto {
    pub quien: String,
    pub monto: u32,
    pub motivo: String,
}

#[derive(Debug, PartialEq)]
pub enum ErrorGasto {
    Formato,
    Monto(String),
}

impl FromStr for Gasto {
    type Err = ErrorGasto;

    fn from_str(linea: &str) -> Result<Self, Self::Err> {
        todo!()
    }
}
```
```rust solucion
use std::str::FromStr;

#[derive(Debug, Clone, PartialEq)]
pub struct Gasto {
    pub quien: String,
    pub monto: u32,
    pub motivo: String,
}

#[derive(Debug, PartialEq)]
pub enum ErrorGasto {
    Formato,
    Monto(String),
}

impl FromStr for Gasto {
    type Err = ErrorGasto;

    fn from_str(linea: &str) -> Result<Self, Self::Err> {
        let partes: Vec<&str> = linea.split(',').map(|p| p.trim()).collect();
        let [quien, monto, motivo] = partes[..] else {
            return Err(ErrorGasto::Formato);
        };
        if quien.is_empty() {
            return Err(ErrorGasto::Formato);
        }
        Ok(Gasto {
            quien: quien.to_string(),
            monto: monto.parse().map_err(|_| ErrorGasto::Monto(monto.to_string()))?,
            motivo: motivo.to_string(),
        })
    }
}
```
```rust pruebas
#[test]
fn lee_una_linea() {
    let g: Gasto = " Ana , 60000, almuerzo en la playa ".parse().unwrap();
    assert_eq!(g, Gasto { quien: "Ana".into(), monto: 60000, motivo: "almuerzo en la playa".into() });
}

#[test]
fn explica_el_error() {
    let error = |t: &str| t.parse::<Gasto>().unwrap_err();
    assert_eq!(error("Ana, 60000"), ErrorGasto::Formato);
    assert_eq!(error("Ana, 1, a, b"), ErrorGasto::Formato);
    assert_eq!(error(", 100, pan"), ErrorGasto::Formato);
    assert_eq!(error("Ana, mil, pan"), ErrorGasto::Monto("mil".into()));
    assert_eq!(error("Ana, -5, pan"), ErrorGasto::Monto("-5".into()));
}
```
? Separa por comas, limpia cada parte y júntalas en un `Vec<&str>`.
? `let [quien, monto, motivo] = partes[..] else { return Err(...) };` exige exactamente tres partes.
? El monto: `monto.parse().map_err(|_| ErrorGasto::Monto(monto.to_string()))?`.
:::

## cuentas-archivo | Paso 2: el archivo entero | 12
Un error que solo dice «monto inválido» es inútil en un archivo de cien líneas. El número de línea cuesta poco y ahorra mucho.

`lines()` separa un texto en líneas y `enumerate()` las numera desde 0. Las personas cuentan desde 1:

```rust
fn main() {
    let texto = "uno\n\ntres";
    for (i, linea) in texto.lines().enumerate() {
        println!("{}: {linea:?}", i + 1);
    }
}
```
```salida
1: "uno"
2: ""
3: "tres"
```

::: quiz Quieres saltarte las líneas vacías y numerar bien las demás. ¿Qué orden es correcto?
- [ ] Primero `filter`, después `enumerate`
- [x] Primero `enumerate`, después `filter`
- [ ] Da igual
> Si filtras antes, los números ya no coinciden con las líneas del archivo original.
:::

::: reto Escribe `leer_todos`: convierte cada línea en un `Gasto`. Se salta las vacías y las que empiezan con `#`. En el primer error se detiene y devuelve el número de línea (desde 1) junto con el error.
```rust inicio
use std::str::FromStr;

#[derive(Debug, Clone, PartialEq)]
pub struct Gasto {
    pub quien: String,
    pub monto: u32,
}

impl FromStr for Gasto {
    type Err = String;

    // Versión corta del paso 1, para concentrarte en lo nuevo.
    fn from_str(linea: &str) -> Result<Self, Self::Err> {
        let (quien, resto) = linea.split_once(',').ok_or("faltan comas")?;
        let monto = resto.split(',').next().unwrap_or("").trim();
        let monto = monto.parse().map_err(|_| format!("«{monto}» no es un monto"))?;
        Ok(Gasto { quien: quien.trim().to_string(), monto })
    }
}

pub fn leer_todos(texto: &str) -> Result<Vec<Gasto>, (usize, String)> {
    todo!()
}
```
```rust solucion
use std::str::FromStr;

#[derive(Debug, Clone, PartialEq)]
pub struct Gasto {
    pub quien: String,
    pub monto: u32,
}

impl FromStr for Gasto {
    type Err = String;

    // Versión corta del paso 1, para concentrarte en lo nuevo.
    fn from_str(linea: &str) -> Result<Self, Self::Err> {
        let (quien, resto) = linea.split_once(',').ok_or("faltan comas")?;
        let monto = resto.split(',').next().unwrap_or("").trim();
        let monto = monto.parse().map_err(|_| format!("«{monto}» no es un monto"))?;
        Ok(Gasto { quien: quien.trim().to_string(), monto })
    }
}

pub fn leer_todos(texto: &str) -> Result<Vec<Gasto>, (usize, String)> {
    texto
        .lines()
        .enumerate()
        .map(|(i, linea)| (i + 1, linea.trim()))
        .filter(|(_, linea)| !linea.is_empty() && !linea.starts_with('#'))
        .map(|(n, linea)| linea.parse().map_err(|e| (n, e)))
        .collect()
}
```
```rust pruebas
#[test]
fn salta_vacias_y_comentarios() {
    let g = leer_todos("# paseo\n\nAna, 100, pan\n   \n  Beto, 50, agua\n").unwrap();
    let nombres: Vec<_> = g.iter().map(|g| (g.quien.as_str(), g.monto)).collect();
    assert_eq!(nombres, [("Ana", 100), ("Beto", 50)]);
    assert_eq!(leer_todos(""), Ok(vec![]));
}

#[test]
fn dice_la_linea() {
    let r = leer_todos("# paseo\nAna, 100, pan\n\nBeto, mil, agua\nCaro");
    assert_eq!(r, Err((4, "«mil» no es un monto".to_string())));
}
```
? Puedes empezar con un `for` sobre `texto.lines().enumerate()`, un `Vec` y `continue` para saltar líneas.
? `linea.parse().map_err(|e| (n, e))` le agrega el número de línea al error.
? Con iteradores, `collect()` sabe armar un `Result<Vec<_>, _>` y se detiene en el primer error.
:::

## cuentas-saldos | Paso 3: quién quedó debiendo | 15
Con la lista de gastos, el saldo de cada persona es **lo que pagó menos su parte**. Positivo: le deben. Negativo: debe.

Hay un detalle que rompe muchos programas de dinero. Si 100 se dividen entre 3, a cada uno le tocan 33 y **sobra 1**. Si lo ignoras, las cuentas nunca cierran:

```rust
fn main() {
    let (total, personas) = (100, 3);
    println!("{} cada uno, sobra {}", total / personas, total % personas);
}
```
```salida
33 cada uno, sobra 1
```

La regla de este proyecto: lo que sobra se reparte de a 1 entre las primeras personas en orden alfabético. Así, la suma de todos los saldos da siempre cero.

> El dinero se guarda en enteros, nunca en `f64`. Con decimales, `0.1 + 0.2` da `0.30000000000000004`.

Usaremos un `BTreeMap`, que mantiene las claves ordenadas y hace que el resultado sea siempre el mismo.

::: reto Escribe `saldos`: para cada persona, lo que pagó menos su parte. Quien no pagó nada aparece en la lista con un gasto de 0.
```rust inicio
use std::collections::BTreeMap;

pub struct Gasto {
    pub quien: String,
    pub monto: u32,
}

pub fn saldos(gastos: &[Gasto]) -> BTreeMap<String, i64> {
    todo!()
}
```
```rust solucion
use std::collections::BTreeMap;

pub struct Gasto {
    pub quien: String,
    pub monto: u32,
}

pub fn saldos(gastos: &[Gasto]) -> BTreeMap<String, i64> {
    let mut saldos: BTreeMap<String, i64> = BTreeMap::new();
    for g in gastos {
        *saldos.entry(g.quien.clone()).or_default() += i64::from(g.monto);
    }
    if saldos.is_empty() {
        return saldos;
    }
    let total: i64 = saldos.values().sum();
    let personas = saldos.len() as i64;
    let (parte, sobra) = (total / personas, total % personas);
    for (i, saldo) in saldos.values_mut().enumerate() {
        *saldo -= parte;
        if (i as i64) < sobra {
            *saldo -= 1;
        }
    }
    saldos
}
```
```rust pruebas
#[cfg(test)]
mod pruebas {
    use super::*;

    fn calcular(v: &[(&str, u32)]) -> Vec<(String, i64)> {
        let g: Vec<_> = v.iter().map(|(q, m)| Gasto { quien: q.to_string(), monto: *m }).collect();
        saldos(&g).into_iter().collect()
    }

    #[test]
    fn el_paseo() {
        let r = calcular(&[("Ana", 60000), ("Beto", 30000), ("Ana", 15000), ("Caro", 0)]);
        assert_eq!(r, [("Ana".into(), 40000), ("Beto".into(), -5000), ("Caro".into(), -35000)]);
    }

    #[test]
    fn lo_que_sobra_se_reparte() {
        let r = calcular(&[("Caro", 0), ("Beto", 101), ("Ana", 0)]);
        assert_eq!(r, [("Ana".into(), -34), ("Beto".into(), 67), ("Caro".into(), -33)]);
        assert_eq!(r.iter().map(|(_, s)| s).sum::<i64>(), 0);
    }

    #[test]
    fn sin_gastos() {
        assert!(calcular(&[]).is_empty());
    }
}
```
? Primero acumula lo que pagó cada uno con `entry(...).or_default()`.
? Calcula `parte` y `sobra` con `/` y `%`. Cuidado con la lista vacía: dividir por cero es un panic.
? `values_mut()` recorre los saldos para cambiarlos, en orden alfabético. Con `enumerate()` sabes a quién le toca pagar 1 más.
:::

## cuentas-pagos | Paso 4: decidir los pagos | 18
Unos deben y a otros les deben. Hay que emparejarlos hasta que todos queden en cero.

La idea es sencilla: toma al primero que debe y al primero al que le deben. Entre ellos se pasa **lo menor** de las dos cantidades. Con eso, al menos uno queda en cero y sale de la lista. Repite.

```consola
Beto debe 5000     a Ana le deben 40000   → Beto paga 5000, y Beto sale
Caro debe 35000    a Ana le deben 35000   → Caro paga 35000, y salen ambos
```

Como en cada pago sale alguien, con `n` personas nunca hay más de `n - 1` pagos.

::: reto Escribe `pagos`: recibe los saldos (que suman cero) y devuelve la lista de pagos que deja a todos en cero.
```rust inicio
use std::collections::BTreeMap;

#[derive(Debug, Clone, PartialEq)]
pub struct Pago {
    pub de: String,
    pub a: String,
    pub monto: i64,
}

pub fn pagos(saldos: &BTreeMap<String, i64>) -> Vec<Pago> {
    todo!()
}
```
```rust solucion
use std::collections::BTreeMap;

#[derive(Debug, Clone, PartialEq)]
pub struct Pago {
    pub de: String,
    pub a: String,
    pub monto: i64,
}

pub fn pagos(saldos: &BTreeMap<String, i64>) -> Vec<Pago> {
    let mut deben: Vec<(&String, i64)> =
        saldos.iter().filter(|(_, s)| **s < 0).map(|(n, s)| (n, -s)).collect();
    let mut reciben: Vec<(&String, i64)> =
        saldos.iter().filter(|(_, s)| **s > 0).map(|(n, s)| (n, *s)).collect();

    let (mut d, mut r) = (0, 0);
    let mut lista = vec![];
    while d < deben.len() && r < reciben.len() {
        let monto = deben[d].1.min(reciben[r].1);
        lista.push(Pago { de: deben[d].0.clone(), a: reciben[r].0.clone(), monto });
        deben[d].1 -= monto;
        reciben[r].1 -= monto;
        if deben[d].1 == 0 {
            d += 1;
        }
        if reciben[r].1 == 0 {
            r += 1;
        }
    }
    lista
}
```
```rust pruebas
#[cfg(test)]
mod pruebas {
    use super::*;

    // Hace los pagos de verdad y revisa las reglas, sin exigir un orden.
    fn revisar(v: &[(&str, i64)]) -> usize {
        let mut s: BTreeMap<String, i64> = v.iter().map(|(n, s)| (n.to_string(), *s)).collect();
        let lista = pagos(&s);
        for p in &lista {
            assert!(p.monto > 0, "un pago de {}", p.monto);
            assert_ne!(p.de, p.a);
            *s.get_mut(&p.de).unwrap() += p.monto;
            *s.get_mut(&p.a).unwrap() -= p.monto;
        }
        assert!(s.values().all(|x| *x == 0), "no quedaron en cero: {s:?}");
        lista.len()
    }

    #[test]
    fn el_paseo() {
        assert_eq!(revisar(&[("Ana", 40000), ("Beto", -5000), ("Caro", -35000)]), 2);
    }

    #[test]
    fn varios_de_cada_lado() {
        assert!(revisar(&[("A", 70), ("B", -50), ("C", 30), ("D", -50)]) <= 3);
        assert!(revisar(&[("A", -1), ("B", -2), ("C", -3), ("D", 4), ("E", 2)]) <= 4);
    }

    #[test]
    fn nada_que_pagar() {
        assert_eq!(revisar(&[("Ana", 0), ("Beto", 0)]), 0);
        assert_eq!(revisar(&[]), 0);
    }
}
```
? Arma dos listas: quienes deben (con el monto en positivo) y a quienes les deben.
? Lleva una posición en cada lista y avanza la de quien quede en cero.
? El monto de cada pago es `a.min(b)`: lo menor entre lo que uno debe y lo que al otro le falta.
:::

## cuentas-programa | Paso 5: el programa | 20
Falta mostrarlo como lo escribiría una persona: `35.000`, no `35000`. Y que un `Pago` se pueda imprimir con `{}`, implementando `Display`.

::: reto Escribe `miles`, que separa con puntos cada tres cifras, y el `Display` de `Pago`: `"Caro le paga 35.000 a Ana"`.
```rust inicio
use std::fmt;

pub struct Pago {
    pub de: String,
    pub a: String,
    pub monto: i64,
}

/// Solo recibe montos positivos.
pub fn miles(n: i64) -> String {
    todo!()
}

impl fmt::Display for Pago {
    fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
        todo!()
    }
}
```
```rust solucion
use std::fmt;

pub struct Pago {
    pub de: String,
    pub a: String,
    pub monto: i64,
}

/// Solo recibe montos positivos.
pub fn miles(n: i64) -> String {
    let cifras = n.to_string();
    let mut texto = String::new();
    for (i, c) in cifras.chars().enumerate() {
        if i > 0 && (cifras.len() - i) % 3 == 0 {
            texto.push('.');
        }
        texto.push(c);
    }
    texto
}

impl fmt::Display for Pago {
    fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
        write!(f, "{} le paga {} a {}", self.de, miles(self.monto), self.a)
    }
}
```
```rust pruebas
#[test]
fn separa_los_miles() {
    assert_eq!(miles(0), "0");
    assert_eq!(miles(999), "999");
    assert_eq!(miles(1000), "1.000");
    assert_eq!(miles(35000), "35.000");
    assert_eq!(miles(1234567), "1.234.567");
}

#[test]
fn se_lee_como_una_frase() {
    let p = Pago { de: "Caro".into(), a: "Ana".into(), monto: 35000 };
    assert_eq!(p.to_string(), "Caro le paga 35.000 a Ana");
}
```
? Convierte el número en texto y recorre sus cifras con `chars().enumerate()`.
? Va un punto antes de una cifra cuando las que **faltan** son múltiplo de 3, y nunca al principio.
? En `fmt` usa `write!(f, "...")` y deja su resultado como última línea.
:::

### Todo junto
El programa recibe el nombre del archivo al ejecutarlo. `std::env::args()` da lo que escribiste en la terminal, y el primer elemento es el propio programa, por eso `nth(1)`. Con `std::fs::read_to_string` lees el archivo completo.

```rust
use std::{collections::BTreeMap, env, error::Error, fmt, fs, str::FromStr};

const EJEMPLO: &str = "# Paseo a la playa
Ana, 60000, almuerzo
Beto, 30000, gasolina
Ana, 15000, helados
Caro, 0, nada";

struct Gasto {
    quien: String,
    monto: u32,
}

#[derive(Debug)]
enum ErrorGasto {
    Formato,
    Monto(String),
}

impl fmt::Display for ErrorGasto {
    fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
        match self {
            Self::Formato => write!(f, "se esperaba: nombre, monto, motivo"),
            Self::Monto(t) => write!(f, "«{t}» no es un monto"),
        }
    }
}

impl FromStr for Gasto {
    type Err = ErrorGasto;

    fn from_str(linea: &str) -> Result<Self, Self::Err> {
        let partes: Vec<&str> = linea.split(',').map(|p| p.trim()).collect();
        let [quien, monto, _motivo] = partes[..] else {
            return Err(ErrorGasto::Formato);
        };
        if quien.is_empty() {
            return Err(ErrorGasto::Formato);
        }
        let monto = monto.parse().map_err(|_| ErrorGasto::Monto(monto.to_string()))?;
        Ok(Gasto { quien: quien.to_string(), monto })
    }
}

fn leer_todos(texto: &str) -> Result<Vec<Gasto>, String> {
    texto
        .lines()
        .enumerate()
        .map(|(i, l)| (i + 1, l.trim()))
        .filter(|(_, l)| !l.is_empty() && !l.starts_with('#'))
        .map(|(n, l)| l.parse().map_err(|e| format!("línea {n}: {e}")))
        .collect()
}

fn saldos(gastos: &[Gasto]) -> BTreeMap<String, i64> {
    let mut saldos: BTreeMap<String, i64> = BTreeMap::new();
    for g in gastos {
        *saldos.entry(g.quien.clone()).or_default() += i64::from(g.monto);
    }
    let total: i64 = saldos.values().sum();
    let personas = (saldos.len() as i64).max(1);
    for (i, saldo) in saldos.values_mut().enumerate() {
        *saldo -= total / personas + i64::from((i as i64) < total % personas);
    }
    saldos
}

struct Pago {
    de: String,
    a: String,
    monto: i64,
}

fn miles(n: i64) -> String {
    let cifras = n.to_string();
    let mut texto = String::new();
    for (i, c) in cifras.chars().enumerate() {
        if i > 0 && (cifras.len() - i) % 3 == 0 {
            texto.push('.');
        }
        texto.push(c);
    }
    texto
}

impl fmt::Display for Pago {
    fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
        write!(f, "{} le paga {} a {}", self.de, miles(self.monto), self.a)
    }
}

fn pagos(saldos: &BTreeMap<String, i64>) -> Vec<Pago> {
    let mut deben: Vec<_> = saldos.iter().filter(|(_, s)| **s < 0).map(|(n, s)| (n, -s)).collect();
    let mut reciben: Vec<_> = saldos.iter().filter(|(_, s)| **s > 0).map(|(n, s)| (n, *s)).collect();
    let (mut d, mut r, mut lista) = (0, 0, vec![]);
    while d < deben.len() && r < reciben.len() {
        let monto = deben[d].1.min(reciben[r].1);
        lista.push(Pago { de: deben[d].0.clone(), a: reciben[r].0.clone(), monto });
        deben[d].1 -= monto;
        reciben[r].1 -= monto;
        d += usize::from(deben[d].1 == 0);
        r += usize::from(reciben[r].1 == 0);
    }
    lista
}

fn main() -> Result<(), Box<dyn Error>> {
    let texto = match env::args().nth(1) {
        Some(ruta) => fs::read_to_string(ruta)?,
        None => EJEMPLO.to_string(), // sin archivo, muestra el ejemplo
    };
    for p in pagos(&saldos(&leer_todos(&texto)?)) {
        println!("{p}");
    }
    Ok(())
}
```
```salida
Beto le paga 5.000 a Ana
Caro le paga 35.000 a Ana
```

En el Playground verás el ejemplo. En tu computador crea el proyecto con `cargo new cuentas`, pega el código en `src/main.rs`, guarda tus gastos en `paseo.txt` y corre:

```consola
cargo run -- paseo.txt
```

Fíjate en `main`: es cortísima, porque cada función hace una sola cosa. Y todos los errores, el del archivo que no existe y el de la línea mal escrita, salen por el mismo `?`.

### Hazlo tuyo
- Muestra también el total del paseo y cuánto le tocó a cada uno.
- Permite que un gasto sea solo para algunos: `Ana, 20000, taxi, Ana y Beto`.
- Agrupa por motivo y muestra en qué se fue más plata.
- Guarda el resultado en otro archivo con `std::fs::write`.
