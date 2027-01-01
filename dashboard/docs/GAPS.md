# Gaps

What the guides do not say yet, and what the dashboard does not do. Add a line when you had to guess.

## Guides

- How a feature shares a part with another one before it is clear that it belongs in `blocks`: copy it once, move it the second time.
- Translations: all words are English.
- When two people or agents work at once: `blood check` reads the whole workspace, so one half-written file stops the others. Work in a copy of
  the folder, and bring back what compiles.

## Dashboard

- Changing things (resolving an error, pausing a check): the API only reads (`B2`).
- `passed_on` of an error (`K7`) and `notices_waiting`.
- Dragging a panel to its place: panels move one step at a time.
- Names to choose from are those of the entries on screen, and attributes of the resource, such as `host.name`, cannot be a filter: `where` (`D25`) looks
  only at the log or span itself.
- Names and values to choose from in LogsQL.
- A line with its limit in a `stat`, and one number compared with the time before.
- Variables of a dashboard other than service, environment and time.
