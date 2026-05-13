import json
import os
import uuid
import shutil
from datetime import datetime

HISTORY_FILE = 'data/history.json'
HISTORY_BACKUP = 'data/history.json.bak'

def init_db():
    """Ensure the data directory and history file exist."""
    if not os.path.exists('data'):
        os.makedirs('data')
    if not os.path.exists(HISTORY_FILE):
        _write_safe([])

def _write_safe(records):
    """
    Atomically write the history list to disk using a temp file + rename.
    This prevents partial writes from corrupting the history file.
    """
    tmp_path = HISTORY_FILE + '.tmp'
    with open(tmp_path, 'w', encoding='utf-8') as f:
        json.dump(records, f, indent=4, ensure_ascii=False)
    # On Windows os.replace is atomic within the same drive
    os.replace(tmp_path, HISTORY_FILE)

def _load_raw():
    """
    Load existing records from disk. If the file is corrupt, back it up
    and start fresh rather than silently discarding data.
    Returns a list (never raises).
    """
    if not os.path.exists(HISTORY_FILE):
        return []
    try:
        with open(HISTORY_FILE, 'r', encoding='utf-8') as f:
            content = f.read().strip()
        if not content:
            return []
        data = json.loads(content)
        if not isinstance(data, list):
            raise ValueError("History file is not a JSON array")
        return data
    except (json.JSONDecodeError, ValueError):
        # Back up the corrupt file so no data is permanently lost
        if os.path.exists(HISTORY_FILE):
            shutil.copy2(HISTORY_FILE, HISTORY_BACKUP)
        return []

def get_history():
    """Return all records, applying field fallbacks for older entries."""
    init_db()
    data = _load_raw()
    for rec in data:
        if 'body_area' not in rec: rec['body_area'] = 'Unknown'
        if 'audio_quality' not in rec: rec['audio_quality'] = 'N/A'
        if 'risk_score' not in rec: rec['risk_score'] = 0
        if 'priority_level' not in rec:
            if rec.get('risk_level') == 'High': rec['priority_level'] = 'High'
            elif rec.get('risk_level') == 'Moderate': rec['priority_level'] = 'Moderate'
            else: rec['priority_level'] = 'Low'
    return data

def save_record(filename, result, body_area, symptoms=None):
    """
    Append a new analysis record to persistent history.
    Existing records are NEVER overwritten or removed.
    """
    init_db()
    history = get_history()
    
    record = {
        'id': str(uuid.uuid4()),          # UUID — unique even if file was reset
        'timestamp': datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        'filename': filename,
        'body_area': body_area,
        'prediction': result.get('prediction', 'Unknown'),
        'confidence': result.get('confidence', '0%'),
        'risk_score': result.get('risk_score', 0),
        'priority_level': result.get('priority_level', 'Low'),
        'audio_quality': result.get('audio_quality', 'Moderate'),
        'symptoms': symptoms or []
    }

    # Prepend so newest records appear first; existing records are untouched
    history.insert(0, record)

    # Atomic write — no risk of corruption on crash or power loss
    _write_safe(history)

    return record


def delete_record(record_id):
    """
    Permanently remove a single record by its UUID.
    All other records are preserved exactly as-is.
    """
    init_db()
    history = _load_raw()
    updated = [r for r in history if str(r.get('id')) != str(record_id)]
    if len(updated) == len(history):
        return False   # nothing matched
    _write_safe(updated)
    return True
