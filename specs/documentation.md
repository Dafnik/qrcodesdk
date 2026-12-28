# Documentation

## Where things live

| Information                                     | Home                                |
| ----------------------------------------------- | ----------------------------------- |
| How to use the SDK: options, defaults, examples | `apps/docs`                         |
| What the project should do, and its rules       | `specs/`                            |
| Why a surprising decision was made              | `docs/adr/`                         |
| What a term means                               | [CONTEXT.md](../CONTEXT.md)         |
| How to build, test, and release                 | [DEVELOPMENT.md](../DEVELOPMENT.md) |
| How agents should work                          | [AGENTS.md](../AGENTS.md)           |
| Why a line of code looks odd                    | A comment next to it                |

Write each fact in one place and link to it. Specs do not repeat option tables.

## User docs

A change to public behavior updates its docs page in the same PR. The package READMEs are generated
from the docs. Do not edit them by hand:

```sh
pnpm turbo run generate-readmes --filter=docs
```

[Documentation page contracts](../apps/docs/src/content/DOCUMENTATION.md) defines the page types and
which page owns each topic.

## Specs

Every feature has a place in a spec. Write what must be true and why it matters, in as few words as
possible. If the code is not there yet, add a row to [Known gaps](./README.md#known-gaps).

## Decision records

Write one only when all three are true:

1. Changing the decision later is expensive.
2. A reader would wonder why it was done this way.
3. There was a real alternative.

One to three sentences are usually enough. When a decision changes, write a new record that says what
changed, and delete the old one. Git keeps it. Everything else goes in a spec or a code comment.

Numbers continue from `0040`. Records `0001` to `0039` were removed in `1837c829` and earlier. To
read them:

```sh
git show 1837c829~1:docs/adr/
```

## Style

Use the terms from [CONTEXT.md](../CONTEXT.md). Write short sentences and lead with what the reader
needs. Cut the rest.
