# Game concept: Swarmfront

A first person shooter in the endless canyon landscape: futuristic human soldiers against spiders and other creatures living in this world. Own name, creatures, soldiers and weapons; the reference pictures only guide the mood. Status: walking in first person, the three weapons with reloading, the ammunition display and the three kinds of trees are built; everything else is concept only.

## Players

- Cooperative play with up to 12 human soldiers.
- Single player: the player plus 11 NPC comrades.

## Networking

- Decided: one player is the host, the others connect directly to them (WebRTC). The host computes the world and the creatures.
- The PHP server only brokers the connection.
- The network layer stays exchangeable, so a dedicated server remains possible later.
- Known limits: a match ends when the host leaves; some networks may need an additional relay server.

## Enemies

- Creatures keep spawning all the time.
- Spawning is never visible to any player.
- Several kinds of spiders: speed (fast to slow) and size (large to small) depend on the kind.
- Other creatures of this world besides spiders.
- Spiders come from the separate `spider` project (not integrated yet).

## Trees and spiders

- Every kind of hostile spider has its own kind of tree; the fruits hanging on it belong to that spider.
- The larger the spider, the larger its tree: the great tree with the pale fruits belongs to the largest spider.
- As many kinds of trees as kinds of hostile spiders (three, if there are three).
- The trees, each with its own fruits, stand in the landscape (kinds: `src/world/plant-species.ts`); they can be destroyed, their thick wood is solid, and the fruits of the great tree carry a soldier.
- Between the trees grow shrubs with red pod pairs; they belong to no spider.
- What the fruits do in the game is open. The spiders are not integrated yet.

## Weapons and ammunition

- Futuristic ballistic weapons: rifle, pistol and rocket launcher.
- Pistol: single shots, several magazines. Rocket launcher: rockets in magazines (numbers: `src/shared/config.ts`).
- Rifle: 130 rounds per magazine, 4 magazines carried on the body.
- When empty, the soldier has to walk to a supply point to restock.

## Impacts

- Shots: sparks and chips on rock, a spurt of sand on sand, holes that fade.
- Rockets: fireball, flying rocks, scorch mark, the view shakes if the blast is close.
- Rocket explosions are flames (boiling fireball, jets, short afterburn) with very little dust.
- No damage from explosions yet.

## Destructible terrain

- Rockets blast real craters into ground and rock; repeated hits make tunnels.
- Shots burst in small explosions and press dents into the surface.
- Blasts are kept in a list and survive reloading of chunks; the bedrock at the bottom cannot be destroyed.
- Sharing the list in coop is not built yet.

## Boulders

- Loose rocks of several shapes stand in groups on the open ground, more of them at the foot of walls (settings: `src/shared/config.ts`).
- The larger ones are solid and can be walked on; small rubble is only for looks.
- A rocket blast takes a boulder away; shots only leave marks on it.

## View and interface

- First person: weapon and hands are visible.
- The interface is built into the helmet (head-up display in the visor).
- Proposed contents: ammunition and magazines, selected weapon, health, compass with direction to supply points, comrades.
- UI texts in English and German.

## Controls

- WASD: move, Space: jump, Shift: run.
- Holding Space: jetpack with limited fuel that recharges; shown in the helmet. Once empty, Space has to be pressed again.
- Landing: a short knee bend; after too high a fall the soldier falls over and needs time to get up. Braking with the jetpack avoids it.
- Landings and falls raise dust, in the world and across the own visor.
- 1, 2, 3 or mouse wheel: choose weapon (pistol, rifle, rocket launcher).

## Reloading

- An empty magazine is reloaded automatically, R reloads earlier; magazines keep their remaining rounds, the fullest spare is loaded next.
- The loaded magazine counts as one of the magazines on the body.

## Open questions

- Do open slots in coop get filled with NPCs? Proposal: yes, always 12 soldiers.
- Goal of a match? Proposal: hold and supply a base, survive growing waves.
- Damage and death? Proposal: wounded soldiers can be revived by comrades, otherwise they return at the base.
- Supply points: proposal: one at the base, a few outposts further out.
- Friendly fire? Proposal: off.
