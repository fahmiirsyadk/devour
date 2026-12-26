# Contributing to Devour

Thank you for helping. This page says how to report a problem, set up the project, and send a change.

## Report a bug

Open an issue with:

- the output of `devour version`, and your Linux distribution;
- what you did, what you expected, and what happened;
- the smallest data that shows the problem. Remove anything secret first.

## Suggest a feature

Look at the [roadmap](ROADMAP.md) first, then open an issue that describes the problem you want to solve.
Please do this before you write a large change.

## Set up

You need Linux on x86-64 and [Blood 0.0.23](https://github.com/anomalyco/blood/releases) on your `PATH`. New to
Blood? Run `blood guide`. The full checks also need `strace`, `openssl`, `curl` and user namespaces.

```bash
cd blood
blood check
blood pkg fetch   # once: gets the packages in package.lock
blood build devour.main --release --opt s --strip-blame -o ./devour-bin
```

The first optimized build takes several minutes.

| Folder | Contents |
|---|---|
| `blood/` | the program and its tests, see [blood/README.md](blood/README.md) |
| `docs/` | documentation |
| `landing/` | the website |
| `release/` | the installer, and what builds a release |

## Make a change

Follow the working rules in [AGENTS.md](AGENTS.md) (specification first in [SPEC.md](SPEC.md), no I/O in
`acore`, Blood-only without `unsafe`, timeouts on outside calls, and honest coverage in
[docs/LIMITATIONS.md](docs/LIMITATIONS.md)).

## Test

```bash
cd blood
blood test --release acore -k "I3"     # one package, tests whose name contains I3
./scripts/check.sh                     # everything; slow the first time
```

Run `blood check`, `blood lint`, and the tests of the packages you changed before you commit, and
`blood/scripts/check.sh` before you open a pull request.

## Send a pull request

- One topic for each pull request.
- Write commit subjects as commands: "Pause alerts for a time", not "Paused alerts".
- Say what you tested, and what you did not.

## Make a release

For maintainers. `release/build.sh <new folder>` makes a static program that runs on every Linux; it needs `musl-dev`.

1. Set `VERSION` in `blood/devour/main.blood`, and commit it.
2. Push a tag such as `v0.1.0`. GitHub builds for x86-64 and arm64, tries the programs on old systems, and makes a draft.
3. Read the draft, and publish it as a normal release: `devour update` and the installer look only at the *latest* one,
   and GitHub never calls a pre-release the latest.
