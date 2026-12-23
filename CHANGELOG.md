# Changelog

All notable changes to the **n8n-nodes-rentman** community node are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project follows a CalVer scheme `YY.Major.Minor-RentmanAPIVersion`.

## [Unreleased]

## [26.9.1-1.23.0] – unreleased

No change to operations, fields or saved workflows. Fixes the finding for which n8n's verification held back 26.9.0-1.23.0.

### Fixed
- The node and the Rentman API credential now provide a light and a dark icon. On n8n's dark theme the symbol inside the orange tile was see-through and looked dark; it is now white, as on the light theme.

### Internal
- `test/n8n-scan.sh`, which publish.yml runs before every publish, now also fails on warnings of n8n's scanner. The scanner passes a package that has warnings, but n8n's review does not.
- New workflow `github-releases.yml` creates the git tag and GitHub release of every npm version that has none yet, on the commit npm records as its source (gitHead), with the version's CHANGELOG entry as release text. It runs after every publish run and on pushes to main. Tags created by it do not start publish.yml.

## [26.9.0-1.23.0] – 2026-12-21

Tracks Rentman API **v1.23.0** (covers v1.22.0 and v1.22.1; Rentman never published v1.22.0 as a spec). The node offers all 367 operations of Rentman's OpenAPI spec 1.23.0, 40 of them new since 1.21.0. Spec 1.23.0 has the same operations and fields as 1.22.1; it only documents token scopes (see Changed).

### Added
- **Project Time** resource (`/projecttimes`): Get, Get Many, Get For Parent (project), **Create** (`POST /projects/{ID}/projecttimes`, Start and End required: Rentman answers HTTP 400 without a start and HTTP 500 without an end; Additional Fields Name, Subproject, Internal Documents, External Documents), **Delete** and **Get Connected Items** (`GET /projecttimes/{ID}/:getConnectedItems`: the function groups, functions, tasks and planned equipment that follow the time, and whether it can be deleted).
- **Received Note** resource (`/receivednotes`): Get, Get Many, Create and Update with Note and Handled. Handled is a switch: Rentman ignores a date sent to it and records the current time and the API user, `null` marks the note as not handled (tested with curl), so true is sent as the current time and false as `null`. The note's files are listed under File → Get For Parent → Received Note.
- **Tax Schema** (`/taxschemas`) and **Default Function** (`/defaultfunctions`) resources with Get and Get Many.
- **Project** → **Set Status** (`:setStatus`, every subproject), **Cancel** (`:cancel`, with the options Remove Planned Crew, Withdraw Invitations, Notify Crew Members, Notification Text, Cancel Subrents, Complete Open Tasks), **Reserve Equipment** (`:reserveEquipment`, option Include Options; adding or changing equipment through the API does not reserve it) and **Add Function From Default** (`:addFunctionFromDefault`: Subproject, Default Function, Usage Period From Default / Start and End / Project Time, Plan Period From Same as Usage Period / Start and End / Project Time, options Project Function Group and Quantity).
- **Project → Create From Template → Options → Account Manager** (ID or path of a crew member whose role may edit projects).
- **Subproject** → **Set Status** and **Cancel** (same options as on Project).
- **Project Function** → **Update** (`PUT /projectfunctions/{ID}`: Amount, Cost Rate, Price Rate, Name, External Name, Custom Fields) and **Change Times** (`:changeTimes`: usage period as start and end or project time, plan period the same as usage, as start and end or as project time; option Crew Planning Update / Keep / Remove).
- **Project Equipment** → **Update** (`PUT /projectequipment/{ID}`: Quantity, Name, Unit Price, Discount, Factor, Is Option, External Remark, Internal Remark, Ledger, Debit Ledger, Custom Fields), **Delete**, **Add to Combination** (`:addToCombination`) and **Change Times** (`:changeTimes`, usage and/or plan period as project time, option Update Factors; without either the node stops before Rentman answers HTTP 400). Quantity and Factor are sent as strings, as Rentman requires (an integer is answered with HTTP 400, tested with curl).
- **Project Equipment Group** → **Create** (`POST /projects/{ID}/projectequipmentgroup`), **Update** (Subproject required: Rentman rejects an update without it, tested with curl), **Delete** (deletes the group's equipment lines too) and **Add Equipment** (`:addEquipment`, with quantity, name, price, discount, option, ledgers, remarks and usage/plan period as project time).
- **Rate** → **Create** (`/rates/:create`), **Update** (`:update`), **Archive** and **Unarchive**. Rate Factors are rows of From and To (seconds of work, To 0 = no end), Variable (per hour) and Fixed. Update saves a new version of the rate with a new ID, which Rentman returns; the old version becomes inactive and can no longer be updated or archived. Rentman cannot delete rates.
- **Crew Rate** → **Create** (`POST /crew/{ID}/crewrates`, a global cost rate that is active and not archived), **Delete**, **Add Custom Rate** (`:addCustomRate`, a cost rate for this crew member only, option Make Default) and **Set Default Rate** (`:setDefaultRate`).
- **Equipment → Get Availability** (`POST /equipment/:getAvailability`): up to 25 equipment IDs or paths, Start, End and the option Stock Location; one item per equipment and stock location.
- New fields: **Description** on Contact, Contact Person and Equipment (create and update), **Tax Schema** on Contact, **Deadline Relative Project Time** on Task (with Deadline Type Relative to Project Time).
- The record ID of the new Update and Delete operations (and the crew member of Crew Rate → Create) takes an ID or a path like the module functions; anything else stops before the request.
- Checks before the request, so Rentman's HTTP 400 never reaches the workflow: Rate Factors rows (From and To whole seconds up to 36000000, To after From, To 0 or 2147483647 as Rentman's GET returns it = no end, Variable and Fixed numbers); Project Function → Change Times without a usage period; Add Function From Default with a usage period and a function group together (Rentman refuses that combination).
- All link fields of the new module functions take an ID or a path and are sent the way Rentman takes them (an ID for module functions, a path for Create/Update bodies); anything else stops before the request, as for the Set operations of 26.7.0.

### Not offered
- **Received Note → Classified**: like Task → Public, Rentman's schema requires a string whose value is one of the integers 0 or 1, which nothing satisfies (`1` and `"1"` both answered with HTTP 400, tested with curl).

### Changed
- Rentman API v1.22.0 changed these on Rentman's side, with no change in the node: projects and subprojects return `planperiod` and `usageperiod`; projects, contacts and purchase orders `taxschema`; project functions and function groups the project time they follow (`*_schedule`), project functions also `default_function` and `timeframe`; rates `active` (false once a newer version replaced it); equipment `stock_calculation_method`; contacts, contact persons, equipment, project templates and stock locations `description`; many field descriptions now name the account's units (see Workspace → Get Info). The account manager of a project must now be a crew member whose role may edit projects (HTTP 400 otherwise, reproduced with curl on Project → Update with an inactive crew member that 26.8.0's live run used successfully).

- Rentman API v1.23.0 documents which scope an API token needs: per operation, per field (for example `v1fields:financial_prices` for prices, `v1fields:financial_cost` for costs, `v1fields:crew_sensitive` for personal crew data) and per expandable field (the read scope of the linked item type, for every level of a nested expansion). Every operation can now answer **HTTP 403** when the token lacks a scope the operation or a field in the request needs; with **Expand**, a missing read scope of a linked item type refuses the whole request with 403. No change in the node; the Expand field's description says so. A 403 means the token's scopes in Rentman need extending, not a node error.

### Upgrading from 26.8.0
- Workflows saved with 26.8.0 keep working: every parameter set of every 26.8.0 operation passes n8n's parameter validator on this version and keeps every value it sets. No new value is sent by default and nothing was removed.

### Internal
- Test harness: the mock check knows period objects, rate factor rows, ID lists and the Handled switch, and the "min" variant keeps the default of a selector such as Usage Period From; the live reads run Project Time → Get Connected Items; the live writes cover every new operation with read-back (section W1f) and the new fields.

### Testing
- Unit tests 32/32; n8n community package scanner passed (source and package); spec coverage 367/367 operations, and every body key the node sends is in the request schema of its operation. Mock run in n8n 2.40.7: 614/614 cases, 614/614 parameter sets pass the validator, Return All 2/2. Upgrade check against the published 26.8.0-1.21.0: 536/536 parameter sets keep every value and pass the validator. Live run against the real Rentman API: reads 454/455 (9 skipped: no record in the account; the 1 failure is Rentman ignoring Fields on Crew when Expand is Creator; with Expand Folder, and on every other resource tried, Fields works; re-checked with curl on 2026-12-09), Return All 7/8 (Rentman returns crew 33 again on every cursor page of Crew with Expand Creator, also without Active; with Expand Folder or without Expand the pages are correct; re-checked with curl on 2026-12-09), writes 197/200 (Task Status Create, HTTP 401 because the API user lacks the right, reproduced with curl, and the Update and Delete that depend on it). Every new write operation is read back: project times, functions from a default function (with dates and project times), function update and change times, rates (create, new versions on update, archive, unarchive), crew rates (create, custom rate, default rate, delete), equipment availability, equipment groups and lines (create, update, add equipment, add to a combination, change times, delete), reserve equipment, a task relative to a project time, connected items, project and subproject status and cancel, received notes, and the new Description, Tax Schema and Account Manager fields.

## [26.8.0-1.21.0] – 2026-11-13

Tracks Rentman API **v1.21.0** (covers v1.20.0 and v1.21.0). The node offers all 327 operations of Rentman's OpenAPI spec 1.21.0.

### Added
- **Project → Update** (`PUT /projects/{id}`, API v1.20.0). Update Fields: Name, Number, Custom Reference, Custom Fields, and the fields new in API v1.20.0: Account Manager, Color, Conditions, Deposit Status and Refundable Deposit. Only the fields added are sent. Project ID takes an ID or a path (`/projects/42`) like the Set operations; any other value stops before the request. Customer, location and project type stay with Set Client, Set Location and Set Type (Rentman answers HTTP 400 "You are not permitted to set the following field" to them on Update, tested with curl).
  - Account Manager takes the crew member's ID (`33`) or path (`/crew/33`) and is sent as a path; Rentman answers an integer with HTTP 400 (tested with curl). Left empty on Update it removes the account manager (sent as `null`). Anything else stops before the request.
  - Number must be all digits on Update. Rentman gives the project the next free number for an empty number or one with other characters, also on Update (tested with curl: `"abc"` turned project number 97945 into 240), so the node stops such a value instead of renumbering the project.
- **Project → Create → Additional Fields**: Account Manager, Color, Conditions, Deposit Status and Refundable Deposit (API v1.20.0). Rentman stores all five on create (tested with curl). The Additional Fields are now listed alphabetically, and their description points to Set Client, Set Location and Set Type.
- **Subproject → Update** (`PUT /subprojects/{id}`, API v1.20.0) with Update Fields Name and Custom Fields, the only fields Rentman lets the API change on a subproject.
- **Subproject → Put In Planning**, **Take Out of Planning** and **Set In Financial** (`POST /subprojects/{id}/:putInPlanning`, `:takeOutOfPlanning`, `:setInFinancial`, API v1.20.0). Take Out of Planning has the options Remove Planned Crew, Withdraw Invitations, Notify Crew Members, Notification Text and Cancel Subrents; without them Rentman cleans up nothing. Set In Financial has the required switch In Financial Overview. Rentman answers with the subproject's path. Subproject ID is checked like Project ID.
- **Workspace** resource with **Get Info** (`GET /workspace/:getInfo`, API v1.20.0): workspace name, company name, country, language, time zone, currency and the units measurements are stored in.

### Fixed
- **Project → Create → Number** set by an expression that yields a number (e.g. `{{ $json.number }}`) is now sent as a string. Rentman takes the project number only as a string and answers an integer with HTTP 400 (tested with curl on Update, which uses the same request schema). Spaces around the number are removed.

### Changed
- Rentman API v1.20.0 and v1.21.0 changed these on Rentman's side, with no change in the node: projects, subprojects and project equipment return `equipment_status_quantities` (quantity per warehouse status, as a JSON **string** such as `"{\"3\": 52}"`, read-only); subprojects return `ready_to_pack` (read-only); `next_page_url` of sub-collections (Get For Parent) carries the parent's real ID.

### Upgrading from 26.7.0
- Workflows saved with 26.7.0 keep working: every parameter set of every 26.7.0 operation passes n8n's parameter validator on this version and keeps every value it sets. No new value is sent by default and nothing was removed.

### Internal
- `test/n8n-scan.sh` works with scanner 0.43.0, which moved its module to `dist/scanner.js`, and no longer needs GNU sed.
- Test harness: the mock check knows link fields sent as a path (Account Manager); the live reads run Workspace → Get Info and compare it with the API; the live writes cover Project → Create with the new fields, Project → Update, Subproject → Update and the planning and financial operations with read-back.

### Testing
- Unit tests 22/22 (with three new assertions for the number); n8n community package scanner 0.43.0 passed (source and package; the full scan of the published 26.7.0-1.19.0 with provenance and attested source passed too); spec coverage 327/327 operations. Mock run in n8n 2.40.7: 536/536 cases, 536/536 parameter sets pass the validator, Return All 2/2. Upgrade check against the published 26.7.0-1.19.0: 524/524 parameter sets keep every value and pass the validator. Live run against the real Rentman API: reads 434/435 (9 skipped: no record in the account; the 1 failure is Rentman ignoring Fields on Crew when Expand is set, as in 26.7.0), Return All 7/8, writes 148/151 (Task Status Create, HTTP 401 because the API user lacks the right, reproduced with curl, and the Update and Delete that depend on it). The Return All failure is Rentman's: on Crew with Active = true and Expand set, the cursor page after ID 246 returns crew 33 a second time (`/crew?active=1&expand=creator&limit=5`, then its `next_page_url` with cursor `{"after":246}`, answers `[33, 247]`; reproduced with curl, without Expand the pages are correct). Project → Create with the five new fields and Project → Update (Project ID as path, every Update Field) are read back: every field is stored. Account Manager given as an ID is stored as its path, left empty it is removed. Subproject → Update is read back; Take Out Of Planning (with and without options), Put In Planning and Set In Financial (false, then true) are read back through `in_planning` and `in_financial`. Workspace → Get Info returns exactly what the API returns.

## [26.7.0-1.19.0] – 2026-10-26

Tracks Rentman API **v1.19.0** (covers v1.17.0, v1.18.0 and v1.19.0). The node offers all 321 operations of Rentman's OpenAPI spec 1.19.0.

### Added
- **Project → Create From Template** (`POST /projects/:createFromTemplate`, API v1.18.0) creates a project from a project template. Project Template takes the template's ID (`13`) or path (`/projecttemplates/13`); A path is sent as its ID, because this endpoint answers HTTP 400 to a path (tested with curl), although Rentman's changelog says link fields accept paths. Start Date is sent as a plain date (`YYYY-MM-DD`): the date as written, including for an expression such as `{{ $today.plus({ days: 7 }) }}`; a JS `Date` is read in the workflow's timezone. The template sets the times. Rentman answers with the path of the new project (`{"path": "/projects/42"}`).
- **Project → Set Client**, **Set Location** and **Set Type** (`POST /projects/{id}/:setClient`, `:setLocation`, `:setType`, API v1.19.0) change the client, location or project type of an existing project. Client, Location and Project Type take an ID or a path, sent as its ID (these endpoints answer HTTP 400 to a path, tested with curl). Options: Contact Person (must belong to the client or location), Copy Data, Apply Distances, Copy Terms and Conditions. Rentman answers with the project's path. Project ID takes an ID or a path (`/projects/42`, as Create From Template answers); any other value stops with an error before the request, because these endpoints read an ID loosely (`999999999x` as 999999999, tested with curl) and would change another project.
- **Subproject → Set Location** (`POST /subprojects/{id}/:setLocation`, API v1.19.0) with Location and the option Contact Person. Rentman answers with the subproject's path. Subproject ID is checked like Project ID above.
- **Project Template** resource (`GET /projecttemplates`, `GET /projecttemplates/{id}`, API v1.17.0) with Get and Get Many, to look up the templates for Create From Template.
- **Task → Item Type → Default Service** (`DefaultService`, API v1.17.0) on Create, Create For Parent and Update.

### Removed (breaking)
- **Task → Item Type → Container**. Rentman removed the value in API v1.17.0 and now rejects it (HTTP 400 "instance value (\"Container\") not found in enum"). A saved workflow that still uses it keeps that value (n8n runs it without complaint; only the editor shows “The value "Container" is not supported!” when the node is opened) and keeps failing until another item type is chosen.

### Changed
- Rentman API v1.17.0 changed three query rules on its side, with no change in the node: a Fields value with a field the item type does not have is ignored instead of answered with HTTP 400; item-type custom fields can be expanded; a non-integer Limit or Offset gives HTTP 400 instead of HTTP 500.

### Fixed
- **Date fields set by an expression** such as `{{ $now }}`, `{{ $today.plus({ days: 7 }) }}` or a JS `Date` were sent to Rentman as a serialized Luxon object instead of a date, and Rentman rejected the request (HTTP 400 "Invalid request body"; reproduced live on Create From Template). They are now sent like a picked date: as an ISO date-time with the expression's own UTC offset, or as `YYYY-MM-DD` for plain-date fields. Applies to every date field of every write operation.
- **Project → Create From Template** stops with a clear error when Project Template is empty or not an ID or path, instead of sending `"template": null`.
- **Project Request → Create** without Plan Period Start or End stops with a clear error naming the missing field. Rentman requires both; n8n only showed "Invalid request body".
- **Limit above 1500** on any list operation stops with a clear error. Rentman returns at most 1500 items per request and answers more with HTTP 400, which n8n only showed as "Bad request". Return All is not affected.

### Upgrading from 26.6.x
- Workflows saved with 26.6.1 keep working: every parameter set of every 26.6.1 operation passes n8n's parameter validator on this version and keeps every value it sets, except Task → Item Type = Container (see Removed). No new value is sent by default.

### Internal
- publish.yml skips a tag whose version is already on npm instead of failing, so a tag can be added later to mark the commit a version was published from.
- The package no longer ships `dist/tsconfig.tsbuildinfo`.

### Testing
- Unit tests 19/19; n8n community package scanner passed (source and package); spec coverage 321/321 operations. Mock run in n8n 2.40.7: 524/524 cases, 524/524 parameter sets pass the validator, Return All 2/2. Upgrade check against the published 26.6.1-1.16.0: 510/510 parameter sets keep every value and pass the validator. Live run against the real Rentman API: reads 433/434 (9 skipped: no record in the account; the 1 failure is Rentman ignoring Fields on Crew when Expand is set, reproduced with curl), Return All 8/8, writes 138/141 (the 3 are Task Status Create, HTTP 401 because the API user lacks the right, reproduced with curl, and the Update and Delete that depend on it). Project → Create From Template is read back for a template given as path, as ID and a Start Date set by a `$today` expression: each new project starts on the given date. Project → Set Client (Project ID given as path), Set Location, Set Type and Subproject → Set Location are read back: client, contact person, location and project type are stored. A Project ID or Subproject ID of another collection or with trailing characters stops before any request (checked against the mock). Task → Item Type = Default Service passes Rentman's validation, but the test account has no default service to link to (the API does not list default services), so a task linked to one could not be created live.

## [26.6.1-1.16.0] – 2026-09-28

Tracks Rentman API **v1.16.0**. Fixes the findings of n8n's community package scanner, which n8n's verification runs without honouring inline `eslint-disable` comments. Saved workflows keep working unchanged: no parameter value, option value or default changed.

### Changed
- The list operation of every resource is now called **Get Many** instead of Get Collection, as n8n requires (`node-param-option-name-wrong-for-get-many`). Only the label changed; the operation value is still `getAll`.

### Fixed
- **Get For Parent → Parent Resource** now has a `default` the scanner can see (`node-param-default-missing`). The default is still the first parent type of each resource.

### Internal
- `test/n8n-scan.sh` runs n8n's community package scanner (`@n8n/scan-community-package`) against the local source and the packed package, the same checks n8n runs before approving a version; the publish workflow runs it before every release. The repo's lint no longer switches off the Get Many rule.

## [26.6.0-1.16.0] – 2026-09-27

Tracks Rentman API **v1.16.0** (covers v1.14.0, v1.15.0 and v1.16.0).

### Added
- **Project Status** resource (`GET /projectstatuses`, `GET /projectstatuses/{id}`) for project lifecycle statuses (Inquiry, Concept, Option, Confirmed). API v1.15.0.
- **Warehouse Status** resource (`GET /warehousestatuses`, `GET /warehousestatuses/{id}`) for warehouse statuses (Confirmed, Prepped, On Location, Returned, …). API v1.15.0.
- Custom fields (API v1.16.0): the **Fields** filter accepts `custom_N`, **Custom Query Parameters** accept custom fields with the normal operators (e.g. `custom_3[gt]`), and **Expand** accepts item-type custom fields and child fields. Field descriptions and the README were updated accordingly.
- **Full API coverage.** The node now offers every one of the 314 operations in Rentman's OpenAPI spec v1.16.0 and every writable field, except three that have no effect: Task → Public (see Removed), Crew Availability → Last Updated / Last Updater and Stock Movement → API Client, which Rentman fills in itself on every save.
- **Create** for the records Rentman only creates under a parent, which the node could not create at all before: Contact Person (under a contact), Appointment Crew (appointment), Cost, Subproject, Project Function and Project Function Group (project), Payment (invoice), Project Request Equipment (project request) and Stock Movement (equipment).
- **Time Registration → Create For Leave Request** (`POST /leaverequest/{id}/timeregistration`) adds the hours of a leave request. Rentman can only approve or reject a leave request that has hours; without them it answers HTTP 500.
- **Get For Parent** on 35 more resources (Task already had it): lists a parent's records through Rentman's sub-collection endpoints (75 new endpoints, 89 with Task's, e.g. the crew of a project, the files of a contact, the payments of an invoice). It takes Return All, Limit, Offset, Filters and Custom Query Parameters like Get Collection.
- Missing writable fields: Contact (46, e.g. invoice address, house numbers, districts, discounts, bank details, default and admin contact person, folder), Equipment (24, e.g. dimensions, weights, power, shop texts, archive, debit ledger), Project Request (26, e.g. contact and location details, usage period, in/out, price), Project Request Equipment (10), Cost (9), Crew Availability (recurrence), Time Registration (duration, travel time, correction, lunch; crew member and leave type on update), Appointment (color, location, public, plannable) and Leave Request (reviewer, reviewed on).
- **Custom Fields** (JSON, e.g. `{"custom_1": "text"}`) on every create and update whose API schema has custom fields.
- Field descriptions now state the rules Rentman applies without an error, found in the live run: a project number must be digits only (otherwise Rentman assigns the next one); a time registration needs a leave type (HTTP 500 otherwise); Correction Duration is kept only for correction leave types; a task's Time Budget (seconds) is reset with Assignment Type Creator Only; company contacts lose First Name, Surname Prefix and Last Name, private contacts lose Name; Can Edit Content During Planning is kept only for sets, Strict Container Content not at all; Crew Availability keeps only the date of Recurrence End Date; temporary equipment is hidden from every read until Temporary is switched off again.

### Removed (breaking)
- **Crew → Get Collection → Filters → External**. Rentman removed the `external` field from `/crew` in API v1.14.0, so the filter no longer has any effect. Workflows that set it should drop it.
- **Project → Create**: Color, Conditions, Customer, Project Type, Remark and Status. Rentman rejects every one of them on create ("You are not permitted to set the following field" / "not recognised"), so any Create that used them failed. Only Name, Custom Reference and the new Number field remain. This also answers whether a `/projectstatuses` path can be set on create: it cannot.
- **Task → Create/Update → Public**. Rentman's validator rejects every value for `public`: its schema requires a string whose value is one of the integers 0 or 1, which nothing can satisfy (checked with true/false, 0/1 and "0"/"1" directly against the API).
- **Time Registration → Update → Status**. Rentman answers "You are not permitted to set the following field: status".
- **Appointment Crew → Update → Remark** (not a field of appointment crew).
- **Contact Person → Update → Remark** (not a field of contact person in the API spec).

### Changed (breaking)
These change what a saved workflow does or sends; check workflows that use them after upgrading.
- **Time Registration → Break Duration** is in seconds, not minutes: Rentman stores seconds (a 30-minute break is 1800). The field is now labelled "(Seconds)" and the value is sent unchanged, so workflows that entered minutes must multiply by 60. The new Duration, Travel Time and Correction Duration fields are in seconds too.
- **Option values Rentman rejects were replaced.** n8n does not flag a saved value that is no longer offered, so workflows that use one keep failing until the value is changed:
  - Equipment → Type (Create, Update, Filters): Normal / Consumable → Item, Set or Case.
  - Time Registration → Filters → Status: Open (`open`, HTTP 400 "Unknown enum value") → Pending (`pending`).
  - Contact → Filters → Type: Other (HTTP 400) is gone; Rentman only knows Company and Private.
  - Crew Availability → Status: `Y` → Available (`B`), Not Available (`N`) or Unknown (`O`), as the API defines them.
- **Project Request → Create** needs Plan Period Start and End. They are optional entries in Additional Fields (so 26.5.0 workflows stay valid); without them Rentman rejects the request ("missing required properties").

### Fixed
Found by running every operation live in n8n against the real Rentman API:
- **Vehicle → Create / Create For Stock Location failed with HTTP 500** unless Cost Rate was set: Rentman requires a cost rate. The field's description now says so.
- **Dates on every create/update were rejected.** n8n's date picker produces `2027-03-01T09:00:00`, Rentman only accepts date-times with an offset and answered HTTP 400. All date fields in request bodies now get the offset of the workflow's timezone (`2027-03-01T09:00:00+01:00`); values that already carry an offset are sent unchanged. This broke Appointment, Time Registration, Crew Availability, Project Request, Leave Mutation, Serial Number, Task, Vehicle, Payment and Stock Movement writes.
- **Create/Update with no optional field filled in** sent no body, which Rentman rejects ("Unknown error parsing request body"). An empty JSON object is sent now.
- **Return All stopped with HTTP 400 on page 2** whenever Sort, Limit or Offset was in the first request: n8n re-appended them to Rentman's `next_page_url`, and Rentman does not allow them next to a cursor. Follow-up pages now use `next_page_url` as is (it already carries every filter). Shared by all 36 collection operations.
- **Boolean filters were inverted**: Rentman reads `true` as false. Crew → Active and Equipment → In Archive / In Planner now send `1`/`0`.
- **Six filters were rejected with "Unknown property"** and are now sent under Rentman's field names: Invoice Line → Invoice (`item`), Project Crew → Project Function (`function`), Project Equipment → Project Equipment Group (`equipment_group`), Project Function → Project Function Group (`group`), Project Request Equipment → Project Request (`project_request`), Sub Rental Equipment → Sub Rental Group (`subrental_group`).
- **Crew Availability → Create** posted to `/crewavailability`, which Rentman does not allow (403). It now posts to `/crew/{id}/crewavailability`; Crew Member accepts a path or an ID.
- **Fields Rentman requires but the node could not send** were added: Appointment Crew → Update (Crew), Equipment Sets Content → Update (Equipment), Stock Movement → Update (Date), Project Request → Create (Plan Period Start/End) and Task / Task Status → Update (Color). Their descriptions, and those of Crew Availability → Update (Start, End), Payment → Update (Payment Date), Supplier → Update (Contact), Task Assignment → Update (Crew), Equipment Sets Content → Create (Equipment) and Vehicle → Create (Cost Rate), say that Rentman requires them. They sit in Update Fields / Additional Fields, so nothing is sent unless you set it (Color in particular is not reset). Vehicle → Create without a Cost Rate now stops with a clear node error instead of Rentman's bare HTTP 500. Leave Request → Create needs an Approval Status, otherwise Rentman fails with HTTP 500 (default Pending; Canceled was added).
- **Wrong body keys**: Contact → Country (Visit) sent `visit_country` (now `country`); Contact Person → Last Name / Mobile sent `surname` / `mobile` (now `lastname` / `mobilephone`), and Contact Person got the address fields; Leave Mutation, Payment and Stock Movement send Description instead of an unknown `remark`; Payment → Date is `moment`; Stock Movement → Quantity is `amount`; Project Request → Customer is `linked_contact`; Project Request Equipment → Remark is `external_remark`.
- **Purchase Order → Get Files, Get File Folders, Get Invoice Lines, Get Order Costs, Get Global Costs** offered the purchase order filters Approval Status and Supplier, and **Supplier → Get Files, Get File Folders** the supplier filters Contact and Equipment. Rentman rejects them on these lists with HTTP 400 ("Unknown property"), so these operations now only offer the filters that apply.
- **Custom Query Parameters**: the blank-row fix from 26.5.0 only covered resources that used the shared helper. 32 resources (all lookup resources such as Rate, Project Crew or Status, the equipment sub-resources Accessory, Actual Content, Equipment Assigned Serial, Equipment Sets Content, Repair and Serial Number, and File, File Folder and Folder) had their own copy of the field and still sent a malformed `&=` for an empty row, which Rentman rejects with HTTP 400. They now all use the shared, sanitized `customQueryParamsField`.

### Upgrading from 26.5.0
- Workflows saved with 26.5.0 keep working: every parameter set of every 26.5.0 operation passes n8n's parameter validator on this version, so no workflow stops with "The workflow has issues", and every value it sets is kept under the same name (412/412, `test/e2e/upgrade-check.js`). Fields Rentman requires stay in **Update Fields** / **Additional Fields**, where 26.5.0 had them, instead of becoming new required top-level parameters. The only new value sent by default is Leave Request → Create → Approval Status = Pending.
- Check workflows that use anything listed under **Removed (breaking)** or **Changed (breaking)**.

### Testing
- New live harness (`test/e2e/run-live.sh`): runs every operation inside n8n 2.40.7 against the real Rentman API. Reads use real records and check that Get returns the record and that every filter, Fields, Sort, Expand and Custom Query Parameter is accepted and still returns the record; Return All is compared page by page with the API; writes create "n8n-e2e TEST" records, update every field, read the record back to see what Rentman stored, and delete everything that can be deleted. Final run on this build: reads 429/430 (including every value of every choice filter), Return All 7/7, writes 131/134; the rest is Rentman-side (Task Status needs a permission the token user lacks; Crew ignores Fields together with Expand). The harness fails a case whose parameters n8n would drop on load, so every field it sets really reaches Rentman.
- New `test/e2e` harness runs every resource and operation (now 255 operations, each with only required and with all optional fields) inside a real n8n 2.40.7 instance against an HTTPS mock of `api.rentman.net`, checks method, path, auth, every query/body field, the `{}` body of writes without optional fields and the UTC offset of dates, runs n8n's parameter validator on every parameter set, and checks that Return All follows `next_page_url` across pages. The mock accepts every request, so this checks what the node sends, not whether Rentman accepts it; the live run below covers that. Result: 510/510 cases pass, 510/510 parameter sets without validator issues. It found the Custom Query Parameters bug above.
- Unit tests (`npm test`) for the request hooks: UTC offset of dates (including DST switches), the `{}` body of writes without fields, the Cost Rate check and Return All following `next_page_url`.

### Notes
- API v1.15.0 moves `planperiod_start`, `planperiod_end`, `usageperiod_start`, `usageperiod_end`, `is_delayed` and `duration` from **Project Equipment Group** to **Project Equipment**. Both endpoints return them until Q4 2026, after that only Project Equipment does. Both resources are read-only in this node, so the fields show up automatically; workflows that read them from Project Equipment Group should switch to Project Equipment.
- API v1.15.0 no longer allows writing a warehouse status to a subproject's `status`. This node does not write subproject statuses.
- The existing **Status** resource (`/statuses`) is kept for backwards compatibility.
- `created`/`modified` nullability corrections (v1.13.0, v1.14.0) only affect response schemas; no node change needed.

## [26.5.0-1.13.0] – 2026-06-02

Tracks Rentman API **v1.13.0**.

### Added
- **Expand** field on every read operation (Get, Get Collection, and all read sub-resource operations) across every resource. Maps to the new `expand` query parameter introduced in Rentman API v1.13.0: inline linked resources in the response instead of returning a path string. Accepts a comma-separated list of linkable field names and supports dot notation for nested expansion up to 3 levels (e.g. `equipment,equipment.creator`). Only `item`/`link` fields are expandable. Implemented as a single global field scoped by operation, so it appears wherever the node issues a GET and is hidden on Create/Update/Delete.

### Fixed
- **Custom Query Parameters**: a blank parameter row (key left empty) previously serialized to a malformed `&=` in the query string, which the Rentman API rejects with HTTP 400 — causing every request from that node to fail until the empty row was removed. Blank-key parameters are now stripped from the request via a `preSend` sanitizer (`stripBlankQueryKeys` in `descriptions/shared.ts`), so an empty row is a harmless no-op. Pre-existing since the Custom Query Parameters field was introduced (26.1.x); unrelated to the v1.13.0 API update.

### Notes
- v1.13.0 also corrected the OpenAPI spec to declare `created`/`modified` as non-nullable on the File, Subproject, and Task **response** schemas (previously `string | null`). These are read-only response fields; the node does not model response schemas, so no change was required.
- Verified the full OpenAPI diff (v1.12.0 → v1.13.0): no new endpoints, methods, schemas, request-body fields, required fields, or enum changes beyond the above.

## [26.4.2-1.12.0] – 2026-05-28

### Fixed
- **Critical**: workflows could not execute on n8n — every Rentman operation failed with `The workflow has issues and cannot be executed for that reason. Please fix them first.`, regardless of which resource or operation was selected. The cause was a `required: true` declaration on the `equipment` field inside the Equipment Sets Content **Additional Fields / Update Fields** collection (`nodes/Rentman/descriptions/EquipmentExtendedDescription.ts`). n8n's parameter validator walks `required: true` fields across the whole node without consulting the parent collection's `displayOptions`, so the empty value tripped validation for every Rentman node, even on read-only operations like `Contact → Get Collection`. The bug was introduced in **26.3.0-1.11.0** (Equipment Sets Content CRUD) and inherited by 26.4.0 and 26.4.1.
- Diagnosed by running n8n's own validator (`NodeHelpers.getNodeParametersIssues`) against an installed workflow node. The unpatched output was `{ parameters: { equipment: ['Parameter "Equipment (Path)" is required.'] } }` for every parameter set; the patched output is empty/legitimate for all operations.

### Removed
- Unpublished broken releases **26.4.0-1.12.0** and **26.4.1-1.12.0** from npm. They were affected by the same regression.

### Notes
- 26.4.1's peer-dependency revert (`n8n-workflow` back to `"*"`) is still included here — it was correct in spirit, just not the actual cause of the execution failure.

**Anyone on 26.3.0 through 26.4.1 should upgrade to this version.**

## [26.4.0-1.12.0] – 2026-05-26 [withdrawn]

> **Withdrawn 2026-05-28.** Affected by the regression fixed in 26.4.2-1.12.0 (every operation failed with "workflow has issues"). The features below are still in 26.4.2-1.12.0.

Tracks Rentman API **v1.12.0**.

### Added — new resources

- **Task** (`/tasks`) — full CRUD plus *Get For Parent* / *Create For Parent* for the 14 parent resources that link to tasks (Contact, Contact Person, Contract, Crew, Equipment, Invoice, Project, Purchase Order, Quote, Repair, Serial Number, Sub Rental, Supplier, Vehicle), plus *Get/Create Subtask*, *Get/Create Task Assignment*, *Get Files*, *Get File Folders*.
- **Task Status** (`/taskstatuses`) — full CRUD.
- **Subtask** (`/subtasks`) — Get, Get Collection, Update, Delete. (Create via Task → *Create Subtask*.)
- **Task Assignment** (`/taskassignments`) — Get, Get Collection, Update, Delete. (Create via Task → *Create Task Assignment*.)
- **Purchase Order** (`/purchaseorders`) — read-only, plus *Get Files*, *Get File Folders*, *Get Invoice Lines*, *Get Order Costs*, *Get Global Costs*.
- **Purchase Order Cost** (`/purchaseordercosts`) — read-only.
- **Purchase Order Global Cost** (`/purchaseorderglobalcosts`) — read-only.
- **Extra Input Field** (`/extrainputfields`) — read-only access to custom field configurations.

### Added — new write operations on existing resources

- **Equipment**: new **Update** operation (`PUT /equipment/{id}`).
- **Folder**: new **Create** and **Update** operations (`POST /folders`, `PUT /folders/{id}`).

### Changed — breaking field type corrections (boolean → string enum)

Multiple fields had their `boolean` type corrected to a string enum in the API. The node now sends the correct enum values; if you were sending booleans for any of these in 26.3.x, those calls will no longer be valid:

| Resource | Field | New enum values |
|---|---|---|
| Equipment | `is_physical` | `Physical equipment` / `Virtual package` |
| Equipment | `rental_sales` | `Rental` / `Sale` |
| Equipment | `stock_management` | `Track stock` / `Exclude from stock tracking` |
| Equipment Sets Content | `is_fixed` | `Available outside this combination` / `Reserved from stock` |
| Equipment Sets Content | `is_physically_connected` | `Will be removed when emptying combinations` / `Will remain in the combination when emptying combinations` |
| Vehicle | `multiple` | `plannable_once` / `plannable_multi` |

### Notes on hidden / undocumented changes

A diff of the OpenAPI specs (v1.11.0 → v1.12.0) surfaced a few items not in Rentman's published changelog:

- **Task** response includes a `tags` field (generated, hidden imports).
- ProjectFunction `*_schedule_is_start` fields use enum values `Start time` / `End time` (the changelog says `is_start` / `is_end`).
- File / FileFolder `itemtype` is now a string enum, but Rentman's changelog only described the type change (string ↔ integer) without listing the new enum values.
- Several response descriptions on Contract / Invoice / Quote schemas were tweaked ("Not visible in collection responses" → "Not visible in collection responses unless explicitly requested"). No behavioural impact.

### Notes on auto-surfaced fields

These are returned automatically when fetched — no node changes were required:

- **Project / Subproject**: `estimated_cost`, `planned_cost`, `actual_cost` (generated, request explicitly via the *Fields* filter).
- **File / FileFolder / InvoiceLine / Task**: `parent_api_path` (generated).

## [26.3.0-1.11.0] – 2026-05-07

Tracks Rentman API **v1.10.0** + **v1.11.0**. Catches up on write operations missed in 26.2.x.

### Added
- **Equipment**: new **Create** operation (`POST /equipment`).
- **Accessory**: now full CRUD — added **Create** (via `POST /equipment/{id}/accessories`), **Update** (`PUT /accessories/{id}`), **Delete**.
- **Equipment Sets Content**: now full CRUD — added **Create** (via `POST /equipment/{id}/equipmentsetscontent`), **Update**, **Delete**.
- **Serial Number**: now full CRUD — added **Create** (via `POST /equipment/{id}/serialnumbers`), **Update**, **Delete**.
- **Vehicle**: now full CRUD — added **Create** (`POST /vehicles`), **Create For Stock Location** (`POST /stocklocations/{id}/vehicles`), **Update**, **Delete**.

### Notes
- Rentman's published changelog lists `external` on contacts/contactpersons and `use_distance_from_location` / `use_travel_time_from_location` on projects. The OpenAPI spec instead places these fields on **Crew** and **Project Function** respectively, which is what this node follows.

## [26.2.1-1.11.0] – 2026-05-07

### Documentation
- Added this `CHANGELOG.md` file (also published as [GitHub releases](https://github.com/huelsevoort/n8n-nodes-rentman/releases)).
- README now lists the new Alternative and Supplier resources and links to the changelog.

## [26.2.0-1.11.0] – 2026-05-07

Tracks Rentman API **v1.11.0**.

### Added
- **Alternative** resource (`/alternatives`, `/equipment/{id}/alternatives`) — full CRUD plus *Get For Equipment* for retrieving alternatives linked to a specific equipment item.
- **Supplier** resource (`/suppliers`, `/equipment/{id}/suppliers`) — full CRUD plus *Get For Equipment*, *Get Files*, and *Get File Folders* sub-endpoints for the supplier ↔ equipment link.
- New **External** filter on the Crew resource for filtering freelance crew members.
- New response fields are surfaced automatically:
  - Crew: `external`
  - Project Function: `use_travel_time_from_location`, `use_distance_from_location`

## [26.1.11-1.9.0] – 2026-04-17

### Security
- Resolve lodash security vulnerabilities by bumping `n8n-workflow` to `2.17.0`, which transitively pulls in `lodash@4.18.1`:
  - [GHSA-r5fr-rjxr-66jc](https://github.com/advisories/GHSA-r5fr-rjxr-66jc) — Code Injection via `_.template` import key names.
  - [GHSA-f23m-r3pf-42rh](https://github.com/advisories/GHSA-f23m-r3pf-42rh) — Prototype Pollution via array path bypass in `_.unset` and `_.omit`.

## [26.1.10-1.9.0] – 2026-04-17

### Changed
- Use `NodeConnectionTypes.Main` for `inputs` / `outputs` instead of bare `'main'` string literals (n8n verification feedback, MEDIUM).
- Tighten the `n8n-workflow` peer dependency to `^2.13.1`.

### Added
- `icon: file:rentman.svg` on the Rentman API credential and a parallel gulp task that copies the SVG into `dist/credentials/` (n8n verification feedback, LOW).

### Build
- Updated `gulpfile.js` to copy icons in parallel for both nodes and credentials.
- Disabled outdated `n8n-nodes-base/node-class-description-inputs-wrong-regular-node` and `…-outputs-wrong` lint rules that conflict with the verification team's guidance.

## [26.1.9-1.9.0] – 2026-04-17

### Changed
- Republish following the n8n verification submission — no functional changes vs. 26.1.8-1.9.0; ensures provenance metadata is correct.

## [26.1.8-1.9.0] – 2026-04-17

Tracks Rentman API **v1.9.0**.

### Added
- **Custom Query Parameters** field on every *Get Collection* operation across all 53 resources, supporting field-value filters and relational operators (`field[gt]`, `field[lt]`, etc.).
- A consistent set of standard filters on every collection endpoint:
  - `Created After`, `Modified After`, `Modified Before`
  - `Fields` selector
  - `ID Greater Than` (for incremental sync)
  - `Sort` with `+`/`-` direction prefix
- New **Repair** status filter (`in-progress`, `completed`, `unrepairable`).
- New **Stock Movement** type enum values added in 1.9.0 are surfaced automatically.

### Changed
- Updated to Rentman API v1.9.0 (from v1.8.1).
- Invoice Line description now reflects the v1.9.0 wording.

## [26.1.7-1.8.1] – 2026-04-17

### Fixed
- npm publish republish to recover from a failed publish run.

## [26.1.6-1.8.1] – 2026-04-17

### Changed
- **License**: relicensed from Apache-2.0 to **MIT** to align with n8n community-node verification requirements. ([#license](LICENSE))

### Security
- Override `lodash` to `^4.18.1` to clear the open lodash Dependabot alerts.

### Added
- Author email in `package.json` so the n8n verification pipeline can resolve the author.
- `npm publish --provenance` in the publish workflow.

## [26.1.1-1.8.1] – 2026-03-29

### Added
- CalVer versioning scheme `YY.Major.Minor-RentmanAPIVersion`.
- *Get Collection* operations across all resources alongside *Get* by ID.
- GitHub Actions workflow to publish to npm on tag.

### Changed
- Aligned package metadata and README with Rentman branding.

[26.6.0-1.16.0]: https://github.com/huelsevoort/n8n-nodes-rentman/releases/tag/v26.6.0-1.16.0
[26.5.0-1.13.0]: https://github.com/huelsevoort/n8n-nodes-rentman/releases/tag/v26.5.0-1.13.0
[26.4.2-1.12.0]: https://github.com/huelsevoort/n8n-nodes-rentman/releases/tag/v26.4.2-1.12.0
[26.3.0-1.11.0]: https://github.com/huelsevoort/n8n-nodes-rentman/releases/tag/v26.3.0-1.11.0
[26.2.1-1.11.0]: https://github.com/huelsevoort/n8n-nodes-rentman/releases/tag/v26.2.1-1.11.0
[26.2.0-1.11.0]: https://github.com/huelsevoort/n8n-nodes-rentman/releases/tag/v26.2.0-1.11.0
[26.1.11-1.9.0]: https://github.com/huelsevoort/n8n-nodes-rentman/releases/tag/v26.1.11-1.9.0
[26.1.10-1.9.0]: https://github.com/huelsevoort/n8n-nodes-rentman/releases/tag/v26.1.10-1.9.0
[26.1.9-1.9.0]: https://github.com/huelsevoort/n8n-nodes-rentman/releases/tag/v26.1.9-1.9.0
[26.1.8-1.9.0]: https://github.com/huelsevoort/n8n-nodes-rentman/releases/tag/v26.1.8-1.9.0
[26.1.7-1.8.1]: https://github.com/huelsevoort/n8n-nodes-rentman/releases/tag/v26.1.7-1.8.1
[26.1.6-1.8.1]: https://github.com/huelsevoort/n8n-nodes-rentman/releases/tag/v26.1.6-1.8.1
[26.1.1-1.8.1]: https://github.com/huelsevoort/n8n-nodes-rentman/releases/tag/v26.1.1-1.8.1
