//! `carcaj volumes`: mounted disks, USB media and network shares.

use std::error::Error;

use carcaj_core::Carcaj;

pub(crate) fn run(core: &Carcaj) -> Result<(), Box<dyn Error>> {
    let Some(media) = core.media() else {
        return Err("el soporte de volúmenes no está compilado (feature media)".into());
    };
    let volumes = media.list()?;

    if volumes.is_empty() {
        println!("no se detectaron volúmenes montados");
    }
    for volume in volumes {
        println!(
            "{}\t{}\t{}\t{}\t{} libres de {}\t{}{}",
            volume.id().as_str(),
            volume.kind().as_str(),
            volume.mount_point().display(),
            volume.label().unwrap_or("sin etiqueta"),
            human_bytes(volume.available_bytes()),
            human_bytes(volume.total_bytes()),
            volume.file_system().unwrap_or("fs desconocido"),
            if volume.read_only() {
                " · solo lectura"
            } else {
                ""
            },
        );
    }

    Ok(())
}

/// Formats bytes with one decimal in the largest binary unit.
fn human_bytes(bytes: u64) -> String {
    const UNITS: [&str; 5] = ["B", "KiB", "MiB", "GiB", "TiB"];

    if bytes < 1024 {
        return format!("{bytes} B");
    }

    let mut unit = 1;
    while unit + 1 < UNITS.len() && bytes >= 1_u64 << (10 * (unit + 1)) {
        unit += 1;
    }
    let divisor = 1_u64 << (10 * unit);
    let whole = bytes / divisor;
    let tenth = (bytes % divisor) * 10 / divisor;

    format!("{whole}.{tenth} {}", UNITS[unit])
}

#[cfg(test)]
mod tests {
    use super::human_bytes;

    #[test]
    fn formats_binary_units() {
        assert_eq!(human_bytes(0), "0 B");
        assert_eq!(human_bytes(1023), "1023 B");
        assert_eq!(human_bytes(1024), "1.0 KiB");
        assert_eq!(human_bytes(1536), "1.5 KiB");
        assert_eq!(human_bytes(1024 * 1024 * 1024), "1.0 GiB");
    }
}
