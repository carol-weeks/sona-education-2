# SPDX-License-Identifier: GPL-3.0-or-later
# Copyright (C) 2026  Sona Education 2 contributors
"""One app (psychology, law and so on): its textbook, quizzes, passages and study sheets."""

from gi.repository import GLib

from ..common import LessonView, QuizView, Section, sample_questions, shuffled

CHALLENGE = "Challenge quiz"


class SubjectSection(Section):
    def __init__(self, ctx, subject):
        self.subject = subject
        self.key = subject.key
        self.title = subject.name
        self.intro = "%s. Choose the textbook, a quiz, or a passage." % subject.description.rstrip(".")
        self._last = 0
        super().__init__(ctx)

    def status(self, title):
        """How the learner is doing on a quiz, in words."""
        name = "%s: %s" % (self.title, title)
        saved = self.ctx.progress.unfinished.get(name)
        best = self.ctx.progress.quizzes.get(name)
        words = []
        if saved:
            words.append("Continue at question %d" % (saved["index"] + 1))
        if best:
            words.append("Best score %d percent" % best["percent"])
        return ". ".join(words) or "Not started"

    def build_menu(self):
        mark = self.ctx.progress.bookmarks.get(self.title)
        items = [("Text_book. %s." % (
            "Not started" if mark is None else
            "Continue at chapter %d" % (mark + 1)),
            self.open_textbook,
            "%d chapters, one for each quiz" % len(self.subject.chapters))]
        for n, quiz in enumerate(self.subject.quizzes, 1):
            items.append(("Quiz _%d: %s. %s." % (n, quiz.title,
                                                 self.status(quiz.title)),
                          lambda q=quiz, n=n: self.open_quiz(q, n),
                          "%d questions" % len(quiz.questions)))
        last = len(items)
        items.append(("_Challenge quiz. %s." % self.status(CHALLENGE),
                      lambda: self.open_challenge(last),
                      "Ten surprise questions from all of %s" % self.title))
        items.append(("Study s_heets",
                      lambda: self.open_study(last + 1),
                      "Read or hear the questions with their answers"))
        for n, p in enumerate(self.subject.passages, 1):
            items.append(("Passage %d: %s. %s." % (
                n, p.title, self.status(p.quiz_title)),
                lambda p=p, at=len(items): self.open_passage(p, at),
                "Read or hear a passage, then answer %d questions"
                % len(p.questions)))
        self.set_menu(self.intro, items)
        # Come back to the button the learner used last.
        self._first = self.menu_box.get_children()[1 + self._last]

    def on_show(self):
        self._last = 0
        super().on_show()

    def show_menu(self):
        self.build_menu()
        super().show_menu()

    def open_quiz(self, quiz, position):
        self._last = position
        self.open_activity(QuizView(
            self, quiz.title,
            lambda: sample_questions(quiz.questions, len(quiz.questions))))

    def open_textbook(self):
        self._last = 0
        name = self.title
        chapters = self.subject.chapters
        mark = self.ctx.progress.bookmarks.get(name, 0)
        view = LessonView(
            self, [("Chapter %d: %s" % (n, title), text)
                   for n, (title, text) in enumerate(chapters, 1)],
            extra=("Take this chapter's _quiz",
                   # After the click ends, as the button itself goes away.
                   lambda: GLib.idle_add(self.chapter_quiz, view)),
            kind="Chapter", start=min(mark, len(chapters) - 1),
            on_page=lambda i: self.ctx.progress.keep_bookmark(name, i))
        self.open_activity(view)

    def chapter_quiz(self, view):
        self.open_quiz(self.subject.quizzes[view.index], view.index + 1)
        return False

    def open_passage(self, passage, position):
        self._last = position
        self.open_activity(LessonView(
            self, [(passage.title, passage.text)],
            extra=("Answer the _questions",
                   # After the click ends, as the button itself goes away.
                   lambda: GLib.idle_add(self.open_questions, passage))))

    def open_questions(self, passage):
        self.open_activity(QuizView(
            self, passage.quiz_title,
            lambda: [shuffled(q) for q in passage.questions],
            passage=passage))
        return False

    def open_challenge(self, position):
        self._last = position
        self.open_activity(QuizView(
            self, CHALLENGE,
            lambda: sample_questions(self.subject.questions, 10)))

    def open_study(self, position):
        self._last = position
        self.open_activity(LessonView(
            self, [q.study_sheet() for q in self.subject.quizzes]))
