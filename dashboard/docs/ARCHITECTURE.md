# Architecture

## How data travels

```text
address ──► Place ──► feature.asks ──► feed ──► Devour's API
                                         │
view ◄── feature.draw ◄── answers ◄──────┘
canvas ◄── draw.paint ◄── feature.figures
```

1. The address says what is shown: view, id, service, environment, time, and up to 12 own words (`place.Place`).
2. The app calls `asks` of the open feature. The result is a list of `wire.Ask`, the most important first.
3. `feed` compares the list with what it has. It starts what is missing, at most 3 at once, cancels what nobody wants any more, and
   keeps the last 24 answers so that going back is immediate.
4. `feed` keeps an old answer when a new one fails, with its age and the reason. A late answer is dropped.
5. `draw` and `figures` read the answers from `cx.feed`. The app paints a figure when its `rev`, its size or the theme changed.
6. One request waits at `/api/events`. New data makes answers stale, and `feed` asks again after `rest_ms`, 2 seconds at least.

A feature is a function of the address, the answers and a little state. So there is nothing to load, cancel or clean up in it.

## Folders

```text
src/tokens/tokens.blood      every color, size, font and time; css.blood writes them as variables
src/calc/                    range (time), text (numbers and dates), scale (ticks), noise (numbers from a seed)
src/place/place.blood        Place: read and write an address
src/wire/ask.blood           Ask: which path, with which parameters; read: body to answer
src/wire/answers.blood       one struct for each answer
src/wire/readers.blood       one function for each struct: need_* must be there, the others may be missing
src/feed/feed.blood          want, started, got, tidy; get.blood: one getter for each kind of answer
src/draw/                    figure (flat charts on a canvas)
src/kit/<name>/              <name>.blood, <name>.css, <name>_doc.blood
src/blocks/                  cx (what every view gets), chart, lens (the heatmap), service (rows), watch (a day of a check), guard (waiting, broken, not
                             whole), entry (logs, facts), narrow (filters and their offers)
src/features/<name>/         see below
src/app/                     model, update, settle (feed and paint), shell, palette, features (the list of features)
tools/site                   writes dist/, docs/COMPONENTS.md; refuses more than X11 allows
tools/rules                  the checks of DESIGN.md
```

## A feature

Five files, always the same. Copy `src/features/logs/`.

| File | Holds | Never |
|---|---|---|
| `model.blood` | `State`, `Msg`, `trait Host`, `asks`, `figures`, `enter`, and the pure functions behind the view | `v.` |
| `update.blood` | `on`: what a message changes | requests |
| `view.blood` | `draw` and its parts, each a small function that takes `cx` | arithmetic worth a test |
| `words.blood` | every sentence that a person reads more than once | |
| `<name>.css` | classes that begin with `<name>__`; often empty | colors, `px` for text |
| `<name>_tests.blood` | tests of the pure functions, with the SPEC ID in the name | |

When `model.blood` grows past 150 lines, its pure part gets a file of its own, named after what it is about: `net.blood`, `data.blood`, `tree.blood`.

The parts of the contract:

```blood
pub fn asks(cx: blocks.Cx, s: State) -> Vec<wire.Ask>       // what it needs now
pub fn figures(cx: blocks.Cx, s: State) -> Vec<draw.Figure> // what the app paints; same ids as in the view
pub fn enter(mut s: State, cx: blocks.Cx)                   // the address changed: take typed text from it
pub fn on(mut s: State, cx: blocks.Cx, move m: Msg, mut c: web.Cmds<Msg>)
pub fn draw<M: Host + blocks.Host + std.Storable + std.Clone>(cx: blocks.Cx, s: State, mut v: web.View<M>)
```

An ask is made in one place and used three times: in `asks`, in the view, and for the `rev` of a figure.

```blood
priv fn groups_ask(cx: blocks.Cx) -> wire.Ask { wire.ask_on(cx.place, .Errors, "errors", [("limit", "200")]) }
```

| To ask | Write | It sends |
|---|---|---|
| with the time, service and environment of the address | `wire.ask_on(cx.place, kind, path, more)` | leaves out empty values in `more` |
| with those, and an empty value that means something (`sum_by=`) | `wire.ask` with `wire.limits(cx.place)` | everything it is given |
| with nothing from the address (`errors` takes no `until`, `uptime` takes nothing) | `wire.ask(kind, path, all)` | everything it is given |

`.slowly(ms)` asks less often. What a path accepts is in SPEC `B4`; Devour refuses anything else, and the view shows its reason.

The view reads it like this:

```blood
let ask = groups_ask(cx)
if !blocks.guard(mut v, cx, ask) { return }
let .Some(got) = cx.feed.errors(ask) else { return }
```

A list and one thing of it are one feature: `cx.place.id` is empty for the list. A new feature is also added in `src/place/place.blood`
(`VIEWS`), `src/app/features.blood`, `src/app/model.blood`, `src/app/package.blood` and `workspace.blood`.

## A chart

`blocks.Chart` is data: an id, a label, a unit, from and until, and lines. One function makes it, and it is used twice.

```blood
priv fn rate(cx: blocks.Cx) -> Option<blocks.Chart> { ... }
pub fn figures(cx, s) { if rate(cx) is .Some(c) { [c.figure(cx.feed.rev(rate_ask(cx)))] } else { [] } }
// in the view
if rate(cx) is .Some(c) { blocks.chart(mut v, cx, c) }
```

| Field of `blocks.Chart` | Means |
|---|---|
| `bars: true` | stacked bars, for counts. Without it: lines, and `fill: true` on a line makes it an area |
| `size` | `"figure--low"`, `""` or `"figure--tall"` |
| `quiet: true` | no legend and no table, for a small chart in a card |
| `partial: true` | the last step is not complete |
| `marks: cx.marks()` | the deploys |
| `limit` | a red line |
| `brush: .Mark` | dragging marks a part instead of zooming |

`counts_chart` makes one from `/api/count`, `series_chart` from `/api/series`. The block brings the axis, the legend with the whole of each line, a
list of the values under the pointer, the hair line that all charts share, dragging to zoom, and the numbers as a table (`X10`). At most 20 lines
(`blocks.MAX_LINES`). `role` comes from `tokens.series(i)`, or `.Danger` for what failed. The line in a `kit.stat` is `draw.Shape.Trend`, small bars
in a row are `draw.Shape.Spark` with `kit.figure(mut v, id, label, "figure--spark")`, and a heatmap is `blocks.heatmap`.

## An answer

1. Look at it: `curl -s 'http://127.0.0.1:4319/api/…'`. Some fields come only when they say something (`stopped_early`, `damaged`), and some words
   must be exact, such as the `type` of a profile. Both are in SPEC, or in the `*_document` function of that answer in `../blood/devour/`.
2. `src/wire/answers.blood`: a struct. A field that Devour may leave out has a default.
3. `src/wire/readers.blood`: a function with the same fields. `need_*` for what must be there: a missing one is an error, never zero.
4. `src/wire/ask.blood`: a word in `Kind`, in `Answer`, and in `read`.
   A field that no struct names is not read, so add it when you need it.
5. `src/feed/get.blood`: its getter.
6. `src/wire/wire_tests.blood`: a real answer that is read, and a damaged one that is refused.

## Numbers as text

| Function | Takes | Gives |
|---|---|---|
| `calc.short(x)` | any number | `2.41k` |
| `calc.count(n)` | a whole number | `1,234,567` |
| `calc.percent(part)` | a part from 0 to 1, not 0 to 100 | `66.2%` |
| `calc.took(ms)` | milliseconds | `131 ms`, `1.5 s` |
| `calc.value(x, unit)` | a number and the unit of a metric (`By`, `ms`, `ns`, `{request}`) | `199 MiB` |
| `calc.ago(then_ms, now_ms)`, `calc.stamp(ms)` | milliseconds since 1970 | `3m ago`, `Dec 31 00:42:56` |
| `blocks.at_most(ms)` | an upper bound from Devour | `≤ 131 ms` |

## Effects

Only `src/app` has them: requests, the canvas, storage, the clipboard, the title and timers. `Cmds.navigate` is the one that a feature
may use, after Enter in a field. `boards` also keeps its own text with `storage_set`.

`State` of the app is never written anywhere. After a reload everything comes from the address, so what is not in the address is lost on
purpose.
