# Punteros inteligentes | 3 | Box, Rc, RefCell y compañía: cuándo salirse del dueño único.

## box | Box y los tipos recursivos | 7
Un **puntero inteligente** es un struct que apunta a un dato y le agrega algo. El más simple es `Box<T>`: un dueño único cuyo dato vive en el montón.

¿Para qué lo necesitas?

- Para **tipos recursivos**, que se contienen a sí mismos.
- Para guardar un `dyn Trait`.
- Para mover un dato enorme sin copiarlo: solo viaja el puntero.

```rust error=E0072
enum Lista {
    Nodo(i32, Lista), // ¿cuánto mide? una Lista que contiene una Lista que...
    Fin,
}

fn main() {
    let _l = Lista::Nodo(1, Lista::Fin);
}
```

El compilador necesita saber el tamaño de cada tipo. Con una caja, el nodo mide un entero más un puntero:

```rust
#[derive(Debug)]
enum Arbol {
    Hoja,
    Nodo(Box<Arbol>, i32, Box<Arbol>),
}

impl Arbol {
    fn insertar(self, v: i32) -> Arbol {
        match self {
            Arbol::Hoja => Arbol::Nodo(Box::new(Arbol::Hoja), v, Box::new(Arbol::Hoja)),
            Arbol::Nodo(i, x, d) if v < x => Arbol::Nodo(Box::new(i.insertar(v)), x, d),
            Arbol::Nodo(i, x, d) => Arbol::Nodo(i, x, Box::new(d.insertar(v))),
        }
    }

    fn en_orden(&self, salida: &mut Vec<i32>) {
        if let Arbol::Nodo(i, x, d) = self {
            i.en_orden(salida);
            salida.push(*x);
            d.en_orden(salida);
        }
    }
}

fn main() {
    let arbol = [5, 2, 8, 1].into_iter().fold(Arbol::Hoja, Arbol::insertar);
    let mut v = vec![];
    arbol.en_orden(&mut v);
    println!("{v:?}");
}
```
```salida
[1, 2, 5, 8]
```

`Option<Box<T>>` ocupa lo mismo que `Box<T>`: Rust usa la dirección cero, que nunca es válida, para representar `None`.

> Las listas enlazadas son un clásico de los cursos y una mala elección casi siempre. Un `Vec` es más rápido porque sus datos están juntos en memoria.

::: quiz ¿Por qué `enum Lista { Nodo(i32, Lista), Fin }` no compila?
- [ ] Porque los enums no pueden ser recursivos
- [x] Porque tendría tamaño infinito
- [ ] Porque falta `#[derive(Clone)]`
> Con `Box<Lista>` el tamaño vuelve a ser finito: un puntero siempre mide lo mismo.
:::

::: reto Implementa una pila con lista enlazada: `meter`, `sacar` y `tope`. `sacar` no debe clonar.
```rust inicio
struct Nodo<T> {
    valor: T,
    sigue: Option<Box<Nodo<T>>>,
}

pub struct Pila<T> {
    cabeza: Option<Box<Nodo<T>>>,
}

impl<T> Pila<T> {
    pub fn nueva() -> Self {
        Pila { cabeza: None }
    }

    pub fn meter(&mut self, valor: T) {
        todo!()
    }

    pub fn sacar(&mut self) -> Option<T> {
        todo!()
    }

    pub fn tope(&self) -> Option<&T> {
        todo!()
    }
}
```
```rust solucion
struct Nodo<T> {
    valor: T,
    sigue: Option<Box<Nodo<T>>>,
}

pub struct Pila<T> {
    cabeza: Option<Box<Nodo<T>>>,
}

impl<T> Pila<T> {
    pub fn nueva() -> Self {
        Pila { cabeza: None }
    }

    pub fn meter(&mut self, valor: T) {
        let sigue = self.cabeza.take();
        self.cabeza = Some(Box::new(Nodo { valor, sigue }));
    }

    pub fn sacar(&mut self) -> Option<T> {
        let nodo = self.cabeza.take()?;
        self.cabeza = nodo.sigue;
        Some(nodo.valor)
    }

    pub fn tope(&self) -> Option<&T> {
        self.cabeza.as_ref().map(|n| &n.valor)
    }
}

impl<T> Drop for Pila<T> {
    // Sin esto, soltar una pila enorme se haría en recursión y agotaría el stack.
    fn drop(&mut self) {
        while self.sacar().is_some() {}
    }
}
```
```rust pruebas
#[test]
fn ultimo_en_entrar_primero_en_salir() {
    let mut p = Pila::nueva();
    p.meter(String::from("a"));
    p.meter(String::from("b"));
    assert_eq!(p.tope().map(String::as_str), Some("b"));
    assert_eq!(p.sacar().as_deref(), Some("b"));
    assert_eq!(p.sacar().as_deref(), Some("a"));
    assert_eq!(p.sacar(), None);
}
```
? No puedes mover algo fuera de `&mut self`. `Option::take()` saca el valor y deja `None` en su lugar.
? `meter`: toma la cabeza vieja y ponla como `sigue` del nodo nuevo.
? Extra: prueba con un millón de elementos. Sin un `Drop` propio, liberar la lista es recursivo y agota la pila de memoria.
:::

## rc | Rc y Weak: varios dueños | 17
A veces un dato no tiene un único dueño natural. En un grafo, varios nodos señalan al mismo. `Rc<T>` (*reference counted*) lleva la cuenta de cuántos dueños hay y libera el dato cuando llega a cero:

```rust
use std::rc::Rc;

fn main() {
    let a = Rc::new(String::from("compartido"));
    let b = Rc::clone(&a); // no copia el texto, solo suma uno al contador
    println!("{} dueños", Rc::strong_count(&a));
    {
        let _c = Rc::clone(&a);
        println!("{} dueños", Rc::strong_count(&a));
    }
    println!("{} dueños: {b}", Rc::strong_count(&a));
}
```
```salida
2 dueños
3 dueños
2 dueños: compartido
```

Dos límites:

- `Rc` solo da acceso de **lectura**. Si varios son dueños, nadie puede modificar sin más.
- `Rc` es para **un solo hilo**. Su contador no está protegido. Entre hilos se usa `Arc`.

### Ciclos y Weak
Si A es dueño de B y B es dueño de A, el contador nunca llega a cero y la memoria se pierde. La solución es que uno de los dos apunte sin ser dueño, con `Weak`:

```rust
use std::cell::RefCell;
use std::rc::{Rc, Weak};

struct Carpeta {
    nombre: String,
    padre: RefCell<Weak<Carpeta>>,        // no es dueño
    hijas: RefCell<Vec<Rc<Carpeta>>>,     // sí es dueña
}

fn carpeta(nombre: &str) -> Rc<Carpeta> {
    Rc::new(Carpeta {
        nombre: nombre.into(),
        padre: RefCell::new(Weak::new()),
        hijas: RefCell::new(vec![]),
    })
}

fn main() {
    let raiz = carpeta("raíz");
    let fotos = carpeta("fotos");
    *fotos.padre.borrow_mut() = Rc::downgrade(&raiz);
    raiz.hijas.borrow_mut().push(Rc::clone(&fotos));

    println!("{:?}", fotos.padre.borrow().upgrade().map(|p| p.nombre.clone()));
    drop(raiz);
    println!("{}", fotos.padre.borrow().upgrade().is_none());
}
```
```salida
Some("raíz")
true
```

`upgrade()` devuelve un `Option`, porque el dato puede haber desaparecido ya.

> Antes de armar un grafo con `Rc`, considera guardar los nodos en un `Vec` y conectarlos por posición (`usize`). Es más simple, más rápido y el compilador no pelea contigo. Los *crates* `petgraph` y `slotmap` lo hacen muy bien.

::: quiz ¿Qué hace `Rc::clone(&a)` si `a` contiene un texto de 1 MB?
- [ ] Copia el megabyte
- [x] Suma uno a un contador
- [ ] Mueve `a`
> Por eso se suele escribir `Rc::clone(&a)` en vez de `a.clone()`: deja claro que es barato.
:::

::: quiz En un árbol donde los hijos conocen a su padre, ¿quién debe usar `Weak`?
- [x] El hijo hacia el padre
- [ ] El padre hacia los hijos
- [ ] Ambos
> El padre es el dueño de sus hijos. Si ambos usaran `Weak`, nadie sería dueño y todo se liberaría de inmediato.
:::

::: reto Un hilo de comentarios donde cada respuesta conoce a quién responde. Completa `responder`, `profundidad` (0 para el primero) y `total` (el comentario más todo lo que cuelga de él). No debe perderse memoria.
```rust inicio
use std::cell::RefCell;
use std::rc::{Rc, Weak};

pub struct Comentario {
    pub texto: String,
    padre: Weak<Comentario>,
    respuestas: RefCell<Vec<Rc<Comentario>>>,
}

pub fn publicar(texto: &str) -> Rc<Comentario> {
    Rc::new(Comentario { texto: texto.into(), padre: Weak::new(), respuestas: RefCell::default() })
}

/// Crea la respuesta, la guarda en `a` y la devuelve.
pub fn responder(a: &Rc<Comentario>, texto: &str) -> Rc<Comentario> {
    todo!()
}

impl Comentario {
    pub fn profundidad(&self) -> usize {
        todo!()
    }

    pub fn total(&self) -> usize {
        todo!()
    }
}
```
```rust solucion
use std::cell::RefCell;
use std::rc::{Rc, Weak};

pub struct Comentario {
    pub texto: String,
    padre: Weak<Comentario>,
    respuestas: RefCell<Vec<Rc<Comentario>>>,
}

pub fn publicar(texto: &str) -> Rc<Comentario> {
    Rc::new(Comentario { texto: texto.into(), padre: Weak::new(), respuestas: RefCell::default() })
}

/// Crea la respuesta, la guarda en `a` y la devuelve.
pub fn responder(a: &Rc<Comentario>, texto: &str) -> Rc<Comentario> {
    let nueva = Rc::new(Comentario {
        texto: texto.into(),
        padre: Rc::downgrade(a),
        respuestas: RefCell::default(),
    });
    a.respuestas.borrow_mut().push(Rc::clone(&nueva));
    nueva
}

impl Comentario {
    pub fn profundidad(&self) -> usize {
        match self.padre.upgrade() {
            Some(p) => 1 + p.profundidad(),
            None => 0,
        }
    }

    pub fn total(&self) -> usize {
        1 + self.respuestas.borrow().iter().map(|r| r.total()).sum::<usize>()
    }
}
```
```rust pruebas
#[test]
fn cuenta_y_mide() {
    let a = publicar("¿Rust o C?");
    let b = responder(&a, "Rust");
    let c = responder(&b, "¿Por qué?");
    responder(&a, "Los dos");
    assert_eq!((a.profundidad(), b.profundidad(), c.profundidad()), (0, 1, 2));
    assert_eq!((a.total(), b.total(), c.total()), (4, 2, 1));
}

#[test]
fn se_libera_todo() {
    let a = publicar("hola");
    let b = responder(&a, "hola");
    assert_eq!(Rc::strong_count(&a), 1, "la respuesta no debe ser dueña de su padre");
    let testigo = Rc::downgrade(&b);
    drop(b);
    assert!(testigo.upgrade().is_some(), "el padre sí es dueño de sus respuestas");
    drop(a);
    assert!(testigo.upgrade().is_none());
}
```
? El padre de la respuesta es `Rc::downgrade(a)`: lo señala sin ser su dueño.
? Guarda una copia con `Rc::clone(&nueva)` en `a.respuestas.borrow_mut()` y devuelve la original.
? `profundidad` y `total` son recursivas. Una sube por `padre.upgrade()` y la otra baja por `respuestas.borrow()`.
:::

## refcell | Mutabilidad interior | 16
La regla de «muchos lectores o un escritor» se revisa al compilar. `RefCell<T>` la revisa **al ejecutar**, y te deja modificar algo a través de una referencia `&`:

```rust
use std::cell::RefCell;

struct Registro {
    lineas: RefCell<Vec<String>>,
}

impl Registro {
    fn anotar(&self, t: &str) { // &self, no &mut self
        self.lineas.borrow_mut().push(t.to_string());
    }
}

fn main() {
    let r = Registro { lineas: RefCell::new(vec![]) };
    r.anotar("inicio");
    r.anotar("fin");
    println!("{:?}", r.lineas.borrow());
}
```
```salida
["inicio", "fin"]
```

La regla sigue vigente. Si la rompes, el programa entra en panic:

```rust panic
use std::cell::RefCell;

fn main() {
    let c = RefCell::new(5);
    let leyendo = c.borrow();
    *c.borrow_mut() += 1; // ya hay alguien leyendo
    println!("{leyendo}");
}
```

La familia completa:

- `Cell<T>`: para valores pequeños. Se lee y se escribe entero con `get` y `set`, sin riesgo de panic.
- `RefCell<T>`: presta referencias y revisa al ejecutar.
- `OnceCell<T>` y `LazyCell<T>`: se llenan una sola vez, al primer uso.
- `Mutex<T>` y `RwLock<T>`: lo mismo entre hilos.
- `UnsafeCell<T>`: la base de todas. Es la única forma legal de modificar detrás de un `&`.

`Rc<RefCell<T>>` combina varios dueños con modificación. Aparece mucho en interfaces gráficas y en grafos:

```rust
use std::{cell::RefCell, rc::Rc};

fn main() {
    let saldo = Rc::new(RefCell::new(100));
    let cajero = Rc::clone(&saldo);
    *cajero.borrow_mut() -= 30;
    println!("{}", saldo.borrow());
}
```
```salida
70
```

> Si acabas usando `Rc<RefCell<...>>` en todas partes, suele ser señal de que falta decidir quién es el dueño. Replantea la estructura antes de seguir.

::: quiz ¿Cuándo detecta `RefCell` un préstamo inválido?
- [ ] Al compilar
- [x] Al ejecutar, con un panic
- [ ] Nunca: permite cualquier cosa
> Cambias una garantía de compilación por flexibilidad. Con `try_borrow_mut` puedes manejarlo sin panic.
:::

::: huecos Cuenta cuántas veces se consulta, sin pedir `&mut self`.
```rust
use std::cell::Cell;

struct Sensor {
    valor: f64,
    lecturas: ⟦Cell<u32>⟧,
}

impl Sensor {
    fn leer(⟦&self⟧) -> f64 {
        self.lecturas.⟦set⟧(self.lecturas.get() + 1);
        self.valor
    }
}

fn main() {
    let s = Sensor { valor: 21.5, lecturas: Cell::new(0) };
    s.leer();
    s.leer();
    println!("{} {}", s.valor, s.lecturas.get()); // 21.5 2
}
```
> `Cell` basta porque el contador es `Copy`. No hay préstamos y por lo tanto no puede fallar.
:::

::: reto `Memoria` envuelve una función lenta y recuerda sus resultados. `valor` recibe `&self` y solo llama a la función la primera vez que ve cada número. `calculos` dice cuántas veces la llamó de verdad.
```rust inicio
use std::cell::{Cell, RefCell};
use std::collections::HashMap;

pub struct Memoria<F> {
    f: F,
    guardados: RefCell<HashMap<u64, u64>>,
    calculos: Cell<u32>,
}

impl<F: Fn(u64) -> u64> Memoria<F> {
    pub fn nueva(f: F) -> Self {
        Memoria { f, guardados: RefCell::default(), calculos: Cell::new(0) }
    }

    pub fn valor(&self, n: u64) -> u64 {
        todo!()
    }

    pub fn calculos(&self) -> u32 {
        todo!()
    }
}
```
```rust solucion
use std::cell::{Cell, RefCell};
use std::collections::HashMap;

pub struct Memoria<F> {
    f: F,
    guardados: RefCell<HashMap<u64, u64>>,
    calculos: Cell<u32>,
}

impl<F: Fn(u64) -> u64> Memoria<F> {
    pub fn nueva(f: F) -> Self {
        Memoria { f, guardados: RefCell::default(), calculos: Cell::new(0) }
    }

    pub fn valor(&self, n: u64) -> u64 {
        let guardado = self.guardados.borrow().get(&n).copied();
        if let Some(v) = guardado {
            return v;
        }
        let v = (self.f)(n); // sin ningún préstamo activo
        self.calculos.set(self.calculos.get() + 1);
        self.guardados.borrow_mut().insert(n, v);
        v
    }

    pub fn calculos(&self) -> u32 {
        self.calculos.get()
    }
}
```
```rust pruebas
#[test]
fn solo_calcula_una_vez() {
    let m = Memoria::nueva(|n| n * n);
    assert_eq!((m.valor(4), m.valor(4), m.valor(5), m.valor(4)), (16, 16, 25, 16));
    assert_eq!(m.calculos(), 2);
}

#[test]
fn cada_una_recuerda_lo_suyo() {
    let doble = Memoria::nueva(|n| n * 2);
    let triple = Memoria::nueva(|n| n * 3);
    assert_eq!((doble.valor(3), triple.valor(3)), (6, 9));
    assert_eq!((doble.calculos(), triple.calculos()), (1, 1));
}
```
? `self.guardados.borrow().get(&n).copied()` te da un `Option<u64>` y suelta el préstamo en esa misma línea.
? Para llamar a una función guardada en un campo se escribe `(self.f)(n)`.
? Si sigues leyendo cuando pides `borrow_mut()`, hay un panic. Guarda el resultado al final.
:::

## drop-deref | Drop, Deref y Cow | 15
`Drop` corre cuando un valor sale de su bloque. Es la base de un patrón muy potente: **adquirir un recurso es crear un valor, y soltarlo es dejarlo morir** (RAII).

```rust
struct Archivo(&'static str);

impl Drop for Archivo {
    fn drop(&mut self) {
        println!("cierro {}", self.0);
    }
}

fn main() {
    let _a = Archivo("a.txt");
    let _b = Archivo("b.txt");
    let c = Archivo("c.txt");
    drop(c); // antes de tiempo
    println!("fin de main");
}
```
```salida
cierro c.txt
fin de main
cierro b.txt
cierro a.txt
```

Las variables se liberan en orden inverso al de creación. Los campos de un struct, en el orden en que se declararon. Funciona también si hay un `return` temprano o un panic, y por eso archivos, conexiones y candados se cierran solos.

> `let _ = algo();` libera el valor de inmediato. `let _guardia = algo();` lo mantiene vivo hasta el final del bloque. Con candados, esa diferencia es un bug clásico.

### Deref
`Deref` permite que un puntero inteligente se comporte como el dato que contiene. Por eso puedes llamar métodos de `str` sobre un `String`, o pasar `&Box<T>` donde piden `&T`. Impleméntalo solo en tipos que de verdad sean punteros.

### Cow: clonar solo si hace falta
`Cow` (*clone on write*) es prestado o propio, según el caso:

```rust
use std::borrow::Cow;

fn sin_espacios(t: &str) -> Cow<'_, str> {
    if t.contains(' ') {
        Cow::Owned(t.replace(' ', "_"))
    } else {
        Cow::Borrowed(t) // cero copias
    }
}

fn main() {
    for t in ["mar", "mar azul"] {
        let r = sin_espacios(t);
        println!("{r} {}", matches!(r, Cow::Borrowed(_)));
    }
}
```
```salida
mar true
mar_azul false
```

::: salida ¿Qué imprime?
```rust
struct N(u8);

impl Drop for N {
    fn drop(&mut self) {
        print!("{} ", self.0);
    }
}

fn main() {
    let _x = N(1);
    let _ = N(2);
    let _y = N(3);
    print!("fin ");
}
```
```salida
2 fin 3 1
```
> `let _` no guarda el valor: el 2 se libera en el acto. Los otros se liberan al final, en orden inverso.
:::

::: quiz ¿Cuándo conviene devolver `Cow<str>`?
- [ ] Siempre que devuelvas texto
- [x] Cuando casi siempre puedes devolver lo mismo que entró y solo a veces hay que cambiarlo
- [ ] Cuando el texto es muy largo
> Si siempre construyes un texto nuevo, devuelve `String`. Si nunca lo cambias, `&str`.
:::

::: reto `AlSalir` guarda una acción y la ejecuta cuando muere, pase lo que pase. Con `cancelar` se va sin ejecutarla. Es el patrón que usan los programas para limpiar archivos temporales.
```rust inicio
pub struct AlSalir<F: FnOnce()> {
    accion: Option<F>,
}

impl<F: FnOnce()> AlSalir<F> {
    pub fn nueva(accion: F) -> Self {
        todo!()
    }

    pub fn cancelar(mut self) {
        todo!()
    }
}

// impl Drop
```
```rust solucion
pub struct AlSalir<F: FnOnce()> {
    accion: Option<F>,
}

impl<F: FnOnce()> AlSalir<F> {
    pub fn nueva(accion: F) -> Self {
        AlSalir { accion: Some(accion) }
    }

    pub fn cancelar(mut self) {
        self.accion = None; // al terminar esta función, self muere sin acción
    }
}

impl<F: FnOnce()> Drop for AlSalir<F> {
    fn drop(&mut self) {
        if let Some(accion) = self.accion.take() {
            accion();
        }
    }
}
```
```rust pruebas
#[cfg(test)]
mod pruebas {
    use super::*;
    use std::cell::RefCell;

    #[test]
    fn corre_al_final() {
        let diario = RefCell::new(vec![]);
        {
            let _limpieza = AlSalir::nueva(|| diario.borrow_mut().push("limpio"));
            diario.borrow_mut().push("trabajo");
        }
        assert_eq!(*diario.borrow(), ["trabajo", "limpio"]);
    }

    #[test]
    fn corre_aunque_salgas_antes() {
        let veces = RefCell::new(0);
        let leer = |texto: &str| -> Option<i32> {
            let _limpieza = AlSalir::nueva(|| *veces.borrow_mut() += 1);
            let n = texto.parse().ok()?; // con una letra, sale por aquí
            Some(n)
        };
        assert_eq!((leer("5").is_some(), leer("x").is_some()), (true, false));
        assert_eq!(*veces.borrow(), 2);
    }

    #[test]
    fn cancelada_no_corre() {
        let veces = RefCell::new(0);
        AlSalir::nueva(|| *veces.borrow_mut() += 1).cancelar();
        assert_eq!(*veces.borrow(), 0);
    }
}
```
? Llamar a un `FnOnce` lo consume, y `drop` solo te da `&mut self`. Por eso la acción está en un `Option`.
? `self.accion.take()` saca la acción y deja `None`.
? `cancelar` recibe `self`: basta con dejar la acción en `None` y dejarlo morir.
:::
