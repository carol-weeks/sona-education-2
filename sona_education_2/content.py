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
The textbooks folder has a file of the same name for each subject, with one
chapter for each quiz, in the same order: a "# Quiz title" line and paragraphs.
No GTK here, so the phone and Windows versions can use it too.
"""

import os

from .model import Question

FOLDER = os.path.join(os.path.dirname(__file__), "subjects")
TEXTBOOKS = os.path.join(os.path.dirname(__file__), "textbooks")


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
        self.chapters = []  # (title, text), one for each quiz

    @property
    def questions(self):
        return [q for quiz in self.quizzes for q in quiz.questions]


def load_textbook(path, subject):
    with open(path, encoding="utf-8") as fh:
        for block in ("\n" + fh.read()).split("\n# ")[1:]:
            title, text = block.split("\n", 1)
            subject.chapters.append((title.strip(), text.strip()))
    if [c[0] for c in subject.chapters] != [q.title for q in subject.quizzes]:
        raise ValueError("%s: chapters do not match the quizzes" % path)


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
        load_textbook(os.path.join(TEXTBOOKS, name), subject)
    return subjects


SUBJECTS = load()
