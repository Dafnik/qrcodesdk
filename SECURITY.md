# Security policy

## Supported versions

Security fixes go into the latest published version of each `@qrcodesdk` package. Older versions do
not receive them, so update to the latest version before you report a problem.

## Report a vulnerability

Do not open a public issue, discussion, or pull request for a vulnerability.

[Report it privately on GitHub](https://github.com/Dafnik/qrcodesdk/security/advisories/new). Include:

- the affected packages and versions, and the runtime or browser,
- what an attacker controls, such as the payload, a style option, or a center image,
- a minimal reproduction and its impact.

The maintainer answers in the private report. Once a fix is published, the advisory is made public
and credits you, unless you prefer to stay anonymous.

## Scope

Examples of vulnerabilities:

- SVG output that contains markup from a payload, label, or option,
- a crafted center image or payload that bypasses the documented limits and exhausts CPU time or
  memory,
- a compromised package, release workflow, or documentation site.

These are not vulnerabilities in QRCodeSDK:

- a QR code that links to a malicious site, because the application chooses the payload,
- a QR code that does not scan. Report it as a
  [bug](https://github.com/Dafnik/qrcodesdk/issues/new?template=bug_report.yml) instead.
