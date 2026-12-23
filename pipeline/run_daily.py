import json
import subprocess
import sys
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

try:
    run([sys.executable, "pipeline/1_generate_script.py", "--auto-wiki", "--model", "gemini-2.5-flash"])
except subprocess.CalledProcessError:
    print("gemini-2.5-flash nije uspio, pokusavam fallback gemini-2.5-flash-lite...", flush=True)
    run([sys.executable, "pipeline/1_generate_script.py", "--auto-wiki", "--model", "gemini-2.5-flash-lite"])

run([sys.executable, "pipeline/run_mvp.py", "--script-json", "temp/script.json"])
run([sys.executable, "pipeline/qa_checks.py"])
run([sys.executable, "pipeline/upload_youtube.py", "--approved"])

script_data = json.loads((ROOT / "temp" / "script.json").read_text())
STATE_FILE.parent.mkdir(parents=True, exist_ok=True)
STATE_FILE.write_text(json.dumps({
    "date": TODAY,
    "status": "uploaded",
    "title": script_data.get("title", "Unknown"),
}, indent=2))
print(f"[{TODAY}] USPJESNO OBJAVLJENO I ZABILJEZENO!")
