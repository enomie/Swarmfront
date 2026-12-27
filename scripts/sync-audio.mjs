#!/usr/bin/env node
// Fetches the shared game audio base and the sound sources into src/audio/vendor/.
// Central repo somewhere else? Set AUDIO_HUB=/path/to/repo (sources: AUDIO_SOURCES).
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const hub = process.env.AUDIO_HUB ?? join(homedir(), 'MyBrew', 'general-projects-informations');
const { syncAudio } = await import(pathToFileURL(join(hub, 'audio', 'sync.mjs')).href);
syncAudio(resolve(dirname(fileURLToPath(import.meta.url)), '..'));
