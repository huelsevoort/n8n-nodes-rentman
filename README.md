<p align="center">
  <img src="https://raw.githubusercontent.com/huelsevoort/n8n-nodes-rentman/main/nodes/Rentman/rentman.svg" width="80" alt="Rentman" />
</p>

# n8n-nodes-rentman

[![npm version](https://img.shields.io/npm/v/n8n-nodes-rentman.svg)](https://www.npmjs.com/package/n8n-nodes-rentman)
[![npm downloads](https://img.shields.io/npm/dm/n8n-nodes-rentman)](https://www.npmjs.com/package/n8n-nodes-rentman)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![GitHub last commit](https://img.shields.io/github/last-commit/huelsevoort/n8n-nodes-rentman)](https://github.com/huelsevoort/n8n-nodes-rentman/commits/main)
[![GitHub issues](https://img.shields.io/github/issues/huelsevoort/n8n-nodes-rentman)](https://github.com/huelsevoort/n8n-nodes-rentman/issues)

Community node for [n8n](https://n8n.io) that integrates with the [Rentman API](https://api.rentman.net) — the rental management software for AV, event, and crewing companies.

> **Disclaimer:** This is an independent community integration and is not officially affiliated with or endorsed by Rentman.

---

## Versioning

This package uses the scheme **`YY.Major.Minor-RentmanAPIVersion`**, inspired by calendar versioning:

| Segment | Meaning | Example |
|---|---|---|
| `YY` | Year of release | `26` = 2026 |
| `Major` | Breaking changes | `1` |
| `Minor` | New features / fixes | `1` |
| `RentmanAPIVersion` | Rentman OpenAPI spec version this node targets | `1.8.1` |

**Example:** `26.1.1-1.8.1` — released in 2026, first major version, first minor update, built against Rentman API v1.8.1.

When Rentman releases a new API version, the `RentmanAPIVersion` segment is bumped. When the node itself gains new features or fixes without an API change, only `YY.Major.Minor` changes.

---

## Prerequisites

- n8n ≥ 1.0.0
- A Rentman account with API access
- A Rentman API token (JWT) — generated under **Configuration → Integrations**

---

## Installation

**Via n8n UI (recommended)**
1. Go to **Settings → Community Nodes → Install**
2. Enter `n8n-nodes-rentman` and confirm

**Self-hosted / manual**
```bash
npm install n8n-nodes-rentman
```

---

## Authentication

1. In Rentman: **Configuration → Integrations → Generate API token**
2. In n8n: add a **Rentman API** credential and paste the token
3. Click **Test credential** to verify

> Only the most recently generated token is valid. Generating a new one invalidates the previous one.

---

## Supported Resources

71 resources covering the full Rentman API v1.22.1: every one of its 367 operations, and every writable field except four that have no effect: Task Public and Received Note Classified (Rentman rejects every value), Crew Availability Last Updated/Last Updater and Stock Movement API Client (Rentman sets them itself). Resources marked **✏️** support write operations. **Get For Parent** lists the records of a parent through Rentman's sub-collection endpoints (e.g. the crew of a project or the payments of an invoice).

| Category | Resource | Operations |
|---|---|---|
| **Contacts** | Contact ✏️ | Create, Delete, Get, Get Many, Update |
| | Contact Person ✏️ | Create, Delete, Get, Get Many, Get For Parent, Update |
| **Projects** | Project ✏️ | Add Function From Default, Cancel, Create, Create From Template, Get, Get Many, Reserve Equipment, Set Client, Set Location, Set Status, Set Type, Update |
| | Subproject ✏️ | Cancel, Create, Get, Get Many, Get For Parent, Put In Planning, Set In Financial, Set Location, Set Status, Take Out Of Planning, Update |
| | Contract | Get, Get Many, Get For Parent |
| | Quote | Get, Get Many, Get For Parent |
| | Project Crew | Get, Get Many, Get For Parent |
| | Project Equipment ✏️ | Add To Combination, Change Times, Delete, Get, Get Many, Get For Parent, Update |
| | Project Equipment Group ✏️ | Add Equipment, Create, Delete, Get, Get Many, Get For Parent, Update |
| | Project Function ✏️ | Change Times, Create, Get, Get Many, Get For Parent, Update |
| | Project Function Group ✏️ | Create, Get, Get Many, Get For Parent |
| | Project Request ✏️ | Create, Delete, Get, Get Many, Update |
| | Project Time ✏️ | Create, Delete, Get, Get Connected Items, Get Many, Get For Parent |
| | Default Function | Get, Get Many |
| | Project Request Equipment ✏️ | Create, Delete, Get, Get Many, Get For Parent, Update |
| | Project Type | Get, Get Many |
| | Project Vehicle | Get, Get Many, Get For Parent |
| **Crew & HR** | Crew | Get, Get Many |
| | Crew Availability ✏️ | Create, Delete, Get, Get Many, Get For Parent, Update |
| | Crew Rate ✏️ | Add Custom Rate, Create, Delete, Get, Get Many, Get For Parent, Set Default Rate |
| | Appointment ✏️ | Create, Delete, Get, Get Many, Get For Parent, Update |
| | Appointment Crew ✏️ | Create, Delete, Get, Get Many, Get For Parent, Update |
| | Invitation | Get, Get Many, Get For Parent |
| | Leave Mutation ✏️ | Create, Get, Get Many |
| | Leave Request ✏️ | Create, Get, Get Many, Update |
| | Leave Type | Get, Get Many |
| | Time Registration ✏️ | Create, Create For Leave Request, Delete, Get, Get Many, Get For Parent, Update |
| | Time Registration Activity | Get, Get Many, Get For Parent |
| **Equipment & Stock** | Equipment ✏️ | Create, Get, Get Availability, Get Many, Update |
| | Accessory ✏️ | Create, Delete, Get, Get Many, Get For Parent, Update |
| | Actual Content | Get, Get Many, Get For Parent |
| | Alternative ✏️ | Create, Delete, Get, Get Many, Get For Equipment, Update |
| | Equipment Assigned Serial | Get, Get Many, Get For Parent |
| | Equipment Sets Content ✏️ | Create, Delete, Get, Get Many, Get For Parent, Update |
| | Repair | Get, Get Many, Get For Parent |
| | Serial Number ✏️ | Create, Delete, Get, Get Many, Get For Parent, Update |
| | Stock Location | Get, Get Many |
| | Stock Movement ✏️ | Create, Delete, Get, Get Many, Get For Parent, Update |
| | Supplier ✏️ | Create, Delete, Get, Get Many, Get File Folders, Get Files, Get For Equipment, Update |
| **Financial** | Invoice | Get, Get Many |
| | Invoice Line | Get, Get Many, Get For Parent |
| | Payment ✏️ | Create, Get, Get Many, Get For Parent, Update |
| | Cost ✏️ | Create, Delete, Get, Get Many, Get For Parent, Update |
| | Purchase Order | Get, Get Many, Get File Folders, Get Files, Get Global Costs, Get Invoice Lines, Get Order Costs |
| | Purchase Order Cost | Get, Get Many |
| | Purchase Order Global Cost | Get, Get Many |
| **Sub-Rentals** | Sub Rental | Get, Get Many |
| | Sub Rental Equipment | Get, Get Many, Get For Parent |
| | Sub Rental Equipment Group | Get, Get Many, Get For Parent |
| **Files & Folders** | File | Get, Get Many, Get For Parent |
| | File Folder | Get, Get Many, Get For Parent |
| | Folder ✏️ | Create, Get, Get Many, Update |
| **Rates & Pricing** | Factor | Get, Get Many, Get For Parent |
| | Factor Group | Get, Get Many |
| | Rate ✏️ | Archive, Create, Get, Get Many, Unarchive, Update |
| | Rate Factor | Get, Get Many, Get For Parent |
| | Tax Class | Get, Get Many |
| | Tax Schema | Get, Get Many |
| | Ledger Code | Get, Get Many |
| **Tasks** | Task ✏️ | Create, Create For Parent, Create Subtask, Create Task Assignment, Delete, Get, Get Many, Get File Folders, Get Files, Get For Parent, Get Subtasks, Get Task Assignments, Update |
| | Task Status ✏️ | Create, Delete, Get, Get Many, Update |
| | Subtask ✏️ | Delete, Get, Get Many, Update |
| | Task Assignment ✏️ | Delete, Get, Get Many, Update |
| **Misc** | Extra Input Field | Get, Get Many |
| | Received Note ✏️ | Create, Get, Get Many, Update |
| | Project Status | Get, Get Many |
| | Project Template | Get, Get Many |
| | Status | Get, Get Many |
| | Warehouse Status | Get, Get Many |
| | Vehicle ✏️ | Create, Create For Stock Location, Delete, Get, Get Many, Get For Parent, Update |
| | Workspace | Get Info |

---

## Features

All **Get Many** operations support:

| Feature | Details |
|---|---|
| **Return All** | Automatically follows `next_page_url` cursor pagination |
| **Limit** | 1–1,500 items per page (default: 50) |
| **Offset** | Skip N results for offset-based pagination |
| **Sort** | `+field` ascending / `-field` descending (e.g. `+name`, `-modified`) |
| **Filters** | Per-resource filters: name, code, status, date ranges, path references |
| **Date filters** | `Modified After/Before`, `Created After` using Rentman's relational operators |
| **Incremental sync** | `ID Greater Than` filter for efficient delta syncs |
| **Field selection** | `Fields` filter to request only specific fields (reduces payload), including custom fields as `custom_N`; with Expand, dot notation limits an expanded record (e.g. `equipment.name`) |
| **Custom field filters** | `Custom Query Parameters` accept custom fields with the normal operators (e.g. `custom_3[gt]`) |

### Expanding linked items

All **read** operations (Get, Get Many, and read sub-resource operations) expose an **Expand** field. By default a field that references another resource returns a path string (e.g. `"/equipment/12"`); pass one or more field names to `Expand` to inline the full linked object instead. Accepts a comma-separated list and supports dot notation for nested expansion up to 3 levels.

```
Expand: equipment,equipment.creator
```

Item, link and child fields can be expanded, as can custom fields of an item type (`custom_N`). Requires Rentman API v1.13.0 or newer (child and custom fields: v1.16.0).

---

## API Limits

| Limit | Value |
|---|---|
| Requests per day | 50,000 |
| Requests per second | 10 |
| Max concurrent requests | 20 |
| Max items per page | 1,500 |

---

## Upgrading

Workflows saved with 26.8.0 keep validating and keep every value they set after upgrading to 26.9.0; nothing was removed or renamed. Check the **26.9.0-1.22.1** section of [CHANGELOG.md](CHANGELOG.md).

Workflows saved with 26.7.0 keep validating and keep every value they set after upgrading to 26.8.0; nothing was removed or renamed. Check the **26.8.0-1.21.0** section of [CHANGELOG.md](CHANGELOG.md).

Workflows saved with 26.6.x keep validating and keep every value they set after upgrading to 26.7.0. The one exception is a Task whose Item Type is Container: Rentman removed that value in API v1.17.0 and rejects it, so such a task has to be linked to another item type. Check the **26.7.0-1.19.0** section of [CHANGELOG.md](CHANGELOG.md).

Workflows saved with 26.5.0 keep validating and keep every value they set after upgrading to 26.6.0. A few behaviors changed because Rentman rejected the old ones (e.g. Time Registration → Break Duration is in seconds, some option values were replaced, the Crew filter External is gone). Check the **Removed (breaking)**, **Changed (breaking)** and **Upgrading from 26.5.0** sections of [CHANGELOG.md](CHANGELOG.md) before upgrading.

---

## Development

```bash
npm ci
npm run build && npm run lint
npm test                 # unit tests of the request hooks
```

`test/e2e` runs every operation inside a real n8n instance, against a mock of the Rentman API and against a live test account, and checks that workflows saved with the previous release still run. See [test/e2e/README.md](test/e2e/README.md).

---

## Changelog

See [CHANGELOG.md](CHANGELOG.md) for a full version history, or browse the [GitHub releases](https://github.com/huelsevoort/n8n-nodes-rentman/releases).

---

## Links

- [Rentman API documentation](https://api.rentman.net)
- [Report an issue](https://github.com/huelsevoort/n8n-nodes-rentman/issues)

---

## License

[MIT](LICENSE)
