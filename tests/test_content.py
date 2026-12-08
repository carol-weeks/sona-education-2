# SPDX-License-Identifier: GPL-3.0-or-later
"""Checks every question. Run: python3 tests/test_content.py"""
import os
import sys
import unittest

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from sona_education_2.content import SUBJECTS  # noqa: E402


class ContentTests(unittest.TestCase):
    def test_everything(self):
        self.assertEqual(len(SUBJECTS), 10)
        seen, titles, letters = set(), set(), set("goiq")
        for s in SUBJECTS:
            letter = s.label[s.label.index("_") + 1].lower()
            self.assertNotIn(letter, letters, s.name)
            letters.add(letter)
            self.assertEqual(s.label.replace("_", ""), s.name)
            self.assertEqual(len(s.quizzes), 5, s.name)
            self.assertEqual(len(s.passages), 2, s.name)
            for quiz in s.quizzes + s.passages:
                self.assertNotIn((s.name, quiz.title), titles)
                titles.add((s.name, quiz.title))
                self.assertEqual(len(quiz.questions),
                                 10 if quiz in s.quizzes else 4, quiz.title)
                for q in quiz.questions:
                    self.assertNotIn(q.text, seen)
                    seen.add(q.text)
                    self.assertEqual(len({c.lower() for c in q.choices}), 4, q.text)
                    self.assertTrue(q.explanation.endswith((".", "!")), q.text)
        self.assertEqual(len(seen), 580)


if __name__ == "__main__":
    unittest.main()
