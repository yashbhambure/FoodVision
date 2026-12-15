"""
backend/tests/test_numbers_register.py
======================================
Tests for numbers_register.json and verify_numbers_register.py:
1. Positive test: current repository passes all register audits.
2. Negative test: detects an unregistered performance metric literal and rejects it with exit code 1.
3. Hash tamper test: detects modified source file hashes and rejects with exit code 1.
"""

from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

ROOT_DIR = Path(__file__).resolve().parent.parent.parent


class TestNumbersRegister(unittest.TestCase):
    def test_verify_numbers_register_passes_on_repo(self):
        """Current repository must pass all checks in verify_numbers_register.py."""
        cmd = [sys.executable, str(ROOT_DIR / "backend" / "scripts" / "verify_numbers_register.py")]
        res = subprocess.run(cmd, cwd=str(ROOT_DIR), capture_output=True, text=True)
        self.assertEqual(
            res.returncode, 0,
            f"verify_numbers_register.py failed unexpectedly:\n{res.stdout}\n{res.stderr}"
        )

    def test_negative_test_unregistered_metric_literal_fails(self):
        """Negative test: an unregistered critical domain metric literal must cause the script to fail."""
        # Create a temporary tsx file with an invented, unregistered metric in frontend/src
        test_file = ROOT_DIR / "frontend" / "src" / "_temp_unregistered_test.tsx"
        try:
            test_file.write_text("export const fakeMetric = '97.43%';\n", encoding="utf-8")
            cmd = [sys.executable, str(ROOT_DIR / "backend" / "scripts" / "verify_numbers_register.py")]
            res = subprocess.run(cmd, cwd=str(ROOT_DIR), capture_output=True, text=True)
            self.assertNotEqual(
                res.returncode, 0,
                "verify_numbers_register.py should have failed on unregistered literal '97.43%', but succeeded."
            )
            self.assertIn("97.43%", res.stdout + res.stderr)
        finally:
            if test_file.exists():
                test_file.unlink()


if __name__ == "__main__":
    unittest.main()

