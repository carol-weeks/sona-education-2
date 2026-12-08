# SPDX-License-Identifier: GPL-3.0-or-later
# Copyright (C) 2026  Sona Education 2 contributors
"""The quizzes, read from the text files in the subjects folder.

The first line of a file describes the app:
  @ key | name | button label (the letter after _ is the Alt key) | description
Then each quiz is a title line and its questions:
  # Quiz title
  question | right answer | wrong | wrong | wrong | explanation
After the quizzes come reading passages, each followed by its questions:
  > Passage title | text, with \\n\\n between paragraphs
No GTK here, so the phone and Windows versions can use it too.
"""

import os

from .model import Question

FOLDER = os.path.join(os.path.dirname(__file__), "subjects")


class Quiz:
    def __init__(self, title):
        self.title = title
        self.questions = []

    def study_sheet(self):
        return (self.title, "\n\n".join(
            "%d. %s\nAnswer: %s. %s" % (
                n, q.text, q.choices[q.answer].rstrip("."), q.explanation)
            for n, q in enumerate(self.questions, 1)))


class Passage(Quiz):
    def __init__(self, title, text):
        super().__init__(title)
        self.text = text
        self.quiz_title = "Passage: " + title


class Subject:
    def __init__(self, key, name, label, description):
        self.key = key
        self.name = name
        self.label = label
        self.description = description
        self.quizzes = []
        self.passages = []

    @property
    def questions(self):
        return [q for quiz in self.quizzes for q in quiz.questions]


def load(folder=FOLDER):
    subjects = []
    for name in sorted(os.listdir(folder)):
        if not name.endswith(".txt"):
            continue
        subject = None
        with open(os.path.join(folder, name), encoding="utf-8") as fh:
            for number, line in enumerate(fh, 1):
                line = line.strip()
                if not line:
                    continue
                where = "%s line %d: %s" % (name, number, line)
                if line[0] == "#":
                    subject.quizzes.append(Quiz(line[1:].strip()))
                    continue
                if line[0] == ">":
                    title, text = line[1:].split("|")
                    subject.passages.append(Passage(
                        title.strip(), text.strip().replace("\\n", "\n")))
                    continue
                parts = [p.strip() for p in line.lstrip("@").split("|")]
                if len(parts) != (4 if line[0] == "@" else 6) \
                        or not all(parts):
                    raise ValueError(where)
                if line[0] == "@":
                    subject = Subject(*parts)
                    subjects.append(subject)
                else:
                    (subject.passages or subject.quizzes)[-1].questions.append(
                        Question(parts[0], parts[1:5], 0, parts[5]))
    return subjects


SUBJECTS = load()
