# Requirements

What the project owner wants. Rules for keeping this file: see CLAUDE.md.
One requirement per line, grouped by topic. Replace outdated lines, do not append contradictions.

## Purpose

- The game is called Swarmfront.
- The world of the game is a very large round planet with a canyon landscape and caves.
- There is one Swarmfront code: no demo beside the game; the old flat landscape demo is archived.
- A first person shooter on that planet: futuristic human soldiers against spiders and other creatures.
- The game starts in a coordinated way: everything, audio included, is prepared before play, so nothing stutters because it is needed for the first time.
- Names, creatures, soldiers and weapons are its own; reference pictures only guide the mood.

## Speed

- Making the drawing faster must not make anything look worse. Exception: the clouds may be somewhat softer for speed.

## Planet, sky and clouds

- Walking on it, gravity points to its centre.
- Mood: sand colors, sun, sky, day and night.
- A sun disc with sunshine and god rays, built so that other games can use it too.
- Stars in the sky at night and seen from space.
- Dusk and dawn in warm colors, built so that all future globe games can use them.
- Volumetric clouds; the clouds made for Swarmfront are the ones all future projects use.
- The clouds cost little time on the GPU, with the same look.
- The clouds look soft and simple in shape, without swirls or streaks inside; some are flat, some billowy.
- The undersides of the clouds take the beige of the ground.
- The clouds are built so that any other Three.js WebGPU game can integrate them.
- One atmosphere for sky, landscape and clouds: they look like one picture, the clouds do not stand on top of the haze.
- The planet has a radius of 7 km.
- The world is computed relative to an anchor that moves along with the player, so the planet can become any size.
- Later the planet may become much larger, built on the same principle, with varied landscapes: seas, high mountain ranges, deserts with smaller mountains and holes, places with fewer canyons and walls, caves here and there but not everywhere.
- The larger planet, as the current idea: 1000 km radius, the deepest sea 5 km below sea level, the highest peak 5 km above it.
- It has seas, lakes and puddles, placed deterministically. A lake fills a hollow of the terrain as it is, searched on shells every 100 m of height; shooting its rim open lowers its water to the hole.
- The terrain has levels of detail: distant ground is coarser; far away it may be very coarse.
- Near the ground the planet looks like the flat landscape, in the same detail.
- Ground that cannot be seen is not computed.
- Loading times and frame spikes while loading do not matter.
- Shooting stays fluid while holes are blasted into the terrain; the two are cleanly separated.

## Storm and wind

- The planet is hostile: nothing but desert, clouds and storm.
- Wind, with really cool sand clouds flying past; faked cheaply with particles or overlays is fine.
- Ambient wind sound, louder the faster one moves.
- In the wind a very quiet random crackle, like a Geiger counter but higher.
- Blowing sand follows the terrain and bends with it.
- Blowing sand glides, it never jitters.
- Besides the sand ribbons, small soft wind particles, like those used for snow, pass a few metres around the player and thicken at the terrain as they go by; soft puffs as well as the small ones.

## Landscape, rocks and caves

- Landscape with mountains and canyons, mostly sandy colors, going round the whole planet.
- Generated rock never floats in the air; rock bridges and thin slabs have a minimum thickness.
- Mountain walls have no terrain steps.
- Rock walls have no thin skins, pinholes or narrow tears; cave openings are rounded generously.
- The terrain has no jagged corners; smoothing it must not cost frame rate.
- Sand has a near grain, and wind ripples with relief where it is flat; this must be fast in the first person view.
- Many rocks, large ones too.
- Much cooler rocks that fit the terrain, lying and standing: at least three different instanced shapes, rotated and resized.
- Rocks are solid, so soldiers can walk on them.
- Rocket explosions blow rocks away.
- Rocks must be cheap on frame rate.
- Real caves; a spider can crawl on walls and ceilings.
- Caves are darker than the open ground.

## Destructible terrain

- Rockets blast real holes into the terrain, up to whole tunnels.
- Pistol and rifle shots burst in small explosions and blast real holes that are worth it, not tiny ones; shot after shot digs ever deeper into the rock. A rocket blasts its hole at once, bullets need several hits on one spot. A rocket hole has a good size.
- Repeated rocket hits form tubes a soldier can walk through.
- Holes are permanent and shared by all players in coop.
- An indestructible base layer remains at the very bottom.
- Impact effects and marks sit on the holes, never in mid air.

## Plants: look

- The plants are final.
- Destructible plants from a node-based plant system: few, strange alien ones that fit the terrain.
- The plants are alien ones of a science fiction planet, not earthly kinds.
- Scattered, very large trees with large branches, like old withered olive trees; no leaves.
- Each kind of hostile spider has its own kind of tree, whose fruits belong to it; larger spider, larger tree.
- The great tree carries pale glowing round fruits. The medium tree looks alike, has violet-red fruits and spreads out more horizontally. The small tree, for the smallest spider, has blue fruits that are pressed flat a little, an umbrella shaped crown and a dark beige trunk.
- The low shrubs between the trees are sparse and bushy, with many branches and fruits; they are much larger than at first, a few metres high, with longer branches. They carry long, plump red drop-shaped fruits in pairs that stick out from the branches that work like the tree fruits; a pair is one instance, to save draw calls.
- Plants are subtle and take the beige cast of the biome; the trunk blends into the terrain.
- Plants have joint balls at every joint, flush with the stem: same edges, no bulge. Their stems look good.
- Broken plants show no splinters at the break; the joint ball closes it.
- Fruits and the balls they burst into are somewhat see-through.
- Swarmfront takes nothing from the `spider` project; they are two separate things. Its plants and sun are its own code.

## Plants: behavior

- A shot into a fruit looks like any hit, with flash and cloud in the fruit color, so it is told apart from a hit on the stem; on bodies both take the blood color. Tree fruits take two or three shots, shrub fruits one.
- Fruits burst when hit, by shots, rockets or the fall of their branch, into small balls that land on the terrain; the splats disappear again. This costs hardly any draw calls.
- A hit breaks a plant where it struck: only the hit piece vanishes, what was above it falls, the rest stays standing.
- Thick stems and limbs of plants are solid; thin parts are walked through.
- The soldier can stand and walk on the fruits of all trees, not on those of the shrubs.
- A plant whose ground is blasted away falls.
- A fallen plant's thick stems and limbs do not sink into the ground; they come to rest on it or lean against it. Thin branches do not matter and may break off.

## Plants: distance and cost

- Plants are visible much farther away.
- A far plant is one flat picture, not several; flat pictures are only for distant plants.
- The fruits of far plants glow like those of near ones.
- The spawn point is what everything is built around, terrain and flora alike: around it plants stand as 3D models from the start.
- Plants spend no triangles that add nothing to the picture.
- At most 100 draw calls per frame.

## Effects

- Impacts: small explosions, sparks and chips on rock, sand spurts on sand, bullet holes; rockets with fireball, rubble, scorch mark and view shake.
- A shot raises a small cloud in the color of what it hit: beige on rock, the splinter color on wood, the fruit color on a fruit, red on humans, green on hostile spiders.
- While a new crater is still being built, a beige dust cloud a little larger than it hides the spot and then dies away.
- Rocket explosions show flames with a short solid fireball in the middle (white, yellow, red), with very little dust apart from that cloud; effects must not look generic.
- Every living being that moves leaves footprints, turned the right way, also on landing after a jump: humans shoe-shaped, all others round; pressed into the sand like the bullet holes, only flat on other ground. All prints stay; they need not be visible from far, and the terrain may be optimised for that.
- Dust on landings, in the world and as a cheap full screen overlay.

## Weapons

- Futuristic ballistic weapons: rifle, pistol, rocket launcher.
- Right mouse button: the rifle gets a better scope to look through, the pistol cooler sights to aim over, the launcher a guided missile.
- Aiming the rifle zooms the whole view, and what lies around the glass of the scope is blurred.
- The rifle scope looks like science fiction, and the sight on the weapon model matches it, so the change into aiming is believable.
- The rifle sight follows the owner's sketch: from the back a double-walled frame with a flat bottom, narrower at the top than at the widest points low on the sides, on a small mount block, with no plate jutting out under the frame; from the side a long body with slanted ends, shorter on top, on a thin base.
- The rifle and its sight look cool and not comic-like.
- The rifle is as large as a real one: it has the true-to-life dimensions of a heavy machine gun, not of a submachine gun: long, bulky in front, with a large drum magazine.
- The weapon sways noticeably when turning and moving; a better crosshair shows the offset caused by the sway, and shots hit where the swaying weapon points.
- Rounds and rockets are real flying projectiles that drop under gravity, rockets only slightly; they hit where they arrive.
- Rifle: 130 rounds per magazine, 4 magazines on the body.
- Launcher: 5 rockets per magazine, 5 magazines.
- Empty magazines are reloaded automatically; without ammunition the soldier restocks at a supply point.
- Reloading can be started early; started magazines keep their rounds.
- Reloading is visibly a change of magazine, with uneven, lively timing.
- Muzzle flash sits at the barrel tip, in line with the barrel.

## Soldier and controls

- The player is built anew later.
- The soldier's outfit has combat boots, combat trousers and only a few details, with as few polygons as possible and no complicated spots; boots, trousers and details are one mesh.
- The soldier's torso has nothing like suspenders, a device with a screen on the forearms, the jetpack as a light backpack and no magazines on the body model; the upper body is one mesh.
- The jetpack backpack does not widen toward the top, and a status light sits near its top. The status light and the forearm screens glow; the status light shows the fuel of the jetpack.
- The head in uniform has a collar ring at the foot of the neck, in the color of the chest plate.
- A little hair shows below the helmet, in the hair color of the figure.
- The body editor offers a variant dropdown for each of head, upper body and lower body of the human, with the base one and the others.
- The tools of the body editor include one that does nothing, for just looking.
- The body editor can show the whole human, not only one part.
- First person with visible weapon and hands.
- Hands grip anatomically correctly: the supporting hand on the rifle has its thumb on the left.
- Jetpack: at most 5 seconds of fuel, 10 seconds to recharge; once empty the soldier falls.
- Landing animation; a fall from too high knocks the soldier down for 3 seconds, with a swing on impact.
- WASD to move, Space to jump, hold Space for the jetpack, Shift to run.
- Keys 1, 2, 3 choose pistol, rifle, launcher; the mouse wheel too.

## Coop and creatures

- Cooperative play with up to 12 soldiers; NPC comrades fill every open slot, so single player has 11.
- One player hosts, the others connect directly (WebRTC).
- The host computes the world and the creatures, the PHP server only brokers the connection; a dedicated server stays possible later.
- Creatures keep spawning, never visibly.
- There are ground stations.
- Territory is conquered.
- Creatures see light well: a soldier with the lamp on is noticed from far farther than one without (about 300 m against 100 m), so switching it off pays; detection stays very cheap.
- Three kinds of hostile spiders: a sci-fi fighter, a tank and a harvestman; fast to slow and large to small.
- Animals live in the world, some of them attack the soldiers.
- Enemies, hostile animals included, bleed glowing green, humans bleed red; bleeding works like the bursting of the tree fruits.
- A soldier's lamp sits on the right side of the head.
- More than 12 lamps work at once (20 to 30), static ones too, for example on ground stations.
- In coop only the nearest comrades' lamps give full light; farther ones show as a visible glowing point on the figure.
- The spiders are huge hostile horror creatures; their sounds give goose bumps, and the three kinds can be told apart in the dark.
- Their sounds are a sound bank of their own in Beat Studio. Each kind has one for lurking, attacking, pain and dying, and a footstep on sand and one on rock.
- Warrior: a quick, sharp, nervous predator (irregular mandible clicks, hissing, a tearing screech; hard claw stabs as steps).
- Tank: deep and slow, felt in the stomach (heavy wet breathing, rumble, a roar, cracking armour; dull impacts as steps).
- Harvestman: thin, high and uncanny (single ticks, creaking sinews, a quickening whirr, brittle splintering; faint needle ticks as steps).
- Their sounds are irregular and nothing like a human or a dog: rubbing, clicking, hissing, wetness.

## Audio

- All sounds and voices are prepared and buffered at game start, so there are no frame drops during play.
- A common audio base for all future games: an improvement benefits every project.
- The preparation is independent of this game, so other games can integrate it.
- Sounds come from Beat Studio, voices and grunts from speech-synthesis; the copies here are never edited.
- New noises are Beat Studio presets, not synths of the game.
- Sounds come from where they arise in the 3D world (impacts, flight and driving noises): left and right by direction, quieter with distance.
- Direction and distance are enough, no true 3D sound; ambient noises need no position.
- Audio must be cheap: frame rate, CPU and GPU all matter.
- The jetpack is audible: ignition, a deep, powerful thrust and a cut-out; it sputters audibly shortly before the fuel runs out.
- Footsteps are heard in step with the movement of the weapon.
- Footsteps and landings sound like the ground underfoot (sand, stone, metal, glass and so on), after Ragdoll Fun; the bank lives in Beat Studio.
- The machine gun sounds deep and full, not flat or high.
- Steps on sand sound like a boot on crunching sand, not like soft padding.
- Reloading sounds like an arm moving in a synthetic suit, plastic scraping on plastic and a magazine clacking into place, never like a computer beep.
- A shot into a fruit sounds soft and juicy, and a bursting fruit is heard.
- The soldier grunts on jumping off and landing (harder when the landing is hard); the player may be a man or a woman, with several voices of each.
- Every sound respects mute; audio starts only after a user gesture.

## Interface

- Icons for jetpack, pistol, rifle, rocket launcher, ammunition and lamp.
- The interface is built into the helmet.
- The helmet shows at the top right whether the lamp is on or off.
- The helmet interface is all in one style: jetpack bottom left, weapon selection bottom middle, ammunition bottom right.
- No flickering surfaces.
- Top right menu as described in the General Project Guidelines.
- UI texts in English and German.
- When the GPU is lost, the game says so with the reason and offers a reload.
- The URL carries the current view, so the same sight can be opened again.

## Technical

- The code is clean, modular and fit for the future.
- Three.js for rendering, Rapier for physics.
- Rates (frames, ticks, physics, workers) follow one documented guideline with a safety margin.
- Built-in measurements give quick, trustworthy figures without improvising.
- Tests only cover what matters: the rules of the match and what breaks the game; no test for every trifle, looks or sounds.
- The game is built for 60 frames per second, with 30 % of each frame kept spare.

## Open questions

- How is territory conquered, and when is a match won?
- What do ground stations do, and are they the supply points?
- How do damage, death and revival work?
- Where are the supply points?
- Friendly fire?
