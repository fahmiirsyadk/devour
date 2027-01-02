# Dashboard

The web view of Devour, written in Blood with [blood-web](https://github.com/anomalyco/blood-web). It is a folder of plain files.

```bash
dashboard/build.sh
devour web --data-dir devour-data --uptime uptime.json --dashboard dashboard/dist
```

Then open <http://localhost:4319>. It needs Blood 0.0.30, `git`, `clang`, and `wasm-ld` (from the package `lld`).

| To | Read |
|---|---|
| change it, as a person or an agent | [AGENTS.md](AGENTS.md) |
| know how it is built | [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) |
| know how it looks, and why | [docs/DESIGN.md](docs/DESIGN.md) |
| see every component | [docs/COMPONENTS.md](docs/COMPONENTS.md) |
| know what is missing | [docs/GAPS.md](docs/GAPS.md) |

A pull request that changes it runs `build.sh` in `.github/workflows/dashboard.yml`.
