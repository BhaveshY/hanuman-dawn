# Hanuman · Child of the Wind

[Play Chapter I](https://hanuman-child-of-the-wind.netlify.app/) · [Controls](#moving-through-the-forest) · [Local setup](#play-locally) · [Credits and licences](CREDITS.md)

![Bal Hanuman watching a butterfly in Anjana’s grove](docs/title.jpg)

Anjana asks her son to pick eight mangoes. A stolen basket sets off a chase through the orchard, a river crossing and a climb to the crown of the Great Banyan. At dawn, one last golden fruit comes into view.

*Child of the Wind* is a standalone third-person adventure built with Three.js, WebGL 2 and Web Audio. All three acts of Chapter I run in the browser. The game loads its art, music, English dialogue and illustrated Kathā stories from the same site.

## Playing the game

Use a desktop browser with hardware acceleration for the best experience. Choose **Begin** to start with sound. Choose **Settings** to turn on English subtitles. Progress stays in this browser on this device. The public game and the local version have separate saves.

On a phone, open **Settings → Test sound** to hear a temple bell. The same check is in the pause menu under **Sound & picture**. Check **Master** and **Mute** if it is disabled. If the browser interrupts playback, tap **Enable sound** or touch the game to restore it. You can reload the same URL without clearing your save.

## Play locally

Use Node.js 24 and npm. The finished meshes, textures, animation data, audio and baked lighting are included. A separate campaign checkout, API keys and modelling software are unnecessary.

```sh
git clone https://github.com/BhaveshY/hanuman-dawn.git
cd hanuman-dawn
npm ci
npm start
```

Open [the chapter](http://127.0.0.1:4466/). Click **Begin** to unlock sound. On desktop, Begin, Continue and Resume capture the mouse for free look. Press **Esc** to pause and release the cursor. If capture is unavailable, mouse movement inside the game still turns the camera. The default distance is Medium. A saved distance takes priority. The opening can be skipped with Space, A or the skip button. **Esc** pauses it. For the English subtitles, open **Settings** on the title screen or **Sound & picture** from pause. There are independent level controls for the voices, music, environment and effects. Camera distance, motion, sensitivity, the minimap, guide leaves, assisted following and internal resolution are adjustable.

The browser stores the last resting place and the Kathā collection locally. Use the same browser profile and URL to resume. **Continue** resumes a journey. A fresh journey keeps the stories you have found. A different browser or port starts a separate save.

### Finding the way

The map turns with the camera. The ivory arrow points the way Hanuman faces. Gold marks the next destination, with a second mark for a landing across water or a gap. A raised or lowered mark points to a different height. Nearby feathers appear in turquoise. During an encounter, the map shows approaching figures in red and leaves identifying a mirage to the player. The map fades out for the story and the last few steps towards the sun. **Minimap** and **Guide leaves** are independent settings.

### Picture and motion

One continuous lighting treatment carries through the three acts. The skin and cloth respond to the time of day, the objects in the characters’ hands and the people around them. The 3D image uses movement from recent frames to keep fine edges steady. Lettering, the minimap and the painted shadow story stay outside that filter. Adjust **Camera motion** and **Camera distance** in settings. **Render resolution** defaults to a Full HD pixel budget (1920 × 1080) on desktop and tablets, and 84% scale on phones. A saved choice takes priority. Ultra (2560 × 1440) and lighter settings are available on all devices. Phones show a desktop recommendation before play. The 3D view respects the display’s pixel density and aspect ratio. The art and lighting are the same at every scale. The player regains movement and camera control after staged dialogue. Short calls during traversal leave the controls active.

### Moving through the forest

| Action | Keys or mouse | Standard controller | Touch |
| --- | --- | --- | --- |
| Move | WASD | Left stick | Slide on the left |
| Walk or run | X or Shift | Light tilt or RT | Short or long slide |
| Look | Move the mouse or use arrows | Right stick | Swipe on the right |
| Camera distance | V or wheel | Y | Settings |
| Face the path | C | R3 | Double-tap the right side |
| Jump, ride the wind or pull up | Space | A | Jump |
| Reach, give, tag or lift | E | X | Hand |
| Climb a tree | E then WASD | X then left stick | Hand then slide |
| Return to the same branch from a tail catch | Space | A | Jump |
| Jump down from a tail catch | E or S + Space | X or ↓ + A | Hand or slide down + Jump |
| Swim and spring out | WASD then Space | Left stick then A | Slide then Jump |
| Hold a vine | Hold E | Hold X | Hold Hand |
| Ask the wind or counter a mirage | F | LB | Wind |
| Strike or hold to gather wind | J or click | RB | Gada |
| Pause | Esc | Menu | Ⅱ |

On large trees, Hanuman can catch a high branch with his tail. Steer along the limb to build a swing. You can step or jump off crossing logs and roots freely. Jump to return to the same branch. Press Reach or hold down and jump to spring clear and steer toward the ground. On a trunk, press Reach to let go, or jump to push off. If a branch is within reach, jumping toward it pulls Hanuman up. On a swing, release your hold to let go. A second press of jump can spend the wind from a luminous mango while airborne. During an encounter, make four clean contacts to earn the two-handed leap. Use the wind when a mirage closes in. At the crown, the last leap is yours.

Collect the eight feathers to open the illustrated Kathā stories in the pause menu. Each has a spoken version. Leave room to look around for the shrine, animals and small diversions away from the guide leaf.

## Build for production

Stop the development server before starting the preview. Both use port 4466 by default.

```sh
npm run build
npm run preview
```

The build produces a self-contained `dist/` directory and a file manifest with SHA-256 digests in `.cache/manifest.json`. Serve the full directory over HTTP, including the credits and licences. The build excludes development cameras and the test interface. To prepare a static folder with Netlify headers, run `node tools/public-build.mjs` after building. It checks the files and writes `.cache/release/web/` locally. It does not publish to the live game.

## End-to-end play

The browser playthrough uses Playwright Chromium with ANGLE Metal on an Apple Silicon Mac, Python 3 and the production build. Stop any preview server first. From the project root, run

```sh
npx playwright install chromium
npm run build
npm run e2e
```

The short run covers the title, settings, opening story, movement and pause. Run `FULL=1 WATCH=1 npm run e2e` to watch the introduction and play through to sunrise using the visible prompts and keyboard controls. Reports stay in `evidence/`. The local launcher serializes browser work and shares the browser slot when the companion campaign is installed alongside this checkout.

## Where the chapter lives

- [Journey](src/play/journey.js) owns the story state and checkpoint. [Story](src/play/story.js) places the route. [Motor](src/play/motor.js), [footing](src/play/footing.js), [climbing](src/play/climb.js), [swinging](src/play/swing.js), [input](src/play/input.js) and [camera](src/play/view.js) supply the movement rules.
- [Actor](src/cast/actor.js) poses the skeleton. [Stride](src/cast/stride.js), [climber](src/cast/climber.js), [tail contact](src/cast/tail-contact.js) and the other performance modules share the world coordinates and [scale](src/scale.js) used by the game. Follow the [landing test](tests/landing.test.mjs) when changing a transition that hands control to the player.
- [Bearings](src/play/bearings.js) selects the next passage, handhold and landing. The [minimap](src/minimap.js) reads the same moving surfaces as the motor, over a [terrain plan](src/map-ground.js) and [routes above ground](src/map-level.js).
- [Origin](src/prologue/origin.js) directs the shadow theatre, the cloth and the entrance. The [cue sheet](src/prologue/cues.js) keeps the spoken lines, effects and staging on a common clock.
- [Lens](src/film/lens.js), [lighting](src/film/light.js) and [sound](src/film/sound.js) render and mix the world. The optional [lighting and river bake](tools/relight.mjs) uses Apple Silicon, Clang, Python with NumPy and Pillow, and Playwright. Run it only when regenerating those assets.
- Read [Direction](docs/DIRECTION.md) for the staging and [Credits](CREDITS.md) for the art, recordings, voices and references.

## Rights and attribution

Original game code and artwork © 2026 Bhavesh Yeole. All rights reserved. Third-party components and assets retain their respective licences. See [Credits](CREDITS.md) and [licence texts](art/licences/). References to raw materials under `source/` in the credits refer to the private production archive. This checkout includes the finished assets needed to build and play Chapter I.
