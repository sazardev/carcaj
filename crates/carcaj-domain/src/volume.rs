//! Mounted storage volumes: fixed disks, removable media and network shares.

use std::fmt;
use std::path::{Path, PathBuf};

use crate::error::DomainError;

/// Identifier of a mounted volume.
///
/// Adapters derive it from the best identity the platform exposes (UUID,
/// serial or, as a fallback, the mount point). Callers must treat it as
/// opaque.
#[derive(Debug, Clone, PartialEq, Eq, Hash, PartialOrd, Ord)]
pub struct VolumeId(String);

impl VolumeId {
    /// Builds an identifier, rejecting blank values.
    ///
    /// # Errors
    ///
    /// Returns [`DomainError::InvalidVolume`] when the value is blank.
    pub fn new(value: impl Into<String>) -> Result<Self, DomainError> {
        let value = value.into().trim().to_owned();

        if value.is_empty() {
            return Err(DomainError::InvalidVolume {
                reason: "volume id must not be blank",
            });
        }

        Ok(Self(value))
    }

    /// Returns the identifier as text.
    #[must_use]
    pub fn as_str(&self) -> &str {
        &self.0
    }
}

impl fmt::Display for VolumeId {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        self.0.fmt(formatter)
    }
}

/// Physical family of a volume.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum VolumeKind {
    /// Internal disk or partition.
    Fixed,
    /// USB stick, external drive or memory card.
    Removable,
    /// SMB, NFS or SSHFS mount.
    Network,
    /// CD/DVD or similar.
    Optical,
    /// The platform did not report a family.
    Unknown,
}

impl VolumeKind {
    /// Stable lowercase label used by IPC and storage.
    #[must_use]
    pub const fn as_str(self) -> &'static str {
        match self {
            Self::Fixed => "fixed",
            Self::Removable => "removable",
            Self::Network => "network",
            Self::Optical => "optical",
            Self::Unknown => "unknown",
        }
    }
}

/// A mounted storage volume that sources can live on.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Volume {
    id: VolumeId,
    label: Option<String>,
    mount_point: PathBuf,
    kind: VolumeKind,
    read_only: bool,
    total_bytes: u64,
    available_bytes: u64,
    file_system: Option<String>,
}

fn clean(value: Option<String>) -> Option<String> {
    value
        .map(|text| text.trim().to_owned())
        .filter(|text| !text.is_empty())
}

impl Volume {
    /// Describes a mounted volume.
    ///
    /// # Errors
    ///
    /// Returns [`DomainError::InvalidVolume`] when the mount point is empty.
    #[allow(clippy::too_many_arguments)] // Plain data constructor; a builder would add noise.
    pub fn new(
        id: VolumeId,
        label: Option<String>,
        mount_point: PathBuf,
        kind: VolumeKind,
        read_only: bool,
        total_bytes: u64,
        available_bytes: u64,
        file_system: Option<String>,
    ) -> Result<Self, DomainError> {
        if mount_point.as_os_str().is_empty() {
            return Err(DomainError::InvalidVolume {
                reason: "mount point must not be empty",
            });
        }

        Ok(Self {
            id,
            label: clean(label),
            mount_point,
            kind,
            read_only,
            total_bytes,
            available_bytes,
            file_system: clean(file_system),
        })
    }

    /// Returns the opaque identifier.
    #[must_use]
    pub const fn id(&self) -> &VolumeId {
        &self.id
    }

    /// Returns the human readable label, when the platform exposes one.
    #[must_use]
    pub fn label(&self) -> Option<&str> {
        self.label.as_deref()
    }

    /// Returns where the volume is mounted.
    #[must_use]
    pub fn mount_point(&self) -> &Path {
        &self.mount_point
    }

    /// Returns the volume family.
    #[must_use]
    pub const fn kind(&self) -> VolumeKind {
        self.kind
    }

    /// Returns whether the volume is mounted read-only.
    #[must_use]
    pub const fn read_only(&self) -> bool {
        self.read_only
    }

    /// Returns the total capacity in bytes.
    #[must_use]
    pub const fn total_bytes(&self) -> u64 {
        self.total_bytes
    }

    /// Returns the free space in bytes.
    #[must_use]
    pub const fn available_bytes(&self) -> u64 {
        self.available_bytes
    }

    /// Returns the filesystem name, when known.
    #[must_use]
    pub fn file_system(&self) -> Option<&str> {
        self.file_system.as_deref()
    }
}

/// Port for discovering mounted volumes.
///
/// The operating system mounts and ejects media; Carcaj only reads the
/// resulting mount points.
pub trait VolumeProvider: Send + Sync {
    /// Lists the volumes mounted right now.
    ///
    /// # Errors
    ///
    /// Returns [`DomainError::Platform`] when the platform query fails.
    fn list(&self) -> Result<Vec<Volume>, DomainError>;
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rejects_blank_identifiers() {
        assert!(VolumeId::new("   ").is_err());
        assert_eq!(VolumeId::new(" usb ").unwrap().as_str(), "usb");
    }

    #[test]
    fn rejects_empty_mount_points() {
        let result = Volume::new(
            VolumeId::new("v1").unwrap(),
            None,
            PathBuf::new(),
            VolumeKind::Fixed,
            false,
            0,
            0,
            None,
        );

        assert!(result.is_err());
    }

    #[test]
    fn trims_optional_labels() {
        let volume = Volume::new(
            VolumeId::new("v1").unwrap(),
            Some("  USB  ".to_owned()),
            PathBuf::from("/media/usb"),
            VolumeKind::Removable,
            true,
            100,
            40,
            Some("  exfat ".to_owned()),
        )
        .unwrap();

        assert_eq!(volume.label(), Some("USB"));
        assert_eq!(volume.file_system(), Some("exfat"));
        assert_eq!(volume.kind(), VolumeKind::Removable);
        assert!(volume.read_only());
        assert_eq!(volume.available_bytes(), 40);
    }

    #[test]
    fn kind_labels_are_stable() {
        assert_eq!(VolumeKind::Fixed.as_str(), "fixed");
        assert_eq!(VolumeKind::Removable.as_str(), "removable");
        assert_eq!(VolumeKind::Network.as_str(), "network");
        assert_eq!(VolumeKind::Optical.as_str(), "optical");
        assert_eq!(VolumeKind::Unknown.as_str(), "unknown");
    }
}
