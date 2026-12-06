//! Headless Carcaj shell.
//!
//! Proves that the core runs without Tauri or React. Deliberately tiny: the
//! foundation exposes a `doctor` command plus help and version flags.

use std::process::ExitCode;

use carcaj_core::Carcaj;

const HELP: &str = "\
carcaj · análisis de datos local, multi-fuente y veloz

USO:
    carcaj [COMANDO]

COMANDOS:
    doctor      Comprueba que el core arranca y muestra su estado
    help        Muestra esta ayuda

OPCIONES:
    -h, --help       Muestra esta ayuda
    -V, --version    Muestra la versión
";

fn main() -> ExitCode {
    let args: Vec<String> = std::env::args().skip(1).collect();

    match args.first().map(String::as_str) {
        None | Some("doctor") => doctor(),
        Some("help" | "--help" | "-h") => {
            print!("{HELP}");
            ExitCode::SUCCESS
        }
        Some("--version" | "-V") => {
            let version = Carcaj::VERSION;
            println!("carcaj {version}");
            ExitCode::SUCCESS
        }
        Some(unknown) => {
            eprintln!("carcaj: comando desconocido `{unknown}`\n");
            print!("{HELP}");
            ExitCode::FAILURE
        }
    }
}

fn doctor() -> ExitCode {
    let core = Carcaj::in_memory();

    match core.catalog().list() {
        Ok(sources) => {
            let version = Carcaj::VERSION;
            let flavor = Carcaj::flavor();
            let source_count = sources.len();
            println!("carcaj {version}");
            println!("architecture: clean / ports and adapters");
            println!("flavor: {flavor}");
            println!("core: ok");
            println!("sources: {source_count}");
            ExitCode::SUCCESS
        }
        Err(error) => {
            eprintln!("carcaj: {error}");
            ExitCode::FAILURE
        }
    }
}
