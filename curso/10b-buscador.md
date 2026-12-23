# Proyecto: tu propio buscador | 3 | Indexa muchos textos con varios hilos y encuentra cualquiera sin volver a leerlos.

## buscador-palabras | Paso 1: de texto a palabras | 14
Buscar una palabra leyendo todos los archivos funciona con diez. Con cien mil tarda demasiado. Los buscadores de verdad leen todo **una vez** y arman un **índice invertido**: para cada palabra, en qué documentos aparece y cuántas veces.

```consola
documento 0: "El mar y el sol"          sol → {0: 1, 2: 2}
documento 1: "Una noche en la playa"    mar → {0: 1}
documento 2: "Sol, solo sol"            noche → {1: 1}
```

Buscar «sol» es mirar una sola entrada. Vas a construirlo así:

- **1.** Partir un texto en palabras comparables.
- **2.** Armar el índice.
- **3.** Buscar y ordenar por relevancia.
- **4.** Indexar con varios hilos.
- **5.** Consultar mientras se actualiza, y juntar el programa.

Quien busca «Cafe» espera encontrar «café». Antes de guardar una palabra hay que **normalizarla**: minúsculas y sin tildes. La misma función se aplica al texto y a la consulta, y ese es el secreto para que coincidan.

::: reto Escribe `palabras`: parte el texto por todo lo que no sea letra o número, pasa a minúscula y quita tildes y diéresis de las vocales. La `ñ` se conserva, porque «año» y «ano» no son lo mismo.
```rust inicio
pub fn palabras(texto: &str) -> Vec<String> {
    todo!()
}
```
```rust solucion
fn sin_tilde(c: char) -> char {
    match c {
        'á' => 'a',
        'é' => 'e',
        'í' => 'i',
        'ó' => 'o',
        'ú' | 'ü' => 'u',
        _ => c,
    }
}

pub fn palabras(texto: &str) -> Vec<String> {
    texto
        .split(|c: char| !c.is_alphanumeric())
        .filter(|p| !p.is_empty())
        .map(|p| p.chars().flat_map(char::to_lowercase).map(sin_tilde).collect())
        .collect()
}
```
```rust pruebas
#[test]
fn separa_y_normaliza() {
    assert_eq!(palabras("¡El CAFÉ, a las 5!"), ["el", "cafe", "a", "las", "5"]);
    assert_eq!(palabras("Pingüino ÁRBOL"), ["pinguino", "arbol"]);
}

#[test]
fn conserva_la_enie() {
    assert_eq!(palabras("Año NUEVO"), ["año", "nuevo"]);
}

#[test]
fn sin_palabras() {
    assert!(palabras(" ... ¿? ").is_empty());
}
```
? `split` acepta un closure: `split(|c: char| !c.is_alphanumeric())`. Los trozos vacíos se filtran.
? Haz una función aparte, `sin_tilde(c: char) -> char`, con un `match`.
? Primero minúscula y después sin tilde. Si lo haces al revés, `Á` se te escapa.
:::

## buscador-indice | Paso 2: el índice | 15
El índice es un mapa de mapas: palabra → documento → cuántas veces aparece.

Un documento se identifica con un número. Podría ser un `usize`, pero también lo son las cantidades y las posiciones, y es fácil confundirlos. Un **newtype** cuesta cero y evita el error:

```rust
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, PartialOrd, Ord)]
struct DocId(usize);

fn abrir(d: DocId) -> String {
    format!("documento {}", d.0)
}

fn main() {
    println!("{}", abrir(DocId(3)));
    // abrir(3) no compila: un número cualquiera no es un documento
}
```
```salida
documento 3
```

::: reto Completa `agregar`, que cuenta las palabras de un documento, y `veces`, que dice cuántas veces aparece una palabra en él.
```rust inicio
use std::collections::{BTreeMap, HashMap};

#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord)]
pub struct DocId(pub usize);

#[derive(Debug, Default, PartialEq)]
pub struct Indice {
    palabras: HashMap<String, BTreeMap<DocId, u32>>,
}

/// Versión corta del paso 1.
fn palabras(texto: &str) -> impl Iterator<Item = String> {
    texto.split(|c: char| !c.is_alphanumeric()).filter(|p| !p.is_empty()).map(|p| p.to_lowercase())
}

impl Indice {
    pub fn agregar(&mut self, doc: DocId, texto: &str) {
        todo!()
    }

    pub fn veces(&self, palabra: &str, doc: DocId) -> u32 {
        todo!()
    }
}
```
```rust solucion
use std::collections::{BTreeMap, HashMap};

#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord)]
pub struct DocId(pub usize);

#[derive(Debug, Default, PartialEq)]
pub struct Indice {
    palabras: HashMap<String, BTreeMap<DocId, u32>>,
}

/// Versión corta del paso 1.
fn palabras(texto: &str) -> impl Iterator<Item = String> {
    texto.split(|c: char| !c.is_alphanumeric()).filter(|p| !p.is_empty()).map(|p| p.to_lowercase())
}

impl Indice {
    pub fn agregar(&mut self, doc: DocId, texto: &str) {
        for p in palabras(texto) {
            *self.palabras.entry(p).or_default().entry(doc).or_default() += 1;
        }
    }

    pub fn veces(&self, palabra: &str, doc: DocId) -> u32 {
        self.palabras
            .get(&palabra.to_lowercase())
            .and_then(|docs| docs.get(&doc))
            .copied()
            .unwrap_or(0)
    }
}
```
```rust pruebas
#[test]
fn cuenta_por_documento() {
    let mut i = Indice::default();
    i.agregar(DocId(0), "El mar y el sol");
    i.agregar(DocId(2), "Sol, solo sol");
    assert_eq!(i.veces("sol", DocId(0)), 1);
    assert_eq!(i.veces("SOL", DocId(2)), 2);
    assert_eq!(i.veces("el", DocId(0)), 2);
}

#[test]
fn lo_que_no_esta_vale_cero() {
    let mut i = Indice::default();
    i.agregar(DocId(0), "mar");
    assert_eq!(i.veces("mar", DocId(9)), 0);
    assert_eq!(i.veces("luna", DocId(0)), 0);
}
```
? Para contar encadena dos `entry`: el de la palabra da el mapa de documentos y el del documento da el contador.
? `or_default()` crea un mapa vacío o un 0, según lo que haga falta.
? En `veces`, `get(...)` da un `Option` y `and_then` sigue con el segundo `get`.
:::

## buscador-relevancia | Paso 3: buscar y ordenar | 15
Una consulta puede traer varias palabras, como «sol playa». Interesan los documentos que las tienen **todas**, y primero los más relevantes.

¿Qué es relevante? Aquí usaremos lo más simple que da buenos resultados: sumar cuántas veces aparecen las palabras buscadas. Los buscadores reales también le dan más peso a las palabras raras (la fórmula se llama *BM25*), y puedes agregarlo después.

::: quiz Buscas «sol» y «playa». «sol» está en 90 000 documentos y «playa» en 12. ¿Por cuál empiezas?
- [ ] Por «sol», porque es la primera
- [x] Por «playa»: solo hay que revisar esos 12 en la otra lista
- [ ] Da igual
> El resultado nunca puede tener más documentos que la palabra más rara. Empezar por ella ahorra casi todo el trabajo.
:::

::: reto Escribe `buscar`: los documentos que contienen todas las palabras, con la suma de apariciones, de mayor a menor. Si empatan, primero el `DocId` menor. Devuelve máximo `max`. Una consulta vacía no encuentra nada.
```rust inicio
use std::collections::{BTreeMap, HashMap};

#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord)]
pub struct DocId(pub usize);

#[derive(Default)]
pub struct Indice {
    palabras: HashMap<String, BTreeMap<DocId, u32>>,
}

fn palabras(texto: &str) -> impl Iterator<Item = String> {
    texto.split(|c: char| !c.is_alphanumeric()).filter(|p| !p.is_empty()).map(|p| p.to_lowercase())
}

impl Indice {
    pub fn agregar(&mut self, doc: DocId, texto: &str) {
        for p in palabras(texto) {
            *self.palabras.entry(p).or_default().entry(doc).or_default() += 1;
        }
    }

    pub fn buscar(&self, consulta: &str, max: usize) -> Vec<(DocId, u32)> {
        todo!()
    }
}
```
```rust solucion
use std::collections::{BTreeMap, HashMap};

#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord)]
pub struct DocId(pub usize);

#[derive(Default)]
pub struct Indice {
    palabras: HashMap<String, BTreeMap<DocId, u32>>,
}

fn palabras(texto: &str) -> impl Iterator<Item = String> {
    texto.split(|c: char| !c.is_alphanumeric()).filter(|p| !p.is_empty()).map(|p| p.to_lowercase())
}

impl Indice {
    pub fn agregar(&mut self, doc: DocId, texto: &str) {
        for p in palabras(texto) {
            *self.palabras.entry(p).or_default().entry(doc).or_default() += 1;
        }
    }

    pub fn buscar(&self, consulta: &str, max: usize) -> Vec<(DocId, u32)> {
        // Si falta una sola palabra, el collect da None y no hay resultados.
        let listas: Option<Vec<_>> = palabras(consulta).map(|p| self.palabras.get(&p)).collect();
        let mut listas = listas.unwrap_or_default();
        listas.sort_by_key(|docs| docs.len()); // la palabra más rara primero
        let Some((rara, demas)) = listas.split_first() else {
            return vec![];
        };

        let mut r: Vec<(DocId, u32)> = rara
            .iter()
            .filter_map(|(doc, n)| {
                let otras: Option<u32> = demas.iter().map(|docs| docs.get(doc)).sum();
                Some((*doc, n + otras?))
            })
            .collect();
        r.sort_by(|a, b| b.1.cmp(&a.1).then(a.0.cmp(&b.0)));
        r.truncate(max);
        r
    }
}
```
```rust pruebas
#[cfg(test)]
mod pruebas {
    use super::*;

    fn indice() -> Indice {
        let mut i = Indice::default();
        let textos = ["sol y playa", "sol sol sol", "playa, sol, sol", "luna", "Sol y playa"];
        for (n, t) in textos.iter().enumerate() {
            i.agregar(DocId(n), t);
        }
        i
    }

    #[test]
    fn ordena_por_relevancia() {
        let r = indice().buscar("SOL", 10);
        assert_eq!(r, [(DocId(1), 3), (DocId(2), 2), (DocId(0), 1), (DocId(4), 1)]);
    }

    #[test]
    fn exige_todas_las_palabras() {
        let r = indice().buscar("sol playa", 10);
        assert_eq!(r, [(DocId(2), 3), (DocId(0), 2), (DocId(4), 2)]);
        assert!(indice().buscar("sol marte", 10).is_empty());
    }

    #[test]
    fn limites() {
        assert_eq!(indice().buscar("sol", 2).len(), 2);
        assert!(indice().buscar(" ¿? ", 10).is_empty());
    }
}
```
? Busca la lista de cada palabra. Si alguna no existe, el resultado es vacío.
? Recorre los documentos de una lista y quédate con los que estén en todas las demás, sumando las veces.
? Ordena con `b.1.cmp(&a.1).then(a.0.cmp(&b.0))` y corta con `truncate(max)`.
:::

## buscador-hilos | Paso 4: indexar en paralelo | 18
Indexar es lo lento, y cada documento se puede procesar sin mirar a los otros. Es el caso ideal para repartir entre hilos.

La tentación es un `Arc<Mutex<Indice>>` que todos modifiquen. Funciona, pero los hilos pasan el tiempo haciendo fila por el candado. La alternativa es la misma que usan los sistemas grandes, y se llama **map-reduce**:

- Cada hilo arma su **propio** índice, sin compartir nada.
- Al final se **unen** los índices parciales.

Sin candados y sin esperas. Solo hay que cuidar un detalle: los documentos se numeran sobre la lista completa, no desde cero en cada hilo.

::: reto Completa `unir`, que pasa todo lo de `otro` a `self`, e `indexar`, que reparte los textos entre `hilos`. El resultado debe ser idéntico al de un solo hilo.
```rust inicio
use std::collections::{BTreeMap, HashMap};
use std::thread;

#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord)]
pub struct DocId(pub usize);

#[derive(Debug, Default, PartialEq)]
pub struct Indice {
    palabras: HashMap<String, BTreeMap<DocId, u32>>,
}

impl Indice {
    pub fn agregar(&mut self, doc: DocId, texto: &str) {
        for p in texto.split(|c: char| !c.is_alphanumeric()).filter(|p| !p.is_empty()) {
            *self.palabras.entry(p.to_lowercase()).or_default().entry(doc).or_default() += 1;
        }
    }

    pub fn unir(&mut self, otro: Indice) {
        todo!()
    }
}

pub fn indexar(textos: &[String], hilos: usize) -> Indice {
    todo!()
}
```
```rust solucion
use std::collections::{BTreeMap, HashMap};
use std::thread;

#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord)]
pub struct DocId(pub usize);

#[derive(Debug, Default, PartialEq)]
pub struct Indice {
    palabras: HashMap<String, BTreeMap<DocId, u32>>,
}

impl Indice {
    pub fn agregar(&mut self, doc: DocId, texto: &str) {
        for p in texto.split(|c: char| !c.is_alphanumeric()).filter(|p| !p.is_empty()) {
            *self.palabras.entry(p.to_lowercase()).or_default().entry(doc).or_default() += 1;
        }
    }

    pub fn unir(&mut self, otro: Indice) {
        for (palabra, docs) in otro.palabras {
            let mios = self.palabras.entry(palabra).or_default();
            for (doc, n) in docs {
                *mios.entry(doc).or_default() += n;
            }
        }
    }
}

pub fn indexar(textos: &[String], hilos: usize) -> Indice {
    let porcion = textos.len().div_ceil(hilos.max(1)).max(1);
    thread::scope(|s| {
        let partes: Vec<_> = textos
            .chunks(porcion)
            .enumerate()
            .map(|(k, trozo)| {
                s.spawn(move || {
                    let mut i = Indice::default();
                    for (j, t) in trozo.iter().enumerate() {
                        i.agregar(DocId(k * porcion + j), t);
                    }
                    i
                })
            })
            .collect();
        let mut total = Indice::default();
        for h in partes {
            total.unir(h.join().unwrap());
        }
        total
    })
}
```
```rust pruebas
#[cfg(test)]
mod pruebas {
    use super::*;

    #[test]
    fn unir_suma() {
        let (mut a, mut b, mut juntos) = (Indice::default(), Indice::default(), Indice::default());
        a.agregar(DocId(0), "sol sol mar");
        b.agregar(DocId(0), "sol");
        b.agregar(DocId(1), "luna");
        juntos.agregar(DocId(0), "sol sol mar sol");
        juntos.agregar(DocId(1), "luna");
        a.unir(b);
        assert_eq!(a, juntos);
    }

    #[test]
    fn igual_con_cualquier_cantidad_de_hilos() {
        let textos: Vec<String> = (0..50).map(|n| format!("doc {n} par{} tercio{}", n % 2, n % 3)).collect();
        let mut uno = Indice::default();
        for (n, t) in textos.iter().enumerate() {
            uno.agregar(DocId(n), t);
        }
        for hilos in [0, 1, 3, 8, 200] {
            assert_eq!(indexar(&textos, hilos), uno, "con {hilos} hilos");
        }
        assert_eq!(indexar(&[], 4), Indice::default());
    }
}
```
? `unir` recibe `otro` con su propiedad: recórrelo por valor y no tendrás que clonar las palabras.
? Usa `thread::scope` y `chunks(porcion)`, como en `mapear_en_paralelo`. Cuida la lista vacía y los 0 hilos.
? El número del documento es `k * porcion + j`: cuántos hubo antes de este trozo más la posición dentro de él.
:::

## buscador-vivo | Paso 5: consultar mientras cambia | 25
Tu buscador ya está en uso y llega contenido nuevo. Rearmar el índice toma un rato. ¿Qué pasa con quienes buscan mientras tanto?

Con un `RwLock<Indice>`, una búsqueda larga detiene la actualización. Y una actualización que se demore detiene a todos. La solución es guardar un `Arc` **dentro** del candado:

- Para leer, tomas el candado un instante, clonas el `Arc` (sumar uno a un contador) y lo sueltas. Buscas con calma sobre tu copia del puntero.
- Para actualizar, armas el índice nuevo **sin** el candado y al final cambias el puntero.

Quien estaba buscando termina con la versión anterior, que se libera sola cuando el último la suelta. Es una foto: nunca cambia mientras la miras.

::: reto Escribe `Compartido<T>`. `foto` devuelve la versión actual, `reemplazar` pone una nueva sin esperar a quien tenga una foto, y `fotos` cuenta cuántas se han tomado.
```rust inicio
use std::sync::atomic::{AtomicU64, Ordering::Relaxed};
use std::sync::{Arc, RwLock};

pub struct Compartido<T> {
    actual: RwLock<Arc<T>>,
    fotos: AtomicU64,
}

impl<T> Compartido<T> {
    pub fn nuevo(valor: T) -> Self {
        todo!()
    }

    pub fn foto(&self) -> Arc<T> {
        todo!()
    }

    pub fn reemplazar(&self, valor: T) {
        todo!()
    }

    pub fn fotos(&self) -> u64 {
        todo!()
    }
}
```
```rust solucion
use std::sync::atomic::{AtomicU64, Ordering::Relaxed};
use std::sync::{Arc, RwLock};

pub struct Compartido<T> {
    actual: RwLock<Arc<T>>,
    fotos: AtomicU64,
}

impl<T> Compartido<T> {
    pub fn nuevo(valor: T) -> Self {
        Compartido { actual: RwLock::new(Arc::new(valor)), fotos: AtomicU64::new(0) }
    }

    pub fn foto(&self) -> Arc<T> {
        self.fotos.fetch_add(1, Relaxed);
        Arc::clone(&self.actual.read().unwrap())
    }

    pub fn reemplazar(&self, valor: T) {
        let nuevo = Arc::new(valor);
        let viejo = std::mem::replace(&mut *self.actual.write().unwrap(), nuevo);
        drop(viejo); // si era el último dueño, se libera ya sin el candado
    }

    pub fn fotos(&self) -> u64 {
        self.fotos.load(Relaxed)
    }
}
```
```rust pruebas
#[test]
fn una_foto_no_cambia() {
    let c = Compartido::nuevo(vec![1]);
    let antes = c.foto();
    c.reemplazar(vec![1, 2]); // no espera a que sueltes la foto
    assert_eq!(*antes, [1]);
    assert_eq!(*c.foto(), [1, 2]);
    assert_eq!(c.fotos(), 2);
}

#[test]
fn la_version_vieja_se_libera() {
    let c = Compartido::nuevo(String::from("v1"));
    let testigo = Arc::downgrade(&c.foto());
    c.reemplazar(String::from("v2"));
    assert!(testigo.upgrade().is_none());
}

#[test]
fn muchos_lectores_y_un_escritor() {
    let c = Compartido::nuevo((0u32, 0u32));
    std::thread::scope(|s| {
        for _ in 0..4 {
            s.spawn(|| {
                for _ in 0..1000 {
                    let f = c.foto();
                    assert_eq!(f.0 * 2, f.1, "una foto a medias");
                }
            });
        }
        s.spawn(|| (1..=500).for_each(|n| c.reemplazar((n, n * 2))));
    });
    assert_eq!(*c.foto(), (500, 1000));
    assert_eq!(c.fotos(), 4001);
}
```
? `Arc::clone(&self.actual.read().unwrap())` toma el candado, suma uno y lo suelta en la misma línea.
? En `reemplazar`, crea el `Arc` nuevo antes de pedir el candado de escritura.
? El contador es independiente del resto: `Relaxed` alcanza.
:::

### Todo junto
El programa recibe una carpeta, indexa sus archivos `.txt` y `.md`, y responde a lo que escribas. Sin carpeta, busca en tres textos de ejemplo. Aquí las piezas van en módulos; en tu proyecto, cada una sería un archivo.

```rust
use std::io::{self, Write};
use std::{env, fs, path::Path};

mod texto {
    fn sin_tilde(c: char) -> char {
        match c {
            'á' => 'a',
            'é' => 'e',
            'í' => 'i',
            'ó' => 'o',
            'ú' | 'ü' => 'u',
            _ => c,
        }
    }

    pub fn palabras(texto: &str) -> impl Iterator<Item = String> {
        texto
            .split(|c: char| !c.is_alphanumeric())
            .filter(|p| !p.is_empty())
            .map(|p| p.chars().flat_map(char::to_lowercase).map(sin_tilde).collect())
    }
}

mod indice {
    use crate::texto::palabras;
    use std::collections::{BTreeMap, HashMap};
    use std::thread;

    #[derive(Clone, Copy, PartialEq, Eq, PartialOrd, Ord)]
    pub struct DocId(pub usize);

    #[derive(Default)]
    pub struct Indice {
        palabras: HashMap<String, BTreeMap<DocId, u32>>,
    }

    impl Indice {
        fn agregar(&mut self, doc: DocId, texto: &str) {
            for p in palabras(texto) {
                *self.palabras.entry(p).or_default().entry(doc).or_default() += 1;
            }
        }

        fn unir(&mut self, otro: Indice) {
            for (palabra, docs) in otro.palabras {
                self.palabras.entry(palabra).or_default().extend(docs);
            }
        }

        pub fn de(textos: &[String], hilos: usize) -> Indice {
            let porcion = textos.len().div_ceil(hilos.max(1)).max(1);
            thread::scope(|s| {
                let partes: Vec<_> = textos
                    .chunks(porcion)
                    .enumerate()
                    .map(|(k, trozo)| {
                        s.spawn(move || {
                            let mut i = Indice::default();
                            for (j, t) in trozo.iter().enumerate() {
                                i.agregar(DocId(k * porcion + j), t);
                            }
                            i
                        })
                    })
                    .collect();
                let mut total = Indice::default();
                for h in partes {
                    total.unir(h.join().unwrap());
                }
                total
            })
        }

        pub fn buscar(&self, consulta: &str, max: usize) -> Vec<(DocId, u32)> {
            let listas: Option<Vec<_>> = palabras(consulta).map(|p| self.palabras.get(&p)).collect();
            let mut listas = listas.unwrap_or_default();
            listas.sort_by_key(|docs| docs.len());
            let Some((rara, demas)) = listas.split_first() else {
                return vec![];
            };
            let mut r: Vec<_> = rara
                .iter()
                .filter_map(|(doc, n)| {
                    let otras: Option<u32> = demas.iter().map(|docs| docs.get(doc)).sum();
                    Some((*doc, n + otras?))
                })
                .collect();
            r.sort_by(|a, b| b.1.cmp(&a.1).then(a.0.cmp(&b.0)));
            r.truncate(max);
            r
        }
    }
}

use indice::Indice;

fn leer_carpeta(ruta: &Path) -> io::Result<Vec<(String, String)>> {
    let mut docs = vec![];
    for entrada in fs::read_dir(ruta)? {
        let ruta = entrada?.path();
        if ruta.extension().is_some_and(|e| e == "txt" || e == "md") {
            match fs::read_to_string(&ruta) {
                Ok(t) => docs.push((ruta.display().to_string(), t)),
                Err(e) => eprintln!("me salto {}: {e}", ruta.display()),
            }
        }
    }
    Ok(docs)
}

fn mostrar(indice: &Indice, nombres: &[String], consulta: &str) {
    println!("«{consulta}»");
    let encontrados = indice.buscar(consulta, 10);
    if encontrados.is_empty() {
        println!("  sin resultados");
    }
    for (doc, veces) in encontrados {
        println!("  {veces} × {}", nombres[doc.0]);
    }
}

fn main() -> io::Result<()> {
    let carpeta = env::args().nth(1);
    let docs = match &carpeta {
        Some(c) => leer_carpeta(Path::new(c))?,
        None => [("playa", "Sol, playa y más sol"), ("café", "Un café al sol"), ("noche", "La luna")]
            .map(|(n, t)| (n.to_string(), t.to_string()))
            .to_vec(),
    };
    let (nombres, textos): (Vec<_>, Vec<_>) = docs.into_iter().unzip();
    let hilos = std::thread::available_parallelism().map_or(1, |n| n.get());
    let indice = Indice::de(&textos, hilos);

    if carpeta.is_none() {
        mostrar(&indice, &nombres, "sol");
        mostrar(&indice, &nombres, "CAFE sol");
        return Ok(());
    }
    println!("{} documentos. Escribe qué buscar (Ctrl+D para salir).", nombres.len());
    loop {
        print!("> ");
        io::stdout().flush()?; // print! no se muestra hasta vaciar el búfer
        let mut linea = String::new();
        if io::stdin().read_line(&mut linea)? == 0 {
            return Ok(());
        }
        mostrar(&indice, &nombres, linea.trim());
    }
}
```
```salida
«sol»
  2 × playa
  1 × café
«CAFE sol»
  2 × café
```

En tu computador, con `cargo new buscador`, pruébalo con una carpeta de notas. Usa `--release`: la diferencia de velocidad se nota.

```consola
cargo run --release -- ~/notas
```

### Hazlo tuyo
- Usa tu `Compartido` para rearmar el índice cada minuto en otro hilo, sin detener las búsquedas.
- Entra también en las subcarpetas. `read_dir` te dice si una entrada es carpeta con `is_dir()`.
- Muestra el pedazo del texto donde aparece la palabra.
- Mide con `std::time::Instant` cuánto tarda indexar con 1, 2 y 8 hilos.
- Cambia la relevancia por BM25.
