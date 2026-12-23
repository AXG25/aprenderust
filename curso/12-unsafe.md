# Unsafe y FFI | 4 | Lo que el compilador no puede verificar, y cómo hacerte responsable.

## superpoderes | Qué permite unsafe | 17
`unsafe` no apaga al compilador. El ownership y los tipos siguen vigentes. Solo te deja hacer cinco cosas más:

- Leer o escribir a través de un puntero crudo (`*const T`, `*mut T`).
- Llamar a una función `unsafe`.
- Acceder a una variable `static mut`.
- Implementar un trait `unsafe`, como `Send`.
- Leer los campos de una `union`.

Al escribir `unsafe { }` le dices al compilador: «esto no lo puedes comprobar, pero yo garantizo que se cumplen las condiciones».

```rust
fn main() {
    let mut x = 10;
    let p = &raw mut x; // crear un puntero crudo es seguro

    // SAFETY: p viene de x, que sigue viva, y nadie más la usa aquí.
    unsafe {
        *p += 5;
        println!("{}", *p);
    }
}
```
```salida
15
```

Un puntero crudo puede ser nulo, estar desalineado o señalar memoria liberada. No tiene lifetime ni regla de préstamos. Crearlo no hace daño; **usarlo** exige la garantía.

### Funciones unsafe
Si una función tiene condiciones que quien llama debe cumplir, se marca `unsafe` y se documentan:

```rust
/// # Safety
/// `i` debe ser menor que `v.len()`.
unsafe fn sin_revisar(v: &[i32], i: usize) -> i32 {
    // SAFETY: quien llama garantiza que i está dentro del rango.
    unsafe { *v.as_ptr().add(i) }
}

fn main() {
    let v = [7, 8, 9];
    // SAFETY: 2 < 3
    println!("{}", unsafe { sin_revisar(&v, 2) });
}
```
```salida
9
```

La costumbre es firme: cada bloque lleva un comentario `// SAFETY:` que explica por qué es correcto, y cada función una sección `# Safety` con lo que exige.

> ¿Cuándo usarlo? Para hablar con C o con el hardware, para construir estructuras que el sistema de préstamos no puede expresar y, muy rara vez, por velocidad ya medida. Primero busca un crate que lo haya resuelto.

::: quiz ¿Qué revisión sigue activa dentro de un bloque `unsafe`?
- [ ] Ninguna
- [x] Las reglas de préstamo sobre referencias normales y el sistema de tipos
- [ ] Solo la de límites de punteros crudos
> `unsafe` agrega cinco permisos y no quita ninguna regla.
:::

::: quiz ¿Qué operación necesita `unsafe`?
- [ ] Crear un `*const i32` a partir de una referencia
- [ ] Imprimir la dirección de un puntero
- [x] Leer el valor al que apunta un `*const i32`
> El peligro está en desreferenciarlo.
:::

::: reto Escribe `dos_mut`: dos referencias mutables a posiciones distintas de la misma lista. El compilador no puede ver que son distintas, así que lo compruebas tú. Si son iguales o alguna se sale, `None`. Escribe el comentario `// SAFETY:`.
```rust inicio
pub fn dos_mut<T>(v: &mut [T], i: usize, j: usize) -> Option<(&mut T, &mut T)> {
    todo!()
}
```
```rust solucion
pub fn dos_mut<T>(v: &mut [T], i: usize, j: usize) -> Option<(&mut T, &mut T)> {
    if i == j || i >= v.len() || j >= v.len() {
        return None;
    }
    let p = v.as_mut_ptr();
    // SAFETY: i y j están dentro del rango y son distintos, así que las dos
    // referencias no se pisan. Ambas viven lo que vive el préstamo de v.
    unsafe { Some((&mut *p.add(i), &mut *p.add(j))) }
}
```
```rust pruebas
#[test]
fn intercambia() {
    let mut v = vec![String::from("a"), String::from("b"), String::from("c")];
    let (x, y) = dos_mut(&mut v, 2, 0).unwrap();
    std::mem::swap(x, y);
    y.push('!');
    assert_eq!(v, ["c!", "b", "a"]);
}

#[test]
fn rechaza_lo_peligroso() {
    let mut v = [1, 2, 3];
    assert!(dos_mut(&mut v, 1, 1).is_none());
    assert!(dos_mut(&mut v, 0, 3).is_none());
    assert!(dos_mut(&mut v, usize::MAX, 0).is_none());
    assert!(dos_mut::<i32>(&mut [], 0, 1).is_none());
}
```
? Primero las tres revisiones. Son las que hacen correcto el `unsafe`.
? Pide el puntero una sola vez con `as_mut_ptr()` y avanza con `p.add(i)`.
? La librería estándar ya lo trae como `v.get_disjoint_mut([i, j])`. Aquí lo escribes para entender qué revisa.
:::

## ub | Comportamiento indefinido | 10
El compilador optimiza dando por hecho que ciertas cosas **nunca** pasan. Si las provocas, hay *comportamiento indefinido* (UB) y todo el programa pierde sentido: puede funcionar hoy, fallar mañana o borrar una revisión de seguridad porque «era imposible».

Lo que nunca debes provocar:

- Usar memoria liberada, fuera de rango o desalineada.
- Una carrera de datos.
- Un valor inválido: un `bool` que no sea 0 ni 1, un `char` fuera de Unicode, una referencia nula, un `str` que no sea UTF-8.
- Leer memoria sin inicializar.
- Romper las reglas de **aliasing**: que exista un `&mut` mientras alguien más usa ese dato, aunque sea a través de punteros crudos.

La última es la más traicionera. Este código compila y tiene UB:

```rust nocorre
fn main() {
    let mut x = 1;
    let p = &raw mut x;
    let r = unsafe { &mut *p };
    unsafe { *p = 2 }; // invalida a r
    *r = 3; // UB: r ya no era válida
    println!("{x}");
}
```

El compilador da por hecho que un `&mut` es exclusivo, y guarda valores en registros confiando en eso.

### Miri
No puedes encontrar UB con pruebas normales, porque «funcionó» no demuestra nada. **Miri** ejecuta tu programa en un intérprete que revisa cada acceso:

```consola
rustup +nightly component add miri
cargo +nightly miri test
```

```consola
error: Undefined Behavior: attempting a write access using <521> at alloc212[0x0],
       but that tag does not exist in the borrow stack for this location
```

Miri también está en el Playground, en el menú *Tools*. Pruébalo con el ejemplo de arriba.

> `unsafe` en tu código sin Miri en tus pruebas es trabajo a medias.

::: quiz Tu programa con `unsafe` pasa todas las pruebas y funciona en producción. ¿Está libre de UB?
- [ ] Sí
- [x] No necesariamente: el UB puede no manifestarse hasta cambiar de compilador, de opciones o de procesador
- [ ] Solo si compila sin advertencias
> Por eso existen Miri y la costumbre de justificar cada bloque.
:::

::: quiz ¿Cuál de estos es UB aunque nunca uses el valor?
- [ ] Crear un `*const u8` nulo
- [x] Crear un `bool` a partir del byte 3
- [ ] Un desbordamiento con `wrapping_add`
> Producir un valor inválido para su tipo ya es UB, sin importar lo que hagas después.
:::

## abstraccion | Una abstracción segura | 12
El objetivo de `unsafe` es encerrarlo en un módulo pequeño con una interfaz **imposible de usar mal** desde código seguro. La librería estándar está construida así.

`split_at_mut` es el ejemplo clásico. Partir un slice en dos mitades mutables es correcto, pero el compilador solo ve dos préstamos de lo mismo:

```rust
fn partir(v: &mut [i32], medio: usize) -> (&mut [i32], &mut [i32]) {
    let len = v.len();
    let p = v.as_mut_ptr();
    assert!(medio <= len); // de esto depende todo lo que sigue

    // SAFETY: medio <= len, así que ambos rangos están dentro de v
    // y no se cruzan. El préstamo de v dura lo mismo que el resultado.
    unsafe {
        (
            std::slice::from_raw_parts_mut(p, medio),
            std::slice::from_raw_parts_mut(p.add(medio), len - medio),
        )
    }
}

fn main() {
    let mut v = [1, 2, 3, 4];
    let (a, b) = partir(&mut v, 2);
    a[0] = 10;
    b[0] = 30;
    println!("{v:?}");
}
```
```salida
[10, 2, 30, 4]
```

Ese `assert!` es parte de la seguridad. Sin él, una función segura podría provocar UB, y eso es un bug grave (*unsound*), aunque nadie la llame mal todavía.

### Tu propio Vec
```rust
use std::alloc::{self, Layout};
use std::ptr::{self, NonNull};

pub struct MiVec<T> {
    ptr: NonNull<T>,
    cap: usize,
    len: usize,
}

// Invariantes: ptr apunta a cap espacios reservados y los primeros len
// están inicializados. Si cap == 0, no hay nada reservado.

impl<T> MiVec<T> {
    pub fn nuevo() -> Self {
        assert!(size_of::<T>() != 0, "tipos de tamaño cero no soportados");
        MiVec { ptr: NonNull::dangling(), cap: 0, len: 0 }
    }

    fn crecer(&mut self) {
        let nueva = if self.cap == 0 { 4 } else { self.cap * 2 };
        let layout = Layout::array::<T>(nueva).expect("demasiado grande");
        // SAFETY: layout no mide cero, y el viejo es el mismo con que se reservó.
        let p = unsafe {
            if self.cap == 0 {
                alloc::alloc(layout)
            } else {
                let viejo = Layout::array::<T>(self.cap).unwrap();
                alloc::realloc(self.ptr.as_ptr().cast(), viejo, layout.size())
            }
        };
        self.ptr = NonNull::new(p.cast()).unwrap_or_else(|| alloc::handle_alloc_error(layout));
        self.cap = nueva;
    }

    pub fn push(&mut self, v: T) {
        if self.len == self.cap {
            self.crecer();
        }
        // SAFETY: len < cap; escribimos sin leer lo que había, que no está inicializado.
        unsafe { ptr::write(self.ptr.as_ptr().add(self.len), v) };
        self.len += 1;
    }

    pub fn pop(&mut self) -> Option<T> {
        self.len = self.len.checked_sub(1)?;
        // SAFETY: la posición len estaba inicializada y ya no la contamos.
        Some(unsafe { ptr::read(self.ptr.as_ptr().add(self.len)) })
    }
}

impl<T> std::ops::Deref for MiVec<T> {
    type Target = [T];
    fn deref(&self) -> &[T] {
        // SAFETY: los primeros len elementos están inicializados.
        unsafe { std::slice::from_raw_parts(self.ptr.as_ptr(), self.len) }
    }
}

impl<T> Drop for MiVec<T> {
    fn drop(&mut self) {
        while self.pop().is_some() {}
        if self.cap != 0 {
            // SAFETY: mismo layout con el que se reservó.
            unsafe { alloc::dealloc(self.ptr.as_ptr().cast(), Layout::array::<T>(self.cap).unwrap()) }
        }
    }
}

fn main() {
    let mut v = MiVec::nuevo();
    for p in ["sol", "mar", "luna", "ola", "sal"] {
        v.push(p.to_string());
    }
    println!("{:?} {} {:?}", v.pop(), v.len(), v.iter().max());
}
```
```salida
Some("sal") 4 Some("sol")
```

Fíjate en lo que hay detrás de un simple `push`: tamaño cero, desbordamiento, falta de memoria, no liberar lo que no está inicializado. Este `MiVec` no es `Send` porque `NonNull` no lo es. Agregarlo requiere `unsafe impl<T: Send> Send for MiVec<T> {}` y una buena justificación.

::: quiz ¿Por qué `push` usa `ptr::write` y no `*p = v`?
- [ ] Porque es más rápido
- [x] Porque `*p = v` liberaría primero el valor anterior, que nunca fue inicializado
- [ ] Porque `*p` no se puede escribir
> Asignar siempre hace `drop` de lo que había. Sobre memoria sin inicializar, eso es UB.
:::

::: quiz Una función segura de tu librería causa UB si le pasan un índice muy grande. ¿De quién es la culpa?
- [ ] De quien la llama
- [x] De tu librería: una función segura no puede causar UB con ninguna entrada
> Revisa la condición por dentro o marca la función como `unsafe` y documenta lo que exige.
:::

::: reto Agrega a este arreglo de capacidad fija los métodos `meter` y `quitar_en`, que saca el elemento `i` y corre los demás.
```rust inicio
use std::mem::MaybeUninit;

pub struct Fijo<T, const N: usize> {
    datos: [MaybeUninit<T>; N],
    len: usize,
}

impl<T, const N: usize> Fijo<T, N> {
    pub fn nuevo() -> Self {
        Fijo { datos: [const { MaybeUninit::uninit() }; N], len: 0 }
    }

    pub fn len(&self) -> usize {
        self.len
    }

    /// Devuelve el valor si ya no cabe.
    pub fn meter(&mut self, v: T) -> Result<(), T> {
        todo!()
    }

    pub fn quitar_en(&mut self, i: usize) -> Option<T> {
        todo!()
    }
}

impl<T, const N: usize> Drop for Fijo<T, N> {
    fn drop(&mut self) {
        for d in &mut self.datos[..self.len] {
            // SAFETY: los primeros len están inicializados.
            unsafe { d.assume_init_drop() };
        }
    }
}
```
```rust solucion
use std::mem::MaybeUninit;

pub struct Fijo<T, const N: usize> {
    datos: [MaybeUninit<T>; N],
    len: usize,
}

impl<T, const N: usize> Fijo<T, N> {
    pub fn nuevo() -> Self {
        Fijo { datos: [const { MaybeUninit::uninit() }; N], len: 0 }
    }

    pub fn len(&self) -> usize {
        self.len
    }

    /// Devuelve el valor si ya no cabe.
    pub fn meter(&mut self, v: T) -> Result<(), T> {
        if self.len == N {
            return Err(v);
        }
        self.datos[self.len].write(v);
        self.len += 1;
        Ok(())
    }

    pub fn quitar_en(&mut self, i: usize) -> Option<T> {
        if i >= self.len {
            return None;
        }
        // SAFETY: i < len, así que está inicializado. Tras leerlo, el hueco
        // se rota al final y len baja, de modo que nadie lo vuelve a leer.
        let v = unsafe { self.datos[i].assume_init_read() };
        self.datos[i..self.len].rotate_left(1);
        self.len -= 1;
        Some(v)
    }
}

impl<T, const N: usize> Drop for Fijo<T, N> {
    fn drop(&mut self) {
        for d in &mut self.datos[..self.len] {
            // SAFETY: los primeros len están inicializados.
            unsafe { d.assume_init_drop() };
        }
    }
}
```
```rust pruebas
#[test]
fn mete_y_quita() {
    let mut f = Fijo::<String, 3>::nuevo();
    for t in ["a", "b", "c"] {
        f.meter(t.into()).unwrap();
    }
    assert_eq!(f.meter("d".into()), Err("d".to_string()));
    assert_eq!(f.quitar_en(0).as_deref(), Some("a"));
    assert_eq!(f.quitar_en(1).as_deref(), Some("c"));
    assert_eq!(f.quitar_en(5), None);
    assert_eq!(f.len(), 1);
}

#[test]
fn libera_cada_uno_una_vez() {
    use std::rc::Rc;
    let r = Rc::new(());
    let mut f = Fijo::<Rc<()>, 4>::nuevo();
    for _ in 0..3 {
        f.meter(r.clone()).unwrap();
    }
    drop(f.quitar_en(1));
    assert_eq!(Rc::strong_count(&r), 3);
    drop(f);
    assert_eq!(Rc::strong_count(&r), 1);
}
```
? `MaybeUninit::write(v)` guarda sin liberar lo anterior. No necesita `unsafe`.
? Para quitar: lee con `assume_init_read()`, corre los demás una posición y baja `len`.
? `self.datos[i..self.len].rotate_left(1)` corre los elementos sin más `unsafe`.
:::

## ffi | Hablar con C | 16
FFI (*foreign function interface*) permite llamar código de otros lenguajes. El idioma común es el de C:

```rust
use std::ffi::{c_char, c_int, CStr};

unsafe extern "C" {
    safe fn abs(n: c_int) -> c_int;        // sin condiciones: se puede marcar safe
    fn strlen(s: *const c_char) -> usize;  // exige un puntero válido
}

fn largo(texto: &CStr) -> usize {
    // SAFETY: CStr garantiza un puntero válido terminado en cero.
    unsafe { strlen(texto.as_ptr()) }
}

fn main() {
    println!("{} {}", abs(-7), largo(c"hola"));
}
```
```salida
7 4
```

Desde la edición 2024 el bloque es `unsafe extern`, porque eres tú quien afirma que las firmas son correctas. Si te equivocas en un tipo, nadie te avisa.

Los textos de C terminan en un byte cero y no guardan su largo. `c"hola"` crea uno, `CString` es dueño de uno y `CStr` lo presta.

### En la otra dirección
```rust
#[repr(C)] // el mismo orden de campos que tendría en C
pub struct Punto {
    pub x: f64,
    pub y: f64,
}

/// # Safety
/// `p` debe ser nulo o apuntar a un `Punto` válido.
#[unsafe(no_mangle)] // conserva el nombre para que C lo encuentre
pub unsafe extern "C" fn punto_norma(p: *const Punto) -> f64 {
    // SAFETY: lo garantiza quien llama; as_ref cubre el caso nulo.
    match unsafe { p.as_ref() } {
        Some(p) => p.x.hypot(p.y),
        None => 0.0,
    }
}

fn main() {
    println!("{}", unsafe { punto_norma(&Punto { x: 3.0, y: 4.0 }) });
}
```
```salida
5
```

Reglas de la frontera:

- **Quien reserva, libera.** Si entregas un `Box::into_raw`, ofrece también una función que haga `Box::from_raw`.
- **Un panic no puede cruzar** a C. En `extern "C"` aborta el proceso. Usa `catch_unwind` y devuelve un código de error.
- **Desconfía de lo que llega**: punteros nulos, largos falsos, enteros que no son ninguna variante de tu enum.

En la práctica no escribes las firmas a mano. `bindgen` las genera desde un `.h`, `cbindgen` hace lo contrario, y para lenguajes concretos existen `pyo3` (Python), `napi-rs` (Node), `cxx` (C++) y `wasm-bindgen` (navegador).

::: quiz ¿Para qué sirve `#[repr(C)]`?
- [ ] Para compilar el struct con un compilador de C
- [x] Para fijar el orden y el espaciado de los campos como lo haría C
- [ ] Para que ocupe menos
> Sin él, Rust reordena los campos para ahorrar espacio, y C leería cualquier cosa.
:::

::: quiz C te entrega un entero para tu enum de tres variantes. ¿Qué haces?
- [ ] `transmute` al enum
- [ ] Declarar el parámetro directamente como el enum
- [x] Recibir un entero y convertirlo con un `match` que rechace lo desconocido
> Un valor fuera de las variantes es UB instantáneo. La frontera es el lugar para validar.
:::

::: reto Un programa en C te entrega un texto. Escribe `texto_de_c`: si el puntero es nulo, `None`. Si no, un `String` propio. Los bytes que no sean UTF-8 válido se cambian por `�` en lugar de fallar.
```rust inicio
use std::ffi::{CStr, c_char};

/// # Safety
/// `p` debe ser nulo o apuntar a un texto terminado en cero que siga vivo.
pub unsafe fn texto_de_c(p: *const c_char) -> Option<String> {
    todo!()
}
```
```rust solucion
use std::ffi::{CStr, c_char};

/// # Safety
/// `p` debe ser nulo o apuntar a un texto terminado en cero que siga vivo.
pub unsafe fn texto_de_c(p: *const c_char) -> Option<String> {
    if p.is_null() {
        return None;
    }
    // SAFETY: no es nulo, y quien llama garantiza el cero final.
    let texto = unsafe { CStr::from_ptr(p) };
    Some(texto.to_string_lossy().into_owned())
}
```
```rust pruebas
#[cfg(test)]
mod pruebas {
    use super::*;
    use std::ffi::CString;

    #[test]
    fn nulo() {
        // SAFETY: nulo está permitido.
        assert_eq!(unsafe { texto_de_c(std::ptr::null()) }, None);
    }

    #[test]
    fn el_resultado_es_una_copia() {
        let c = CString::new("canción").unwrap();
        // SAFETY: c está viva durante la llamada.
        let s = unsafe { texto_de_c(c.as_ptr()) };
        drop(c);
        assert_eq!(s.as_deref(), Some("canción"));
    }

    #[test]
    fn bytes_invalidos() {
        // SAFETY: es un literal terminado en cero.
        let s = unsafe { texto_de_c(c"a\xFFb".as_ptr()) };
        assert_eq!(s.as_deref(), Some("a\u{FFFD}b"));
    }
}
```
? Revisa `p.is_null()` antes de todo lo demás.
? `CStr::from_ptr(p)` busca el cero final. Va dentro de un `unsafe`, con su comentario.
? `to_string_lossy()` presta si puede y copia si tuvo que corregir. `into_owned()` te da siempre un `String`.
:::

## layout | Cómo se ven los datos en memoria | 15
Cada tipo tiene un **tamaño** y una **alineación**: la dirección donde empieza debe ser múltiplo de ella. Para cumplirla se insertan bytes de relleno.

```rust
use std::mem::{align_of, size_of};

struct Normal {
    a: u8,
    b: u32,
    c: u8,
}

#[repr(C)]
struct ComoC {
    a: u8,  // + 3 de relleno
    b: u32,
    c: u8,  // + 3 de relleno
}

fn main() {
    println!("{} {}", size_of::<Normal>(), size_of::<ComoC>());
    println!("{} {}", align_of::<ComoC>(), size_of::<()>());
}
```
```salida
8 12
4 0
```

Rust reordena los campos y ahorra 4 bytes. Con millones de elementos, eso es memoria y velocidad.

### El nicho
Un enum guarda sus datos y una etiqueta que dice cuál variante es. Si algún campo tiene valores imposibles, Rust los usa como etiqueta y no gasta nada:

```rust
use std::mem::size_of;
use std::num::NonZeroU32;

fn main() {
    println!("{} {}", size_of::<u32>(), size_of::<Option<u32>>());
    println!("{} {}", size_of::<NonZeroU32>(), size_of::<Option<NonZeroU32>>());
    println!("{} {}", size_of::<&u8>(), size_of::<Option<&u8>>());
    println!("{} {}", size_of::<bool>(), size_of::<Option<Option<bool>>>());
    println!("{} {}", size_of::<&str>(), size_of::<Box<dyn Fn()>>());
}
```
```salida
4 8
4 4
8 8
1 1
16 16
```

Una referencia nunca es nula, así que `None` se representa con cero. Un `bool` usa 2 de sus 256 valores, y sobran 254 nichos.

Los punteros a `str`, `[T]` y `dyn Trait` son **anchos**: dirección más un dato extra (largo o vtable). Son tipos de tamaño desconocido, `!Sized`, y solo existen detrás de un puntero. Todo parámetro genérico lleva un `T: Sized` implícito, que se quita con `T: ?Sized`.

Reinterpretar bytes tiene mejores opciones que `transmute`:

- `u32::from_le_bytes([..])` y `to_le_bytes()` para números.
- `f32::to_bits()` para ver los bits de un decimal.
- El crate `zerocopy` o `bytemuck` para structs, con verificación al compilar.

::: quiz ¿Por qué `Option<Box<T>>` mide lo mismo que `Box<T>`?
- [ ] Porque `Option` no ocupa memoria
- [x] Porque la dirección cero es imposible para una `Box` y se usa como `None`
- [ ] Porque se guarda en el montón
> Es la optimización de nicho. Está garantizada, y por eso `Option<&T>` sirve como puntero que puede ser nulo en FFI.
:::

::: salida ¿Qué imprime?
```rust
use std::mem::size_of;

#[repr(C)]
struct A {
    x: u8,
    y: u16,
    z: u8,
}

fn main() {
    println!("{} {}", size_of::<A>(), size_of::<[A; 3]>());
}
```
```salida
6 18
```
> `x`, un byte de relleno, `y` (2), `z` y otro de relleno para que en un arreglo el siguiente `y` quede alineado a 2.
:::

::: reto Este struct viaja a un programa en C, así que lleva `#[repr(C)]` y mide 24 bytes. Calcula dónde está el relleno y reordena los campos para que mida 16. No quites campos ni el `repr`.
```rust inicio
#[repr(C)]
pub struct Jugador {
    pub activo: bool,
    pub id: u64,
    pub nivel: u8,
    pub puntos: u32,
}
```
```rust solucion
#[repr(C)]
pub struct Jugador {
    pub id: u64,      // 0 a 7
    pub puntos: u32,  // 8 a 11
    pub nivel: u8,    // 12
    pub activo: bool, // 13, y quedan 2 de relleno al final
}
```
```rust pruebas
#[test]
fn mide_16() {
    assert_eq!(size_of::<Jugador>(), 16);
    let j = Jugador { activo: true, id: 1, nivel: 2, puntos: 3 };
    assert_eq!((j.activo, j.id, j.nivel, j.puntos), (true, 1, 2, 3));
}

// Regalo: None se esconde en un valor imposible del bool.
#[test]
fn la_opcion_sale_gratis() {
    assert_eq!(size_of::<Option<Jugador>>(), 16);
}
```
? Un `u64` empieza en un múltiplo de 8. Si tiene un `bool` delante, hay 7 bytes perdidos.
? Ordena de mayor a menor alineación: 8, 4, 1, 1.
? El tamaño total también se redondea a la alineación mayor: 14 bytes de datos ocupan 16.
:::
