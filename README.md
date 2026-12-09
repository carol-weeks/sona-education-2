# Sona Education 2

Ten college level learning apps in one, with **580 questions**, for **blind and sighted students**.
Built with Python and **GTK 3**, packaged for **NixOS**. Free software under the
**GNU GPL v3 or later**.

## The apps

Every app is written at the level of college courses, from introductory to upper level:
Psychology, Creative Writing, Law, Accounting, History, Math and Science, Social Sciences,
Technology, Home Economics, and Physicians. Each one has:

* a textbook with five chapters, one for each quiz, that remembers your place
* five quizzes of ten questions, with an explanation after every answer
* a challenge quiz of ten surprise questions
* two reading passages, each with four questions
* study sheets to read or hear

Law and Physicians are for learning only. They are not legal or medical advice.

## Sign in and keep your progress

Pick a profile, create one (the password is optional), or continue as a guest. Best scores,
settings and your place in unfinished quizzes are saved after every answer, so you can leave
in the middle of a quiz and continue later. Everything stays on your own device, and each
device keeps its own profiles. Passwords are stored only as salted hashes. They are a simple
lock for shared devices, not strong security, and a forgotten one cannot be recovered.

## Download for Android and Windows

Get these from the Releases page on GitHub:

* **Android 8 or newer**: `SonaEducation2.apk`, made for TalkBack. It needs no internet and asks for no permissions.
* **Windows 10 and 11**: `SonaEducation2-Setup.exe`, made for NVDA, JAWS and Narrator. It is
  not signed, so Windows may warn you: choose More info, then Run anyway.
  `SonaEducation2-Windows.zip` needs no installing: unpack it and start `SonaEducation2.exe`.

GTK 3 gives Windows screen readers nothing to read, so the Android and Windows versions
share accessible pages in `mobile/www`, with the same quizzes.

## Run or install on NixOS

```bash
nix-build && ./result/bin/sona-education-2    # or, with flakes: nix run .
bash scripts/install.sh                       # install into your user profile
```

## Keyboard

* **Tab**, **Shift+Tab** and **Enter**, or **Alt** with an underlined letter. **Escape** goes back.
* In a quiz, **1 to 4** or **A to D** choose an answer and **Enter** submits it.
* On Linux, **F1** is help, **F5** repeats the last message, **Ctrl+Home** goes to the main menu,
  **Ctrl+plus** and **Ctrl+minus** change the text size, and **Ctrl+Q** quits.

There are three text sizes, three high contrast color choices, and a built-in voice that stays
off when a screen reader is running.

## Changing the quizzes and building

The quizzes and passages are plain text files in `sona_education_2/subjects` and the textbooks in `sona_education_2/textbooks`. Check them with
`python3 tests/test_content.py`. The other versions are built with:

```bash
cd mobile/android && nix-shell sdk.nix --run ./build.sh
nix-shell -p curl unzip zip nsis librsvg imagemagick python3 --run windows/build.sh
```

## License

Copyright (C) 2026 Sona Education 2 contributors. Licensed under the GNU General Public
License, version 3 or later. The full text is in `LICENSE`.
