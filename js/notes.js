(function () {
  "use strict";

  const EDITABLE_FIELDS = new Set(["title", "content", "tags", "pinned"]);

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function normalizeTitle(value) {
    if (value == null) return null;
    if (typeof value !== "string") throw new TypeError("A note title must be text.");
    const title = value.trim();
    return title || null;
  }

  function normalizeContent(value) {
    if (value == null) return "";
    if (typeof value !== "string") throw new TypeError("Note content must be text.");
    return value;
  }

  function normalizeTags(value) {
    if (value == null) return [];
    if (!Array.isArray(value) || value.some(function (tag) { return typeof tag !== "string"; })) {
      throw new TypeError("Note tags must be a list of text values.");
    }
    return [...new Set(value.map(function (tag) { return tag.trim(); }).filter(Boolean))];
  }

  function normalizePinned(value) {
    if (value == null) return false;
    if (typeof value !== "boolean") throw new TypeError("A note pin state must be true or false.");
    return value;
  }

  function buildNote(input, currentNote) {
    const now = new Date().toISOString();
    return {
      id: currentNote ? currentNote.id : window.CorelinkState.createId("note"),
      title: Object.prototype.hasOwnProperty.call(input, "title")
        ? normalizeTitle(input.title)
        : currentNote ? currentNote.title : null,
      content: Object.prototype.hasOwnProperty.call(input, "content")
        ? normalizeContent(input.content)
        : currentNote ? currentNote.content : "",
      tags: Object.prototype.hasOwnProperty.call(input, "tags")
        ? normalizeTags(input.tags)
        : currentNote ? normalizeTags(currentNote.tags) : [],
      pinned: Object.prototype.hasOwnProperty.call(input, "pinned")
        ? normalizePinned(input.pinned)
        : currentNote ? normalizePinned(currentNote.pinned) : false,
      createdAt: currentNote ? currentNote.createdAt : now,
      updatedAt: now
    };
  }

  async function createNote(input) {
    if (!input || typeof input !== "object" || Array.isArray(input)) {
      throw new TypeError("Note details must be provided as an object.");
    }
    const note = buildNote(input, null);
    await window.CorelinkState.update(function (data) {
      data.notes.unshift(note);
      return note;
    });
    return clone(note);
  }

  async function updateNote(id, changes) {
    if (!changes || typeof changes !== "object" || Array.isArray(changes)) {
      throw new TypeError("Note changes must be provided as an object.");
    }
    for (const field of Object.keys(changes)) {
      if (!EDITABLE_FIELDS.has(field)) {
        throw new TypeError(`Note field cannot be edited here: ${field}`);
      }
    }

    let updatedNote = null;
    await window.CorelinkState.update(function (data) {
      const index = data.notes.findIndex(function (note) { return note.id === id; });
      if (index < 0) return false;
      updatedNote = buildNote(changes, data.notes[index]);
      data.notes[index] = updatedNote;
      return true;
    });
    return updatedNote ? clone(updatedNote) : null;
  }

  async function deleteNote(id) {
    let deleted = false;
    await window.CorelinkState.update(function (data) {
      const index = data.notes.findIndex(function (note) { return note.id === id; });
      if (index < 0) return false;
      data.notes.splice(index, 1);
      deleted = true;
      return true;
    });
    return deleted;
  }

  function deriveTitle(content) {
    const firstLine = normalizeContent(content).split(/\r?\n/)
      .map(function (line) { return line.trim(); })
      .find(Boolean);
    if (!firstLine) return "Untitled note";
    const titleText = firstLine
      .replace(/^#{1,3}\s+/, "")
      .replace(/^\s*[-*]\s+\[[ xX]\]\s*/, "")
      .replace(/\*\*([^*]+)\*\*|~~([^~]+)~~|`([^`]+)`|\*([^*]+)\*/g, function (_, bold, strike, code, italic) {
        return bold || strike || code || italic;
      })
      .trim();
    if (!titleText) return "Untitled note";
    const characters = Array.from(titleText);
    return characters.length > 48
      ? `${characters.slice(0, 47).join("")}…`
      : titleText;
  }

  function plainLine(line) {
    return line.trim()
      .replace(/^#{1,3}\s+/, "")
      .replace(/^[-*]\s+\[[ xX]\]\s*/, "")
      .replace(/^[-*]\s+/, "")
      .replace(/\*\*([^*]+)\*\*|~~([^~]+)~~|`([^`]+)`|\*([^*]+)\*/g, function (_, bold, strike, code, italic) {
        return bold || strike || code || italic;
      })
      .trim();
  }

  // Plain-text preview of a note: markup removed, and the first line left out when it is the title.
  function getSnippet(note) {
    if (!note) return "";
    const lines = normalizeContent(note.content).split(/\r?\n/).map(plainLine).filter(Boolean);
    if (!normalizeTitle(note.title)) lines.shift();
    const text = lines.join(" · ");
    const characters = Array.from(text);
    return characters.length > 160 ? `${characters.slice(0, 159).join("")}…` : text;
  }

  function getDisplayTitle(note) {
    if (!note) return "Untitled note";
    return normalizeTitle(note.title) || deriveTitle(note.content);
  }

  function getNotes() {
    // Focus bar goals, event marks and opening-streak days share this collection; they are not notes.
    return window.CorelinkState.getRecords("notes").filter(function (note) { return note.kind !== "goal" && note.kind !== "eventMark" && note.kind !== "opened"; }).sort(function (left, right) {
      return Number(Boolean(right.pinned)) - Number(Boolean(left.pinned))
        || right.updatedAt.localeCompare(left.updatedAt);
    });
  }

  function searchNotes(query) {
    const searchTerm = String(query == null ? "" : query).trim().toLocaleLowerCase();
    const notes = getNotes();
    if (!searchTerm) return notes;
    return notes.filter(function (note) {
      const searchable = [
        note.title,
        getDisplayTitle(note),
        note.content,
        ...(Array.isArray(note.tags) ? note.tags : [])
      ].filter(Boolean).join("\n").toLocaleLowerCase();
      return searchable.includes(searchTerm);
    });
  }

  function getNote(id) {
    return window.CorelinkState.getRecord("notes", id);
  }

  window.CorelinkNotes = Object.freeze({
    createNote,
    updateNote,
    deleteNote,
    getNotes,
    searchNotes,
    getNote,
    getDisplayTitle,
    getSnippet,
    deriveTitle
  });
})();
