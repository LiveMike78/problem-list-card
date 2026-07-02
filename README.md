# Problem List Card

A custom [Home Assistant](https://www.home-assistant.io/) Lovelace card that automatically finds "problem" entities and displays them as colour-coded severity blocks — designed so you can spot an active problem at a glance.

By default it looks for any entity matching `binary_sensor.*_problem`, treats `on` as "problem active", and hides everything else so the card stays completely blank when there's nothing to report.

![example](docs/example.png)

## Features

- **Auto-discovery** of matching entities via a configurable regex pattern, with explicit include/exclude lists for exceptions.
- **Severity categories** (`critical`, `major`, `minor`, `warning`, `information`, `none`) derived from a `priority` attribute, with fully configurable colours.
- **Blank when clear** — by default, entities in the "off" (no problem) state are hidden, and the whole card collapses to nothing when there are no active problems. An optional "all clear" message is available if you'd rather show something.
- **Optional extras**, all off by default unless noted: sort by severity, group by category (with counts), tap-to-more-info, and time-since-triggered.
- Toggle the icon, name, and state independently.

## Installation

### HACS (recommended)

1. In HACS, go to **Frontend** → the **⋮** menu → **Custom repositories**.
2. Add `https://github.com/LiveMike78/problem-list-card` as category **Dashboard**.
3. Install "Problem List Card" and add the resource when prompted (HACS does this automatically).

### Manual

1. Download `problem-list-card.js` from this repo.
2. Copy it into `<config>/www/problem-list-card.js`.
3. Add it as a dashboard resource: **Settings → Dashboards → ⋮ → Resources → Add Resource**
   - URL: `/local/problem-list-card.js`
   - Type: JavaScript Module

## Basic usage

```yaml
type: custom:problem-list-card
```

That's it — with no configuration at all, it will find every `binary_sensor.*_problem` entity, hide the ones that are `off`, and render the rest as red/orange/yellow/blue/green blocks depending on priority.

## How severity is determined

Category is decided by the entity's `priority` attribute:

| `priority` attribute | Category      | Default colour |
|-----------------------|--------------|-----------------|
| *(missing)* or `0`    | `none`        | Orange (`#ff9800`) |
| `1`                   | `critical`    | Red (`#f44336`) |
| `2`                   | `major`       | Orange (`#ff9800`) |
| `3`                   | `minor`       | Yellow (`#ffeb3b`) |
| `4`                   | `warning`     | Blue (`#2196f3`) |
| `5`                   | `information` | Green (`#4caf50`) |

This mapping is fully overridable with `priority_map` if your alerting integration uses a different numeric scale.

## Configuration options

| Name | Type | Default | Description |
|---|---|---|---|
| `title` | string | *(none)* | Optional card title/header. |
| `entity_pattern` | string (regex) | `binary_sensor\..*_problem` | Regular expression tested against every entity ID to find candidates. |
| `include_entities` | list | `[]` | Entity IDs to always include, even if they don't match `entity_pattern`. |
| `exclude_entities` | list | `[]` | Entity IDs to always exclude, even if they match `entity_pattern`. |
| `hide_ok` | boolean | `true` | Hide entities that are in the `off` state (no problem). Set `false` to always show every matched entity. |
| `show_icon` | boolean | `true` | Show each entity's icon. |
| `show_name` | boolean | `true` | Show each entity's friendly name. |
| `show_state` | boolean | `false` | Show each entity's current state text. |
| `sort_by_severity` | boolean | `false` | Sort rows so the most severe category appears first (critical → none). |
| `group_by_category` | boolean | `false` | Group rows under a header per category instead of one flat list. |
| `show_counts` | boolean | `false` | When `group_by_category` is on, show a count next to each group header. |
| `show_all_clear_message` | boolean | `false` | If true, show a message instead of collapsing the card when there are no active problems. |
| `all_clear_message` | string | `"No problems"` | The message shown when `show_all_clear_message` is true and there are no active problems. |
| `tap_action` | string | `"none"` | Set to `"more-info"` to open an entity's more-info dialog when its row is tapped. |
| `show_time_since` | boolean | `false` | Show elapsed time since the entity's state last changed (e.g. `14m`, `3h`, `2d`). |
| `colors` | map | see above | Override background colours per category, e.g. `critical: "#ff0000"`. |
| `priority_map` | map | see above | Override which `priority` attribute value maps to which category. |

Text colour (black or white) is chosen automatically per row for readability against your configured background colour — no need to set this yourself.

## Examples

See [`examples/example-dashboard.yaml`](examples/example-dashboard.yaml) for a full set of copy-pasteable examples, including:

- Minimal / default configuration
- Grouped-by-category with counts, sorted by severity
- Custom colours and priority mapping
- Everything switched on (icon, name, state, time-since, tap-to-more-info, all-clear message)
- Using `include_entities`/`exclude_entities` to fine-tune which sensors appear

## Generating problem entities

This card just displays whatever matches the pattern — how you generate the underlying `binary_sensor.*_problem` entities (and their `priority` attribute) is up to you. A [template binary sensor](https://www.home-assistant.io/integrations/binary_sensor.template/) or a Node-RED/n8n flow that publishes to MQTT discovery both work well; the sensor just needs:

- `state`: `on` for an active problem, `off` for no problem
- `attributes.priority`: an integer `0`–`5` (or missing, treated as `0`/`none`)

## Roadmap / possible future improvements

- Visual (GUI) card editor — currently YAML-only.
- Optional flashing/pulsing style for `critical` rows.
- Long-press support in addition to tap.

Contributions and issues welcome.

## License

MIT — see [LICENSE](LICENSE).
