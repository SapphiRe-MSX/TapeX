# TapeX

TapeX is a lightweight JavaScript library for reading and analysing retro-computer tape image files directly in the browser. It's written in vanilla JavaScript and has no external dependencies.

It currently supports CAS, TAP and TZX files, providing a common block-based representation while preserving format-specific information. TapeX can also identify and decode semantic information stored in tape blocks, including MSX, ZX Spectrum and Amstrad CPC headers.

An optional visual extension, **TapeX Viewers**, provides ready-to-use HTML visualisation of the blocks parsed by TapeX, with support for custom data viewers.

## Features

* Pure vanilla JavaScript with no external dependencies.
* Works directly with `ArrayBuffer` and `Uint8Array` data.
* Automatic detection of CAS, TAP and TZX tape images.
* Common block-based representation across supported formats.
* Access to both physical block information and decoded semantic content.
* Recognition and decoding of MSX, ZX Spectrum and Amstrad CPC tape headers.
* Extraction of filenames and format-specific metadata from recognised headers.
* Semantic decoding of selected data blocks, including MSX binary addresses and ZX Spectrum checksums.
* Optional **TapeX Viewers** extension for visualising tape contents in the browser.
* Support for custom data viewers in **TapeX Viewers**.
* Entirely client-side: tape images never need to leave the user's browser.

## Supported tape formats

### CAS

MSX CAS images are parsed into headers and data blocks. TapeX currently recognises:

* ASCII files
* Tokenised BASIC programs
* Binary files
* Unknown/custom data

### TAP

ZX Spectrum TAP images are parsed into header and data blocks.

### TZX

TapeX currently supports the following TZX block types:

|ID|Block type|
|-:|-|
|`0x10`|Standard Speed Data|
|`0x11`|Turbo Speed Data|
|`0x13`|Pulse Sequence|
|`0x20`|Pause or Stop|
|`0x30`|Text Description|
|`0x32`|Archive Info|
|`0x35`|Custom Info|
|`0x4B`|Kansas City Standard|

TapeX preserves the TZX block ID and the format-specific fields associated with each supported block.

## Semantic decoding

In addition to parsing the physical structure of tape images, TapeX can recognise and decode semantic information stored in certain tape blocks.

Currently supported semantic decoding includes:

* **MSX:** file headers (ASCII, BASIC, Binary and RSC), filename extraction, and loading, ending and execution addresses for binary blocks.
* **ZX Spectrum:** file headers (BASIC programs, numeric arrays, character arrays and code), including filenames and associated parameters, and checksum validation for both header and data blocks.
* **Amstrad CPC:** partial decoding of file headers and their associated metadata.

Recognised semantic block types are identified through the `decodedType` property. Additional decoded information is stored in properties prefixed with `semantic-`.

Physical block information is preserved independently of semantic decoding.

## Usage

TapeX can be used directly in the browser without any external dependencies.

Include the core files:

```html
<script src="tapex-readers.js"></script>
<script src="tapex.js"></script>
```

Then create a TapeX instance from an `ArrayBuffer` or a `Uint8Array`:

```javascript
const tape = TapeX(buffer);

console.log(tape.getFormat());
console.log(tape.getVersion());
console.log(tape.getBlocks());
```

TapeX automatically detects the tape image format and parses its contents when the instance is created.

## TapeX API

### `TapeX(data)`

Creates and parses a tape image.

`data` can be an `ArrayBuffer` or a `Uint8Array`.

### `getBlocks()`

Returns the array of parsed tape blocks.

Each block contains its physical type and format-specific information. When TapeX recognises the semantic meaning of a block, its type is identified through `decodedType`, and additional decoded information is stored in properties prefixed with `semantic-`.

### `getData(offset, size)`

Returns a view of `size` bytes from the original tape image starting at `offset`.

### `getFormat()`

Returns the detected tape image format:

* `"cas"`
* `"tap"`
* `"tzx"`

### `getHeader()`

Returns the TZX file header. For CAS and TAP images, returns an empty `Uint8Array`.

### `getVersion()`

Returns the TZX format version.

Returns `null` for CAS and TAP images.

### `isDataBlock(block)`

Returns `true` if the given block is a physical data block, regardless of its semantic interpretation.

All CAS and TAP blocks are considered data blocks. For TZX files, the result depends on the block ID.

## TapeX Viewers

**TapeX Viewers** is an optional extension that provides a ready-to-use visual representation of the blocks parsed by TapeX. Include its JavaScript and CSS files in addition to the TapeX core:

```html
<link rel="stylesheet" href="tapex-viewers/tapex-viewers.css">
<script src="tapex-readers.js"></script>
<script src="tapex.js"></script>
<script src="tapex-viewers/tapex-viewers.js"></script>
```

Create a viewer for a persistent container:

```html
<div id="TapeX"></div>
```

```javascript
const viewers = TapeXblockViewers(document.getElementById("TapeX"));
```

Then render the blocks returned by TapeX:

```javascript
viewers.render(tape.getBlocks());
```

Each block is initially displayed in a compact form and can be expanded to show its detailed information. Data fields provide a hexadecimal preview of their contents that can be toggled between preview and full views.

Applications can optionally provide a custom data viewer to replace the basic built-in hexadecimal viewer.

A viewer instance should normally be created once for its container and reused when loading different tape images.

### Live demo

A browser-based demo of TapeX Viewers is included in the `tapex-viewers/demo` directory.

[Live TapeX Viewers demo](https://sapphire-msx.github.io/TapeX/tapex-viewers/demo/)

The demo allows local CAS, TAP and TZX/TSX files to be opened and inspected directly in the browser. Tape images are processed entirely client-side and are never uploaded to a server.

Don't have a tape image to try? You can find some here:

* [MSX CAS files](https://download.file-hunter.com/Games/MSX1/CAS/)
* [MSX TSX files](https://tsx.eslamejor.com/)
* [ZX Spectrum TAP/TZX files](https://github.com/retrobrews/zxspectrum-games)

## TapeX Viewers API

### `TapeXblockViewers(container, dataViewer)`

Creates a TapeX Viewers instance associated with a DOM container.

* `container`: DOM element where tape blocks will be rendered.
* `dataViewer` (optional): custom function used to display the contents of data blocks. If omitted, the built-in hexadecimal viewer is used.

### `render(blocks)`

Renders an array of TapeX blocks in the associated container.

### `destroy()`

Releases the viewer instance, removes its event handlers and clears the associated container.

### Custom data viewers

Applications can provide a custom data viewer as the second argument to `TapeXblockViewers()`.

The function receives two arguments:

* `element`: DOM element where the data viewer should render its contents.
* `data`: `Uint8Array` containing the block data.

The custom viewer is called once for each block containing data, after the corresponding DOM elements have been created.

```javascript
function customDataViewer(element, data) {
    element.textContent = `${data.length} bytes`;

    return function cleanup() {
        // Release resources associated with this viewer
    };
}

const viewers = TapeXblockViewers(
    document.getElementById("TapeX"),
    customDataViewer
);

viewers.render(tape.getBlocks());
```

The cleanup function is optional. If returned, TapeX Viewers calls it before rendering a new set of blocks and when the viewer instance is destroyed.

Custom data viewers replace the built-in hexadecimal data viewer, while TapeX Viewers continues to manage the surrounding block representation, including physical and semantic metadata.

### Custom controls

Each rendered block includes an empty `.tapex-block-controls` element in its header. Applications can use this element to add their own block-specific controls without modifying TapeX Viewers.

The element also provides a `data-block` attribute containing the zero-based index of the corresponding block.

Controls added inside `.tapex-block-controls` do not trigger the default block open/close behaviour.

## Browser compatibility

TapeX is designed for modern web browsers with standard JavaScript, typed array and File API support.

No external libraries, frameworks or browser extensions are required.

## Roadmap

TapeX will continue to evolve incrementally, with priority given to compatibility with real-world tape images.

Planned areas of development include:

* Support for additional TZX/TSX block types.
* Extended semantic decoding of MSX, ZX Spectrum and Amstrad CPC tape contents.
* Support for additional retro-computer tape formats.

The roadmap is intentionally flexible. Features and release order may change as new formats, tape images and edge cases are encountered.

## Changelog

See [CHANGELOG.md](CHANGELOG.md) for the version history.

## License

TapeX is free software released under the GNU Lesser General Public License v3.0 (LGPL-3.0-only). See the `LICENSE` file for the complete license text.

