# Concurrencia | 3 | Varios hilos a la vez, con el compilador cuidando que no se pisen.

## hilos | Hilos | 16
Un **hilo** ejecuta código al mismo tiempo que los demás. Tu computador tiene varios núcleos, y con hilos los pones a trabajar juntos.

```rust
use std::thread;

fn main() {
    let datos = vec![1, 2, 3];
    let h = thread::spawn(move || datos.iter().sum::<i32>());
    println!("{}", h.join().unwrap());
}
```
```salida
6
```

`spawn` lanza el hilo y `join` espera a que termine y te da su resultado. Si el hilo entró en panic, `join` devuelve `Err` y tu programa sigue vivo.

`move` es obligatorio aquí: el hilo podría vivir más que la función que lo creó, así que debe ser dueño de lo que usa. Sin él no compila:

```rust error=E0373
use std::thread;

fn main() {
    let datos = vec![1, 2, 3];
    let h = thread::spawn(|| println!("{datos:?}"));
    h.join().unwrap();
}
```

### Hilos que prestan
Si los hilos terminan antes que tus datos, usa `thread::scope`. Garantiza que todos acaben al cerrar el bloque, y entonces prestar es seguro:

```rust
use std::thread;

fn main() {
    let datos: Vec<u64> = (1..=1000).collect();
    let total: u64 = thread::scope(|s| {
        let partes: Vec<_> = datos
            .chunks(250)
            .map(|parte| s.spawn(move || parte.iter().sum::<u64>()))
            .collect();
        partes.into_iter().map(|h| h.join().unwrap()).sum()
    });
    println!("{total}");
}
```
```salida
500500
```

Para repartir cálculos no hace falta que lo hagas a mano. Con el crate **rayon** cambias `iter()` por `par_iter()` y listo:

```rust crate=rayon
use rayon::prelude::*;

fn main() {
    let total: u64 = (1..=1000u64).into_par_iter().map(|n| n * n).sum();
    println!("{total}");
}
```
```salida
333833500
```

> Crear un hilo cuesta decenas de microsegundos. Para tareas diminutas, repartir sale más caro que hacerlo en uno solo. Mide.

::: quiz ¿Qué permite `thread::scope` que `thread::spawn` no?
- [ ] Usar más núcleos
- [x] Que los hilos presten variables locales sin `move` ni `Arc`
- [ ] Cancelar un hilo
> El bloque espera a todos los hilos antes de terminar, así que los datos prestados siguen vivos.
:::

::: huecos Reparte el trabajo en dos hilos.
```rust
use std::thread;

fn main() {
    let v = vec![4, 9, 2, 7];
    let (a, b) = v.split_at(2);
    let mayor = thread::⟦scope⟧(|s| {
        let x = s.⟦spawn⟧(|| a.iter().max());
        let y = b.iter().max(); // este hilo también trabaja
        x.⟦join()⟧.unwrap().max(y)
    });
    println!("{mayor:?}"); // Some(9)
}
```
> El hilo principal hace una mitad mientras el otro hace la suya.
:::

::: reto Ejecuta cada tarea en su propio hilo, **todas a la vez**, y devuelve los resultados en orden. Si una tarea entra en panic, su resultado es `None` y las demás siguen.
```rust inicio
pub type Tarea = Box<dyn FnOnce() -> i32 + Send>;

pub fn ejecutar_todas(tareas: Vec<Tarea>) -> Vec<Option<i32>> {
    todo!()
}
```
```rust solucion
pub type Tarea = Box<dyn FnOnce() -> i32 + Send>;

pub fn ejecutar_todas(tareas: Vec<Tarea>) -> Vec<Option<i32>> {
    // Este collect es necesario: lanza todos los hilos antes de esperar al primero.
    let hilos: Vec<_> = tareas.into_iter().map(std::thread::spawn).collect();
    hilos.into_iter().map(|h| h.join().ok()).collect()
}
```
```rust pruebas
#[test]
fn en_orden() {
    let r = ejecutar_todas(vec![Box::new(|| 1), Box::new(|| 2), Box::new(|| 3)]);
    assert_eq!(r, [Some(1), Some(2), Some(3)]);
    assert!(ejecutar_todas(vec![]).is_empty());
}

#[test]
fn un_panic_no_tumba_a_las_demas() {
    let r = ejecutar_todas(vec![Box::new(|| 1), Box::new(|| panic!("a propósito")), Box::new(|| 3)]);
    assert_eq!(r, [Some(1), None, Some(3)]);
}

#[test]
fn corren_a_la_vez() {
    use std::{sync::mpsc, time::Duration};
    let (tx, rx) = mpsc::channel();
    // La primera espera un aviso de la segunda.
    let r = ejecutar_todas(vec![
        Box::new(move || rx.recv_timeout(Duration::from_secs(2)).unwrap_or(-1)),
        Box::new(move || {
            tx.send(7).unwrap();
            0
        }),
    ]);
    assert_eq!(r, [Some(7), Some(0)], "la segunda no arrancó hasta que terminó la primera");
}
```
? `thread::spawn(tarea)` acepta la caja directamente, porque una `Box<dyn FnOnce()>` también se puede llamar.
? Los iteradores son perezosos. Si lanzas y esperas en la misma cadena, corren de a una. Junta primero los hilos en un `Vec`.
? `join()` devuelve `Err` si el hilo entró en panic, y `.ok()` lo convierte en `None`.
:::

## canales | Canales: pasar mensajes | 16
Una forma segura de coordinar hilos es que no compartan nada: que se envíen mensajes. Un **canal** tiene un extremo para enviar y otro para recibir.

```rust
use std::sync::mpsc;
use std::thread;

fn main() {
    let (tx, rx) = mpsc::channel();

    for id in 1..=3 {
        let tx = tx.clone();
        thread::spawn(move || {
            tx.send(id * 10).unwrap();
        });
    }
    drop(tx); // importante: queda abierto mientras exista algún emisor

    let mut recibidos: Vec<i32> = rx.iter().collect();
    recibidos.sort();
    println!("{recibidos:?}");
}
```
```salida
[10, 20, 30]
```

*mpsc* significa «varios productores, un consumidor». Al enviar, el valor **se mueve**: quien lo envió ya no puede tocarlo. Por eso no hay carreras de datos.

El `for` sobre `rx` termina cuando todos los `tx` se han liberado. Si olvidas ese `drop(tx)`, el programa se queda esperando para siempre.

### Canales con límite
`channel()` no tiene tope: si produces más rápido de lo que consumes, la memoria crece sin parar. `sync_channel(n)` frena al productor cuando hay `n` mensajes en espera. Eso se llama **contrapresión** (*backpressure*), y en sistemas reales casi siempre la quieres.

```rust
use std::sync::mpsc::sync_channel;
use std::thread;

fn main() {
    let (tx, rx) = sync_channel(2);
    let productor = thread::spawn(move || {
        for i in 0..5 {
            tx.send(i).unwrap(); // espera si ya hay 2 sin leer
        }
    });
    let suma: i32 = rx.iter().sum();
    productor.join().unwrap();
    println!("{suma}");
}
```
```salida
10
```

> Para varios consumidores usa el crate `crossbeam-channel`, que además permite esperar en varios canales a la vez.

::: quiz ¿Cuándo termina el ciclo `for m in rx`?
- [ ] Cuando el canal queda vacío
- [x] Cuando se liberaron todos los emisores y ya no quedan mensajes
- [ ] Al llegar al primer error
> Un canal vacío solo significa «espera». Que no queden emisores significa «no vendrá nada más».
:::

::: quiz Un hilo lee un archivo enorme y otro lo procesa despacio. ¿Qué canal usas?
- [ ] `channel()`
- [x] `sync_channel(100)`
> Con el canal sin límite, el archivo entero acabaría en memoria esperando turno.
:::

::: reto Construye una etapa de una cadena de montaje: en un hilo aparte recibe cada valor de `entrada`, le aplica `f` y lo pasa a un canal con espacio para `limite`. Devuelve el extremo que recibe, para poder conectar otra etapa.
```rust inicio
use std::sync::mpsc::{Receiver, sync_channel};
use std::thread;

pub fn etapa<T, R>(
    entrada: Receiver<T>,
    limite: usize,
    f: impl Fn(T) -> R + Send + 'static,
) -> Receiver<R>
where
    T: Send + 'static,
    R: Send + 'static,
{
    todo!()
}
```
```rust solucion
use std::sync::mpsc::{Receiver, sync_channel};
use std::thread;

pub fn etapa<T, R>(
    entrada: Receiver<T>,
    limite: usize,
    f: impl Fn(T) -> R + Send + 'static,
) -> Receiver<R>
where
    T: Send + 'static,
    R: Send + 'static,
{
    let (tx, rx) = sync_channel(limite);
    thread::spawn(move || {
        for valor in entrada {
            if tx.send(f(valor)).is_err() {
                break; // nadie escucha: no tiene sentido seguir
            }
        }
    });
    rx
}
```
```rust pruebas
#[test]
fn dos_etapas_en_cadena() {
    let (tx, rx) = sync_channel(1);
    thread::spawn(move || (1..=100).for_each(|n| tx.send(n).unwrap()));
    let dobles = etapa(rx, 4, |n: u32| n * 2);
    let textos: Vec<String> = etapa(dobles, 4, |n| format!("#{n}")).iter().collect();
    assert_eq!(textos.len(), 100);
    assert_eq!((textos[0].as_str(), textos[99].as_str()), ("#2", "#200"));
}

#[test]
fn si_nadie_escucha_todo_se_apaga() {
    let (tx, rx) = sync_channel(1);
    let productor = thread::spawn(move || (0u64..).take_while(|n| tx.send(*n).is_ok()).count());
    let salida = etapa(rx, 1, |n| n + 1);
    assert_eq!(salida.iter().take(3).collect::<Vec<_>>(), [1, 2, 3]);
    drop(salida);
    assert!(productor.join().unwrap() >= 3); // termina en vez de quedarse esperando
}
```
? Crea el canal con `sync_channel(limite)`, lanza el hilo con `move` y devuelve `rx`.
? `for valor in entrada` termina solo cuando ya no quedan emisores.
? `send` devuelve `Err` si soltaron el receptor. En ese caso sal del ciclo.
:::

## arc-mutex | Memoria compartida: Arc y Mutex | 9
Cuando varios hilos necesitan **el mismo** dato, combinas dos piezas:

- `Arc<T>` da varios dueños entre hilos. Es `Rc` con un contador atómico.
- `Mutex<T>` deja pasar de a uno. Para tocar el dato hay que pedir el candado.

```rust
use std::sync::{Arc, Mutex};
use std::thread;

fn main() {
    let total = Arc::new(Mutex::new(0));
    let hilos: Vec<_> = (0..8)
        .map(|_| {
            let total = Arc::clone(&total);
            thread::spawn(move || {
                for _ in 0..1000 {
                    *total.lock().unwrap() += 1;
                }
            })
        })
        .collect();
    for h in hilos {
        h.join().unwrap();
    }
    println!("{}", total.lock().unwrap());
}
```
```salida
8000
```

En otros lenguajes el candado y el dato están separados, y puedes olvidar cerrarlo. Aquí el dato está **dentro** del `Mutex`: no hay forma de llegar a él sin el candado. Se suelta solo, cuando la guardia que devuelve `lock()` muere.

`lock()` devuelve un `Result` porque el candado queda *envenenado* si otro hilo entró en panic mientras lo tenía.

`RwLock` permite muchos lectores o un escritor. Conviene si lees mucho, escribes poco y la lectura es larga; en secciones cortas, un `Mutex` suele ganar.

### Interbloqueo (deadlock)
Rust evita las carreras de datos. **No** evita que dos hilos se esperen mutuamente para siempre. Para no caer ahí:

- Mantén el candado el menor tiempo posible.
- Si necesitas dos, tómalos siempre en el mismo orden.
- No llames a código ajeno con un candado tomado.

```rust fragmento
let n = {
    let g = mapa.lock().unwrap();
    g.len()
}; // candado suelto aquí
trabajo_lento(n); // sin bloquear a nadie
```

::: quiz ¿Cuál es el tipo correcto para un mapa que varios hilos leen y modifican?
- [ ] `Rc<RefCell<HashMap<K, V>>>`
- [x] `Arc<Mutex<HashMap<K, V>>>`
- [ ] `Mutex<Arc<HashMap<K, V>>>`
> `Arc` por fuera para compartir, `Mutex` por dentro para modificar. La versión con `Rc` ni siquiera compila entre hilos.
:::

::: quiz ¿Qué problema de concurrencia sigue siendo posible en Rust sin `unsafe`?
- [ ] Una carrera de datos
- [ ] Leer memoria liberada desde otro hilo
- [x] Un interbloqueo
> Un deadlock es un error de lógica. No corrompe memoria, así que el compilador no lo detecta.
:::

::: reto Implementa `mapear_en_paralelo`: aplica `f` a cada elemento usando hasta `hilos` hilos y conserva el orden.
```rust inicio
pub fn mapear_en_paralelo<T, R, F>(datos: &[T], hilos: usize, f: F) -> Vec<R>
where
    T: Sync,
    R: Send,
    F: Fn(&T) -> R + Sync,
{
    todo!()
}
```
```rust solucion
use std::thread;

pub fn mapear_en_paralelo<T, R, F>(datos: &[T], hilos: usize, f: F) -> Vec<R>
where
    T: Sync,
    R: Send,
    F: Fn(&T) -> R + Sync,
{
    if datos.is_empty() {
        return Vec::new();
    }
    let tam = datos.len().div_ceil(hilos.max(1));
    let f = &f;
    thread::scope(|s| {
        let partes: Vec<_> = datos
            .chunks(tam)
            .map(|p| s.spawn(move || p.iter().map(f).collect::<Vec<R>>()))
            .collect();
        partes.into_iter().flat_map(|h| h.join().unwrap()).collect()
    })
}
```
```rust pruebas
#[test]
fn conserva_orden() {
    let v: Vec<u32> = (0..100).collect();
    let esperado: Vec<u32> = v.iter().map(|n| n * 2).collect();
    for hilos in [1, 3, 8, 200] {
        assert_eq!(mapear_en_paralelo(&v, hilos, |n| n * 2), esperado);
    }
}

#[test]
fn casos_borde() {
    assert!(mapear_en_paralelo(&[] as &[u32], 4, |n| *n).is_empty());
    assert_eq!(mapear_en_paralelo(&[1], 0, |n| n + 1), [2]);
}
```
? Divide con `chunks(datos.len().div_ceil(hilos))` y lanza un hilo por trozo dentro de `thread::scope`.
? `chunks(0)` entra en panic: cuida la lista vacía y `hilos == 0`.
? Haz `join` en el mismo orden en que los lanzaste y el orden queda garantizado.
:::

## send-sync | Send y Sync | 8
¿Cómo sabe el compilador que `Rc` no puede ir a otro hilo? Con dos traits sin métodos que solo marcan una propiedad:

- `T: Send`: puedes **mover** un `T` a otro hilo.
- `T: Sync`: puedes **compartir** `&T` entre hilos. En otras palabras, `&T` es `Send`.

```rust error=E0277
use std::rc::Rc;
use std::thread;

fn main() {
    let r = Rc::new(5);
    thread::spawn(move || println!("{r}"));
}
```

El error dice «`Rc<i32>` cannot be sent between threads safely». `thread::spawn` pide `F: Send + 'static`, y el contador de `Rc` no soporta que dos hilos lo toquen a la vez.

Son **auto traits**: el compilador los asigna solo, revisando los campos. Un struct es `Send` si todo lo que contiene lo es.

- `i32`, `String`, `Vec<T>`: ambos.
- `Rc<T>`: ninguno.
- `Cell<T>` y `RefCell<T>`: `Send`, pero no `Sync`. Puedes mudarlos a otro hilo, no compartirlos.
- `Arc<T>`: ambos, si `T` es `Send + Sync`.
- `Mutex<T>`: ambos, con que `T` sea `Send`. El candado aporta la sincronización.
- `MutexGuard<T>`: no es `Send`. En algunos sistemas el candado debe soltarlo el mismo hilo que lo tomó.

Puedes comprobarlo tú con una función vacía, un truco muy usado en pruebas:

```rust
fn es_send<T: Send>() {}
fn es_sync<T: Sync>() {}

fn main() {
    es_send::<std::cell::Cell<u8>>();
    es_sync::<std::sync::Mutex<std::cell::Cell<u8>>>();
    println!("compila, así que se cumple");
}
```
```salida
compila, así que se cumple
```

::: quiz ¿Por qué `Arc<RefCell<i32>>` no sirve para compartir entre hilos?
- [ ] Porque `Arc` no permite modificar
- [x] Porque `RefCell` no es `Sync`: su control de préstamos no es seguro entre hilos
- [ ] Porque `i32` no es `Send`
> `Arc<T>` exige `T: Send + Sync`. Cámbialo por `Arc<Mutex<i32>>`.
:::

::: quiz ¿Cómo se vuelve `Send` un struct tuyo?
- [x] Automáticamente, si todos sus campos son `Send`
- [ ] Con `#[derive(Send)]`
- [ ] Implementando el método `enviar`
> Solo con `unsafe impl Send` puedes afirmarlo a mano, y entonces la responsabilidad es tuya.
:::

## atomicos | Atómicos y orden de memoria | 20
Para un simple contador, un `Mutex` es demasiado. Los tipos **atómicos** se modifican en una sola operación indivisible del procesador:

```rust
use std::sync::atomic::{AtomicUsize, Ordering};
use std::thread;

static VISITAS: AtomicUsize = AtomicUsize::new(0);

fn main() {
    thread::scope(|s| {
        for _ in 0..4 {
            s.spawn(|| {
                for _ in 0..500 {
                    VISITAS.fetch_add(1, Ordering::Relaxed);
                }
            });
        }
    });
    println!("{}", VISITAS.load(Ordering::Relaxed));
}
```
```salida
2000
```

### ¿Qué es ese Ordering?
El compilador y el procesador **reordenan** lecturas y escrituras para ir más rápido. En un solo hilo no se nota. Entre hilos, sí. `Ordering` dice qué reordenamientos prohíbes:

- `Relaxed`: solo garantiza que la operación sea indivisible. Perfecto para contadores.
- `Release` al escribir y `Acquire` al leer: todo lo que un hilo hizo **antes** de su `Release` es visible para quien lea ese valor con `Acquire`. Es como publicar un paquete.
- `AcqRel`: ambas cosas, para operaciones que leen y escriben.
- `SeqCst`: además, todos los hilos ven un mismo orden global. Es el más estricto.

```rust
use std::sync::atomic::{AtomicBool, AtomicU32, Ordering::*};
use std::thread;

fn main() {
    let dato = AtomicU32::new(0);
    let listo = AtomicBool::new(false);
    thread::scope(|s| {
        s.spawn(|| {
            dato.store(42, Relaxed);
            listo.store(true, Release); // publica todo lo anterior
        });
        s.spawn(|| {
            while !listo.load(Acquire) {
                std::hint::spin_loop();
            }
            println!("{}", dato.load(Relaxed)); // garantizado: 42
        });
    });
}
```
```salida
42
```

Con `Relaxed` en `listo`, el segundo hilo podría ver `listo == true` y aun así leer un 0. En un procesador x86 quizá nunca lo notes; en ARM, como el de tu teléfono, sí puede ocurrir.

### Comparar e intercambiar
Es la base de los algoritmos sin candados: «si vale X, pon Y; si no, dime cuánto vale».

```rust
use std::sync::atomic::{AtomicU64, Ordering::*};

fn subir_maximo(max: &AtomicU64, nuevo: u64) {
    let mut actual = max.load(Relaxed);
    while nuevo > actual {
        match max.compare_exchange_weak(actual, nuevo, Relaxed, Relaxed) {
            Ok(_) => return,
            Err(real) => actual = real, // otro hilo se adelantó, reintenta
        }
    }
}

fn main() {
    let m = AtomicU64::new(5);
    subir_maximo(&m, 9);
    subir_maximo(&m, 3);
    println!("{}", m.load(Relaxed));
}
```
```salida
9
```

Existe `fetch_max`, que ya hace esto. Lo ves aquí porque el patrón sirve para cualquier operación.

> El código sin candados es de lo más difícil que hay. Para probarlo existe el crate `loom`, que explora los órdenes posibles. Lectura recomendada: *Rust Atomics and Locks*, de Mara Bos, gratis en internet.

::: quiz Un hilo prepara datos y luego pone una bandera para avisar. ¿Qué par de órdenes necesitas como mínimo en la bandera?
- [ ] `Relaxed` y `Relaxed`
- [x] `Release` al escribir y `Acquire` al leer
- [ ] `Acquire` al escribir y `Release` al leer
> `Release` publica lo anterior y `Acquire` lo recibe. Al revés ni siquiera es válido: el compilador rechaza un `store` con `Acquire`.
:::

::: quiz ¿Por qué `compare_exchange_weak` va dentro de un ciclo?
- [ ] Porque es más lento
- [x] Porque puede fallar sin motivo o porque otro hilo cambió el valor
- [ ] Porque solo funciona con números pares
> La versión *weak* admite fallos espontáneos, que en ARM la hacen más barata. Como ya estás en un ciclo, no importa.
:::

::: huecos Un candado mínimo que gira hasta entrar.
```rust
use std::sync::atomic::{AtomicBool, Ordering};

struct Giro(AtomicBool);

impl Giro {
    fn tomar(&self) {
        while self.0.swap(true, Ordering::⟦Acquire⟧) {
            std::hint::spin_loop();
        }
    }
    fn soltar(&self) {
        self.0.store(false, Ordering::⟦Release⟧);
    }
}

fn main() {
    let g = Giro(AtomicBool::new(false));
    g.tomar();
    g.soltar();
    g.tomar();
    println!("ok");
}
```
> De ahí vienen los nombres: *adquieres* el candado y lo *sueltas*. Lo que pasó antes de soltarlo es visible para quien lo adquiera después.
:::

::: reto Controla cuántos hilos entran a la vez, sin `Mutex`. `tomar` ocupa un cupo y devuelve `true`, o `false` si no quedan. `soltar` lo devuelve. El contador nunca puede bajar de cero.
```rust inicio
use std::sync::atomic::{AtomicUsize, Ordering::*};

pub struct Cupos {
    libres: AtomicUsize,
}

impl Cupos {
    pub fn nuevos(n: usize) -> Self {
        Cupos { libres: AtomicUsize::new(n) }
    }

    pub fn tomar(&self) -> bool {
        todo!()
    }

    pub fn soltar(&self) {
        todo!()
    }
}
```
```rust solucion
use std::sync::atomic::{AtomicUsize, Ordering::*};

pub struct Cupos {
    libres: AtomicUsize,
}

impl Cupos {
    pub fn nuevos(n: usize) -> Self {
        Cupos { libres: AtomicUsize::new(n) }
    }

    pub fn tomar(&self) -> bool {
        let mut actual = self.libres.load(Relaxed);
        while actual > 0 {
            match self.libres.compare_exchange_weak(actual, actual - 1, Acquire, Relaxed) {
                Ok(_) => return true,
                Err(real) => actual = real,
            }
        }
        false
    }

    pub fn soltar(&self) {
        self.libres.fetch_add(1, Release);
    }
}
```
```rust pruebas
#[test]
fn se_acaban_y_vuelven() {
    let c = Cupos::nuevos(2);
    assert!(c.tomar() && c.tomar());
    assert!(!c.tomar());
    c.soltar();
    assert!(c.tomar());
}

#[test]
fn nunca_entran_de_mas() {
    let c = Cupos::nuevos(3);
    let (dentro, maximo) = (AtomicUsize::new(0), AtomicUsize::new(0));
    std::thread::scope(|s| {
        for _ in 0..8 {
            s.spawn(|| {
                for _ in 0..2000 {
                    if c.tomar() {
                        maximo.fetch_max(dentro.fetch_add(1, SeqCst) + 1, SeqCst);
                        std::thread::yield_now();
                        dentro.fetch_sub(1, SeqCst);
                        c.soltar();
                    }
                }
            });
        }
    });
    assert!(maximo.load(SeqCst) <= 3, "entraron {}", maximo.load(SeqCst));
    assert!(c.tomar() && c.tomar() && c.tomar() && !c.tomar());
}
```
? Leer y después restar en dos pasos no sirve: otro hilo puede colarse en medio.
? Usa el ciclo de la lección: lee el valor y, mientras sea mayor que cero, intenta cambiarlo por uno menos con `compare_exchange_weak`.
? Al tomar usa `Acquire` y al soltar `Release`, igual que en el candado `Giro`.
:::
