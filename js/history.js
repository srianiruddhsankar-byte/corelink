(function () {
  "use strict";

  // History popup (NEXT-10, docs/specs/todo-organization-history.md): finished
  // one-off tasks, newest first, grouped by day, with search, a date range and
  // pages of 50 so a long history never renders as one giant list.

  const PAGE_SIZE = 50;
  const view = { query: "", from: "", to: "", limit: PAGE_SIZE };

  function dayKey(task) {
    const date = new Date(task.completedAt);
    return Number.isNaN(date.getTime()) ? "" : window.CorelinkState.localDateKey(date);
  }

  // Pure: newest first, then search (title and details) and date range (YYYY-MM-DD, inclusive).
  function filterHistory(tasks, options) {
    const query = String((options && options.query) || "").trim().toLowerCase();
    const from = (options && options.from) || "";
    const to = (options && options.to) || "";
    return tasks.slice().sort(function (left, right) {
      return String(right.completedAt || "").localeCompare(String(left.completedAt || ""));
    }).filter(function (task) {
      if (query && !`${task.title} ${task.details || ""}`.toLowerCase().includes(query)) return false;
      const day = dayKey(task);
      if (from && (!day || day < from)) return false;
      if (to && (!day || day > to)) return false;
      return true;
    });
  }

  // Pure: [{ day, tasks }] in the order given.
  function groupByDay(tasks) {
    const groups = [];
    for (const task of tasks) {
      const day = dayKey(task);
      const last = groups[groups.length - 1];
      if (last && last.day === day) last.tasks.push(task);
      else groups.push({ day, tasks: [task] });
    }
    return groups;
  }

  function dayLabel(day, now) {
    if (!day) return "Unknown date";
    const today = window.CorelinkState.localDateKey(now);
    const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
    if (day === today) return "Today";
    if (day === window.CorelinkState.localDateKey(yesterday)) return "Yesterday";
    const date = window.CorelinkState.dateFromLocalDateKey(day);
    const options = { weekday: "short", month: "short", day: "numeric" };
    if (date.getFullYear() !== now.getFullYear()) options.year = "numeric";
    return date.toLocaleDateString([], options);
  }

  function createItem(task) {
    const item = document.createElement("li");
    item.className = "task-history-item";
    const title = document.createElement("span");
    title.className = "task-history-item__title";
    title.textContent = task.title;
    const restore = document.createElement("button");
    restore.type = "button";
    restore.className = "task-history-item__restore";
    restore.dataset.restoreTask = task.id;
    restore.textContent = "Restore";
    restore.setAttribute("aria-label", `Restore ${task.title} to To-do`);
    const meta = document.createElement("span");
    meta.className = "task-history-item__meta";
    const completed = new Date(task.completedAt);
    const parts = [Number.isNaN(completed.getTime()) ? "Done" : `Done ${completed.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`];
    if (task.dueDate) parts.push(`was due ${window.CorelinkState.dateFromLocalDateKey(task.dueDate).toLocaleDateString([], { month: "short", day: "numeric" })}`);
    if (task.priority && task.priority !== "Normal") parts.push(`${task.priority} priority`);
    meta.textContent = parts.join(" · ");
    item.append(title, restore, meta);
    if (task.details) {
      const details = document.createElement("span");
      details.className = "task-history-item__details";
      details.textContent = task.details;
      item.appendChild(details);
    }
    return item;
  }

  function createToolbar() {
    const bar = document.createElement("div");
    bar.className = "task-history-filters";
    const search = document.createElement("input");
    search.type = "search";
    search.id = "history-search";
    search.placeholder = "Search finished tasks";
    search.setAttribute("aria-label", "Search finished tasks");
    search.value = view.query;
    search.dataset.historyFilter = "query";
    bar.appendChild(search);
    for (const [key, text] of [["from", "From"], ["to", "To"]]) {
      const label = document.createElement("label");
      label.className = "task-history-filters__date";
      const input = document.createElement("input");
      input.type = "date";
      input.id = `history-${key}`;
      input.value = view[key];
      input.dataset.historyFilter = key;
      label.append(text, input);
      bar.appendChild(label);
    }
    return bar;
  }

  // Redraws the results only, so typing in the search box keeps its focus.
  function renderResults(results) {
    const all = window.CorelinkTasks.getHistory();
    const matches = filterHistory(all, view);
    const fragment = document.createDocumentFragment();
    if (matches.length === 0) {
      const empty = document.createElement("p");
      empty.className = "empty-state";
      empty.textContent = all.length ? "No finished tasks match." : "Finished tasks will show up here.";
      fragment.appendChild(empty);
    }
    const now = new Date();
    for (const group of groupByDay(matches.slice(0, view.limit))) {
      const heading = document.createElement("h3");
      heading.className = "task-history-day";
      heading.textContent = dayLabel(group.day, now);
      const list = document.createElement("ul");
      list.className = "task-history-list";
      list.setAttribute("aria-label", `Finished ${heading.textContent}`);
      list.append(...group.tasks.map(createItem));
      fragment.append(heading, list);
    }
    if (matches.length > view.limit) {
      const more = document.createElement("button");
      more.type = "button";
      more.className = "task-history-more";
      more.dataset.historyMore = "true";
      more.textContent = `Show older (${matches.length - view.limit} more)`;
      fragment.appendChild(more);
    }
    results.replaceChildren(fragment);
  }

  function render(container) {
    if (!container) return;
    let results = container.querySelector(".task-history-results");
    if (!results) {
      results = document.createElement("div");
      results.className = "task-history-results";
      results.setAttribute("aria-live", "polite");
      container.replaceChildren(createToolbar(), results);
    }
    if (!container.dataset.historyReady) {
      container.dataset.historyReady = "true";
      container.addEventListener("input", function (event) {
        const key = event.target.dataset && event.target.dataset.historyFilter;
        if (!key) return;
        view[key] = event.target.value;
        view.limit = PAGE_SIZE;
        renderResults(container.querySelector(".task-history-results"));
      });
      container.addEventListener("click", function (event) {
        if (!(event.target instanceof Element) || !event.target.closest("[data-history-more]")) return;
        view.limit += PAGE_SIZE;
        renderResults(container.querySelector(".task-history-results"));
      });
    }
    renderResults(results);
  }

  window.CorelinkHistory = Object.freeze({ PAGE_SIZE, filterHistory, groupByDay, render });
})();
