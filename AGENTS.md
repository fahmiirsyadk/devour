# Working rules

For people and for coding agents. Devour is systems software: people rely on its alerts and its data. So the
core, storage and alerts are held to the strictest standard, and views to an ordinary one.

## Correctness

**R1. Specification first.** New or changed behavior starts in [SPEC.md](SPEC.md), with its properties,
assumptions and IDs. If it is unclear what is correct, ask. Do not guess in code.

**R2. No I/O in the core.** `acore` does not read clocks, files, the network, the environment or random
numbers, starts no threads, and depends only on `std`. Time is an argument. The core decides, and the other
packages translate.

**R3. Only Blood, without `unsafe`.** Code, tests and tools are in Blood. Small glue may be `sh`. No Python,
and no C.

**R4. Interfaces that are hard to misuse.** An invalid value cannot be made: constructors validate, fields
are private, and different things have different types (`Millis`, `Day`). Settings that make no sense are
refused, not corrected silently.

**R5. Deterministic simulation for state.** Every state machine and storage path is tested from a seed, with
injected failures, jitter, unusual orders and restarts. A failure prints its seed. Tests force rare
transitions and check that they happened.

**R6. Independent checkers.** Invariants are checked by code that shares no logic with the implementation, at
every step of a simulation.

**R7. Prove that a test can fail.** Every checker has a test that plants a bug and expects it to be caught.

**R8. Test concurrency separately,** with real threads and with random pauses in the VM
(`blood test --engine vm --seeds`).

**R9. Property and integration tests.** Encoding, partition names and storage are tested as round trips. The
finished program is tested from outside by `checks/`, and with real clients where possible.

**R10. Cancellation.** A task that can be cancelled leaves a consistent state, and a test cuts it at every
point.

**R11. Be honest about coverage.** Never call something proven or tested beyond what was checked, and name the
assumptions. Without another task, take one item from [docs/LIMITATIONS.md](docs/LIMITATIONS.md) and make it
tested.

**R12. Test from outside.** Code written by an agent is also tested by something that the agent did not write:
real programs, real machines, and people who review the specification.

**R13. Formal methods where they pay off.** Model checking uses Blood's `verify` for the queue, incidents and
retention, after R5 to R7.

## Integration

**R14. Liveness matters as much as safety.** Every feature states its time limits in SPEC §12.

**R15. A timeout on every outside call,** and a test that makes it fire.

**R16. Test integration code the most:** many threads, a cut at every step, a dependency that never answers and
then recovers, and leaks of resources.

**R17. Events in the environment belong in the specification:** `fork`, clock jumps, a full disk, SIGTERM and
restarts (SPEC §13).

**R18. The design model lives in the repository,** in `acore/ingest_model_tests.blood`. Change it together with
the ingest path.

**R19. A script never takes an error for success.** It exits with a code other than zero when a tool cannot
run, a file is missing, or output is not understood.

**R20. A feature is merged when** each of these is done, or listed in `docs/LIMITATIONS.md` with a reason:

- [ ] The specification covers safety, time limits and events in the environment.
- [ ] Every outside call has a timeout, with a test that makes it fire.
- [ ] A test cancels it at every step.
- [ ] A test makes each dependency hang, and looks for leaks.
- [ ] There is a deterministic simulation with an independent checker.
- [ ] The design model is updated, if the queue or the writer changed.
- [ ] A planted bug is caught by each new checker.
- [ ] New scripts exit with a code other than zero on errors.

## Practice

- `Map` and `Set` can be made slow by whoever chooses the keys. For keys from senders, sort, or limit how many there
  are, or use `std.SecureMap` outside the core.
- Before a commit: `blood check`, `blood lint` and the tests of the changed packages. Before a release:
  `blood/scripts/check.sh`.
- Name the SPEC ID in the name of a test or in its comment.
- Keep Devour light. Use a package only for core work that is risky to write yourself (HTTP, SQLite, parsers of
  untrusted input), from the same Blood release, and never in `acore`. Say why in the commit.
- Do not copy code from projects whose license does not allow it.
- The limits in SPEC §10 are invariants. Add no buffer that can grow, no allocation for each event on the hot
  path, and no heavy dependency without a benchmark before and after.
- Motion in the terminal is only for people. Agents always get plain text and `--json`.
