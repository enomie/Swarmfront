# Requirements

What the project owner wants. Rules for keeping this file: see CLAUDE.md.
One requirement per line, grouped by topic. Replace outdated lines, do not append contradictions.

## Purpose

- The game is called Swarmfront.
- A first person shooter in an endless canyon landscape: futuristic human soldiers against spiders and other creatures.

## Features

- Endless landscape with mountains and canyons, mostly sandy colors.
- Real caves; a spider can crawl on walls and ceilings.
- Cooperative play with up to 12 soldiers; single player with 11 NPC comrades.
- One player hosts, the others connect directly (WebRTC).
- Creatures keep spawning, never visibly.
- Several kinds of spiders, fast to slow and large to small.
- Spiders come from the separate `spider` project.
- Futuristic ballistic weapons: rifle, pistol, rocket launcher.
- Rifle: 130 rounds per magazine, 4 magazines on the body.
- Launcher: 5 rockets per magazine, 5 magazines.
- Empty magazines are reloaded automatically; without ammunition the soldier restocks at a supply point.
- Reloading is visibly a change of magazine, with uneven, lively timing.
- Jetpack: at most 5 seconds of fuel, 10 seconds to recharge; once empty the soldier falls.
- Landing animation; a fall from too high knocks the soldier down for 3 seconds, with a swing on impact.
- Dust on landings, in the world and as a cheap full screen overlay.
- Impacts: small explosions, sparks and chips on rock, sand spurts on sand, bullet holes; rockets with fireball, rubble, scorch mark and view shake.
- Rocket explosions show flames with a short solid fireball in the middle (white, yellow, red), with very little dust; effects must not look generic.
- Rockets blast real holes into the terrain, up to whole tunnels.
- Pistol and rifle shots burst in small explosions and blast real holes about half a meter across.
- Repeated rocket hits form tubes a soldier can walk through.
- Holes are permanent and shared by all players in coop.
- An indestructible base layer remains at the very bottom.
- Impact effects and marks sit on the holes, never in mid air.

## Audio

- All sounds and voices are prepared and buffered at game start, so there are no frame drops during play.
- A common audio base for all future games: an improvement benefits every project.
- The preparation is independent of this game, so other games can integrate it.
- Sounds come from Beat Studio, voices and grunts from speech-synthesis; the copies here are never edited.
- New noises are Beat Studio presets, not synths of the game.
- Sounds come from where they arise in the 3D world (impacts, flight and driving noises): left and right by direction, quieter with distance.
- Direction and distance are enough, no true 3D sound; ambient noises need no position.
- Audio must be cheap: frame rate, CPU and GPU all matter.
- Every sound respects mute; audio starts only after a user gesture.

## Look and layout

- First person with visible weapon and hands.
- Icons for jetpack, pistol, rifle, rocket launcher, ammunition and lamp.
- The interface is built into the helmet.
- Muzzle flash sits at the barrel tip, in line with the barrel.
- No flickering surfaces.
- Top right menu as described in the General Project Guidelines.

## Controls

- WASD to move, Space to jump, hold Space for the jetpack, Shift to run.
- Keys 1, 2, 3 choose pistol, rifle, launcher; the mouse wheel too.

## Technical

- Three.js for rendering, Rapier for physics.
- UI texts in English and German.

## Open questions

- Are open coop slots filled with NPCs?
- What is the goal of a match?
- How do damage, death and revival work?
- Where are the supply points?
- Friendly fire?
