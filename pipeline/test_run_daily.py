from __future__ import annotations

import subprocess
from unittest import TestCase

from pipeline.run_daily import (
    GENERATION_RETRY_DELAYS,
    run_generation_with_retries,
)


class DailyRetryTests(TestCase):
    def test_retries_temporary_503_with_configured_delays(self) -> None:
        command = ["python", "pipeline/1_generate_script.py"]
        calls = 0
        sleeps: list[float] = []

        def runner(_command: list[str], *, capture_output: bool = False) -> None:
            nonlocal calls
            calls += 1
            self.assertTrue(capture_output)
            if calls == 1:
                raise subprocess.CalledProcessError(
                    1,
                    command,
                    stderr="503 UNAVAILABLE: temporary backend overload",
                )

        run_generation_with_retries(command, runner=runner, sleeper=sleeps.append)

        self.assertEqual(calls, 2)
        self.assertEqual(sleeps, [GENERATION_RETRY_DELAYS[0]])

    def test_does_not_retry_non_503_failures(self) -> None:
        calls = 0
        sleeps: list[float] = []

        def runner(command: list[str], *, capture_output: bool = False) -> None:
            nonlocal calls
            calls += 1
            raise subprocess.CalledProcessError(
                1,
                command,
                stderr="403 PERMISSION_DENIED",
            )

        with self.assertRaises(subprocess.CalledProcessError):
            run_generation_with_retries(
                ["python", "pipeline/1_generate_script.py"],
                runner=runner,
                sleeper=sleeps.append,
            )

        self.assertEqual(calls, 1)
        self.assertEqual(sleeps, [])

    def test_fails_after_all_503_retry_delays(self) -> None:
        calls = 0
        sleeps: list[float] = []

        def runner(command: list[str], *, capture_output: bool = False) -> None:
            nonlocal calls
            calls += 1
            raise subprocess.CalledProcessError(
                1,
                command,
                stderr="503 UNAVAILABLE",
            )

        with self.assertRaises(subprocess.CalledProcessError):
            run_generation_with_retries(
                ["python", "pipeline/1_generate_script.py"],
                runner=runner,
                sleeper=sleeps.append,
            )

        self.assertEqual(calls, len(GENERATION_RETRY_DELAYS) + 1)
        self.assertEqual(sleeps, list(GENERATION_RETRY_DELAYS))


if __name__ == "__main__":
    import unittest

    unittest.main()
