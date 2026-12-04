# api-allowance Specification

## Purpose
Keeping an app within each outside API's allowance, and showing it (Steward, D22).

## Requirements

### Requirement: Declared allowances
An app SHALL declare each outside API's allowance as an `Allowance` bean: its name, unit, period, reset and an
optional reserve.

Checked by: `StewardTest`

#### Scenario: A daily allowance
- **WHEN** an app declares the Example Weather API with 1,000 calls a day and 50 kept spare
- **THEN** it has 950 to spend until midnight UTC, and `GET /api/allowances` lists it

### Requirement: No overspending
`Steward.spend` SHALL refuse a call that the allowance (less its reserve) can't take, before the call is made, and
record what each call spent.

Checked by: `StewardTest`

#### Scenario: Not enough left
- **WHEN** 3 credits are left and an action needs 5
- **THEN** it's refused with a 503 saying "5 credits needed, 3 left until it resets", and no call is made

### Requirement: Read back from the vendor
What's left SHALL be read from each answer (the vendor's own count wins over ours), kept across restarts, and never
wiped by a failed or empty answer.

Checked by: `StewardTest`

#### Scenario: The header says less
- **WHEN** we counted 480 left but the answer's `X-RateLimit-Remaining` says 470
- **THEN** 470 is kept and shown

### Requirement: Independent of Quartermaster
The `steward` package SHALL import nothing from Quartermaster, so it can become a library of its own.

Checked by: `StewardBoundaryTest`

#### Scenario: An import creeps in
- **WHEN** `Steward.java` imports `quartermaster.api.Meta`
- **THEN** `StewardBoundaryTest` fails naming the line

### Requirement: Usage in answers and costs before spending
`Steward.usage` SHALL give an answer's `meta.usage` (spent, left, resetsAt), and `Steward.estimate` SHALL say whether
a planned action fits, for the pop-up that starts it.

Checked by: `StewardTest`

#### Scenario: A pop-up's cost line
- **WHEN** an action would need 12 calls and 488 are left
- **THEN** the estimate reads "12 calls · 488 left"
