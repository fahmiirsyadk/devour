# Design

Quiet graphite, and the only loud things are the numbers that need you. Every color, size and shadow is a token in `src/tokens`, with a name that
says what it is for.

Each rule has an ID. **Checked** means that `target/rules .` refuses the opposite. A rule that nobody needs any more is deleted.

## Surfaces

- **G1** Four greys, each with one meaning: `bg-deep` behind everything, `bg-base` the sheet, `bg-layer-01` a card, `bg-layer-02` an inset
  in a card. Never a card in a card.
- **G2** Color means a state. `danger`: failed. `warning`: be careful. `success` and `info`: only in badges and marks. `viz-1` to `viz-8` are for
  charts, in that order. A primary button is graphite, never colored.
- **G3** Colors, text sizes and fonts come from `tokens`. **Checked** Widths and heights of a drawing or a control may be `px`; text may not, except
  in an SVG.
- **G4** Text has a contrast of 4.5 on every ground that it may stand on (`READ_ON`), and edges of 3, in both themes. **Checked** by
  `src/tokens/tokens_tests.blood`. In light, four of the chart colors are under 3, so every chart has its table (`X10`).
- **G5** Color is never the only sign. A state is a word with its icon: `kit.badge` where it stands alone, `kit.status` in a table, where what is well
  stays grey. A number in red has its label.
- **G6** Controls are lit keys: a hairline ring, a small drop, and light from inside (`--shadow-button-lit`), which a press makes smaller. Badges and bars
  have a little of it in dark. Everything else is flat: no textures, no dials, nothing that looks like a machine. Depth comes from the greys (`G1`);
  only popovers and dialogs cast a shadow.

## Layout

- **G7** The frame is a top bar with the scope and the search, a sidebar with the views, and one sheet. The sheet begins with where you are.
- **G8** A view leads with what needs a decision: a sentence, then two to four `stat` cards, then tables and charts.
- **G9** Cards stand 8 pixels apart. The arrow of a card leads to the whole of it. Only the label of a number (`stat`) is quiet.
- **G10** It works from 360 pixels: the sidebar becomes icons, then a row; a table hides columns that are `small` when its card is narrow; a grid falls to one column. A
  state is never `small`.
- **G27** A table gives the width to the text that a person reads (`wide`), such as the reason, not to the name. Times are `table__time`.

## Data

- **G11** Choose the picture by the question:

  | Question | Use |
  |---|---|
  | how many, over time | `blocks.chart` with `bars: true` |
  | how much, over time | `blocks.chart` with lines; one line alone is filled |
  | one number now, and its course | `kit.stat` |
  | who has the most | `kit.ranking` |
  | what belongs below what | `kit.branch`, or the tree of a trace |
  | how durations are spread | `blocks.heatmap` |
  | how much is left of something that runs out | `kit.scale` with its number |
  | when was it down | `blocks.day_history` |
  | rows to compare | `kit.table` |
  | what happened | `kit.activity` |

  No pie and no gauge: a ranking or a number says the same and can be compared.
- **G12** Numbers have one width (`tabular-nums`), stand right in tables, and are made by `calc`: `short`, `count`, `took`, `percent`, `value`. Times
  are UTC and the view says so. Mono is only for text of a machine: logs, IDs, code, filters. It is the font of the system, because Geist Mono would take 23 KB (`X11`).
- **G13** An upper bound is called one: Devour's `p95_ms_at_most` is shown as `≤ 131 ms`. What is not known is `-`, never `0`.
- **G14** The newest step of a chart that is not complete is paler (`partial`), and a line is cut where values are missing.
- **G29** Nesting is one grey trunk with rounded turns. A turn has the color of the parent, and is red when the child failed, so that a failure can be
  followed down. Rows of a tree have one height and no lines between them. An icon never touches the line.
- **G30** What a machine wrote, such as a stack trace, stands in `kit.excerpt`, and comes before the facts about it.

## Words

- **G18** A title names the thing: `Most errored`. A sentence says what is so, then what to do. Sentence case, no exclamation marks, no "Oops".
- **G19** Buttons are verbs, and say what happens: `Clear the filters`, not `OK`.
- **G20** An empty view says why it is empty, with a way on (`kit.empty`).
- **G21** What is as it should be is not said. There is no sign that data is live, only one when it is paused or when Devour does not answer.

## Movement

- **G15** Only the drops of the mark move by themselves, in CSS, and grey rows while something is read. Nothing runs in a frame loop. Data never slides or fades in. With `prefers-reduced-motion` nothing
  moves, and everything still reads. **Checked** in the tests of `draw` and `app`.
- **G24** The mark is one flat shape in one color. Its drops fall every 7 seconds. Never as decoration.

## Components

- **G16** A component is a folder in `src/kit` with code, styles and a doc, and is in `DOCS`. **Checked**
- **G17** Classes begin with the name of the folder, or its singular: `stat`, `stat__value`, `stat--bad`. **Checked** Classes of `blocks` that several features use are named in `SHARED` of `tools/rules`.
- **G22** `kit` knows nothing about Devour. What needs an answer of the API is in `blocks`. `blood check` refuses the opposite.
- **G23** What goes to an address is a link, so that a new tab works. What changes something here is a button. Everything is reached with Tab, and has
  a name for a screen reader. A canvas has a `label` that says what it shows.
- **G28** Icons are from Lucide, 16 pixels, in `kit.ICONS`. None is drawn by hand.
- **G31** Space and corners are the `--space-…` and `--radius-…` of `tokens`. **Checked** from 2 to 16 pixels. One pixel is a hairline, and more is the
  measure of a drawing.
- **G32** A control is made in `kit`: no raw button, field or checkbox elsewhere. What only folds or opens a row is `kit.press`. **Checked**

## Code

- **G25** No comments, at most 800 lines in a file, and no `v.html`. **Checked**
- **G26** Text from outside goes through `calc.safe`. **Checked** for the fields of an answer in `v.text` of a feature.
