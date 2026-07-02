# Changelog

## 1.0.0 — Initial release

- Auto-discovery of entities via configurable regex pattern (`entity_pattern`), plus `include_entities` / `exclude_entities`.
- Severity categories (`critical`, `major`, `minor`, `warning`, `information`, `none`) derived from a `priority` attribute, with configurable `colors` and `priority_map`.
- `hide_ok` to hide entities with no active problem; card collapses entirely when there's nothing to show.
- Optional `show_all_clear_message` / `all_clear_message` for a visible "no problems" state.
- Optional `sort_by_severity` and `group_by_category` (+ `show_counts`).
- Optional `tap_action: more-info` and `show_time_since`.
- Independent toggles for `show_icon`, `show_name`, `show_state`.
- Automatic black/white text contrast per row based on background colour.
