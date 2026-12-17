# Review discipline

These rules keep a review short and make it end. Each rule comes from a measured loss of time.
Read this file before you plan a large review or start a second round.

## Review in rolling phases

Do not review several phase plans of one large plan at one table.
In a test, 12 plans (49,873 lines) were written in parallel and reviewed at one table. The review took 8 hours.
Most findings were names that did not match between plans.

Follow these steps:

1. One author writes a roadmap and a glossary of cross-phase names first. A cross-phase name is a table, a type, an endpoint, an event, or a config key that two phases use.
2. Write the full plan for the current phase only.
3. Review that plan, code it, and merge it green.
4. Write the plan for the next phase. Take its cross-phase names from the merged code (`file:line`), not from the roadmap.
5. Review one phase plan per table. Give the merged code of earlier phases as reading material.
6. Keep a phase plan under about 1,500 lines. Split a phase that grows past this size.

Two phases run in parallel only when all of these are true:

- Neither phase depends on the other.
- They share no glossary name.
- Their owned paths do not overlap.
- They share no resource, such as a database, a port, or a lock.

The engine enforces the first rule for one case. A `run` or `preflight` with `--stage plan` exits with code 2 when the material holds two or more files named `*-plan.md`.
The exit happens before any seat starts and before a run directory exists. No flag turns this guard off.
To review one phase, name its plan: `--target <file>`.

## Circuit breaker

A material gets one full round and at most two verify rounds. The total time is about 90 minutes.
The engine caps the time of one `run` with `review.maxMinutes` (default 90, `0` turns it off). Read `configuration.md` for the key.
`patch-review` and `verify` have no time cap. Count their rounds yourself.
At the cap, the run stops with verdict `BLOCK` and `stopped: "time cap"` in `result.json`.

At the cap, or when a command prints `Not converging`, do these steps:

1. Stop the loop.
2. Report the open items and the cost so far.
3. Propose a smaller material.
4. Never start a fourth round.

Read where the findings sit. When most of them quote text that the previous fix added, the loop does not converge.

Read the kind of each finding, not its severity label:

- A design defect is fixed in the spec.
- An implementation defect that a test catches in five minutes becomes a test case.

When two rounds in a row return implementation defects only, stop. Record "stopped by decision, not PASS".

## FIND is a candidate list

The FIND stage gives candidates. It does not give verdicts.
Never run a second FIND before the first round has a ruling. This holds also for a second FIND with another model.
In a test, three full rounds on one spec gave 9, 6, and 5 blocking items. Most of them sat inside the text that the previous fix added.
After a ruling, use `verify`. It sends only the fix to the seats.

## Material is the delta

Put these in the material:

- The diff of the change.
- New files in full.
- A README that states the decisions already taken.

Leave these out:

- Generated files that repeat a source already in the material.
- Bodies that did not change.
- Mechanical renames. Write one line that names the rename and the test that covers it.

Text that a previous table cleared stays out of the material. If seats need it as context, pass it as reference only.
In a test, a material of 17,474 lines (48% repeated) kept seats busy for more than 13 minutes. The delta of the same change was about 2,000 lines.

## Prove the fan-out input

Before a fan-out spends time:

1. Prove that the material reached a seat. Read the prompt or the transcript of one seat.
2. Probe each model with one real call. A model in a list is not always a model that the key can call.
3. Freeze the material until the last seat ends. Do not edit a file that seats read.

After the fan-out:

1. Read the report of every seat.
2. Treat a seat with zero findings, or with no `file:line`, as a coverage gap. Its own gap section can say otherwise.
3. Open every critical and important `file:line` before the next stage. Free models invent about 5 to 10 percent of their findings.

Use the swarm route for FIND only. The debate stages need seats that can answer each other.
Use one supervisor for each run. Never start one watcher for each seat.
