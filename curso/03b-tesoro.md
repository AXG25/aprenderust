# Proyecto: el tesoro del cangrejo | 1 | Tu primer juego completo, construido en cinco pasos.

## tesoro-playa | Paso 1: dibujar la playa | 12
Vas a construir un juego de verdad. Un cangrejo camina por la playa buscando un tesoro enterrado, y tú lo mueves con el teclado:

```consola
.....C..............
Tibio
> d
......C.............
Caliente
```

Lo haremos en cinco pasos. Cada uno es un reto pequeño que termina en una pieza que funciona. En el último las juntas y juegas.

- **1.** Dibujar la playa.
- **2.** Mover el cangrejo sin que se salga.
- **3.** Dar pistas de frío o caliente.
- **4.** Esconder el tesoro en un lugar distinto cada vez.
- **5.** Juntar todo y jugar.

> Así se programa cualquier cosa: partes un problema grande en piezas que puedas probar por separado.

### Construir un texto por partes
La playa es un texto con un carácter por casilla. Para armarlo empiezas con uno vacío, `String::new()`, y le vas agregando con `push`:

```rust
fn main() {
    let mut fila = String::new();
    for i in 0..6 {
        if i % 2 == 0 {
            fila.push('*');
        } else {
            fila.push('-');
        }
    }
    println!("{fila}");
}
```
```salida
*-*-*-
```

Tu función hará lo mismo, con otra pregunta: ¿el cangrejo está en esta casilla?

::: reto Escribe `dibujar`: una playa de `largo` casillas con puntos `.` y una `C` donde está el cangrejo. Las posiciones empiezan en 0.
```rust inicio
pub fn dibujar(cangrejo: usize, largo: usize) -> String {
    todo!()
}
```
```rust solucion
pub fn dibujar(cangrejo: usize, largo: usize) -> String {
    let mut playa = String::new();
    for i in 0..largo {
        if i == cangrejo {
            playa.push('C');
        } else {
            playa.push('.');
        }
    }
    playa
}
```
```rust pruebas
#[test]
fn en_medio() {
    assert_eq!(dibujar(2, 6), "..C...");
}

#[test]
fn en_las_orillas() {
    assert_eq!(dibujar(0, 4), "C...");
    assert_eq!(dibujar(3, 4), "...C");
}
```
? Crea el texto con `let mut playa = String::new();`.
? Recorre `0..largo`. En cada vuelta, `i` es el número de la casilla.
? Al final escribe `playa` sola, sin punto y coma, para devolverla.
:::

## tesoro-mover | Paso 2: mover el cangrejo | 12
El jugador escribe `a` para ir a la izquierda y `d` para ir a la derecha. La posición es una variable del juego, y la función que la mueve necesita **permiso para cambiarla**: eso es un `&mut`.

Hay una trampa. La posición es un `usize`, que no puede ser negativo. Si el cangrejo está en la casilla 0 y restas 1, el programa se detiene:

```rust panic
fn main() {
    let playa = [0; 5];
    let mut posicion = playa.len() - 5; // 0
    posicion -= 1;
    println!("{posicion}");
}
```

Los bordes son donde más errores aparecen en cualquier programa. Revisa **antes** de restar o sumar.

::: quiz La playa tiene 20 casillas. ¿Cuál es la última posición válida?
- [ ] 20
- [x] 19
- [ ] 21
> Se cuenta desde 0, así que la última es `largo - 1`.
:::

::: reto Escribe `mover`: con `'a'` el cangrejo retrocede una casilla, con `'d'` avanza una y con cualquier otra letra no pasa nada. Nunca se sale de la playa.
```rust inicio
pub fn mover(cangrejo: &mut usize, tecla: char, largo: usize) {
    todo!()
}
```
```rust solucion
pub fn mover(cangrejo: &mut usize, tecla: char, largo: usize) {
    if tecla == 'a' && *cangrejo > 0 {
        *cangrejo -= 1;
    } else if tecla == 'd' && *cangrejo + 1 < largo {
        *cangrejo += 1;
    }
}
```
```rust pruebas
#[test]
fn camina() {
    let mut c = 5;
    mover(&mut c, 'd', 20);
    assert_eq!(c, 6);
    mover(&mut c, 'a', 20);
    mover(&mut c, 'a', 20);
    assert_eq!(c, 4);
}

#[test]
fn no_se_sale() {
    let mut c = 0;
    mover(&mut c, 'a', 20);
    assert_eq!(c, 0);
    c = 19;
    mover(&mut c, 'd', 20);
    assert_eq!(c, 19);
}

#[test]
fn otra_tecla_no_hace_nada() {
    let mut c = 7;
    mover(&mut c, 'x', 20);
    assert_eq!(c, 7);
}
```
? El número está en `*cangrejo`. Un carácter se compara con comillas simples: `tecla == 'a'`.
? Junta las dos condiciones: que sea esa tecla **y** que haya espacio.
? Para avanzar tiene que cumplirse `*cangrejo + 1 < largo`.
:::

## tesoro-pista | Paso 3: frío o caliente | 10
Para dar pistas necesitas la distancia entre el cangrejo y el tesoro. Restar no sirve siempre: si el tesoro está a la derecha, `cangrejo - tesoro` daría negativo y un `usize` no lo permite.

La librería estándar ya lo resolvió con `abs_diff`, la diferencia sin signo:

```rust
fn main() {
    let a: usize = 3;
    let b: usize = 10;
    println!("{} {}", a.abs_diff(b), b.abs_diff(a));
}
```
```salida
7 7
```

> Antes de escribir algo a mano, busca si el tipo ya lo trae. En [doc.rust-lang.org/std](https://doc.rust-lang.org/std/) puedes buscar `usize` y ver todos sus métodos.

::: reto Escribe `pista`. Distancia 0: `"¡Tesoro!"`. Hasta 2: `"Caliente"`. Hasta 5: `"Tibio"`. Más lejos: `"Frío"`.
```rust inicio
pub fn pista(cangrejo: usize, tesoro: usize) -> String {
    todo!()
}
```
```rust solucion
pub fn pista(cangrejo: usize, tesoro: usize) -> String {
    let distancia = cangrejo.abs_diff(tesoro);
    let texto = if distancia == 0 {
        "¡Tesoro!"
    } else if distancia <= 2 {
        "Caliente"
    } else if distancia <= 5 {
        "Tibio"
    } else {
        "Frío"
    };
    String::from(texto)
}
```
```rust pruebas
#[test]
fn por_ambos_lados() {
    assert_eq!(pista(10, 10), "¡Tesoro!");
    assert_eq!(pista(8, 10), "Caliente");
    assert_eq!(pista(12, 10), "Caliente");
}

#[test]
fn mas_lejos() {
    assert_eq!(pista(7, 10), "Tibio");
    assert_eq!(pista(15, 10), "Tibio");
    assert_eq!(pista(16, 10), "Frío");
    assert_eq!(pista(0, 19), "Frío");
}
```
? Guarda primero la distancia en una variable.
? Ordena las condiciones de la más cercana a la más lejana.
? `if` entrega un valor, así que puedes guardar el texto y convertirlo una sola vez con `String::from(texto)`.
:::

## tesoro-azar | Paso 4: esconder el tesoro | 12
Si el tesoro está siempre en el mismo lugar, el juego dura una partida. Hace falta algo de azar, y un computador no sabe improvisar: hace cuentas.

El truco es una cuenta que salta tanto que **parece** azar. Partes de un número, la **semilla**, y cada resultado sirve de semilla para el siguiente:

```rust
fn main() {
    let mut semilla: u64 = 7;
    for _ in 0..4 {
        semilla = semilla * 75 % 65537;
        print!("{semilla} ");
    }
    println!();
}
```
```salida
525 39375 3960 34852 
```

Con la misma semilla sale siempre la misma lista. Eso es una ventaja: puedes probar tu juego y repetir una partida exacta. Para que cambie, el paso 5 toma la semilla del reloj.

Si quieres una casilla entre 0 y 19, usa el resto: `semilla % 20` siempre cae ahí.

> Este azar sirve para juegos, nunca para contraseñas. En un proyecto real usarías la librería `rand`.

::: reto Escribe `al_azar`: actualiza la semilla con la cuenta `semilla * 75 % 65537` y devuelve una casilla entre 0 y `largo - 1`.
```rust inicio
pub fn al_azar(semilla: &mut u64, largo: usize) -> usize {
    todo!()
}
```
```rust solucion
pub fn al_azar(semilla: &mut u64, largo: usize) -> usize {
    *semilla = *semilla * 75 % 65537;
    *semilla as usize % largo
}
```
```rust pruebas
#[test]
fn cambia_la_semilla() {
    let mut s = 7;
    assert_eq!(al_azar(&mut s, 20), 5); // 525 % 20
    assert_eq!(s, 525);
    assert_eq!(al_azar(&mut s, 20), 15); // 39375 % 20
    assert_eq!(s, 39375);
}

#[test]
fn siempre_cae_en_la_playa_y_la_recorre_toda() {
    let mut s = 1;
    let mut salio = [false; 20];
    for _ in 0..1000 {
        salio[al_azar(&mut s, 20)] = true;
    }
    assert_eq!(salio, [true; 20]);
}
```
? Son dos líneas: una cambia `*semilla` y la otra calcula la casilla.
? `*semilla` es `u64` y `largo` es `usize`. No se mezclan solos: convierte con `as usize`.
? `as` se aplica antes que `%`, así que `*semilla as usize % largo` funciona sin paréntesis.
:::

## tesoro-juego | Paso 5: jugar | 20
Falta el corazón del juego: un ciclo que recibe una tecla, mueve, revisa y repite.

Para poder probarlo sin un teclado, primero hazlo con **todas las teclas en un texto**, como `"ddda"`. Un texto se recorre letra por letra con `chars()`:

```rust
fn main() {
    for tecla in "da".chars() {
        println!("tocaste {tecla}");
    }
}
```
```salida
tocaste d
tocaste a
```

::: reto Escribe `jugar`: el cangrejo empieza en 0 y obedece las teclas una por una. Devuelve si encontró el tesoro y cuántas teclas usó. Al encontrarlo se detiene, aunque queden teclas.
```rust inicio
fn mover(cangrejo: &mut usize, tecla: char, largo: usize) {
    if tecla == 'a' && *cangrejo > 0 {
        *cangrejo -= 1;
    } else if tecla == 'd' && *cangrejo + 1 < largo {
        *cangrejo += 1;
    }
}

pub fn jugar(teclas: &str, tesoro: usize, largo: usize) -> (bool, usize) {
    todo!()
}
```
```rust solucion
fn mover(cangrejo: &mut usize, tecla: char, largo: usize) {
    if tecla == 'a' && *cangrejo > 0 {
        *cangrejo -= 1;
    } else if tecla == 'd' && *cangrejo + 1 < largo {
        *cangrejo += 1;
    }
}

pub fn jugar(teclas: &str, tesoro: usize, largo: usize) -> (bool, usize) {
    let mut cangrejo = 0;
    let mut usadas = 0;
    for tecla in teclas.chars() {
        mover(&mut cangrejo, tecla, largo);
        usadas += 1;
        if cangrejo == tesoro {
            return (true, usadas);
        }
    }
    (false, usadas)
}
```
```rust pruebas
#[test]
fn lo_encuentra_y_se_detiene() {
    assert_eq!(jugar("ddd", 3, 20), (true, 3));
    assert_eq!(jugar("dddddddd", 3, 20), (true, 3));
    assert_eq!(jugar("adxdd", 3, 20), (true, 5));
}

#[test]
fn no_llega() {
    assert_eq!(jugar("dda", 3, 20), (false, 3));
    assert_eq!(jugar("", 3, 20), (false, 0));
}
```
? Necesitas dos variables que cambian: la posición y la cuenta de teclas.
? En cada vuelta: mueve, suma una tecla y revisa si llegó.
? `return (true, usadas);` sale de la función apenas lo encuentra.
:::

### El juego completo
Aquí están tus cinco piezas juntas. Lo único nuevo es leer del teclado: `read_line` espera a que alguien escriba y toque Enter, y agrega lo escrito al texto que le prestas con `&mut`.

```rust nocorre
use std::io;
use std::time::SystemTime;

fn dibujar(cangrejo: usize, largo: usize) -> String {
    let mut playa = String::new();
    for i in 0..largo {
        if i == cangrejo {
            playa.push('C');
        } else {
            playa.push('.');
        }
    }
    playa
}

fn mover(cangrejo: &mut usize, tecla: char, largo: usize) {
    if tecla == 'a' && *cangrejo > 0 {
        *cangrejo -= 1;
    } else if tecla == 'd' && *cangrejo + 1 < largo {
        *cangrejo += 1;
    }
}

fn pista(cangrejo: usize, tesoro: usize) -> String {
    let distancia = cangrejo.abs_diff(tesoro);
    let texto = if distancia == 0 {
        "¡Tesoro!"
    } else if distancia <= 2 {
        "Caliente"
    } else if distancia <= 5 {
        "Tibio"
    } else {
        "Frío"
    };
    String::from(texto)
}

fn al_azar(semilla: &mut u64, largo: usize) -> usize {
    *semilla = *semilla * 75 % 65537;
    *semilla as usize % largo
}

fn main() {
    let largo = 20;
    // La semilla sale del reloj: cambia en cada partida.
    let reloj = SystemTime::UNIX_EPOCH.elapsed().unwrap();
    let mut semilla = reloj.as_secs() % 65536 + 1;
    let tesoro = al_azar(&mut semilla, largo);
    let mut cangrejo = al_azar(&mut semilla, largo);
    while cangrejo == tesoro {
        cangrejo = al_azar(&mut semilla, largo); // que no empiece ganando
    }
    let mut pasos = 0;

    println!("Escribe a o d y toca Enter. Puedes escribir varias, como ddd.");
    while cangrejo != tesoro {
        println!("{}\n{}", dibujar(cangrejo, largo), pista(cangrejo, tesoro));

        let mut linea = String::new();
        let leidos = io::stdin().read_line(&mut linea).unwrap();
        if leidos == 0 {
            return; // se cerró la entrada: no hay más que leer
        }
        for tecla in linea.trim().chars() {
            mover(&mut cangrejo, tecla, largo);
            pasos += 1;
            if cangrejo == tesoro {
                break;
            }
        }
    }
    println!("{}\n{} en {pasos} pasos", dibujar(cangrejo, largo), pista(cangrejo, tesoro));
}
```

Ábrelo en el Playground, toca **Run** y escribe en la caja que aparece debajo del resultado. El botón **Send** envía lo que escribiste.

`trim()` quita el Enter del final, que también llega como parte del texto. Y `unwrap()` significa «si esto falla, detén el programa»: en el nivel 2 aprenderás a manejar los errores mejor.

### Hazlo tuyo
- Cambia la `C` por 🦀. En Rust un emoji también es un `char`.
- Pon un límite de pasos y un mensaje para cuando se acaben.
- Agrega una trampa: una casilla que devuelve al cangrejo al inicio.
- Pregunta al final si quiere jugar otra vez.

> Acabas de hacer un programa completo desde cero. Mándale el enlace del Playground a alguien para que lo juegue: el botón **Share** lo crea.
