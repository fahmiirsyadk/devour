# Components

Written by `tools/site` from `src/kit/*/*_doc.blood`.

## branch

The line from a parent to one of its children: a grey trunk that goes on to the next child, and a rounded turn in the color of `--tone`.

- **When:** Things that belong below another thing, one row for each. The last child ends the trunk.
- **Never:** One level that has no parent, or rows of different heights.

```blood
kit.branch(mut v, i + 1 == all.len())
```

## card

The frame of a group, with a quiet title, a short note, room for tools, and an arrow to the whole of it (`href`).

- **When:** Every group of data that has a name. One card answers one question.
- **Never:** A card inside a card. Use space or a second card.

```blood
kit.card(mut v, "Newest errors", note: "24h") { v => kit.tools(mut v) { v => buttons }; body }
```

## button

Something to press. `link_button` looks the same and goes to an address.

- **When:** `button` changes something here. `link` and `link_button` go somewhere, so that a new tab works.
- **Never:** Two primary buttons in one card, or a button that only changes the address.

```blood
kit.button(mut v, "retry", "Try again", Host.lift<M>(.Retry), variant: .Primary)
```

## press

A bare part of a row that can be pressed. Its class gives the looks, and `open` says whether it has something unfolded.

- **When:** The arrow that folds, a whole line that opens, a count that spreads.
- **Never:** An act with a name: use `button`. Something that goes to an address: use a link.

```blood
kit.press(mut v, "fold", "fall__fold", Host.lift<M>(.Fold(id)), label: "Fold", open: .Some(true)) { v => kit.icon(mut v, .Down) }
```

## segmented

Two to five choices side by side, each with an optional icon and count. One is on. As `chips` they stand apart, to filter a list.

- **When:** Parts of the same list: all, errors, warnings. Each one is an address.
- **Never:** More than five choices, or names of services: use `select`.

```blood
kit.segmented(mut v, "Level", [kit.Segment { text: "All", href, on: true, count: .Some(143) }])
```

## badge

A state in three words or fewer, with its icon. `badge` is a lit chip. `status` is the same without a ground, for the rows of a table.

- **When:** up, down, firing, new, resolved, fails more. In a table `status`, where what is well stays grey.
- **Never:** Numbers, or a word that is not a state.

```blood
kit.badge(mut v, .Bad, "down")
```

## scale

A row of ticks from bad to good, with a mark where the value stands.

- **When:** A part of something that runs out, such as an error budget, where the zone matters more than the digits.
- **Never:** Without the number beside it, or for values without a known end.

```blood
kit.scale(mut v, 0.62, "62% of the budget is left", ("Used up", "Whole"))
```

## excerpt

Text of a machine on a dark ground, where the file and line of each frame stand out.

- **When:** Errors and stack traces. With `most` only the first lines, and how many are left out.
- **Never:** Sentences for people, or text that did not go through `calc.safe`.

```blood
kit.excerpt(mut v, calc.safe(stack), 6)
```

## input

A line of text with its label. Enter sends it. With `long` it has several lines.

- **When:** Searches, LogsQL, names and notes. The label is always there, a hint shows one example.
- **Never:** A hint in place of a label.

```blood
kit.input(mut v, "q", "Search", s.typed, hint: "order failed") { t => Host.lift<M>(.Typing(t)) }
```

## combo

A line of text that offers what fits while a person types. Arrows choose, Enter takes, Escape shuts the list.

- **When:** Names and values that come from the data, where other ones are possible too.
- **Never:** More than twelve offers, or a closed list: use `select`.

```blood
kit.combo(mut v, "where", "Where", s.typed, offers, open: s.open, at: s.at) { p => Host.lift<M>(.Narrow(p)) }
```

## check

One thing that is on or off, with its words beside it.

- **When:** A choice that is sent later with a form, such as keeping the key.
- **Never:** Parts of a list: use `segmented`, where each one has an address.

```blood
kit.check(mut v, "keep", "Keep both in this browser", s.keep) { on => .Keep(on) }
```

## select

One of many names, in the list that the browser gives.

- **When:** Services, environments, times: names that come from the data.
- **Never:** Two or three fixed choices: use `segmented`.

```blood
kit.select(mut v, "service", "Service", [("", "all"), ("pay", "pay")], cx.place.service) { name => Host.lift<M>(.Service(name)) }
```

## stat

One large number with what it counts, two or three small ones beside it, its course as a line, and an arrow to more.

- **When:** The two to five numbers that a view is about, together in `kit.stats`.
- **Never:** Numbers that people compare: use a table. Red without a reason that the view also says.

```blood
kit.stats(mut v) { v => kit.stat(mut v, "Duration", "≤ 590 ms", beside: [("p99", "≤ 1.05 s")], trend: "took", said: "p95 over time") }
```

## figure

The place of a picture. The feature names the same id in `figures`, and the app paints it.

- **When:** Data that has a shape: lines, bars, a heatmap, small bars. The label says in words what it shows.
- **Never:** Text in the picture. Axes and values are HTML beside it.

```blood
kit.figure(mut v, "errors-hours", "Errors in each hour, 312 in all", "figure--low")
```

## ranking

Names from the largest to the smallest, each with its number and a bar against the largest.

- **When:** Which service, route or level has the most. Up to twelve rows.
- **Never:** Values over time, or parts that a person must compare exactly: use a table.

```blood
kit.ranking(mut v, "Errors by service", [kit.Rank { name: "pay", value: "1,204", part: 1.0 }])
```

## history

A row of equal slots of time: quiet, with an incident, or not known.

- **When:** Checks and alerts over a day, one row for each. The label says it in words.
- **Never:** Numbers, or a quiet slot called up when nobody looked.

```blood
kit.history(mut v, "bank: 3 of 48 half hours with an incident", slots)
```

## progress

A flat bar for a part of a whole, with the failed part in red.

- **When:** Beside its number, to compare rows, or for a budget that is used up.
- **Never:** Without the number, or with percent: both parts go from 0 to 1.

```blood
kit.progress(mut v, 0.62, 0.04)
```

## table

Rows of names and numbers. Numbers stand right and in one width.

- **When:** Lists that a person compares. The first cell is a link when the row opens something.
- **Never:** More than 200 rows (X11), or a click on a row without a link in it.

```blood
kit.table(mut v, "Services", [kit.Column { title: "Service", wide: true }, kit.Column { title: "p95", number: true }]) { v => rows }
```

## activity

What happened, newest first: a title, a state, a time and one sentence.

- **When:** Errors, deploys and incidents. Inside a card with `flush: true`.
- **Never:** Logs, or more than twenty rows.

```blood
kit.activity(mut v, "Deploys", [kit.Happening { when: "3m ago", title: "pay 2.4.0", state: .Bad, word: "fails more" }])
```

## empty

What stands where data would be: what is so, why, and what to do.

- **When:** Nothing found, nothing sent yet, or broken.
- **Never:** A blank card, or `No data` without a reason.

```blood
kit.empty(mut v, "No errors in this time", "Nothing failed.") { _v => () }
```

## skeleton

Grey rows while an answer is on its way. `blocks.guard` draws it.

- **When:** The first time that something is read.
- **Never:** Over data that is already there.

```blood
kit.skeleton(mut v, 4)
```

## alert

One sentence beside data that is not whole, or that is old.

- **When:** `stopped_early`, `more`, `other_count`, a failed request. `blocks.honest` writes most of them.
- **Never:** Good news, or a sentence that is always there.

```blood
kit.alert(mut v, .Warn, "The search stopped after 3 seconds: older logs are not here.")
```

## icon

A line icon of 16 pixels from Lucide.

- **When:** Beside a label, or alone in a button that has a `label`.
- **Never:** A path that you drew yourself, or an icon as the only sign of a state.

```blood
kit.icon(mut v, .Search)
```

## kbd

A key of the keyboard.

- **When:** Beside what the key does.
- **Never:** Values or code, or a key that does nothing here.

```blood
kit.kbd(mut v, "/")
```

## mark

The grin of Devour in one flat color. It drips every seven seconds.

- **When:** Once in the top bar, and larger where a person connects.
- **Never:** As decoration of data, in another color, or stretched.

```blood
kit.mark(mut v, "mark--large")
```
