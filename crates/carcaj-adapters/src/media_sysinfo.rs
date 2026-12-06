//! Volume discovery through [`sysinfo`].

use std::collections::BTreeSet;

use carcaj_domain::{DomainError, Volume, VolumeId, VolumeKind, VolumeProvider};
use sysinfo::Disks;

/// Cross-platform volume provider backed by `sysinfo`.
#[derive(Debug, Default, Clone, Copy)]
pub struct SysinfoVolumeProvider;

impl VolumeProvider for SysinfoVolumeProvider {
    fn list(&self) -> Result<Vec<Volume>, DomainError> {
        let disks = Disks::new_with_refreshed_list();
        let mut seen = BTreeSet::new();
        let mut volumes = Vec::new();

        for disk in &disks {
            let mount_point = disk.mount_point();
            let id = format!("mount:{}", mount_point.display());
            if !seen.insert(id.clone()) {
                continue;
            }

            let label = mount_point
                .file_name()
                .map(|name| name.to_string_lossy().into_owned())
                .filter(|name| !name.is_empty());
            let file_system = disk.file_system().to_string_lossy().into_owned();

            // A malformed entry (empty mount point) is skipped instead of
            // discarding every other mounted volume.
            let Ok(volume) = Volume::new(
                VolumeId::new(id)?,
                label,
                mount_point.to_path_buf(),
                volume_kind(disk.is_removable(), &file_system),
                disk.is_read_only(),
                disk.total_space(),
                disk.available_space(),
                (!file_system.is_empty()).then_some(file_system),
            ) else {
                continue;
            };
            volumes.push(volume);
        }

        Ok(volumes)
    }
}

fn volume_kind(removable: bool, file_system: &str) -> VolumeKind {
    const NETWORK: [&str; 9] = [
        "cifs",
        "smb",
        "nfs",
        "afs",
        "sshfs",
        "fuse.sshfs",
        "fuse.rclone",
        "davfs",
        "9p",
    ];
    let file_system = file_system.to_ascii_lowercase();

    if NETWORK.iter().any(|name| file_system.starts_with(name)) {
        return VolumeKind::Network;
    }
    if file_system.starts_with("iso9660") || file_system.starts_with("udf") {
        return VolumeKind::Optical;
    }
    if removable {
        VolumeKind::Removable
    } else {
        VolumeKind::Fixed
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    #[ignore = "reads real mounted volumes; run with --ignored"]
    fn lists_volumes_with_mount_points() {
        let volumes = SysinfoVolumeProvider.list().unwrap();

        assert!(
            volumes
                .iter()
                .all(|volume| !volume.mount_point().as_os_str().is_empty())
        );
    }

    #[test]
    fn classifies_file_systems() {
        assert_eq!(volume_kind(false, "cifs"), VolumeKind::Network);
        assert_eq!(volume_kind(false, "nfs4"), VolumeKind::Network);
        assert_eq!(volume_kind(false, "iso9660"), VolumeKind::Optical);
        assert_eq!(volume_kind(true, "exfat"), VolumeKind::Removable);
        assert_eq!(volume_kind(false, "ext4"), VolumeKind::Fixed);
    }
}
