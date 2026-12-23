# Async por dentro | 4 | Qué es un Future, cómo se ejecuta y cómo usarlo bien con Tokio.

## futures | Qué es un Future | 18
Un servidor con 10 000 conexiones pasa casi todo el tiempo **esperando**. Un hilo por conexión sería un desperdicio. Con `async`, unos pocos hilos atienden miles de tareas: cuando una espera, el hilo pasa a otra.

Una función `async` no hace nada al llamarla. Devuelve un **Future**, un valor que describe trabajo pendiente:

```rust fragmento
pub trait Future {
    type Output;
    fn poll(self: Pin<&mut Self>, cx: &mut Context<'_>) -> Poll<Self::Output>;
}

pub enum Poll<T> {
    Ready(T),   // terminé, aquí está
    Pending,    // todavía no; te aviso con cx.waker()
}
```

Alguien, el **ejecutor**, llama a `poll`. Si la respuesta es `Pending`, el futuro ya guardó el `Waker`: un timbre que tocará cuando valga la pena volver a preguntar. Nadie pregunta en vano.

```rust crate=tokio
async fn sumar(a: i32, b: i32) -> i32 {
    println!("sumando");
    a + b
}

#[tokio::main]
async fn main() {
    let f = sumar(2, 3); // no imprime nada todavía
    println!("antes");
    println!("{}", f.await);
}
```
```salida
antes
sumando
5
```

### Una máquina de estados
El compilador transforma cada `async fn` en un enum con un estado por cada `.await`. Las variables que siguen vivas al cruzar un `.await` se guardan dentro de ese enum. Dos consecuencias:

- No hay una pila por tarea. Cada una pesa lo que midan sus variables, a menudo menos de un kilobyte.
- Un arreglo enorme que cruce un `.await` agranda el futuro entero. Si hace falta, mételo en una `Box`.

La librería estándar define `Future`, y el ejecutor lo pones tú. El más usado es **Tokio**.

::: quiz ¿Qué pasa si llamas `guardar();` siendo una `async fn` y olvidas `.await`?
- [ ] Se ejecuta en segundo plano
- [x] No se ejecuta nada
- [ ] Bloquea el hilo
> El futuro se crea y se descarta. El compilador te advierte: «futures do nothing unless you `.await` or poll them».
:::

::: quiz ¿Para qué sirve el `Waker`?
- [ ] Para despertar al sistema operativo
- [x] Para avisarle al ejecutor que un futuro puede avanzar y conviene volver a hacerle `poll`
- [ ] Para cancelar un futuro
> Sin él, el ejecutor tendría que preguntar sin parar y gastaría procesador.
:::

::: reto Escribe `Ceder`, un futuro que le da el turno a los demás una sola vez. En el primer `poll` pide que lo despierten y responde `Pending`. En el segundo termina. Tokio trae uno igual: `yield_now`.
```rust inicio
use std::future::Future;
use std::pin::Pin;
use std::task::{Context, Poll};

#[derive(Default)]
pub struct Ceder {
    ya: bool,
}

impl Future for Ceder {
    type Output = ();

    fn poll(mut self: Pin<&mut Self>, cx: &mut Context<'_>) -> Poll<()> {
        todo!()
    }
}
```
```rust solucion
use std::future::Future;
use std::pin::Pin;
use std::task::{Context, Poll};

#[derive(Default)]
pub struct Ceder {
    ya: bool,
}

impl Future for Ceder {
    type Output = ();

    fn poll(mut self: Pin<&mut Self>, cx: &mut Context<'_>) -> Poll<()> {
        if self.ya {
            return Poll::Ready(());
        }
        self.ya = true;
        cx.waker().wake_by_ref(); // sin esto, nadie volvería a preguntar
        Poll::Pending
    }
}
```
```rust pruebas
#[cfg(test)]
mod pruebas {
    use super::*;
    use std::sync::Arc;
    use std::sync::atomic::{AtomicU32, Ordering::SeqCst};
    use std::task::Wake;

    #[derive(Default)]
    struct Timbre(AtomicU32);

    impl Wake for Timbre {
        fn wake(self: Arc<Self>) {
            self.0.fetch_add(1, SeqCst);
        }
    }

    #[test]
    fn cede_una_vez_y_avisa() {
        let timbre = Arc::new(Timbre::default());
        let waker = Arc::clone(&timbre).into();
        let mut cx = Context::from_waker(&waker);
        let mut f = std::pin::pin!(Ceder::default());

        assert!(f.as_mut().poll(&mut cx).is_pending());
        assert_eq!(timbre.0.load(SeqCst), 1, "responde Pending, pero antes toca el timbre");
        assert!(f.as_mut().poll(&mut cx).is_ready());
        assert_eq!(timbre.0.load(SeqCst), 1, "al terminar no hace falta avisar");
    }

    #[test]
    fn sirve_con_await() {
        let mut f = std::pin::pin!(async {
            Ceder::default().await;
            Ceder::default().await;
            7
        });
        let mut cx = Context::from_waker(std::task::Waker::noop());
        assert!(f.as_mut().poll(&mut cx).is_pending());
        assert!(f.as_mut().poll(&mut cx).is_pending());
        assert_eq!(f.as_mut().poll(&mut cx), Poll::Ready(7));
    }
}
```
? `self.ya` dice si ya cediste. Como `Ceder` es `Unpin`, puedes cambiarlo a través del `Pin`.
? Antes de responder `Pending` hay que garantizar que alguien toque el timbre: `cx.waker().wake_by_ref()`.
:::

## ejecutor | Escribe tu propio ejecutor | 11
La mejor forma de perderle el misterio a async es construir la pieza que lo mueve. Este ejecutor corre un futuro hasta el final:

```rust
use std::future::Future;
use std::pin::pin;
use std::sync::Arc;
use std::task::{Context, Poll, Wake, Waker};
use std::thread::{self, Thread};

struct Despertar(Thread);

impl Wake for Despertar {
    fn wake(self: Arc<Self>) {
        self.0.unpark(); // toca el timbre
    }
}

fn block_on<F: Future>(futuro: F) -> F::Output {
    let mut futuro = pin!(futuro);
    let waker = Waker::from(Arc::new(Despertar(thread::current())));
    let mut cx = Context::from_waker(&waker);
    loop {
        match futuro.as_mut().poll(&mut cx) {
            Poll::Ready(v) => return v,
            Poll::Pending => thread::park(), // duerme hasta que toquen el timbre
        }
    }
}

fn main() {
    let r = block_on(async {
        let a = async { 20 }.await;
        a + 1
    });
    println!("{r}");
}
```
```salida
21
```

`park` duerme el hilo sin gastar procesador. Si `unpark` llega antes que `park`, no se pierde: `park` regresa de inmediato.

### Un futuro que de verdad espera
Este temporizador lanza un hilo y, al cumplirse el plazo, toca el timbre:

```rust
use std::future::Future;
use std::pin::Pin;
use std::sync::{Arc, Mutex};
use std::task::{Context, Poll, Waker};
use std::time::Duration;

struct Estado {
    listo: bool,
    waker: Option<Waker>,
}

pub struct Espera(Arc<Mutex<Estado>>);

impl Espera {
    pub fn de(d: Duration) -> Self {
        let estado = Arc::new(Mutex::new(Estado { listo: false, waker: None }));
        let e = Arc::clone(&estado);
        std::thread::spawn(move || {
            std::thread::sleep(d);
            let mut e = e.lock().unwrap();
            e.listo = true;
            if let Some(w) = e.waker.take() {
                w.wake();
            }
        });
        Espera(estado)
    }
}

impl Future for Espera {
    type Output = ();

    fn poll(self: Pin<&mut Self>, cx: &mut Context<'_>) -> Poll<()> {
        let mut e = self.0.lock().unwrap();
        if e.listo {
            Poll::Ready(())
        } else {
            e.waker = Some(cx.waker().clone()); // siempre el más reciente
            Poll::Pending
        }
    }
}
```

La regla de todo futuro escrito a mano: **si devuelves `Pending`, asegúrate de que alguien llamará a `wake`**. Si no, la tarea queda dormida para siempre.

Tokio hace esto mismo a lo grande: varios hilos con colas de tareas que se roban trabajo entre sí, más un *reactor* que le pregunta al sistema operativo (`epoll`, `kqueue`, IOCP) qué conexiones tienen datos.

::: quiz Tu futuro devuelve `Pending` sin guardar el waker. ¿Qué ocurre?
- [ ] El ejecutor vuelve a preguntar cada milisegundo
- [x] La tarea puede quedarse colgada para siempre
- [ ] Un panic
> Nadie sabrá que hay que volver a hacer `poll`. Es el error número uno al escribir futuros a mano.
:::

::: reto Escribe `Unir`, un futuro que avanza dos futuros a la vez y termina cuando ambos tienen resultado.
```rust inicio
use std::future::Future;
use std::pin::Pin;
use std::task::{Context, Poll};

pub struct Unir<A: Future, B: Future> {
    a: Pin<Box<A>>,
    b: Pin<Box<B>>,
    ra: Option<A::Output>,
    rb: Option<B::Output>,
}

pub fn unir<A: Future, B: Future>(a: A, b: B) -> Unir<A, B> {
    Unir { a: Box::pin(a), b: Box::pin(b), ra: None, rb: None }
}

impl<A: Future, B: Future> Future for Unir<A, B>
where
    A::Output: Unpin,
    B::Output: Unpin,
{
    type Output = (A::Output, B::Output);

    fn poll(mut self: Pin<&mut Self>, cx: &mut Context<'_>) -> Poll<Self::Output> {
        todo!()
    }
}
```
```rust solucion
use std::future::Future;
use std::pin::Pin;
use std::task::{Context, Poll};

pub struct Unir<A: Future, B: Future> {
    a: Pin<Box<A>>,
    b: Pin<Box<B>>,
    ra: Option<A::Output>,
    rb: Option<B::Output>,
}

pub fn unir<A: Future, B: Future>(a: A, b: B) -> Unir<A, B> {
    Unir { a: Box::pin(a), b: Box::pin(b), ra: None, rb: None }
}

impl<A: Future, B: Future> Future for Unir<A, B>
where
    A::Output: Unpin,
    B::Output: Unpin,
{
    type Output = (A::Output, B::Output);

    fn poll(mut self: Pin<&mut Self>, cx: &mut Context<'_>) -> Poll<Self::Output> {
        let yo = &mut *self;
        if yo.ra.is_none() && let Poll::Ready(v) = yo.a.as_mut().poll(cx) {
            yo.ra = Some(v);
        }
        if yo.rb.is_none() && let Poll::Ready(v) = yo.b.as_mut().poll(cx) {
            yo.rb = Some(v);
        }
        if yo.ra.is_some() && yo.rb.is_some() {
            Poll::Ready((yo.ra.take().unwrap(), yo.rb.take().unwrap()))
        } else {
            Poll::Pending
        }
    }
}
```
```rust pruebas
#[cfg(test)]
mod pruebas {
    use super::*;
    use std::task::Waker;

    // Queda pendiente n veces y falla si le hacen poll después de terminar.
    struct Tarda(u32, bool);

    impl Future for Tarda {
        type Output = &'static str;
        fn poll(mut self: Pin<&mut Self>, cx: &mut Context<'_>) -> Poll<Self::Output> {
            assert!(!self.1, "poll después de Ready");
            if self.0 == 0 {
                self.1 = true;
                return Poll::Ready("listo");
            }
            self.0 -= 1;
            cx.waker().wake_by_ref();
            Poll::Pending
        }
    }

    #[test]
    fn espera_a_los_dos() {
        let mut f = Box::pin(unir(Tarda(0, false), Tarda(2, false)));
        let mut cx = Context::from_waker(Waker::noop());
        assert!(f.as_mut().poll(&mut cx).is_pending());
        assert!(f.as_mut().poll(&mut cx).is_pending());
        assert_eq!(f.as_mut().poll(&mut cx), Poll::Ready(("listo", "listo")));
    }
}
```
? Guarda cada resultado apenas esté. No vuelvas a hacer `poll` a un futuro que ya terminó.
? `let yo = &mut *self;` te deja tomar prestados varios campos a la vez.
? Solo cuando ambos sean `Some`, sácalos con `take()` y devuelve `Ready`.
:::

## pin | Pin: datos que no se mueven | 20
En la firma de `poll` hay un `Pin<&mut Self>`. ¿Por qué?

Mira esta función: guarda una referencia a una variable suya y luego espera.

```rust fragmento
async fn f() {
    let datos = [0u8; 64];
    let r = &datos;       // apunta a otro campo del mismo futuro
    otra_cosa().await;    // datos y r se guardan dentro del enum
    println!("{}", r[0]);
}
```

El futuro queda como un struct **que se apunta a sí mismo**. Si después lo mueves a otro lugar de memoria, `r` seguirá señalando la dirección vieja.

`Pin<P>` es una promesa: *el dato al que apunta P no volverá a moverse hasta que se libere*. Mientras no lo hayas fijado, puedes mover el futuro con libertad. Al hacerle el primer `poll` ya debe estar fijo.

- `pin!(fut)` lo fija en la pila.
- `Box::pin(fut)` lo fija en el montón. Es lo que necesitas para guardarlo en un `Vec` o devolverlo.
- `.await` se encarga por ti.

### Unpin
A casi todos los tipos les da igual moverse. Implementan `Unpin` de forma automática, y para ellos `Pin` no impone nada. Los futuros que crea el compilador para `async` **no** son `Unpin`.

```rust
use std::future::Future;
use std::pin::Pin;

type Tarea<T> = Pin<Box<dyn Future<Output = T> + Send>>;

// Una función async recursiva necesita una caja: si no, su tamaño sería infinito.
fn cuenta_atras(n: u32) -> Tarea<u32> {
    Box::pin(async move {
        if n == 0 { 0 } else { 1 + cuenta_atras(n - 1).await }
    })
}

fn requiere_unpin<T: Unpin>(_: &T) {}

fn main() {
    requiere_unpin(&5);
    requiere_unpin(&cuenta_atras(3)); // el Pin<Box<_>> sí se puede mover
    println!("ok");
}
```
```salida
ok
```

Si escribes un futuro que contiene otro, necesitas pasar de `Pin<&mut Tú>` a `Pin<&mut Campo>`. Se llama *proyección*, y el crate `pin-project` la hace de forma segura.

> En la práctica verás `Pin` al hacer `select!` en un ciclo, al guardar futuros en una colección y al implementar `Future` o `Stream`. En el resto del código async no aparece.

::: quiz ¿Qué problema resuelve `Pin`?
- [ ] Que dos hilos modifiquen un futuro
- [x] Que un futuro con referencias a sí mismo quede inválido al moverse en memoria
- [ ] Que un futuro se ejecute dos veces
> Es una garantía sobre la posición en memoria, y no tiene nada que ver con hilos.
:::

::: quiz ¿Qué significa que un tipo sea `Unpin`?
- [ ] Que no se puede fijar
- [x] Que se puede mover sin problema aunque esté detrás de un `Pin`
- [ ] Que no implementa `Future`
> `i32`, `String` y `Box<T>` son `Unpin`. Sus datos no dependen de su propia dirección.
:::

::: reto `ConLimite` envuelve otro futuro y le hace `poll` máximo `quedan` veces. Si termina a tiempo entrega `Some(valor)`. Si se acaban los intentos, `None`. Con 0 intentos ni siquiera pregunta.
```rust inicio
use std::future::Future;
use std::pin::Pin;
use std::task::{Context, Poll};

pub struct ConLimite<F> {
    futuro: Pin<Box<F>>,
    quedan: u32,
}

pub fn con_limite<F: Future>(futuro: F, intentos: u32) -> ConLimite<F> {
    todo!()
}

impl<F: Future> Future for ConLimite<F> {
    type Output = Option<F::Output>;

    fn poll(mut self: Pin<&mut Self>, cx: &mut Context<'_>) -> Poll<Self::Output> {
        todo!()
    }
}
```
```rust solucion
use std::future::Future;
use std::pin::Pin;
use std::task::{Context, Poll};

pub struct ConLimite<F> {
    futuro: Pin<Box<F>>,
    quedan: u32,
}

pub fn con_limite<F: Future>(futuro: F, intentos: u32) -> ConLimite<F> {
    ConLimite { futuro: Box::pin(futuro), quedan: intentos }
}

impl<F: Future> Future for ConLimite<F> {
    type Output = Option<F::Output>;

    fn poll(mut self: Pin<&mut Self>, cx: &mut Context<'_>) -> Poll<Self::Output> {
        if self.quedan == 0 {
            return Poll::Ready(None);
        }
        self.quedan -= 1;
        match self.futuro.as_mut().poll(cx) {
            Poll::Ready(v) => Poll::Ready(Some(v)),
            // Fue el último intento: nadie volvería a despertarnos para decir None.
            Poll::Pending if self.quedan == 0 => Poll::Ready(None),
            Poll::Pending => Poll::Pending,
        }
    }
}
```
```rust pruebas
#[cfg(test)]
mod pruebas {
    use super::*;
    use std::future::poll_fn;
    use std::task::Waker;

    /// Termina en el poll número `n`.
    fn tarda(n: u32) -> impl Future<Output = u32> {
        let mut van = 0;
        poll_fn(move |_| {
            van += 1;
            if van == n { Poll::Ready(van) } else { Poll::Pending }
        })
    }

    /// Hace poll hasta que termine. Devuelve el valor y cuántos hizo.
    fn correr<F: Future>(f: F) -> (F::Output, u32) {
        let mut f = std::pin::pin!(f);
        let mut cx = Context::from_waker(Waker::noop());
        for n in 1..100 {
            if let Poll::Ready(v) = f.as_mut().poll(&mut cx) {
                return (v, n);
            }
        }
        panic!("nunca terminó");
    }

    #[test]
    fn a_tiempo() {
        assert_eq!(correr(con_limite(tarda(1), 3)), (Some(1), 1));
        assert_eq!(correr(con_limite(tarda(3), 3)), (Some(3), 3));
    }

    #[test]
    fn se_acaban_los_intentos() {
        assert_eq!(correr(con_limite(tarda(4), 3)), (None, 3));
        assert_eq!(correr(con_limite(tarda(1), 0)), (None, 1));
    }

    #[test]
    fn acepta_futuros_que_no_se_pueden_mover() {
        let f = async {
            let datos = [1, 2, 3];
            let r = &datos;
            tarda(2).await;
            r.iter().sum::<i32>()
        };
        assert_eq!(correr(con_limite(f, 5)), (Some(6), 2));
    }
}
```
? `Box::pin(futuro)` lo deja fijo en el montón. Por eso `ConLimite` sí se puede mover y puedes tocar sus campos.
? `self.futuro.as_mut()` da el `Pin<&mut F>` que necesita `poll`.
? Si fue el último intento y respondió `Pending`, contesta `None` ahí mismo, sin esperar otra llamada.
:::

## tokio | Tokio en la práctica | 10
Tres herramientas cubren casi todo: esperar a varios, quedarse con el primero y lanzar tareas.

```rust crate=tokio
use std::time::Duration;
use tokio::time::{sleep, timeout, Instant};

async fn consulta(nombre: &str, ms: u64) -> String {
    sleep(Duration::from_millis(ms)).await;
    format!("{nombre} listo")
}

#[tokio::main]
async fn main() {
    let t = Instant::now();
    // A la vez, en la misma tarea: tarda como la más lenta.
    let (a, b) = tokio::join!(consulta("mar", 60), consulta("sol", 40));
    println!("{a}, {b}, {}", t.elapsed() < Duration::from_millis(95));

    // La primera gana, la otra se cancela.
    let r = tokio::select! {
        x = consulta("rápida", 5) => x,
        x = consulta("lenta", 500) => x,
    };
    println!("{r}");

    // Tareas independientes, repartidas entre hilos.
    let mut tareas = tokio::task::JoinSet::new();
    for i in 0..3u64 {
        tareas.spawn(async move { i * i });
    }
    let mut v = tareas.join_all().await;
    v.sort();
    println!("{v:?}");

    println!("{}", timeout(Duration::from_millis(5), consulta("x", 500)).await.is_err());
}
```
```salida
mar listo, sol listo, true
rápida listo
[0, 1, 4]
true
```

- `join!` no crea tareas nuevas. Los futuros comparten la misma y pueden prestar variables locales.
- `tokio::spawn` crea una tarea que puede cambiar de hilo. Por eso exige `Send + 'static`.

### Cancelar es soltar
En Rust, un futuro se cancela **dejándolo caer**. Se detiene en el `.await` donde estaba y nada de lo que sigue se ejecuta. `select!` y `timeout` lo hacen todo el tiempo.

Entonces, en cada `.await` pregúntate: «si me detienen aquí, ¿algo queda a medias?». Tokio documenta qué métodos son *cancel safe*. Por ejemplo, `recv()` de un canal lo es; `read_exact()` no, porque puede perder lo que ya había leído.

::: quiz Dentro de un `select!`, una rama gana. ¿Qué pasa con la otra?
- [ ] Sigue en segundo plano
- [x] Se suelta: queda cancelada en su último `.await`
- [ ] Se completa y su resultado se ignora
> Si necesitas que siga, lánzala con `spawn` y haz `select!` sobre su `JoinHandle`.
:::

::: quiz Tres consultas independientes de 100 ms. ¿Cuánto tarda `a().await; b().await; c().await;`?
- [ ] 100 ms
- [x] 300 ms
> Cada `.await` espera a que termine antes de seguir. Con `join!(a(), b(), c())` serían 100 ms.
:::

::: huecos Ponle un límite de tiempo a la consulta.
```rust crate=tokio
use std::time::Duration;
use tokio::time::{sleep, timeout};

async fn lenta() -> u8 {
    sleep(Duration::from_secs(9)).await;
    1
}

#[⟦tokio::main⟧]
⟦async⟧ fn main() {
    match ⟦timeout⟧(Duration::from_millis(10), lenta())⟦.await⟧ {
        Ok(n) => println!("{n}"),
        Err(_) => println!("se acabó el tiempo"),
    }
}
```
> `timeout` devuelve `Err` si se cumple el plazo y suelta el futuro interno, que queda cancelado.
:::

## async-errores | Async en producción | 10
### No bloquees al ejecutor
Una tarea solo cede el turno en un `.await`. Si calculas dos segundos seguidos o usas `std::thread::sleep`, nadie más avanza en ese hilo.

```rust crate=tokio
#[tokio::main]
async fn main() {
    let suma = tokio::task::spawn_blocking(|| (0..1_000_000u64).sum::<u64>())
        .await
        .unwrap();
    println!("{suma}");
}
```
```salida
499999500000
```

`spawn_blocking` usa un grupo aparte de hilos, hecho para eso. Sirve para archivos grandes, compresión o librerías que bloquean. Para cálculo pesado y continuo, usa `rayon` y devuelve el resultado con un `oneshot`.

### Candados y .await
La guardia de `std::sync::Mutex` no es `Send`. Si cruza un `.await`, la tarea deja de ser `Send` y `spawn` la rechaza:

```rust crate=tokio error
use std::sync::{Arc, Mutex};

#[tokio::main]
async fn main() {
    let m = Arc::new(Mutex::new(0));
    tokio::spawn(async move {
        let mut g = m.lock().unwrap();
        tokio::task::yield_now().await; // la guardia sigue viva
        *g += 1;
    });
}
```

El error te hizo un favor: sostener un candado mientras esperas es una receta para el interbloqueo. Suéltalo antes del `.await` cerrando un bloque. Usa `tokio::sync::Mutex` solo si de verdad necesitas mantenerlo mientras esperas.

### Un dueño y mensajes
A menudo lo más limpio es que una sola tarea sea dueña del estado y las demás le escriban. Es el patrón **actor**:

```rust crate=tokio
use tokio::sync::{mpsc, oneshot};

enum Orden {
    Sumar(i64),
    Leer(oneshot::Sender<i64>),
}

async fn cuenta(mut rx: mpsc::Receiver<Orden>) {
    let mut saldo = 0;
    while let Some(o) = rx.recv().await {
        match o {
            Orden::Sumar(n) => saldo += n,
            Orden::Leer(r) => _ = r.send(saldo),
        }
    }
}

#[tokio::main]
async fn main() {
    let (tx, rx) = mpsc::channel(32); // con límite: hay contrapresión
    tokio::spawn(cuenta(rx));
    tx.send(Orden::Sumar(50)).await.unwrap();
    tx.send(Orden::Sumar(-8)).await.unwrap();
    let (r, espera) = oneshot::channel();
    tx.send(Orden::Leer(r)).await.unwrap();
    println!("{}", espera.await.unwrap());
}
```
```salida
42
```

### Lista de revisión
- Todo lo que habla con la red lleva `timeout`.
- Los canales tienen límite. Las tareas simultáneas también, con un `Semaphore`.
- Al apagar, avisa a las tareas (`CancellationToken` de `tokio-util`) y espera a que terminen.
- Usa `tracing` en lugar de `println!`: sabe a qué tarea pertenece cada mensaje.
- `tokio-console` muestra en vivo qué tarea está atascada.

::: quiz ¿Dónde pondrías el cálculo de un hash de contraseña que tarda 300 ms?
- [ ] Directo en la función `async`
- [x] En `spawn_blocking`
- [ ] En `tokio::spawn`
> `tokio::spawn` lo pondría en otro hilo del ejecutor, y lo bloquearía igual.
:::

::: quiz ¿Por qué el compilador rechaza una guardia de `std::sync::Mutex` que cruza un `.await` en `tokio::spawn`?
- [x] La tarea puede cambiar de hilo y esa guardia no es `Send`
- [ ] `Mutex` no funciona con Tokio
- [ ] Porque falta un `Arc`
> `std::sync::Mutex` es la opción correcta casi siempre, mientras lo sueltes antes de esperar.
:::
