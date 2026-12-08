# SPDX-License-Identifier: GPL-3.0-or-later
{ lib
, stdenv
, python3
, gtk3
, gobject-introspection
, wrapGAppsHook3
, at-spi2-core
, adwaita-icon-theme
, gsettings-desktop-schemas
, speechd
, espeak-ng
}:

let
  pythonEnv = python3.withPackages (ps: [ ps.pygobject3 ]);
in
stdenv.mkDerivation {
  pname = "sona-education-2";
  version = "1.2.0";

  src = lib.fileset.toSource {
    root = ./.;
    fileset = lib.fileset.unions [ ./sona_education_2 ./data ./README.md ./LICENSE ];
  };

  nativeBuildInputs = [ wrapGAppsHook3 gobject-introspection ];
  buildInputs = [
    gtk3
    at-spi2-core
    adwaita-icon-theme
    gsettings-desktop-schemas
    pythonEnv
  ];

  dontBuild = true;
  dontConfigure = true;

  installPhase = ''
    runHook preInstall

    mkdir -p $out/share/sona-education-2 $out/bin \
             $out/share/applications $out/share/doc/sona-education-2
    cp -r sona_education_2 $out/share/sona-education-2/
    install -Dm644 data/org.sona.Education2.desktop \
      $out/share/applications/org.sona.Education2.desktop
    install -Dm644 data/org.sona.Education2.svg \
      $out/share/icons/hicolor/scalable/apps/org.sona.Education2.svg
    install -Dm644 README.md $out/share/doc/sona-education-2/README.md
    install -Dm644 LICENSE $out/share/doc/sona-education-2/LICENSE

    cat > $out/bin/sona-education-2 <<EOF
    #!${stdenv.shell}
    export PYTHONPATH=$out/share/sona-education-2:\$PYTHONPATH
    exec ${pythonEnv}/bin/python3 -m sona_education_2 "\$@"
    EOF
    chmod +x $out/bin/sona-education-2

    runHook postInstall
  '';

  # Speech tools (spd-say / espeak-ng) must be on PATH at runtime.
  preFixup = ''
    gappsWrapperArgs+=(--prefix PATH : ${lib.makeBinPath [ speechd espeak-ng ]})
  '';

  meta = with lib; {
    description = "Accessible quizzes in ten subjects for blind and sighted learners";
    license = licenses.gpl3Plus;
    platforms = platforms.linux;
    mainProgram = "sona-education-2";
  };
}
