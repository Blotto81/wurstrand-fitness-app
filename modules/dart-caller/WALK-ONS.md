# MC & Walk-ons

301, 501 and solo/team Cricket share the same optional opening. The checkbox is off for each new setup; an explicit opening starts the sequence, not a rematch or a restored game. Both modes show the actual prepared throwing order. Only when the opening ends (or is skipped) does the existing game start, persist and start measuring time.

## Add a personal walk-on
1. Produce the final, shortened audio mix (crowd builds, player's song quietly under the MC, song rises at the end). Keep speech intelligible and volume consistent between MCs. Use an owned/cleared recording and music; no live downloading of songs in the app.
2. Place the mix in `modules/dart-caller/walk-ons/`, e.g. `fabi-hartmut-de-01.mp3`.
3. Add a row to `dart-walkon-catalog.js`:
   ```js
   { player: "fabi", mc: "Hartmut", language: "de",
     src: "modules/dart-caller/walk-ons/fabi-hartmut-de-01.mp3" }
   ```
   Player keys match case-insensitive selected names. `language` is `de` or `en`. Use the same MC name for alternate takes/languages so each MC gets equal base probability. Each player draws an MC independently, then a recording from that MC; consecutive players may draw the same MC.
4. Commit the finished file AND updated catalog together. Use a unique filename for new/remixed audio (avoids stale PWA media caching). Update the PWA version for changed application files. The app does not scan directories, so unregistered files are not offered.

Personal recordings are optional. If none are available or a file fails to load, the app announces just the name with device speech (or briefly shows the name if speech is unavailable). Audio blocked by browser autoplay policy can be started manually. Everyone can skip the current walk-on, or go straight to the game. There is a 2.5-second pause between naturally completed walk-ons.

The opening is purely audiovisual and adds no darts, wins, activities, points, awards or statistics. No birthday, Christmas, Wrapped or insights archive changes are appropriate.
