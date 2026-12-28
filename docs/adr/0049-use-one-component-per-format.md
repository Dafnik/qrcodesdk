# Use one component per format

Adapters export `QRCodeSVG`, `QRCodePNG`, and so on, instead of one `QRCode` component with a `format`
prop. A single component would have to load every encoder, and its options could not be typed per
format.

Each component takes `payload` and one `options` object rather than a prop per option. This keeps
adapters consistent and avoids clashes with HTML attributes such as `title`, which apply to the
wrapper element.
