/*
 * The Roadmap page: the data table of the roadmap (TEMPLATES.md), in three
 * groups (now, next, later), one row for each item, with two filter pills.
 *
 * The table and its column titles are in roadmap.html. The items are under
 * `roadmap.workstreams` in the copy files. This script holds no roadmap content.
 * It makes the filters ("Workstream", several at once; "When", one) and draws a
 * group of rows (a tbody) for each time shown, the items in the order of the
 * workstreams.
 *
 * A group starts with its row: a square that tells how sure its items are (full
 * for now, empty for next, dashed for later), the time and its sentence. A row:
 * the title and, right after it, its sentence (if the item has one), the workstream, and the
 * layer as a link to the stack page. The rows open nothing, so they have no
 * hover and no arrow (the arrow is for the rows of a table with a card).
 */
(() => {
  "use strict";

  const app = window.CAIRN_APP;
  const table = document.getElementById("roadmap-table");
  const filters = document.getElementById("roadmap-filters");
  if (!app || !table || !filters) return;

  const TIMES = ["now", "next", "later"];

  // A language chosen in the address stays in the address on the next page.
  const language = new URLSearchParams(location.search).get("lang");

  // The copy of this page. Each text is looked up one time, so a text that is
  // missing from the French file logs one warning, not one for each render.
  const texts = new Map();
  function text(key, values = {}) {
    if (!texts.has(key)) texts.set(key, app.t(`roadmap.${key}`));
    return texts.get(key).replace(/\{(\w+)\}/g, (match, name) => (name in values ? values[name] : match));
  }

  const workstreams = Object.entries(app.t("roadmap.workstreams") || {});
  const WORKSTREAMS = workstreams.map(([id, workstream]) => ({ id, label: workstream.name }));
  const WHEN = TIMES.map((id) => ({ id, label: text(`times.${id}.name`) }));

  const state = {
    // The workstreams ticked in the menu: several at once; none means all.
    workstreams: [],
    // One time, or "" for all.
    when: "",
  };

  renderFilters();
  renderRows();

  // --- Filters -------------------------------------------------------------

  function renderFilters() {
    filters.replaceChildren(
      menu("workstream", WORKSTREAMS, state.workstreams, (ids) => { state.workstreams = ids; }, { multiple: true }),
      menu("when", WHEN, state.when, (id) => { state.when = id; }),
    );
  }

  // A filter of this page: the shared filter template (js/app.js, filterMenu)
  // with the texts of this page. On a change, the filters and the rows are drawn
  // again.
  function menu(name, options, current, set, { multiple = false } = {}) {
    const label = text(`filters.${name}`);
    return app.filterMenu({
      id: `roadmap-filter-${name}`,
      name: label,
      nameText: text("filters.name", { name: label }),
      all: text("filters.all"),
      options,
      value: current,
      multiple,
      onChange: (value) => { set(value); renderFilters(); renderRows(); },
    });
  }

  // --- Rows ----------------------------------------------------------------

  // One group (tbody) for each time shown. A group with no items for the chosen
  // workstreams keeps its row and says so.
  function renderRows() {
    const shownWorkstreams = workstreams.filter(([id]) => !state.workstreams.length || state.workstreams.includes(id));
    const groups = TIMES.filter((when) => !state.when || state.when === when).map((when) => {
      const rows = shownWorkstreams.flatMap(([id, workstream]) =>
        (Array.isArray(workstream[when]) ? workstream[when] : []).map((entry) => itemRow(entry, workstream.name)));
      if (!rows.length) {
        const cell = el("td", "roadmap-empty", text("empty"));
        cell.colSpan = 3;
        rows.push(el("tr", null, [cell]));
      }
      return el("tbody", `roadmap-group roadmap-group--${when}`, [groupRow(when), ...rows]);
    });
    for (const old of table.querySelectorAll("tbody")) old.remove();
    table.append(...groups);
  }

  // The first row of a group: the square, the time and how sure its items are.
  // A header of its rows for screen readers (scope rowgroup).
  function groupRow(when) {
    const mark = el("span", "roadmap-mark");
    mark.setAttribute("aria-hidden", "true");
    const cell = el("th", null, [
      mark,
      el("span", "roadmap-group__name", text(`times.${when}.name`)),
      el("span", "roadmap-group__text", text(`times.${when}.text`)),
    ]);
    cell.scope = "rowgroup";
    cell.colSpan = 3;
    return el("tr", "roadmap-group__head", [cell]);
  }

  // An item can be a text alone (its title) or { title, text, layer }.
  // The first cell also holds "workstream · layer", which shows instead of the
  // two other columns when the table is a list (narrow panel, CSS).
  function itemRow(entry, workstreamName) {
    const { title, text: sentence, layer } = typeof entry === "string" ? { title: entry } : entry;
    const where = el("span", "roadmap-item__where", [workstreamName]);
    const tag = layerTag(layer);
    if (tag) where.append(" · ", tag.cloneNode(true));
    return el("tr", "roadmap-item", [
      el("td", "roadmap-cell-item", [
        el("span", "roadmap-item__name", [
          el("span", "roadmap-item__title", title),
          sentence && el("span", "roadmap-item__text", sentence),
        ]),
        where,
      ]),
      el("td", "roadmap-cell-nowrap", workstreamName),
      el("td", "roadmap-cell-nowrap", tag ? [tag] : []),
    ]);
  }

  // The tag of a layer: its name on the stack page, and a link that opens the
  // pop-up of that layer (or of that component) on the stack page.
  function layerTag(path) {
    if (!path) return null;
    const name = app.t(`stack.${path.split(".")[0]}.name`, { optional: true });
    if (!name || !app.t(`stack.${path}.name`, { optional: true })) {
      console.warn(`[roadmap] "${path}" is not a layer or a component under "stack" in the copy files.`);
      return null;
    }
    const link = el("a", "roadmap-tag", name);
    link.href = `stack.html${language ? `?lang=${encodeURIComponent(language)}` : ""}#${path}`;
    link.title = text("layerLink", { layer: name });
    return link;
  }

  // An element with a class, and a text or a list of children (empty ones left out).
  function el(tag, className, content) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (Array.isArray(content)) node.append(...content.filter(Boolean));
    else if (content != null) node.textContent = content;
    return node;
  }
})();
