import json
import subprocess
import sys
import time
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
STATE_FILE = ROOT / "temp" / "last_upload.json"
TODAY = date.today().isoformat()

if STATE_FILE.exists():
    try:
        state = json.loads(STATE_FILE.read_text())
        if state.get("date") == TODAY and state.get("status") == "uploaded":
            print(f"[{TODAY}] Video je vec objavljen danas ({state.get('title', '')}). Preskacem.")
            sys.exit(0)
    except Exception:
        pass

def run(cmd):
    print(f"> {' '.join(cmd)}", flush=True)
    subprocess.run(cmd, cwd=ROOT, check=True)

# 1. Generisi skriptu sa backoff retry-em za privremene 503 greske
delays = [20, 40, 60, 90, 120]
for attempt in range(1, len(delays) + 2):
    try:
        run([sys.executable, "pipeline/1_generate_script.py", "--auto-wiki", "--model", "gemini-3.5-flash-lite"])
        break
    except subprocess.CalledProcessError:
        if attempt > len(delays):
            raise
        wait = delays[attempt - 1]
        print(f"Pokusaj {attempt} nije uspio (503/high demand), cekam {wait}s...", flush=True)
        time.sleep(wait)

# 2. Render, QA i javni upload
run([sys.executable, "pipeline/run_mvp.py", "--script-json", "temp/script.json"])
run([sys.executable, "pipeline/qa_checks.py"])
run([sys.executable, "pipeline/upload_youtube.py", "--approved"])

# 3. Zabiljezi da je danasnji upload gotov
script_data = json.loads((ROOT / "temp" / "script.json").read_text())
STATE_FILE.parent.mkdir(parents=True, exist_ok=True)
STATE_FILE.write_text(json.dumps({
    "date": TODAY,
    "status": "uploaded",
    "title": script_data.get("title", "Unknown"),
}, indent=2))
print(f"[{TODAY}] USPJESNO OBJAVLJENO I ZABILJEZENO!")
