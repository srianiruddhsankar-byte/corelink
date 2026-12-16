// Opening streak (NEXT-35, I-008): how many days in a row you've opened Corelink, shown as a small
// flame by the profile circle. One missed day a week is forgiven (a "grace day"), so one busy day
// doesn't reset it. Each day you open Corelink is saved as a tiny record in the notes collection
// ({ kind: "opened" }), like Focus goals, so it syncs between devices with no database change.
// The record is the same on every device (fixed id and times), so two devices never conflict.
"use strict";

(function () {
  const GRACE_EVERY = 7; // at most one forgiven day in any 7

  function shift(dateKey, days) {
    const date = window.CorelinkState.dateFromLocalDateKey(dateKey);
    date.setDate(date.getDate() + days);
    return window.CorelinkState.localDateKey(date);
  }

  // Pure: opened = Set of "YYYY-MM-DD", today = "YYYY-MM-DD". Returns { days, forgiven }.
  // Walks back from today (or yesterday, if today isn't counted yet). A single missed day between
  // two opened days is forgiven when no other day was forgiven in the 7 days after it.
  function count(opened, today) {
    let day = opened.has(today) ? today : shift(today, -1);
    let days = 0;
    let lastForgiven = null;
    let forgiven = 0;
    while (true) {
      if (opened.has(day)) {
        days += 1;
        day = shift(day, -1);
        continue;
      }
      const before = shift(day, -1);
      const graceFree = !lastForgiven || shift(day, GRACE_EVERY) <= lastForgiven;
      if (days > 0 && opened.has(before) && graceFree) {
        lastForgiven = day;
        forgiven += 1;
        day = before;
        continue;
      }
      return { days, forgiven };
    }
  }

  function openedDays() {
    const set = new Set();
    for (const note of window.CorelinkState.getRecords("notes")) {
      if (note.kind === "opened" && typeof note.date === "string") set.add(note.date);
    }
    return set;
  }

  async function markToday() {
    const today = window.CorelinkState.localDateKey(new Date());
    const id = `opened-${today}`;
    if (window.CorelinkState.getRecord("notes", id)) return false;
    const stamp = `${today}T00:00:00.000Z`;
    await window.CorelinkState.update(function (data) {
      if (data.notes.some(function (note) { return note.id === id; })) return false;
      data.notes.push({ id, kind: "opened", date: today, title: "", content: "", tags: [], pinned: false, createdAt: stamp, updatedAt: stamp });
      return true;
    });
    return true;
  }

  function render() {
    const box = document.getElementById("open-streak");
    if (!box || !window.CorelinkHabitCalendar) return;
    const result = count(openedDays(), window.CorelinkState.localDateKey(new Date()));
    box.hidden = result.days < 2;
    const label = `${result.days}-day streak of opening Corelink.${result.forgiven ? ` ${result.forgiven} missed day${result.forgiven === 1 ? "" : "s"} forgiven.` : ""} One missed day a week is forgiven.`;
    box.title = label;
    box.setAttribute("aria-label", label);
    const flame = window.CorelinkHabitCalendar.flame(result.days);
    flame.removeAttribute("title");
    flame.removeAttribute("aria-label");
    box.replaceChildren(flame);
  }

  async function refresh() {
    try {
      await markToday();
    } catch (error) {
      console.warn("Corelink: could not save today's visit.", error);
    }
    render();
  }

  // Called by app.js once data is loaded.
  function start() {
    refresh();
    window.CorelinkState.onExternalChange(render);
    document.addEventListener("visibilitychange", function () { if (!document.hidden) refresh(); });
    window.setInterval(function () {
      const id = `opened-${window.CorelinkState.localDateKey(new Date())}`;
      if (!window.CorelinkState.getRecord("notes", id) && !document.hidden) refresh();
    }, 60000);
  }

  window.CorelinkStreak = Object.freeze({ count, start, render });
})();
