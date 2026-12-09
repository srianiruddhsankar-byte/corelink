(function () {
  "use strict";

  // Done / Missed marks on Google Calendar events (NEXT-24, I-062). The event
  // itself stays in Google; only the mark is ours. Marks live in the notes
  // collection as { kind: "eventMark" }, like Focus bar goals, so they sync and
  // export with no database change.

  const state = function () { return window.CorelinkState; };
  let openEvent = null;

  function markId(eventId, dateKey) {
    return `eventmark-${dateKey}-${eventId}`;
  }

  // "done", "missed" or "" for an event on a day.
  function getMark(eventId, dateKey) {
    const mark = state().getRecord("notes", markId(eventId, dateKey));
    return mark && mark.kind === "eventMark" ? mark.status : "";
  }

  // status "" clears the mark.
  function setMark(event, dateKey, status) {
    const id = markId(event.id, dateKey);
    const now = new Date().toISOString();
    return state().update(function (data) {
      const index = data.notes.findIndex(function (note) { return note.id === id; });
      if (!status) {
        if (index >= 0) data.notes.splice(index, 1);
        return null;
      }
      if (index >= 0) {
        Object.assign(data.notes[index], { status, title: event.title, updatedAt: now });
        return data.notes[index];
      }
      const mark = {
        id, kind: "eventMark", eventId: event.id, date: dateKey, status,
        title: event.title, content: "", tags: [], pinned: false, createdAt: now, updatedAt: now
      };
      data.notes.push(mark);
      return mark;
    });
  }

  function open(event, dateKey, whenText) {
    const dialog = document.getElementById("event-dialog");
    if (!dialog) return;
    openEvent = { event, dateKey };
    document.getElementById("event-dialog-title").textContent = event.title;
    document.getElementById("event-dialog-when").textContent = whenText || "";
    const mark = getMark(event.id, dateKey);
    document.getElementById("event-done").setAttribute("aria-pressed", String(mark === "done"));
    document.getElementById("event-missed").setAttribute("aria-pressed", String(mark === "missed"));
    document.getElementById("event-clear").hidden = !mark;
    const link = document.getElementById("event-link");
    link.hidden = !event.link;
    if (event.link) link.href = event.link;
    dialog.showModal();
  }

  async function choose(status) {
    const dialog = document.getElementById("event-dialog");
    if (!openEvent) return;
    await setMark(openEvent.event, openEvent.dateKey, status);
    openEvent = null;
    dialog.close();
    document.dispatchEvent(new CustomEvent("corelink:event-marked"));
  }

  function initialize() {
    const dialog = document.getElementById("event-dialog");
    if (!dialog) return;
    document.getElementById("event-done").addEventListener("click", function () { choose("done"); });
    document.getElementById("event-missed").addEventListener("click", function () { choose("missed"); });
    document.getElementById("event-clear").addEventListener("click", function () { choose(""); });
    document.getElementById("event-close").addEventListener("click", function () { dialog.close(); });
    dialog.addEventListener("click", function (event) { if (event.target === dialog) dialog.close(); });
  }

  window.CorelinkEventMarks = Object.freeze({ getMark, setMark, open, initialize });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initialize, { once: true });
  else initialize();
})();
