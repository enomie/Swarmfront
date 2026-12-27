# Game concept

A first person shooter in the endless canyon landscape: futuristic human soldiers against spiders and other creatures living in this world. Own name, creatures, soldiers and weapons; the reference pictures only guide the mood. Status: concept only, nothing of this is built yet.

## Players

- Cooperative play with up to 12 human soldiers.
- Single player: the player plus 11 NPC comrades.

## Enemies

- Creatures keep spawning all the time.
- Spawning is never visible to any player.
- Several kinds of spiders: speed (fast to slow) and size (large to small) depend on the kind.
- Other creatures of this world besides spiders.
- Spiders come from the separate `spider` project (not integrated yet).

## Weapons and ammunition

- Futuristic ballistic weapons: rifle, pistol and rocket launcher.
- Rifle: 130 rounds per magazine, 4 magazines carried on the body.
- When empty, the soldier has to walk to a supply point to restock.

## Controls

- WASD: move, Space: jump, Shift: run.
- 1, 2, 3 or mouse wheel: choose weapon (proposed order: rifle, pistol, rocket launcher).

## Open questions

- Coop networking: the project rules only allow an Apache + PHP server, which cannot run a real time game. Proposal: one player hosts, the others connect directly (WebRTC), PHP only brokers the connection.
- Do open slots in coop get filled with NPCs? Proposal: yes, always 12 soldiers.
- Goal of a match? Proposal: hold and supply a base, survive growing waves.
- Damage and death? Proposal: wounded soldiers can be revived by comrades, otherwise they return at the base.
- Supply points: proposal: one at the base, a few outposts further out.
- Is the loaded magazine one of the 4? Proposal: yes.
- Friendly fire? Proposal: off.
- Ammunition of pistol and rocket launcher? Proposal: pistol with several magazines, only few rockets, both restocked at supply points.
