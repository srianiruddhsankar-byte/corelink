# Done

Finished ideas and problems, with their original IDs.

- **P-002** — Two open tabs overwrote each other's saved data. Fixed by FIX-01: every save reads the newest data in the same storage transaction, and other open tabs refresh on their own.
- **P-003** — No way to untick a habit, delete a habit, or restore a task from History. Fixed by FIX-02: habits can be unticked and deleted (with a confirm), and History has a Restore button.
- **P-004** — Today and To-do didn't refresh at midnight while the page stayed open. Fixed by FIX-03: the cards redraw on their own when the date changes, including after sleep or returning to the tab.
- **P-001** — `js/storage.js` still migrated old localStorage data into IndexedDB. Removed by FIX-05: every live copy of the app has used IndexedDB, so there is no old data to bring over (old localStorage data, if any, is left untouched).
- Analog clock instead of the digital one in the header. Done in NEXT-15: a small analog clock sits beside the date and time.
