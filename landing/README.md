# Website

Written in Blood with [blood-web](https://github.com/anomalyco/blood-web). `build.sh` makes a folder of plain files, `dist/`, that any web server can send.

| Path | Contents |
|---|---|
| `page/` | the home page: its words, its pictures and the player of the recordings, as WebAssembly and as HTML |
| `site/` | the program that writes `dist/`; it refuses links that lead nowhere |
| `styles/` | the styles, joined into one file |
| `docs/`, `compare.html` | the words of the docs and of the comparison, without JavaScript except for the copy buttons |
| `public/` | the recordings of the terminal, the logo and `llms.txt` |
| `../blood/grin/` | the program that draws the pictures, also used by `devour tui` |

## Build

It needs Blood 0.0.25, `git`, `clang`, and `wasm-ld` (from the package `lld`):

```bash
landing/build.sh
```

To look at it:

```bash
python3 -m http.server --directory landing/dist 8000
```

`dist/` uses relative addresses, so it works in any folder of a server. Upload it as it is.

## Record the terminal again

After a change to `devour tui`, run a made-up shop: 11 minutes that go well, then a bad deploy.

```bash
cd blood
blood build checks.main -o checks-bin
./checks-bin shop devour-bin /tmp/shop 660 900
```

Two minutes after the deploy, while the charts still show it, record it from another terminal:

```bash
./checks-bin demo devour-bin /tmp/shop ../landing/public
```

## Deployment

A push to `main` that changes the website builds it and puts it on GitHub Pages (`.github/workflows/pages.yml`).
