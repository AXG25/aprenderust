# Proyectos finales | 4 | Una base de datos guiada paso a paso y tres proyectos para construir por tu cuenta.

## proyecto-grep | Buscador de texto: mini grep | 40
Vas a construir una herramienta de terminal que busca un texto en archivos, como `grep`. Aquí se practica la forma de un programa real: lógica en `lib.rs`, entrada y salida en `main.rs`, errores claros y pruebas sin tocar el disco.

```consola
$ minigrep --ignorar-mayusculas sol poema.txt
3: El Sol se hunde en el mar
9: y un girasol lo mira
```

Un esqueleto para empezar en tu computador, con `cargo new minigrep`:

```rust nocorre
use std::io::{self, BufRead, BufReader, Write};
use std::{env, fs::File, process::ExitCode};

fn buscar(entrada: impl BufRead, patron: &str, mut salida: impl Write) -> io::Result<usize> {
    let mut n = 0;
    for (i, linea) in entrada.lines().enumerate() {
        let linea = linea?;
        if linea.contains(patron) {
            writeln!(salida, "{}: {linea}", i + 1)?;
            n += 1;
        }
    }
    Ok(n)
}

fn main() -> ExitCode {
    let args: Vec<String> = env::args().skip(1).collect();
    let [patron, ruta] = args.as_slice() else {
        eprintln!("uso: minigrep PATRON ARCHIVO");
        return ExitCode::from(2);
    };
    let r = File::open(ruta).and_then(|f| buscar(BufReader::new(f), patron, io::stdout().lock()));
    match r {
        Ok(0) => ExitCode::from(1), // convención de grep: 1 = sin resultados
        Ok(_) => ExitCode::SUCCESS,
        Err(e) => {
            eprintln!("minigrep: {ruta}: {e}");
            ExitCode::from(2)
        }
    }
}
```

Como `buscar` recibe `impl BufRead` e `impl Write`, puedes probarla con textos en memoria.

### Hazlo crecer
- Lee de la entrada estándar si no hay archivo, para usarlo con tuberías: `cat x | minigrep sol`.
- Agrega opciones con el crate `clap` y su `derive`: `-i`, `-n`, `-r`.
- Recorre carpetas con `walkdir` y reparte los archivos con `rayon`.
- Colorea las coincidencias solo si la salida es una terminal (`std::io::IsTerminal`).
- Usa `regex` en vez de `contains`.
- Compáralo con `ripgrep`, que está escrito en Rust. Su código es una gran lectura.

::: reto El corazón del buscador: `coincidencias` devuelve el número de línea (desde 1) y la línea. Con `ignorar` en `true`, no distingue mayúsculas.
```rust inicio
pub fn coincidencias<'t>(texto: &'t str, patron: &str, ignorar: bool) -> Vec<(usize, &'t str)> {
    todo!()
}
```
```rust solucion
pub fn coincidencias<'t>(texto: &'t str, patron: &str, ignorar: bool) -> Vec<(usize, &'t str)> {
    let buscado = if ignorar { patron.to_lowercase() } else { patron.to_string() };
    texto
        .lines()
        .enumerate()
        .filter(|(_, l)| {
            if ignorar { l.to_lowercase().contains(&buscado) } else { l.contains(&buscado) }
        })
        .map(|(i, l)| (i + 1, l))
        .collect()
}
```
```rust pruebas
const T: &str = "El Sol cae\nla luna sube\nun girasol";

#[test]
fn exacto() {
    assert_eq!(coincidencias(T, "sol", false), [(3, "un girasol")]);
}

#[test]
fn sin_mayusculas() {
    assert_eq!(coincidencias(T, "SOL", true), [(1, "El Sol cae"), (3, "un girasol")]);
}

#[test]
fn el_resultado_no_depende_del_patron() {
    let r = {
        let p = String::from("luna");
        coincidencias(T, &p, false)
    };
    assert_eq!(r.len(), 1);
}
```
? `texto.lines().enumerate()` te da el índice, que empieza en cero.
? Convierte el patrón a minúsculas una sola vez, fuera del ciclo.
? La firma solo marca `'t` en `texto`. Por eso el último test compila.
:::

## proyecto-kv | Base de datos clave-valor: el diseño | 20
Construye un almacén que sobrevive a un corte de luz. El diseño se llama **Bitcask** y es sorprendentemente simple:

- Todo cambio se **agrega al final** de un archivo. Nunca se modifica lo ya escrito.
- En memoria hay un `HashMap` de clave a posición en el archivo.
- Leer es una búsqueda en el mapa y un salto en el disco.
- Al abrir, se recorre el archivo para rehacer el mapa.
- De vez en cuando se **compacta**: se copian solo los valores vigentes a un archivo nuevo.

El formato de cada registro:

```consola
┌──────────┬───────────┬───────────┬───────┬───────┐
│ crc  u32 │ clave u32 │ valor u32 │ clave │ valor │
└──────────┴───────────┴───────────┴───────┴───────┘
```

Un valor de largo `u32::MAX` marca un borrado. El `crc` detecta registros a medio escribir, que es justo lo que queda después de un corte.

### El plan
Las próximas cuatro lecciones la construyen pieza por pieza, y al final queda un programa de terminal que puedes usar:

- **1.** El registro: guardarlo y detectar si se dañó.
- **2.** El almacén: poner, leer y borrar.
- **3.** La recuperación: abrir después de un corte de luz.
- **4.** La compactación y el programa completo.

Antes, un calentamiento con la idea central: leer registros uno tras otro y detenerse en el primero incompleto.

::: reto Escribe `leer_todo`: interpreta registros `[largo_clave u8][largo_valor u8][clave][valor]` y devuelve el mapa final junto con la cantidad de bytes válidos. Se detiene sin error en el primer registro incompleto. Un valor vacío borra la clave.
```rust inicio
use std::collections::HashMap;

pub fn leer_todo(datos: &[u8]) -> (HashMap<Vec<u8>, Vec<u8>>, usize) {
    todo!()
}
```
```rust solucion
use std::collections::HashMap;

fn registro(d: &[u8]) -> Option<(&[u8], &[u8], usize)> {
    let [lc, lv, resto @ ..] = d else { return None };
    let (lc, lv) = (usize::from(*lc), usize::from(*lv));
    let clave = resto.get(..lc)?;
    let valor = resto.get(lc..lc + lv)?;
    Some((clave, valor, 2 + lc + lv))
}

pub fn leer_todo(datos: &[u8]) -> (HashMap<Vec<u8>, Vec<u8>>, usize) {
    let mut mapa = HashMap::new();
    let mut pos = 0;
    while let Some((clave, valor, n)) = registro(&datos[pos..]) {
        if valor.is_empty() {
            mapa.remove(clave);
        } else {
            mapa.insert(clave.to_vec(), valor.to_vec());
        }
        pos += n;
    }
    (mapa, pos)
}
```
```rust pruebas
#[cfg(test)]
mod pruebas {
    use super::*;

    fn reg(k: &str, v: &str) -> Vec<u8> {
        let mut r = vec![k.len() as u8, v.len() as u8];
        r.extend(k.bytes().chain(v.bytes()));
        r
    }

    #[test]
    fn gana_el_ultimo_y_borra() {
        let d = [reg("a", "1"), reg("b", "2"), reg("a", "3"), reg("b", "")].concat();
        let (m, n) = leer_todo(&d);
        assert_eq!(n, d.len());
        assert_eq!(m.get(&b"a"[..]), Some(&b"3".to_vec()));
        assert_eq!(m.len(), 1);
    }

    #[test]
    fn cortado_en_cualquier_byte() {
        let a = reg("clave", "valor");
        let d = [a.clone(), reg("otra", "cosa")].concat();
        for corte in 0..d.len() {
            let (m, n) = leer_todo(&d[..corte]);
            let completos = usize::from(corte >= a.len());
            assert_eq!((m.len(), n), (completos, completos * a.len()), "corte {corte}");
        }
    }
}
```
? Separa el trabajo: una función que lee **un** registro y devuelve `Option<(clave, valor, bytes)>`.
? `slice.get(a..b)?` devuelve `None` si se sale, sin panic.
? Un patrón útil: `let [lc, lv, resto @ ..] = datos else { return None };`
:::

## kv-registro | Paso 1: un registro que se defiende solo | 20
Un corte de luz puede dejar un registro a medias, o lleno de ceros. Al volver a leerlo hay que poder decir «esto no sirve» sin adivinar. Para eso está el **crc**: un número calculado a partir de los bytes. Si cambia uno solo, el número ya no coincide.

```rust
/// CRC-32, el mismo de los archivos zip.
fn crc32(datos: &[u8]) -> u32 {
    !datos.iter().fold(!0, |crc, &b| {
        (0..8).fold(crc ^ u32::from(b), |c, _| if c & 1 == 1 { (c >> 1) ^ 0xEDB8_8320 } else { c >> 1 })
    })
}

fn main() {
    println!("{:08x}", crc32(b"123456789"));
    println!("{:08x}", crc32(b"123456788"));
}
```
```salida
cbf43926
bcf309b0
```

El orden de los campos importa:

- El crc cubre **todo lo que viene después**, también los largos. Si solo cubriera el valor, un largo dañado te haría leer donde no es.
- Los números van en un orden de bytes fijo, *little endian*. Así el archivo se puede llevar a otro computador.

> El crc detecta accidentes, no ataques. Cualquiera puede cambiar los datos y recalcularlo. Contra eso se usa una firma criptográfica.

::: quiz Un archivo quedó con ceros al final después de un corte. ¿Por qué no se confunden con un registro vacío?
- [ ] Porque el cero es un byte inválido
- [x] Porque el crc de ocho ceros no es cero, así que no coincide
- [ ] Porque el sistema operativo borra los ceros
> Un registro de puros ceros diría «crc 0, clave de 0 bytes, valor de 0 bytes». Como el crc cubre los largos, la cuenta no da.
:::

::: reto Escribe `codificar` y `decodificar` con el formato de la lección anterior: `[crc][largo clave][largo valor][clave][valor]`, los tres números en `u32` little endian. Un borrado lleva el largo `BORRADO` y no lleva valor. `decodificar` da `None` si falta algo o el crc no coincide.
```rust inicio
pub const BORRADO: u32 = u32::MAX;

#[derive(Debug, PartialEq)]
pub struct Registro<'a> {
    pub clave: &'a [u8],
    pub valor: Option<&'a [u8]>, // None: la clave se borró
    pub bytes: usize,            // cuánto ocupa el registro completo
}

pub fn crc32(datos: &[u8]) -> u32 {
    !datos.iter().fold(!0, |crc, &b| {
        (0..8).fold(crc ^ u32::from(b), |c, _| if c & 1 == 1 { (c >> 1) ^ 0xEDB8_8320 } else { c >> 1 })
    })
}

pub fn codificar(clave: &[u8], valor: Option<&[u8]>) -> Vec<u8> {
    todo!()
}

pub fn decodificar(datos: &[u8]) -> Option<Registro<'_>> {
    todo!()
}
```
```rust solucion
pub const BORRADO: u32 = u32::MAX;

#[derive(Debug, PartialEq)]
pub struct Registro<'a> {
    pub clave: &'a [u8],
    pub valor: Option<&'a [u8]>, // None: la clave se borró
    pub bytes: usize,            // cuánto ocupa el registro completo
}

pub fn crc32(datos: &[u8]) -> u32 {
    !datos.iter().fold(!0, |crc, &b| {
        (0..8).fold(crc ^ u32::from(b), |c, _| if c & 1 == 1 { (c >> 1) ^ 0xEDB8_8320 } else { c >> 1 })
    })
}

fn largo(d: &[u8]) -> u32 {
    u32::try_from(d.len()).ok().filter(|n| *n != BORRADO).expect("mide 4 GB o más")
}

pub fn codificar(clave: &[u8], valor: Option<&[u8]>) -> Vec<u8> {
    let mut r = vec![0; 4]; // espacio para el crc
    r.extend(largo(clave).to_le_bytes());
    r.extend(valor.map_or(BORRADO, largo).to_le_bytes());
    r.extend(clave);
    r.extend(valor.unwrap_or_default());
    let crc = crc32(&r[4..]);
    r[..4].copy_from_slice(&crc.to_le_bytes());
    r
}

pub fn decodificar(datos: &[u8]) -> Option<Registro<'_>> {
    let (crc, resto) = datos.split_first_chunk()?;
    let (largo_clave, resto) = resto.split_first_chunk()?;
    let (largo_valor, resto) = resto.split_first_chunk()?;
    let (clave, resto) = resto.split_at_checked(u32::from_le_bytes(*largo_clave) as usize)?;
    let valor = match u32::from_le_bytes(*largo_valor) {
        BORRADO => None,
        n => Some(resto.get(..n as usize)?),
    };
    let bytes = 12 + clave.len() + valor.map_or(0, <[u8]>::len);
    let coincide = crc32(&datos[4..bytes]) == u32::from_le_bytes(*crc);
    coincide.then_some(Registro { clave, valor, bytes })
}
```
```rust pruebas
#[test]
fn ida_y_vuelta() {
    for (clave, valor) in [(&b"mar"[..], Some(&b"azul"[..])), (b"mar", None), (b"", Some(b""))] {
        let mut r = codificar(clave, valor);
        let bytes = r.len();
        r.extend(b"lo que sigue en el archivo");
        assert_eq!(decodificar(&r), Some(Registro { clave, valor, bytes }));
    }
}

#[test]
fn el_formato_exacto() {
    let r = codificar(b"a", Some(b"bc"));
    assert_eq!(r[4..], [1, 0, 0, 0, 2, 0, 0, 0, b'a', b'b', b'c']);
    assert_eq!(r[..4], crc32(&r[4..]).to_le_bytes());
    assert_eq!(codificar(b"a", None)[4..], [1, 0, 0, 0, 255, 255, 255, 255, b'a']);
}

#[test]
fn incompleto_o_danado() {
    let r = codificar(b"clave", Some(b"valor"));
    for corte in 0..r.len() {
        assert_eq!(decodificar(&r[..corte]), None, "cortado en {corte}");
    }
    for i in 0..r.len() {
        let mut d = r.clone();
        d[i] ^= 1;
        assert_eq!(decodificar(&d), None, "byte {i} cambiado");
    }
    assert_eq!(decodificar(&[0; 64]), None);
}
```
? Al codificar, deja 4 bytes en cero, arma el resto, calcula el crc de `r[4..]` y cópialo al principio con `copy_from_slice`.
? `split_first_chunk::<4>()` separa los primeros 4 bytes como un `&[u8; 4]`, justo lo que pide `u32::from_le_bytes`. Da `None` si no alcanzan.
? Nunca uses un largo leído del archivo para cortar con `[a..b]`: si está dañado, es un panic. Usa `get` o `split_at_checked`.
:::

## kv-almacen | Paso 2: guardar y leer | 22
Ahora el almacén: un archivo que solo crece y un mapa que recuerda dónde empieza cada valor.

```consola
archivo:  [mar=azul][sol=rojo][mar=verde]
mapa:     mar → byte 53, 5 bytes
          sol → byte 34, 4 bytes
```

El `mar=azul` viejo sigue ahí, pero nadie apunta a él. La compactación lo limpiará después.

### Probar sin disco
El almacén no pide un `File`, sino cualquier cosa que se pueda leer, escribir y recorrer. En las pruebas usas un `Cursor<Vec<u8>>`, que hace lo mismo en memoria:

```rust
use std::io::{Cursor, Read, Seek, SeekFrom, Write};

fn main() -> std::io::Result<()> {
    let mut c = Cursor::new(vec![]);
    c.write_all(b"hola mar")?;
    c.seek(SeekFrom::Start(5))?;
    let mut tres = [0; 3];
    c.read_exact(&mut tres)?;
    println!("{}", String::from_utf8_lossy(&tres));
    Ok(())
}
```
```salida
mar
```

### Cuando el disco falla a la mitad
`write_all` puede escribir la mitad y devolver un error, por ejemplo si el disco se llena. Dos decisiones te protegen:

- El mapa cambia **después** de escribir, y solo si salió bien. Así la clave conserva su valor anterior.
- Guardas tú mismo dónde termina lo válido, en `fin`. La siguiente escritura empieza ahí y tapa la basura que quedó.

::: reto Completa `poner`, `borrar` (dice si la clave existía) y `leer`. `codificar` ya está lista. Una prueba simula un disco que falla a mitad de una escritura.
```rust inicio
use std::collections::HashMap;
use std::io::{self, Read, Seek, SeekFrom, Write};

pub struct Almacen<A> {
    archivo: A,
    mapa: HashMap<Vec<u8>, (u64, usize)>, // dónde empieza cada valor y cuánto mide
    fin: u64,                             // hasta dónde llega lo válido
}

impl<A: Read + Write + Seek> Almacen<A> {
    pub fn nuevo(archivo: A) -> Self {
        Almacen { archivo, mapa: HashMap::new(), fin: 0 }
    }

    pub fn poner(&mut self, clave: &[u8], valor: &[u8]) -> io::Result<()> {
        todo!()
    }

    pub fn borrar(&mut self, clave: &[u8]) -> io::Result<bool> {
        todo!()
    }

    pub fn leer(&mut self, clave: &[u8]) -> io::Result<Option<Vec<u8>>> {
        todo!()
    }
}

// Del paso 1.
fn crc32(datos: &[u8]) -> u32 {
    !datos.iter().fold(!0, |crc, &b| {
        (0..8).fold(crc ^ u32::from(b), |c, _| if c & 1 == 1 { (c >> 1) ^ 0xEDB8_8320 } else { c >> 1 })
    })
}

fn codificar(clave: &[u8], valor: Option<&[u8]>) -> Vec<u8> {
    let largo = |d: &[u8]| u32::try_from(d.len()).ok().filter(|n| *n != u32::MAX).expect("mide 4 GB o más");
    let mut r = vec![0; 4];
    r.extend(largo(clave).to_le_bytes());
    r.extend(valor.map_or(u32::MAX, largo).to_le_bytes());
    r.extend(clave);
    r.extend(valor.unwrap_or_default());
    let crc = crc32(&r[4..]);
    r[..4].copy_from_slice(&crc.to_le_bytes());
    r
}
```
```rust solucion
use std::collections::HashMap;
use std::io::{self, Read, Seek, SeekFrom, Write};

pub struct Almacen<A> {
    archivo: A,
    mapa: HashMap<Vec<u8>, (u64, usize)>, // dónde empieza cada valor y cuánto mide
    fin: u64,                             // hasta dónde llega lo válido
}

impl<A: Read + Write + Seek> Almacen<A> {
    pub fn nuevo(archivo: A) -> Self {
        Almacen { archivo, mapa: HashMap::new(), fin: 0 }
    }

    fn agregar(&mut self, registro: &[u8]) -> io::Result<()> {
        self.archivo.seek(SeekFrom::Start(self.fin))?;
        self.archivo.write_all(registro)?;
        self.fin += registro.len() as u64; // solo si todo se escribió
        Ok(())
    }

    pub fn poner(&mut self, clave: &[u8], valor: &[u8]) -> io::Result<()> {
        self.agregar(&codificar(clave, Some(valor)))?;
        // El valor es lo último del registro.
        self.mapa.insert(clave.to_vec(), (self.fin - valor.len() as u64, valor.len()));
        Ok(())
    }

    pub fn borrar(&mut self, clave: &[u8]) -> io::Result<bool> {
        if !self.mapa.contains_key(clave) {
            return Ok(false);
        }
        self.agregar(&codificar(clave, None))?;
        self.mapa.remove(clave);
        Ok(true)
    }

    pub fn leer(&mut self, clave: &[u8]) -> io::Result<Option<Vec<u8>>> {
        let Some(&(pos, largo)) = self.mapa.get(clave) else {
            return Ok(None);
        };
        let mut valor = vec![0; largo];
        self.archivo.seek(SeekFrom::Start(pos))?;
        self.archivo.read_exact(&mut valor)?;
        Ok(Some(valor))
    }
}

// Del paso 1.
fn crc32(datos: &[u8]) -> u32 {
    !datos.iter().fold(!0, |crc, &b| {
        (0..8).fold(crc ^ u32::from(b), |c, _| if c & 1 == 1 { (c >> 1) ^ 0xEDB8_8320 } else { c >> 1 })
    })
}

fn codificar(clave: &[u8], valor: Option<&[u8]>) -> Vec<u8> {
    let largo = |d: &[u8]| u32::try_from(d.len()).ok().filter(|n| *n != u32::MAX).expect("mide 4 GB o más");
    let mut r = vec![0; 4];
    r.extend(largo(clave).to_le_bytes());
    r.extend(valor.map_or(u32::MAX, largo).to_le_bytes());
    r.extend(clave);
    r.extend(valor.unwrap_or_default());
    let crc = crc32(&r[4..]);
    r[..4].copy_from_slice(&crc.to_le_bytes());
    r
}
```
```rust pruebas
#[cfg(test)]
mod pruebas {
    use super::*;
    use std::io::Cursor;

    /// Un disco en memoria que se queda sin espacio después de `quedan` bytes.
    struct Disco {
        datos: Cursor<Vec<u8>>,
        quedan: usize,
    }

    impl Read for Disco {
        fn read(&mut self, b: &mut [u8]) -> io::Result<usize> {
            self.datos.read(b)
        }
    }
    impl Seek for Disco {
        fn seek(&mut self, p: SeekFrom) -> io::Result<u64> {
            self.datos.seek(p)
        }
    }
    impl Write for Disco {
        fn write(&mut self, b: &[u8]) -> io::Result<usize> {
            if self.quedan == 0 {
                return Err(io::Error::other("disco lleno"));
            }
            let n = self.datos.write(&b[..b.len().min(self.quedan)])?;
            self.quedan -= n;
            Ok(n)
        }
        fn flush(&mut self) -> io::Result<()> {
            Ok(())
        }
    }

    #[test]
    fn guarda_cambia_y_borra() -> io::Result<()> {
        let mut a = Almacen::nuevo(Cursor::new(vec![]));
        a.poner(b"mar", b"azul")?;
        a.poner(b"sol", b"rojo")?;
        assert_eq!(a.leer(b"mar")?, Some(b"azul".to_vec()));
        a.poner(b"mar", b"verde")?; // después de leer, sigue escribiendo al final
        assert_eq!(a.leer(b"mar")?, Some(b"verde".to_vec()));
        assert_eq!(a.leer(b"sol")?, Some(b"rojo".to_vec()));
        assert_eq!((a.borrar(b"mar")?, a.borrar(b"mar")?), (true, false));
        assert_eq!(a.leer(b"mar")?, None);
        a.poner(b"vacio", b"")?;
        assert_eq!(a.leer(b"vacio")?, Some(vec![]));
        Ok(())
    }

    #[test]
    fn un_fallo_no_dana_lo_anterior() -> io::Result<()> {
        let mut a = Almacen::nuevo(Disco { datos: Cursor::default(), quedan: 1000 });
        a.poner(b"mar", b"azul")?;
        a.archivo.quedan = 7;
        assert!(a.poner(b"mar", b"verde").is_err());
        a.archivo.quedan = 1000;
        assert_eq!(a.leer(b"mar")?, Some(b"azul".to_vec()));
        a.poner(b"sol", b"rojo")?;
        let esperado = [codificar(b"mar", Some(b"azul")), codificar(b"sol", Some(b"rojo"))].concat();
        assert_eq!(a.archivo.datos.get_ref(), &esperado, "la basura quedó en medio");
        Ok(())
    }
}
```
? Haz una función privada `agregar(&mut self, registro: &[u8])` que salte a `fin`, escriba y avance `fin`. La usan `poner` y `borrar`.
? El valor es lo último del registro: empieza en `self.fin - valor.len() as u64`, una vez que `fin` ya avanzó.
? Para leer: `seek` a la posición y `read_exact` sobre un `vec![0; largo]`.
:::

## kv-recuperar | Paso 3: sobrevivir al corte | 25
El mapa vive en memoria y se pierde al cerrar. Al abrir hay que rehacerlo leyendo el archivo de principio a fin. Y ahí aparece lo que dejó el corte.

La regla: **lee registros válidos hasta el primero que no lo sea, y corta el archivo ahí**. Como solo escribes al final, un corte únicamente puede dañar lo último.

¿Por qué cortar, si ya sabes dónde está `fin`? Porque la basura puede contener pedazos con apariencia de registros buenos. Si escribes encima solo una parte, uno viejo podría quedar alineado y «revivir» la próxima vez.

Cortar no está en `Read`, `Write` ni `Seek`. `File` tiene `set_len` y el `Vec` del `Cursor` tiene `truncate`. Un trait propio los une:

```rust
use std::fs::File;
use std::io::{self, Cursor};

trait Cortar {
    fn cortar(&mut self, largo: u64) -> io::Result<()>;
}

impl Cortar for File {
    fn cortar(&mut self, largo: u64) -> io::Result<()> {
        self.set_len(largo)
    }
}

impl Cortar for Cursor<Vec<u8>> {
    fn cortar(&mut self, largo: u64) -> io::Result<()> {
        self.get_mut().truncate(largo as usize);
        Ok(())
    }
}

fn main() -> io::Result<()> {
    let mut c = Cursor::new(b"mar azul".to_vec());
    c.cortar(3)?;
    println!("{}", String::from_utf8_lossy(c.get_ref()));
    Ok(())
}
```
```salida
mar
```

::: quiz `poner` devolvió `Ok`, pero no llamaste a `sync_data()`. Se va la luz. ¿Qué pasa con ese dato?
- [ ] Está a salvo: `write_all` ya lo escribió en el disco
- [x] Puede perderse: el sistema operativo quizá lo tenía todavía en memoria
- [ ] Se pierde el archivo completo
> `write` le entrega los bytes al sistema, que los escribe cuando le conviene. `sync_data` espera a que estén en el disco. Es lento, y por eso las bases de datos agrupan varias escrituras en una sola espera.
:::

::: reto Escribe `abrir`: rehace el mapa desde el archivo, se detiene en el primer registro inválido y corta ahí. Las pruebas cortan el archivo en **cada byte** y también dañan cada byte del último registro.
```rust inicio
use std::collections::HashMap;
use std::io::{self, Cursor, Read, Seek, SeekFrom, Write};

pub trait Cortar {
    fn cortar(&mut self, largo: u64) -> io::Result<()>;
}

impl Cortar for Cursor<Vec<u8>> {
    fn cortar(&mut self, largo: u64) -> io::Result<()> {
        self.get_mut().truncate(largo as usize);
        Ok(())
    }
}

pub struct Almacen<A> {
    archivo: A,
    mapa: HashMap<Vec<u8>, (u64, usize)>,
    fin: u64,
}

impl<A: Read + Write + Seek + Cortar> Almacen<A> {
    pub fn abrir(mut archivo: A) -> io::Result<Self> {
        todo!()
    }

    // Del paso 2.
    fn agregar(&mut self, registro: &[u8]) -> io::Result<()> {
        self.archivo.seek(SeekFrom::Start(self.fin))?;
        self.archivo.write_all(registro)?;
        self.fin += registro.len() as u64;
        Ok(())
    }

    pub fn poner(&mut self, clave: &[u8], valor: &[u8]) -> io::Result<()> {
        self.agregar(&codificar(clave, Some(valor)))?;
        self.mapa.insert(clave.to_vec(), (self.fin - valor.len() as u64, valor.len()));
        Ok(())
    }

    pub fn borrar(&mut self, clave: &[u8]) -> io::Result<bool> {
        if !self.mapa.contains_key(clave) {
            return Ok(false);
        }
        self.agregar(&codificar(clave, None))?;
        self.mapa.remove(clave);
        Ok(true)
    }

    pub fn leer(&mut self, clave: &[u8]) -> io::Result<Option<Vec<u8>>> {
        let Some(&(pos, largo)) = self.mapa.get(clave) else {
            return Ok(None);
        };
        let mut valor = vec![0; largo];
        self.archivo.seek(SeekFrom::Start(pos))?;
        self.archivo.read_exact(&mut valor)?;
        Ok(Some(valor))
    }
}

// Del paso 1.
struct Registro<'a> {
    clave: &'a [u8],
    valor: Option<&'a [u8]>,
    bytes: usize,
}

fn crc32(datos: &[u8]) -> u32 {
    !datos.iter().fold(!0, |crc, &b| {
        (0..8).fold(crc ^ u32::from(b), |c, _| if c & 1 == 1 { (c >> 1) ^ 0xEDB8_8320 } else { c >> 1 })
    })
}

fn codificar(clave: &[u8], valor: Option<&[u8]>) -> Vec<u8> {
    let largo = |d: &[u8]| u32::try_from(d.len()).ok().filter(|n| *n != u32::MAX).expect("mide 4 GB o más");
    let mut r = vec![0; 4];
    r.extend(largo(clave).to_le_bytes());
    r.extend(valor.map_or(u32::MAX, largo).to_le_bytes());
    r.extend(clave);
    r.extend(valor.unwrap_or_default());
    let crc = crc32(&r[4..]);
    r[..4].copy_from_slice(&crc.to_le_bytes());
    r
}

fn decodificar(datos: &[u8]) -> Option<Registro<'_>> {
    let (crc, resto) = datos.split_first_chunk()?;
    let (largo_clave, resto) = resto.split_first_chunk()?;
    let (largo_valor, resto) = resto.split_first_chunk()?;
    let (clave, resto) = resto.split_at_checked(u32::from_le_bytes(*largo_clave) as usize)?;
    let valor = match u32::from_le_bytes(*largo_valor) {
        u32::MAX => None,
        n => Some(resto.get(..n as usize)?),
    };
    let bytes = 12 + clave.len() + valor.map_or(0, <[u8]>::len);
    let coincide = crc32(&datos[4..bytes]) == u32::from_le_bytes(*crc);
    coincide.then_some(Registro { clave, valor, bytes })
}
```
```rust solucion
use std::collections::HashMap;
use std::io::{self, Cursor, Read, Seek, SeekFrom, Write};

pub trait Cortar {
    fn cortar(&mut self, largo: u64) -> io::Result<()>;
}

impl Cortar for Cursor<Vec<u8>> {
    fn cortar(&mut self, largo: u64) -> io::Result<()> {
        self.get_mut().truncate(largo as usize);
        Ok(())
    }
}

pub struct Almacen<A> {
    archivo: A,
    mapa: HashMap<Vec<u8>, (u64, usize)>,
    fin: u64,
}

impl<A: Read + Write + Seek + Cortar> Almacen<A> {
    pub fn abrir(mut archivo: A) -> io::Result<Self> {
        let mut datos = vec![];
        archivo.seek(SeekFrom::Start(0))?;
        archivo.read_to_end(&mut datos)?;

        let mut mapa = HashMap::new();
        let mut fin = 0;
        while let Some(r) = decodificar(&datos[fin..]) {
            fin += r.bytes;
            match r.valor {
                Some(v) => mapa.insert(r.clave.to_vec(), ((fin - v.len()) as u64, v.len())),
                None => mapa.remove(r.clave),
            };
        }
        if fin < datos.len() {
            archivo.cortar(fin as u64)?;
        }
        Ok(Almacen { archivo, mapa, fin: fin as u64 })
    }

    // Del paso 2.
    fn agregar(&mut self, registro: &[u8]) -> io::Result<()> {
        self.archivo.seek(SeekFrom::Start(self.fin))?;
        self.archivo.write_all(registro)?;
        self.fin += registro.len() as u64;
        Ok(())
    }

    pub fn poner(&mut self, clave: &[u8], valor: &[u8]) -> io::Result<()> {
        self.agregar(&codificar(clave, Some(valor)))?;
        self.mapa.insert(clave.to_vec(), (self.fin - valor.len() as u64, valor.len()));
        Ok(())
    }

    pub fn borrar(&mut self, clave: &[u8]) -> io::Result<bool> {
        if !self.mapa.contains_key(clave) {
            return Ok(false);
        }
        self.agregar(&codificar(clave, None))?;
        self.mapa.remove(clave);
        Ok(true)
    }

    pub fn leer(&mut self, clave: &[u8]) -> io::Result<Option<Vec<u8>>> {
        let Some(&(pos, largo)) = self.mapa.get(clave) else {
            return Ok(None);
        };
        let mut valor = vec![0; largo];
        self.archivo.seek(SeekFrom::Start(pos))?;
        self.archivo.read_exact(&mut valor)?;
        Ok(Some(valor))
    }
}

// Del paso 1.
struct Registro<'a> {
    clave: &'a [u8],
    valor: Option<&'a [u8]>,
    bytes: usize,
}

fn crc32(datos: &[u8]) -> u32 {
    !datos.iter().fold(!0, |crc, &b| {
        (0..8).fold(crc ^ u32::from(b), |c, _| if c & 1 == 1 { (c >> 1) ^ 0xEDB8_8320 } else { c >> 1 })
    })
}

fn codificar(clave: &[u8], valor: Option<&[u8]>) -> Vec<u8> {
    let largo = |d: &[u8]| u32::try_from(d.len()).ok().filter(|n| *n != u32::MAX).expect("mide 4 GB o más");
    let mut r = vec![0; 4];
    r.extend(largo(clave).to_le_bytes());
    r.extend(valor.map_or(u32::MAX, largo).to_le_bytes());
    r.extend(clave);
    r.extend(valor.unwrap_or_default());
    let crc = crc32(&r[4..]);
    r[..4].copy_from_slice(&crc.to_le_bytes());
    r
}

fn decodificar(datos: &[u8]) -> Option<Registro<'_>> {
    let (crc, resto) = datos.split_first_chunk()?;
    let (largo_clave, resto) = resto.split_first_chunk()?;
    let (largo_valor, resto) = resto.split_first_chunk()?;
    let (clave, resto) = resto.split_at_checked(u32::from_le_bytes(*largo_clave) as usize)?;
    let valor = match u32::from_le_bytes(*largo_valor) {
        u32::MAX => None,
        n => Some(resto.get(..n as usize)?),
    };
    let bytes = 12 + clave.len() + valor.map_or(0, <[u8]>::len);
    let coincide = crc32(&datos[4..bytes]) == u32::from_le_bytes(*crc);
    coincide.then_some(Registro { clave, valor, bytes })
}
```
```rust pruebas
#[cfg(test)]
mod pruebas {
    use super::*;

    fn abrir(datos: &[u8]) -> Almacen<Cursor<Vec<u8>>> {
        Almacen::abrir(Cursor::new(datos.to_vec())).unwrap()
    }

    #[test]
    fn recuerda_al_volver_a_abrir() -> io::Result<()> {
        let mut a = abrir(&[]);
        a.poner(b"mar", b"azul")?;
        a.poner(b"sol", b"rojo")?;
        a.poner(b"mar", b"verde")?;
        a.borrar(b"sol")?;
        let mut b = abrir(a.archivo.get_ref());
        assert_eq!((b.leer(b"mar")?, b.leer(b"sol")?), (Some(b"verde".to_vec()), None));
        assert_eq!(b.fin, a.fin);
        Ok(())
    }

    #[test]
    fn cortado_en_cualquier_byte() -> io::Result<()> {
        let uno = codificar(b"mar", Some(b"azul"));
        let todo = [uno.clone(), codificar(b"mar", Some(b"verde"))].concat();
        for corte in 0..todo.len() {
            let mut a = abrir(&todo[..corte]);
            let completo = corte >= uno.len();
            assert_eq!(a.leer(b"mar")?, completo.then(|| b"azul".to_vec()), "corte {corte}");
            assert_eq!(a.archivo.get_ref().len() as u64, a.fin, "falta cortar el archivo");
            a.poner(b"sol", b"rojo")?; // y se puede seguir usando
            assert_eq!(abrir(a.archivo.get_ref()).leer(b"sol")?, Some(b"rojo".to_vec()));
        }
        Ok(())
    }

    #[test]
    fn el_ultimo_registro_danado() -> io::Result<()> {
        let uno = codificar(b"mar", Some(b"azul"));
        let todo = [uno.clone(), codificar(b"mar", Some(b"verde"))].concat();
        for i in uno.len()..todo.len() {
            let mut d = todo.clone();
            d[i] ^= 0x40;
            assert_eq!(abrir(&d).leer(b"mar")?, Some(b"azul".to_vec()), "byte {i}");
        }
        Ok(())
    }
}
```
? Lee todo a un `Vec<u8>` y repite `decodificar(&datos[fin..])` mientras dé `Some`, avanzando `fin`.
? Un valor se inserta en el mapa con su posición, que es `fin - v.len()` después de avanzar. Un borrado se quita del mapa.
? Al final, si `fin < datos.len()`, sobra basura: `archivo.cortar(fin as u64)?`.
:::

## kv-compactar | Paso 4: compactar y usarla | 30
El archivo guarda todas las versiones de cada clave. Si cambias un contador un millón de veces, tienes un millón de registros y solo uno sirve. **Compactar** es copiar lo vigente a un archivo nuevo y cambiar uno por otro.

El cambio tiene que ser todo o nada, incluso si se va la luz en medio:

- **1.** Escribe todo en `datos.nuevo`. El original no se toca.
- **2.** `sync_all()`: espera a que esté en el disco.
- **3.** `fs::rename` pone el nuevo en lugar del viejo. En Linux y macOS es atómico: siempre existe uno de los dos, completo.
- **4.** Sincroniza la carpeta, que es donde quedó anotado el cambio de nombre.

Si el corte llega antes del paso 3, sigues con el original y sobra un archivo temporal.

::: reto Escribe `compactar`: copia a `destino`, que está vacío, solo las claves vigentes, y devuelve el almacén nuevo listo para usar. El original debe quedar intacto.
```rust inicio
use std::collections::HashMap;
use std::io::{self, Read, Seek, SeekFrom, Write};

pub struct Almacen<A> {
    archivo: A,
    mapa: HashMap<Vec<u8>, (u64, usize)>,
    fin: u64,
}

impl<A: Read + Write + Seek> Almacen<A> {
    pub fn nuevo(archivo: A) -> Self {
        Almacen { archivo, mapa: HashMap::new(), fin: 0 }
    }

    pub fn compactar(&mut self, destino: A) -> io::Result<Almacen<A>> {
        todo!()
    }

    // Versión corta de los pasos anteriores, sin crc.
    pub fn poner(&mut self, clave: &[u8], valor: &[u8]) -> io::Result<()> {
        let registro = [clave, b"=", valor, b"\n"].concat();
        self.archivo.seek(SeekFrom::Start(self.fin))?;
        self.archivo.write_all(&registro)?;
        self.fin += registro.len() as u64;
        self.mapa.insert(clave.to_vec(), (self.fin - 1 - valor.len() as u64, valor.len()));
        Ok(())
    }

    pub fn leer(&mut self, clave: &[u8]) -> io::Result<Option<Vec<u8>>> {
        let Some(&(pos, largo)) = self.mapa.get(clave) else {
            return Ok(None);
        };
        let mut valor = vec![0; largo];
        self.archivo.seek(SeekFrom::Start(pos))?;
        self.archivo.read_exact(&mut valor)?;
        Ok(Some(valor))
    }
}
```
```rust solucion
use std::collections::HashMap;
use std::io::{self, Read, Seek, SeekFrom, Write};

pub struct Almacen<A> {
    archivo: A,
    mapa: HashMap<Vec<u8>, (u64, usize)>,
    fin: u64,
}

impl<A: Read + Write + Seek> Almacen<A> {
    pub fn nuevo(archivo: A) -> Self {
        Almacen { archivo, mapa: HashMap::new(), fin: 0 }
    }

    pub fn compactar(&mut self, destino: A) -> io::Result<Almacen<A>> {
        let mut nuevo = Almacen::nuevo(destino);
        // Se copian las claves porque leer necesita &mut self.
        let claves: Vec<_> = self.mapa.keys().cloned().collect();
        for clave in claves {
            if let Some(valor) = self.leer(&clave)? {
                nuevo.poner(&clave, &valor)?;
            }
        }
        Ok(nuevo)
    }

    // Versión corta de los pasos anteriores, sin crc.
    pub fn poner(&mut self, clave: &[u8], valor: &[u8]) -> io::Result<()> {
        let registro = [clave, b"=", valor, b"\n"].concat();
        self.archivo.seek(SeekFrom::Start(self.fin))?;
        self.archivo.write_all(&registro)?;
        self.fin += registro.len() as u64;
        self.mapa.insert(clave.to_vec(), (self.fin - 1 - valor.len() as u64, valor.len()));
        Ok(())
    }

    pub fn leer(&mut self, clave: &[u8]) -> io::Result<Option<Vec<u8>>> {
        let Some(&(pos, largo)) = self.mapa.get(clave) else {
            return Ok(None);
        };
        let mut valor = vec![0; largo];
        self.archivo.seek(SeekFrom::Start(pos))?;
        self.archivo.read_exact(&mut valor)?;
        Ok(Some(valor))
    }
}
```
```rust pruebas
#[cfg(test)]
mod pruebas {
    use super::*;
    use std::io::Cursor;

    #[test]
    fn solo_queda_lo_vigente() -> io::Result<()> {
        let mut a = Almacen::nuevo(Cursor::new(vec![]));
        for n in 0..1000 {
            a.poner(b"visitas", n.to_string().as_bytes())?;
        }
        a.poner(b"mar", b"azul")?;
        let antes = a.archivo.get_ref().clone();

        let mut b = a.compactar(Cursor::new(vec![]))?;
        assert_eq!(b.leer(b"visitas")?, Some(b"999".to_vec()));
        assert_eq!(b.leer(b"mar")?, Some(b"azul".to_vec()));
        assert_eq!(b.archivo.get_ref().len(), "visitas=999\nmar=azul\n".len());
        assert_eq!(*a.archivo.get_ref(), antes, "el original no se toca");

        b.poner(b"mar", b"verde")?; // el nuevo queda listo para usar
        assert_eq!(b.leer(b"mar")?, Some(b"verde".to_vec()));
        assert_eq!(a.leer(b"mar")?, Some(b"azul".to_vec()));
        Ok(())
    }

    #[test]
    fn vacio() -> io::Result<()> {
        let mut a = Almacen::nuevo(Cursor::new(vec![]));
        assert!(a.compactar(Cursor::new(vec![]))?.archivo.get_ref().is_empty());
        Ok(())
    }
}
```
? Crea el almacén con `Almacen::nuevo(destino)` y reutiliza `poner` y `leer`. No hay que copiar bytes a mano.
? Recorrer `self.mapa` mientras llamas a `self.leer` no compila: serían dos préstamos a la vez. Copia antes las claves a un `Vec`.
:::

### La base de datos completa
Con todo junto queda un programa de terminal que puedes usar de verdad:

```consola
$ kv datos poner mar azul
$ kv datos leer mar
azul
$ kv datos borrar mar
$ kv datos compactar
```

Sin argumentos hace una demostración en memoria: escribe dos versiones, simula un corte a mitad de la segunda y vuelve a abrir.

```rust
use std::collections::HashMap;
use std::fs::{self, File};
use std::io::{self, Cursor, Read, Seek, SeekFrom, Write};
use std::path::Path;

/// Lo que un almacén necesita de su archivo, además de leer y escribir.
trait Disco: Read + Write + Seek {
    fn cortar(&mut self, largo: u64) -> io::Result<()>;
    fn sincronizar(&mut self) -> io::Result<()>;
}

impl Disco for File {
    fn cortar(&mut self, largo: u64) -> io::Result<()> {
        self.set_len(largo)
    }
    fn sincronizar(&mut self) -> io::Result<()> {
        self.sync_data()
    }
}

impl Disco for Cursor<Vec<u8>> {
    fn cortar(&mut self, largo: u64) -> io::Result<()> {
        self.get_mut().truncate(largo as usize);
        Ok(())
    }
    fn sincronizar(&mut self) -> io::Result<()> {
        Ok(())
    }
}

struct Registro<'a> {
    clave: &'a [u8],
    valor: Option<&'a [u8]>,
    bytes: usize,
}

fn crc32(datos: &[u8]) -> u32 {
    !datos.iter().fold(!0, |crc, &b| {
        (0..8).fold(crc ^ u32::from(b), |c, _| if c & 1 == 1 { (c >> 1) ^ 0xEDB8_8320 } else { c >> 1 })
    })
}

fn codificar(clave: &[u8], valor: Option<&[u8]>) -> Vec<u8> {
    let largo = |d: &[u8]| u32::try_from(d.len()).ok().filter(|n| *n != u32::MAX).expect("mide 4 GB o más");
    let mut r = vec![0; 4];
    r.extend(largo(clave).to_le_bytes());
    r.extend(valor.map_or(u32::MAX, largo).to_le_bytes());
    r.extend(clave);
    r.extend(valor.unwrap_or_default());
    let crc = crc32(&r[4..]);
    r[..4].copy_from_slice(&crc.to_le_bytes());
    r
}

fn decodificar(datos: &[u8]) -> Option<Registro<'_>> {
    let (crc, resto) = datos.split_first_chunk()?;
    let (largo_clave, resto) = resto.split_first_chunk()?;
    let (largo_valor, resto) = resto.split_first_chunk()?;
    let (clave, resto) = resto.split_at_checked(u32::from_le_bytes(*largo_clave) as usize)?;
    let valor = match u32::from_le_bytes(*largo_valor) {
        u32::MAX => None,
        n => Some(resto.get(..n as usize)?),
    };
    let bytes = 12 + clave.len() + valor.map_or(0, <[u8]>::len);
    let coincide = crc32(&datos[4..bytes]) == u32::from_le_bytes(*crc);
    coincide.then_some(Registro { clave, valor, bytes })
}

struct Almacen<A> {
    archivo: A,
    mapa: HashMap<Vec<u8>, (u64, usize)>,
    fin: u64,
}

impl<A: Disco> Almacen<A> {
    fn abrir(mut archivo: A) -> io::Result<Self> {
        let mut datos = vec![];
        archivo.seek(SeekFrom::Start(0))?;
        archivo.read_to_end(&mut datos)?;
        let mut mapa = HashMap::new();
        let mut fin = 0;
        while let Some(r) = decodificar(&datos[fin..]) {
            fin += r.bytes;
            match r.valor {
                Some(v) => mapa.insert(r.clave.to_vec(), ((fin - v.len()) as u64, v.len())),
                None => mapa.remove(r.clave),
            };
        }
        if fin < datos.len() {
            eprintln!("aviso: descarté {} bytes incompletos", datos.len() - fin);
            archivo.cortar(fin as u64)?;
        }
        Ok(Almacen { archivo, mapa, fin: fin as u64 })
    }

    fn agregar(&mut self, registro: &[u8]) -> io::Result<()> {
        self.archivo.seek(SeekFrom::Start(self.fin))?;
        self.archivo.write_all(registro)?;
        self.fin += registro.len() as u64;
        Ok(())
    }

    fn poner(&mut self, clave: &[u8], valor: &[u8]) -> io::Result<()> {
        self.agregar(&codificar(clave, Some(valor)))?;
        self.mapa.insert(clave.to_vec(), (self.fin - valor.len() as u64, valor.len()));
        Ok(())
    }

    fn borrar(&mut self, clave: &[u8]) -> io::Result<bool> {
        if !self.mapa.contains_key(clave) {
            return Ok(false);
        }
        self.agregar(&codificar(clave, None))?;
        self.mapa.remove(clave);
        Ok(true)
    }

    fn leer(&mut self, clave: &[u8]) -> io::Result<Option<Vec<u8>>> {
        let Some(&(pos, largo)) = self.mapa.get(clave) else {
            return Ok(None);
        };
        let mut valor = vec![0; largo];
        self.archivo.seek(SeekFrom::Start(pos))?;
        self.archivo.read_exact(&mut valor)?;
        Ok(Some(valor))
    }

    fn compactar(&mut self, destino: A) -> io::Result<Almacen<A>> {
        let mut nuevo = Almacen { archivo: destino, mapa: HashMap::new(), fin: 0 };
        let claves: Vec<_> = self.mapa.keys().cloned().collect();
        for clave in claves {
            if let Some(valor) = self.leer(&clave)? {
                nuevo.poner(&clave, &valor)?;
            }
        }
        nuevo.archivo.sincronizar()?;
        Ok(nuevo)
    }
}

fn compactar_archivo(mut db: Almacen<File>, ruta: &str) -> io::Result<()> {
    let temporal = format!("{ruta}.nuevo");
    let destino = File::options().read(true).write(true).create(true).truncate(true).open(&temporal)?;
    let nuevo = db.compactar(destino)?;
    println!("de {} a {} bytes", db.fin, nuevo.fin);
    drop((db, nuevo)); // Windows no reemplaza archivos abiertos
    fs::rename(&temporal, ruta)?;
    #[cfg(unix)]
    if let Some(carpeta) = fs::canonicalize(ruta)?.parent().map(Path::to_path_buf) {
        File::open(carpeta)?.sync_all()?;
    }
    Ok(())
}

fn demostracion() -> io::Result<()> {
    let mut db = Almacen::abrir(Cursor::new(vec![]))?;
    db.poner(b"mar", b"azul")?;
    db.poner(b"mar", b"verde")?;
    let mut disco = db.archivo.into_inner();
    disco.truncate(disco.len() - 3); // se fue la luz
    let mut db = Almacen::abrir(Cursor::new(disco))?;
    let valor = db.leer(b"mar")?.unwrap_or_default();
    println!("después del corte: mar = {}", String::from_utf8_lossy(&valor));
    Ok(())
}

fn main() -> io::Result<()> {
    let args: Vec<String> = std::env::args().skip(1).collect();
    let [ruta, orden, resto @ ..] = &args[..] else {
        return demostracion();
    };
    let archivo = File::options().read(true).write(true).create(true).truncate(false).open(ruta)?;
    let mut db = Almacen::abrir(archivo)?;
    match (orden.as_str(), resto) {
        ("poner", [clave, valor]) => db.poner(clave.as_bytes(), valor.as_bytes())?,
        ("borrar", [clave]) => {
            if !db.borrar(clave.as_bytes())? {
                println!("no existe");
            }
        }
        ("leer", [clave]) => match db.leer(clave.as_bytes())? {
            Some(v) => println!("{}", String::from_utf8_lossy(&v)),
            None => println!("no existe"),
        },
        ("compactar", []) => return compactar_archivo(db, ruta),
        _ => eprintln!("uso: kv ARCHIVO poner|leer|borrar|compactar [CLAVE] [VALOR]"),
    }
    db.archivo.sincronizar()
}
```
```salida
después del corte: mar = azul
```

La segunda escritura se perdió, pero la primera sigue intacta. Eso es lo que promete una base de datos: nunca un dato a medias.

### Hazlo crecer
- **Protégela de ti.** Dos programas escribiendo a la vez dañan el archivo. `File::try_lock` permite que solo entre uno.
- **Mide la durabilidad.** Escribe mil claves sincronizando cada una, y después de a cien. La diferencia sorprende.
- **Muchos lectores.** Con `RwLock`, o abriendo el archivo una vez por hilo.
- **Archivos enormes.** `abrir` carga todo en memoria. Léelo por partes con `BufReader`.
- **Un servidor.** Con Tokio, atiende por TCP unas pocas órdenes del protocolo de Redis.

## proyecto-lenguaje | Tu propio lenguaje | 60
Un intérprete junta enums, `match`, recursión, errores con posición y rendimiento. Las piezas en orden:

- **Analizador léxico**: texto a tokens. `"2 + x"` → `[Num(2), Mas, Id("x")]`.
- **Analizador sintáctico**: tokens a árbol. La técnica de *Pratt* maneja precedencias en unas 40 líneas.
- **Evaluador**: recorre el árbol con un entorno de variables.
- **Compilador a bytecode**: el árbol se convierte en una lista plana de instrucciones.
- **Máquina virtual**: un ciclo que las ejecuta sobre una pila. Suele ser varias veces más rápida que recorrer el árbol.

Una máquina virtual mínima cabe en una pantalla:

```rust
#[derive(Clone, Copy)]
enum Op {
    Num(f64),
    Sumar,
    Mult,
    Duplicar,
}

#[derive(Debug)]
struct PilaVacia;

fn ejecutar(programa: &[Op]) -> Result<f64, PilaVacia> {
    let mut pila: Vec<f64> = Vec::with_capacity(16);
    let sacar = |p: &mut Vec<f64>| p.pop().ok_or(PilaVacia);
    for op in programa {
        let r = match *op {
            Op::Num(n) => n,
            Op::Sumar => sacar(&mut pila)? + sacar(&mut pila)?,
            Op::Mult => sacar(&mut pila)? * sacar(&mut pila)?,
            Op::Duplicar => *pila.last().ok_or(PilaVacia)?,
        };
        pila.push(r);
    }
    sacar(&mut pila)
}

fn main() {
    use Op::*;
    // (2 + 3) al cuadrado
    println!("{:?}", ejecutar(&[Num(2.0), Num(3.0), Sumar, Duplicar, Mult]));
    println!("{:?}", ejecutar(&[Sumar]));
}
```
```salida
Ok(25.0)
Err(PilaVacia)
```

### Hazlo crecer
- Variables, `si`, `mientras` y funciones con sus propios marcos.
- Errores que subrayen el código fuente, como los de Rust. Mira el crate `ariadne`.
- Un modo interactivo (REPL) con `rustyline`.
- `cargo fuzz` sobre el analizador: nunca debe entrar en panic, sin importar el texto.
- El libro *Crafting Interpreters* es gratis y se traduce muy bien a Rust.

::: reto Escribe `calcular`: evalúa expresiones con `+ - * /`, paréntesis, precedencia y signo negativo. Devuelve `None` ante cualquier error de sintaxis.
```rust inicio
pub fn calcular(texto: &str) -> Option<f64> {
    todo!()
}
```
```rust solucion
struct Lector<'a> {
    s: &'a [u8],
    i: usize,
}

impl Lector<'_> {
    fn ver(&mut self) -> Option<u8> {
        while self.s.get(self.i) == Some(&b' ') {
            self.i += 1;
        }
        self.s.get(self.i).copied()
    }

    // suma := producto (('+' | '-') producto)*
    fn suma(&mut self) -> Option<f64> {
        let mut v = self.producto()?;
        while let Some(op @ (b'+' | b'-')) = self.ver() {
            self.i += 1;
            let d = self.producto()?;
            v = if op == b'+' { v + d } else { v - d };
        }
        Some(v)
    }

    // producto := atomo (('*' | '/') atomo)*
    fn producto(&mut self) -> Option<f64> {
        let mut v = self.atomo()?;
        while let Some(op @ (b'*' | b'/')) = self.ver() {
            self.i += 1;
            let d = self.atomo()?;
            v = if op == b'*' { v * d } else { v / d };
        }
        Some(v)
    }

    // atomo := '-' atomo | '(' suma ')' | número
    fn atomo(&mut self) -> Option<f64> {
        match self.ver()? {
            b'-' => {
                self.i += 1;
                Some(-self.atomo()?)
            }
            b'(' => {
                self.i += 1;
                let v = self.suma()?;
                (self.ver()? == b')').then(|| self.i += 1)?;
                Some(v)
            }
            _ => {
                let resto = &self.s[self.i..];
                let n = resto.iter().take_while(|c| c.is_ascii_digit() || **c == b'.').count();
                self.i += n;
                std::str::from_utf8(&resto[..n]).ok()?.parse().ok()
            }
        }
    }
}

pub fn calcular(texto: &str) -> Option<f64> {
    let mut l = Lector { s: texto.as_bytes(), i: 0 };
    let v = l.suma()?;
    l.ver().is_none().then_some(v) // no debe sobrar nada
}
```
```rust pruebas
#[test]
fn precedencia() {
    assert_eq!(calcular("2 + 3 * 4"), Some(14.0));
    assert_eq!(calcular("(2 + 3) * 4"), Some(20.0));
    assert_eq!(calcular("10 - 4 - 3"), Some(3.0));
    assert_eq!(calcular("-(1.5 + 0.5) * -2"), Some(4.0));
}

#[test]
fn errores() {
    for malo in ["", "2 +", "(1", "1 2", "a", "1..2", "2)", "ñ"] {
        assert_eq!(calcular(malo), None, "{malo:?}");
    }
}
```
? Usa *descenso recursivo*: una función por nivel. `suma` llama a `producto`, que llama a `atomo`.
? `atomo` reconoce un número, un signo menos o un paréntesis, y dentro del paréntesis vuelve a llamar a `suma`.
? Al final revisa que no sobre texto. Si no, `"1 2"` daría 1.
:::

## proyecto-servidor | Servidor web desde cero | 60
Antes de usar un framework, construye uno pequeño. Primero con hilos y después con async, para sentir la diferencia.

```rust nocorre
use std::io::{BufRead, BufReader, Write};
use std::net::{TcpListener, TcpStream};
use std::sync::{mpsc, Arc, Mutex};
use std::{thread, time::Duration};

fn atender(mut c: TcpStream) -> std::io::Result<()> {
    c.set_read_timeout(Some(Duration::from_secs(5)))?; // un cliente lento no nos detiene
    let mut linea = String::new();
    BufReader::new(&c).read_line(&mut linea)?;
    let (estado, cuerpo) = match linea.split(' ').nth(1) {
        Some("/") => ("200 OK", "Hola desde Rust\n"),
        _ => ("404 Not Found", "No existe\n"),
    };
    write!(c, "HTTP/1.1 {estado}\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{cuerpo}", cuerpo.len())
}

fn main() -> std::io::Result<()> {
    let (tx, rx) = mpsc::sync_channel::<TcpStream>(64); // con límite
    let rx = Arc::new(Mutex::new(rx));
    for _ in 0..4 {
        let rx = Arc::clone(&rx);
        thread::spawn(move || loop {
            // La guardia se suelta al terminar esta línea, antes de atender.
            let Ok(c) = rx.lock().unwrap().recv() else { break };
            if let Err(e) = atender(c) {
                eprintln!("{e}");
            }
        });
    }
    for c in TcpListener::bind("127.0.0.1:8080")?.incoming() {
        tx.send(c?).unwrap();
    }
    Ok(())
}
```

### Etapas
- **1.** Corre lo de arriba y visita `http://127.0.0.1:8080`.
- **2.** Analiza la petición completa: método, ruta, cabeceras y cuerpo, con límites de tamaño.
- **3.** Un enrutador: `ruta("GET", "/usuarios/{id}", manejador)`.
- **4.** Apagado ordenado: deja de aceptar, termina lo pendiente y sale.
- **5.** Reescríbelo con Tokio y compara ambos con `oha` o `wrk` a 10 000 conexiones.
- **6.** Pásalo a `axum`, el framework más usado, con `sqlx` para la base de datos, `tracing` para los registros y `tower` para límites de tiempo.

Lo que hace que un servicio esté listo de verdad: pruebas que levantan el servidor en el puerto 0, límites en todo lo que llega de afuera, métricas y una imagen de contenedor pequeña con un binario estático (`x86_64-unknown-linux-musl`).

::: reto Escribe `enrutar`: compara una ruta con un patrón como `/usuarios/{id}/fotos/{n}` y devuelve los valores capturados en orden, o `None` si no coincide.
```rust inicio
pub fn enrutar<'r>(patron: &str, ruta: &'r str) -> Option<Vec<&'r str>> {
    todo!()
}
```
```rust solucion
pub fn enrutar<'r>(patron: &str, ruta: &'r str) -> Option<Vec<&'r str>> {
    let mut p = patron.split('/');
    let mut r = ruta.split('/');
    let mut valores = Vec::new();
    loop {
        match (p.next(), r.next()) {
            (None, None) => return Some(valores),
            (Some(a), Some(b)) if a.starts_with('{') && a.ends_with('}') => {
                if b.is_empty() {
                    return None;
                }
                valores.push(b);
            }
            (Some(a), Some(b)) if a == b => {}
            _ => return None,
        }
    }
}
```
```rust pruebas
#[test]
fn captura() {
    assert_eq!(enrutar("/usuarios/{id}/fotos/{n}", "/usuarios/7/fotos/2"), Some(vec!["7", "2"]));
    assert_eq!(enrutar("/", "/"), Some(vec![]));
}

#[test]
fn no_coincide() {
    assert_eq!(enrutar("/usuarios/{id}", "/usuarios"), None);
    assert_eq!(enrutar("/usuarios/{id}", "/usuarios/"), None);
    assert_eq!(enrutar("/usuarios/{id}", "/usuarios/7/x"), None);
    assert_eq!(enrutar("/a", "/b"), None);
}
```
? Separa ambos textos por `/` y recórrelos a la par.
? `zip` se detiene en el más corto y oculta que sobran partes. Haz `match (p.next(), r.next())` para verlo.
:::

## seguir | Seguir hasta el fondo | 20
Llegaste. Lo que queda no se aprende leyendo, se aprende construyendo y leyendo código de otros.

### Contribuye
El camino más rápido para mejorar es que alguien revise tu código. [This Week in Rust](https://this-week-in-rust.org) publica cada semana tareas para quien empieza. Las de `clippy` son muy buenas: aprendes el compilador por dentro escribiendo reglas pequeñas.

### Lee código excelente
- **ripgrep**: una aplicación de terminal impecable y rapidísima.
- **tokio**: el módulo `sync` está lleno de comentarios sobre orden de memoria.
- **hashbrown**: la tabla hash de la librería estándar, con SIMD y `unsafe` muy bien documentado.
- **serde**: diseño de traits en su máxima expresión.
- **axum**: cómo lograr una interfaz simple con tipos complejos.

### Libros y recursos
- [The Rust Reference](https://doc.rust-lang.org/reference/): las reglas exactas del lenguaje.
- [The Rustonomicon](https://doc.rust-lang.org/nomicon/): el libro oficial de `unsafe`.
- [Rust Atomics and Locks](https://marabos.nl/atomics/): concurrencia de bajo nivel, gratis en línea.
- *Rust for Rustaceans*, de Jon Gjengset: el paso de intermedio a avanzado. Su canal de YouTube escribe librerías completas en vivo.
- [Rust Performance Book](https://nnethercote.github.io/perf-book/): técnicas de optimización probadas en el propio compilador.

### Elige un rumbo
- **Servicios web**: axum, sqlx, tracing, OpenTelemetry.
- **Sistemas embebidos**: embassy, probe-rs, RTIC.
- **Juegos y gráficos**: Bevy, wgpu.
- **WebAssembly**: wasm-bindgen, Leptos, el modelo de componentes.
- **Datos**: Arrow, DataFusion, Polars.
- **El compilador**: la [guía de desarrollo de rustc](https://rustc-dev-guide.rust-lang.org) está abierta a todos.

> Si puedes explicarle a otra persona por qué `&mut T` es invariante, o por qué soltar un futuro lo cancela, ya sabes más que la mayoría de quienes usan Rust a diario.

::: quiz Encuentras un bloque `unsafe` sin comentario `// SAFETY:` en un crate del que dependes. ¿Qué es lo más útil?
- [ ] Dejar de usar Rust
- [x] Leerlo, probarlo con Miri y abrir un issue o un PR que documente o corrija la condición
- [ ] Copiar el crate a tu proyecto
> Así se construye la confianza en el ecosistema, y es una primera contribución excelente.
:::
