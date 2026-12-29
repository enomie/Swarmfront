#!/usr/bin/env node
// Fetches a shared kit into its vendor/ folder: `node scripts/sync.mjs audio|clouds|measure`.
// Central repo somewhere else? Set AUDIO_HUB, CLOUD_HUB or MEASURE_HUB=/path/to/repo (sound sources: AUDIO_SOURCES).
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

/** by kit: the variable that names another repo, and what its sync script exports */
const KITS = {
  audio: ['AUDIO_HUB', 'syncAudio'],
  clouds: ['CLOUD_HUB', 'syncClouds'],
  measure: ['MEASURE_HUB', 'syncMeasure'],
};

const kit = process.argv[2];
if (!Object.hasOwn(KITS, kit)) throw new Error(`Which kit? One of: ${Object.keys(KITS).join(', ')}`);
const [variable, name] = KITS[kit];
const hub = process.env[variable] ?? join(homedir(), 'MyBrew', 'general-projects-informations');
const script = await import(pathToFileURL(join(hub, kit, 'sync.mjs')).href);
script[name](resolve(dirname(fileURLToPath(import.meta.url)), '..'));
