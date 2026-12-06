//! Volume discovery use case.

use std::fmt;
use std::sync::Arc;

use carcaj_domain::{DomainError, Volume, VolumeProvider};

/// Exposes mounted volumes to shells without leaking platform APIs.
#[derive(Clone)]
pub struct MediaService {
    provider: Arc<dyn VolumeProvider>,
}

impl fmt::Debug for MediaService {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter
            .debug_struct("MediaService")
            .finish_non_exhaustive()
    }
}

impl MediaService {
    /// Builds the service from the volume port.
    #[must_use]
    pub fn new(provider: Arc<dyn VolumeProvider>) -> Self {
        Self { provider }
    }

    /// Lists the volumes mounted right now.
    ///
    /// # Errors
    ///
    /// Returns [`DomainError::Platform`] when the platform query fails.
    pub fn list(&self) -> Result<Vec<Volume>, DomainError> {
        self.provider.list()
    }
}

#[cfg(test)]
mod tests {
    use std::path::PathBuf;

    use carcaj_domain::{VolumeId, VolumeKind};

    use super::*;

    struct FakeProvider;

    impl VolumeProvider for FakeProvider {
        fn list(&self) -> Result<Vec<Volume>, DomainError> {
            Ok(vec![
                Volume::new(
                    VolumeId::new("v1").unwrap(),
                    Some("USB".to_owned()),
                    PathBuf::from("/media/usb"),
                    VolumeKind::Removable,
                    false,
                    100,
                    50,
                    Some("exfat".to_owned()),
                )
                .unwrap(),
            ])
        }
    }

    #[test]
    fn lists_volumes_through_the_port() {
        let service = MediaService::new(Arc::new(FakeProvider));
        let volumes = service.list().unwrap();

        assert_eq!(volumes.len(), 1);
        assert_eq!(volumes[0].label(), Some("USB"));
    }
}
