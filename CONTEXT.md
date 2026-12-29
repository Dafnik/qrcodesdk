# QRCodeSDK

QRCodeSDK generates QR code symbols and turns them into outputs for JavaScript applications.

## Language

**Unified QR API**:
The shared typed model for payloads, matrix options, output selection, styling, and framework
components. This is QRCodeSDK's primary product promise.
_Avoid_: Collection of QR libraries, identical import path

**Runtime-neutral**:
Usable without Node.js, DOM, filesystem, or framework APIs. Runtime-neutral does not mean every
JavaScript environment is tested or supported.
_Avoid_: Universal

**Payload**:
A string or safe integer encoded by a QR code before symbol generation. A payload may be opaque text
or text that follows a recognized payload format.

**Common application payload**:
Text or a safe integer intended for one QR code symbol or one structured append sequence, including
URLs and supported payload-format output. Raw binary segments and GS1 element strings are outside
this category.

**Kanji mode**:
The QR encoding mode that packs double-byte Shift JIS characters into 13 bits each. It is opt-in:
the Shift JIS table lives in `@qrcodesdk/core/kanji` and is passed as the `kanji` matrix option, so
applications that do not use it do not load it. It only accepts characters that decode back
unchanged.
_Avoid_: Shift JIS mode, Japanese mode

**Supported payload format**:
An open, widely implemented payload format with either a stable formal specification or a
documented, stable de facto convention backed by major scanners.
_Avoid_: Any commonly seen QR content

**Payload helper**:
A typed serializer that turns fields from a supported payload format into a payload. It does not
generate or configure the QR code symbol.
_Avoid_: Builder preset, QR code helper

**GS1 Digital Link**:
A web URL that contains GS1 product data, such as a GTIN, batch, and expiration date, and goes into an
ordinary QR code. GS1 also calls the result a "QR Code powered by GS1". The GS1 QR Code is a different
format, which QRCodeSDK does not support: it marks GS1 element strings with the FNC1 character.
_Avoid_: GS1 QR code, GS1 data

**Renderer**:
A function that converts a valid QR code matrix produced by QRCodeSDK into an output value. A custom
renderer receives the matrix, including module roles, but not styling information, and owns its
drawing logic. The shared styler that applies visual styling for the bundled renderers is internal.

**QR code matrix**:
A read-only grid produced by symbol generation: its width and height in modules, a flat row-major
array of dark (`1`) and light (`0`) modules, and the module role of every module. Standard and Micro
QR codes are square; rMQR codes are wider than they are high. Renderers read the matrix but do not
transform it in place.
_Avoid_: Mutable matrix, two-dimensional matrix

**Micro QR code**:
A smaller QR code symbol (versions M1 to M4, 11 to 17 modules per side) with one finder pattern and a
2-module quiet zone. It is opt-in through the `symbol` matrix option, so applications that never
select it do not bundle its encoder.
_Avoid_: Mini QR code, small QR code

**rMQR code**:
A rectangular Micro QR code (ISO/IEC 23941), 7 to 17 modules high and 27 to 139 modules wide, with
one finder pattern, a finder sub-pattern, and a 2-module quiet zone. It is opt-in through the
`symbol` matrix option, so applications that never select it do not bundle its encoder. It reuses
the standard module roles: its finder sub-pattern has the alignment roles.
_Avoid_: Rectangular QR code, bar QR code

**Structured append sequence**:
One payload split across 2 to 16 standard QR codes of one version (ISO/IEC 18004). Every code stores
its position, the number of codes, and the parity of the whole payload. `structuredAppend()` returns
its **parts**, each with the payload and matrix options of one code. The scanning application joins
the texts.
_Avoid_: Split QR code, multi-part QR code, linked QR codes

**Opt-in feature**:
A feature with its own import that the application passes in as a value, such as `microQR()` or
`kanji`. Applications that do not import it do not bundle it.
_Avoid_: Plugin, extension

**Module role**:
The function of a module, light or dark, stored in the matrix's role grid separately from its color:
data, finder ring, finder center, separator, alignment ring, alignment center, timing, format, or
version. Roles depend only on the version, so all matrices of one size share one role grid.
_Avoid_: Module type, module value

**QR code builder**:
An immutable payload and matrix-options value that lazily generates one QR code matrix. It
reuses that matrix for every output requested from the same builder.
_Avoid_: Mutable generator, one-shot builder

**Decoder**:
A possible future capability that extracts a payload from caller-prepared image data. It does not
acquire camera frames, manage media permissions, or provide scanning UI.
_Avoid_: Scanner, camera scanner

**Managed redirect**:
A hosted URL whose destination or analytics can change without regenerating the QR code. Managed
redirects, accounts, and scan analytics are outside QRCodeSDK's scope.
_Avoid_: Dynamic QR code

**Module size**:
The positive integer size of each QR code module in rendered output. It is not a requested final width, so
the total dimensions vary with symbol version and quiet zone.

**Shared visual styling**:
Appearance options with equivalent geometry and color behavior across all graphical output: SVG,
Canvas, PNG, WebP, GIF, and JPEG, on the web, in Node.js, and in React Native. Text styling is a smaller separate contract, while download renderers and
output-specific options such as accessibility, center images, compression, and ANSI behavior are
outside shared visual styling.
_Avoid_: Renderer-specific styling

**Shape**:
Opaque prepared path pieces, created by an imported factory such as `rounded()` or `customShape()`,
that replace filled squares for modules, finder rings, finder centers, alignment rings, or alignment
centers. Each piece stays within its own box. Filled squares are the absence of a shape.
_Avoid_: Shape name, module type

**Finder or alignment style**:
An opaque value returned by `finder()` or `alignment()` that selects the ring shape, center shape,
and color of those patterns. Consumers cannot call or inspect it.
_Avoid_: Style part, plugin, style preset

**Styled drawing**:
Internal, renderer-neutral data describing a QR code matrix with shared visual styling applied:
color layers of merged rectangles and shape paths. The bundled graphical renderers fill the same
styled drawing in their output formats. It is not part of the public API.
_Avoid_: Renderer-specific geometry, drawing protocol

**Prepared image source**:
Image content that the developer has already loaded or decoded into the source type required by a
renderer's center-image factory. QRCodeSDK does not fetch URLs or read paths to prepare image
sources.
_Avoid_: Image URL, image path

**Center image**:
An opt-in image drawn over the middle of a QR code, created from a prepared image source by the
output's own factory, such as `svgCenterImage()`.
_Avoid_: Logo option, center-image options object

**Framework parity**:
Equivalent framework-facing capabilities across Angular, React, Solid, Svelte, and Vue wherever
each framework permits them. Parity is an eventual goal and does not require synchronized releases.
_Avoid_: Identical framework APIs, lockstep delivery

**Supported framework version**:
A stable framework version included by that package's ecosystem-specific support policy and peer
range. QRCodeSDK does not apply one uniform lifecycle rule to every framework.
_Avoid_: Every historical version, one shared support window

**Stable package**:
A QRCodeSDK package at version 1.0 or later whose required QRCodeSDK dependencies and peers have
already reached a compatible stable major.
_Avoid_: Feature-complete package, stable adapter over an unstable dependency

**Server-rendered SVG**:
Complete SVG markup present in the initial server response before hydration. React's SVG component
may use a client boundary, but it must still produce server-rendered SVG.
_Avoid_: Hydration placeholder, React Server Component

**Component host**:
The framework-owned wrapper that contains rendered QR code output. Host attributes, classes, and
layout apply to this wrapper rather than directly to the nested SVG, Image, or Canvas element.
_Avoid_: Rendered output element

**Decorative QR code**:
A rendered QR code intentionally excluded from the accessibility tree because nearby content
already provides its meaning or action. Unlabeled visual output is decorative by default.
_Avoid_: Unnamed image

**Scan reliability**:
The likelihood that a rendered QR code can be decoded in its final medium and conditions. Valid
customization does not guarantee scan reliability; the developer must test the final artifact.
_Avoid_: Decoding guarantee

**Published package size**:
The compressed and unpacked byte size of every file shipped in one registry package. It includes
runtime JavaScript, type declarations, source maps, documentation, licenses, and package metadata.
_Avoid_: Bundle size, runtime size

**Consumer bundle size**:
The bytes retained for one documented import and usage scenario after a production bundler applies
tree shaking and minification. It depends on the selected API and does not describe install size.
_Avoid_: Package size, entry-point size
