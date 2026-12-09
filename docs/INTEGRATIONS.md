# INTEGRATIONS · Roadmap técnico

- **Estado:** propuesta consolidada (2026-12-06), actualizada 2026-12-07.
- **Implementado hasta ahora:** detección de volúmenes (`media`), selector de
  volumen en la UI, federación de fuentes locales como vistas SQL, conector
  SQLite (rusqlite + appender), extensiones `json`/`parquet` estáticas,
  cancelación de consultas, servidor MCP (`carcaj mcp`) e IA local con Ollama.
  El resto son diseños.

## 1. Principios

1. **DuckDB es la puerta a los datos**: scanners y `ATTACH` antes que drivers nativos. Un driver propio solo cuando DuckDB no cubra la fuente o no exponga lo necesario.
2. **El sistema operativo monta; Carcaj lee.** Nunca montamos, expulsamos ni pedimos elevación.
3. **Los secretos viven en el llavero del SO.** SQLite guarda referencias (`secret_id`), nunca material.
4. **Extensiones DuckDB firmadas, fijadas y offline.** Sin `INSTALL` en runtime, sin autoload.
5. **El dominio no conoce SO, motores ni credenciales.** Todo entra por puertos y features.
6. **Cada adaptador nuevo entra con contract tests** y un feature de Cargo.

## 2. Mapa de dependencias

```text
SecretStore ──┬──► SSH/SFTP ──► túneles para bases de datos
              ├──► SMB / Windows Server
              ├──► bases de datos ──► extensiones DuckDB
              └──► SQL Server

VolumeProvider ──► selector de ubicación de fuentes (USB, discos, red)

Extensiones DuckDB ──► Postgres, MySQL, SQLite, S3, Iceberg, Delta

CI multiplataforma ──► empaquetado y release
```

## 3. Tracks

| Track | Primer corte | Bloqueado por | ADR |
| --- | --- | --- | --- |
| Medios y volúmenes | Detección + selector (hecho) | File picker, watchers | 0005 |
| Secretos | Puerto + keyring + migración v2 | extensión de SQLite | 0006 |
| Bases de datos | SQLite local por `ATTACH` | extensiones DuckDB | 0007, 0008 |
| SSH / SFTP | SFTP a caché local | secretos | 0009 |
| SMB / Windows Server | UNC + Credential Manager | secretos, CI Windows | 0010 |
| Extensiones DuckDB | Manifest + parquet/json estáticos | supply chain | 0011 |
| CI / empaquetado | Matriz core + MSRV | runners | 0012 |

## 4. Medios y volúmenes

- `Volume { id, label, mount_point, kind, read_only, total_bytes, available_bytes, file_system }` en dominio, con `VolumeProvider` implementado por `sysinfo` (`media_sysinfo.rs`).
- `SourceKind::LocalFile` sigue sirviendo para archivos y carpetas; un volumen **no** es un `SourceKind`. Para recordar dónde vive una fuente: `SourcePlacement { source_id, volume_id, relative_path }` (migración v2).
- Primera fase hecha: detección por polling y selector en el formulario. Siguiente: `notify` para cambios, udisks2 en Linux, `/Volumes` en macOS, unidades/UNC en Windows, picker Tauri con permisos mínimos y manejo de desconexión (marcar offline, nunca borrar).
- Nunca seguir symlinks al escanear; validar que la ruta relativa no escapa del volumen.
- Crates: `sysinfo` (hecho), `notify`, `zbus` (solo Linux), `dunce` (Windows).

## 5. Secretos

- `SecretId(Uuid)` + `SecretRef` en dominio; `SecretValue` con `Debug` redactado y `zeroize`.
- Puerto `SecretStore { put, get, delete, probe }` en aplicación; `SecretService` para rotación y borrado diferido.
- `keyring` **4.2** (MSRV 1.88) con backends nativos: Secret Service en Linux, Credential Manager en Windows, Keychain en macOS. En headless sin llavero: error explícito, nunca fallback en claro.
- SQLite: `sources.secret_id` + cola `secret_gc(secret_id, attempts, next_attempt_at)`. Borrado fuera de la transacción del catálogo.
- DuckDB no tiene API C de secretos en 1.4.5: se inyectan con SQL (`CREATE SECRET`), en buffer efímero, sin logs, con `DROP SECRET` al detach. Bloquear `duckdb_secrets()` en la guarda de consultas.
- Superficie Tauri: `has_secret` y estado del backend; **nunca** un comando que devuelva el valor.

## 6. Bases de datos

- `ConnectionProfile { source_id, connector: ConnectorId, host, port, database, username, tls, secret_id, options }` en dominio. Añadir motor = nuevo `ConnectorId`, sin tocar el dominio.
- Puertos en aplicación: `SourceConnector`, `MetadataReader`, `FederationEngine`, `SecretStore`.
- Adaptadores: `federation_duckdb` (ATTACH read-only, vistas, DETACH), `source_postgres`, `source_mysql`, `source_sqlite`, `source_mssql` (decisión pendiente), `connection_sqlite` (perfiles), `secret_keyring`.
- Introspección vía `information_schema` tras el `ATTACH`; TLS `VerifyFull` por defecto.
- Primera fase **hecha** para SQLite local: `federation_sqlite` abre la base en
  solo lectura con `rusqlite` y copia cada tabla a un esquema DuckDB con el
  nombre de la fuente (appender, carga perezosa, tope de 1M filas por tabla).
  No se usa `ATTACH`/`sqlite_scanner` porque no está bundleado.
- Postgres/MySQL siguen pendientes: perfil → secreto → driver/ATTACH → metadatos
  → vista → consulta Arrow.
- Concurrencia: una conexión DuckDB serializada, con `InterruptHandle` ya
  expuesto para cancelar consultas. Deadline y worker dedicado pendientes.

## 7. SSH / SFTP

- `russh` + `russh-sftp` detrás de un puerto; alternativa `ssh2` si russh no cumple MSRV o estabilidad.
- Verificación **estricta** de host key contra `known_hosts`; primera conexión: mostrar SHA-256 y exigir confirmación explícita. Nunca accept-all.
- Preferir agente SSH; password/passphrase al llavero.
- DuckDB no lee SFTP. Primer corte: caché local con TTL y cuota (`~/.cache/carcaj/sftp/`, 0700, LRU, 10 GiB, escritura `.part` + rename). Descartado por ahora VFS propio (requiere C++/unsafe) y sshfs (FUSE/macFUSE/WinFsp).
- Túneles: `direct-tcpip` en `127.0.0.1:0` y `ATTACH` a localhost. Los errores del motor se redactan.

## 8. SMB / Windows Server

- Rutas UNC en Windows nativo (`\\server\share`, `\\?\UNC\…`): cero código, Kerberos/ACL del usuario. En Linux/macOS: montaje del SO (cifs/gvfs/mount_smbfs).
- Cliente SMB embebido solo para descubrimiento: DuckDB no puede leer de su VFS.
- Credenciales: Credential Manager / llavero; en dominio, preferir la sesión del usuario a guardar la contraseña.
- SQL Server: spike comparando extensión community `mssql` (encaja con DuckDB) frente a `tiberius` (control, sin pushdown) u ODBC (descartado por empaquetado).
- WinRM/PowerShell fuera de alcance: es administración remota, no un puerto de datos.

## 9. Extensiones DuckDB

- Con `bundled`, solo entra `core_functions`. `parquet` y `json` ya se activan
  estáticamente por las features del crate `duckdb` (`parquet`, `json`).
- Las extensiones oficiales (httpfs, postgres_scanner, mysql_scanner, sqlite_scanner, iceberg, delta, aws) se empaquetan como binarios firmados, fijados por versión, build id y SHA-256 en `extensions/duckdb-extensions.lock`.
- Carga: `extension_directory` dentro del bundle + `LOAD nombre`; `allow_unsigned_extensions` siempre false; `allow_community_extensions=false` salvo decisión MSSQL.
- Origen: `https://extensions.duckdb.org/v1.4.5/<platform>/<ext>.duckdb_extension.gz`. CI descarga, verifica hash y cachea.
- Sets por feature (`duckdb-httpfs`, `duckdb-postgres`, …). La app de escritorio incluye httpfs por defecto; los conectores extra por edición.
- Riesgo: la ABI C++ exige la versión exacta de DuckDB; cualquier subida de DuckDB actualiza el manifest.
- Tamaño: conjunto completo ≈117 MB comprimido. Decidir qué va en el instalador base.

## 10. CI y empaquetado

- Matriz core: Ubuntu bloqueante; macOS (Apple Silicon) y Windows MSVC bloqueantes en `main`/tags e informativos en PR al principio.
- Job MSRV (1.89) separado de stable. `sccache` + `rust-cache` con guardado solo en `main`.
- Shell Tauri en workflows de release: Linux (webkit2gtk), macOS (Xcode), Windows (WebView2), instaladores deb/rpm/AppImage, dmg, NSIS. `bundle.active` pasa a `true` al primer release.
- Tests que requieren SO real (`#[ignore]`): unidades/UNC en Windows, `/Volumes` en macOS, loop device en Linux.
- Firma/notarización solo con environments protegidos.

## 11. Orden recomendado

1. **M1 · Cerrar medios**: build del corte actual, picker, watchers y desconexión segura.
2. **M2 · Secretos**: puerto + keyring + migración v2 + DTO `has_secret`.
3. **M3 · Extensiones**: `parquet`/`json` estáticos (hecho); manifest y httpfs empaquetado pendientes.
4. **M4 · Primera base de datos**: SQLite local de punta a punta con Arrow (hecho con
   `rusqlite` + appender en `federation_sqlite`, sin `ATTACH`).
5. **M5 · Postgres/MySQL**: perfil, TLS, formulario y test de conexión.
6. **M6 · SSH/SFTP** y túneles.
7. **M7 · SMB/Windows Server y SQL Server**.
8. **M8 · Release multiplataforma** con instaladores firmados.

## 12. Estado de la federación (implementado)

```text
fuente local (CSV/JSON/Parquet/TXT) ──► vista SQL con el nombre de la fuente
fuente SQLite (.db/.sqlite) ──────────► esquema "fuente" con una tabla por tabla
consulta ────────────────────────────► DuckDB ──► Arrow IPC ──► UI/CLI/MCP
```

- El adaptador DuckDB expone las fuentes antes de cada consulta
  (`crates/carcaj-adapters/src/federation.rs`).
- SQLite se copia con appender, en solo lectura, con carga perezosa y tope de
  1M filas por tabla (`federation_sqlite.rs`).
- Las ubicaciones remotas se omiten hasta que existan sus conectores; una
  fuente rota no rompe las demás consultas.
- La CLI y el servidor MCP consumen el mismo core (`carcaj mcp`).

## 12. Riesgos transversales

- Llavero no disponible en Linux headless.
- Extensiones DuckDB atadas a la versión exacta del motor y a su ABI.
- Latencia de red y antivirus sobre SMB; inotify con límites.
- Fuga de secretos por SQL del motor o `EXPLAIN`; redacción en logs y DTOs.
- Caché de datos remotos en reposo.
- Runners macOS Intel en retirada y límites de caché de CI.
