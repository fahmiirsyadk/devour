# The program

Written in [Blood](https://github.com/anomalyco/blood) 0.0.25. Behavior is defined in [SPEC.md](../SPEC.md).

## Packages

| Package | Contents |
|---|---|
| `acore` | queue, incidents, error groups, alerts, settings, retention. No I/O |
| `astore` | one SQLite file for each day, on `bsqlite`, SQLite rewritten in Blood |
| `aingest` | OTLP servers over HTTP and gRPC, Prometheus remote write, Loki push, on the parsers of `http` |
| `awatch` | uptime checks, notices and scraping |
| `devour` | the program and its commands |
| `grin` | draws the mouth of Devour and the pictures of the website |
| `atools`, `checks` | test tools, not part of the product |

Dependencies are `http`, `bsqlite`, `snappy` and `brotli`, and `schedule`, `tls` and `tls.io`, which `http` brings. They come from
the same Blood release and are locked in `package.lock`. `verify` is only for tests.

## Build

```bash
blood pkg fetch   # once: gets the packages in package.lock
blood build devour.main --release --strip-blame -o ./devour-bin
```

## Test

```bash
blood check
blood test --release acore                    # one package
blood build checks.main -o ./checks-bin
./checks-bin alerts ./devour-bin              # one part of the checks from outside
./scripts/check.sh                            # everything
```

[docs/VERIFICATION.md](../docs/VERIFICATION.md) lists what each test covers.
[Bandage](https://github.com/anveld-dev/bandage) (`bandage blood` in the main folder) finds dead and repeated code.

## Notes about Blood

- `blood test` without `--release` may fail to link on some machines; use `--release` (or `--engine vm` for VM tests).
- `blood check` can pass code that a build refuses. Always build before shipping.
- A `linear` struct that holds a `Mutex` cannot be shared with another task; an ordinary struct can.
- A closure received as a parameter cannot be called in a loop.
- `bsqlite` copies each body twice on `INSERT`
  ([anomalyco/blood#2160](https://github.com/anomalyco/blood/issues/2160)). Large bodies need more memory.
- The HTTP client supports only TLS 1.3 ([anomalyco/blood#177](https://github.com/anomalyco/blood/issues/177)).
