# Keep the UTF-8 marker opt-in

Text is encoded as UTF-8, but the symbol does not say so unless `eci` is enabled. The marker (ECI
assignment 26) costs 12 bits, and some older scanners do not support it, while scanners generally
detect UTF-8 on their own. The price is that the character encoding is not stated in the symbol.
