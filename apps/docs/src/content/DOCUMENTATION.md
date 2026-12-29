# Documentation page contracts

Every hand-written page declares exactly one `docType` in front matter:

- `overview`: orients the reader and gives one recommended first action;
- `setup`: helps the reader choose a package or environment;
- `guide`: completes one task in the common case;
- `package`: explains what one package adds, how to start, and what it supports;
- `reference`: records the options, defaults, return types, and constraints of one API;
- `concept`: explains why something works without becoming an installation or task flow.

## What belongs on a page

1. **Stay on the topic.** Mention another feature only when the reader has to act on it here.
2. **Write each fact on one page.** Other pages link to it or leave it out.
3. **List unsupported features only in Builder and matrix.** Do not add a "Not supported" section to
   other pages.
4. **Keep guides to the common case.** An edge case goes in the reference if a reader would act on it.
   Otherwise, delete it.
5. **Skip what the reader finds out anyway.** Do not describe what TypeScript or the error message
   already says.
6. **Add a section only when it has something new to say.** Prerequisites, caveats, verification, and
   next steps are optional. A caveat goes next to the step it affects.

Warnings about output that does not scan always stay, next to the step that causes the problem.

## Topic ownership

Give each topic one canonical page. Setup selection belongs to **Choose your setup**; matrix options and
unsupported features to **Builder and matrix**; shared styling and scan reliability to **Customize
appearance**; output selection to **Renderer outputs**; the limits of a format, such as GIF colors, to
the page of its renderer; center-image preparation to **Add a center image**; downloading and saving
to **Download or save**; and HTTP response patterns to **Serve a QR code**.

Package pages may include one package-specific happy path and a table of their entry points. They do
not list every export, because editors do. Guides may repeat the smallest runnable fragment needed for
their task.

When adding or moving content, keep its source path aligned with the public route taxonomy and add
the route to the sidebar only once. Route compatibility is not maintained for removed documentation.
