#!/usr/bin/env node
// Fetches the shared cloud kit into src/clouds/vendor/.
// Central repo somewhere else? Set CLOUD_HUB=/path/to/repo.
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const hub = process.env.CLOUD_HUB ?? join(homedir(), 'MyBrew', 'general-projects-informations');
const { syncClouds } = await import(pathToFileURL(join(hub, 'clouds', 'sync.mjs')).href);
syncClouds(resolve(dirname(fileURLToPath(import.meta.url)), '..'));
