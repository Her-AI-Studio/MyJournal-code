// MyJournal frontend: writes entries via WebSocket messages and lists them
// via the /api/entries endpoint exposed by the Python backend.

const dateInput = document.getElementById('entry-date');
const titleInput = document.getElementById('entry-title');
const bodyInput = document.getElementById('entry-body');
const saveBtn = document.getElementById('save-btn');
const statusEl = document.getElementById('status');
const entriesList = document.getElementById('entries');
const emptyEl = document.getElementById('empty');
const countEl = document.getElementById('count');

let pendingSave = false;

// Default the date picker to today (local time).
function today() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
dateInput.value = today();

const ui = new WebUI();

ui.on_connect(() => {
  loadEntries();
  console.log('Connected to MyJournal backend');
});

ui.on_disconnect(() => {
  showStatus('Connection to the board lost. Please check the connection.', 'error');
});

ui.on_message('journal_entries', (data) => {
  renderEntries(data?.entries || []);
  if (pendingSave) {
    pendingSave = false;
    titleInput.value = '';
    bodyInput.value = '';
    showStatus('Saved ✓', 'ok');
  }
  saveBtn.disabled = false;
});

ui.on_message('journal_error', (data) => {
  pendingSave = false;
  saveBtn.disabled = false;
  showStatus(data?.error || 'Something went wrong.', 'error');
});

async function loadEntries() {
  try {
    const response = await fetch('/api/entries');
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    renderEntries(data?.entries || []);
  } catch (err) {
    showStatus(`Could not load entries: ${err.message}`, 'error');
  }
}

saveBtn.addEventListener('click', () => {
  const body = bodyInput.value.trim();
  if (!body) {
    showStatus('Write something first ✍️', 'error');
    bodyInput.focus();
    return;
  }
  pendingSave = true;
  saveBtn.disabled = true;
  showStatus('Saving…');
  ui.send_message('save_entry', {
    date: dateInput.value || today(),
    title: titleInput.value.trim(),
    body,
  });
});

function renderEntries(entries) {
  countEl.textContent = entries.length
    ? `${entries.length} entry${entries.length === 1 ? '' : 's'}`
    : '';
  emptyEl.hidden = entries.length > 0;
  entriesList.innerHTML = '';

  for (const e of entries) {
    const li = document.createElement('li');
    li.className = 'entry';

    const head = document.createElement('div');
    head.className = 'entry-head';

    const title = document.createElement('span');
    title.className = 'entry-title';
    title.textContent = e.title || 'Untitled';

    const meta = document.createElement('div');
    meta.className = 'entry-meta';

    const dateEl = document.createElement('span');
    dateEl.className = 'entry-date';
    dateEl.textContent = e.date || (e.timestamp || '').slice(0, 10);

    const del = document.createElement('button');
    del.className = 'delete-btn';
    del.type = 'button';
    del.textContent = 'Delete';
    del.addEventListener('click', () => {
      if (window.confirm('Delete this entry?')) {
        ui.send_message('delete_entry', { id: e.id });
      }
    });

    meta.appendChild(dateEl);
    meta.appendChild(del);
    head.appendChild(title);
    head.appendChild(meta);

    const body = document.createElement('p');
    body.className = 'entry-body';
    body.textContent = e.body || '';

    li.appendChild(head);
    li.appendChild(body);
    entriesList.appendChild(li);
  }
}

function showStatus(msg, kind = '') {
  statusEl.textContent = msg;
  statusEl.className = kind; // 'error' or 'ok' or ''
}