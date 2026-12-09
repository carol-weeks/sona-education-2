#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Write mobile/www/content.js, so that the Android and Windows versions have
exactly the same quizzes as the Linux version. Run after changing a quiz."""
import json
import os
import sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
sys.path.insert(0, ROOT)
sys.dont_write_bytecode = True

from sona_education_2 import __version__  # noqa: E402
from sona_education_2.content import SUBJECTS  # noqa: E402

data = {"version": __version__, "subjects": [
    {"name": s.name, "desc": s.description, "quizzes": [
        {"title": z.title, "sheet": z.study_sheet(), "qs": [
            {"q": q.text, "c": q.choices, "a": q.answer, "e": q.explanation}
            for q in z.questions]} for z in s.quizzes], "chapters": s.chapters, "passages": [
        {"title": p.title, "text": p.text, "qs": [
            {"q": q.text, "c": q.choices, "a": q.answer, "e": q.explanation}
            for q in p.questions]} for p in s.passages]} for s in SUBJECTS]}
with open(os.path.join(ROOT, "mobile", "www", "content.js"), "w",
          encoding="utf-8") as fh:
    fh.write("// Made by tools/export_content.py. GPL-3.0-or-later.\n")
    fh.write("const CONTENT = %s;\n" % json.dumps(data, ensure_ascii=False))
print("content.js written")
