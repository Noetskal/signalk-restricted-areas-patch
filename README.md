# signalk-restricted-areas-patch

Patch für das Signal-K-Plugin [signalk-restricted-areas](https://github.com/dirkwa/signalk-restricted-areas) **1.1.0**.
Statt nur „restricted area“ steht im Alarm, was für wen gilt.

## Installieren

Auf dem Signal-K-Rechner ausführen, mit dem Benutzer, unter dem Signal K läuft. Danach Signal K neu starten.

```sh
npx --allow-git=all github:Noetskal/signalk-restricted-areas-patch --quiet
```

npm 12 und neuer lädt Pakete von GitHub nur mit `--allow-git=all`.

| Option | Wirkung |
|---|---|
| ohne | Regeln in jeder Meldung |
| `--quiet` | zusätzlich kein Alarm für Zonen, in denen für die ausgewählten Aktivitäten kein Verbot und keine Einschränkung eingetragen ist |
| `--undo` | Original wiederherstellen |

Liegt der Signal-K-Ordner nicht unter `~/.signalk`:

```sh
SIGNALK_NODE_CONFIG_DIR=/pfad/zu/.signalk npx --allow-git=all github:Noetskal/signalk-restricted-areas-patch --quiet
```

## Nach einem Plugin-Update

Ein Update des Plugins überschreibt den Patch. Den Befehl dann noch einmal ausführen.
Bei einer anderen Version als 1.1.0 bricht der Patch ab und ändert nichts.

## Wichtig

- „keine Angabe“ heißt **nicht** „erlaubt“.
- Mit `--quiet` bleiben auch Zonen stumm, deren Verbot nur im Text steht, z. B. einige Ankerverbote.
- Die Gruppen in `[Klammern]` werden über Stichwörter erkannt und können falsch sein. Es zählt der Satz dahinter.
- Lange Texte werden gekürzt.
- Die Daten (ProtectedSeas Navigator, CC BY 4.0) sind nicht rechtsverbindlich.
