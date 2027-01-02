# Dashboard: where an agent starts

The web view of Devour, in Blood with blood-web. The rules of [../AGENTS.md](../AGENTS.md) hold here too. What it must do is in
[SPEC.md](../SPEC.md), `X1` to `X19`.

## Find your task

| You want to | Read | Copy from |
|---|---|---|
| change a view that exists | its files in `src/features/<name>/`; the table under "A feature" says which holds what | that view |
| add a view | [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), "A feature" | `src/features/logs/` |
| add a component | [docs/DESIGN.md](docs/DESIGN.md), "Components" | `src/kit/ranking/` |
| choose a component | [docs/COMPONENTS.md](docs/COMPONENTS.md); its code is `src/kit/<name>/<name>.blood` | |
| show data as a picture | [docs/DESIGN.md](docs/DESIGN.md), `G11`, then [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), "A chart" | `volume` in `src/features/logs/model.blood` |
| read a new answer of the API | [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), "An answer" | `patterns` in `src/wire/` |
| change a color, a size or a time | `src/tokens/tokens.blood`, and nowhere else | |
| know what is missing | [docs/GAPS.md](docs/GAPS.md) | |

Read only what the row names. Do not load everything.

## Layers

Each folder is a Blood package. A package uses only those above it, and `blood check` refuses the rest.

```text
tokens      colors, sizes, fonts, motion       values only
calc        time, numbers as text, scales      pure
place       the address of what is shown       pure
wire        questions to the API, its answers  pure
feed        asks, cancels, ages, retries       pure, tested by simulation
draw        flat charts                    pure
kit         components                         looks
blocks      components that know the data      looks + data
features/*  one view each; none knows another
app         routes, keys, painting, motion     the only place with effects
```

## The five rules that matter most

1. **A feature never fetches and never paints.** It names what it needs in `asks` and what it shows in `figures`.
2. **What a person chose is in the address.** Filters, tabs and open things are links made with `cx.set`, `cx.to` and `cx.place`.
   State holds only text that is being typed, and what is folded open.
3. **Say what is not whole.** Every list ends with `blocks.honest`, and every answer goes through `blocks.guard` (`X7`).
4. **Text from outside goes through `calc.safe`** before `v.text` (`X8`). Never `v.html`.
5. **No color, pixel size or font outside `src/tokens`.** In CSS use the variables: `var(--danger)`, `var(--space-3)`, `var(--text-small)`.

`target/rules .` checks 1, 4 and 5 and more; [docs/DESIGN.md](docs/DESIGN.md) lists each with its ID.

## Commands

```bash
blood check --all-errors src/features/logs   # seconds: use this while you write
blood test src/features/logs
blood lint src/features/logs
blood build rules.main -o target/rules && target/rules .
```

To make and see the whole page (`wasm-ld` is needed, from the package `lld`):

```bash
DRAFT=1 ./build.sh                           # dist/ without optimisation or tests
./build.sh                                   # everything, as for a release
devour web --data-dir <folder> --dashboard dist
```

`check` passes some code that `build` refuses (`LenderKilled`), so build a draft before you say that it works. When the check names a file
that is not yours, somebody else is in the middle of it: wait a minute and check again.

## Blood, where it surprises

- A text with `$` in it cannot be a named option: `v.li(key: "a$i")` is refused (`view_escapes`). Write `let key = "a$i"` first. It is fine as
  an ordinary argument: `kit.row(mut v, "a$i")`.
- Only options have names. `kit.number(mut v, "3", true)`: `bad` is an ordinary argument, so `bad: true` is refused.
- `let xs = [a, b]` is a fixed array. Write `let xs: Vec<T> = [a, b]` to `push`. `.None` and `[]` need a type too.
- `scope`, `with`, `test`, `region` and `use` are words of the language. The message for `scope` speaks of `max_concurrency`.
- `priv fn State.x` is only for its file. `priv fn x` and `priv const X` are for the whole package.
- A function takes one block, and it is the last parameter: `kit.card(mut v, "Title", note: "24h") { v => ... }`. An empty one is `{ _v => () }`.
- Views are generic: `fn draw<M: Host + blocks.Host + std.Storable + std.Clone>`. `Host` is that of your feature: `Host.lift<M>(.Open(id))`. The
  shared one is `blocks.Host.block<M>(.Retry)`.
- Clone what you send from a block: `{ t => Host.lift<M>(.Typing(t.clone())) }`.
- `return` in a block leaves only that block.
- An enum needs a variant. A feature without messages has `pub enum Msg { None }`.
- `len()` is `u64`, and `a - b` traps below zero: `a.saturating_sub(b)`.
- No comments in code. Say it with a name; put reasons in the docs.
