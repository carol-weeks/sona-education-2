# SPDX-License-Identifier: GPL-3.0-or-later
# Copyright (C) 2026  Sona Education 2 contributors
"""One app (psychology, law and so on): its quizzes and study sheets."""

from ..common import LessonView, QuizView, Section, sample_questions

CHALLENGE = "Challenge quiz"


class SubjectSection(Section):
    def __init__(self, ctx, subject):
        self.subject = subject
        self.key = subject.key
        self.title = subject.name
        self.intro = "%s. Choose a quiz." % subject.description.rstrip(".")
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
        items = []
        for n, quiz in enumerate(self.subject.quizzes, 1):
            items.append(("Quiz _%d: %s. %s." % (n, quiz.title,
                                                 self.status(quiz.title)),
                          lambda q=quiz, n=n: self.open_quiz(q, n - 1),
                          "%d questions" % len(quiz.questions)))
        last = len(items)
        items.append(("_Challenge quiz. %s." % self.status(CHALLENGE),
                      lambda: self.open_challenge(last),
                      "Ten surprise questions from all of %s" % self.title))
        items.append(("Study s_heets",
                      lambda: self.open_study(last + 1),
                      "Read or hear the questions with their answers"))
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

    def open_challenge(self, position):
        self._last = position
        self.open_activity(QuizView(
            self, CHALLENGE,
            lambda: sample_questions(self.subject.questions, 10)))

    def open_study(self, position):
        self._last = position
        self.open_activity(LessonView(
            self, [q.study_sheet() for q in self.subject.quizzes]))
