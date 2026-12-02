# Changelog

All notable changes to TapeX are documented in this file.

## [0.2.0]

### Added

- Support for Amstrad CPC tape blocks in TZX/CDT images, including partial semantic decoding of file headers.
- Semantic decoding of MSX binary blocks, including loading, ending and execution addresses.
- Semantic recognition of MSX RSC files.
- ZX Spectrum checksum validation for both header and data blocks, including detection of invalid checksums.
- Public `isDataBlock(block)` method to identify physical data blocks independently of their semantic interpretation.
- Support for custom data viewers in TapeX Viewers, allowing applications to replace the built-in hexadecimal viewer.
- Optional cleanup callbacks for custom data viewers, invoked when blocks are re-rendered or the viewer instance is destroyed.

### Changed

- Refactored CAS, TAP and TZX physical block readers and semantic decoders to improve separation of responsibilities.
- Unified decoded semantic metadata under the `semantic-` property prefix.
- Simplified semantic metadata rendering in TapeX Viewers.
- Improved visual distinction of tape headers using gradient backgrounds in TapeX Viewers.
- Updated the TapeX Viewers API to accept an optional custom data viewer.
- Updated documentation to describe semantic decoding and the extended viewer API.

### Fixed

- Fixed an incorrect CSS path in the TapeX Viewers demo that prevented styles from loading correctly.

### Removed

- Removed the `setPreviewSize()` method from TapeX Viewers.

## [0.1.0]

- Initial public release.
- Support for MSX CAS, ZX Spectrum TAP and TZX/TSX tape images.
- Common block-based representation preserving format-specific information.
- Semantic recognition of MSX and ZX Spectrum file headers.
- TapeX Viewers extension for HTML visualisation of tape blocks.
- Browser-based demonstration with local file loading.
