# Wild Hunt

A 3D hunting game for phones, inspired by theHunter: Call of the Wild. It runs in the browser with Three.js. There is nothing to install: open the link on your phone and play.

## How to play

| Do this | Phone | Computer |
| --- | --- | --- |
| Move | Drag your thumb on the left side of the screen. Push to the edge to run. | WASD (hold Shift to run) |
| Look | Swipe on the right side, or drag from FIRE | Mouse (click the game first) |
| Aim | Tap **AIM** (tap again to lower) | Hold right mouse button |
| Shoot | **FIRE** | Left click |
| Crouch | **CROUCH** | C |
| Reload | **RELOAD** | R |
| Harvest | **HARVEST** (appears next to a downed animal) | E |

- Animals **hear** your footsteps and **see** you moving. Crouching and moving slowly lets you get close. The *Noise* and *Seen* meters show how noticeable you are.
- Aim just behind the front leg. **Heart and lung** shots are clean kills and pay the most. Body or leg hits only wound the animal, so follow the blood trail.
- Use the right gun: the .22 is for rabbits, the .243 for deer, the .30-06 for elk and the .338 for bears.
- Wounded bears (and bears you surprise up close) **charge**.
- Spend your money in the **Shop** on new rifles, scopes, quiet boots, camo, shooting sticks and an animal tracker mini-map.
- Progress saves automatically in the browser on that device.

## Run it on your computer

```bash
npm install
npm run dev      # prints a local URL plus a Network URL you can open on your phone (same Wi-Fi)
npm run build    # makes the production version in dist/
```

## Deploy on Vercel

1. Go to <https://vercel.com/new> and sign in with GitHub.
2. Pick this repository and click **Import**.
3. Leave the settings as they are. Vercel detects Vite, and `vercel.json` sets the build command to `npm run build` and the output folder to `dist`.
4. Click **Deploy**. About a minute later you get a link like `https://wild-hunt.vercel.app`. Open it on your phone.

Every push to the repository then redeploys automatically.

**Tip:** on iPhone, tap Share, then **Add to Home Screen**. The game opens full screen like an app.

## How the code is organised

| File | What it does |
| --- | --- |
| `src/main.js` | Starts everything and runs the game loop. Handles shooting, harvesting, menus and the HUD. |
| `src/terrain.js` | Builds the 1 km² landscape (hills, lakes, edge mountains) from noise, and answers "how high is the ground here?" |
| `src/world.js` | Sky, sun, water, trees, rocks, bushes, wind-blown grass, tree collisions and bullet blocking |
| `src/deerModel.js` | Loads the detailed deer model (`public/models/deer.glb`), finds its legs, neck, head and antlers, and animates them in the shader (the model has no skeleton) |
| `src/rifleModel.js` | Loads the detailed rifle (`public/models/rifle.glb`) for the gun in your hands, with the scope shown only once you've bought one |
| `src/animals.js` | Deer, elk, bears and rabbits: their models, hidden hit zones, senses and behaviour (wander, graze, alert, flee, charge) |
| `src/player.js` | Walking, running, crouching, and how loud and visible you are |
| `src/controls.js` | Touch joystick, swipe-to-look, buttons, keyboard and mouse |
| `src/weapons.js` | The guns and gear for sale, ammo and reloading, and the rifle model in your hands |
| `src/save.js` | Saves and loads progress with `localStorage` |
| `src/audio.js` | Gunshots, echo, wind and birds, all made in code (no sound files) |
| `src/ui.js` | Shop, trophy room, compass, mini-map and pop-up messages |

Graphics can be switched between **Low** and **High** in Settings. Phones default to Low for a smoother frame rate.

## 3D models

The deer is **"Realistic Whitetailed deer / free commercial use"** by [avatarka](https://sketchfab.com/gregsometimes) ([Sketchfab](https://sketchfab.com/3d-models/realistic-whitetailed-deer-free-commercial-use-d8192bb6909042a0b8ba08774358a8f1)), licensed under [CC-BY-4.0](http://creativecommons.org/licenses/by/4.0/). It was turned to face forward, scaled, cut down from 39,000 to about 7,900 triangles and its texture shrunk from 4096 px to 1024 px (619 KB). The model has no skeleton, so the game finds its legs, neck, head and antlers when it loads and moves them in the shader. Female deer use the same model with the antlers hidden. If loading fails, the game falls back to the simple blocky deer. The original licence is in `public/models/deer-license.txt`.

The gun in your hands is **"Hunting Rifle"** by [Charlie Tinley](https://sketchfab.com/Tnkii) ([Sketchfab](https://sketchfab.com/3d-models/hunting-rifle-5df7cc598b134b1cb19d41669df05c4b)), licensed under [CC-BY-4.0](http://creativecommons.org/licenses/by/4.0/). Its textures were shrunk from 4096 px to 1024/512 px (896 KB in total). All four guns use it with a different wood tint and length. The original licence is in `public/models/rifle-license.txt`, and the credit is also shown on the game's How to Play screen.
