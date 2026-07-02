/**
 * Problem List Card
 * ------------------
 * A custom Lovelace card for Home Assistant that automatically finds
 * "problem" binary_sensor entities (or any entity matching a configurable
 * pattern) and displays them as colour-coded severity blocks for
 * at-a-glance monitoring.
 *
 * https://github.com/LiveMike78/problem-list-card
 */

const CARD_VERSION = "1.0.0";

const DEFAULT_COLORS = {
  critical: "#f44336",
  major: "#ff9800",
  minor: "#ffeb3b",
  warning: "#2196f3",
  information: "#4caf50",
  none: "#ff9800",
};

// priority attribute -> category
const DEFAULT_PRIORITY_MAP = {
  0: "none",
  1: "critical",
  2: "major",
  3: "minor",
  4: "warning",
  5: "information",
};

// Order used for sort_by_severity and group_by_category (most severe first)
const SEVERITY_ORDER = ["critical", "major", "minor", "warning", "information", "none"];

const CATEGORY_ICONS = {
  critical: "mdi:alert-octagon",
  major: "mdi:alert",
  minor: "mdi:alert-circle",
  warning: "mdi:information-outline",
  information: "mdi:information",
  none: "mdi:help-circle-outline",
};

const STYLE = `
  .card-content {
    padding: 8px;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .problem-row {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 8px 12px;
    border-radius: 8px;
    background-color: var(--row-color);
    color: var(--row-text-color, #fff);
  }
  .problem-row.tappable {
    cursor: pointer;
  }
  .problem-row.tappable:active {
    opacity: 0.8;
  }
  .problem-text {
    display: flex;
    flex-direction: column;
    flex: 1;
    min-width: 0;
  }
  .problem-name {
    font-weight: 500;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .problem-state {
    font-size: 0.85em;
    opacity: 0.9;
    text-transform: capitalize;
  }
  .problem-time {
    font-size: 0.8em;
    opacity: 0.85;
    white-space: nowrap;
    flex-shrink: 0;
  }
  .category-header {
    font-weight: 600;
    font-size: 0.8em;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    padding: 6px 4px 0 4px;
    color: var(--row-color);
  }
  .all-clear {
    padding: 12px;
    text-align: center;
    color: var(--secondary-text-color, #888);
  }
  ha-icon {
    flex-shrink: 0;
  }
`;

function contrastTextColor(hex) {
  if (!hex || hex[0] !== "#") return "#fff";
  let c = hex.substring(1);
  if (c.length === 3) {
    c = c.split("").map((ch) => ch + ch).join("");
  }
  if (c.length !== 6) return "#fff";
  const r = parseInt(c.substring(0, 2), 16);
  const g = parseInt(c.substring(2, 4), 16);
  const b = parseInt(c.substring(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.6 ? "#000" : "#fff";
}

class ProblemListCard extends HTMLElement {
  static getStubConfig() {
    return {
      entity_pattern: "binary_sensor\\..*_problem",
    };
  }

  setConfig(config) {
    if (!config) {
      throw new Error("Invalid configuration");
    }

    const entityPattern =
      config.entity_pattern !== undefined
        ? config.entity_pattern
        : "binary_sensor\\..*_problem";

    let regex;
    try {
      regex = new RegExp(entityPattern);
    } catch (e) {
      throw new Error(`problem-list-card: invalid entity_pattern regular expression "${entityPattern}"`);
    }

    const normalizedPriorityMap = { ...DEFAULT_PRIORITY_MAP, ...(config.priority_map || {}) };

    this._config = {
      title: config.title,
      entity_pattern: entityPattern,
      include_entities: config.include_entities || [],
      exclude_entities: config.exclude_entities || [],
      hide_ok: config.hide_ok !== undefined ? config.hide_ok : true,
      show_state: config.show_state !== undefined ? config.show_state : false,
      show_name: config.show_name !== undefined ? config.show_name : true,
      show_icon: config.show_icon !== undefined ? config.show_icon : true,
      sort_by_severity: config.sort_by_severity !== undefined ? config.sort_by_severity : false,
      group_by_category: config.group_by_category !== undefined ? config.group_by_category : false,
      show_counts: config.show_counts !== undefined ? config.show_counts : false,
      show_all_clear_message:
        config.show_all_clear_message !== undefined ? config.show_all_clear_message : false,
      all_clear_message: config.all_clear_message || "No problems",
      tap_action: config.tap_action || "none", // "none" | "more-info"
      show_time_since: config.show_time_since !== undefined ? config.show_time_since : false,
      colors: { ...DEFAULT_COLORS, ...(config.colors || {}) },
      priority_map: normalizedPriorityMap,
    };

    this._entityRegex = regex;

    if (!this._root) {
      this._root = this.attachShadow({ mode: "open" });
    }

    this._render();
  }

  set hass(hass) {
    this._hass = hass;
    this._render();
  }

  getCardSize() {
    return 3;
  }

  _getCategory(attributes) {
    let priority = attributes ? attributes.priority : undefined;
    if (priority === undefined || priority === null) {
      priority = 0;
    }
    const mapped = this._config.priority_map[priority];
    return mapped !== undefined ? mapped : "none";
  }

  _matchedEntityIds() {
    const hass = this._hass;
    const matched = new Set();
    Object.keys(hass.states).forEach((id) => {
      if (this._entityRegex.test(id)) matched.add(id);
    });
    (this._config.include_entities || []).forEach((id) => matched.add(id));
    (this._config.exclude_entities || []).forEach((id) => matched.delete(id));
    return Array.from(matched).filter((id) => hass.states[id] !== undefined);
  }

  _timeSince(lastChanged) {
    const now = new Date();
    const then = new Date(lastChanged);
    const seconds = Math.max(0, Math.floor((now - then) / 1000));

    const units = [
      { label: "d", secs: 86400 },
      { label: "h", secs: 3600 },
      { label: "m", secs: 60 },
    ];

    for (const u of units) {
      if (seconds >= u.secs) {
        return `${Math.floor(seconds / u.secs)}${u.label}`;
      }
    }
    return `${seconds}s`;
  }

  _handleTap(entityId) {
    if (this._config.tap_action !== "more-info") return;
    const event = new Event("hass-more-info", {
      bubbles: true,
      composed: true,
    });
    event.detail = { entityId };
    this.dispatchEvent(event);
  }

  _buildProblems() {
    const hass = this._hass;
    const ids = this._matchedEntityIds();

    const problems = ids.map((id) => {
      const stateObj = hass.states[id];
      const category = this._getCategory(stateObj.attributes);
      return {
        entityId: id,
        stateObj,
        category,
        isOn: stateObj.state === "on",
      };
    });

    const filtered = this._config.hide_ok ? problems.filter((p) => p.isOn) : problems;

    if (this._config.sort_by_severity) {
      filtered.sort((a, b) => {
        const ai = SEVERITY_ORDER.indexOf(a.category);
        const bi = SEVERITY_ORDER.indexOf(b.category);
        return (ai === -1 ? 999 : ai) - (bi === -1 ? 999 : bi);
      });
    }

    return filtered;
  }

  _categoryLabel(category) {
    return category.charAt(0).toUpperCase() + category.slice(1);
  }

  _renderRow(problem) {
    const { entityId, stateObj, category } = problem;
    const cfg = this._config;
    const color = cfg.colors[category] || cfg.colors.none;
    const name = stateObj.attributes.friendly_name || entityId;
    const icon = cfg.show_icon
      ? stateObj.attributes.icon || CATEGORY_ICONS[category] || "mdi:help-circle-outline"
      : null;

    const row = document.createElement("div");
    row.className = "problem-row";
    row.style.setProperty("--row-color", color);
    row.style.setProperty("--row-text-color", contrastTextColor(color));

    if (cfg.tap_action === "more-info") {
      row.classList.add("tappable");
      row.addEventListener("click", () => this._handleTap(entityId));
    }

    if (icon) {
      const iconEl = document.createElement("ha-icon");
      iconEl.setAttribute("icon", icon);
      row.appendChild(iconEl);
    }

    const textWrap = document.createElement("div");
    textWrap.className = "problem-text";

    if (cfg.show_name) {
      const nameEl = document.createElement("span");
      nameEl.className = "problem-name";
      nameEl.textContent = name;
      textWrap.appendChild(nameEl);
    }

    if (cfg.show_state) {
      const stateEl = document.createElement("span");
      stateEl.className = "problem-state";
      stateEl.textContent = stateObj.state;
      textWrap.appendChild(stateEl);
    }

    row.appendChild(textWrap);

    if (cfg.show_time_since) {
      const timeEl = document.createElement("span");
      timeEl.className = "problem-time";
      timeEl.textContent = this._timeSince(stateObj.last_changed);
      row.appendChild(timeEl);
    }

    return row;
  }

  _render() {
    if (!this._hass || !this._config || !this._root) return;

    if (!this._card) {
      this._card = document.createElement("ha-card");
      this._style = document.createElement("style");
      this._style.textContent = STYLE;
      this._content = document.createElement("div");
      this._content.className = "card-content";
      this._root.appendChild(this._style);
      this._root.appendChild(this._card);
      this._card.appendChild(this._content);
    }

    const cfg = this._config;

    if (cfg.title) {
      this._card.setAttribute("header", cfg.title);
    } else {
      this._card.removeAttribute("header");
    }

    this._content.innerHTML = "";

    const problems = this._buildProblems();

    if (problems.length === 0) {
      if (cfg.show_all_clear_message) {
        this._card.style.display = "";
        const msg = document.createElement("div");
        msg.className = "all-clear";
        msg.textContent = cfg.all_clear_message;
        this._content.appendChild(msg);
      } else {
        // Nothing to show and no all-clear message wanted: keep the tile blank.
        this._card.style.display = "none";
      }
      return;
    }

    this._card.style.display = "";

    if (cfg.group_by_category) {
      SEVERITY_ORDER.forEach((category) => {
        const inCategory = problems.filter((p) => p.category === category);
        if (inCategory.length === 0) return;

        const header = document.createElement("div");
        header.className = "category-header";
        header.style.setProperty("--row-color", cfg.colors[category]);
        header.textContent = cfg.show_counts
          ? `${this._categoryLabel(category)} (${inCategory.length})`
          : this._categoryLabel(category);
        this._content.appendChild(header);

        inCategory.forEach((p) => this._content.appendChild(this._renderRow(p)));
      });
    } else {
      problems.forEach((p) => this._content.appendChild(this._renderRow(p)));
    }
  }
}

customElements.define("problem-list-card", ProblemListCard);

window.customCards = window.customCards || [];
window.customCards.push({
  type: "problem-list-card",
  name: "Problem List Card",
  description: "Displays active problem entities as colour-coded severity blocks.",
});

// eslint-disable-next-line no-console
console.info(
  `%c PROBLEM-LIST-CARD %c v${CARD_VERSION} `,
  "color: white; background: #03a9f4; font-weight: 700;",
  "color: #03a9f4; background: white; font-weight: 700;"
);
