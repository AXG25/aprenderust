# Ownership | 1 | La idea central de Rust: quién es dueño de cada dato.

## stack-heap | Dónde viven los datos | 7
Para entender lo que hace único a Rust necesitas saber dónde guarda las cosas un programa. Hay dos zonas de memoria.

La **pila** (*stack*) funciona como una pila de platos: pones encima, quitas de encima. Es rapidísima, pero cada dato debe tener un tamaño conocido de antemano. Ahí viven números, booleanos, tuplas y arreglos.

El **montón** (*heap*) es un espacio grande donde pides un trozo del tamaño que quieras mientras el programa corre. Ahí va lo que puede crecer, como un texto que escribe el usuario. Pedir cuesta más, y **alguien tiene que devolver** ese trozo cuando ya no se use.

`String` es el ejemplo clásico: el texto está en el montón y en la pila queda una ficha con la dirección, el largo y la capacidad.

```rust
fn main() {
    let mut s = String::from("hola");
    s.push_str(", mar"); // crece: el texto está en el montón
    println!("{s} ({} bytes)", s.len());
    println!("La ficha ocupa {} bytes", std::mem::size_of::<String>());
}
```
```salida
hola, mar (9 bytes)
La ficha ocupa 24 bytes
```

¿Quién devuelve la memoria? Cada lenguaje responde a su manera:

- **C y C++**: tú, a mano. Si se te olvida, se pierde memoria. Si lo haces dos veces, el programa se rompe.
- **Java, Python, JavaScript**: un recolector de basura que revisa cada tanto. Es cómodo, con un costo en velocidad y pausas.
- **Rust**: el compilador decide el momento exacto gracias a una regla, el **ownership** (propiedad).

::: quiz ¿Por qué un `String` guarda su texto en el montón?
- [ ] Porque el montón es más rápido
- [x] Porque su tamaño puede cambiar mientras el programa corre
- [ ] Porque la pila no puede guardar letras
> La pila necesita tamaños fijos. Lo que crece va al montón, y en la pila queda una ficha de tamaño fijo que lo señala.
:::

::: quiz ¿Cómo libera Rust la memoria del montón?
- [ ] Con un recolector de basura
- [ ] Tienes que llamar a `free`
- [x] El compilador inserta la liberación cuando el dueño deja de existir
> No hay costo al ejecutar ni nada que recordar. Lo que sí hay es una regla que cumplir, y es la siguiente lección.
:::

## mover | Cada dato tiene un dueño | 15
Las tres reglas del ownership:

- Cada valor tiene un **dueño**: una variable.
- Solo hay un dueño a la vez.
- Cuando el dueño sale de su bloque `{ }`, el valor se libera.

```rust
fn main() {
    {
        let s = String::from("hola");
        println!("{s}");
    } // aquí s sale de su bloque y su memoria se libera
    println!("listo");
}
```
```salida
hola
listo
```

Ahora viene lo que sorprende. ¿Qué pasa al asignar un `String` a otra variable?

```rust error=E0382
fn main() {
    let a = String::from("hola");
    let b = a;
    println!("{a} {b}");
}
```

La propiedad **se movió** de `a` a `b`, y `a` ya no se puede usar. Si ambas siguieran vivas habría dos dueños del mismo trozo de memoria, y al final se liberaría dos veces. Rust elimina el problema de raíz: un solo dueño.

Pasar un valor a una función también lo mueve:

```rust error=E0382
fn guardar(texto: String) {
    println!("Guardado: {texto}");
} // texto se libera aquí

fn main() {
    let nota = String::from("comprar pan");
    guardar(nota);
    println!("{nota}"); // nota ya no existe
}
```

Una función puede devolver la propiedad con su valor de retorno. Pero ir y volver es incómodo, así que en dos lecciones verás algo mejor: prestar.

> Mover es barato. Solo se copia la ficha de 24 bytes de la pila; el texto del montón ni se toca.

::: quiz Después de `let b = a;`, donde `a` es un `String`, ¿qué es cierto?
- [ ] `a` y `b` apuntan al mismo texto y ambas sirven
- [ ] Hay dos copias del texto en memoria
- [x] `b` es la dueña y usar `a` es un error de compilación
> Mover no copia el texto: cambia de dueño. El compilador te impide usar el nombre viejo.
:::

::: quiz ¿Cuándo se libera la memoria de `s` en `fn f() { let s = String::from("x"); g(); }`, si `g` no usa `s`?
- [ ] Cuando pasa el recolector de basura
- [x] Al terminar `f`, después de `g()`
- [ ] Justo después de crearla, porque nadie la usa
> El valor vive hasta que su dueño sale del bloque. Es un momento exacto y predecible.
:::

::: huecos Recupera la propiedad devolviendo el texto.
```rust
fn gritar(mut texto: String) -> ⟦String⟧ {
    texto.push('!');
    ⟦texto⟧
}

fn main() {
    let s = String::from("hola");
    let s = gritar(⟦s⟧);
    println!("{s}"); // hola!
}
```
> `s` entra a la función, cambia y sale de nuevo. La variable nueva tapa a la que se movió.
:::

::: reto Este código pierde la carta: `firmar` se queda con ella y `escribir` la quiere usar después. Arréglalo sin tocar `firmar`.
```rust inicio nocompila
fn firmar(mut carta: String) -> String {
    carta.push_str(" Con cariño, Ana");
    carta
}

pub fn escribir() -> String {
    let carta = String::from("Nos vemos en el mar.");
    firmar(carta);
    carta
}
```
```rust solucion
fn firmar(mut carta: String) -> String {
    carta.push_str(" Con cariño, Ana");
    carta
}

pub fn escribir() -> String {
    let carta = String::from("Nos vemos en el mar.");
    firmar(carta)
}
```
```rust pruebas
#[test]
fn la_carta_llega_firmada() {
    assert_eq!(escribir(), "Nos vemos en el mar. Con cariño, Ana");
}
```
? Lee el error: dice en qué línea se movió `carta` y en cuál la intentas usar.
? `firmar` te devuelve la carta. ¿Quién está guardando ese resultado?
? Sirve `let carta = firmar(carta);`, o dejar `firmar(carta)` como última línea, sin punto y coma.
:::

## copiar-clonar | Copiar y clonar | 11
Con números no pasa lo de la lección anterior:

```rust
fn main() {
    let a = 5;
    let b = a;
    println!("{a} {b}"); // ambos sirven
}
```
```salida
5 5
```

Los tipos pequeños que viven enteros en la pila son **`Copy`**: asignarlos los copia y el original sigue sirviendo. Son `Copy` los números, `bool`, `char`, las referencias `&T`, y las tuplas y arreglos cuyo contenido también lo sea.

Lo que tiene memoria en el montón no puede ser `Copy`. Si de verdad quieres un duplicado, lo pides con `clone`:

```rust
fn main() {
    let a = String::from("hola");
    let b = a.clone(); // copia también el texto del montón
    println!("{a} {b}");
}
```
```salida
hola hola
```

`clone` se escribe siempre a mano porque puede costar: duplicar un texto de 10 MB son 10 MB más. En Rust, lo caro se ve en el código.

> Al empezar, si peleas con el compilador, un `clone()` es una salida válida. Primero que funcione. Después aprende a prestar y quita los que sobren.

::: quiz ¿Cuál de estos tipos es `Copy`?
- [ ] `String`
- [x] `(i32, bool)`
- [ ] `Vec<u8>`
- [ ] `(i32, String)`
> Una tupla es `Copy` solo si todo su contenido lo es. Con un `String` adentro, deja de serlo.
:::

::: salida ¿Qué imprime?
```rust
fn sumar_uno(mut n: i32) -> i32 {
    n += 1;
    n
}

fn main() {
    let x = 10;
    let y = sumar_uno(x);
    println!("{x} {y}");
}
```
```salida
10 11
```
> `i32` es `Copy`: la función trabajó con su propia copia y `x` quedó intacta.
:::

::: reto Recibe un texto y devuelve una tupla: primero el original sin cambios y después una copia con `!` al final.
```rust inicio
pub fn original_y_grito(texto: String) -> (String, String) {
    todo!()
}
```
```rust solucion
pub fn original_y_grito(texto: String) -> (String, String) {
    let mut grito = texto.clone();
    grito.push('!');
    (texto, grito)
}
```
```rust pruebas
#[test]
fn son_dos_textos_distintos() {
    let (original, grito) = original_y_grito(String::from("Tierra a la vista"));
    assert_eq!(original, "Tierra a la vista");
    assert_eq!(grito, "Tierra a la vista!");
}
```
? Necesitas dos textos con dueño propio, así que aquí sí toca clonar.
? La copia va a cambiar: declárala con `let mut`.
? Clona antes de mover: cuando pongas `texto` en la tupla ya no podrás usarlo.
:::

## prestar | Prestar con referencias | 15
Muchas veces una función solo quiere *mirar* un dato, no quedarse con él. Para eso está la **referencia**, `&`: un préstamo.

```rust
fn largo(texto: &String) -> usize {
    texto.len()
}

fn main() {
    let s = String::from("hola");
    let n = largo(&s); // presto s
    println!("{s} mide {n}"); // sigo siendo el dueño
}
```
```salida
hola mide 4
```

`&s` crea una referencia a `s` sin moverla. Cuando la función termina, se acaba el préstamo y no se libera nada, porque la función nunca fue la dueña.

Puedes tener todas las referencias de lectura que quieras a la vez. Mirar no molesta a nadie:

```rust
fn main() {
    let s = String::from("mar");
    let a = &s;
    let b = &s;
    println!("{a} {b} {s}");
}
```
```salida
mar mar mar
```

Con `*` llegas al valor detrás de una referencia. En la práctica casi no lo escribes, porque el punto (`texto.len()`) y `println!` lo hacen solos.

### Una referencia nunca queda colgando
¿Y si el dueño muere mientras el préstamo sigue vivo? No compila:

```rust error=E0597
fn main() {
    let r;
    {
        let s = String::from("hola");
        r = &s;
    } // s se libera aquí
    println!("{r}"); // r apuntaría a memoria liberada
}
```

Ese error, usar memoria ya liberada, es responsable de una enorme cantidad de fallas de seguridad en C y C++. En Rust es imposible en código normal.

::: huecos Presta el texto en lugar de moverlo.
```rust
fn mostrar(t: ⟦&String¦&str⟧) {
    println!("{t}");
}

fn main() {
    let nota = String::from("pan");
    mostrar(⟦&nota⟧);
    mostrar(⟦&nota⟧);
}
```
> La firma dice que recibe un préstamo y quien llama lo hace visible con `&`. Por eso puedes llamar dos veces.
:::

::: quiz ¿Qué pasa con el dato original cuando una función recibe `&s` y termina?
- [ ] Se libera
- [ ] Pasa a ser propiedad de la función
- [x] Nada: el dueño sigue siendo el mismo
> Un préstamo no cambia de dueño, y solo el dueño libera.
:::

::: reto `caben` dice si dos textos, separados por un espacio, miden `limite` bytes o menos. Su firma se queda con los textos y las pruebas los necesitan después. Cambia la firma para que solo los preste y completa el cuerpo.
```rust inicio nocompila
pub fn caben(a: String, b: String, limite: usize) -> bool {
    todo!()
}
```
```rust solucion
pub fn caben(a: &String, b: &String, limite: usize) -> bool {
    a.len() + 1 + b.len() <= limite
}
```
```rust pruebas
#[test]
fn mide_y_no_se_queda_con_nada() {
    let a = String::from("mar");
    let b = String::from("azul");
    assert!(caben(&a, &b, 8));
    assert!(!caben(&a, &b, 7));
    assert_eq!(a + &b, "marazul"); // siguen siendo nuestros
}
```
? Las pruebas llaman con `&a` y `&b`. ¿Qué tipo tiene una referencia a un `String`?
? Suma los dos largos y uno más por el espacio.
? Una comparación ya es un `bool`: puede ser la última línea.
:::

## prestar-mutable | Prestar para modificar | 16
`&mut` presta un dato con permiso de cambiarlo:

```rust
fn agregar_punto(texto: &mut String) {
    texto.push('.');
}

fn main() {
    let mut s = String::from("Fin");
    agregar_punto(&mut s);
    println!("{s}");
}
```
```salida
Fin.
```

El dueño debe ser `mut`, y tanto la firma como la llamada dicen `&mut`. Nadie modifica tus datos a escondidas.

### La regla de oro
En cada momento puedes tener **una** de estas dos cosas, nunca ambas:

- muchas referencias de lectura (`&T`), o
- una sola referencia de escritura (`&mut T`).

```rust error=E0502
fn main() {
    let mut s = String::from("hola");
    let mirando = &s;
    s.push('!');
    println!("{mirando}");
}
```

¿Por qué tanto? `push` puede necesitar más espacio y mudar el texto a otro lugar del montón. `mirando` quedaría apuntando al sitio viejo. Con esta regla el problema no existe, y tampoco las **carreras de datos** entre hilos.

Un préstamo dura hasta su **último uso**, no hasta el final del bloque. Por eso esto sí funciona:

```rust
fn main() {
    let mut s = String::from("hola");
    let mirando = &s;
    println!("{mirando}"); // último uso: aquí termina el préstamo
    s.push('!');
    println!("{s}");
}
```
```salida
hola
hola!
```

> Cuando el compilador se queje de préstamos, busca el último uso de cada referencia. Muchas veces basta con mover una línea.

::: quiz ¿Qué combinación permite Rust al mismo tiempo sobre el mismo dato?
- [ ] Dos `&mut`
- [ ] Un `&mut` y un `&`
- [x] Diez `&`
> O muchos lectores o un escritor. Si alguien puede escribir, nadie más puede estar mirando.
:::

::: quiz ¿Compila este programa?
```rust
fn main() {
    let mut v = [1, 2, 3];
    let r = &mut v;
    r[0] = 9;
    println!("{:?}", v);
}
```
- [x] Sí, imprime `[9, 2, 3]`
- [ ] No, porque `v` está prestada cuando se imprime
> El último uso de `r` es `r[0] = 9`. Al llegar al `println!` ese préstamo ya terminó.
:::

::: huecos Duplica el número a través de una referencia.
```rust
fn duplicar(n: ⟦&mut i32⟧) {
    ⟦*n⟧ *= 2;
}

fn main() {
    let ⟦mut⟧ x = 21;
    duplicar(&mut x);
    println!("{x}"); // 42
}
```
> `*n` es el valor al que apunta la referencia. Con números hay que escribir el asterisco para operar sobre él.
:::

::: reto Pasa dinero de una cuenta a otra. Si no alcanza, no toques nada y devuelve `false`. Si alcanza, mueve el monto y devuelve `true`.
```rust inicio
pub fn transferir(desde: &mut u32, hacia: &mut u32, monto: u32) -> bool {
    todo!()
}
```
```rust solucion
pub fn transferir(desde: &mut u32, hacia: &mut u32, monto: u32) -> bool {
    if *desde < monto {
        return false;
    }
    *desde -= monto;
    *hacia += monto;
    true
}
```
```rust pruebas
#[test]
fn alcanza() {
    let mut ana = 100;
    let mut beto = 20;
    assert!(transferir(&mut ana, &mut beto, 100));
    assert_eq!((ana, beto), (0, 120));
}

#[test]
fn no_alcanza() {
    let mut ana = 100;
    let mut beto = 20;
    assert!(!transferir(&mut ana, &mut beto, 101));
    assert_eq!((ana, beto), (100, 20));
}
```
? `desde` es una referencia. El número está en `*desde`.
? Revisa primero y sal con `return false;`. Así el resto queda sin sangría.
? Un `u32` no puede ser negativo: si restas antes de revisar, el programa se detiene con un panic.
:::

## slices | Trozos: slices y &str | 9
Un **slice** es un préstamo de una parte de una colección. No copia: guarda una dirección y un largo.

```rust
fn main() {
    let dias = [10, 20, 30, 40, 50];
    let medio = &dias[1..4];
    println!("{medio:?} {}", medio.len());
    println!("{:?} {:?}", &dias[..2], &dias[3..]);
}
```
```salida
[20, 30, 40] 3
[10, 20] [40, 50]
```

Su tipo es `&[i32]`. El trozo de un texto es `&str`, y ahora sí puedes entender los dos tipos de texto de Rust:

- `String` es **dueño** de su texto, puede crecer y vive en el montón.
- `&str` es un **préstamo** de un texto que está en otro lado: dentro de un `String` o grabado en el programa, como `"hola"`.

```rust
fn primera_palabra(texto: &str) -> &str {
    match texto.find(' ') {
        Some(i) => &texto[..i],
        None => texto,
    }
}

fn main() {
    let s = String::from("hola mundo");
    println!("{}", primera_palabra(&s));
    println!("{}", primera_palabra("Rust"));
}
```
```salida
hola
Rust
```

No te preocupes por el `match`: lo verás al empezar el nivel 2. Lo importante es que la función recibe `&str` y sirve para ambos tipos de texto, porque `&String` se convierte en `&str` automáticamente.

> Regla práctica: recibe `&str` y `&[T]` en tus funciones; guarda `String` y `Vec<T>` en tus datos.

Y como el resultado es un préstamo de `s`, no puedes modificar `s` mientras lo uses. El compilador conecta ambas cosas por ti.

::: quiz ¿Qué parámetro es más flexible para una función que solo lee un texto?
- [ ] `String`
- [ ] `&String`
- [x] `&str`
> `&str` acepta literales, `&String` y trozos. `String` obligaría a quien llama a entregar la propiedad.
:::

::: salida ¿Qué imprime?
```rust
fn suma(v: &[i32]) -> i32 {
    let mut t = 0;
    for x in v {
        t += x;
    }
    t
}

fn main() {
    let d = [1, 2, 3, 4, 5];
    println!("{} {}", suma(&d[1..3]), suma(&d));
}
```
```salida
5 15
```
> `d[1..3]` son las posiciones 1 y 2: los valores 2 y 3. La misma función sirve para un trozo o para el arreglo entero.
:::

::: reto Escribe `max_seguidos`: devuelve la mayor cantidad de valores `true` consecutivos dentro del slice.
```rust inicio
pub fn max_seguidos(datos: &[bool]) -> usize {
    todo!()
}
```
```rust solucion
pub fn max_seguidos(datos: &[bool]) -> usize {
    let mut mejor = 0;
    let mut actual = 0;
    for &d in datos {
        if d {
            actual += 1;
            if actual > mejor {
                mejor = actual;
            }
        } else {
            actual = 0;
        }
    }
    mejor
}
```
```rust pruebas
#[test]
fn vacio() {
    assert_eq!(max_seguidos(&[]), 0);
    assert_eq!(max_seguidos(&[false, false]), 0);
}

#[test]
fn rachas() {
    assert_eq!(max_seguidos(&[true, true, false, true]), 2);
    assert_eq!(max_seguidos(&[false, true, true, true]), 3);
}
```
? Lleva dos contadores: la racha actual y la mejor que has visto.
? Al recorrer `&[bool]`, cada elemento es un `&bool`. Escribe `for &d in datos` para obtener el `bool` directo.
:::
