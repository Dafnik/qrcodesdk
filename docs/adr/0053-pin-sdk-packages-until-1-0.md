# Pin SDK packages to exact versions until 1.0

Every package has its own version and releases alone. Before `1.0`, packages depend on exact versions
of each other, because any `0.x` release may break the others. A package reaches `1.0` only after the
SDK packages it needs, so nothing stable rests on something unstable. From then on, dependents use
compatible ranges. See [Independent releases](../../specs/independent-releases.md).

## Consequences

Until then, a Core fix reaches framework users only after the adapter is released again.
