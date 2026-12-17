# Security root causes for code review

The `rt-attacker` seat walks this list when the material moves money, issues or checks tokens, looks up objects
by id, or fetches a URL. Each line is a question to ask of the code, not a finding: a finding still needs a
reachable attacker (seat exit criteria).

Source: the "Common Root Causes" sections and the triage gate of
[Claude-BugHunter](https://github.com/elementalsouls/Claude-BugHunter) at `c50d32fe4e65`, by Sachin Sharma,
content under CC BY 4.0. Adopted 2026-11-28, rewritten for defensive code review. Every payload, request sample
and attack command was cut: offensive strings on disk can trip an endpoint antivirus.

## Money, balances, counters

- Check-then-act in two statements: state read, then written. Look for the atomic form: a conditional
  `UPDATE ... WHERE state = expected` with the affected-row count checked, a row lock, or a unique constraint.
- A counter changed in application memory and saved, instead of one atomic `UPDATE`.
- Optimistic concurrency with no version check on the write.
- Eligibility checked in one service, step or request, and the action done in another (or in a background job)
  with no shared transaction or lock.
- Duplicate protection only in the client (a disabled button).
- A cached "already done?" answer that can be stale while the first write is in flight.
- Debit, credit and fee written as separate statements outside one transaction.
- An idempotency key stored or logged but not checked before the write.
- An amount, price or fee taken from the request instead of recomputed from the server's own source.
- A money or decimal value that falls back to a float path on edge input: exponent notation, a very long
  string, negative, zero.
- Ownership checked on the destination account but not on the source account.
- A payment or partner callback accepted without verifying its signature.

## Object access and tenants

- A lookup by id without the caller's owner, tenant or partner in the same query.
- A route-level "is authenticated" check with no object-level "owns this object" check.
- An owner, org or partner id taken from the request body and used as is.
- Protection on one verb or one entry point; another verb on the same path, or a second entry point, skips it.
- A protected object reachable through a reference inside another object the caller can read.
- Authorization checked at creation, not at use; a token or invite still valid after the right is revoked.
- A per-user check present and the per-tenant or per-partner check missing.
- Field authorization done per top-level query, not per type: a sensitive field returned nested in another
  response.
- An admin input type reused by the public call, with extra optional fields that nothing strips.

## Authentication and tokens

- A JWT verifier that takes the algorithm from the token header instead of a fixed allow-list, accepts an
  asymmetric public key as an HMAC secret, or fetches the key from a location the token names.
- Audience, issuer or issuance context not checked, so a token from a lower-trust context works in a higher one.
  Two partners on one audience accept each other's tokens.
- Two authentication paths to one resource with different rules (a UI login disabled, an API that still takes
  credentials).
- A session store or signing secret shared across trust levels.
- Signed content and evaluated content read by different parsers (XML canonicalization, duplicate JSON keys).
- OAuth: redirect URI matched by prefix or domain, not exactly; `state` or nonce not checked on the server; step
  order (verify, then grant) not enforced on the server; a token in a URL on a page that makes outbound
  requests; accounts keyed on `sub` without the issuer.
- A rate limit or burst counter keyed on a forwarded header that the caller sets, not on the trusted peer.

## Outbound URLs

- A caller-controlled URL fetched with no destination check.
- The allow-list checked on the first URL while the client follows redirects to another host.
- The host parsed by one parser and connected by another: a backslash, space or control character in the
  authority, or a Unicode host against its punycode form. The safe pattern: fail closed on an ambiguous
  authority, compare the IDNA A-label, deny wins over allow, default deny.
- Error text, timing or size that differs for internal and external hosts.
- A file parser (XML entities, remote schemas) that fetches URLs.

## Which layer answered

A rejection does not show which layer produced it. A body parser, sanitizer, schema filter, WAF or outer proxy
that runs before authentication returns 400 or 403 to a malformed or anonymous request, and that looks the same
as "authentication passed, validation failed".

- In code: read the middleware order (in ASP.NET Core, the order of the `Use*` calls at host startup). If input
  validation runs before authentication, a 400 to an anonymous request proves nothing about authentication.
- In a test or a log: compare with the simplest well-formed request. An error is a signal only when it names a
  domain field after a well-formed request.
- An edge or proxy block is not an origin response.

## Before raising a finding

- Write the steps: who the caller is, what they send, what they get back. If the request cannot be written, it
  is not a finding.
- A 200 status is not impact. Show another identity's data or a changed balance, in a test with benign input.
- An action that only an administrator can take is not an attacker path unless a non-admin can reach it.
- Read the design documents and the recorded decisions: behavior documented as intended is not a finding.
