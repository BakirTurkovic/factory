import json
import re
import subprocess
import sys
import time
from collections.abc import Callable, Sequence
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
STATE_FILE = ROOT / "temp" / "last_upload.json"
TODAY = date.today().isoformat()
GENERATION_RETRY_DELAYS = (20, 40, 60, 90, 120)


def run(cmd: Sequence[str], *, capture_output: bool = False) -> None:
    print(f"> {' '.join(cmd)}", flush=True)
    if not capture_output:
        subprocess.run(cmd, cwd=ROOT, check=True)
        return

    result = subprocess.run(
        cmd,
        cwd=ROOT,
        check=False,
        capture_output=True,
        text=True,
    )
    if result.stdout:
        print(
            result.stdout,
            end="" if result.stdout.endswith("\n") else "\n",
            flush=True,
        )
    if result.stderr:
        print(
            result.stderr,
            file=sys.stderr,
            end="" if result.stderr.endswith("\n") else "\n",
            flush=True,
        )
    if result.returncode:
        raise subprocess.CalledProcessError(
            result.returncode,
            cmd,
            output=result.stdout,
            stderr=result.stderr,
        )


def _is_temporary_gemini_unavailable(error: subprocess.CalledProcessError) -> bool:
    diagnostic = "\n".join(
        value for value in (error.stdout, error.stderr) if isinstance(value, str)
    )
    return bool(
        re.search(r"\b503\b", diagnostic)
        and re.search(r"\bUNAVAILABLE\b", diagnostic, flags=re.IGNORECASE)
    )


def run_generation_with_retries(
    command: Sequence[str],
    *,
    runner: Callable[..., None] = run,
    sleeper: Callable[[float], None] = time.sleep,
) -> None:
    for attempt in range(len(GENERATION_RETRY_DELAYS) + 1):
        try:
            runner(command, capture_output=True)
            return
        except subprocess.CalledProcessError as error:
            if (
                not _is_temporary_gemini_unavailable(error)
                or attempt == len(GENERATION_RETRY_DELAYS)
            ):
                raise
            delay = GENERATION_RETRY_DELAYS[attempt]
            print(
                f"Script generation hit temporary Gemini 503 UNAVAILABLE; "
                f"retrying in {delay}s (attempt {attempt + 1}/"
                f"{len(GENERATION_RETRY_DELAYS) + 1})",
                flush=True,
            )
            sleeper(delay)


def main() -> None:
    if STATE_FILE.exists():
        try:
            state = json.loads(STATE_FILE.read_text())
            if state.get("date") == TODAY and state.get("status") == "uploaded":
                print(
                    f"[{TODAY}] Video je vec objavljen danas "
                    f"({state.get('title', '')}). Preskacem."
                )
                return
        except Exception:
            pass

    generation_command = [
        sys.executable,
        "pipeline/1_generate_script.py",
        "--auto-wiki",
        "--model",
        "gemini-3.5-flash-lite",
    ]
    run_generation_with_retries(generation_command)

    # 2. Render, QA i javni upload
    run([sys.executable, "pipeline/run_mvp.py", "--script-json", "temp/script.json"])
    run([
        "npx", "--prefix", "studio", "remotion", "render",
        "studio/src/index.ts", "Reel",
        "output/reel.mp4",
        "--props=temp/remotion_props.json",
        "--gl=swangle",
        "--concurrency=1",
    ])
    run([sys.executable, "pipeline/qa_checks.py"])
    run([sys.executable, "pipeline/upload_youtube.py", "--approved"])

    # 3. Zabiljezi da je danasnji upload gotov
    script_data = json.loads((ROOT / "temp" / "script.json").read_text())
    STATE_FILE.parent.mkdir(parents=True, exist_ok=True)
    STATE_FILE.write_text(
        json.dumps(
            {
                "date": TODAY,
                "status": "uploaded",
                "title": script_data.get("title", "Unknown"),
            },
            indent=2,
        )
    )
    print(f"[{TODAY}] USPJESNO OBJAVLJENO I ZABILJEZENO!")


if __name__ == "__main__":
    main()
