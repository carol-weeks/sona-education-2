# SPDX-License-Identifier: GPL-3.0-or-later
# Copyright (C) 2026  Sona Education 2 contributors
"""Plain data types. No GTK here, so content can be exported for the phone and
Windows versions without a desktop."""


class Question:
    def __init__(self, text, choices, answer, explanation=""):
        self.text = text
        self.choices = list(choices)
        self.answer = answer  # index into choices
        self.explanation = explanation
