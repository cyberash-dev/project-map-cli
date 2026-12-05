# `project-map-cli` — Detection rework

Specification of the endpoints/interactions detection rework.

This file is declared under `partitions["project-map"].sandbox_paths`.
That exemption is what lets a record of a phase nobody has started stay
`proposed` without failing `sdd ready`; it says nothing about the
records that have since been approved. A record is promoted in place
rather than moved: its phase writes the Red tests carrying
`@covers <id>`, then `sdd approve` and `sdd finalize` flip it here.

Read `lifecycle.status`, not the file name. An approved record in this
file governs the implementation exactly as one in `spec/spec.md` does.

Phase-to-record mapping, with the status each phase's records now hold:

| Phase                                               | Records                                                       | Status                |
| :-------------------------------------------------- | :------------------------------------------------------------ | :-------------------- |
| A — determinism core and the analysis-unit boundary | CTR-004, CTR-006, CTR-007, CTR-008, INV-003, POL-003, DLT-004 | approved, implemented |
| B — OpenAPI inbound and artifact emission           | CTR-005, BEH-005, BEH-007, GA-002, SUR-003, DLT-005, DLT-008  | approved, implemented |
| B — check mode and the opt-in sections              | BEH-006, DLT-006, DLT-007, CON-001                            | approved, implemented |
| C — indexes and the intraprocedural normalizer      | BEH-008, INV-004                                              | approved, implemented |
| D — router value identity                           | BEH-009                                                       | approved, implemented |
| E — declared sinks and the record lattice           | BEH-010, BEH-011, INV-005, DLT-012                            | approved, implemented |
| F — shared-library halves and coverage              | BEH-012, BEH-013, DLT-014                                     | approved, implemented |

The implementation bindings of the approved phases, project-map:IMP-006
through project-map:IMP-010 and project-map:IMP-012, live in
`spec/spec.md` so that the §16 footprint claims their modules.

Phase A, both halves of phase B, and phases C, D, E and F are approved
and implemented.

A Delta and the edit it authorizes travel together: the amendment to an
approved record in `spec/spec.md` is made in the commit that finalizes
its Delta, never earlier. Until then the approved record keeps
describing the code as it stands. `sdd finalize` applies a declared
`surface_impact` itself, so a Surface bump needs no hand edit.

---

## 5. Surfaces

```yaml
---
id: project-map:SUR-003
type: Surface
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-07-28T10:56:23.553Z
    change_request: detection rework phases A and B
    scope: first-time-approval
partition_id: project-map
name: project-map/detection-facts
version: "3.1.0"
boundary_type: generated_published_artifact
members:
  - project-map:CTR-006
  - project-map:CTR-007
  - project-map:CTR-008
  - project-map:GA-002
  - project-map:CTR-010
consumer_compat_policy: semver_per_surface
notes: |
  The facts artifact is committed into consumer repositories and read by
  the linker, a separate tool that joins per-repository facts across
  services. It is a Surface separate from project-map:SUR-002 because
  the two artifacts carry opposed comparison contracts: the map document
  carries a timestamp and compares modulo the normalization of
  project-map:INV-001, while the facts artifact carries no timestamp and
  compares byte for byte.
  v2.0.0 — breaking: `analysis_unit_digest` covers the three
  configuration sections project-map:CTR-004 declares, rather than the
  whole configuration document. Every value of it changes once; see
  project-map:DLT-030.
  v3.0.0 — breaking: `analyzer_build_digest` and
  `adapter_registry_digest` are two values computed from two
  preimages, and the analyzer value covers the provenance of the
  pinned parser set. Both change once; see project-map:DLT-033.
---
```

```yaml
---
id: project-map:SUR-004
type: Surface
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-08-04T08:31:26.285Z
    change_request: govern the installed package
    scope: first-time-approval
partition_id: project-map
name: project-map/package
version: "1.0.0"
boundary_type: generated_published_artifact
members:
  - project-map:CTR-009
consumer_compat_policy: semver_per_surface
notes: |
  The npm package as a consumer installs it. It is a Surface separate
  from project-map:SUR-001 because the two answer different questions: a
  consumer of the CLI Surface asks what a command does, and a consumer
  of this one asks whether the command exists after `npm install` and on
  which Node it runs.
  Its boundary type is the published-artifact one: the tarball is built
  by the release, not written by hand, and a consumer receives it rather
  than calls it.
  Version tracks the implementation version at the time this Surface was
  first authored, which is the 1.0.0 release that raised the question.
---
```

---

## 6. Requirements

```yaml
---
id: project-map:BEH-005
type: Behavior
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-07-28T10:56:23.356Z
    change_request: detection rework phases A and B
    scope: first-time-approval
partition_id: project-map
title: build — emit the detection facts artifact and its sidecar
given: |
  - a configuration that validates against project-map:CTR-002 and
    resolves an analysis unit per project-map:CTR-004
  - <config.output.facts> is a string
when: user runs `project-map build` without --check
then: |
  process exit code is 0; the tool writes the verifiable facts artifact
  to path.resolve(<project_root>, <config.output.facts>), and writes the
  sidecar beside it, at the artifact path with a trailing ".json"
  removed when present and ".meta.json" appended. The artifact conforms
  to project-map:CTR-006 and is serialized per project-map:CTR-008.
  The artifact carries no timestamp and no build duration; both live in
  the sidecar, which no comparison reads.
  When <config.output.facts> is null the tool writes neither file, and
  the map document of project-map:BEH-001 is unaffected either way.
negative_cases:
  - <config.output.facts> is null => neither artifact nor sidecar written
  - detection yields an empty fact set => the artifact is still written,
    carrying an empty facts array and its fingerprints
out_of_scope:
  - the markdown map document, which project-map:BEH-001 governs
  - the baseline suppression file, which no build path reads
applicability:
  invariant_to_all_axes: true
concurrency_model:
  actor_concurrency: single_per_process
  read_consistency: strong
  idempotency: none
  time_source: wall_clock:unbounded
data_scope: all_data
policy_refs:
  - project-map:POL-001
  - project-map:POL-002
  - project-map:POL-003
test_obligation:
  predicate: |
    Running build over a fixture whose configuration sets output.facts
    writes the artifact and the sidecar at the resolved paths; running
    build with output.facts null writes neither.
  test_template: integration
  boundary_classes:
    - output.facts null versus set
    - a fixture yielding facts versus a fixture yielding none
    - output.json null versus set alongside output.facts
  failure_scenarios:
    - a timestamp or duration rendered into the artifact
    - the sidecar written when output.facts is null
    - the artifact omitted when the fact set is empty
---
```

```yaml
---
id: project-map:BEH-006
type: Behavior
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-07-29T10:17:34.106Z
    change_request: detection rework phase B tail
    scope: first-time-approval
partition_id: project-map
title: build --check — compare the facts artifact byte for byte
given: |
  - a configuration whose <config.output.facts> is a string
  - an artifact committed at the resolved path
when: user runs `project-map build --check`
then: |
  the tool writes no path. It compares the freshly built artifact
  against the committed bytes with no normalization applied to either
  side, and the check report names the failure class. Process exit code:
    0  the committed bytes equal the built bytes
    1  the two differ in any byte
    3  the committed artifact's analyzer_build_digest or its adapter
       registry digest differs from the running build's
    4  the build raised a mandatory check diagnostic, which is
       selector_unresolved or marker_invalid
  Exit code 3 outranks exit code 1: a fingerprint difference accounts
  for every byte difference downstream of it, so the report names the
  fingerprint rather than the content.
  Exit code 4 is independent of the committed bytes and of any baseline.
  A config-time error exits 5 before any build runs, per
  project-map:CTR-001.
  When <config.output.facts> is null, check mode compares the map
  document alone, exactly as project-map:BEH-002 states.
negative_cases:
  - the committed artifact is absent => exit 1, reported as drift
  - only the sidecar differs => exit 0, because check mode never reads it
out_of_scope:
  - the unclassified ratchet, which no command in this specification runs
applicability:
  invariant_to_all_axes: true
concurrency_model:
  actor_concurrency: single_per_process
  read_consistency: strong
  idempotency: none
  time_source: none
data_scope: all_data
policy_refs:
  - project-map:POL-001
  - project-map:POL-002
  - project-map:POL-003
test_obligation:
  predicate: |
    For each declared exit code, a fixture that triggers exactly that
    condition yields that code, and no path under the fixture is opened
    for writing.
  test_template: integration
  boundary_classes:
    - artifact equal, artifact drifted, artifact absent
    - fingerprint mismatch coincident with a byte difference
    - a mandatory check diagnostic over an otherwise equal artifact
    - output.facts null
  failure_scenarios:
    - exit 1 reported where the fingerprint is the cause
    - a sidecar difference reported as drift
    - a write performed while --check is set
---
```

```yaml
---
id: project-map:BEH-007
type: Behavior
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-07-28T10:56:23.422Z
    change_request: detection rework phases A and B
    scope: first-time-approval
partition_id: project-map
title: detection — a declared OpenAPI inventory emits facts independent of code
given: |
  - the `openapi.serves` list carries at least one entry whose spec locator
    resolves inside the analysis unit and whose contract_id is declared
when: detection runs over the analysis unit
then: |
  every (path, method) pair of every served specification emits one
  inbound endpoint fact. Its canonical path is
  canonicalize(mount + basePath + spec path) per project-map:CTR-007,
  with each component applied exactly once and no de-duplication of
  repeated segments. Its contract_refs carries
  {contract_id, operation_id}, where operation_id is the specification's
  operationId when that value is present and unique in the document, and
  otherwise the method joined to the canonical path. Its provenance
  carries "openapi".
  The inventory is emitted whether or not a code registration for the
  same route exists: inventory facts neither suppress nor are suppressed
  by a registration found in code. Where both exist for one semantic
  core they merge per project-map:CTR-006.
  A served route that no code registration reaches carries handler typed
  unknown and raises the diagnostic openapi_route_not_in_code. The
  handler value is never fabricated from a member name.
negative_cases:
  - a specification version outside OpenAPI 3.0 and 3.1 => the diagnostic
    openapi_spec_unreadable and no inventory fact from that entry
  - two different contract_ids on one canonical route => one fact
    carrying both contract_refs, which is not a conflict
out_of_scope:
  - the `openapi.consumes` entries and generated-client outbound operations
  - Swagger 2.0 ingest and its basePath composition branch
applicability:
  invariant_to_all_axes: true
concurrency_model:
  actor_concurrency: single_per_process
  read_consistency: strong
  idempotency: none
  time_source: none
data_scope: all_data
policy_refs:
  - project-map:POL-002
  - project-map:POL-003
test_obligation:
  predicate: |
    A fixture serving two specifications emits one fact per declared
    (path, method) pair with the declared contract_id, and emits them
    when the fixture contains no route registration at all.
  test_template: integration
  boundary_classes:
    - operationId present, absent, duplicated within one document
    - mount set versus empty
    - one route served under two contract_ids
    - a route present in the specification and absent from code
  failure_scenarios:
    - a repeated path prefix collapsed by a de-duplication heuristic
    - an inventory fact suppressed because code carries no registration
    - a handler value derived from a member name
---
```

```yaml
---
id: project-map:BEH-008
type: Behavior
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-07-28T15:15:57.726Z
    change_request: detection rework phase C
    scope: first-time-approval
partition_id: project-map
title: detection — a route is composed from a declared registration form
given: |
  - a registration expression whose callee resolves, by import
    provenance inside the analysis unit, to a built-in router adapter or
    to a `detect.inbound.routers` entry
when: detection runs over the analysis unit
then: |
  the canonical route is the ordered composition of the declared prefix
  source, the registration's path argument, and the segments the adapter
  contributes, folded by the value normalizer of project-map:CTR-007 and
  canonicalized by its path grammar.
  The HTTP method is taken from the adapter's declared verb source. When
  that source is the handler declaration's own members, the members
  inherited through the class hierarchy proven inside the analysis unit
  are included, so a handler that declares no verb member and inherits
  one resolves to the inherited verb.
  A prefix or path segment the normalizer cannot fold to a value becomes
  a typed hole, never a guessed literal.
negative_cases:
  - a member whose identifier matches a router member but whose callee
    does not resolve to the adapter's origin => no fact
  - a locally shadowed same-name symbol that does not originate from the
    adapter's module => no fact
  - a registration whose handler declaration lies outside the analysis
    unit => the fact is emitted with handler typed
    unknown(cross_boundary)
out_of_scope:
  - routers composed by value identity, which project-map:BEH-009 governs
applicability:
  invariant_to_all_axes: true
concurrency_model:
  actor_concurrency: single_per_process
  read_consistency: strong
  idempotency: none
  time_source: none
data_scope: all_data
policy_refs:
  - project-map:POL-002
  - project-map:POL-003
test_obligation:
  predicate: |
    Every registration in a fixture that mixes a prefixed form, an
    unprefixed form, an aliased import of the same form, and a spread of
    a route tuple resolves to its declared route and verb, and the verb
    of a handler that declares none is the inherited one.
  test_template: integration
  boundary_classes:
    - prefix declared as a class constant versus absent
    - verb declared on the handler versus inherited
    - path carrying a framework parameter syntax
    - an alias import and a re-export of the registration symbol
  failure_scenarios:
    - a fact produced by a member name alone
    - an inherited verb missed because the hierarchy crosses files
    - a runtime path segment rendered as a literal
---
```

```yaml
---
id: project-map:BEH-009
type: Behavior
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-07-28T16:37:52.995Z
    change_request: detection rework phase D
    scope: first-time-approval
partition_id: project-map
title: detection — a route is composed by router value identity
given: |
  - registrations whose receiver expression resolves, by intraprocedural
    def-use inside the analysis unit, to a router value constructed by a
    recognized router constructor
when: detection runs over the analysis unit
then: |
  each registration is attributed to the router VALUE its receiver
  resolves to, never to the receiver's declared type. Identity
  propagates through the adapter's built-in identity-preserving members
  and through every member declared in
  `detect.inbound.routers[].identity_preserving`, including the binding
  of the identity into the first parameter of a function literal passed
  as an argument, which attributes registrations written inside a
  grouping closure to the outer router.
  A router value that passes through a helper declared nowhere, and a
  router selected dynamically, each yield a fact typed unresolved. Their
  registrations are never merged into the registrations of every other
  router sharing the same type.
negative_cases:
  - the receiver is a field or a property of the router value rather than
    the router value itself => no fact
  - the receiver was never bound to a router construction => no fact
  - a middleware that short-circuits a request without registering a
    route => no fact
out_of_scope:
  - routers composed from a declared registration form, which
    project-map:BEH-008 governs
applicability:
  invariant_to_all_axes: true
concurrency_model:
  actor_concurrency: single_per_process
  read_consistency: strong
  idempotency: none
  time_source: none
data_scope: all_data
policy_refs:
  - project-map:POL-002
  - project-map:POL-003
test_obligation:
  predicate: |
    A fixture whose routers are mounted through a declared
    identity-preserving builder, and whose registrations sit inside a
    grouping closure that shadows the router identifier, yields exactly
    the mounted route set; a fixture calling a same-named member on a
    non-router receiver yields no fact.
  test_template: integration
  boundary_classes:
    - registration on the constructed value directly
    - registration after a declared identity-preserving member
    - registration inside a grouping closure that shadows the name
    - registration on a router reached through an undeclared helper
    - a same-named member on a receiver that is not a router
  failure_scenarios:
    - registrations of two distinct routers merged by shared type
    - a non-router receiver accepted because the member name matches
    - a route lost because the router passed through a declared helper
---
```

```yaml
---
id: project-map:BEH-010
type: Behavior
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-07-29T07:46:48.049Z
    change_request: detection rework phase E
    scope: first-time-approval
partition_id: project-map
title: detection — the outbound classification ladder
given: a call site inside the candidate universe of project-map:BEH-013
when: detection runs over the analysis unit
then: |
  the first tier whose structural matcher claims the site wins, and the
  winning tier is recorded as the fact's provenance:
    1  a call into a declared generated_module          => "generated"
    2  a call whose callee resolves by import provenance
       to a built-in transport sending API              => "transport"
    3  a call to a member of a declared sink, factory,
       or registry, reached directly or through a
       subclass of the declared base type               => "declared"
    4  no tier claims the site                          => a diagnostic
  A claimed site emits a fact even when extraction leaves fields
  unresolved, and an unresolved extraction never falls through to a
  lower tier.
  Tier 2 anchors the fact at the SENDING call. A request that is
  constructed and reaches no sending call emits no fact; a construction
  paired with a reachable send emits exactly one fact, anchored at the
  send, with the construction contributing method and URL through
  def-use.
  Call sites inside the method spans listed in a sink's `call[]`, and
  inside declared generated-client bodies, emit no separate fact: their
  transport is the mechanism of the claiming sink, not an operation of
  its own. A transport call from a different member of the same type is
  not excluded.
  Emission happens once per maximal statically resolved root-to-sink
  proof path, keyed by its source anchor. Shared intermediate wrappers
  emit nothing.
negative_cases:
  - a request builder with no reachable send => no fact
  - a transitively reachable tracing exporter for another protocol =>
    no fact of that protocol
  - a member whose identifier matches a sink member but whose receiver
    type is not proven => no fact, and a diagnostic within the universe
out_of_scope:
  - queue producers and consumers
  - generated-client operations declared through `openapi.consumes`
applicability:
  invariant_to_all_axes: true
concurrency_model:
  actor_concurrency: single_per_process
  read_consistency: strong
  idempotency: none
  time_source: none
data_scope: all_data
policy_refs:
  - project-map:POL-002
  - project-map:POL-003
test_obligation:
  predicate: |
    For each tier, a fixture exercising that tier yields a fact carrying
    that provenance; a construct-without-send fixture yields none; a
    construct-and-send fixture yields exactly one.
  test_template: integration
  boundary_classes:
    - each ladder tier
    - construction without send, construction with send
    - a transport call inside a sink member versus in a sibling member
    - a wrapper chain of depth three versus depth four
  failure_scenarios:
    - two facts emitted for one construct-and-send pair
    - a sink's internal transport emitted as a second operation
    - an unresolved claim falling through to a lower tier
---
```

```yaml
---
id: project-map:BEH-011
type: Behavior
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-07-29T07:46:48.109Z
    change_request: detection rework phase E
    scope: first-time-approval
partition_id: project-map
title: detection — the destination of an HTTP outbound variant
given: an outbound call site claimed by project-map:BEH-010
when: the destination of an HTTP variant is resolved
then: |
  the destination is resolved by an ordered ladder. The first APPLICABLE
  step that yields a value wins, and the winning step is recorded in
  `destination.binding`:
    instance            the receiver resolves by def-use to a
                        construction inside the analysis unit; the
                        declared target selector is applied to that
                        construction
    owner_construction  applicable only when the receiver is the
                        enclosing declaration's own instance; every
                        construction of the enclosing type inside the
                        unit is collected and the results are combined
                        as correlated variants
    owner_declaration   applicable only when the previous step found no
                        construction or only unknown ones, and the
                        declaration anchor of the enclosing type, or of
                        an ancestor in its locally proven hierarchy, is
                        inside the unit; the most derived ancestor that
                        binds the selector wins
  A step that is inapplicable consumes no traversal budget. Two bindings
  of the selector in one declaration raise selector_unresolved.
  When no step yields a value the destination is typed unknown with a
  reason from the closed enum of project-map:CTR-007: cross_boundary
  when the enclosing type's declaration lies outside the unit,
  open_world_dispatch on a dynamically selected receiver, depth_exceeded
  on budget.
  `destination.binding` is evidence. It is excluded from the fact-id
  preimage of project-map:CTR-008 and from the semantic core of
  project-map:CTR-006, so it never splits a core and never blocks a
  merge.
negative_cases:
  - two instances of one client type constructed with different config
    keys => two facts carrying different destinations
  - one accessor returning one of several clients across branches => one
    fact whose variants differ in destination, resolution "ambiguous",
    never "conflicting"
  - a hard-coded absolute URL => destination kind "literal", not unknown
out_of_scope:
  - resolving a config key to its per-environment value, which the
    linker performs
applicability:
  invariant_to_all_axes: true
concurrency_model:
  actor_concurrency: single_per_process
  read_consistency: strong
  idempotency: none
  time_source: none
data_scope: all_data
policy_refs:
  - project-map:POL-002
  - project-map:POL-003
test_obligation:
  predicate: |
    For each ladder step, a fixture whose only applicable step is that
    one yields a destination carrying that binding; two instances of one
    type with different config keys yield two distinct destinations.
  test_template: integration
  boundary_classes:
    - each ladder step, and the exhausted ladder
    - two instances of one type with different keys
    - a finite branch set over several clients
    - a target declared on an ancestor inside the unit versus outside it
  failure_scenarios:
    - a finite branch set reported as conflicting
    - two instances collapsed to one destination
    - destination.binding included in the fact-id preimage
---
```

```yaml
---
id: project-map:BEH-012
type: Behavior
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-07-29T12:46:32.189Z
    change_request: detection rework phase F
    scope: first-time-approval
partition_id: project-map
title: detection — the two halves of a shared-library operation
given: |
  - a client type carrying a `module_id` declared in
    `detect.outbound.module_ids`
when: detection runs over the analysis unit
then: |
  the library's own run emits the library half: one outbound operation
  per operation member of that type, carrying module_id and
  callee_operation taken from the member declaration, and an HTTP
  destination typed unknown(operation_in_library_root) where the library
  binds no concrete target.
  A consumer's run emits the consumer half for each call whose local
  type identity carries a module_id: owner_operation is the enclosing
  consumer operation; the destination follows the ladder of
  project-map:BEH-011; operation.path is typed
  unknown(operation_in_library); module_id is set; callee_operation is
  the statically resolved called member.
  callee_operation is required when module_id is non-null and null
  otherwise. A dynamically selected member yields callee_operation typed
  unknown.
  A half whose only unresolved required fields carry reason
  operation_in_library or operation_in_library_root is locally
  unresolved, and is excluded from the coverage denominator of
  project-map:BEH-013.
  Joining the two halves is the linker's work. This tool crosses no
  repository boundary and reads no operation body outside the analysis
  unit.
negative_cases:
  - a call whose local type identity carries no module_id => an ordinary
    outbound fact, with no module_id and no callee_operation
  - a library type whose target declaration is outside the unit => the
    destination stays unknown(operation_in_library_root)
out_of_scope:
  - resolving the join across repositories
  - extracting the operation bodies of a library that is not in the unit
applicability:
  invariant_to_all_axes: true
concurrency_model:
  actor_concurrency: single_per_process
  read_consistency: strong
  idempotency: none
  time_source: none
data_scope: all_data
policy_refs:
  - project-map:POL-002
  - project-map:POL-003
test_obligation:
  predicate: |
    A library fixture and a consumer fixture over one declared module_id
    both emit halves carrying the same (module_id, callee_operation)
    pair, and the consumer half carries a resolved destination when its
    target is declared locally.
  test_template: integration
  boundary_classes:
    - library half, consumer half
    - target declared locally versus only in the library
    - a statically resolved member versus a dynamically selected one
  failure_scenarios:
    - a half missing the join key
    - callee_operation set where module_id is null
    - a library operation body read from outside the analysis unit
---
```

```yaml
---
id: project-map:BEH-013
type: Behavior
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-07-29T12:46:32.250Z
    change_request: detection rework phase F
    scope: first-time-approval
partition_id: project-map
title: detection — the candidate universe, diagnostics, and coverage
given: a call or registration site inside the analysis unit
when: detection runs and no classification tier claims the site
then: |
  the site is diagnosable only when it occurs inside a transport or
  router package resolved by import provenance, or when it crosses a
  declared sink, router, or module boundary. That set is the candidate
  universe and the coverage denominator.
  A diagnosable site emits external_call_unclassified or
  external_registration_unclassified. A site outside the universe emits
  nothing: an arbitrary member call is not classified and is not
  counted.
  Diagnostics merge by the core (code, canonical_callee,
  canonical_call_shape), where canonical_call_shape is the normalized
  pair of arity and receiver type. Equal cores union their source
  anchors, and `count` is the number of DISTINCT source anchors, never
  the number of traversal visits.
  Coverage is reported per mechanism against an honest denominator. The
  inbound denominator is the declared inventory where one exists; where
  no inventory exists the inbound coverage is reported "unmeasured" and
  never as a completed fraction.
  These diagnostics are content of the artifact and depend on no
  suppression file.
negative_cases:
  - a member call outside every transport, router, and declared boundary
    => no diagnostic and no contribution to the denominator
  - one unclassified callee reached from three call sites => one
    diagnostic with count 3
out_of_scope:
  - the unclassified ratchet and its suppression baseline
applicability:
  invariant_to_all_axes: true
concurrency_model:
  actor_concurrency: single_per_process
  read_consistency: strong
  idempotency: none
  time_source: none
data_scope: all_data
policy_refs:
  - project-map:POL-002
  - project-map:POL-003
test_obligation:
  predicate: |
    A fixture with one unclassified callee reached from three anchors
    emits one diagnostic with count 3; a fixture whose unknown calls sit
    outside every boundary emits none; a fixture with no served
    specification reports inbound coverage "unmeasured".
  test_template: integration
  boundary_classes:
    - inside the universe versus outside it
    - one anchor versus several anchors on one core
    - inventory present versus absent
  failure_scenarios:
    - inbound coverage reported as a full fraction with no inventory
    - count reporting traversal visits
    - an arbitrary member call classified as an outbound operation
---
```

```yaml
---
id: project-map:BEH-014
type: Behavior
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-08-04T10:58:27.005Z
    change_request: "phase G: the unclassified ratchet"
    scope: first-time-approval
partition_id: project-map
title: build --strict — ratchet on what the baseline does not cover
given: a configuration whose detection emits diagnostics
when: build runs with --strict
then: |
  The build proceeds exactly as it would without the flag: the same
  artifact, the same document, the same write set. The flag adds a
  verdict and nothing else.
  Every diagnostic whose core the baseline lists is suppressed. A
  diagnostic the baseline does not list is new, and the run exits 6. A
  baseline entry matching no diagnostic is stale, and the run exits 6
  for that alone, so a baseline cannot rot into a blanket suppression.
  On a non-zero verdict the run writes the cores it would have needed,
  canonically serialized, to stdout, so a reader can redirect them into
  the baseline file rather than transcribe them.
  With no baseline configured, --strict ratchets against the empty set:
  a repository with any diagnostic exits 6 until it records one.
  --strict never suppresses a mandatory check diagnostic. Those fail
  check mode on their own terms per project-map:BEH-006, and a baseline
  that lists one is stale by this rule.
negative_cases:
  - the same build without --strict, which exits on its own terms and
    reads no baseline
  - a baseline listing a mandatory check diagnostic, which is stale
    rather than effective
out_of_scope:
  - writing the baseline file, which no command does
  - suppressing a fact; the baseline reaches diagnostics alone
applicability:
  invariant_to_all_axes: true
concurrency_model:
  actor_concurrency: single_per_process
  read_consistency: strong
  idempotency: none
  time_source: none
data_scope: all_data
policy_refs:
  - project-map:POL-001
  - project-map:POL-003
test_obligation:
  predicate: |
    A fixture whose diagnostics the baseline covers exits 0 under
    --strict; the same fixture with one entry removed exits 6 and prints
    that core; a baseline carrying an entry no diagnostic matches exits
    6; and the artifact is byte-identical across all three.
  test_template: integration
  boundary_classes:
    - a covered diagnostic, a new one, and a stale entry
    - a baseline configured against none configured
    - a mandatory check diagnostic listed in the baseline
  failure_scenarios:
    - --strict altering a byte of the artifact or the document
    - a stale entry passing silently
    - a mandatory check diagnostic suppressed by the baseline
---
```

```yaml
---
id: project-map:BEH-015
type: Behavior
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-08-04T13:18:20.213Z
    change_request: "phase G: the enums slice"
    scope: first-time-approval
partition_id: project-map
title: build — what the enums section reports
given: a source tree in a supported language
when: the enums section is rendered
then: |
  One entry is reported per enumerated TYPE, carrying its name, the file
  that declares it, and its member names in declaration order. A type declaring no member is not reported.
  What counts as an enumerated type is per language and is decided by
  the declaration, never by a name:
  Python — a class whose bases include one the configuration lists in
  `enums.base_classes`, compared on the last dotted segment so an
  aliased import matches. Members are the class-level assignments whose
  target is a plain identifier not starting with an underscore. A class
  nested in another is named by the chain that reaches it, because that
  chain is its name: four exception classes may each declare a
  `ReasonCode`, and they are four types.
  TypeScript and JavaScript — an `enum` declaration; members are its
  assignments and bare identifiers.
  Java and Kotlin — an `enum` declaration and its constants.
  Go — a `const` block whose specs carry a named type. The entry is
  keyed on that type within its package, so two blocks typing one
  enum report one entry carrying the members of both, in the order the
  blocks appear. A repository that splits an enum across blocks gets the
  enum, not one entry per block.
  Entries are ordered by name, and where a name has more than one
  claimant each is headed as project-map:DLT-016 fixes.
negative_cases:
  - a Python class whose base is not listed, which is not an enum
    however it is named
  - a Go const block whose specs carry no type, which names no enum
  - an enumerated type declaring no member
out_of_scope:
  - member values; the section reports names alone
  - an enum a language expresses as a union of literal types
applicability:
  invariant_to_all_axes: true
concurrency_model:
  actor_concurrency: single_per_process
  read_consistency: strong
  idempotency: none
  time_source: none
data_scope: all_data
policy_refs:
  - project-map:POL-001
  - project-map:POL-002
test_obligation:
  predicate: |
    A Go fixture splitting one typed enum across two const blocks
    reports one entry carrying every member of both; two Python classes
    each nesting an enum of one name report two entries named by their
    owners; a class whose base is unlisted is not reported.
  test_template: integration
  boundary_classes:
    - one const block against two typing the same enum
    - a listed base reached directly and through an alias
    - a nested enum against a module-level one
    - a type declaring no member
  failure_scenarios:
    - two entries for one Go type split across blocks
    - two nested enums of different owners sharing one entry
    - a class recognized by its name rather than by its base
    - member order differing from declaration order
---
```

```yaml
---
id: project-map:BEH-016
type: Behavior
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-08-04T14:45:41.922Z
    change_request: "phase G: the remaining extraction slices"
    scope: first-time-approval
partition_id: project-map
title: build — what the entities, contexts, storage and workers sections report
given: a source tree in a supported language
when: those four sections are rendered
then: |
  Contexts: one entry per directory at the configured depth holding at
  least `contexts.auto.min_files` files, carrying its path and a role,
  ordered by the file count that qualified it, descending, with the path
  breaking a tie. The role is the one `contexts.auto.known_roles` maps
  the directory's own name to, and a directory the map does not name
  carries the generic role. A `contexts.custom` entry overrides both.
  Entities: one entry per declared type carrying fields and methods.
  Python and Java and Kotlin report a class; TypeScript reports a class,
  an interface, and a type alias whose right side is an object type; Go
  reports a struct. A type is reported when it declares a method or at
  least two fields, so a one-field wrapper is not an entity. Fields and
  methods are capped, and entries are ranked by
  `entities.importance` over the method count, the field count and the
  number of modules referencing the name, then trimmed to
  `entities.top_n`. Ranking ties break on name, then on source location,
  so the order is total.
  Storage: one entry per ORM table carrying its table name and the model
  that declares it, and one per migration under
  `storage.migrations_dir`, carrying its revision, the revision it
  follows, the tables it touches and a summary. The last
  `storage.last_n` migrations are reported.
  Workers: one entry per declaration matching a `workers.patterns`
  entry, carrying its name and the file that declares it. A pattern is a class-name shape
  or a decorator.
  Every one of the four reports nothing rather than an empty section
  when it finds nothing.
negative_cases:
  - a directory under `contexts.auto.min_files`, which is not a context
  - a type declaring one field and no method, which is not an entity
  - a file outside `storage.migrations_dir`, which is not a migration
out_of_scope:
  - the ranking weights themselves, which are configuration
  - inheritance beyond the names a declaration lists
applicability:
  invariant_to_all_axes: true
concurrency_model:
  actor_concurrency: single_per_process
  read_consistency: strong
  idempotency: none
  time_source: none
data_scope: all_data
policy_refs:
  - project-map:POL-001
  - project-map:POL-002
test_obligation:
  predicate: |
    A fixture reports its declared entity, its ORM table, both its
    migrations and its worker; a directory below the minimum file count
    is no context; a TypeScript interface and object-type alias are
    entities; and the ranking order is stable across two runs.
  test_template: integration
  boundary_classes:
    - a directory at the minimum file count against one below it
    - a class, an interface and an object-type alias
    - a type with one field against one with two
    - a migration inside the configured directory against one outside
  failure_scenarios:
    - an empty section rendering a heading
    - a ranking order that differs between two runs over one tree
    - a one-field type reported as an entity
---
```

---

## 7. Data contracts

```yaml
---
id: project-map:CTR-004
type: Contract
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-07-28T10:56:22.908Z
    change_request: detection rework phases A and B
    scope: first-time-approval
partition_id: project-map
title: the analysis unit and the determinism boundary
surface_ref: project-map:SUR-001
schema: |
  The analysis unit is the finite, content-addressed input whose digest
  fixes detection output. The composition root materializes it at the
  CLI input boundary; detection is a pure function of it.
  It contains:
    sources          a finite map from normalized repository-relative
                     path to exact UTF-8 bytes, plus the inclusion
                     manifest that selected them. Selection is
                     materialized at the boundary and is never
                     re-derived from a live filesystem glob. Comments
                     are retained.
    config sections  the `detect`, `openapi`, and `analysis_unit`
                     sections of the resolved configuration
    spec files       every locator referenced by `openapi`, addressed as
                     `repo:<path>` or `monorepo:<path>`, plus the
                     transitive closure of their local file `$ref`s,
                     materialized as a map from normalized locator to
                     bytes
    config documents every file the config-key declaration resolver
                     reads, by normalized repository-relative locator
                     and bytes
    registry version the pinned adapter-registry version, whose digest
                     covers the declarative data adapters and the code
                     adapters
  `repo:` anchors to the directory holding the resolved configuration
  file. `monorepo:` anchors to a monorepo root supplied explicitly to
  the CLI. Root discovery by parent traversal, sentinel search,
  environment, or VCS state is forbidden.
  The `analysis_unit` configuration block carries its own
  `sources.include`, `sources.exclude`, and `config_declarations` list,
  independent of the top-level `exclude` that selects sources for the
  map document. A configuration document enters the unit without
  entering the scanned source set.
  Type identity is proven from syntax and import provenance inside the
  unit alone: explicit annotations, constructor assignments, locally
  declared return types, and configured factory or registry bindings. A
  configured fully qualified type is matched against an import symbol
  without loading that module. Zero proofs and several proofs both yield
  a typed unknown; member-name similarity is not evidence.
preconditions: |
  the configuration validates against project-map:CTR-002 and every
  declared locator resolves inside its anchored root
postconditions: |
  detection observes no absolute path, no live filesystem, no
  environment variable, no clock, no locale, no network, no type
  environment, and no VCS state. The unit digest is a function of the
  materialized bytes alone.
external_identifiers: |
  The `analysis_unit` key and its sub-keys; the `repo:` and `monorepo:`
  locator tags; the config-time error names spec_locator_outside_repo
  and monorepo_root_unresolved.
compatibility_rules: |
  Renaming a locator tag or an `analysis_unit` sub-key is a major bump
  of project-map:SUR-001. Adding a sub-key with a default that
  preserves the prior unit is a minor bump. Widening what enters the
  unit changes the digest of every consumer's artifact and is a major
  bump.
error_taxonomy: |
  A locator resolving outside its anchored root, a locator containing
  "..", and a symlink that escapes the root are the config-time error
  spec_locator_outside_repo. A `monorepo:` locator with no explicitly
  supplied root is the config-time error monorepo_root_unresolved.
  Both are raised before any build and exit 5; neither is an artifact
  diagnostic.
applicability:
  invariant_to_all_axes: true
concurrency_model:
  actor_concurrency: single_per_process
  read_consistency: strong
  idempotency: none
  time_source: none
data_scope: all_data
policy_refs:
  - project-map:POL-001
  - project-map:POL-003
test_obligation:
  predicate: |
    Materializing one fixture twice yields equal unit digests, and
    materializing a copy of that fixture placed at a different absolute
    path yields the same digest; a locator escaping its anchored root
    exits 5 before any build output is produced.
  test_template: integration
  boundary_classes:
    - identical tree at two absolute paths
    - a source file matching the include pattern but untracked
    - a locator with "..", a symlink escape, an unanchored monorepo root
    - a config document inside the unit and outside the scanned sources
  failure_scenarios:
    - a digest that changes with the absolute path of the checkout
    - a file entering detection through a live filesystem glob
    - a config-time error surfacing as an artifact diagnostic
---
```

```yaml
---
id: project-map:CTR-005
type: Contract
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-07-28T10:56:22.968Z
    change_request: detection rework phases A and B
    scope: first-time-approval
partition_id: project-map
title: the openapi and detect configuration sections
surface_ref: project-map:SUR-001
schema: |
  Both sections are optional. With neither present, only the built-in
  adapters run.
  `openapi.serves[]` carries `spec` (a tagged locator), `contract_id` (a
  required explicit logical identity), and an optional `mount` prefix.
  `openapi.consumes[]` carries `generated_module`, `spec`,
  `contract_id`, and `target`.
  `contract_id` names one logical contract and recurs on the server and
  on every consumer of that contract; the recurrence is the join.
  Neither info.title with info.version nor a content digest is the join
  identity.
  `detect.outbound` carries `sinks[]` (`base_type`, `call[]`,
  `path_arg`, `method`, `target`, `path_via`), `factories[]`,
  `registry[]`, and `module_ids[]`.
  `path_via` is optional and has the shape `{member, arg}`. Before the
  selected value is normalized, the AST node the `path_arg` selector
  reaches is examined; when it is a call to `member` on the sink's own
  instance, the path is argument `arg` of that call. The sink's
  `target` stays the separate destination and contributes no path
  segment. `detect.inbound.routers[]` carries `dsl`, `path_arg`,
  `prefix_from`, `verb_from`, and `identity_preserving[]`.
  `detect.queue[]` carries a producer or consumer shape and a `topic`
  selector.
  `detect.unclassified_baseline` is a path defaulting to null, whose
  document project-map:CTR-010 fixes. It names a suppression list read
  only under `--strict` and reaching no emitted byte.
  `call[]` entries are objects `{member, path_arg?, method?, target?}`;
  a per-member key overrides the sink-level binding of the same name for
  that member alone. A bare string is sugar for `{member: <name>}`.
  `method` is a selector or `{from: member}`; `{from: member}` takes the
  matched member's own identifier, uppercased, and is the default when
  `method` is omitted.
  `identity_preserving[]` entries are
  `{member, from: receiver|arg, index?, binds?}`. `from: receiver`
  propagates the receiver's identity to the call result; `from: arg`
  propagates argument `index`'s identity to the result;
  `binds: closure_arg0_param0` additionally propagates the identity into
  the first parameter of the function literal passed as argument 0.
  `module_ids[]` maps a client type to a canonical module_id. Within one
  registry version, one module_id identifies exactly one configured
  type.
  A Selector is one SelectorStep or an ordered list of them. Step kinds
  are the closed set: `arg` (positional index or keyword name), `field`,
  `class_const`, `receiver`, and dotted `property-path`. In a list, step
  i+1 applies to the normalized VALUE produced by step i, not to its
  syntax node. `config_ref` is a value kind, not a step kind.
preconditions: the configuration document parses and validates
postconditions: |
  every declared selector is syntactically valid, every module_id maps
  to exactly one type, and every declared anchor is available to
  detection through the analysis unit.
external_identifiers: |
  The `openapi` and `detect` key names and every sub-key spelled above;
  the selector step-kind names; the `from: member`, `from: receiver`,
  `from: arg`, and `closure_arg0_param0` literals; the `path_via` key
  with its `member` and `arg` sub-keys; the `contract_id` and
  `module_id` key names.
compatibility_rules: |
  Renaming a key, a step kind, or a declared literal is a major bump of
  project-map:SUR-001. Adding a step kind or an optional key with a
  default that preserves prior resolution is a minor bump.
error_taxonomy: |
  A selector carrying "*", "?", or character-class syntax, a
  `property-path` expressing a positional index, and a `method` bound to
  `not_applicable` are config-time errors raised before any build,
  exiting 5.
  Two module_ids mapping to one type, and one module_id mapping to two
  types, are config-time errors.
  A syntactically valid selector that resolves to no node or to several
  nodes at a claimed site emits the diagnostic selector_unresolved,
  leaves the artifact reproducible, and fails check mode with exit 4.
applicability:
  invariant_to_all_axes: true
concurrency_model:
  actor_concurrency: single_per_process
  read_consistency: strong
  idempotency: none
  time_source: none
data_scope: all_data
policy_refs:
  - project-map:POL-001
  - project-map:POL-003
test_obligation:
  predicate: |
    A document declaring every key validates; a glob or name-pattern
    selector is rejected before any build; a selector chain resolves
    left to right over normalized values; an omitted `method` defaults
    to the matched member's uppercased identifier.
  test_template: integration
  boundary_classes:
    - a bare-string call entry versus an object entry with an override
    - a one-step selector versus a chain
    - a glob selector, a duplicate module_id
    - a valid selector matching zero nodes and several nodes
  failure_scenarios:
    - a name pattern accepted in a selector
    - a chain step applied to a syntax node rather than a value
    - selector_unresolved raised as a config-time error rather than a
      diagnostic
---
```

```yaml
---
id: project-map:CTR-006
type: Contract
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-07-28T10:56:23.032Z
    change_request: detection rework phases A and B
    scope: first-time-approval
partition_id: project-map
title: the detection fact schema, identity, and merge
surface_ref: project-map:SUR-003
schema: |
  The artifact carries two record kinds and a diagnostic list.
  An endpoint fact carries: kind "endpoint"; mechanism; operation with
  its correlated variants; handler; contract_refs; provenance;
  resolution; evidence.
  An outbound_operation fact carries: kind "outbound_operation";
  mechanism; operation with its correlated variants; owner_operation;
  call_site; module_id; callee_operation; contract_ref; provenance;
  resolution; evidence.
  An HTTP variant is the correlated tuple (method, path, destination);
  destination lives inside each variant and its kind is one of
  config_ref, literal, unknown. Independent per-field alternatives are
  forbidden: a branch that varies two fields together emits two
  variants.
  A source anchor is {path, start_byte, end_byte} over the UTF-8 source
  bytes of the analysis unit. call_site and the identity of an
  unresolved fact use this anchor. `line` is display-only evidence,
  excluded from identity and from ordering.
  A symbol value is {kind: "symbol", declaration: <anchor>,
  display_name}. Symbol equality and handler-conflict detection use the
  declaration anchor, never display_name; an alias and a re-export
  resolve to the original declaration anchor. A concrete handler whose
  declaration lies outside the unit is typed unknown(cross_boundary).
  A symbol carries the declaration anchor where the declaration is
  inside the analysis unit and the anchor of the reference that names it
  where it is not. The second case has exactly one producer, the
  callee_operation of an outbound fact carrying a non-null module_id;
  cross-repository equality of that value is (module_id, display_name)
  and belongs to the linker.
  Identity is the semantic core, excluding provenance and evidence.
  mechanism belongs to every core. The inbound core is
  (mechanism, canonical route, method) for HTTP and
  (mechanism, canonical topic, action) for queue; handler and
  contract_refs are enrichment. When any inbound identity component is
  unknown, the source anchor of the registration or the inventory entry
  is added to the core, so unresolved registrations at distinct anchors
  do not merge because their unknown values are equal.
  The outbound core is (mechanism, owner_operation, canonical variant
  set, call_site anchor). Two call sites of one operation are two facts.
  Facts with equal cores merge their sorted-unioned evidence and
  provenance. The inbound merge table, for one core:
    OpenAPI contract_ref and a router handler       one enriched fact
    two contract_ids on one canonical route         one fact, both refs
    one (contract_id, method, path) declared twice  conflicting
    two distinct concrete handler declarations      conflicting
    a served route with no code handler             one fact, handler
                                                    unknown, plus the
                                                    diagnostic
  A generated interface symbol is reconciliation evidence, never the
  handler value; interface evidence together with one router handler is
  not a conflict.
  resolution is derived in order: merged incompatible extractions for
  one core yield "conflicting"; else any unknown in a required field
  yields "unresolved"; else more than one distinct variant yields
  "ambiguous"; else "resolved". Required fields are the method and the
  path or topic, and the destination for HTTP outbound alone. A
  config_ref, a parameter hole, and a canonical template are themselves
  resolved.
  A diagnostic is {code, canonical_callee, canonical_call_shape,
  evidence[], count}, merged by its core, with count equal to the number
  of distinct source anchors. The codes are:
  external_call_unclassified, external_registration_unclassified,
  recognized_sink_field_unresolved, dynamic_target, marker_invalid,
  selector_unresolved, openapi_spec_unreadable,
  openapi_route_not_in_code, generated_operation_unresolved.
preconditions: detection completed over the analysis unit
postconditions: |
  the artifact satisfies project-map:INV-003, project-map:INV-005, and
  the serialization of project-map:CTR-008.
external_identifiers: |
  Every field name spelled above; the record kind values "endpoint" and
  "outbound_operation"; the mechanism values; the provenance values
  "openapi", "router", "generated", "transport", "declared"; the
  resolution values "resolved", "ambiguous", "unresolved",
  "conflicting"; the queue action values "consume" and "produce"; every
  diagnostic code.
compatibility_rules: |
  Renaming a field, a record kind, a provenance value, a resolution
  value, or a diagnostic code is a major bump of project-map:SUR-003,
  because the linker reads them. Adding an optional field, or a
  diagnostic code, is a minor bump. Changing what belongs to a semantic
  core is a major bump, because it re-partitions every consumer's facts.
error_taxonomy: |
  A true duplicate fact id that is not a legal merge fails the build.
  Contradictory extractions for one core yield resolution "conflicting"
  rather than an error.
applicability:
  invariant_to_all_axes: true
concurrency_model:
  actor_concurrency: single_per_process
  read_consistency: strong
  idempotency: none
  time_source: none
data_scope: all_data
policy_refs:
  - project-map:POL-002
  - project-map:POL-003
test_obligation:
  predicate: |
    Each row of the inbound merge table and each step of the resolution
    ladder is exercised by a fixture that produces exactly the declared
    outcome, and a declaration reached through an alias compares equal
    to the same declaration reached directly.
  test_template: integration
  boundary_classes:
    - each merge-table row
    - each resolution-ladder step
    - two unresolved registrations at distinct anchors
    - an alias, a re-export, and two receiver spellings of one
      declaration
  failure_scenarios:
    - two unresolved registrations merged because their unknowns match
    - display_name used for handler equality
    - a finite variant set reported as conflicting
---
```

```yaml
---
id: project-map:CTR-007
type: Contract
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-07-28T10:56:23.096Z
    change_request: detection rework phases A and B
    scope: first-time-approval
partition_id: project-map
title: the value IR, the resolution budget, and the canonical path grammar
surface_ref: project-map:SUR-003
schema: |
  A normalized value is one of six IR kinds:
    literal      a static string
    config_ref   a config-key locator
                 {declaration, path_segments[]} with the environment
                 axis held separate; a segment is itself a parameter, a
                 choice, or an unknown
    parameter    a formal parameter {owner_symbol, index}
    template     ordered parts: literal segments and typed holes
    choice       a finite set of correlated alternatives
    unknown      {reason}
  A normalized value is a scalar IR or a RECORD, a finite map from field
  to IR. A record is seeded from a composite literal or from a
  constructor summary. An assignment to a field is a strong update; a
  write through a field weakens that field alone. When a record escapes
  to a callee inside the unit within budget, only the fields that callee
  writes are weakened; an escape to an unmodeled callee sets every field
  to unknown(alias_mutation). A field never assigned retains the value
  the constructor summary gave it.
  Resolution is intraprocedural def-use by default, folding string
  literals, module constants, class constants, and concatenation.
  Interprocedural summaries apply to declared sinks alone. The depth
  bound is per proof path, not a consumable counter: the resolver
  explores normalized states by minimum interprocedural distance from
  the emission anchor and de-duplicates states reached by a longer path.
  Every contributing branch terminates within at most three statically
  resolved call edges on one proof path. Intraprocedural edges cost
  zero. At depth three, a contributing edge to a state not already
  proven within depth three yields unknown(depth_exceeded), whatever the
  worklist order and even where a shorter branch already resolved.
  The reason enum is closed: dynamic, recursive, correlation_lost,
  depth_exceeded, alias_mutation, cross_boundary, open_world_dispatch,
  loop_carried, non_finite_branch, operation_in_library,
  operation_in_library_root, operation_mapping_unresolved.
  The canonical path grammar:
    join segments with exactly one "/", collapse duplicates, start at "/"
    strip one trailing "/" except at the root
    remove the query string and the fragment
    percent-decode unreserved characters alone, and normalize the hex
      digits of every retained escape to upper case
    reduce a path parameter of any syntax to a positional hole, holding
      its name and type as metadata
    reduce a wildcard to a distinct wildcard hole
    expand a known optional segment into both concrete variants, and
      reduce an unknown one to a typed hole
    contribute no segment for an empty mount or an empty base
preconditions: the value originates inside the analysis unit
postconditions: |
  every emitted value is one of the six kinds, and every unknown carries
  a reason from the closed enum.
external_identifiers: |
  The six IR kind names and their field names; the twelve reason codes;
  the positional hole and wildcard hole spellings in a canonical path.
compatibility_rules: |
  Renaming an IR kind, a reason code, or a hole spelling is a major bump
  of project-map:SUR-003. Adding a reason code is a minor bump, because
  a consumer reading an unrecognized reason treats the value as
  unresolved. Changing a path-grammar rule re-writes canonical routes
  and is a major bump.
error_taxonomy: |
  A value the normalizer cannot fold is emitted as unknown with the
  matching reason. No stop condition raises a process error.
applicability:
  invariant_to_all_axes: true
concurrency_model:
  actor_concurrency: single_per_process
  read_consistency: strong
  idempotency: none
  time_source: none
data_scope: all_data
policy_refs:
  - project-map:POL-002
  - project-map:POL-003
test_obligation:
  predicate: |
    Each stop condition of the closed enum is reached by a fixture that
    triggers exactly it; a proof graph carrying a short branch and a
    depth-four contributing branch yields unknown(depth_exceeded)
    whatever the traversal order; each of the eight path-grammar rules
    is exercised by a case whose canonical form is asserted.
  test_template: unit
  boundary_classes:
    - each of the twelve reason codes
    - a diamond proof graph, a recursive call, a loop-carried value
    - each path-grammar rule, including mixed-case percent escapes
    - a record field written through an escape versus never written
  failure_scenarios:
    - a depth-four branch resolved because a shorter branch resolved
      first
    - a constructor default lost through a field-writing escape
    - two canonical routes differing only in escape letter case
---
```

```yaml
---
id: project-map:CTR-008
type: Contract
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-07-28T10:56:23.161Z
    change_request: detection rework phases A and B
    scope: first-time-approval
partition_id: project-map
title: canonical serialization, fact identity, and artifact fingerprints
surface_ref: project-map:SUR-003
schema: |
  Arrays are ordered by role before serialization. Sequence-valued
  arrays preserve their semantic order: template parts, config_ref path
  segments, and every ordered IR. Set-valued arrays are sorted by their
  declared key: contract_refs by (contract_id, operation_id); evidence
  by (path, start_byte, end_byte, role); provenance, variants, facts,
  and diagnostics by their canonical bytes.
  The whole artifact and every fact-id preimage are then serialized with
  RFC 8785 JSON Canonicalization Scheme, which fixes string escaping,
  number form, object-key order, and whitespace. Every numeric field is
  a non-negative integer inside the interoperable safe-integer range.
  Evidence is {path, start_byte, end_byte, role} with a
  repository-relative path using "/". An absolute path, a "..", and a
  symlink escape are forbidden in a path.
  The fact id is computed AFTER merge:
    id = "sha256:" + lowercase_hex(SHA-256(JCS([schema_version,
         repository_identity, kind, semantic_core])))
  The id field, provenance, evidence, resolution, destination.binding,
  and every enrichment field are excluded from the preimage. Total
  output order is by id.
  The artifact embeds schema_version, repository_identity, an
  analyzer_build_digest covering the detector source, the tree-sitter
  runtime and every language grammar, the specification and YAML
  parsers, and the canonicalizer, and the adapter-registry digest as a
  separate value.
  repository_identity is an explicit logical string. It is never
  inferred from a directory name, a VCS remote, package-manager state,
  or an absolute path. Its uniqueness across the link universe is the
  linker's concern.
preconditions: the fact set is merged per project-map:CTR-006
postconditions: |
  the serialized bytes are a function of the fact set alone, so two
  runs over one analysis unit with equal fingerprints emit equal bytes.
external_identifiers: |
  The `id` prefix "sha256:"; the field names schema_version,
  repository_identity, analyzer_build_digest, and the registry digest;
  the declared sort keys of every set-valued array.
compatibility_rules: |
  Changing the fact-id preimage, a sort key, or the canonicalization
  scheme re-writes every id and every byte, and is a major bump of
  project-map:SUR-003. Adding a field outside the preimage is a minor
  bump.
error_taxonomy: |
  A duplicate id that is not a legal merge fails the build fast. A
  non-finite number and a negative integer in a numeric field fail
  serialization rather than being coerced.
applicability:
  invariant_to_all_axes: true
concurrency_model:
  actor_concurrency: single_per_process
  read_consistency: strong
  idempotency: none
  time_source: none
data_scope: all_data
policy_refs:
  - project-map:POL-002
  - project-map:POL-003
test_obligation:
  predicate: |
    The published RFC 8785 test vectors serialize to their expected
    bytes; a fact whose provenance, evidence, resolution, and
    destination.binding differ carries an unchanged id; a sequence-valued
    array keeps its order while a set-valued array is sorted.
  test_template: unit
  boundary_classes:
    - each published JCS test vector
    - a fact differing only in excluded fields
    - a fact differing in one core component
    - a sequence array and a set array in one document
  failure_scenarios:
    - an id that changes with provenance or evidence
    - template parts reordered by the set-array rule
    - a number serialized in a form other than the JCS form
---
```

```yaml
---
id: project-map:CTR-009
type: Contract
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-08-04T08:31:26.221Z
    change_request: govern the installed package
    scope: first-time-approval
partition_id: project-map
title: the installed package — entry point, contents, and runtime
surface_ref: project-map:SUR-004
schema: |
  The published package declares three things a consumer depends on and
  cannot discover any other way.
  `bin` maps the command name `project-map` to the emitted entry point.
  The mapped file is executable and carries a Node shebang, so a shell
  runs it directly and a package manager can link it.
  `files` is the allow-list of what the tarball carries: `dist`, plus
  `README.md`, `CHANGELOG.md` and `LICENSE`. `package.json` is included
  by npm unconditionally and is not listed. Nothing outside the list
  ships, so a consumer receives no source, no test and no fixture.
  `engines.node` declares the runtime range the emitted code requires.
  Every other field of the manifest — the description, the keywords, the
  repository and homepage links — is descriptive. It carries no
  guarantee, and changing it is not a change to this Surface.
preconditions: the package was built by the declared build script
postconditions: |
  Installing the package puts a runnable `project-map` on the path and
  writes no file outside the declared allow-list.
external_identifiers: |
  The command name `project-map` in `bin`; the key names `bin`, `files`
  and `engines`; each entry of the `files` allow-list; the `engines.node`
  range expression.
compatibility_rules: |
  Renaming the command, removing an entry from `files`, or narrowing the
  `engines.node` range is a major bump of project-map:SUR-004: each
  breaks an installation that worked. Adding an entry to `files` or
  widening the range is a minor bump. A change to a descriptive field is
  neither.
error_taxonomy: |
  A package whose `bin` target is absent or not executable is a build
  defect, not a runtime error: it fails at install or on first
  invocation, before any command runs, so no exit code of
  project-map:CTR-001 describes it.
applicability:
  invariant_to_all_axes: true
concurrency_model:
  actor_concurrency: not_applicable
  read_consistency: not_applicable
  idempotency: not_applicable
  time_source: none
data_scope: all_data
policy_refs:
  - project-map:POL-001
  - project-map:POL-002
test_obligation:
  predicate: |
    The manifest declares the command name, the allow-list and the
    engines range spelled above; the emitted entry point runs directly;
    and a packing dry run carries every allow-listed path and nothing
    from src or tests.
  test_template: integration
  boundary_classes:
    - the entry point invoked directly rather than through node
    - an allow-listed path against one outside the list
    - the manifest read as published rather than as authored
  failure_scenarios:
    - a tarball carrying sources or fixtures
    - a bin target that is not executable
    - an engines range the emitted code does not satisfy
---
```

```yaml
---
id: project-map:CTR-010
type: Contract
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-08-04T10:58:26.943Z
    change_request: "phase G: the unclassified ratchet"
    scope: first-time-approval
partition_id: project-map
title: the unclassified baseline and what it suppresses
surface_ref: project-map:SUR-003
schema: |
  The baseline is a file the repository commits, named by
  `detect.unclassified_baseline`, a path defaulting to null.
  It is a JSON document `{schema_version, suppressed[]}` serialized by
  the canonicalization of project-map:CTR-008, so two authors of the
  same set write the same bytes.
  Each `suppressed[]` entry is the core of a diagnostic and nothing
  else: `{code, canonical_callee, canonical_call_shape}`. Source anchors
  are deliberately absent. An anchor moves whenever a line above it
  moves, and a baseline keyed on anchors would churn on every unrelated
  edit; a core survives until the site itself changes shape.
  An entry suppresses every diagnostic sharing its core, however many
  anchors that diagnostic aggregates.
  The baseline is not part of the analysis unit. It is read after the
  fact set is canonical and it never enters the artifact, so for one
  configuration the bytes of `facts.json` are identical whatever the
  file holds and whether or not it exists.
  Declaring the key is a configuration change like any other: it enters
  the configuration digest, and therefore the analysis-unit digest, once
  — the same as adding a sink or a served specification. What the rule
  forbids is the file's CONTENT reaching the artifact, which is where a
  suppression list could otherwise rewrite the facts it suppresses.
preconditions: detection produced a canonical fact set
postconditions: |
  For one configuration, the artifact of project-map:GA-002 is
  byte-identical across every content the baseline file may hold.
external_identifiers: |
  The configuration key `detect.unclassified_baseline`; the document
  keys `schema_version` and `suppressed`; the entry keys `code`,
  `canonical_callee` and `canonical_call_shape`.
compatibility_rules: |
  Renaming a key, or adding a component to the core an entry carries, is
  a major bump of project-map:SUR-003: an existing baseline stops
  matching. Adding an optional key that preserves matching is a minor
  bump.
error_taxonomy: |
  A baseline file that is absent, unreadable, or fails to parse is a
  config-time error raised before any build, exiting 5. An empty
  `suppressed[]` is valid and suppresses nothing.
applicability:
  invariant_to_all_axes: true
concurrency_model:
  actor_concurrency: single_per_process
  read_consistency: strong
  idempotency: none
  time_source: none
data_scope: all_data
policy_refs:
  - project-map:POL-001
  - project-map:POL-003
test_obligation:
  predicate: |
    Two builds of one configuration whose baseline files differ in
    content produce byte-identical artifacts; an entry matching a
    diagnostic core suppresses every anchor that diagnostic carries; an
    unreadable baseline exits 5.
  test_template: integration
  boundary_classes:
    - a baseline covering every core against one covering none
    - an entry matching one core against an entry matching none
    - a diagnostic carrying one anchor against several
  failure_scenarios:
    - the baseline's content changing a byte of the artifact
    - an entry keyed on an anchor rather than a core
    - a malformed baseline reported as a diagnostic rather than a
      config-time error
---
```

---

## 8. Invariants

```yaml
---
id: project-map:INV-003
type: Invariant
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-07-28T10:56:23.226Z
    change_request: detection rework phases A and B
    scope: first-time-approval
partition_id: project-map
title: the facts artifact is a pure function of the analysis unit
always: |
  Two builds over one analysis unit, with equal analyzer_build_digest
  and equal adapter-registry digest, produce byte-identical facts
  artifacts with no normalization applied to either side. Equality holds
  across two runs in one directory, across a copy of that directory at a
  different absolute path, and across two machines.
  The artifact carries no timestamp, no build duration, no absolute
  path, no locale-dependent value, and no content derived from a
  suppression baseline. Every value in it is a function of the
  materialized bytes and the resolved configuration alone.
scope: the facts artifact produced by build (project-map:CTR-006)
evidence: public_api
stability: contractual
data_scope: all_data
applicability:
  invariant_to_all_axes: true
concurrency_model:
  actor_concurrency: single_per_process
  read_consistency: strong
  idempotency: none
  time_source: none
negative_cases:
  - the analyzer_build_digest is embedded in the compared bytes, so a
    detector release changes them; project-map:BEH-006 reports that as
    exit 3 rather than as drift
out_of_scope:
  - the sidecar, which carries the timestamp and the duration and which
    check mode never reads
  - the map document, which project-map:INV-001 governs
test_obligation:
  predicate: |
    Building one fixture twice, and building a copy of it placed at a
    different absolute path, yields three byte-identical artifacts.
  test_template: integration
  boundary_classes:
    - a fixture with a resolvable revision and one without
    - a fixture whose sources carry non-ASCII bytes
    - a copy at a longer absolute path
  failure_scenarios:
    - a collection emitted in filesystem or hash-map iteration order
    - an absolute path leaking into an evidence entry
    - a clock or duration value reaching the artifact
---
```

```yaml
---
id: project-map:INV-004
type: Invariant
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-07-28T15:15:57.795Z
    change_request: detection rework phase C
    scope: first-time-approval
partition_id: project-map
title: detection is structural, never nominal
always: |
  No fact is produced by the spelling of a class, method, function, or
  variable name, and no fact is produced by a name prefix or suffix.
  Every emitted fact terminates its proof path at one of three anchors:
  a symbol resolved through import provenance inside the analysis unit,
  an anchor declared in the `detect` or `openapi` configuration, or a
  binding to a declared generated module.
  The checkable form is rename-invariance: renaming every user-defined
  identifier that is not itself a declared anchor, consistently across
  the analysis unit, leaves the fact set unchanged except for source
  anchors and display_name values.
scope: every fact emitted by detection
evidence: public_api
stability: contractual
data_scope: all_data
applicability:
  invariant_to_all_axes: true
concurrency_model:
  actor_concurrency: single_per_process
  read_consistency: strong
  idempotency: none
  time_source: none
negative_cases:
  - a member call whose identifier matches a router or sink member but
    whose receiver was never bound to the corresponding value
  - a locally declared decorator sharing a name with a framework
    decorator and originating elsewhere
  - a member returning a metrics label rather than a wire topic
out_of_scope:
  - the legacy `endpoints` and `interactions` sections, which
    project-map:CON-001 keeps bound to the prior extractors
test_obligation:
  predicate: |
    A fixture and its consistently renamed twin yield equal fact sets
    modulo anchors and display names; each named decoy fixture yields no
    fact.
  test_template: integration
  boundary_classes:
    - a renamed twin of each adapter fixture
    - a header or query accessor sharing a router member name
    - a shadowed same-name decorator from another module
    - a member named for a topic that returns a label
  failure_scenarios:
    - a fact that disappears when an identifier is renamed
    - a decoy accessor emitted as an endpoint
    - a tracing exporter emitted as a protocol fact
---
```

```yaml
---
id: project-map:INV-005
type: Invariant
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-07-29T07:46:48.171Z
    change_request: detection rework phase E
    scope: first-time-approval
partition_id: project-map
title: an unproven value is typed, never guessed and never dropped
always: |
  For every emitted fact, each required field either holds a value the
  normalizer proved from the analysis unit or holds unknown carrying a
  reason from the closed enum of project-map:CTR-007. No required field
  is absent, and no unproven field is filled by inference from a name, a
  neighbouring value, or a default that the sources do not carry.
  A site claimed by a classification tier is emitted even when its
  extraction is unresolved; it is never silently discarded, and it never
  falls through to a lower tier.
  resolution is derived by the ladder of project-map:CTR-006 evaluated
  in order, so "conflicting" is a property of a merge and never of a
  single value's IR kind.
scope: every required field of every emitted fact
evidence: public_api
stability: contractual
data_scope: all_data
applicability:
  invariant_to_all_axes: true
concurrency_model:
  actor_concurrency: single_per_process
  read_consistency: strong
  idempotency: none
  time_source: none
negative_cases:
  - a finite runtime set of destinations yields "ambiguous"; reporting
    it as "conflicting" violates the ladder order
out_of_scope:
  - sites outside the candidate universe, which emit neither a fact nor
    a diagnostic
test_obligation:
  predicate: |
    For each stop condition, the fact carrying it is emitted with the
    field typed unknown and the matching reason, and the fact count is
    unchanged against the same fixture with the stop condition removed.
  test_template: integration
  boundary_classes:
    - each required field unresolved in turn
    - a claimed site whose extraction fails entirely
    - a finite variant set versus contradictory extractions
  failure_scenarios:
    - a claimed site dropped because extraction failed
    - a required field absent rather than typed unknown
    - a default value invented for an unproven method
---
```

---

## 10. Generated artifacts

```yaml
---
id: project-map:GA-002
type: GeneratedArtifact
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-07-28T10:56:23.486Z
    change_request: detection rework phases A and B
    scope: first-time-approval
partition_id: project-map
title: the detection facts artifact and its sidecar
source_ids:
  - project-map:CTR-006
  - project-map:CTR-007
  - project-map:CTR-008
version: 1
generator: project-map-cli
generator_version: "0.3.0"
command: project-map build
output_paths:
  - <config.output.facts> resolved against <project_root>, when non-null
  - the artifact path with a trailing ".json" removed when present and
    ".meta.json" appended
regeneration_mode: clean
published_surface: yes
surface_ref: project-map:SUR-003
applicability:
  invariant_to_all_axes: true
notes: |
  The artifact is regenerated whole on every build; no patch is applied
  to a previously written file, so `clean` is exact.
  The sidecar carries the generation timestamp and the build duration.
  Check mode reads the artifact and ignores the sidecar, which is why
  the two are separate files rather than two sections of one.
  A structural-breaking diff in the emission, which is a renamed field,
  a renamed record kind, a changed semantic core, or a changed fact-id
  preimage, is a major bump of project-map:SUR-003 whatever the bump on
  the source contracts.
  `generator_version` names the release that first emits this artifact.
  It is pinned to the released `package.json` version at the moment this
  record is promoted, not before.
test_obligation:
  predicate: |
    Two consecutive builds over one unchanged tree emit an identical
    artifact, the emission preserves no content from a previously
    written file, and the sidecar carries the timestamp that the
    artifact omits.
  test_template: integration
  boundary_classes:
    - a previously written artifact present versus absent
    - a previously written artifact carrying stale facts
    - the sidecar present versus absent
  failure_scenarios:
    - the emission merging content from a previous artifact
    - a timestamp present in the artifact
    - the sidecar written to a path outside the declared set
---
```

---

## 12. Policies

```yaml
---
id: project-map:POL-003
type: Policy
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-07-28T10:56:23.292Z
    change_request: detection rework phases A and B
    scope: first-time-approval
partition_id: project-map
title: detection observes only the materialized analysis unit
policy_kind: io_scope
applicability:
  applies_to: |
    project-map:BEH-005, project-map:BEH-006, project-map:BEH-007,
    project-map:BEH-008, project-map:BEH-009, project-map:BEH-010,
    project-map:BEH-011, project-map:BEH-012, project-map:BEH-013
predicate: |
  Detection reads the materialized analysis unit of project-map:CTR-004
  and nothing else. It opens no path for reading outside that unit,
  resolves no path by filesystem search, and observes no absolute path,
  no environment variable, no clock, no locale, and no VCS state.
  The build path invokes no compiler, type checker, language server,
  package loader, reflection facility, bytecode inspector, or
  dependency-source lookup. Type identity is proven from syntax and
  import provenance inside the unit alone.
  This policy narrows project-map:POL-002, which forbids network access
  and model inference across the whole build path.
negative_test_obligations:
  - run detection with the process working directory changed after
    materialization and assert the artifact is unchanged
  - assert the dependency closure of the detection path contains no type
    checker and no language-server client
  - place a file matching the include pattern outside the materialized
    map and assert it contributes no fact
test_obligation:
  predicate: |
    A build whose analysis unit is materialized from one fixture
    produces one artifact whatever the process working directory,
    environment, and locale are at the moment detection runs.
  test_template: integration
  boundary_classes:
    - working directory changed between materialization and detection
    - a locale-sensitive environment variable set to two values
    - a file present on disk and absent from the materialized map
  failure_scenarios:
    - a fact derived from a file outside the materialized map
    - an artifact that varies with the process locale
    - a type resolved by loading a dependency's sources
---
```

---

## 13. Constraints

```yaml
---
id: project-map:CON-001
type: Constraint
lifecycle:
  status: deprecated
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-08-04T14:13:52.024Z
    change_request: "phase G: retire the constraint at its sunset"
    scope: deprecation
sunset_version: project-map:SUR-002@2.0.0
replacement_id: project-map:DLT-019
partition_id: project-map
title: the legacy detection sections stay bound to the legacy extractors
rule: |
  For the current major version of project-map:SUR-002, the section ids
  `endpoints` and `interactions` render the output of the prior
  extractors, unchanged. The reworked detection renders under the
  section ids `inbound_endpoints`, `outbound_operations`, and
  `detection_coverage`, and a repository opts into them by listing them
  in `sections`.
  The accepted SectionId set and the default `sections` list are
  distinct: the three new ids belong to the accepted set and to no
  default, so a repository that does not name them sees the document it
  saw before.
  Rebinding the legacy ids to the reworked detectors, and deleting the
  legacy adapters, is a later major version.
  That version is project-map:SUR-002 2.0.0, which project-map:DLT-019
  carries. This Constraint held for the whole of major 1 and is retired
  with it: the comparison it existed to make possible was made on both
  validation services.
rationale: |
  Consumers disabled `endpoints` and `interactions` because the prior
  extractors emit false positives. Keeping both outputs available on one
  repository is what lets a consumer compare them on its own sources
  before switching, which is the acceptance evidence the rollout needs.
  Silently rebinding the ids would replace one unverified output with
  another inside a document that check mode compares byte for byte.
scope: the section ids of project-map:CTR-003 and their renderers
applicability:
  invariant_to_all_axes: true
data_scope: all_data
policy_refs:
  - project-map:POL-001
test_obligation:
  not_applicable: true
  reason: |
    The Constraint is deprecated at its own sunset, project-map:SUR-002
    2.0.0, which project-map:DLT-019 carries. Its predicate named a
    legacy id rendering the prior output beside its reworked
    counterpart; both halves of that pair are gone, so no test can hold
    it without asserting behavior the tool no longer has. The fixture
    that carried it now asserts the replacement, that a legacy id
    renders the reworked output, under project-map:DLT-019.
---
```

---

## 17. Open questions

```yaml
---
id: project-map:OQ-002
type: Open-Q
partition_id: project-map
question: |
  The requirements source makes `repository_identity` a required
  configuration key unconditionally. Applied unconditionally it
  invalidates this repository's own `.project-map.yaml` and all four
  fixtures under `tests/fixtures/` on the day the key lands, although
  none of them emits a facts artifact and none participates in a
  cross-repository join. Is the key required for every configuration, or
  for the configurations that emit facts?
options:
  - option: require the key unconditionally
    consequence: |
      Every existing configuration becomes invalid until it gains the
      key, including configurations that never emit a facts artifact.
      The rule is one line and carries no conditional branch.
  - option: require the key when facts are emitted or detection is
      configured
    consequence: |
      A configuration that emits no artifact keeps validating unchanged.
      The requiredness rule becomes conditional on `output.facts` being
      non-null or on the presence of an `openapi` or `detect` section,
      which is a branch the schema and its tests carry.
blocking: no
owner: cyberash
default_if_unresolved: |
  require the key when facts are emitted or detection is configured
notes: |
  Raised while mapping the requirements source onto this repository, not
  from a reported defect. The identity is meaningless for a
  configuration that emits no facts, since only the artifact and the
  linker read it.
---
```

```yaml
---
id: project-map:OQ-003
type: Open-Q
partition_id: project-map
question: |
  Both validation services route the path of an outbound call through a
  helper the sink's base type declares, rather than passing it to the
  sending member directly. In one of them seventeen of the
  nineteen call sites in its own interactions tree read
  `url=self.endpoint_url('/webapi/Order')`, where `endpoint_url` joins
  the class constant the sink already declares as its target with its
  own argument. The base type is declared in a shared library outside
  the analysis unit, so the helper is not a statically resolved call
  edge and the value it returns is unknown(cross_boundary).
  A Selector cannot reach the literal: project-map:CTR-005 fixes that
  step i+1 of a chain applies to the normalized VALUE of step i, and the
  normalized value of a call to an unmodeled callee carries no
  arguments. Should the sink schema gain a way to declare such a helper,
  or should those seventeen paths stay typed holes?
options:
  - option: declare the helper on the sink
    consequence: |
      `detect.outbound.sinks[]` gains a key naming a path-composing
      member and the argument that carries the path, which is a content
      change to project-map:CTR-005 and a minor bump of
      project-map:SUR-001. Seventeen of the nineteen paths fold to
      literals and become joinable.
  - option: leave the paths as typed holes
    consequence: |
      The configuration surface stays as approved. Every call site is
      still emitted, its path typed unknown(cross_boundary) under
      project-map:INV-005, so the facts carry a destination and a method
      but no route the linker can join on.
  - option: widen the chain semantics instead
    consequence: |
      A chain step would navigate the syntax of an unresolved call
      rather than a normalized value, which contradicts the sentence
      project-map:CTR-005 states about chains and would reach every
      selector in the configuration, not this one form.
blocking: no
owner: cyberash
default_if_unresolved: |
  declare the helper on the sink
notes: |
  It does not block the spec: only one half of the outbound
  ladder depends on the answer, and the phase proceeds on the default
  under project-map:ASM-003.
  Raised from reading the two validation services before implementing
  the outbound ladder, not from a reported defect. The form is not
  peculiar to one service: a base type that owns both the target and the
  path join is the ordinary shape of a hand-written HTTP client.
  The other does not hit it. Its sending members take a record whose
  fields the caller assigns, which the chain
  `[{arg: 0}, {field: APIMethod}]` already expresses against the record
  lattice of project-map:CTR-007.
---
```

---

## 18. Assumptions

```yaml
---
id: project-map:ASM-002
type: ASSUMPTION
partition_id: project-map
assumption: |
  `repository_identity` is required exactly when `output.facts` is
  non-null or an `openapi` or `detect` section is present, and is
  optional otherwise. Configurations that emit no facts artifact keep
  validating without the key.
source_open_q: project-map:OQ-002
blocking: no
review_by: "2026-12-31"
default_if_unresolved: |
  require the key when facts are emitted or detection is configured
tests:
  - the configuration obligation of project-map:CTR-002 exercises a
    document with no `repository_identity` and no `output.facts`, which
    validates, and a document with `output.facts` and no
    `repository_identity`, which is rejected
---
```

```yaml
---
id: project-map:ASM-003
type: ASSUMPTION
partition_id: project-map
assumption: |
  A `detect.outbound.sinks[]` entry may declare a member of its base type
  whose argument supplies the path. Before the value selected by
  `path_arg` is normalized, detection examines the selected AST node.
  When that node is a call to the declared member whose receiver is the
  sink's own instance, the declared argument carries only the path; the
  sink's own `target` remains the separate destination of the HTTP
  variant. Where no such member is declared, or the selector reaches
  something else, the path stays typed under project-map:INV-005.
source_open_q: project-map:OQ-003
blocking: no
review_by: "2026-12-31"
default_if_unresolved: |
  declare the helper on the sink
tests:
  - the configuration obligation of project-map:CTR-005 exercises a
    sink declaring the member, whose selected AST call folds the
    declared argument to a literal path while keeping `target` as the
    destination, and one omitting it, whose call site keeps a typed hole
    while still emitting the fact
---
```

---

## 15. Deltas

```yaml
---
id: project-map:DLT-004
type: Delta
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-07-28T10:56:23.618Z
    change_request: detection rework phases A and B
    scope: first-time-approval
partition_id: project-map
title: the configuration carries an identity, an analysis unit, a facts path
target_id: project-map:CTR-002
kind: extend
baseline_version: project-map:BL-001
compatibility_action: ignore
surface_impact:
  - id: project-map:SUR-001
    intended_version: "2.0.0"
as_is: |
  project-map:CTR-002 lists fourteen top-level configuration keys, none
  of which names a repository identity or bounds an analysis unit. The
  source selection that reaches extraction is the one the top-level
  `exclude` key produces, and it is derived from a live filesystem walk.
to_be: |
  project-map:CTR-002 additionally accepts `repository_identity`,
  `analysis_unit`, and `output.facts`. `repository_identity` is a
  logical string, required exactly when a facts artifact is emitted or a
  detection section is present, per project-map:ASM-002. `analysis_unit`
  carries `sources.include`, `sources.exclude`, and
  `config_declarations`, whose semantics project-map:CTR-004 fixes.
  `output.facts` is a path defaulting to null.
  The requiredness rule names the detection sections before
  project-map:DLT-005 admits them, so that arm stays unreachable until
  it does and the rule text is written once.
  project-map:SUR-001 gains project-map:CTR-004 as a member. The bump is
  minor: every key carries a default that reproduces the prior
  resolution, and no key is renamed or removed.
  This Delta and project-map:DLT-005 are approved in one plan, so the
  two minor bumps they carry are applied as one move. Per
  project-map:DLT-011 both declare 1.2.0, the version the Surface holds
  once project-map:DLT-009 adds the major bump the widened policy
  predicate requires and project-map:DLT-012 adds the sink key.
migration_note: |
  A configuration written before this change validates unchanged and
  resolves to the same source set, because `analysis_unit` defaults to
  the selection the top-level keys already produce and no facts artifact
  is emitted without `output.facts`.
tests_old_behavior: |
  The existing obligation of project-map:CTR-002 keeps a minimal
  document valid and keeps an unknown top-level key rejected; a document
  carrying neither new key still resolves to its prior source set.
tests_new_behavior: |
  A document carrying `analysis_unit` resolves the declared unit, a
  document that emits facts without `repository_identity` is rejected,
  and a document that emits none without it validates.
---
```

```yaml
---
id: project-map:DLT-005
type: Delta
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-07-28T10:56:23.683Z
    change_request: detection rework phases A and B
    scope: first-time-approval
partition_id: project-map
title: the configuration carries the detection sections
target_id: project-map:CTR-002
kind: extend
baseline_version: project-map:BL-001
compatibility_action: ignore
surface_impact:
  - id: project-map:SUR-001
    intended_version: "2.0.0"
as_is: |
  project-map:CTR-002 accepts no `openapi` and no `detect` section.
  Detection anchors cannot be declared, so an in-house wrapper is
  invisible to extraction and the identity requiredness rule that
  project-map:DLT-004 wrote has an arm no document can reach.
to_be: |
  project-map:CTR-002 additionally accepts `openapi` and `detect`, whose
  schema project-map:CTR-005 fixes. Declaring either section now
  requires `repository_identity`, which makes the second arm of the rule
  project-map:DLT-004 wrote reachable without restating it.
  project-map:SUR-001 gains project-map:CTR-005 as a member. The bump
  this Delta contributes is minor: both sections default to empty, which
  reproduces the prior behavior. Per project-map:DLT-011 it declares
  1.2.0, the version the Surface holds once project-map:DLT-009 adds the
  major bump the widened policy predicate requires and
  project-map:DLT-012 adds the sink key.
migration_note: |
  A configuration written before this change runs the built-in adapters
  alone, because both sections default to empty, and needs no identity,
  because declaring neither section leaves the rule's arm unreached.
tests_old_behavior: |
  A document carrying neither detection section validates and produces
  the document it produced before, with no identity declared.
tests_new_behavior: |
  A document declaring both sections validates, an invalid selector is
  rejected before any build, and a document declaring a section without
  `repository_identity` is rejected.
---
```

```yaml
---
id: project-map:DLT-006
type: Delta
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-07-29T10:17:34.172Z
    change_request: detection rework phase B tail
    scope: first-time-approval
partition_id: project-map
title: the command surface gains facts exit codes and a digest command
target_id: project-map:CTR-001
kind: extend
baseline_version: project-map:BL-001
compatibility_action: ignore
surface_impact:
  - id: project-map:SUR-001
    intended_version: "2.0.0"
as_is: |
  project-map:CTR-001 declares exit code 0 for success, 1 for a check
  drift, and 2 for no discoverable configuration. A configuration error
  inside a detection section, a fingerprint mismatch, and a mandatory
  check diagnostic have no code of their own, so a consumer's CI cannot
  tell an analyzer release from a change in its own sources.
to_be: |
  project-map:CTR-001 additionally declares exit code 3 for a
  fingerprint mismatch, 4 for a mandatory check diagnostic, and 5 for a
  config-time error raised before any build, with the precedence
  project-map:BEH-006 states. It additionally declares the command
  `project-map facts --unit-digest`, which prints the analysis-unit
  digest and writes no path.
  project-map:SUR-001 takes a minor bump above the 1.0.0 that
  project-map:DLT-009 established. No existing code is reassigned and no
  option is renamed.
migration_note: |
  A consumer that treats any non-zero code as failure keeps working. A
  consumer that branches on code 1 keeps seeing 1 for a content drift,
  because the new codes cover conditions that previously exited 0 or
  raised an unclassified error.
tests_old_behavior: |
  The existing obligation of project-map:CTR-001 keeps 0, 1, and 2
  bound to their conditions.
tests_new_behavior: |
  Each new code is produced by a fixture triggering exactly its
  condition, 3 outranks 1 where both apply, and `facts --unit-digest`
  writes no path.
---
```

```yaml
---
id: project-map:DLT-007
type: Delta
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-07-29T10:17:34.243Z
    change_request: detection rework phase B tail
    scope: first-time-approval
partition_id: project-map
title: the map document accepts three opt-in detection sections
target_id: project-map:CTR-003
kind: extend
baseline_version: project-map:BL-001
compatibility_action: ignore
surface_impact:
  - id: project-map:SUR-002
    intended_version: "3.0.0"
as_is: |
  project-map:CTR-003 fixes the SectionId set at nine values, and the
  configuration defaults `sections` to that whole set. Accepted set and
  default list are one list, so any added id renders in every
  consumer's document without a configuration change.
to_be: |
  project-map:CTR-003 accepts twelve SectionId values: the nine it
  already names plus `inbound_endpoints`, `outbound_operations`, and
  `detection_coverage`. The accepted set and the default `sections`
  list become distinct; the default stays the original nine.
  project-map:SUR-002 takes a minor bump above the 1.0.0 that
  project-map:DLT-009 established. Adding a SectionId is minor under the
  compatibility rules project-map:CTR-003 already declares, and no
  heading, no row label, and no existing id changes.
migration_note: |
  A consumer whose configuration names no `sections` key renders the
  same nine sections and the same bytes as before, so no committed
  document goes out of date. A consumer opts in by naming a new id.
tests_old_behavior: |
  A configuration with no `sections` key renders the nine legacy
  sections in their declared order and none of the new ones.
tests_new_behavior: |
  A configuration naming a new id renders that section, and the
  accepted-set check rejects an id outside the twelve.
---
```

```yaml
---
id: project-map:DLT-008
type: Delta
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-07-28T10:55:19.654Z
    change_request: detection rework phases A and B
    scope: first-time-approval
partition_id: project-map
title: the bounded write set covers the facts artifact and its sidecar
target_id: project-map:POL-001
kind: extend
baseline_version: project-map:BL-001
compatibility_action: ignore
as_is: |
  project-map:POL-001 bounds the write set of `build` to the resolved
  markdown path and, when configured, the resolved JSON path. A facts
  artifact written under that policy would be a write outside the
  declared set.
to_be: |
  project-map:POL-001 additionally admits, for `build`,
  path.resolve(<project_root>, <config.output.facts>) when that value is
  a string, and the sidecar path derived from it by removing a trailing
  ".json" when present and appending ".meta.json". The write set of
  `build --check` stays empty.
  The predicate change reaches project-map:CTR-001, project-map:CTR-002,
  and project-map:CTR-003 through their policy_refs, so it cascades to
  project-map:SUR-001 and project-map:SUR-002 as a content change. Both
  Surfaces take the minor bump that project-map:DLT-005,
  project-map:DLT-006, and project-map:DLT-007 already carry; this Delta
  adds no further bump of its own.
migration_note: |
  A configuration leaving `output.facts` null writes exactly the paths
  it wrote before, because the two added paths are admitted only when
  that key is a string.
tests_old_behavior: |
  The existing write-set obligation of project-map:POL-001 keeps every
  other command's declared set unchanged, and keeps the check-mode set
  empty.
tests_new_behavior: |
  A build with `output.facts` set opens exactly four paths for writing
  at most, and a build with it null opens neither of the two added
  paths.
---
```

```yaml
---
id: project-map:DLT-009
type: Delta
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-07-28T11:25:18.422Z
    change_request: detection rework phases A and B
    scope: corrective-bump
partition_id: project-map
title: the widened write set is a major bump of both surfaces
target_id: project-map:POL-001
kind: replace
baseline_version: project-map:BL-001
compatibility_action: ignore
surface_impact:
  - id: project-map:SUR-001
    intended_version: "2.0.0"
  - id: project-map:SUR-002
    intended_version: "3.0.0"
as_is: |
  project-map:DLT-008 widened the predicate of project-map:POL-001 to
  admit the facts artifact and its sidecar, and declared that the
  cascade adds no bump of its own because project-map:SUR-001 and
  project-map:SUR-002 were already moving for other reasons. That is
  wrong. SDD §11 makes a predicate change on a Policy a major bump of
  every referencing Surface, and both Surfaces reference
  project-map:POL-001 through their member Contracts. The declared
  moves were minor: 0.2.2 to 0.4.0 and 0.3.0 unchanged.
to_be: |
  project-map:SUR-001 moves to 1.2.0 and project-map:SUR-002 moves to
  1.0.0. Neither predicate of the two Surfaces changed; the bump records
  that a guarantee their consumers hold has been weakened.
  The weakened guarantee is specific. Before, `build` provably opened at
  most two paths for writing. It can now open four. A consumer that
  bounds the process write set, in a sandbox profile or a CI policy,
  fails against the new binary unless it admits the two added paths.
  Nothing else changes: the paths are admitted only when
  <config.output.facts> is a string, which defaults to null, so a
  configuration written before this change writes exactly what it wrote.
migration_note: |
  A consumer that does not bound the tool's write set needs no action. A
  consumer that does adds path.resolve(<project_root>,
  <config.output.facts>) and its sidecar to the permitted set, or leaves
  <config.output.facts> null and is unaffected.
tests_old_behavior: |
  The write-set obligation of project-map:POL-001 keeps the two-path
  bound for a configuration whose <config.output.facts> is null, which
  is every configuration written before this change.
tests_new_behavior: |
  tests/integration/facts-artifact.test.ts asserts the four-path bound
  where the key names a path and the two-path bound where it does not;
  the version of each Surface equals the value declared here.
---
```

```yaml
---
id: project-map:DLT-010
type: Delta
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-07-28T11:28:53.627Z
    change_request: detection rework phases A and B
    scope: corrective-bump
partition_id: project-map
title: an earlier delta names a surface version that was superseded
target_id: project-map:DLT-004
kind: replace
baseline_version: project-map:BL-001
compatibility_action: ignore
surface_impact:
  - id: project-map:SUR-001
    intended_version: "2.0.0"
as_is: |
  project-map:DLT-004 declares `surface_impact`
  project-map:SUR-001@0.4.0. It was approved and its bump was applied,
  and project-map:DLT-009 then carried the same Surface to 1.0.0 within
  the same unreleased change set. The declaration now names a version
  the Surface passed through rather than the one it holds, and
  `sdd ready` reads that as a bump still waiting to be applied.
to_be: |
  The declaration names 1.2.0, the version project-map:SUR-001 reaches
  in this change set. No consumer saw 0.4.0: it existed between two
  commits on one branch and was never released, so recording the
  intermediate step buys nothing and misstates the outcome.
migration_note: |
  No consumer-visible change. The emitted artifacts and the code are
  untouched; only one declaration in the specification graph moves to
  the version its Surface actually holds.
  The churn is worth naming: it exists because the Surface was bumped
  twice inside one change set, once for the added members and once for
  the widened policy predicate. Folding the second into the first would
  have avoided it, and a later change set that touches a Policy
  predicate should declare the major bump from the start.
tests_old_behavior: |
  The intermediate declaration carried no acceptance predicate of its
  own, so no test preserves it; as_is records it.
tests_new_behavior: |
  `sdd ready` reports no surface_member_drift for project-map:SUR-001.
---
```

```yaml
---
id: project-map:DLT-011
type: Delta
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-07-29T07:50:09.552Z
    change_request: detection rework phase E
    scope: corrective-bump
partition_id: project-map
title: every superseded surface declaration names the version the surface holds
target_id: project-map:SUR-001
kind: replace
baseline_version: project-map:BL-001
compatibility_action: ignore
surface_impact:
  - id: project-map:SUR-001
    intended_version: "2.0.0"
as_is: |
  project-map:DLT-004, project-map:DLT-005, project-map:DLT-009 and
  project-map:DLT-010 each declare `surface_impact` on
  project-map:SUR-001 at 1.0.0 or below. Each was approved and its bump
  was applied, and a later Delta in the same unreleased change set then
  carried the Surface past that version. The declarations now name
  versions the Surface passed through rather than the one it holds, and
  `sdd ready` reads each as a bump still waiting to be applied.
to_be: |
  Every `surface_impact` declaration on project-map:SUR-001 belonging to
  a Delta that has already been finalized names 1.2.0, the version the
  Surface holds after project-map:DLT-012. No consumer saw the
  intermediate versions: each existed between two commits on one branch
  and none was released, so recording an intermediate step buys nothing
  and misstates the outcome.
  This Delta is written against the Surface rather than against one
  earlier Delta, so a later bump re-pins the same set by moving one
  version rather than by adding a record per superseded declaration.
migration_note: |
  No consumer-visible change. The emitted artifacts and the code are
  untouched; only declarations in the specification graph move to the
  version their Surface actually holds.
  The churn is worth naming. It exists because a finalized Delta keeps
  its `surface_impact` as a live intent, so every future bump of a
  Surface puts every past Delta on it into drift. Folding a change
  set's bumps into one declaration reduces how often this fires but does
  not remove it; the durable fix belongs in the verifier, which cannot
  tell an applied bump from a pending one.
tests_old_behavior: |
  The intermediate declarations carried no acceptance predicate of their
  own, so no test preserves them; as_is records them.
tests_new_behavior: |
  `sdd ready` reports no surface_member_drift for project-map:SUR-001.
---
```

```yaml
---
id: project-map:DLT-012
type: Delta
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-07-29T07:46:48.234Z
    change_request: detection rework phase E
    scope: first-time-approval
partition_id: project-map
title: a sink may declare the member that composes its path
target_id: project-map:CTR-005
kind: extend
baseline_version: project-map:BL-001
compatibility_action: ignore
surface_impact:
  - id: project-map:SUR-001
    intended_version: "2.0.0"
as_is: |
  project-map:CTR-005 declares `detect.outbound.sinks[]` with
  `base_type`, `call[]`, `path_arg`, `method`, and `target`, and fixes
  that step i+1 of a Selector chain applies to the normalized VALUE of
  step i. A base type that owns both the target and the join of the path
  onto it is therefore inexpressible: the value the `path_arg` selector
  reaches is a call to a member declared outside the analysis unit, so
  it normalizes to unknown(cross_boundary) and carries no argument a
  further step could name.
to_be: |
  A `detect.outbound.sinks[]` entry additionally carries an optional
  `path_via` of the shape `{member, arg}`. Before the selected value is
  normalized, detection examines the AST node a `path_arg` selector
  reaches. When that node is a call whose member name equals
  `path_via.member` and whose receiver is the sink's own instance, the
  path is the value of argument `path_via.arg` of that call, canonicalized
  by the path grammar of project-map:CTR-007. The sink's `target` remains
  the separate destination and is not included in path canonicalization.
  The key defaults to absent, and an absent key resolves exactly as before.
  `path_via` and the literal `member` and `arg` key names join the
  external identifiers of project-map:CTR-005. project-map:SUR-001 takes
  its own minor bump from the 1.1.0 that project-map:DLT-006 establishes
  to 1.2.0.
migration_note: |
  Every configuration written before this key keeps resolving to the
  same values, because the key is optional and is consulted only where
  the selector reaches a call to the named member.
tests_old_behavior: |
  The existing configuration obligation of project-map:CTR-005 keeps a
  document declaring every other key validating, and keeps a glob
  selector a config-time error.
tests_new_behavior: |
  A sink declaring `path_via` inspects the selected AST call before
  normalization and folds that member's declared argument to the literal
  path `/webapi/Register`, while preserving a config_ref `target` as the
  separate destination; the same fixture with the key removed emits the
  same fact count with the path typed unknown(cross_boundary); a call to
  the named member on a receiver that is not the sink's instance is not
  folded.
---
```

```yaml
---
id: project-map:DLT-013
type: Delta
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-07-29T10:21:01.495Z
    change_request: detection rework phase B tail
    scope: corrective-bump
partition_id: project-map
title: every superseded declaration on the map-document surface names its version
target_id: project-map:SUR-002
kind: replace
baseline_version: project-map:BL-001
compatibility_action: ignore
surface_impact:
  - id: project-map:SUR-002
    intended_version: "3.0.0"
as_is: |
  project-map:DLT-009 declares `surface_impact` on project-map:SUR-002
  at 1.0.0. It was approved and its bump was applied, and
  project-map:DLT-007 then carried the Surface to 1.1.0 within the same
  unreleased change set. The declaration now names a version the Surface
  passed through rather than the one it holds, and `sdd ready` reads it
  as a bump still waiting to be applied.
to_be: |
  Every `surface_impact` declaration on project-map:SUR-002 belonging to
  a Delta that has already been finalized names 1.1.0, the version the
  Surface holds after project-map:DLT-007. No consumer saw the
  intermediate version: it existed between two commits on one branch and
  was never released.
  This Delta is written against the Surface rather than against one
  earlier Delta, so a later bump re-pins the same set by moving one
  version rather than by adding a record per superseded declaration. It
  is the counterpart of project-map:DLT-011, which does the same for
  project-map:SUR-001.
migration_note: |
  No consumer-visible change. The emitted artifacts and the code are
  untouched; only declarations in the specification graph move to the
  version their Surface actually holds.
  The churn has one cause, named in project-map:DLT-011: a finalized
  Delta keeps its `surface_impact` as a live intent, so every future
  bump of a Surface puts every past Delta on it into drift. The durable
  fix belongs in the verifier, which cannot tell an applied bump from a
  pending one.
tests_old_behavior: |
  The intermediate declaration carried no acceptance predicate of its
  own, so no test preserves it; as_is records it.
tests_new_behavior: |
  `sdd ready` reports no surface_member_drift for project-map:SUR-002.
---
```

```yaml
---
id: project-map:DLT-014
type: Delta
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-07-29T12:46:32.311Z
    change_request: detection rework phase F
    scope: first-time-approval
partition_id: project-map
title: a consumer half anchors the callee it names at the reference site
target_id: project-map:CTR-006
kind: extend
baseline_version: project-map:BL-001
compatibility_action: ignore
surface_impact:
  - id: project-map:SUR-003
    intended_version: "1.1.0"
as_is: |
  project-map:CTR-006 fixes a symbol value as {kind: "symbol",
  declaration: <anchor>, display_name} and fixes that an alias and a
  re-export resolve to the original declaration anchor. It also fixes
  that a concrete handler whose declaration lies outside the unit is
  typed unknown(cross_boundary).
  project-map:BEH-012 requires the consumer half of a shared-library
  operation to carry callee_operation as the join key. On that half the
  member is declared inside the library, which is outside the analysis
  unit by construction: the consumer imports the type and calls the
  member, and never sees the body. Under the rule as written the only
  available typing is unknown(cross_boundary), which erases the join key
  the behavior exists to emit.
to_be: |
  A symbol value carries the declaration anchor where the declaration is
  inside the analysis unit, and the anchor of the reference that names
  the symbol where it is not. The two cases are distinguished by
  provenance, not by the field: an outbound fact carrying a non-null
  module_id names its callee from the reference site, and every other
  symbol value in the artifact keeps naming a declaration.
  Equality of a callee_operation across repositories is
  (module_id, display_name) and belongs to the linker; equality inside
  one unit stays the declaration anchor, so handler-conflict detection
  is untouched.
  project-map:SUR-003 takes a minor bump from 1.0.0 to 1.1.0: the rule
  constrains a field that previously had no non-null producer, and no
  emitted value changes shape.
migration_note: |
  No previously emitted fact changes. Before this Delta module_id was
  always null and callee_operation was therefore always null, so the
  case the rule governs had no producer.
tests_old_behavior: |
  The existing obligation of project-map:CTR-006 keeps handler equality
  and the alias case bound to the declaration anchor, and keeps a
  handler declared outside the unit typed unknown(cross_boundary).
tests_new_behavior: |
  A consumer fixture calling a member of a type whose declaration is
  outside the unit emits callee_operation as a symbol whose declaration
  anchor spans the member access in the consumer and whose display_name
  is the member identifier, while the same run keeps an endpoint whose
  handler lies outside the unit typed unknown.
---
```

```yaml
---
id: project-map:DLT-015
type: Delta
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-07-30T11:16:20.241Z
    change_request: detection section cell markup
    scope: first-time-approval
partition_id: project-map
title: the detection sections render their cells as code, not as prose
target_id: project-map:CTR-003
kind: extend
baseline_version: project-map:BL-001
compatibility_action: ignore
surface_impact:
  - id: project-map:SUR-002
    intended_version: "3.0.0"
as_is: |
  project-map:CTR-003 fixes which columns the three detection sections
  render but not the markup of a cell, and every cell is emitted as
  markdown prose. The serializer therefore escapes each underscore,
  because in prose an underscore can open emphasis: a document of one
  validation service carries 3023 such escapes across 2.54% of its
  bytes, and an identifier a reader greps for is spelled
  `\_maybe\_update\_split\_purchase` rather than as it appears in the
  source.
  The escapes are not removable by suppressing them. A Python member
  named `__init__` rendered without them is read as strong emphasis, and
  `_private_` as emphasis, so the document would silently drop the
  underscores from the names it exists to report.
to_be: |
  Every cell of `inbound_endpoints`, `outbound_operations` and
  `detection_coverage` that carries a name, a value or a closed-enum
  member is emitted as inline code. A cell carrying a count stays prose.
  Inline code is the honest node for these cells: each is a token the
  analyzer produced, never prose. It also removes the hazard rather than
  trading it, because emphasis is not parsed inside code, so
  `__init__` renders as itself.
  The legacy sections are untouched. Their bytes are committed in
  consumer repositories, project-map:CON-001 binds their ids to the
  prior extractors for this major version, and the same reasoning would
  make their change disruptive without making it more correct.
  project-map:SUR-002 takes a minor bump from 1.1.0 to 1.2.0: the
  document's structure, its section ids and its heading texts are
  unchanged, and only the markup of cells inside three sections moves.
  Every `surface_impact` declaration on project-map:SUR-002 belonging to
  a finalized Delta names 1.2.0 from here, superseding the pin
  project-map:DLT-013 set at 1.1.0. That record's own reasoning applies
  unchanged: re-pinning one version beats adding a record per superseded
  declaration.
migration_note: |
  A consumer that renders the three sections sees its committed document
  reported out of date once and rebuilds. No consumer that omits them is
  affected, and the three ids belong to no default section list.
  A consumer parsing the document keeps working: unescaping a value that
  carries no backslash is the identity.
tests_old_behavior: |
  The obligation of project-map:CON-001 keeps a configuration naming no
  section rendering the legacy nine unchanged, which is where the prose
  cells and their escaping remain observable.
tests_new_behavior: |
  A fixture whose declaration carries an underscore renders that name in
  a detection section as inline code with no escape, and a member named
  `__init__` survives a round trip through the document as the four
  underscores it was written with rather than as emphasis.
---
```

```yaml
---
id: project-map:DLT-016
type: Delta
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-07-30T12:26:55.673Z
    change_request: entity identity and legacy cell markup
    scope: first-time-approval
partition_id: project-map
title: an entity is reported as the declaration it is, not as its bare name
target_id: project-map:CTR-003
kind: replace
baseline_version: project-map:BL-001
compatibility_action: migrate
surface_impact:
  - id: project-map:SUR-002
    intended_version: "3.0.0"
as_is: |
  The entities and enums sections identify a declaration by its bare
  name. In a service-sized repository that name is not unique: one
  validation service declares seventeen Go structs called `Config`, so
  its document carries six identical `### ` + "`Config`" + ` headings
  that a reader can tell apart only by the source line beneath them, and
  seventeen names in total lose twenty-six entries that way.
  The Go adapter compounds it. Methods are collected into a map keyed on
  the bare receiver type across every file, so each of those `Config`
  types is reported with the union of the methods of all of them. The
  document names members the type does not have, and repeats a member
  two packages both declare. A method cannot be declared outside the
  package of its receiver, so the key was always wrong.
  A field type is emitted as written, so an anonymous struct spanning
  lines reaches the document with its indentation encoded as `&#x9;`,
  and a Go pointer type is escaped as `\*` because the field bullet is
  prose.
to_be: |
  A declaration whose bare name no other declaration claims is reported
  as that name. Where two or more claim it, each is qualified by the
  shortest suffix of its declaring directory that tells it apart, so
  `logic/bunker/config.go` reads `bunker.Config`. The qualifier is a
  pure function of the extracted set and adds nothing where nothing
  collides.
  A Go method is attributed to the receiver's package, so a type is
  reported with its own members and no others.
  A field type is folded onto one line, and a field bullet is inline
  code: a name and a type are tokens, and in prose the serializer
  escapes the pointer marker. An enum member is a token by the same
  reading and is inline code too; the sections this Delta already
  re-heads should not spell half their content one way and half the
  other.
  project-map:SUR-002 takes a minor bump from 1.2.0 to 1.3.0. Every
  `surface_impact` declaration on it belonging to a finalized Delta
  names 1.3.0 from here, superseding the pin project-map:DLT-015 set.
migration_note: |
  A consumer rebuilds once. A heading that was ambiguous changes; one
  that was not is untouched, so a document whose names never collided is
  unchanged apart from the field bullets.
  The method lists that change were wrong before: they reported members
  of types in other packages.
tests_old_behavior: |
  No test preserved the old behavior, because the old behavior was the
  defect: `as_is` records it. The existing obligations of
  project-map:CTR-003 keep the section headings, the metadata rows and
  the ordering of project-map:INV-002 unchanged.
tests_new_behavior: |
  A fixture declaring one type name in two packages renders two distinct
  headings, attributes each method only to the package declaring its
  receiver, renders a pointer field and an enum member without an
  escape, and folds an anonymous struct onto one line with no encoded
  tab.
---
```

```yaml
---
id: project-map:DLT-017
type: Delta
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-08-04T10:58:27.069Z
    change_request: "phase G: the unclassified ratchet"
    scope: first-time-approval
partition_id: project-map
title: the command surface gains the strict flag and its verdict code
target_id: project-map:CTR-001
kind: extend
baseline_version: project-map:BL-001
compatibility_action: ignore
surface_impact:
  - id: project-map:SUR-001
    intended_version: "2.0.0"
as_is: |
  project-map:CTR-001 declares `build` with `--config`, `--out`,
  `--only`, `--json`, `--check` and `--verbose`, and exit codes 0
  through 5. A repository adopting detection has no way to accept the
  diagnostics it starts with while refusing new ones: every code the
  taxonomy carries is either about the artifact's bytes or about a
  config-time error.
to_be: |
  `build` additionally accepts `--strict`, default false, and
  `.project-map.yaml` additionally accepts
  `detect.unclassified_baseline`, a path defaulting to null whose schema
  project-map:CTR-010 fixes.
  Exit code 6 joins the taxonomy: under `--strict`, detection emitted a
  diagnostic the baseline does not list, or the baseline lists one no
  diagnostic matches. It is reachable only with the flag, so no
  invocation that exits 0 through 5 today changes.
  6 sits below 3 and 4 in precedence. Those two name a fact about the
  artifact and about the configuration, which hold whether or not a
  baseline exists; 6 names a verdict about a policy the repository set
  for itself.
  project-map:SUR-001 takes a minor bump from 1.2.0 to 1.3.0: an added
  flag and an added key, each defaulting to the prior behavior. Every
  `surface_impact` declaration on it belonging to a finalized Delta
  names 1.3.0 from here, superseding the pin project-map:DLT-011 set.
migration_note: |
  Nothing changes for an invocation that does not pass `--strict`. A
  configuration that names no baseline validates as before.
tests_old_behavior: |
  The existing obligation of project-map:CTR-001 keeps each documented
  argv yielding its documented exit code, and keeps a build without the
  flag reading no baseline.
tests_new_behavior: |
  A build with `--strict` over a fixture whose baseline covers its
  diagnostics exits 0; removing one entry exits 6; an entry matching
  nothing exits 6; and a build without the flag over the same fixture
  exits on its own terms.
---
```

```yaml
---
id: project-map:DLT-018
type: Delta
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-08-04T13:18:20.276Z
    change_request: "phase G: the enums slice"
    scope: first-time-approval
partition_id: project-map
title: a Go enum split across const blocks is reported once
target_id: project-map:GA-001
kind: replace
baseline_version: project-map:BL-001
compatibility_action: migrate
surface_impact:
  - id: project-map:SUR-002
    intended_version: "3.0.0"
as_is: |
  The Go adapter reports one entry per `const` block rather than per
  enumerated type. A repository that splits an enum across two blocks —
  a common shape where a type gains values over time — is reported
  twice, each entry carrying a fraction of the members. One validation
  service reports `models.PollingPath` twice and another reports
  `core/exceptions.ReasonCode` four times; the qualified headings of
  project-map:DLT-016 cannot tell them apart, because they name one type
  in one package and differ only in which members they happened to see.
to_be: |
  The entry is keyed on the declared type within its package, as
  project-map:BEH-015 fixes. Two blocks typing one enum report one entry
  carrying the members of both in the order the blocks appear, and a
  Python enum nested in a class is named by the chain that reaches it.
  project-map:SUR-002 takes a minor bump from 1.3.0 to 1.4.0: the
  document's structure is unchanged and only the grouping of rows a Go
  repository already had moves. Every `surface_impact` declaration on it
  belonging to a finalized Delta names 1.4.0 from here, superseding the
  pin project-map:DLT-016 set.
migration_note: |
  A consumer rebuilds once. A repository whose every Go enum lives in a
  single block and whose every Python enum sits at module level is
  unchanged. One that splits an enum sees its entries become one; one
  that nests an enum sees it gain its owner's name.
tests_old_behavior: |
  No test preserved the old grouping, because it was the defect: `as_is`
  records it. The existing obligation of project-map:CTR-003 keeps the
  section heading and the ordering of project-map:INV-002 unchanged.
tests_new_behavior: |
  A fixture splitting one typed enum across two const blocks reports one
  entry carrying every member of both; a fixture whose blocks type two
  different enums still reports two; and two Python classes each nesting
  an enum of one name report two entries named by their owners.
---
```

```yaml
---
id: project-map:DLT-019
type: Delta
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-08-04T14:13:51.963Z
    change_request: "phase G: rebind the legacy section ids"
    scope: first-time-approval
partition_id: project-map
title: the legacy section ids are rebound to the reworked detectors
target_id: project-map:CTR-003
kind: replace
baseline_version: project-map:BL-001
compatibility_action: reject
surface_impact:
  - id: project-map:SUR-002
    intended_version: "3.0.0"
as_is: |
  `endpoints` and `interactions` render the prior extractors, which
  recognize a route and a client by the shape of a name. Consumers
  disabled both: one validation service reported nineteen real routes
  beside thirty decoys, and the other reported fifty-six clients with no
  destination on any of them. The reworked detection renders beside them
  under `inbound_endpoints` and `outbound_operations`, so a repository
  that wants it carries two sections describing one thing.
  project-map:CON-001 held the pair to the prior extractors for the
  current major of project-map:SUR-002 precisely so a consumer could
  compare the two outputs on its own sources before switching. That
  comparison has been made on both validation services.
to_be: |
  `endpoints` renders the inbound facts of project-map:CTR-006 and
  `interactions` renders its outbound operations. Both keep the heading
  they had — "HTTP endpoints" and "External dependencies" — so a reader
  and an anchor into the document still land where they did.
  `inbound_endpoints` and `outbound_operations` leave the accepted
  SectionId set; a configuration naming either is rejected as an unknown
  id and exits 5. They existed for one release, as the opt-in through
  which the comparison was made. `detection_coverage` stays: it names a
  section the prior extractors never had.
  The prior adapters are deleted with the ids that reached them.
  project-map:SUR-002 takes a major bump from 1.4.0 to 2.0.0. Two
  section ids change what they render, two are removed, and a repository
  that configures no detection loses both sections rather than seeing
  the prior output — which is the change consumers asked for, and it is
  breaking however welcome.
  Every `surface_impact` declaration on the Surface belonging to a
  finalized Delta names 2.0.0 from here, superseding the pin
  project-map:DLT-018 set.
migration_note: |
  A repository that configured `openapi` or `detect` and listed
  `inbound_endpoints` or `outbound_operations` renames the id to
  `endpoints` or `interactions`. A repository that configured neither
  sees both sections empty and should drop them from `sections` or
  configure detection; its committed document changes on the first
  rebuild either way.
  There is no silent path: an unknown id exits 5 rather than being
  ignored, so no configuration keeps validating while rendering nothing
  a reader expected.
  The reworked detection carries no built-in adapter: every fact comes
  from `openapi.serves`, `detect.inbound.routers` or
  `detect.outbound.sinks`. The prior extractors recognized aiohttp,
  FastAPI, Flask, Express, Fastify, gin, chi, echo and Spring without
  configuration, so this Delta removes endpoint reporting outright for
  TypeScript, JavaScript and Java, which have no shape to configure
  against and no built-in adapter yet. Python and Go repositories
  recover the section by declaring their router. The owner accepted this
  knowingly: the prior extractors reported decoys at a rate that had
  consumers disabling both sections, so what is removed is output no one
  relied on. Built-in adapters for the uncovered languages are named in
  §19 and are the work that closes the gap.
tests_old_behavior: |
  The obligation project-map:CON-001 carried — a legacy id rendering the
  prior output beside its reworked counterpart — is retired with the
  constraint. Its test is replaced rather than dropped: the same fixture
  now asserts that the legacy id renders the reworked output.
tests_new_behavior: |
  A fixture configuring detection and listing `endpoints` renders the
  inbound facts under "HTTP endpoints"; one listing `interactions`
  renders the outbound operations under "External dependencies"; a
  configuration naming `inbound_endpoints` exits 5; and a repository
  configuring no detection renders neither section.
---
```

```yaml
---
id: project-map:DLT-020
type: Delta
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-08-04T16:10:00.882Z
    change_request: shrink the map document to what a rebuild does not change
    scope: first-time-approval
partition_id: project-map
title: the map document stops reporting how it was generated
target_id: project-map:CTR-003
kind: replace
baseline_version: project-map:BL-001
compatibility_action: reject
surface_impact:
  - id: project-map:SUR-001
    intended_version: "2.0.0"
  - id: project-map:SUR-002
    intended_version: "3.0.0"
as_is: |
  The document opens with two paragraphs and closes with a table. The
  first paragraph names the tool version, the generation timestamp and
  the resolved revision; the second names the scanned and the excluded
  file count. The `metadata` SectionId renders an H2 "Generation
  metadata" over eight rows: Tool version, Config hash, Scanned files,
  Excluded, Build duration, Language, Frameworks, Errors.
  Every one of those values moves without any extracted fact moving.
  The timestamp differs on every build, so two people who rebuild one
  unchanged tree produce two conflicting lines. The revision differs on
  every commit. The tool version differs on every upgrade, and
  project-map:OQ-001 recorded that the Tool version row sits inside the
  compared bytes, so an upgrade alone reports every committed document
  as out of date.
  Nothing reads them. Check mode is the one consumer of the document
  the tool itself has, and project-map:INV-001 normalizes the lead
  paragraph and the Build duration row away before comparing. The
  document is committed and merged like source, so a field no consumer
  reads and every rebuild rewrites is a merge conflict that carries no
  information.
to_be: |
  The document opens with the constant paragraph "Generated by
  project-map. Do not edit by hand." and carries no other prose outside
  its sections. The coverage paragraph is removed. `metadata` leaves the
  accepted SectionId set; a configuration naming it under `sections`, or
  an invocation passing it to `--only`, is rejected as an unknown id and
  exits 5.
  The extraction errors the Errors row carried are rendered under an H2
  "Extraction errors", one bullet per entry naming the section and the
  message. That heading is not a SectionId: it is emitted whenever an
  entry exists, immediately after the lead paragraph, and absent when
  none does. A failing extractor stays visible in the document a
  repository commits, which is what project-map:BEH-004 requires of it.
  The tool version, the generation timestamp, the resolved revision, the
  config hash, the two file counts and the build duration stay in the
  JSON companion of project-map:GA-001 and in the sidecar of
  project-map:GA-002. Both are read by programs rather than merged by
  hand, and neither is written unless the repository asks for it.
  project-map:INV-001 loses its normalization: with no non-reproducible
  field left in the document, two builds over one tree are byte
  identical, and project-map:BEH-002 compares the committed bytes
  against the rendered bytes with nothing rewritten on either side.
  project-map:OQ-001 asked whether a tool version bump reporting every
  committed document out of date is the intended contract. Neither of
  its two options is taken: the row it is asked about is removed, so the
  question no longer has a subject.
  project-map:GA-001 moves from artifact version 1 to 2, because the
  structure of the emission changes in a way that breaks a reader of the
  prior one.
  project-map:SUR-002 takes a major bump from 2.0.0 to 3.0.0 and
  project-map:SUR-001 from 1.3.0 to 2.0.0: the document loses a section
  every committed copy carries, and the accepted SectionId set loses a
  value every configuration `init` has ever written carries. Every
  `surface_impact` declaration on either Surface belonging to a
  finalized Delta names the new version from here, superseding the pins
  project-map:DLT-019 and project-map:DLT-011 set.
migration_note: |
  A repository drops the `- metadata` line from `sections` in its
  configuration, and `init` stops writing it. Until it drops the line,
  build exits 5 naming the invalid value. There is no silent path: an
  unknown id is rejected rather than ignored.
  Every committed document changes on the first rebuild. The two lead
  paragraphs collapse into one constant line and the trailing table is
  gone, which is one commit per repository and removes the lines that
  conflicted.
  A consumer that read the tool version or the timestamp out of the
  markdown reads them from the JSON companion by setting `output.json`,
  which carries both under `metadata` and is unchanged by this Delta.
tests_old_behavior: |
  The obligation that the metadata table renders its eight rows in the
  declared order is retired with the table. It is replaced rather than
  dropped: the same fixture now asserts the document carries no
  "Generation metadata" heading, and a configuration naming `metadata`
  exits 5.
tests_new_behavior: |
  A rendered document opens with the constant paragraph and carries no
  timestamp, no tool version, no revision and no coverage line; a build
  whose extractor throws renders the "Extraction errors" heading with a
  bullet naming that section, and a build where none throws renders no
  such heading; a configuration listing `metadata` exits 5; and two
  builds over one tree produce equal strings with no normalization
  applied to either.
---
```

```yaml
---
id: project-map:DLT-021
type: Delta
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-08-04T16:10:00.955Z
    change_request: shrink the map document to what a rebuild does not change
    scope: first-time-approval
partition_id: project-map
title: a rendered anchor names the file that declares it, not the line
target_id: project-map:CTR-003
kind: replace
baseline_version: project-map:BL-001
compatibility_action: no_longer_guaranteed
surface_impact:
  - id: project-map:SUR-002
    intended_version: "3.0.0"
as_is: |
  The entities, enums, storage and workers sections render a
  declaration's anchor as `<file>:<line>`. The line is the one the
  declaration held when the document was built, so it moves whenever
  anything above it in that file grows or shrinks. Two branches that
  each edit one file conflict on every anchor below their edits, and
  neither anchor describes a change to the declaration it names.
  Between two builds the number is also wrong rather than absent: a
  reader who follows it lands on whatever occupies that line now.
to_be: |
  The anchor renders the file path alone. A reader locates the
  declaration by the name the heading beside it carries, which is what
  project-map:DLT-016 already made unambiguous.
  The line stays in the domain record, in the JSON companion of
  project-map:GA-001, and in the tie-breaker project-map:INV-002
  requires of every rendered collection. Nothing that consumes a line
  number loses it; the document stops printing one.
  The byte anchors of project-map:CTR-006 are untouched. They identify a
  fact rather than point a reader at a file, they are compared rather
  than read, and the facts artifact is not merged by hand.
migration_note: |
  Every committed document changes on the first rebuild: each anchor
  loses its `:<line>` suffix. A consumer that parsed `<file>:<line>` out
  of the markdown reads the line from the JSON companion by setting
  `output.json`, which carries `source.file` and `source.line`
  separately.
tests_old_behavior: |
  The obligation that an entity carries the source location of its
  declaration is narrowed rather than dropped: the same fixture now
  asserts the anchor is the file path and carries no line suffix.
tests_new_behavior: |
  A fixture whose entity, enum, table and worker are rendered carries
  each anchor as a file path with no `:<line>` suffix, and the JSON
  companion of the same build carries the line for each of them.
---
```

```yaml
---
id: project-map:DLT-022
type: Delta
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-08-04T16:10:01.024Z
    change_request: shrink the map document to what a rebuild does not change
    scope: first-time-approval
partition_id: project-map
title: a ranked collection reports its rank, not the tally it ranks on
target_id: project-map:CTR-003
kind: replace
baseline_version: project-map:BL-001
compatibility_action: no_longer_guaranteed
surface_impact:
  - id: project-map:SUR-002
    intended_version: "3.0.0"
as_is: |
  The bounded-contexts table carries a Files column holding the file
  count of each directory, and each entity carries a bullet reading
  "Referenced from N module(s)".
  Both numbers are already the key the collection is sorted on: contexts
  are ordered by file count descending, and entities by the importance
  score of which the inbound reference count is a weighted term. Each
  moves whenever a file is added under the directory or a module gains
  an import, neither of which changes the structure the section reports.
  Two branches that each add one file under one directory conflict on
  that row while agreeing about everything the row is there to say.
to_be: |
  The bounded-contexts table carries Path and Role. An entity carries
  its anchor, the names it inherits and its methods, and no reference
  count.
  The order of each collection is unchanged and is what reports
  magnitude: a context above another holds at least as many files, and
  an entity above another ranks at least as high. The order is the total
  order project-map:INV-002 already requires, so it is stable under
  everything but a change to the counts themselves.
  Both counts stay in the JSON companion of project-map:GA-001, which
  already carries `fileCount`, `referencedFrom` and `importance`.
  A count that heads the list it counts stays in the document: the field
  count of an entity and the migration count of the storage section move
  only when the list beneath them moves, so neither conflicts on its
  own. The detection coverage section keeps every measure it renders,
  because measuring is what the section is for.
migration_note: |
  Every committed document changes on the first rebuild: the Files
  column and the reference-count bullet disappear. A consumer that read
  either out of the markdown reads it from the JSON companion by setting
  `output.json`.
tests_old_behavior: |
  The obligation that a context entry carries its file count is retired
  with the column. It is replaced rather than dropped: the same fixture
  now asserts the table carries Path and Role alone, and that the row
  order is still file count descending with the path breaking ties.
tests_new_behavior: |
  A rendered contexts table carries the headers Path and Role and no
  other; an entity block carries no reference count; and over a fixture
  whose directories hold different file counts the row order is file
  count descending with the path ascending where counts tie.
---
```

```yaml
---
id: project-map:DLT-023
type: Delta
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-08-05T08:22:51.798Z
    change_request: the coverage measures leave the document for the artifact
    scope: first-time-approval
partition_id: project-map
title: the coverage measures leave the document for the artifact that holds them
target_id: project-map:CTR-003
kind: replace
baseline_version: project-map:BL-001
compatibility_action: reject
surface_impact:
  - id: project-map:SUR-001
    intended_version: "2.0.0"
  - id: project-map:SUR-002
    intended_version: "3.0.0"
as_is: |
  `detection_coverage` renders an H2 "Detection coverage" over the
  coverage measures and, where any exist, the aggregated diagnostics.
  Every cell of it is a tally. On one validation service the section
  reads 166 declared routes, 0 reconciled, 73 classified operations and
  52 resolved: five numbers that move on any commit touching a route, a
  call site or a served specification, and that say nothing a reader
  acts on directly.
  project-map:DLT-022 kept the section for that reason, holding that
  measuring is what it is for. That reasoning stands for the measures
  and not for the place they are printed: the same numbers are content
  of the facts artifact under `coverage` and `diagnostics`, which
  project-map:BEH-013 already requires of it.
to_be: |
  `detection_coverage` leaves the accepted SectionId set. A
  configuration naming it under `sections`, or an invocation passing it
  to `--only`, is rejected as an unknown id and exits 5. The two
  detection ids that remain are `endpoints` and `interactions`.
  The measures and the aggregated diagnostics stay where a program reads
  them: `coverage` and `diagnostics` of the artifact project-map:GA-002
  emits. Nothing about how either is computed changes, and
  project-map:BEH-013 is untouched.
  The carve-out project-map:DLT-022 made for this section is superseded.
  The rule it stated holds without exception: the map document reports
  structure, and a tally that moves without the structure moving belongs
  to the artifact.
migration_note: |
  A repository drops the `- detection_coverage` line from `sections`.
  Until it does, build exits 5 naming the invalid value.
  A reader who watched the measures reads them from
  `<output.facts>` under `coverage`. A repository that wants an
  unclassified site to fail a build already has the mechanism for it:
  `--strict` against the baseline of project-map:CTR-010, which is what
  the diagnostics table could only be read to do by hand.
tests_old_behavior: |
  The obligations that the section renders its measures and that a
  closed-enum measure renders as code are retired with the section.
  They are replaced rather than dropped: the same fixture now asserts
  the document carries no "Detection coverage" heading and that a
  configuration naming the id exits 5.
tests_new_behavior: |
  A configuration listing `detection_coverage` exits 5; a build over a
  fixture with detection configured renders no "Detection coverage"
  heading; and the artifact of that same build still carries `coverage`
  and `diagnostics`.
---
```

```yaml
---
id: project-map:DLT-024
type: Delta
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-08-05T09:16:12.898Z
    change_request: a detection row reports what was found, not its grade
    scope: first-time-approval
partition_id: project-map
title: a detection row reports what was found, not how the analyzer graded it
target_id: project-map:CTR-003
kind: replace
baseline_version: project-map:BL-001
compatibility_action: no_longer_guaranteed
surface_impact:
  - id: project-map:SUR-002
    intended_version: "3.0.0"
as_is: |
  `endpoints` renders a Resolution column between the route and the
  provenance; `interactions` renders one after the destination. Each
  carries the value project-map:CTR-006 derives: resolved, ambiguous,
  unresolved or conflicting.
  In the document the column restates the cells beside it. `unresolved`
  is the row whose method, route or destination already reads
  `unknown(<reason>)`, and `resolved` is the row where none does. The
  correspondence is not incidental: the ladder tests exactly the
  required fields, and every required field of an HTTP variant is a
  rendered column. Over the 776 rows the two live services render it
  holds in both directions without a single exception.
  Two values do carry what the other cells cannot. `ambiguous` says a
  second variant exists, and the table renders only the first;
  `conflicting` says two extractions of one core disagreed. Neither
  occurs in either service, and neither is actionable from a table
  cell: a reader who has one needs the variant set or the disagreeing
  anchors, and both are content of the artifact rather than of the
  document.
to_be: |
  Neither table carries a Resolution column. `endpoints` renders method,
  route, provenance and contracts; `interactions` renders owner, method,
  route and destination.
  The typed value stays on the fact. project-map:CTR-006 derives it
  unchanged, and every record of the artifact project-map:GA-002 emits
  carries it, beside the variant set and the evidence anchors that make
  a non-resolved grade actionable. Nothing about how it is derived, and
  nothing about the ratchet of project-map:CTR-010, changes.
  A reader keeps the answer the column gave in the document: a row
  whose method, route or destination reads `unknown(<reason>)` is a row
  the analyzer did not prove, and the reason names why.
migration_note: |
  A consumer parsing either table by column index shifts: Resolution
  was column 3 of the endpoints table and column 5 of the external
  dependencies table. A consumer wanting the grade reads `resolution`
  from `<output.facts>`, where it has been since project-map:CTR-006
  was approved.
  No configuration key, no section id and no heading text changes, so
  nothing a repository declares is affected.
tests_old_behavior: |
  The obligation that a closed-enum cell renders as inline code was
  carried by the resolution cells of both tables. It is not dropped:
  the same fixture continues to assert it over the provenance cell of
  the endpoints table, which is the other closed enum the document
  renders.
tests_new_behavior: |
  A build over a fixture with both detection sections configured
  renders an endpoints header of exactly Method, Route, Provenance,
  Contracts and an external-dependencies header of exactly Owner,
  Method, Route, Destination; no row of either table carries a
  resolution value; and the artifact of that same build still carries
  `resolution` on every record.
---
```

```yaml
---
id: project-map:DLT-025
type: Delta
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-08-05T09:37:02.155Z
    change_request: a value read out of the source renders as code, not as escaped prose
    scope: first-time-approval
partition_id: project-map
title: a value read out of the source renders as code, not as escaped prose
target_id: project-map:CTR-003
kind: replace
baseline_version: project-map:BL-001
compatibility_action: no_longer_guaranteed
surface_impact:
  - id: project-map:SUR-002
    intended_version: "3.0.0"
as_is: |
  project-map:DLT-015 made every cell of the two detection sections
  inline code and left the rest of the document prose. The rule it
  stated was about the value, not about the section: a token the tool
  read out of the source is not prose and the markdown serializer must
  not treat it as such. Applying it to two sections only left the same
  defect everywhere else.
  A serializer escapes prose. Every remaining prose position that
  carries a token therefore renders it altered: the H1 spells a project
  named example_service as `example\_service`, and the same happens to
  a bounded-context path, a table name, a model name, a source path, a
  revision, an alembic operation name in a migration summary, and a
  topic a worker subscribes to.
  The escape is not cosmetic. A reader copying the name out of the
  document copies a name that does not exist, and a grep for the
  declared spelling misses the line that reports it.
to_be: |
  A value the tool read out of the source or out of the configuration is
  inline code wherever the document carries it: the project name in the
  H1, a bounded-context path, a table name, a model name, a source path,
  a revision, a touched-table list, a migration summary, and a topic a
  worker subscribes to.
  Prose stays what the tool wrote itself: the role of a bounded context,
  a bullet label, a heading, an extraction message. The serializer
  escapes nothing inside code and parses no emphasis there, so a name
  carrying an underscore renders as the name it was declared with.
migration_note: |
  A consumer matching the H1 on `^# Project Map: ` still matches; one
  that read the project name as the rest of the line now reads it
  between backticks. A consumer that unescaped `\_` back to `_` to
  recover a path or a topic stops needing to.
  No configuration key, no section id and no heading text other than the
  H1 changes.
tests_old_behavior: |
  No obligation asserted the escaped form; the closest, on
  project-map:DLT-015, asserted its absence inside the two detection
  sections. It is widened rather than replaced: the same predicate now
  holds over the whole document.
tests_new_behavior: |
  A build over a fixture whose project name, bounded-context path,
  storage table and worker topic all carry an underscore renders a
  document containing no backslash-escaped underscore anywhere, and
  renders each of those four values as inline code.
---
```

```yaml
---
id: project-map:DLT-026
type: Delta
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-08-05T09:37:02.218Z
    change_request: a field list reports its length by its length
    scope: first-time-approval
partition_id: project-map
title: a field list reports its length by its length
target_id: project-map:CTR-003
kind: replace
baseline_version: project-map:BL-001
compatibility_action: no_longer_guaranteed
surface_impact:
  - id: project-map:SUR-002
    intended_version: "3.0.0"
as_is: |
  An entity introduces its fields with the label "Fields (N):", where N
  is the number of bullets printed directly beneath it. The bullets are
  the same list, in full, on the following lines.
  N therefore reports nothing the reader cannot count off the page, and
  it moves on every field added or removed. Two authors adding one field
  each to one entity conflict on the label, having touched no line the
  other touched.
to_be: |
  The label is the bare "Fields:". The bullets under it report how many
  there are, the same way the row order of a ranked collection reports
  the magnitude it is ranked on under project-map:DLT-022.
  Nothing about which fields are reported changes: `entities.top_n`,
  `entities.include_fields` and the ordering are untouched, and the JSON
  companion of project-map:GA-001 carries the field array as before.
migration_note: |
  A consumer parsing the count out of the label reads `fields.length`
  from `project-map.json`. A consumer matching the label on
  `^Fields` still matches.
tests_old_behavior: |
  No obligation asserted the count; project-map:CTR-003 named the field
  bullet and its type folding and never named the label. The label is
  named by this delta so that it stops being unmodeled.
tests_new_behavior: |
  A build over a fixture with a multi-field entity renders the label
  "Fields:" exactly, renders no parenthesized count on it, and renders
  one bullet per field.
---
```

```yaml
---
id: project-map:DLT-027
type: Delta
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-08-05T10:59:20.217Z
    change_request: a version floor a build ratchets, and a unit digest that covers what it declares
    scope: first-time-approval
partition_id: project-map
title: a repository declares the lowest tool version allowed to rebuild it
target_id: project-map:CTR-002
kind: extend
baseline_version: project-map:BL-001
compatibility_action: ignore
surface_impact:
  - id: project-map:SUR-001
    intended_version: "2.0.0"
as_is: |
  Nothing in the configuration names a tool version, and no command
  compares its own version against anything a repository declares. Every
  installed release builds every repository.
  The consequence is a silent regression channel. A developer holding an
  older release runs build and overwrites a document and an artifact
  produced by a newer one, reverting both the format and the content,
  and neither the run nor check mode names the cause. The existing
  fingerprint does not cover it: `analyzer_build_digest` is a content
  hash of the detection subtree alone, so it moves for no change to the
  document renderers, and the artifact it guards is absent from every
  repository whose `output.facts` is null.
to_be: |
  A top-level key `min_tool_version` carries the lowest release allowed
  to rebuild the repository. Its grammar is three dot-separated
  components, each either "0" or a digit sequence with no leading zero.
  A value outside that grammar, an unquoted value YAML reads as a
  number, and a prerelease value are each rejected at configuration
  time.
  The key defaults to absent. A configuration that omits it behaves
  exactly as it does today, so every existing repository validates
  unchanged.
  The key is excluded from the analysis unit by project-map:CTR-004,
  which names the three configuration sections the unit carries. It
  names which binary runs rather than what is analyzed, so the facts of
  a repository do not move when its floor does.
  Rejection of an unrecognized top-level key, which project-map:CTR-002
  already fixes as contract, is what carries this backward. A release
  that predates the key rejects a configuration carrying it rather than
  rebuilding the repository, which is the only mechanism that reaches an
  installation this change is never shipped to.
migration_note: |
  A repository adopts the floor by adding one line. Until it does,
  nothing changes for it.
  Adding the line is what breaks an older installation, by design: that
  installation reports an unrecognized key and exits non-zero. The
  message it prints names the key and nothing else, because no text of
  this release reaches it. The configuration comment `init` writes above
  the key is the only channel that does, so a repository adopting the
  floor by hand carries that comment over.
tests_old_behavior: |
  The obligation that a document carrying an unknown top-level key is
  rejected is unchanged and continues to hold; `min_tool_version` joins
  the recognized set and every other unknown key stays rejected.
tests_new_behavior: |
  A configuration carrying a well-formed floor validates; a floor
  outside the grammar, a floor written unquoted as a number, and a
  prerelease floor each exit 5 naming the key; a configuration omitting
  the key validates and produces the configuration hash it produced
  before the key existed.
---
```

```yaml
---
id: project-map:DLT-028
type: Delta
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-08-05T10:59:20.285Z
    change_request: a version floor a build ratchets, and a unit digest that covers what it declares
    scope: first-time-approval
partition_id: project-map
title: a successful build raises the floor it cleared
target_id: project-map:POL-001
kind: extend
baseline_version: project-map:BL-001
compatibility_action: ignore
surface_impact:
  - id: project-map:SUR-001
    intended_version: "2.0.0"
  - id: project-map:SUR-002
    intended_version: "3.0.0"
as_is: |
  `build` writes the map document, the JSON companion where configured,
  and the facts artifact with its sidecar where configured. The
  configuration file belongs to `init` alone.
  A floor nobody raises is a floor that goes stale. The release that
  first declares one protects the repository against every release below
  it and against nothing above, so the guarantee decays with every
  version that ships after the line was written.
to_be: |
  The write set of `build` gains `<config.sourcePath>`, the file
  discovery resolved, admitted only when all of the following hold: the
  run wrote its artifacts and its exit code is 0; the configuration
  carries `min_tool_version`; the source is a YAML or JSON document; and
  the running release is higher than the floor in major and minor.
  The path is `<config.sourcePath>` rather than a path resolved against
  `<project_root>`, because `--config` accepts a path outside the
  project root and this write follows it there.
  The write replaces the bytes of the floor value and nothing else. Byte
  ranges outside the value are preserved, so comments, blank lines, line
  endings, indentation and the quoting of every other key survive.
  `build --check` keeps the empty write set. It returns before the write
  block, so the guarantee holds by construction rather than by a flag
  test.
  A raise that fails is reported and does not fail the build. A
  read-only checkout, a mounted working copy and a configuration owned
  by another user each leave the run at exit 0 with its artifacts
  written and a message naming the line to raise by hand.
migration_note: |
  A repository whose configuration is a TypeScript or JavaScript module,
  or whose configuration lives in `package.json`, is never rewritten:
  the first cannot be spliced, and for a TypeScript or JavaScript
  project those two file names are inside the scanned source set, so
  writing to one would move the inputs of the map itself. Those
  repositories read the floor and raise the line by hand.
tests_old_behavior: |
  The obligation that `build --check` opens no path under the fixture
  for writing is unchanged and gains the case where the running release
  is higher than the floor.
tests_new_behavior: |
  A build above the floor writes exactly one path beyond its artifacts,
  and the bytes of that file differ only in the floor value, with a
  comment above the line, a comment trailing it on the same line, a
  carriage return and an unrelated long line all preserved. A build at
  or below the floor, a build under `--check`, a build exiting 6 under
  `--strict`, and a build whose configuration is not writable each leave
  the file byte-identical.
---
```

```yaml
---
id: project-map:DLT-029
type: Delta
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-08-05T10:59:20.349Z
    change_request: a version floor a build ratchets, and a unit digest that covers what it declares
    scope: first-time-approval
partition_id: project-map
title: a tool too old for the repository is its own exit code
target_id: project-map:CTR-001
kind: extend
baseline_version: project-map:BL-001
compatibility_action: ignore
surface_impact:
  - id: project-map:SUR-001
    intended_version: "2.0.0"
as_is: |
  The taxonomy runs 0 through 6. Its own test obligation is behind it:
  the failure scenario names an exit code outside {0, 1, 2, 3, 4, 5},
  which project-map:BEH-014 left stale when it added 6.
  Exit 5 covers every configuration-time error. Reusing it for a refusal
  by version would put "your installation is older than this repository
  requires" and "you misspelled a key" behind one code, and the caller
  that has to tell them apart is the git hook, whose message is the only
  thing a blocked developer reads.
to_be: |
  The taxonomy declares 7 for a run whose release is lower than the
  floor the configuration declares, per project-map:BEH-017. The run is
  refused before anything is built, it writes no path, and the message
  names the running version, the floor and the file that declares it.
  The failure scenario names an exit code outside {0, 1, 2, 3, 4, 5, 6,
  7}, closing the gap that already existed for 6.
  Exit 5 keeps its meaning unchanged.
  A release predating project-map:DLT-027 does not return 7. It rejects
  the unrecognized key with whatever code that release carries: every
  published release so far returns 1 with a schema error naming the
  key, because the mapping of a configuration-time error onto 5 landed
  after them. So 7 identifies this release refusing a floor it
  understands, and nothing identifies the opposite direction to a
  caller. The comment `init` writes above the key carries that
  explanation instead.
migration_note: |
  A caller treating any non-zero code as failure is unaffected. A caller
  enumerating codes gains one value.
tests_old_behavior: |
  The obligation that each declared exit code is produced by a fixture
  triggering exactly that condition is unchanged and gains a row for 7.
  The row for 6 was already owed and is closed by
  project-map:BEH-014's own coverage.
tests_new_behavior: |
  A build and a check against a floor above the running release each
  exit 7 and open no path under the fixture for writing.
---
```

```yaml
---
id: project-map:DLT-030
type: Delta
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-08-05T10:59:20.436Z
    change_request: a version floor a build ratchets, and a unit digest that covers what it declares
    scope: first-time-approval
partition_id: project-map
title: the unit digest covers the configuration the unit declares
target_id: project-map:CTR-004
kind: replace
baseline_version: project-map:BL-001
compatibility_action: no_longer_guaranteed
surface_impact:
  - id: project-map:SUR-001
    intended_version: "2.0.0"
  - id: project-map:SUR-003
    intended_version: "2.0.0"
as_is: |
  project-map:CTR-004 names what the analysis unit carries from the
  configuration: the `detect`, `openapi` and `analysis_unit` sections.
  The emission does not honor that. It folds the configuration hash,
  which covers every validated key at every depth, into the unit digest,
  so the digest moves for keys the unit does not contain.
  Two consequences follow. Editing a key that only the map document
  reads, `entities.top_n` or `sections`, changes `analysis_unit_digest`
  and drifts the facts artifact although no fact moved. And a key
  written by the build itself would invalidate the artifact of the run
  that wrote it: the artifact is rendered from the configuration as
  loaded, so a value raised afterwards leaves the emitted digest stale
  against the file on disk, and `build` followed by `build --check`
  reports drift.
to_be: |
  The unit digest covers the `detect`, `openapi` and `analysis_unit`
  sections of the resolved configuration, which is what
  project-map:CTR-004 declares and nothing more. The rest of the
  configuration reaches the map document, and the configuration hash
  continues to cover the whole document for the JSON companion of
  project-map:GA-001.
  A key outside those three sections is therefore outside the unit by
  construction, with no key named as an exception. `build` stays a fixed
  point over a configuration it amends.
  project-map:INV-003 is unchanged. Every value in the artifact stays a
  function of the materialized bytes and the resolved configuration; the
  slice of configuration it depends on is now the slice the contract
  declares.
migration_note: |
  Every repository emitting a facts artifact sees its
  `analysis_unit_digest` change once, and `build --check` reports drift
  until the artifact is rebuilt and committed. No fact, no diagnostic
  and no coverage measure changes value.
  One case survives the narrowing: a repository that lists its own
  configuration file under `analysis_unit.config_declarations` puts
  those bytes in the unit directly, so any edit to that file moves the
  digest. That is the declared behavior of `config_declarations` and it
  is not an exception to this rule.
tests_old_behavior: |
  The obligation that two builds over one unit produce byte-identical
  artifacts is unchanged. The obligation that a configuration change
  moves the digest is narrowed rather than dropped: it now holds for the
  three declared sections and is asserted not to hold outside them.
tests_new_behavior: |
  Editing a key outside the three sections leaves the artifact
  byte-identical; editing a key inside any of them changes it; and a
  build followed by a check exits 0 over a fixture whose configuration
  the same build amended.
---
```

```yaml
---
id: project-map:BEH-017
type: Behavior
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-08-05T10:59:20.091Z
    change_request: a version floor a build ratchets, and a unit digest that covers what it declares
    scope: first-time-approval
partition_id: project-map
title: build and facts — refuse below the declared floor, raise the floor cleared
given: |
  - a configuration that validates per project-map:CTR-002
  - the configuration carries `min_tool_version`
when: user runs `project-map build` or `project-map facts`
then: |
  The running release is compared against the floor on major, minor and
  patch as numbers. A release lower than the floor is refused before
  anything is read beyond the configuration: exit code 7, no path opened
  for writing, and a message naming the running version, the floor, the
  file that declares it, and what to do: that the tool has to be
  upgraded, the command that upgrades it spelled in full, and lowering
  the floor as the deliberate alternative.
  A prerelease whose three release components equal the floor clears it.
  A release of X carries the format of X, and a repository that
  published a candidate does not lock its own testers out of it.
  A run that clears the floor proceeds unchanged. When it is `build`
  without `--check`, its exit code is 0, its running release is not a
  prerelease, its configuration source is a YAML or JSON document, and
  its major and minor together exceed the floor's, the run then rewrites
  the floor value to `<major>.<minor>.0` of the running release. The
  raise happens after every artifact is written, so a floor never claims
  a build that did not finish.
  The target is `<major>.<minor>.0` rather than the running version
  because a patch release carries the format of its minor. Raising to
  the patch would let one invocation of an arbitrary release lock a
  whole team out over a difference no emission reflects.
  The rewrite replaces the bytes of the value and nothing else, per
  project-map:POL-001. A value the tool cannot locate as a plain scalar,
  which is a value carrying an anchor, an alias or a block scalar, and a
  key present more than once, are each reported and left alone rather
  than guessed at.
  A raise that fails for any reason is reported and leaves the exit code
  at 0. The artifacts were written; the line is raised by hand.
negative_cases:
  - the configuration omits the key => neither refusal nor raise, and no
    message
  - the running release equals the floor => no refusal and no raise
  - the run is `build --check` => the comparison still refuses, and a
    clearing run writes nothing, per project-map:POL-001
  - the run exits 6 under `--strict` => no raise, because a successful
    build is exit 0
  - the configuration is a TypeScript or JavaScript module, or lives in
    `package.json` => the floor is read and enforced, and the raise
    reports the version to set by hand
  - a release predating project-map:DLT-027 => it rejects the
    unrecognized key and exits non-zero with its own code, which for
    every published release is 1; that rejection is the mechanism this
    behavior relies on for installations it never reaches
out_of_scope:
  - adding the key where it is absent, which `init` does and `build`
    does not
  - any command other than `build` and `facts`; `version` in particular
    is never refused, because it is what a blocked reader runs
applicability:
  invariant_to_all_axes: true
concurrency_model:
  actor_concurrency: single_per_process
  read_consistency: strong
  idempotency: none
  time_source: none
data_scope: all_data
policy_refs:
  - project-map:POL-001
  - project-map:POL-002
test_obligation:
  predicate: |
    A fixture whose floor exceeds the running release exits 7 from both
    `build` and `build --check` and leaves every path under it
    unchanged. A fixture whose floor is below the running release has
    its floor raised to the running major and minor with patch zero,
    with every byte outside that value preserved, and the same fixture
    under `--check`, under a `--strict` verdict of 6, and with an
    unwritable configuration is left byte-identical.
  test_template: integration
  boundary_classes:
    - floor above, equal to, and below the running release
    - floor differing in patch alone
    - key absent
    - build versus build --check versus facts
    - configuration writable versus read-only
    - value plain versus anchored, aliased, or a block scalar
  failure_scenarios:
    - a refusal that writes a path
    - a raise that lowers the floor
    - a raise after a build that did not reach exit 0
    - a raise that reformats a byte outside the floor value
    - a failed raise that turns exit 0 into a non-zero exit
---
```

```yaml
---
id: project-map:INV-006
type: Invariant
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-08-05T10:59:20.152Z
    change_request: a version floor a build ratchets, and a unit digest that covers what it declares
    scope: first-time-approval
partition_id: project-map
title: the declared floor never decreases
always: |
  No command writes a `min_tool_version` lower than the one it read. The
  only command that writes the key at all is `build`, and it writes only
  a value strictly greater in major and minor than the value present.
  A floor therefore moves in one direction over the life of a
  repository, whichever releases build it in whichever order. A release
  below the floor is refused before it can write, and a release above it
  either raises the floor or leaves it alone.
scope: the `min_tool_version` value of a repository's configuration
evidence: public_api
stability: contractual
data_scope: all_data
applicability:
  invariant_to_all_axes: true
concurrency_model:
  actor_concurrency: single_per_process
  read_consistency: strong
  idempotency: none
  time_source: none
negative_cases:
  - a human edits the key downward, which is the deliberate and only way
    to lower a floor and is outside what any command does
  - two working copies raise the floor to different values, which
    version control resolves as a conflict on that line rather than as a
    lowering
out_of_scope:
  - a configuration the tool refuses to rewrite, where the floor moves
    only by hand
  - the running release, which this invariant does not constrain
test_obligation:
  predicate: |
    Over a fixture built repeatedly, the floor read after each build is
    greater than or equal to the floor read before it, and a build whose
    release is below the floor leaves the value untouched.
  test_template: integration
  boundary_classes:
    - a build above the floor followed by a build at the raised floor
    - a build refused below the floor
  failure_scenarios:
    - a build writing a floor below the one it read
    - a refused build writing the key at all
---
```

```yaml
---
id: project-map:DLT-031
type: Delta
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-08-05T13:28:25.415Z
    change_request: the refusal names the remedy, not only the mismatch
    scope: first-time-approval
partition_id: project-map
title: the refusal names the remedy, not only the mismatch
target_id: project-map:BEH-017
kind: replace
baseline_version: project-map:BL-001
compatibility_action: ignore
surface_impact:
  - id: project-map:SUR-001
    intended_version: "2.0.0"
as_is: |
  The refusal names the running version, the floor and the file that
  declares it. All three are facts about the mismatch and none of them
  is an instruction.
  The reader is left to work out what to do, and the population that
  reaches this message is exactly the population that does not know the
  key exists: someone whose install predates it, running a repository
  that adopted it. Telling that reader only that two numbers disagree
  spends the one message this release gets to send them.
to_be: |
  The refusal additionally names what to do. It states that the tool has
  to be upgraded, gives the command that upgrades it, and names lowering
  the floor as the deliberate alternative for a reader who means to stay
  where they are.
  The command is spelled in full rather than described, so that it is
  copied rather than reconstructed.
  Nothing else about the refusal changes: the same condition, the same
  exit code 7, the same empty write set.
migration_note: |
  A caller matching the message text sees more lines than before. Exit
  code 7 is the stable signal and is unchanged.
tests_old_behavior: |
  The obligation that a run below the floor exits 7 and opens no path
  for writing is unchanged.
tests_new_behavior: |
  A run refused by the floor writes a message that carries the upgrade
  command verbatim, the floor, and the path of the file declaring it.
---
```

```yaml
---
id: project-map:DLT-032
type: Delta
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-08-05T14:28:47.355Z
    change_request: the migrations heading says the list is a tail, not how long
    scope: first-time-approval
partition_id: project-map
title: the migrations heading says the list is a tail, not how long the tail is
target_id: project-map:CTR-003
kind: replace
baseline_version: project-map:BL-001
compatibility_action: no_longer_guaranteed
surface_impact:
  - id: project-map:SUR-002
    intended_version: "3.0.0"
as_is: |
  Storage renders two H3 headings, "Tables" and "Migrations (last N)",
  and project-map:CTR-003 describes neither. They are emission no
  normative statement reaches.
  The parenthetical is not the same defect project-map:DLT-026 removed
  from the field label. There the bullets were the whole list, so the
  count restated the page. Here the list is a tail capped by
  `storage.last_n`, and a reader who sees five rows under a bare heading
  cannot tell five migrations from five of ninety. That the list is
  truncated is information the rows do not carry.
  The number is not. N is the row count, which the table already gives,
  and it moves whenever a repository crosses below its own cap.
to_be: |
  The heading is "Recent migrations". It states that the collection is a
  tail; the rows state how long it is. "Tables" is unchanged.
  Both storage headings are named by project-map:CTR-003, so the
  emission stops being unmodeled and a later change to either is a Delta
  rather than an internal decision.
migration_note: |
  A consumer matching `^### Migrations` matches `^### Recent migrations`
  no longer. The cap itself is readable where it is set,
  `storage.last_n` in the configuration.
tests_old_behavior: |
  No obligation asserted the heading, because project-map:CTR-003 did
  not name it. The obligation is created rather than replaced.
tests_new_behavior: |
  A build over a fixture carrying migrations renders "### Recent
  migrations" exactly, renders no parenthesized count on it, and renders
  "### Tables" beside it.
---
```

```yaml
---
id: project-map:DLT-033
type: Delta
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-08-06T12:55:22.411Z
    change_request: P0 detection fixes
    scope: first-time-approval
partition_id: project-map
title: the two artifact fingerprints are two values, and the analyzer names what it was built from
target_id: project-map:CTR-008
kind: replace
baseline_version: project-map:BL-001
compatibility_action: no_longer_guaranteed
surface_impact:
  - id: project-map:SUR-001
    intended_version: "3.0.0"
  - id: project-map:SUR-003
    intended_version: "3.0.0"
as_is: |
  project-map:CTR-008 declares an `analyzer_build_digest` covering the
  detector source, the tree-sitter runtime, every language grammar, the
  specification and YAML parsers and the canonicalizer, and the
  adapter-registry digest as a separate value. The emission honors
  neither half.
  One constant is passed to both artifact fields and to the registry
  version project-map:CTR-004 folds into the unit digest, so the two
  values the contract declares separate are one value, and the registry
  digest covers whatever the analyzer covers.
  That constant covers the detector tree and the fact IR alone. No
  grammar, no runtime and no parser version enters it. A machine whose
  tree-sitter grammar or YAML parser is pinned at another version emits
  other bytes under an identical fingerprint, so check mode reports
  ordinary drift where it declares a fingerprint failure, and the
  two-machine comparison the digest exists to protect does not hold.
to_be: |
  The artifact carries two values computed from two preimages, each
  opened by a label naming the value it is the preimage of, so the two
  are unequal by construction rather than by their inputs differing.
  The adapter-registry digest covers every detector module specialized
  to a target language or a target framework: the node vocabulary of a
  language, the members and packages of a third-party library, and the
  routing idioms of a router. The analyzer build digest covers that set,
  the remaining detector source, the canonicalizer, the fact identity
  and merge algebra, the specification ingestion and the rendering, and
  the provenance of the pinned parser set: the name, the resolved
  version and the registry integrity of the tree-sitter runtime, of
  every language grammar, and of the YAML parser, read from the
  committed lockfile when the analyzer is built.
  The registry version project-map:CTR-004 folds into the unit digest is
  the adapter-registry digest, which is what that contract names it.
  The provenance is a declaration of the pinned dependency set and not a
  hash of the compiled native artifacts. Two checkouts of one lockfile
  produce one analyzer build digest, which is what check mode requires.
  One analyzer build digest does not prove one grammar behavior: every
  grammar compiles natively at install, so the same tarball rebuilt
  under another toolchain or another runtime ABI carries the same
  digest.
migration_note: |
  Every repository emitting a facts artifact sees `analyzer_build_digest`,
  `adapter_registry_digest` and `analysis_unit_digest` change once, and
  `build --check` reports exit 3 until the artifact is rebuilt and
  committed. No fact id, no diagnostic and no coverage measure changes
  value.
tests_old_behavior: |
  The obligation that two runs over one analysis unit with equal
  fingerprints emit equal bytes is unchanged, and so is every fact-id
  and array-order obligation project-map:CTR-008 already carries.
tests_new_behavior: |
  A build emits two fingerprints that differ; an edit inside the
  registry coverage moves both values while an edit to the canonicalizer
  moves the analyzer value alone; a change to a pinned parser version
  moves the analyzer value alone; and a lockfile naming no entry for a
  pinned parser fails the analyzer build rather than digesting a partial
  set.
---
```

```yaml
---
id: project-map:DLT-034
type: Delta
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-08-06T12:55:22.475Z
    change_request: P0 detection fixes
    scope: first-time-approval
partition_id: project-map
title: an artifact that names no fingerprint is a fingerprint failure, not drift
target_id: project-map:BEH-006
kind: replace
baseline_version: project-map:BL-001
compatibility_action: no_longer_guaranteed
surface_impact:
  - id: project-map:SUR-001
    intended_version: "3.0.0"
as_is: |
  Exit 3 is declared for a committed artifact whose fingerprint differs
  from the running analyzer's. The emission reads both fingerprint
  fields off the committed bytes and maps three cases onto the same
  absent value: bytes that are not a JSON object, a field that is not
  present, and a field that is present as something other than a string.
  That absent value is read as agreement, so a committed artifact naming
  no analyzer build is reported as ordinary drift with exit 1.
  It does not reach exit 0 today only because a built artifact always
  carries both fields, so the byte comparison rejects it through the
  wrong rule, under the wrong exit code, with a message naming drift
  where the artifact names nothing.
to_be: |
  Exit 3 covers a committed artifact whose analyzer build digest or
  adapter registry digest differs from the running analyzer's, is not
  present, or is present as a value that is not a string, and covers a
  committed artifact whose bytes are not a JSON object.
  Exit 1 stays with a committed artifact that is absent and with one
  whose bytes differ while both fingerprints agree. The precedence of
  project-map:BEH-006 is unchanged: a mandatory diagnostic outranks a
  fingerprint failure, which outranks a byte difference.
migration_note: |
  A consumer whose committed artifact carries both fingerprints as
  strings sees no change. One whose artifact was truncated, hand-edited
  or written by a producer predating the fields is reported as a
  fingerprint failure rather than as drift, and is told to rebuild
  against the analyzer that owns it rather than to reconcile bytes.
tests_old_behavior: |
  Exit 0 on an artifact that agrees, exit 1 on an absent artifact and
  exit 1 on a byte difference under agreeing fingerprints are unchanged,
  and so is exit 4 on a mandatory diagnostic outranking both.
tests_new_behavior: |
  Deleting either fingerprint field from the committed artifact exits 3;
  committing bytes that are not a JSON object exits 3; and an artifact
  differing only in the adapter registry digest exits 3 rather than
  passing on an equality that held because the two values were one.
---
```

```yaml
---
id: project-map:DLT-035
type: Delta
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-08-06T13:29:14.830Z
    change_request: P0 detection fixes
    scope: first-time-approval
partition_id: project-map
title: a proof path that closes on itself is typed, and an exhausted budget says so
target_id: project-map:CTR-007
kind: replace
baseline_version: project-map:BL-001
compatibility_action: no_longer_guaranteed
surface_impact:
  - id: project-map:SUR-002
    intended_version: "3.1.0"
  - id: project-map:SUR-003
    intended_version: "3.0.0"
as_is: |
  project-map:CTR-007 closes the reason enum on twelve codes and bounds
  every contributing branch to three statically resolved call edges on
  one proof path. Two resolvers contradict it.
  The Python declared-sink resolver follows a path argument back through
  local bindings and formatting calls with no record of where it has
  been and no bound on how far it goes. It returns syntax nodes, so the
  only value it can produce for a path it failed to prove is the one the
  fold gives an absent node, which is unknown(dynamic). A binding that
  names itself, which is what `url = url.format(x)` writes, alternates
  between the same two nodes until the stack is exhausted and the build
  raises rather than emitting a fact.
  The Go sink-value fold bounds itself at three constant edges, which is
  the declared bound, but returns unknown(dynamic) when the bound is
  reached and returns the same value when it was handed no node at all.
  A consumer cannot tell a value the analyzer never reached from one it
  declined to follow further.
to_be: |
  Both resolvers carry the stop conditions the enum already names.
  The Python resolver returns a normalized value rather than a syntax
  node, and threads one proof path: the set of nodes it has visited and
  the number of edges it has spent. A node already on the path yields
  unknown(recursive). The visited check precedes the budget check, so a
  cycle is reported as a cycle whatever its length. A hop that reaches
  no node yields unknown(dynamic), because reaching nothing is absence
  and not exhaustion.
  The Go sink-value fold consults the next constant edge before the
  budget, so a value with no further edge yields unknown(dynamic) and a
  value whose next contributing edge is refused yields
  unknown(depth_exceeded). The numeric bound is unchanged: three edges
  resolve and a fourth is refused.
  Def-use resolution inside one procedure is priced: following a name to
  the expression that bound it costs one edge, and unwrapping a
  formatting call to the template it renders costs none, because it
  reads one expression rather than crossing a definition. This price is
  a second and stricter bound inside the three-edge interprocedural
  bound project-map:CTR-007 already fixes, and it is what makes an
  acyclic chain terminate: a visited set bounds a walk that repeats, and
  not a walk that is long.
  Neither resolver branches, so each has exactly one proof path from its
  anchor. Exploration by minimum interprocedural distance and
  de-duplication of states reached by a longer path hold without a
  worklist, and the obligation covering a proof graph carrying a short
  branch and a long one is not closed by either of them.
migration_note: |
  A repository whose Python declared sink builds its path from a
  self-referential binding stops failing the build and emits the site
  with its path typed unknown(recursive). One whose path is four local
  rebindings deep changes from a resolved literal to
  unknown(depth_exceeded), and its `outbound_resolved` measure falls by
  that site. One whose Go sink value sits four constant edges from the
  call changes from unknown(dynamic) to unknown(depth_exceeded).
  Each of those changes the fact id, because the canonical path is part
  of the semantic core, and the rendered route cell with it. A
  repository whose paths resolve within three edges is unchanged.
tests_old_behavior: |
  A path resolved within the bound keeps its literal, so the three-edge
  case is asserted to resolve rather than dropped. A Go value naming no
  constant still yields unknown(dynamic) through the branch that reaches
  no further edge.
tests_new_behavior: |
  A self-referential binding terminates at exit 0 and types its path
  unknown(recursive) while still emitting the site with its method and
  its destination; a fourth def-use edge types the path
  unknown(depth_exceeded); a fourth Go constant edge yields
  unknown(depth_exceeded) while a fold handed no node yields
  unknown(dynamic); and two builds over the recursive fixture emit
  identical bytes.
---
```

```yaml
---
id: project-map:DLT-036
type: Delta
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-08-06T14:17:10.128Z
    change_request: P0 detection fixes
    scope: first-time-approval
partition_id: project-map
title: a router identity crosses one call edge, and a field the literal left alone is its zero value
target_id: project-map:CTR-007
kind: extend
baseline_version: project-map:BL-001
compatibility_action: no_longer_guaranteed
surface_impact:
  - id: project-map:SUR-002
    intended_version: "3.1.0"
  - id: project-map:SUR-003
    intended_version: "3.0.0"
as_is: |
  project-map:CTR-007 applies interprocedural summaries to declared
  sinks alone, so router value identity is resolved inside one procedure
  and inside one file. The shape a generated chi server takes puts the
  registrations in a second procedure that receives the router as a
  field of a struct parameter, and the idiomatic layout puts the mount
  in a second file. Both lose the identity, and with it the mount prefix
  the route is composed from.
  The record lattice the contract already fixes is unreachable on that
  path: nothing seeds a record from the composite literal at the call
  site, so a field the literal assigned carries no value in the callee
  and a field it left alone carries no value either, although the source
  language fixes what an unassigned field holds.
  A generated server guards its router with a comparison against the
  null literal and constructs a fresh router in the guarded branch. With
  no value proven for the guarded name, the branch is analyzed as
  written and the registrations attach to the fresh router, which is
  mounted nowhere.
to_be: |
  Interprocedural summaries apply to declared sinks and to router value
  identity. The inbound budget is one statically resolved call edge per
  proof path, inside the three the contract fixes; a second edge yields
  unknown(depth_exceeded). An edge is followed only where no other rule
  claims the call, so a member a configuration declares
  identity-preserving stays fully modeled and is never entered.
  A record seeded from a composite literal carries, per field, the value
  the literal assigned. A field the literal did not assign holds the
  declared zero value of its declared type where the source language
  fixes one, and unknown(dynamic) where it does not. The declared type
  is read through the imports of the file that declares the struct, not
  through those of the file that writes the literal.
  A branch guarded by a comparison of a proven value against the source
  language's null literal contributes no binding, no registration and no
  mount on a proof path where that value is proven. Where the value is
  not proven, or holds a lost identity, the branch is analyzed as
  written.
  Router value identity is resolved over the whole analysis unit rather
  than one file at a time, because an identity minted in one file is
  findable only in the index that minted it.
migration_note: |
  A repository whose sub-router reaches its registrations through one
  call edge, or whose mount and registrations sit in different files of
  one unit, sees those routes gain the prefix they were composed
  without. The canonical route changes, and with it the fact id and the
  rendered route cell. A repository whose registrations already sat on
  the constructed value is unchanged.
tests_old_behavior: |
  A registration on the constructed value, one after a declared
  identity-preserving member, and one inside a grouping closure that
  shadows the name each keep the route they had. A router reached
  through a helper the unit cannot resolve keeps its typed hole.
tests_new_behavior: |
  A router carried in a composite-literal field through one call edge
  composes the full route and merges with the served route of the same
  contract; a string field the literal never assigned contributes the
  empty segment rather than a hole; the guarded branch contributes
  nothing; a mount recorded in another file of the unit composes; a
  second call edge yields unknown(depth_exceeded); and one helper
  reached from two mount points serves both routes.
---
```

```yaml
---
id: project-map:DLT-037
type: Delta
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-08-06T14:17:10.192Z
    change_request: P0 detection fixes
    scope: first-time-approval
partition_id: project-map
title: a helper the unit can resolve is no longer a helper declared nowhere
target_id: project-map:BEH-009
kind: replace
baseline_version: project-map:BL-001
compatibility_action: no_longer_guaranteed
surface_impact:
  - id: project-map:SUR-002
    intended_version: "3.1.0"
  - id: project-map:SUR-003
    intended_version: "3.0.0"
as_is: |
  project-map:BEH-009 types a fact unresolved where a router value
  passes through a helper declared nowhere, and emits no fact where the
  receiver is a field of the router value rather than the router value
  itself. Both clauses were written when identity was resolved inside
  one procedure, so they read every helper the configuration does not
  name as unresolvable and every field read as unprovable.
  With the summary of project-map:DLT-036 a helper the analysis unit
  declares is resolvable, and a field of a value proven to be a record
  carrying a router is provable. The clauses as written would forbid
  what the summary proves.
to_be: |
  A router value passing through a helper the analysis unit cannot
  resolve, or through one the budget refuses to enter, yields a fact
  typed unresolved. A router selected dynamically does the same. Their
  registrations are never merged into the registrations of every other
  router sharing the same type.
  The receiver being a field of a value the analysis did not prove to be
  a record carrying a router yields no fact. A field of a record the
  analysis did prove carries the identity that record's field holds.
migration_note: |
  A repository whose router reaches its registrations through a helper
  the unit declares sees those registrations attributed to the mounted
  router rather than typed unresolved. One whose helper lives outside
  the unit is unchanged.
tests_old_behavior: |
  A same-named member called on a receiver that is not a router still
  yields no fact, and two distinct routers are still never merged by
  their shared type. A router reached through a helper outside the unit
  keeps its typed hole.
tests_new_behavior: |
  A router carried through a resolvable helper composes its mounted
  route; a router carried through a second edge is typed
  unresolved with unknown(depth_exceeded); and a receiver that is a
  field of a value proven to be no record still yields no fact.
---
```

```yaml
---
id: project-map:DLT-038
type: Delta
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-08-06T14:17:10.258Z
    change_request: P0 detection fixes
    scope: first-time-approval
partition_id: project-map
title: a mount whose sub-router did not resolve is diagnosed, not dropped
target_id: project-map:CTR-006
kind: extend
baseline_version: project-map:BL-001
compatibility_action: ignore
surface_impact:
  - id: project-map:SUR-003
    intended_version: "3.0.0"
as_is: |
  A mount call on a proven router whose mounted argument does not
  resolve to a router with a proven identity is abandoned: no mount is
  recorded, no fact is emitted and no diagnostic is raised. The routes
  that sub-router registers elsewhere compose without the prefix, and
  nothing in the artifact says a prefix was lost.
  The closed diagnostic set carries no code for it. Every other boundary
  the analyzer cannot see through raises one.
to_be: |
  The closed diagnostic set gains `router_mount_unresolved`. It is
  raised where a mount call on a proven router names a sub-router the
  analysis could not resolve to a proven identity. Its canonical callee
  is the declared router origin joined to the mount member and its call
  shape carries the arity and the receiver type, so two spellings of one
  mount merge onto one core.
  It is not a mandatory check code. A mandatory code names an authoring
  error the user fixes by editing a configuration or a marker; a mount
  the analyzer cannot see through is a shape of code, which the
  unclassified baseline of project-map:CTR-010 suppresses and
  `build --strict` ratchets.
migration_note: |
  A repository mounting a sub-router the unit cannot resolve sees one
  new diagnostic row per distinct mount shape. A linker reading an
  unrecognized diagnostic code treats it as it treats any other. No fact
  changes, and `build --check` still compares bytes.
tests_old_behavior: |
  Every existing diagnostic code keeps its canonical core and its count,
  and the two mandatory check codes stay the two they were.
tests_new_behavior: |
  A mount naming a sub-router built outside the unit emits one
  `router_mount_unresolved` carrying the declared origin joined to the
  mount member, emits no endpoint fact for it, and does not fail check
  mode on the code alone.
---
```

```yaml
---
id: project-map:DLT-039
type: Delta
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-08-13T14:51:45.786Z
    change_request: anchor-first route detection
    scope: first-time-approval
partition_id: project-map
title: a repository declares where its router is served
target_id: project-map:CTR-005
kind: extend
baseline_version: project-map:BL-001
compatibility_action: ignore
surface_impact:
  - id: project-map:SUR-001
    intended_version: "3.0.0"
as_is: |
  `detect.inbound` carries the routers a repository declares and nothing
  about where a router reaches the outside. The analysis therefore has to
  infer which router is the composition root, and the inference is
  under-determined: a router carrying no mount record is either the root
  or a sub-router mounted where the unit cannot see, and the two are one
  syntactic form.
to_be: |
  `detect.inbound.serve_roots[]` declares the entry points. Each entry
  carries `function`, the exact import-qualified symbol of a declaration
  the analysis unit holds; `result`, the index of the returned value that
  is the router; and `mount`, the absolute prefix that declaration's
  router is exposed under.
  `function` names one declaration and carries no glob or suffix syntax.
  `result` is a non-negative integer and is never implicit. `mount` is
  required and absolute, and "/" contributes no segment under the path
  grammar project-map:CTR-007 fixes.
  Several entries are several exposures: one router declared under
  "/public" and under "/admin" yields two route sets.
  Each declared mount applies exactly once. `openapi.serves[].mount`
  composes the path of a served specification and `serve_roots[].mount`
  composes the path of a code registration; neither reaches the other.
  The two are the same class of declared anchor and are not joined by an
  identifier, because a cross-reference between them adds configuration
  and proves nothing further.
  The key is optional and defaults to the empty list, so a configuration
  that does not carry it validates unchanged.
migration_note: |
  A configuration gains an optional key. No existing configuration
  becomes invalid. What changes for a repository that does not fill it is
  governed by project-map:DLT-041, not by this record.
tests_old_behavior: |
  A configuration declaring routers and no serve root still validates,
  and every existing selector and identity-preserving obligation of
  project-map:CTR-005 is unchanged.
tests_new_behavior: |
  A `mount` that is not absolute, a negative or fractional `result`, a
  `function` carrying glob syntax, and two entries agreeing on
  `(function, result, mount)` are each config-time errors raised before
  any build; a well-formed entry validates and reaches the analysis.
---
```

```yaml
---
id: project-map:DLT-040
type: Delta
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-08-13T14:51:45.848Z
    change_request: anchor-first route detection
    scope: first-time-approval
partition_id: project-map
title: a route that reaches no declared entry point has a reason of its own
target_id: project-map:CTR-007
kind: extend
baseline_version: project-map:BL-001
compatibility_action: ignore
surface_impact:
  - id: project-map:SUR-003
    intended_version: "3.0.0"
as_is: |
  The closed reason enum carries twelve codes, and none of them names a
  route whose mount chain is proven as far as the analysis can see and
  still reaches no declared entry point. Spelling that state
  `cross_boundary` or `dynamic` would put it in the same class as a value
  the analysis failed to fold, when it is instead a value the analysis
  folded and then refused to publish as absolute.
to_be: |
  The closed enum gains `unanchored_router`. It names a registration
  whose router reaches no declared serve root, whatever the analysis
  proved below that point.
  A consumer reading an unrecognized reason treats the value as
  unresolved, so adding a code is a minor bump by the rule
  project-map:CTR-007 already states.
migration_note: |
  A linker pinned to the twelve-code enum sees a thirteenth and treats it
  as unresolved, which is the behavior the compatibility rule already
  requires of it.
tests_old_behavior: |
  Each of the twelve existing codes is still reached by the fixture that
  triggers exactly it.
tests_new_behavior: |
  A registration on a router that reaches no declared serve root carries
  `unknown(unanchored_router)` and no other reason.
---
```

```yaml
---
id: project-map:DLT-041
type: Delta
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-08-13T14:51:45.913Z
    change_request: anchor-first route detection
    scope: first-time-approval
partition_id: project-map
title: a router reaching no declared entry point publishes no path at all
target_id: project-map:BEH-009
kind: replace
baseline_version: project-map:BL-001
compatibility_action: no_longer_guaranteed
surface_impact:
  - id: project-map:SUR-002
    intended_version: "3.1.0"
  - id: project-map:SUR-003
    intended_version: "3.0.0"
as_is: |
  A router value carrying no mount record contributes no prefix, so its
  registrations are published at the registration argument alone and
  graded resolved. That is correct for a composition root and wrong for a
  sub-router whose mount the unit cannot see, and the two are one
  syntactic form: a declaration returning a router that no in-unit call
  site consumes. The wrong case is silent, which makes it the worst
  failure the detector has — a fact that reads as proven and names a
  route the service does not serve.
to_be: |
  An absolute route is composed only from a declared serve root, as
  project-map:BEH-019 fixes. A registration whose router reaches no
  anchor, or whose chain to the anchor carries an unproven link, is
  emitted with its path typed `unknown(unanchored_router)` and its source
  anchor, and it raises the diagnostic of the same name.
  The partial chain the analysis did prove is evidence and is not
  emitted. Publishing it would push a suffix match onto the consumer,
  which is ambiguous wherever two mounts end in the same segments, so the
  ambiguity is refused at the producer rather than moved.
  No registration is published at a bare path under any condition.
migration_note: |
  Every repository that does not declare `detect.inbound.serve_roots[]`
  sees each router registration change from an absolute or bare path to
  `unknown(unanchored_router)`, and grade unresolved. The canonical route
  is part of the semantic core, so those fact ids change and a consumer
  re-baselines once.
  A repository that declares its entry point sees the routes it already
  had, now composed from the declared mount, and the ones it never had
  because the chain ended at an unmounted router.
  The served half of a repository carrying an OpenAPI inventory is
  untouched: `openapi.serves[].mount` composes it and no anchor is
  involved.
tests_old_behavior: |
  A registration on a router mounted inside the unit under a declared
  anchor keeps the route it had. A registration on a router whose
  identity was lost keeps its typed hole, with the reason the loss
  carried.
tests_new_behavior: |
  A fixture declaring no serve root emits every registration with
  `unknown(unanchored_router)`, one diagnostic per registration, and no
  bare path; the same fixture with an entry point declared composes the
  absolute route; and a chain carrying one unproven link is unanchored
  whole rather than published from the proven part.
---
```

```yaml
---
id: project-map:DLT-042
type: Delta
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-08-13T15:07:54.879Z
    change_request: anchor-first route detection
    scope: first-time-approval
partition_id: project-map
title: the cross-check is computed after the merge, per route
target_id: project-map:CTR-006
kind: replace
baseline_version: project-map:BL-001
compatibility_action: no_longer_guaranteed
surface_impact:
  - id: project-map:SUR-003
    intended_version: "3.0.0"
as_is: |
  `openapi_route_not_in_code` is computed over the served inventory alone,
  before the code registrations are merged into it, and it counts an
  inventory fact whose handler stayed unknown. Every inventory fact carries
  an unknown handler, because no tier proves one. The diagnostic therefore
  equals the served-route count of each contract whatever the code half
  proved, and it aggregates per contract rather than naming the route it is
  about.
  There is no diagnostic for the other direction. A registration the
  analysis placed absolutely, against a repository that declares an
  inventory, is reported nowhere when the inventory does not declare it.
to_be: |
  Both directions are computed after the merge, over the finalized endpoint
  facts, and each names one route.
  An endpoint fact whose provenance is the inventory alone raises
  `openapi_route_not_in_code` with the method and the canonical path as its
  callee and a count of one. An endpoint fact whose provenance is the code
  alone raises `router_route_not_in_openapi` the same way, and only where
  the repository declares an inventory to be measured against.
  A registration whose path is unknown raises neither. It cannot merge by
  construction, so reporting it as a route the inventory does not declare
  would restate what `unanchored_router` already said about the same site.
  Success is a merged fact carrying both provenances. Neither code is
  mandatory for check mode and no configuration suppresses either: a
  suppression axis whose flag goes stale silently disables the cross-check,
  which is a worse failure than the noise it removes.
migration_note: |
  A repository carrying an inventory sees `openapi_route_not_in_code`
  change from one diagnostic per contract, counting every served route, to
  one per route the code half did not account for. A repository whose code
  half accounts for every served route sees the code disappear rather than
  report a count equal to its inventory. Both are diagnostics, so no fact
  and no fact id moves.
tests_old_behavior: |
  A served route with no code registration is still reported, and a
  specification the reader cannot open still raises
  `openapi_spec_unreadable` from the ingest.
tests_new_behavior: |
  A fixture whose inventory and code agree raises neither code; one whose
  inventory declares a route the code does not raises
  `openapi_route_not_in_code` naming that route; one whose code proves a
  route the inventory does not raises `router_route_not_in_openapi`; and a
  fixture whose registrations are unanchored raises `unanchored_router`
  alone.
---
```

```yaml
---
id: project-map:DLT-043
type: Delta
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-08-13T18:08:40.585Z
    change_request: anchor-first route detection
    scope: first-time-approval
partition_id: project-map
title: the inbound summary spends the same three edges every other proof path may
target_id: project-map:CTR-007
kind: replace
baseline_version: project-map:BL-001
compatibility_action: no_longer_guaranteed
surface_impact:
  - id: project-map:SUR-002
    intended_version: "3.1.0"
  - id: project-map:SUR-003
    intended_version: "3.0.0"
as_is: |
  project-map:DLT-036 bounded the inbound router summary at one statically
  resolved call edge, inside the three project-map:CTR-007 fixes. One edge
  was chosen because it covered the shape the validation service was read
  through at the time, and project-map:OQ-006 recorded the question of
  raising it with an explicit trigger: the first repository whose
  sub-router sits two edges from the entry point.
  That repository is the validation service itself, measured rather than
  supposed. Its root is built in a method, that method hands the router to
  a per-contract builder, and the builder hands it to the registering
  wrapper. Ninety-six registrations therefore sit two edges from the body
  that constructs their router, and at one edge every one of them reaches
  no anchor and publishes no path.
to_be: |
  The inbound summary spends up to three statically resolved call edges on
  one proof path, which is the bound project-map:CTR-007 already fixes for
  every other resolver. A fourth edge is refused and its seed carries
  unknown(depth_exceeded), as before.
  Nothing else changes: a body is still entered at most once per distinct
  seed signature, a repeated state is still refused, and the site is still
  claimed at the bound rather than dropped.
migration_note: |
  A repository whose router crosses two or three call edges sees those
  registrations gain the prefix they were composed without, so their
  canonical route, their fact id and their rendered cell all change once.
  A repository whose router crosses at most one edge is unchanged.
  The analysis enters more bodies, each under its own seed signature, so
  the work grows with the fan-in of every helper that takes a router. On
  the validation service, thirteen hundred Go files, the difference was
  inside the noise of one run.
tests_old_behavior: |
  A body reached by no edge is still walked once with its router unproven,
  and a repeated seed still refuses re-entry.
tests_new_behavior: |
  A registration two call edges from the router's construction composes its
  absolute route; one four edges away is refused and carries
  unknown(depth_exceeded) into the body it seeds.
---
```

```yaml
---
id: project-map:DLT-044
type: Delta
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-08-13T18:24:49.478Z
    change_request: anchor-first route detection
    scope: first-time-approval
partition_id: project-map
title: a state reached by a longer path never survives the shorter one
target_id: project-map:CTR-007
kind: replace
baseline_version: project-map:BL-001
compatibility_action: no_longer_guaranteed
surface_impact:
  - id: project-map:SUR-002
    intended_version: "3.1.0"
  - id: project-map:SUR-003
    intended_version: "3.0.0"
as_is: |
  project-map:DLT-043 says the inbound summary enters a body at most once
  per distinct seed signature. That sentence is wrong against the contract
  it amends: project-map:CTR-007 explores states by minimum
  interprocedural distance and de-duplicates a state reached by a LONGER
  path, and a key carrying only the seed lets the first arrival win
  whatever its distance.
  At one edge the error could not show, because every arrival was at the
  same distance. At three it can. A helper reached from the entry point
  both directly and through a chain is entered at whichever distance the
  walk reaches first; when that is the longer one, the calls below it are
  refused for budget and the shorter arrival is suppressed as a repeat. A
  site that is provable then reports unanchored, and reordering two
  independent calls changes the answer.
  The same asymmetry survives one step further: a walk that already
  claimed a site along the longer path has emitted its registration before
  the shorter path runs, so the site is reported twice.
to_be: |
  The de-duplication key of the inbound summary carries the
  interprocedural distance alongside the seed. A body already entered at a
  distance no greater than the current one is refused as a repeat; one
  entered only at a greater distance is entered again, and the nearer
  walk supersedes the farther.
  A site claimed along two paths keeps the claim of the least distance, so
  it is reported once and reported as the nearer walk proved it.
  A mount is recorded once per site: a body re-entered along a shorter path
  re-walks its mounts, and an appended duplicate would read as a value
  mounted twice and unanchor everything below it.
  The result no longer depends on the order two independent calls are
  written in, which is what project-map:CTR-007 requires of every resolver.
migration_note: |
  A repository whose router-taking helper is reached from more than one
  depth sees the sites below it resolve where they reported unanchored,
  and sees one fact where it had two. A repository whose helpers are each
  reached at one distance is unchanged.
tests_old_behavior: |
  A four-edge chain is still refused, a two-edge chain still resolves, and
  a repeated arrival at the same distance is still entered once.
tests_new_behavior: |
  A helper written so the longer call precedes the shorter one resolves its
  site and emits it once, with no diagnostic.
---
```

```yaml
---
id: project-map:DLT-045
type: Delta
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-08-17T12:17:48.182Z
    change_request: structural python serve anchor
    scope: first-time-approval
partition_id: project-map
title: the declaration-DSL form composes from an anchor like every other form
target_id: project-map:BEH-008
kind: replace
baseline_version: project-map:BL-001
compatibility_action: no_longer_guaranteed
surface_impact:
  - id: project-map:SUR-002
    intended_version: "3.1.0"
  - id: project-map:SUR-003
    intended_version: "3.0.0"
as_is: |
  project-map:DLT-041 fixed that an absolute route is composed only from
  an anchor, and named the failure it removes: a registration published
  at a path the service does not serve, graded resolved and therefore
  silent. It was landed for the value-identity form of
  project-map:BEH-009 alone.
  The declaration-DSL form of project-map:BEH-008 still composes a route
  for every registration the unit holds, whether an application collects
  it or not. A route table that no application references, one left
  behind by a deleted deployment or written for a sibling service, is
  published as served and graded resolved. That is the same defect
  project-map:DLT-041 names, in the form it did not reach, so the rule
  reads as general while half the detector does not honour it.
to_be: |
  A registration of the declaration-DSL form composes an absolute route
  only where project-map:BEH-021 anchors it. One that no serving call
  reaches is emitted with its path typed `unknown(unanchored_router)`
  and its source anchor, and raises the diagnostic of the same name,
  which is what project-map:DLT-041 already fixes for the other form.
  The prefix the registration's own form declares is composed below the
  anchor and is unchanged.
  The partial path the analysis did prove is evidence and is not
  emitted, on the same ground project-map:DLT-041 gives: a suffix
  pushed onto the consumer is ambiguous wherever two collections end in
  the same segments.
migration_note: |
  A repository whose route collections are held by an application the
  analysis unit reaches sees the routes it already had, unchanged in
  path and grade.
  A repository whose serving entry point lies outside the analysis unit,
  a separate deployment module being the ordinary case, sees every
  registration become `unknown(unanchored_router)` and grade unresolved.
  The canonical route is part of the semantic core, so those fact ids
  change and a consumer re-baselines once. Widening the unit to hold the
  serving module restores them.
  A repository carrying an OpenAPI inventory is untouched on the served
  half: `openapi.serves[].mount` composes it and no anchor is involved.
tests_old_behavior: |
  For a collection an anchored application holds, the declared prefix is
  still composed, an inherited verb is still taken across modules, and a
  same-named class originating elsewhere still produces no fact.
tests_new_behavior: |
  A collection no application holds emits every registration with
  `unknown(unanchored_router)`, one diagnostic per registration, and no
  bare path; the same collection referenced by an anchored application
  composes its absolute route.
---
```

```yaml
---
id: project-map:DLT-046
type: Delta
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-08-18T09:25:42.870Z
    change_request: render only a route the analysis proved
    scope: first-time-approval
partition_id: project-map
title: the endpoints section renders only a route the analysis proved
target_id: project-map:CTR-003
kind: replace
baseline_version: project-map:BL-001
compatibility_action: no_longer_guaranteed
surface_impact:
  - id: project-map:SUR-002
    intended_version: "3.1.0"
as_is: |
  project-map:CTR-003 has the two detection ids render the facts of
  project-map:CTR-006, and project-map:DLT-035 has a path no resolver
  proved reach the document as the typed hole it is. For the dependency
  section that pairing is right: the row names an owner and a call the
  reader can go and look at, and the hole says what the analyzer could
  not follow.
  For the endpoints section it defeats what the section is for. A row
  whose route is a hole names no route: it cannot be read, cannot be
  compared against a served specification, and cannot be looked up. On a
  service whose generated server declares its options type outside the
  analysis unit, a third of the rows are that: ninety-eight of two
  hundred eighty-nine on the validation service, each one a registration
  the analyzer located and a route it never composed.
  The reader of this document is ordinarily a coding agent, and a
  document where a third of one table names nothing costs more to
  discount than it pays to carry.
to_be: |
  The endpoints section renders an endpoint fact whose route the analysis
  proved, which is a path value that is a literal. A fact whose path
  carries a typed hole stays exclusively in the artifact
  project-map:GA-002 emits, where the linker and check mode already read
  it. Where no fact has a proven route the section renders neither a
  heading nor a body, as an empty collection already does.
  The method, the provenance and the contracts do not enter the choice. A
  row whose route is proven and whose method is a hole renders, because
  the route is what the section is read for and the method is a column of
  it; a repository whose handler declarations sit outside the analysis
  unit keeps the routes it serves.
  Selection is on the value the row carries and not on the derived
  resolution, which project-map:DLT-024 keeps out of this document
  altogether.
  The dependency section is untouched: a hole still renders there, and
  the guarantee project-map:DLT-035 records holds for it unchanged.
migration_note: |
  A consumer sees fewer rows under `HTTP endpoints`: exactly those whose
  route the analyzer never composed. The rows that remain are unchanged,
  in the same order, with the same cells, so a diff is a deletion and
  never a rewrite. The validation service drops from two hundred
  eighty-nine rows to one hundred eighty-nine; a repository whose paths
  all resolve sees no change at all.
  The facts artifact does not change by one byte: the refused facts,
  their provenance, their evidence and every diagnostic they raise are
  still emitted, and check mode still compares them.
  The note project-map:SUR-002 carries for v3.1.0, that a path a resolver
  could not prove renders as the typed hole it is, holds from here for
  the dependency section alone.
tests_old_behavior: |
  A proven route still renders with its method, provenance and contracts,
  and the dependency section still renders a typed hole in its own route
  cell.
tests_new_behavior: |
  A registration reaching no anchor does not render while a proven one
  beside it does; a unit whose every registration is unproven renders no
  endpoints heading; and a row whose route is proven renders even where
  its method is a hole.
---
```

```yaml
---
id: project-map:BEH-018
type: Behavior
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-08-05T14:28:47.285Z
    change_request: the emitted hook names the failure class it received
    scope: first-time-approval
partition_id: project-map
title: install-git-hook — the emitted hook names the failure class it received
given: |
  - a repository carrying a configuration discoverable per
    project-map:CTR-002
  - the hook that `install-git-hook` emits, installed at
    <repo_root>/.git/hooks/<type>
when: the hook runs and `build --check` exits non-zero
then: |
  The hook fails the commit or the push, and what it prints is chosen by
  the exit code rather than assumed from it.
  A configuration-time code, which is 5 and 7 of project-map:CTR-001,
  names a failure the document cannot fix. The hook does not tell the
  reader to regenerate the document for either. Regenerating runs the
  same command and fails the same way, so that instruction sends a
  blocked reader around a circle, and the reader who receives 7 is by
  construction the one least able to diagnose it.
  Every other non-zero code names a document out of date with its
  source, and the hook says to regenerate it and stage it.
  SKIP_PROJECT_MAP_HOOK=1 keeps its meaning for every code.
  The wording of each message is an internal decision. What this fixes
  is which class a code belongs to, and that a configuration-time code
  is never reported as drift.
negative_cases:
  - the check exits 0 => the hook prints nothing and lets the commit
    through
  - no configuration is discoverable => the hook exits 0 without running
    the tool, because the repository did not opt in
  - the tool is on neither the local bin nor PATH => the hook exits 0
    with a note, because a hook cannot demand a tool the developer never
    installed
out_of_scope:
  - the text of any message, which stays an internal decision
  - the Claude hook and the Claude skill, which `claude install` emits
applicability:
  invariant_to_all_axes: true
concurrency_model:
  actor_concurrency: single_per_process
  read_consistency: strong
  idempotency: none
  time_source: none
data_scope: all_data
policy_refs:
  - project-map:POL-001
test_obligation:
  predicate: |
    A repository whose declared floor exceeds the running release runs
    the emitted hook and receives a non-zero exit whose output carries
    the update instruction and does not say the document is out of date.
    A repository whose document drifted receives the instruction to
    regenerate it.
  test_template: integration
  boundary_classes:
    - exit 7 versus exit 1
    - the check clean
    - SKIP_PROJECT_MAP_HOOK set
  failure_scenarios:
    - a configuration-time failure reported as a stale document
    - a non-zero code that lets the commit through
---
```

```yaml
---
id: project-map:BEH-019
type: Behavior
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-08-13T14:51:45.979Z
    change_request: anchor-first route detection
    scope: first-time-approval
partition_id: project-map
title: detection — a declared serve root anchors the routers it reaches
given: |
  - a configuration declaring `detect.inbound.serve_roots[]` per
    project-map:CTR-005
  - an analysis unit holding the declaration each entry names
when: detection runs over the analysis unit
then: |
  each entry resolves to exactly one declaration, and the value that
  declaration returns at the declared `result` index is followed to the
  router value it holds. The follow crosses at most three statically
  resolved call edges on one proof path, which is the bound
  project-map:CTR-007 fixes; a call whose callee the unit resolves is
  entered and its own returned value is followed in turn.
  A router value the follow proves is anchored at the declared `mount`.
  Every router reachable from it through the proven mount graph is
  anchored with it, and a registration on any of them composes an
  absolute route from the declared mount downward.
  A declared anchor is a trust input of the same class as
  `identity_preserving`: it names a position, and the analysis proves the
  value at that position rather than inferring one from a name. It is not
  a nominal heuristic under project-map:INV-004, and no route is composed
  from the anchor's spelling.
negative_cases:
  - the symbol resolves to no declaration, or to declarations in more
    than one package of the unit => diagnostic serve_root_unresolved, and
    no router is anchored by that entry
  - the declared `result` index lies outside the declaration's result
    arity => diagnostic serve_root_unresolved
  - the followed value carries a lost identity, or the follow reaches its
    bound => diagnostic serve_root_unresolved
  - a declaration returning a value that is not a router => diagnostic
    serve_root_unresolved
out_of_scope:
  - what a registration reaching no anchor emits, which
    project-map:DLT-041 governs
  - the reconciliation of an anchored route against a served
    specification, which project-map:CTR-006 governs
applicability:
  invariant_to_all_axes: true
concurrency_model:
  actor_concurrency: single_per_process
  read_consistency: strong
  idempotency: none
  time_source: none
data_scope: all_data
policy_refs:
  - project-map:POL-002
  - project-map:POL-003
test_obligation:
  predicate: |
    A fixture whose declared entry point returns its router directly
    anchors it; one whose entry point returns the result of a call two
    edges from the construction anchors it too; one naming a declaration
    the unit does not hold raises serve_root_unresolved and fails check
    mode; and a fixture declaring no entry point anchors nothing.
  test_template: integration
  boundary_classes:
    - an entry point returning a constructed router directly
    - an entry point returning a call, one edge from the construction
    - an entry point returning a call, two edges from the construction
    - a symbol naming no declaration in the unit
    - a result index outside the declaration's arity
    - an entry point whose returned value is not a router
  failure_scenarios:
    - a router anchored because the declaration's name reads like an
      entry point rather than because the value was proven
    - an entry point four edges from the construction silently anchored
    - serve_root_unresolved raised without failing check mode
---
```

```yaml
---
id: project-map:BEH-020
type: Behavior
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-08-13T15:24:53.711Z
    change_request: anchor-first route detection
    scope: first-time-approval
partition_id: project-map
title: detection — the standard-library multiplexer is a router with its own pattern grammar
given: |
  - an analysis unit holding a value constructed by the `net/http`
    multiplexer constructor, resolved through import provenance
  - a configuration declaring that origin under
    `detect.inbound.routers[]`
when: detection runs over the analysis unit
then: |
  a registration on that value is claimed, and its pattern argument is
  read under the grammar the multiplexer itself fixes: an optional method,
  an optional host, and a path, in that order.
  A pattern naming a method emits that method. A pattern naming `GET`
  emits two facts, one for `GET` and one for `HEAD`, because the
  multiplexer answers both. A pattern naming no method leaves the method
  typed unknown and is never expanded into a finite set the source did not
  write.
  A pattern naming a host types the path unknown, because the route such a
  pattern names is not the path alone. The site is still claimed.
  A registration whose handler argument the analysis proves to be a router
  value is a mount of that value under the pattern, and the value's own
  registrations compose below it.
  The multiplexer is a router value like any other: its registrations
  compose an absolute route only by reaching a declared serve root, per
  project-map:BEH-019 and project-map:DLT-041.
negative_cases:
  - a same-named member on a receiver the analysis did not prove to be a
    multiplexer => no fact
  - a pattern the fold cannot prove => the path is typed and the site is
    still claimed
out_of_scope:
  - the precedence rules the multiplexer applies between two patterns that
    both match a request, which are a routing-time property and not a
    property of the registration
applicability:
  invariant_to_all_axes: true
concurrency_model:
  actor_concurrency: single_per_process
  read_consistency: strong
  idempotency: none
  time_source: none
data_scope: all_data
policy_refs:
  - project-map:POL-002
  - project-map:POL-003
test_obligation:
  predicate: |
    A fixture registering `GET /x` emits a GET fact and a HEAD fact on one
    path; one registering `/y` with no method emits one fact whose method
    is typed unknown; one registering a pattern carrying a host emits a
    fact whose path is typed; one mounting a router under a pattern
    composes the routes below it; and every one of them is unanchored
    until a serve root is declared.
  test_template: integration
  boundary_classes:
    - a pattern naming a method
    - a pattern naming GET
    - a pattern naming no method
    - a pattern naming a host
    - a handler argument proven to be a router
    - a same-named member on a receiver that is not a multiplexer
  failure_scenarios:
    - a method-less pattern expanded into an invented set of verbs
    - a host-carrying pattern published as though the path were the route
    - GET emitted without HEAD
---
```

```yaml
---
id: project-map:BEH-021
type: Behavior
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-08-17T12:17:48.119Z
    change_request: structural python serve anchor
    scope: first-time-approval
partition_id: project-map
title: detection — a serving call anchors the application it is handed
given: |
  - an analysis unit holding a call whose callee resolves, by import
    provenance, to the serving entry point of a built-in framework
    adapter
when: detection runs over the analysis unit
when_not: the unit holds no such call
then: |
  the value handed to the call as its application argument is resolved
  inside the enclosing body to the application classes it holds: a
  constructor call names one directly, and a name the body binds names
  every class its bindings construct. A body binding that name in
  several branches serves each of them, so every branch contributes an
  anchor and none of them wins over another.
  Each anchored class carries its route collections in the attributes
  its own body binds and in those a base class binds under a name its
  own body does not, first binding in method-resolution order winning,
  which is the binding Python reads. A class attribute is
  folded to the registrations it transitively contains through a tuple
  or list literal, a splat of either, a concatenation of two of them, a
  name bound at module level in the same module or in a module the unit
  holds under an import, and an attribute of another class the unit
  holds. The fold carries a visited set, so a cycle terminates instead
  of recurring.
  A registration reached this way is anchored at the root, which is what
  the serving entry point exposes, and its route is composed from that
  root downward by project-map:BEH-008.
  This anchor is derived rather than declared, and it is structural in
  the sense project-map:INV-004 requires: the serving entry point is
  recognized by the module its callee resolves to and never by its
  spelling, and no route is composed from the name of a class or of an
  attribute.
negative_cases:
  - the application argument resolves to no class the unit holds =>
    diagnostic serve_root_unresolved, and that call anchors nothing
  - a class attribute holding an expression outside the folded forms =>
    that expression contributes no anchored registration, and the
    registrations it holds report as project-map:DLT-045 fixes
  - a unit holding no serving call anchors nothing, and no diagnostic
    names an entry point the repository never declared
out_of_scope:
  - the anchor a configuration declares, which project-map:BEH-019
    governs
  - what a registration reaching no anchor emits, which
    project-map:DLT-045 governs
  - the reconciliation of an anchored route against a served
    specification, which project-map:CTR-006 governs
applicability:
  invariant_to_all_axes: true
concurrency_model:
  actor_concurrency: single_per_process
  read_consistency: strong
  idempotency: none
  time_source: none
data_scope: all_data
policy_refs:
  - project-map:POL-002
  - project-map:POL-003
test_obligation:
  predicate: |
    A fixture whose serving call is handed a constructor directly
    anchors that application's collections; one whose serving call is
    handed a name bound in two branches anchors both; a collection
    reached only through an inherited attribute, through a
    concatenation, and through a splat is anchored in each of the three;
    a collection held by a base attribute every served class rebinds is
    anchored by none, and neither is one no application holds; and a
    serving call handed a value naming no class raises
    serve_root_unresolved.
  test_template: integration
  boundary_classes:
    - a serving call handed a constructor call
    - a serving call handed a name bound in more than one branch
    - a collection reached through an attribute a base class binds and
      the served class does not
    - a collection held by an attribute a served class rebinds over its
      base, which the base binding no longer reaches
    - a collection reached through a concatenation of two attributes
    - a collection spliced into another by a splat
    - a collection no anchored application holds
    - a serving call whose argument names no class of the unit
  failure_scenarios:
    - a collection anchored because its name reads like a route table
      rather than because an application was proven to hold it
    - one branch of a multi-branch binding silently winning over the
      others
    - a cycle between two class attributes recurring without terminating
---
```

```yaml
---
id: project-map:BEH-022
type: Behavior
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-12-03T20:03:18.582Z
    change_request: read the routes a Go service hands to its framework
    scope: first-time-approval
partition_id: project-map
title: detection — a declared route table anchors the records it returns
given: |
  - a configuration declaring `detect.inbound.route_tables[]` per
    project-map:DLT-047
  - an analysis unit holding the declaration each entry names
when: detection runs over the analysis unit
then: |
  each entry resolves to exactly one function or method declaration, and
  the value that declaration returns at the declared `result` index is
  folded to the route records it holds.
  The fold reads a slice or array literal whose element type resolves,
  by import provenance, to the declared `record`, element by element; a
  literal of the record type itself; a name the enclosing body binds,
  every binding of that name contributing, so a table extended in a
  branch holds the records of every branch; an `append` call, every
  argument contributing; and a call whose callee the unit resolves, a
  package-level function or a method reached through the receiver of
  the enclosing method, whose own returned value is folded in turn. The
  fold crosses at most three such call edges on one proof path, which is
  the bound project-map:CTR-007 fixes, and carries a visited set, so a
  cycle terminates.
  Each record yields one endpoint fact per method it declares. The path
  is the declared `mount` composed with the value of `path_field`,
  folded by the value normalizer of project-map:CTR-007 and
  canonicalized by its path grammar. The fold reads a string literal, a
  concatenation, a constant of the enclosing package, and a constant of
  a package the unit holds under an import. A record assigning no path
  field holds the zero value of a string, as project-map:DLT-036 already
  reads an unassigned field.
  The method is read from the first of `method_fields` the record
  assigns: a string literal is one method, a list literal of string
  literals is one method each, and a method constant of the standard
  library's `net/http`, resolved by import provenance, is the method it
  names. A method the fold cannot prove, and a record assigning none of
  the declared fields, yields one fact whose method is a typed hole.
  A declared route table is a trust input of the same class as a serve
  root under project-map:BEH-019: it names a position and a record type,
  and the analysis proves the records at that position. It is structural
  under project-map:INV-004: the record type is recognized by the import
  path its qualifier resolves to and never by its spelling.
negative_cases:
  - the symbol resolves to no declaration, or to declarations in more
    than one package of the unit => diagnostic serve_root_unresolved, and
    that entry yields no fact
  - the declared `result` index lies outside the declaration's result
    arity => diagnostic serve_root_unresolved
  - the followed value holds no record of the declared type =>
    diagnostic serve_root_unresolved
  - a literal whose type is spelled like the record and whose qualifier
    resolves to another import path => no fact
  - a path field holding a value the normalizer cannot fold => the fact
    is emitted with its path a typed hole, never a guessed literal
  - a record literal no declared function returns => no fact
out_of_scope:
  - the handler a record names, which stays typed
    unknown(operation_mapping_unresolved)
  - the reconciliation of a record's route against a served
    specification, which project-map:CTR-006 governs
applicability:
  invariant_to_all_axes: true
concurrency_model:
  actor_concurrency: single_per_process
  read_consistency: strong
  idempotency: none
  time_source: none
data_scope: all_data
policy_refs:
  - project-map:POL-002
  - project-map:POL-003
test_obligation:
  predicate: |
    A fixture whose declared method returns a table literal, extends it
    in a branch by one record and by the table another method returns,
    yields every record of all three; a path written as a constant of
    another package of the unit folds to its literal; a record declaring
    a list of methods yields one fact per method; a standard-library
    method constant yields the method it names; a same-spelled record of
    another import path yields nothing; a record no declared function
    returns yields nothing; and an entry naming a declaration the unit
    does not hold raises serve_root_unresolved and fails check mode.
  test_template: integration
  boundary_classes:
    - a table returned as a literal versus through a bound name
    - a record appended in a branch
    - a table spliced in from a method one call edge away
    - a path literal versus a constant of another package
    - one method as a string, as a list, as a standard-library constant
    - a record assigning no method field
    - a declared mount other than the root
    - a symbol naming no declaration in the unit
  failure_scenarios:
    - a record recognized by the spelling of its type rather than by the
      import path it resolves to
    - one branch of a conditionally extended table silently dropped
    - an unfoldable path rendered as the text of its expression
    - serve_root_unresolved raised without failing check mode
---
```

```yaml
---
id: project-map:DLT-047
type: Delta
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-12-03T20:03:18.697Z
    change_request: read the routes a Go service hands to its framework
    scope: first-time-approval
partition_id: project-map
title: a repository declares the function that returns its route table
target_id: project-map:CTR-005
kind: extend
baseline_version: project-map:BL-001
compatibility_action: ignore
surface_impact:
  - id: project-map:SUR-001
    intended_version: "3.1.0"
as_is: |
  `detect.inbound` reaches a Go route only through a router value: a
  constructor the unit resolves by import provenance and the members
  called on it. A service built on a shared web framework registers
  nothing that way. It returns a slice of route records from one
  function, and the framework, which lies outside the analysis unit,
  does the registering. The unit holds every path and every method as
  literals and the analysis publishes none of them, so the endpoints
  section of such a service is empty unless an OpenAPI inventory happens
  to exist beside the code.
to_be: |
  `detect.inbound.route_tables[]` declares such a function. Each entry
  carries `function`, `result` and `mount` with the meaning and the
  validation project-map:DLT-039 gives the same three keys of a serve
  root, and three keys of its own.
  `function` additionally accepts a method, written as the
  import-qualified package, the receiver type without its pointer, and
  the method name, joined by dots.
  `record` is the import-qualified struct type one route is written as.
  `path_field` is the name of the field holding the route's path.
  `method_fields` is a non-empty list of field names holding the HTTP
  method; a field holding one string and a field holding a list of
  strings are both read.
  `record`, `path_field` and every member of `method_fields` name one
  thing and carry no glob syntax.
  Two entries agreeing on `(function, result, mount)` are a config-time
  error.
  The key is optional and defaults to the empty list, so a configuration
  that does not carry it validates unchanged. A configuration carrying
  it requires `repository_identity` the way every other detection key
  does.
migration_note: |
  A configuration gains an optional key. No existing configuration
  becomes invalid and no existing fact changes.
tests_old_behavior: |
  A configuration declaring routers and serve roots and no route table
  still validates and resolves to an empty route-table list.
tests_new_behavior: |
  A `mount` that is not absolute, a `function` or a `record` carrying
  glob syntax, an empty `method_fields`, and two entries agreeing on
  `(function, result, mount)` are each config-time errors raised before
  any build; a well-formed entry validates and reaches the analysis.
---
```

```yaml
---
id: project-map:DLT-048
type: Delta
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-12-03T20:03:18.762Z
    change_request: read the routes a Go service hands to its framework
    scope: first-time-approval
partition_id: project-map
title: a conditional expression serves each application it chooses between
target_id: project-map:BEH-021
kind: extend
baseline_version: project-map:BL-001
compatibility_action: ignore
surface_impact:
  - id: project-map:SUR-003
    intended_version: "3.1.0"
as_is: |
  project-map:BEH-021 resolves the application a serving call is handed
  from a constructor call, or from a name the body binds to constructor
  calls, one per branch of a statement. A body that chooses between two
  applications in one conditional expression binds the name once, to an
  expression that is not a call, and resolves to no class: the serving
  call raises serve_root_unresolved and every route of both applications
  is reported unanchored. The two spellings are one program, and a
  service written in the shorter one publishes no route at all.
to_be: |
  A conditional expression contributes the application of each of its
  two arms, wherever project-map:BEH-021 reads a constructor call: as
  the argument of the serving call and as the value a binding assigns.
  An arm that is itself a conditional expression, or is parenthesized,
  is read the same way. The condition is never read, and neither arm
  wins over the other, which is what project-map:BEH-021 already fixes
  for a name bound in several branches.
migration_note: |
  A repository whose serving call resolved before is unchanged. One
  whose application is chosen by a conditional expression gains the
  routes of both applications and loses the serve_root_unresolved
  diagnostic that call raised, so its fact set grows and no existing
  fact id changes.
tests_old_behavior: |
  A serving call handed a constructor, and one handed a name bound in
  two statement branches, still anchor what they anchored.
tests_new_behavior: |
  A serving call handed a name bound to a conditional expression over
  two constructors anchors the collections of both applications and
  raises no serve_root_unresolved.
---
```

```yaml
---
id: project-map:BEH-023
type: Behavior
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-12-03T20:03:18.638Z
    change_request: read the routes a Go service hands to its framework
    scope: first-time-approval
partition_id: project-map
title: detection — a declared registrar anchors the routes registered on the router it is handed
given: |
  - a configuration declaring `detect.inbound.registrars[]` per
    project-map:DLT-049
  - an analysis unit holding the declaration each entry names
when: detection runs over the analysis unit
then: |
  each entry resolves to exactly one function or method declaration. The
  declared parameter, or its declared field, is a router where its
  declared type resolves, by import provenance, to the router or the
  route group of the built-in Echo adapter; the type of a field is read
  from the struct the parameter's type names, through the imports of the
  package that declares it.
  That value is anchored at the declared `mount`. Inside the body, a
  group derived from an anchored router by the adapter's grouping member
  is anchored at its parent's prefix composed with the member's first
  argument, whether the group is bound to a name or used in place, and a
  name is read as the group its nearest preceding binding gave it.
  A call of one of the adapter's verb members on an anchored router is a
  registration: its method is the verb, and its route is the anchored
  prefix composed with the first argument, folded by the value
  normalizer of project-map:CTR-007, with the constants
  project-map:BEH-022 reads, and canonicalized by its path grammar. The
  member registering under an explicit method reads the method from its
  first argument and the path from its second; the member registering
  for every method yields one fact whose method is a typed hole.
  A call whose callee the unit resolves and which is handed the declared
  parameter, or an anchored router, is entered, and the registrations of
  that body are composed under the prefix the argument carried. The
  follow crosses at most three such call edges on one proof path, the
  bound project-map:CTR-007 fixes, and carries a visited set.
  A declared registrar is a trust input of the same class as a serve
  root under project-map:BEH-019. It is structural under
  project-map:INV-004: the router is recognized by the import path its
  declared type resolves to, and a member is read as a registration
  only on a value proven to be that router.
negative_cases:
  - the symbol resolves to no declaration, or to declarations in more
    than one package of the unit => diagnostic serve_root_unresolved, and
    that entry yields no fact
  - the `param` index lies outside the declaration's parameters, or the
    declared type does not resolve to the adapter's router =>
    diagnostic serve_root_unresolved
  - the body and the bodies it reaches register nothing => diagnostic
    serve_root_unresolved
  - a same-named member called on a value that is not an anchored router
    => no fact
  - a path argument the normalizer cannot fold => the fact is emitted
    with its path a typed hole
out_of_scope:
  - a router the unit constructs and returns, which project-map:BEH-019
    governs
  - the handler a registration names, which stays typed
    unknown(operation_mapping_unresolved)
applicability:
  invariant_to_all_axes: true
concurrency_model:
  actor_concurrency: single_per_process
  read_consistency: strong
  idempotency: none
  time_source: none
data_scope: all_data
policy_refs:
  - project-map:POL-002
  - project-map:POL-003
test_obligation:
  predicate: |
    A fixture whose declared function receives the router as a field of
    its parameter and hands that parameter to two helpers yields every
    registration of both helpers; a group of a group composes both
    prefixes; a framework parameter in a path is canonicalized; a
    same-named member on a value that is not the router yields nothing;
    and an entry whose parameter is not a router raises
    serve_root_unresolved and fails check mode.
  test_template: integration
  boundary_classes:
    - the router as the parameter itself versus as a field of it
    - a registration on the router, on a group, on a group of a group
    - a group used in place rather than bound to a name
    - a helper one call edge away handed the parameter
    - the explicit-method member and the every-method member
    - a same-named member on an unrelated value
    - a parameter whose type is not the adapter's router
  failure_scenarios:
    - a registration read off a member name on an unproven receiver
    - a nested group publishing only its own prefix
    - serve_root_unresolved raised without failing check mode
---
```

```yaml
---
id: project-map:DLT-049
type: Delta
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-12-03T20:03:18.826Z
    change_request: read the routes a Go service hands to its framework
    scope: first-time-approval
partition_id: project-map
title: a repository declares the function its router is handed to
target_id: project-map:CTR-005
kind: extend
baseline_version: project-map:BL-001
compatibility_action: ignore
surface_impact:
  - id: project-map:SUR-001
    intended_version: "3.1.0"
as_is: |
  A serve root under project-map:DLT-039 names a declaration that
  returns its router, so the analysis follows the value from its
  construction. A service whose router is constructed by a framework
  outside the analysis unit never returns one: the router arrives as a
  parameter, or as a field of a parameter, of the function that
  registers the routes. No declaration of the unit returns it, no
  constructor is in sight, and every registration written against it is
  invisible.
to_be: |
  `detect.inbound.registrars[]` declares such a function. Each entry
  carries `function` and `mount` with the meaning and the validation
  project-map:DLT-047 gives them, `param`, the non-negative index of the
  parameter the router arrives through, and `field`, the name of the
  field of that parameter holding the router, or null where the
  parameter is the router itself.
  `field` names one field and carries no glob syntax. Two entries
  agreeing on `(function, param, field, mount)` are a config-time error.
  The key is optional and defaults to the empty list, so a configuration
  that does not carry it validates unchanged.
migration_note: |
  A configuration gains an optional key. No existing configuration
  becomes invalid and no existing fact changes.
tests_old_behavior: |
  A configuration declaring no registrar still validates and resolves to
  an empty registrar list.
tests_new_behavior: |
  A `mount` that is not absolute, a negative `param`, a `field` carrying
  glob syntax, and two entries agreeing on every key are each
  config-time errors raised before any build; a well-formed entry
  validates and reaches the analysis.
---
```

```yaml
---
id: project-map:DLT-050
type: Delta
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-12-04T11:13:52.899Z
    change_request: read the calls a Go service makes through a shared client library
    scope: first-time-approval
partition_id: project-map
title: a Go consumer emits the consumer half of a shared-library operation
target_id: project-map:BEH-012
kind: extend
baseline_version: project-map:BL-001
compatibility_action: ignore
surface_impact:
  - id: project-map:SUR-001
    intended_version: "3.2.0"
as_is: |
  project-map:BEH-012 emits a consumer half for each call whose local
  type identity carries a module_id. The Go analysis establishes a type
  identity only for a receiver that claims a declared sink through
  embedding, so a Go service that reaches another service through a
  client type published by a shared library outside the analysis unit
  emits no outbound fact for those calls, and its map carries no
  external dependency.
to_be: |
  In a Go analysis unit a call `<chain>.<member>(...)` is a consumer
  half where the local type identity of `<chain>` carries a module_id.
  `<chain>` is a name followed by zero or more field selections. The
  name is the receiver or a parameter of the enclosing function or
  method declaration, and its type is the declared one. Each field
  selection is read from the struct declaration the preceding type
  names inside the unit, and yields the declared type of that field. A
  pointer type has the identity of the type it points to.
  The identity of the last type is its import path joined to its name
  with a dot, the import path resolved through the imports of the file
  that declares the name, the parameter, or the field. It carries a
  module_id where that string equals the `type` of an entry of
  `detect.outbound.module_ids`.
  The half carries owner_operation as the enclosing declaration,
  callee_operation as a symbol anchored at the member selection with
  the member name as its display name, method and path typed
  unknown(operation_in_library), and one destination typed
  unknown(operation_in_library_root).
  A chain rooted at a local variable, a package-level variable, a call
  result, or an index expression, a field whose struct is declared
  outside the unit, and a type declared inside the unit that wraps the
  library type establish no identity and yield no fact.
migration_note: |
  A configuration declaring no `detect.outbound.module_ids` entry that
  names a Go type emits the same facts as before. One that declares
  such an entry gains outbound facts and an external dependencies
  section; a consumer rebuilds once.
tests_old_behavior: |
  A Go unit built with an empty `detect.outbound.module_ids` emits no
  consumer half, and a declared Go sink in the same unit still emits its
  facts unchanged.
tests_new_behavior: |
  A Go fixture declaring one module_id emits a consumer half for a call
  through a field of the method receiver, for a call through a chain of
  two fields rooted at a parameter, and for a field of pointer type,
  each carrying the module_id, a callee_operation named by the called
  member, and a path typed unknown(operation_in_library). A call on a
  local variable, a call through a field whose struct is declared
  outside the unit, and a call on a locally declared interface emit no
  fact.
---
```

```yaml
---
id: project-map:DLT-051
type: Delta
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-12-04T11:31:28.602Z
    change_request: read the calls a Go service makes through a shared client library
    scope: first-time-approval
partition_id: project-map
title: a shared-library row names its module and the operation it calls
target_id: project-map:CTR-003
kind: extend
baseline_version: project-map:BL-001
compatibility_action: ignore
surface_impact:
  - id: project-map:SUR-002
    intended_version: "3.2.0"
as_is: |
  A row of the external dependencies table renders the method, the
  route and the destination of an outbound operation. A half of a
  shared-library operation under project-map:BEH-012 carries its join
  key in `module_id` and `callee_operation`, which the table does not
  render, so a consumer half reads `unknown(operation_in_library)` in
  the route cell and `unknown(operation_in_library_root)` in the
  destination cell: the document says a call exists and names neither
  the library nor the operation called.
to_be: |
  For a row whose fact carries a non-null `module_id`, a destination
  cell that renders `unknown(<reason>)` under the present rule renders
  `module(<module_id>)` instead, and a route cell that renders
  `unknown(operation_in_library)` renders `operation(<display_name>)`
  where `callee_operation` is a symbol, `display_name` being that
  symbol's own.
  A cell holding a proven value, a row whose `module_id` is null, the
  method cell, the header, and the order of rows are unchanged. The
  artifact project-map:GA-002 emits is unchanged: the reasons stay on
  the fact.
migration_note: |
  A document built over a configuration declaring
  `detect.outbound.module_ids` changes in the route and destination
  cells of its shared-library rows; a consumer rebuilds once. No other
  document changes.
tests_old_behavior: |
  A row whose fact carries no module_id still renders its unresolved
  route and destination as `unknown(<reason>)`, and a shared-library
  row whose route was proven keeps the proven route.
tests_new_behavior: |
  A consumer-half row renders `operation(<member>)` in the route cell
  and `module(<module_id>)` in the destination cell; a library-half row
  with a proven route and an unbound target renders the proven route
  beside `module(<module_id>)`.
---
```

```yaml
---
id: project-map:DLT-052
type: Delta
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-12-04T11:39:25.614Z
    change_request: the build command takes the facts path on the command line
    scope: first-time-approval
partition_id: project-map
title: the build command takes the facts path on the command line
target_id: project-map:CTR-001
kind: extend
baseline_version: project-map:BL-001
compatibility_action: ignore
surface_impact:
  - id: project-map:SUR-001
    intended_version: "3.2.0"
as_is: |
  `build` overrides the markdown path with `--out <path>` and the JSON
  path with `--json [path]`. The facts artifact is written only where
  the configuration declares `output.facts`, so a caller that needs the
  artifact of a repository whose configuration leaves `output.facts`
  null has to edit that configuration or copy it elsewhere, and a copy
  resolves every relative path of the document against the wrong
  directory.
to_be: |
  `build` accepts `--facts <path>`. The path is resolved against the
  current working directory and replaces `output.facts` for that run:
  the artifact and its sidecar are written there under the rules that
  govern a declared `output.facts`. Without the flag the configuration
  decides, as before. Under `--check` the flag names the artifact the
  run compares against and nothing is written.
migration_note: |
  The command gains an optional flag. No existing invocation changes.
tests_old_behavior: |
  A build without the flag over a configuration whose `output.facts` is
  null writes no facts artifact.
tests_new_behavior: |
  A build with `--facts <path>` over a configuration whose
  `output.facts` is null writes the artifact and its sidecar at that
  path, and writes nothing at the path a configuration would have
  declared.
---
```

```yaml
---
id: project-map:DLT-053
type: Delta
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-12-05T12:59:28.047Z
    change_request: a Go sink names a type the unit declares, and its request is read from a composite literal
    scope: first-time-approval
partition_id: project-map
title: a Go sink names a type the unit declares, and its request is read from a composite literal
target_id: project-map:BEH-011
kind: extend
baseline_version: project-map:BL-001
compatibility_action: ignore
surface_impact:
  - id: project-map:SUR-001
    intended_version: "3.3.0"
as_is: |
  A Go method claims a declared sink only through an ancestor with an
  import origin, that is, through a type it embeds from another package.
  A client that holds its transport in a named field and sends through
  its own wrapper method claims no sink, so a shared client library
  written that way emits no outbound fact. The record a sending member
  takes is read only from a constructor call, a verb written as a
  constant of net/http is outside the unit, and a path rendered by
  fmt.Sprintf is a call the fold cannot read, so each of the three is
  typed unknown.
to_be: |
  The `base_type` of a `detect.outbound.sinks[]` entry also claims the
  receiver type of a method where that type is declared in the analysis
  unit and `base_type` equals `<directory>.<Type>` or ends with
  `/<directory>.<Type>`, `<directory>` being the directory of the
  declaring package relative to the unit root.
  A local name bound to a composite literal is a record whose fields are
  the keyed elements of that literal.
  A selector `<pkg>.Method<Verb>` whose qualifier resolves to the import
  `net/http`, `<Verb>` being one of Get, Head, Post, Put, Patch, Delete
  and Options, folds to the literal upper-case verb.
  A call `<pkg>.Sprintf(<format>, ...)` whose qualifier resolves to the
  import `fmt` and whose first argument folds to a literal folds to that
  literal with every formatting verb of the kinds s, d, v and q, with or
  without an argument index, replaced by `{}`, and every `%%` replaced
  by `%`. A format that does not fold to a literal stays
  unknown(dynamic).
migration_note: |
  A configuration whose sinks name only types declared outside the unit
  emits the same sinks as before; where such a sink already matched, a
  request built from a composite literal, a net/http verb constant or a
  literal fmt.Sprintf format now resolves instead of being typed
  unknown. A consumer rebuilds once.
tests_old_behavior: |
  The existing Go outbound fixtures, whose sinks are claimed through
  embedding and whose records come from constructor calls, emit the same
  facts.
tests_new_behavior: |
  A Go fixture whose client holds its transport in a named field and
  declares the sink on the client type itself emits one fact per call of
  the wrapper member: a request bound to a composite literal with a
  literal path and http.MethodPost resolves to POST and that path; a
  path rendered by fmt.Sprintf from a literal format with two %s verbs
  and http.MethodGet resolves to GET and the path with two `{}` holes; a
  format that is a parameter and a verb returned by a function stay
  unknown(dynamic); a format holding `%[1]s` and `%%` resolves to a
  path with one `{}` hole and one percent sign; another type of the same package with a member of
  the same name emits no fact.
---
```

```yaml
---
id: project-map:DLT-054
type: Delta
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-12-05T12:59:28.165Z
    change_request: path_via reads the helper call a local name was bound to
    scope: first-time-approval
partition_id: project-map
title: path_via reads the helper call a local name was bound to
target_id: project-map:CTR-005
kind: extend
baseline_version: project-map:BL-001
compatibility_action: ignore
surface_impact:
  - id: project-map:SUR-001
    intended_version: "3.3.0"
as_is: |
  project-map:DLT-012 applies `path_via` to the AST node a `path_arg`
  selector reaches. Where the sending call is handed a local name and
  the name was bound to the helper call on a line above, the selector
  reaches the name, the helper is not recognized, and the path is typed
  unknown(dynamic) although its literal is written in the same function.
to_be: |
  In a Python analysis unit, where the node a `path_arg` selector
  reaches is a name, and the enclosing function assigns that name
  exactly once, in a statement that ends before the sink call, to a
  call whose member name equals `path_via.member` and whose receiver is
  the sink's own instance, `path_via` applies to that call exactly as
  project-map:DLT-012 applies it to a call reached directly. A name
  bound to any other expression resolves as before.
migration_note: |
  A sink declaring no `path_via` and a call handed the helper call
  directly emit the same facts as before. A call handed a name bound to
  the helper call gains a resolved path; a consumer rebuilds once.
tests_old_behavior: |
  The existing obligation of project-map:DLT-012 keeps a helper call
  handed directly folding to its argument, and a call to the named
  member on a receiver that is not the sink's instance not folded.
tests_new_behavior: |
  A sink declaring `path_via` folds a path handed as a local name bound
  to the helper call on the sink's own instance to the literal argument
  of that call, keeps the holes of a formatted argument, and leaves the
  path unresolved where the name was bound by another member or by the
  helper called on another instance, where the name is assigned a
  second time, and where the helper call follows the sink call.
---
```

```yaml
---
id: project-map:DLT-055
type: Delta
lifecycle:
  status: approved
  approval_record:
    owner_role: tech-lead
    approver_identity: cyberash
    timestamp: 2026-12-05T12:59:28.287Z
    change_request: a module id names a client type the Go unit itself declares
    scope: first-time-approval
partition_id: project-map
title: a module id names a client type the Go unit itself declares
target_id: project-map:BEH-012
kind: extend
baseline_version: project-map:BL-001
compatibility_action: ignore
surface_impact:
  - id: project-map:SUR-001
    intended_version: "3.3.0"
as_is: |
  project-map:DLT-050 gives a Go type an identity only through an import
  path, and states that a type declared inside the unit establishes no
  identity. A service that declares the port of an outside system next
  to the code calling it, an interface in the same package as the
  struct whose field it types, therefore cannot name that port in
  `detect.outbound.module_ids`, and its calls to that system emit no
  fact.
to_be: |
  In a Go analysis unit, where the last type of a chain of
  project-map:DLT-050 is written without a package qualifier, its
  identity is `<directory>.<Type>`, `<directory>` being the directory,
  relative to the unit root, of the package that declares the name, the
  parameter or the field. That identity carries a module_id where the
  `type` of an entry of `detect.outbound.module_ids` equals it or ends
  with `/` followed by it. A qualified type resolves exactly as
  project-map:DLT-050 states.
migration_note: |
  A configuration whose module ids name only types with an import path
  emits the same facts as before. An entry naming a type the unit
  declares gains the consumer halves of the calls on it; a consumer
  rebuilds once.
tests_old_behavior: |
  The obligation of project-map:DLT-050 keeps a call on a locally
  declared interface that no entry names emitting no fact.
tests_new_behavior: |
  A Go fixture whose entry names an interface by the import path of the
  package declaring it emits a consumer half for a call through a field
  of that package typed by the interface without a qualifier, carrying
  the module_id and the called member; an interface of the same name
  declared in another package of the unit emits no fact.
---
```

---

## 16. Implementation bindings

```yaml
---
id: project-map:IMP-011
type: ImplementationBinding
lifecycle:
  status: proposed
partition_id: project-map
target_ids:
  - project-map:BEH-012
  - project-map:BEH-013
  - project-map:BEH-014
  - project-map:CTR-010
  - project-map:DLT-014
  - project-map:DLT-017
binding:
  shared_library: src/features/detect/outbound/library.ts
  client_registry: src/features/detect/outbound/registry.ts
  diagnostics: src/features/detect/merge/diagnostics.ts
  coverage: src/features/detect/merge/coverage.ts
  ratchet: src/features/detect/merge/ratchet.ts
  baseline_reader: src/cli/unclassified-baseline.ts
  command_surface: src/cli/commands.ts
  sink_boundary: src/features/detect/outbound/sinks.ts
  transport_halves: src/features/detect/outbound/transports.ts
  hierarchy_index: src/features/detect/index/python/hierarchy.ts
  declaration_index: src/features/detect/index/python/declarations.ts
  python_adapter: src/features/detect/outbound/python.ts
  outbound_ladder: src/features/detect/outbound/ladder.ts
  router_scope: src/features/detect/inbound/go/router-scope.ts
  chi_adapter: src/features/detect/inbound/go/chi.ts
  config_schema: src/infrastructure/config/schema.ts
  config_resolution: src/infrastructure/config/loader.ts
  use_case: src/features/detect/detect.use-case.ts
authority: code_annotation
verification_method: |
  tests/integration/python-shared-library.test.ts drives the real command
  tree over two fixtures, a library that publishes a declared type and a
  consumer that reaches it through a declared container. It covers both
  halves of the join key, a target the consumer declares locally against
  one living only in the library, a statically resolved member against a
  dynamically selected one, a type carrying no module identity, and the
  anchor each half gives the callee it names.
  tests/integration/detection-coverage.test.ts drives the candidate
  universe and the denominators: one callee reached from three anchors,
  a member the sink subclass itself declares, the serving half of a
  transport package, an inventory present against absent, and a half
  deferred to the linker held out of the denominator.
  tests/integration/go-chi-routes.test.ts covers the router half of the
  universe: a member call on a proven router that names no route, merged
  across two anchors, against a receiver that is not a router.
  tests/integration/strict-ratchet.test.ts drives the verdict: a
  baseline covering every core, one covering all but one, one carrying
  an entry nothing matches, none configured at all, a file that will not
  parse, and the artifact compared across two baselines that differ in
  content.
---
```
