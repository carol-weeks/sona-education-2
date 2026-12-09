# SPDX-License-Identifier: GPL-3.0-or-later
"""Takes every quiz in the real window. Needs a (hidden) display, and
XDG_DATA_HOME set to an empty folder: python tests/smoke_gui.py"""
import os
import sys
import tempfile
import traceback

os.environ["SONA_EDUCATION_SILENT"] = "1"
os.environ["XDG_DATA_HOME"] = tempfile.mkdtemp(prefix="sona2-smoke-")
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

import gi  # noqa: E402

gi.require_version("Gtk", "3.0")
from gi.repository import Gtk  # noqa: E402

from sona_education_2 import app as sona  # noqa: E402
from sona_education_2.accounts import UserStore  # noqa: E402
from sona_education_2.common import Progress  # noqa: E402
from sona_education_2.content import SUBJECTS  # noqa: E402

failed = True


def pump():
    while Gtk.events_pending():
        Gtk.main_iteration()


def widgets(root):
    yield root
    if isinstance(root, Gtk.Container):
        for child in root.get_children():
            yield from widgets(child)


def unlabelled(win):
    """Every button, box and text field must have a name for readers."""
    for w in widgets(win):
        if w.get_mapped() and w.get_can_focus() and isinstance(
                w, (Gtk.Button, Gtk.Entry, Gtk.Scale, Gtk.TextView)):
            text = w.get_accessible().get_name()
            assert text, (w, w.get_toplevel().get_title())


def answer(view, right=True):
    pump()
    assert view.question_label.is_focus(), view.get_toplevel().get_focus()
    assert not any(r.get_active() for r in view.radios)
    view.on_submit()
    assert not view.answered, "nothing chosen, so it must ask"
    a = view.questions[view.index].answer
    view.radios[a if right else (a + 1) % 4].set_active(True)
    view.on_submit()
    assert view.next_btn.is_focus()


def run(application):
    win = sona.Window(application)
    win.present()
    pump()
    login = win.sections["login"]
    login.show_create()
    pump()
    unlabelled(win)
    assert win.store.validate_new("Sam", "abcd", "abce")
    win.create_profile("Sam", "secret1")
    pump()
    unlabelled(win)
    win.sign_out()
    login.choose("Sam")
    assert login.view == "pin"
    assert not win.store.verify("Sam", "wrong")
    win.sign_in("Sam")

    # Leave in the middle of a quiz, start the app afresh, and continue.
    law = win.sections["law"]
    win.open_section("law")
    law.open_quiz(law.subject.quizzes[0], 1)
    for right in (True, False, True):
        answer(law._activity, right)
        law._activity.on_next()
    saved = Progress(UserStore().user_dir("Sam"))
    assert saved.unfinished["Law: Constitutional law"]["index"] == 3
    law.back()
    pump()
    assert "Continue at question 4" in win.get_focus().get_label()
    win.progress = saved
    law.open_quiz(law.subject.quizzes[0], 0)
    assert law._activity.index == 3 and law._activity.score == 2
    while not law._activity.result_label.get_visible():
        answer(law._activity)
        law._activity.on_next()
    assert "9 out of 10" in law._activity.result_label.get_text()
    assert not win.progress.unfinished
    law._activity.on_retry()
    assert law._activity.index == 0

    count = 0
    for subject in SUBJECTS:
        section = win.sections[subject.key]
        win.open_section(subject.key)
        pump()
        unlabelled(win)
        assert win.stack.get_visible_child() is section, subject.name
        assert win.get_focus() is section.menu_box.get_children()[1]
        buttons = section.menu_box.get_children()[1:]
        assert len(buttons) == 10
        section.menu_box.get_children()[1].clicked()
        view = section._activity
        pump()
        unlabelled(win)
        for n in range(4):
            view.on_next()
        assert view.title_label.is_focus()
        section.chapter_quiz(view)
        assert section._activity.title == subject.quizzes[4].title
        section.back()
        assert "chapter 5" in section.menu_box.get_children()[1].get_label()
        section.open_textbook()
        assert section._activity.index == 4
        section.back()
        win.progress.forget_place("%s: %s" % (subject.name, subject.quizzes[4].title))
        section.show_menu()
        for n in range(1, 7):
            section.menu_box.get_children()[1 + n].clicked()
            view = section._activity
            while not view.result_label.get_visible():
                answer(view)
                view.on_next()
            pump()
            assert view.result_label.is_focus()
            assert "100 percent" in view.result_label.get_text()
            count += 1
            section.back()
            pump()
            assert win.get_focus() is section.menu_box.get_children()[1 + n]
            assert "Best score 100" in win.get_focus().get_label()
        section.menu_box.get_children()[8].clicked()
        pump()
        section._activity.on_next()
        unlabelled(win)
        section.back()
        for n in (8, 9):
            section.menu_box.get_children()[1 + n].clicked()
            pump()
            unlabelled(win)
            section.open_questions(subject.passages[n - 8])
            view = section._activity
            assert view.passage_view.get_mapped()
            unlabelled(win)
            while not view.result_label.get_visible():
                answer(view)
                view.on_next()
            section.back()
            pump()
            assert win.get_focus() is section.menu_box.get_children()[1 + n]
            assert "Best score 100" in win.get_focus().get_label()
        section.back()
        assert win.stack.get_visible_child_name() == "home"
    assert len(Progress(UserStore().user_dir("Sam")).quizzes) == 80
    for size in (1, 1):
        win.change_text_size(size)
    for theme in ("dark", "light", "yellow"):
        win.settings.set("theme", theme)
        win.apply_style()
        for page in ("progress", "settings"):
            win.open_section(page)
            pump()
            unlabelled(win)
    win.sections["settings"].on_reset()
    win.sign_out()
    win.sign_in(None)
    win.open_section("progress")
    if len(sys.argv) > 1:  # save pictures of some pages
        import time
        win.sign_in("Sam")
        for page in ("home", "law", "quiz", "progress", "settings"):
            if page == "home":
                win.go_home()
            elif page == "quiz":
                law.open_quiz(law.subject.quizzes[1], 1)
            else:
                win.open_section(page)
            end = time.time() + 1
            while time.time() < end:
                pump()
            w = win.get_window()
            from gi.repository import Gdk
            Gdk.pixbuf_get_from_window(w, 0, 0, w.get_width(), w.get_height()) \
                .savev(os.path.join(sys.argv[1], page + ".png"), "png", [], [])
    global failed
    failed = False
    print("ALL OK, %d quizzes taken" % count)


class TestApp(Gtk.Application):
    def __init__(self):
        super().__init__(application_id="org.sona.Education2.Smoke")

    def do_activate(self):
        try:
            run(self)
        except Exception:
            traceback.print_exc()
        self.quit()


TestApp().run([])
sys.exit(1 if failed else 0)
