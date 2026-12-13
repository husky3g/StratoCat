# StratoCat — Android + AdMob Conversion Blueprint

Use this document when converting **StratoCat** from its React + Vite + Three.js web codebase into a native Android app (Kotlin/Jetpack Compose + SceneView/Filament/OpenGL OR Capacitor Android wrapper) with **Google AdMob** and **Firebase**.

---

## 1. Core Concept & Gameplay Loop
- **Title:** StratoCat — 3D Sky Jumper
- **Genre:** Vertical endless platformer (Doodle Jump style in 3D, portrait orientation).
- **Lives:** 9 lives per run (`maxLives = 9`). Falling below the climb floor ends the run immediately; hitting a hazard or lightning deducts 1 life (or deflects cleanly while Bubble Shield is active) and bounces the cat upward with brief invulnerability.
- **Controls:**
  - Accelerometer / Tilt steering (with adjustable sensitivity `0.6x–2.0x` and "Zero / Calibrate Tilt" option).
  - Touch drag / tap left-right steering fallback.
- **Physics Constants (Web reference):**
  - `GRAVITY = 28` (scaled by `zone.gravityScale`, `0.90–1.02`)
  - `JUMP_VY = 16.5`, `SPRING_VY = 26.5`, `ROCKET_VY = 28.0`
  - `PLAYFIELD_HALF_WIDTH = 5.4`, `ALTITUDE_SCALE = 3.0`
  - `CLOUD_CEILING_ALTITUDE = 600` (m), `PLUTO_ABDUCTION_ALTITUDE = 3550` (m)

---

## 2. Platforms, Collectibles & Power-Ups
- **Platforms:**
  - `solid` — standard bouncy platform themed to current world & atmospheric zone.
  - `moving` — horizontal oscillating platform with glowing side thrusters.
  - `fragile` — semi-transparent cracked platform that breaks & falls after 1 bounce.
  - `spring` — topped with a coil & pad launching the cat with `SPRING_VY`.
- **Collectibles & Beneficial Power-Ups (all framed in a glowing GREEN ring):**
  - **Gold Coins** — persistent currency spent in the Dress Up / Wardrobe shop.
  - **Rocket Boots** (`3.5s`) — high-speed vertical boost (`ROCKET_VY`), ignores wind/hazards.
  - **Coin Magnet** (`8.0s`) — pulls nearby coins toward the cat.
  - **Bubble Shield** (`8.0s`) — 3D heater-shield icon pickup; renders a translucent blue bubble around the cat and deflects hazard/lightning hits for the full 8-second timer (HUD displays countdown bar).
  - **Fish** — restores `+1` life (or grants `+5` coins if already at 9/9 lives).

---

## 3. Hazards & Atmospheric Progression
- **Hazards:**
  - **Cucumber** — oscillating green bumpy cucumber inside a glowing **RED** danger ring.
  - **Spike Ball (`mine`)** — oscillating spiky core (no red ring), world-themed colors.
  - **Swirling Black Hole (`vortex`)** — jet-black event horizon core with crimson rim and 3 spinning violet spiral suction arms; pulls the cat horizontally when nearby.
  - **Lightning** — spawns **only** between `260m` and `600m` (`CLOUD_CEILING_ALTITUDE`), showing a vertical yellow telegraph beam + `"Zap!"` top marker for `1.2s` before striking.
  - **Falling Flaming Meteors** — begin spawning **above the clouds** (`>= 600m`), no red ring. Show a `1.45s` translucent orange trajectory guide beam + `"Meteor!"` HUD marker, then descend slowly at a diagonal angle with the fiery flame tail locked behind the velocity vector.
- **Wind Gusts:** Start at `>= 140m` with 3D wind streaks and a top banner showing direction.
- **Atmospheric Zones & Solar System Backdrop (`minAltitude` in meters):**
  - `0m`: Lower Sky (uses selected World Theme colors/props)
  - `190m`: Cloud Kingdom
  - `380m`: Storm Clouds (rain + lightning)
  - `600m`: Aurora Stratosphere (aurora ribbons, hail, meteors start, clouds & lightning stop)
  - `850m`: Lunar Orbit (Moon)
  - `1150m`: Mercury Scorch
  - `1450m`: Venus Haze
  - `1750m`: Mars Red Sky
  - `2050m`: Jupiter Storm
  - `2350m`: Saturn Rings
  - `2650m`: Uranus Ice
  - `2950m`: Neptune Deep
  - `3250m`: Pluto Frontier
- **Secret Ending (`3550m`):** Passing Pluto triggers a **UFO Tractor Beam** abduction sequence that levitates the cat into a hovering saucer and unlocks the secret **Alien Cat** skin (`alien_cat`).

---

## 4. Cosmetics & Economy (10x Scaled Prices)
### Cat Skins (16)
- Free: `ginger_tabby` (0), `orange_cat` (0)
- Unlockable: `black_cat` (300), `white_cat` (300), `sphynx_cat` (600, slender + sculpted wrinkles), `tuxedo` (800), `evil_jerry` (900, black cat with airplane ears, narrowed lime eyes, twin bottom fangs), `strawberry_milk` (1200), `mint_matcha` (1500), `siamese_cloud` (1800), `calico_comet` (2800), `cyber_meow` (4500), `astro_kitty` (7000), `solar_lynx` (10000), `cosmic_nebula` (14000)
- Secret Unlock Only: `alien_cat` (green slender alien cat with cat ears & alien face, unlocked past Pluto)

### Accessories (22)
- Free: `none` (0), `party_cone` (0)
- Paid: `propeller_cap` (600), `pilot_goggles` (800), `plunger_hat` (950), `poop_hat` (1000), `traffic_cone` (1100), `angel_wings` (1100), `ice_cream_hat` (1200), `bat_wings` (1300), `duck_hat` (1350), `witch_hat` (1500), `tinfoil_hat` (1600), `chef_hat` (1700), `cyber_visor` (1850), `banana_suit` (2000), `knight_helmet` (2200), `top_hat` (2600), `astro_dome` (3200), `solar_crown` (3600), `royal_crown` (4200), `cosmic_halo` (4800)

### World Themes (5)
- Free: `classic` (Sunlit Meadow, 0), `spooky` (Spooky Hollow, 0), `medieval` (Medieval Kingdom, 0)
- Paid: `candy` (Sugar Cloudland, 1500), `frosty` (Frosty Tundra, 2500)
- Switching worlds dynamically updates ground/trees/props, ambient clouds, lighting, coin materials, platforms, power-ups, and hazards.

---

## 5. Firebase Backend (Reuse Existing Project)
- **Firebase Project ID:** `auspicious-anvil-jdrm3`
- **Firestore Database ID:** `ai-studio-ff515b98-6f8a-4ce7-86a1-bbea3baee49b`
- **Auth:** Google Sign-In (keep guest `localStorage` / `SharedPreferences` fallback with automatic merge on login).
- **Collections (see `firebase-blueprint.json` & `firestore.rules`):**
  - `/users/{uid}` — private `UserProfile` (`uid`, `displayName`, `coins`, `bestAltitude`, `selectedSkinId`, `unlockedSkins`, `selectedAccessoryId`, `unlockedAccessories`, `selectedWorldId`, `unlockedWorlds`, `createdAt`, `updatedAt`).
  - `/leaderboard/{uid}` — public top-25 leaderboard sorted by `altitude desc` where `visibility == 'public'` (`uid`, `playerName`, `altitude`, `coinsCollected`, `skinId`, `zone`, `visibility`, `createdAt`, `updatedAt`).

---

## 6. AdMob Conversion Requirements (Replace `src/services/googleAds.ts`)
Remove AdSense `<script>` and `public/ads.txt` from the web shell and integrate **Google Mobile Ads SDK (AdMob)** in Android:
1. **Banner Ad:** Bottom/top of `GameOverModal` (and optional unobtrusive menu banner, never overlapping active 3D gameplay).
2. **Interstitial Ad:** Triggered on `Jump Again!` or `Home` after Game Over (`post_run_retry` / `post_run_home`), muting game audio while open and never blocking navigation if unfilled.
3. **Optional Rewarded Ad:** Watch an ad on Game Over to revive or earn bonus coins.
4. **App Compliance:** Include a Privacy Policy screen (`PrivacyPolicyModal` equivalent) and UMP consent flow if targeting EEA/UK users.
