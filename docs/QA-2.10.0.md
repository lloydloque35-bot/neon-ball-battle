# QA report — 2.10.0 THE ARENA GOD BALL

Everything below was actually run, in two ways:
- the game's own simulation, which is the same code the server uses to verify battles;
- a real browser (Chromium) on a PC screen and on phone screens, against a real local game server.

Section 8 lists what was **not** tested.

## 1. Automated tests

| File | Tests | What they check |
|---|---|---|
| `arena_god.test.js` | 12 | the ball, its kit, forms, ultimates, limits, custom arenas (detail below) |
| `arena_server.test.js` | 8 | the PHP 999 purchase, arenas API, rooms, invitations, spectators, raids, migration (detail below) |
| all older test files | 192 | everything from before 2.10.0 |
| **Full suite** | **212** | **212 pass, 0 fail** |

**`arena_god.test.js` (12):**
- the ball: Transcendent Exclusive, PHP 999, 6 abilities, 3 forms, both ultimates, the passive, the 5 cosmetics;
- every ability in every form; Reality Arena Rewrite only in the final form; the ultimates and transformations;
- the passive: energy capped at 100, the surge from 50, one empowered skill at 100, then a reset;
- Dimensional Invitation:
  - leaving the circle declines it (part of the cooldown comes back);
  - staying enters an isolated duel (others cannot touch them or be touched);
  - both return near where they were;
  - a boss is never invited;
- walls belong to their dimension (a ball in a duel is never pushed by a main-arena wall);
- Beyond the Arena: flies over balls and walls, still takes hits (10% more), lands safely inside the arena;
- Name Erasure: only the nameplate changes; the name, tag and ticket stay; the ultimate meter pauses, then works again;
  Absolute Immunity blocks it;
- Realm Collapse: marked first, its pillars really block balls and shots, then disappear;
- Reality Arena Rewrite: 8 s, then the original arena object comes back exactly (classic and custom arenas);
- blueprints: limits, exclusive and secret themes, free spawn points, the same rules everywhere;
- custom arenas in battle: walls and pillars block, spawns are free, the 3-2-1 countdown, the time rule, guardian
  orbs, determinism;
- online tickets: a custom arena and a raid boss seat run the same everywhere.

**`arena_server.test.js` (8):**
- PHP 999 by PayMongo:
  - only a verified checkout unlocks it;
  - the ball and its 5 cosmetics are given once;
  - never for coins, summon orbs or events;
  - restore never gives it twice;
- PHP 999 by QR: nothing until the owner approves; one reference works once;
- arenas:
  - creators' rights decided on the server;
  - share codes, own-only edits and deletes;
  - likes counted once, the ranking, play counts;
  - battles in a shared arena are verified;
- the Secret Dimension: 5 verified custom-arena wins unlock it (counted by the server only);
- rooms:
  - only owners host custom / invite-only / raid rooms;
  - invite-only is enforced;
  - the host starts;
  - spectators watch read-only;
- Dimensional Invitation (online):
  - owners only, with the Arena God ball;
  - the other player declines or accepts;
  - both are back in the lobby after the duel;
- ARENA BOSS RAID: up to 4 friends on one team against one boss seat;
- migration 012: only new tables, after a backup; old rows kept exactly.

Three older tests were updated, because they count the game's products, slots and migrations:
- the 2.6.0 skill-slot test now includes the new rarity (7 slots);
- the Premium God Shop test now also expects the `arenagod` product (PHP 999);
- the 2.9.0 migration test now allows later migrations (012) to run after 011.

## 2. Browser checks (real Chromium, real local server)

| What | Screen | Result |
|---|---|---|
| Main menu: Arena God showcase and the 🏟 Arena Creator button | PC 1280×800 | ✔ |
| Inspect: all 3 forms, abilities per form, passive, both ultimates | PC, phone | ✔ |
| Arena Creator as a guest: pillars, a wall, a moving platform; live check "valid"; exclusive themes locked 🔒 | PC, phone portrait, phone landscape | ✔ no sideways scrolling |
| ▶ Test it vs AI: the setup screen shows the custom arena; the battle has the same pillars, wall and platform, and the 3-2-1 countdown | PC, phones | ✔ |
| Free practice test in the final form, with the ball switched to manual: Arena Creation, Dimensional Invitation (duel opens, then closes, both back), Beyond the Arena (flies, then lands), Name Erasure (nameplate only, real names unchanged), Realm Collapse, Reality Arena Rewrite (then restored), THE LAST ARENA STANDING | PC, phones | ✔ 0 errors |
| Signed-in owner: shop card says "YOU OWN", Arena Creator shows owner limits (8 pillars) and Golden Throne | PC | ✔ |
| Save an arena → 7-letter code in 📁 My arenas | PC | ✔ |
| A second player: 🔎 Play a code finds it, ♥ Like (a second like is not counted), 🏆 Top arenas lists it | PC | ✔ |
| A non-owner tries to save a Golden Throne arena through the API | PC | ✔ refused by the server |
| A player tries to delete someone else's arena | PC | ✔ refused by the server |
| 🏟 Arena God room in the saved arena with spectators allowed → a friend joins → the host's ▶ Start → match in the custom arena (Golden Throne theme) | PC, 2 accounts | ✔ |
| 👁 Watch a match: a third player types the room code → spectator bar, the match plays live, no own ball, pause/speed buttons hidden | PC | ✔ |
| ✉ Dimensional Invitation: an owner invites a player → the player sees Accept / Decline with a 30 s timer → Accept → both in a friendly (unranked) match | PC, 2 accounts | ✔ 0 errors |

5 test accounts were used at once on one computer.

## 3. Bugs found during QA, and fixed

| Bug | Fix |
|---|---|
| On the Online screen, the "Watch a match" and Arena God cards could appear twice (two screen refreshes finishing together) | only one copy can exist now (checked again: 1 card) |
| The 2.6.0 walls ignored dimensions: a wall raised before a duel could push the ball inside the duel | a wall now belongs to the dimension it was raised in (new test) |
| The inspect window was off-centre, and the ball's rings were cut off in small pictures | centred; the rings are tighter and previews leave room for them |
| The invitation popup was off-centre | centred |
| Spectators saw the pause / speed / auto buttons | hidden while watching |
| On a phone held sideways, the arena board was taller than the screen | the board now fits the screen height |
| The Arena God was far too weak at first (25% vs top tiers) | tuned (section 5) |

## 4. Fair-play limits (tested)

| Effect | Limit |
|---|---|
| Arena Creation | 0.6 s warning ring; walls 4–6 s; ultimates pass through |
| Dimensional Invitation | consent by staying, decline by leaving; never on bosses; 10 s before the same ball can be invited again; both always return |
| Beyond the Arena | stays inside the battlefield and stays hittable (+10% damage taken); 0.5 s landing warning; lands on free ground |
| Name Erasure | the picture of the name only; accounts, usernames, profiles and saves never change; Absolute Immunity blocks it |
| Realm Collapse | 1 s marked warning; pillars 4–6 s |
| Reality Arena Rewrite | final form only; 8 s; the original arena comes back exactly; nothing is saved |
| Arena Energy | capped at 100; one empowered skill, then a reset |

## 5. Balance (measured)

How it was measured:
- Lv 30, every ball fully trained, AI on both sides.
- **"Top tiers"** = 14 opponents from the Mythical, Ancient, Secret, Limited and God Tier rarities, 2 battles each,
  against the Hard AI (the same test as 2.9.0).
- **Head-to-heads:** online 1 VS 1 battles, both balls with identical progress, sides alternating, 30–40 battles each.

| Ball | Wins vs top tiers |
|---|---|
| God of War | 100% |
| God of Guns | 96% |
| The Absolute Above | 92% |
| **THE ARENA GOD BALL** | **88%** |
| God Portal | 75% |
| Anti Ball | 75% |
| Fate Note Ball | 75% |
| The Void Below | 71% |

| THE ARENA GOD BALL vs | Arena God wins |
|---|---|
| The Void Below | 55% of 40 |
| God of Guns | 53% of 40 |
| Fate Note Ball | 30% of 40 |
| The Absolute Above | 100% of 30 |
| God Portal | 97% of 30 |

What this means:
- It is strong, but **not unbeatable**:
  - about even with The Void Below and God of Guns;
  - it loses most fights to Fate Note Ball;
  - its main value is its arena powers and looks.
- **The Absolute Above** almost never beats it. The Absolute Above wins by defending and healing, and has little damage
  of its own. The Arena God's steady waves out-damage its healing. This is a real counter, not a bug.

The setting is `AG.POWER = 3.1` in `arena.js` (the kit damage multiplier, like `RG.POWER` for the 2.9.0 gods). Other values
measured:

| Power | Wins vs top tiers |
|---|---|
| 1.0 | 25% |
| 2.0 | 67% |
| 2.6 | 92% |
| 2.9 | 92% (but about 26–37% against The Void Below, God of Guns and Fate Note) |
| 3.2 | 100% |

## 6. Security

- **Payments:**
  - the existing verified shop only (PayMongo checked by the server itself; QR only after the owner approves);
  - a success screen in the browser never unlocks anything;
  - one ownership row per player and ball; a payment reference works once (tested);
  - no bank details in the code; the game never asks for passwords, PINs or OTPs.
- **Arenas:**
  - every blueprint is checked by the same function on the server and in the battle engine;
  - the server decides the creator's rights;
  - only the creator can edit or delete (tested in the browser too).
- **Battles in custom arenas** carry the checked blueprint in the server-made ticket and are verified by re-simulation.
- **Rooms and invitations:**
  - owner features are checked on the server;
  - invite-only is enforced;
  - invitations need the other player's answer, expire after 30 s and are rate-limited.
- **Spectators** get confirmed match data only and cannot send inputs.
- **Disconnects** clean up rooms, invitations and spectating.
- **Migration 012** adds tables only, after a backup (tested).

## 7. Mobile

- Checked in an emulated iPhone 13, portrait (390 px) and landscape (750 px):
  - the menu, the inspect window, the Arena Creator (taps on the board place objects), a custom-arena battle and every
    Arena God ability;
  - no sideways scrolling, 0 errors.
- Portrait shows the game's usual "please rotate" screen first (as before).

## 8. Not tested / limits (honest list)

- **Real payments:** no real PHP 999 payment was made. The tests use a fake PayMongo server and the QR approval API.
  Before selling, do one real test purchase on the live site.
- **Owner accounts in the browser check** were given the ball directly in the *test* database, to check the owner
  screens. The purchase path itself is covered by `arena_server.test.js`.
- **Online:**
  - rooms, spectating and invitations were tested in a real browser with 5 accounts on one computer;
  - not on two real phones over the internet;
  - the **Arena Boss Raid** was tested only with scripted WebSocket players, not in the browser.
- **Phone speed (FPS)** was not measured on a real phone. The emulated phone runs on this computer's CPU, so its speed
  means nothing for real phones.
- **Beyond the Arena** flies *above* the arena, not truly outside its walls (on purpose, to stay hittable).
- **The balance numbers** come from AI-vs-AI battles at Lv 30. Real players can do better or worse. `AG.POWER` can only
  be changed in the code; there is no admin panel for it.
- **Sounds** were checked only for errors, not listened to.
