# Website

Built with **React 19**, **Tailwind CSS v4**, and **Vite** as a single-page app (`index.html`) with hash routing (`#/`, `#/compare`, `#/docs`) ready for GitHub Pages.

| Path | Contents |
|---|---|
| `index.html`, `src/main.tsx`, `src/App.tsx` | single SPA entrypoint and hash router |
| `src/pages/` | React 19 pages (`Home.tsx`, `Compare.tsx`, `Docs.tsx`) |
| `src/components/` | shared `Footer.tsx` and `TopNav.tsx` |
| `src/lib/grin.ts` | Blood WebAssembly canvas driver (`./grin.wasm`) and TUI demo loader (`./demo.txt`) |
| `src/styles/` | Tailwind CSS v4 theme + page stylesheets |
| `docs/` | HTML chapters imported by `Docs.tsx` |
| `public/` | static assets (`grin.wasm`, `demo.txt`, `logo.svg`, `.nojekyll`) |
| `../blood/grin/` | the Blood program that builds `public/grin.wasm` |

## Develop & Build

```bash
cd landing
npm install
npm run dev       # local dev server
npm run build     # static export to landing/dist/
```

## Updating WASM art or TUI demo

After a change to `blood/grin/` (needs Blood 0.0.23 and `wasm-ld`):

```bash
cd blood
export BLOOD_WASM_LD=/path/to/wasm-ld
blood build grin.root --target wasm32-unknown-unknown --emit cdylib --release -o ../landing/public/grin.wasm
```

After a change to the terminal view:

```bash
cd blood
blood build checks.main -o checks-bin && ./checks-bin demo devour-bin ../landing/public/demo.txt
```

## Deployment

Pushes to `main` (or manual runs of `.github/workflows/pages.yml`) build `landing/dist/` and deploy it to GitHub Pages.
