//! Links the Windows Restart Manager used by `DuckDB`.

fn main() {
    // DuckDB uses the Windows Restart Manager for file locking, but its
    // bundled build does not link the import library on MSVC.
    if std::env::var("CARGO_CFG_TARGET_OS").as_deref() == Ok("windows") {
        println!("cargo:rustc-link-lib=Rstrtmgr");
    }
}
