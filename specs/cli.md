# CLI

`qrc` makes QR codes from a terminal, a script, or CI. It is a thin layer over Core and Node. It adds
no encoding or styling of its own: if a feature is missing, add it to the library first.

## Terminal first

Without an output path, `qrc` prints the QR code as text. The defaults are a module size of 1 and a
quiet zone of 2, smaller than the library's, because a larger code may not fit the terminal. The same
defaults apply to files, so the flags mean the same thing everywhere.

Color is used only when writing to a terminal and `NO_COLOR` is not set. An explicit `--ansi` flag
wins over both.

## Safe in scripts

- Every flag is validated. An invalid value fails and says what is accepted.
- A flag that does not apply to the chosen format fails instead of being ignored.
- An empty payload fails, because it usually means an unset variable. Core accepts it, the CLI does
  not.
- Success exits with 0. Any failure exits with 1, prints the reason to standard error, and writes no
  file.
- Prompts appear only in an interactive terminal, and only for something that was not passed.
