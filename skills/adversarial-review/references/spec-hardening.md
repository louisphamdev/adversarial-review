# Spec hardening

Use this method on a spec before the plan stage. It moves the review to the time when a fix costs one paragraph.
The author writes the spec against the same lists that the table uses to judge it.

## One subsystem per spec

If a spec changes several independent parts, split it first. A table over a bundle finds defects at every seam, round after round.

## FF1: interface and contract registry

List every unit that the spec defines in one table. A unit is a module, a function, a type, an event, an endpoint, a message, or a config key.
A unit that the spec uses but the table does not list is a finding.

| Unit | Shape | Inputs | Outputs | Errors | Invariants | Consumers |
|------|-------|--------|---------|--------|------------|-----------|

Then run these cross-checks:

- Defined before used: every name in the spec has a row.
- Producer and consumer match: the consumer assumes only what the producer states. This covers types, null values, order, and error shape.
- No contradiction: two sections never give one unit two shapes.
- One name for each concept.
- Errors are part of the contract: every unit states what it does on failure.

## FF2: edge cases and failures

Walk this list for every unit and flow:

- empty, null, zero
- minimum, maximum, overflow
- unicode and very large input
- concurrency and order
- partial failure and rollback
- retry and idempotency
- timeout and slow dependency
- missing permission
- resource exhaustion
- duplicate, replay, and out-of-order events

Every row has an answer. A blank row is an assumption that nobody examined.
Write how the design handles the case, and name the unit from FF1. Or write "N/A because ..." and give the reason.
The table tests each "N/A because ..." as a claim.

## FF3: requirement coverage

Make a table with two columns: the requirement and the unit that meets it.

- Forward: every requirement maps to at least one unit. An empty cell is a gap.
- Reverse: every unit traces back to a requirement. A unit with no requirement is scope creep. Cut it.
- No design behavior contradicts a stated requirement.

## FF4: owner and time record

FF1 to FF3 do not ask who owns the state or in what order things happen. Many costly design defects sit there.
Write this block into the spec. Every line must have an answer without opening a source file.

```text
owner:        the ONE component that accepts writes to this state
command path: entry point -> owner
derived:      what is projected from the owner, and where it is read
ordering:     event order, idempotency key, stale-result rule, retry boundary
consumers:    who reads it, and by which delivery kind
reading set:  the contracts, spec sections, and tests that are enough to implement this
```

Reject these shapes on sight. Each one is a design fault, not a review comment:

- Two components accept the same command, or two claim the same state field.
- A client keeps a second accepted queue, cache, or derived truth.
- A new helper, adapter, cache, or event bus duplicates a path that already exists.
- A pure decision layer reaches for IO, a clock, a process, or the network.
- A cross-module import exists only to avoid declaring a contract.
- A timeout hides a synchronization problem.
- A broad refactor touches unrelated modules and states no migration boundary.

Each answer is a claim that the table tests, the same as an "N/A because ..." in FF2.

FF4 is adapted from `zai-org/ZCode`, `.agents/skills/architecture-governance/references/ai-guidance.md` (Apache-2.0).
The delivery line of that source is product specific. It was replaced by `consumers`.

## Run the table and fix

1. Pass a reading set: every file that the spec changes or relies on, in every layer. A layer that round 1 does not read comes back in round 2 as a new finding.
2. Save a copy of the spec at the time of the ruling. The `verify` stage needs the exact text that the table cleared.
3. Run the spec table once.
4. Fix every critical and important item inline in the spec. Cut before you add: remove or simplify the mechanism first. Add a new unit only when no cut meets the `done when`, and name each new unit in the fix note.
5. Run `verify`. Seats read only the change. Do not run a second full table on the same material.

When the spec passes, the plan stage receives the spec as reference material. A finding about spec text is set aside at that stage.
A plan task that contradicts the spec is still a plan finding.
Read `review-discipline.md` for the circuit breaker.
