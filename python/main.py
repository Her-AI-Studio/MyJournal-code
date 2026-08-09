from datetime import datetime, UTC

from arduino.app_utils import App
from arduino.app_bricks.dbstorage_sqlstore import SQLStore
from arduino.app_bricks.web_ui import WebUI

# ---------------------------------------------------------------------------
# Local storage
# ---------------------------------------------------------------------------
DB_NAME = "journal.db"
TABLE = "journal"

# Schema for the journal table. The id column is an auto-incrementing primary
# key; we only provide timestamp/title/body when inserting rows.
COLUMNS = {
    "id": "INTEGER PRIMARY KEY",
    "date": "TEXT",
    "timestamp": "TEXT",
    "title": "TEXT",
    "body": "TEXT",
}

db = SQLStore(DB_NAME)
db.create_table(TABLE, COLUMNS)


def now_iso() -> str:
    """Return the current UTC time in ISO-8601 format."""
    return datetime.now(UTC).isoformat()


def list_entries():
    """Fetch every journal entry (newest first) as a JSON-serialisable dict."""
    entries = db.read(TABLE, order_by="id DESC", limit=-1)
    return {"entries": entries if entries else []}


# ---------------------------------------------------------------------------
# Web UI handlers
# ---------------------------------------------------------------------------

def on_list_entries():
    """GET /api/entries -> list all saved journal entries."""
    return list_entries()


def on_save_entry(client, data):
    """Save a new entry received from the Web UI via the 'save_entry' event."""
    title = (data.get("title") or "").strip()
    body = (data.get("body") or "").strip()

    if not body:
        ui.send_message("journal_error", {"error": "Cannot save an empty entry."})
        return

    db.store(
        TABLE,
        {
            "date": str(data.get("date") or "")[:10],
            "timestamp": now_iso(),
            "title": title if title else "Untitled",
            "body": body,
        },
    )
    # Push the refreshed list to every connected client.
    ui.send_message("journal_entries", list_entries())


def on_delete_entry(client, data):
    """Delete an entry received via the 'delete_entry' event."""
    entry_id = data.get("id")
    if entry_id is None:
        return
    try:
        entry_id = int(entry_id)
    except (TypeError, ValueError):
        return
    db.delete(TABLE, condition=f"id = {entry_id}")
    ui.send_message("journal_entries", list_entries())


# ---------------------------------------------------------------------------
# Wire up the Web UI and start the App
# ---------------------------------------------------------------------------
ui = WebUI()
ui.expose_api("GET", "/api/entries", on_list_entries)
ui.on_message("save_entry", on_save_entry)
ui.on_message("delete_entry", on_delete_entry)

App.run()
