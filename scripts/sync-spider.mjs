#!/usr/bin/env node
// Copies the shared parts of the spider project into src/spider-vendor/, as committed on its main branch.
// The project somewhere else? Set SPIDER=/path/to/spider; another branch or commit, SPIDER_REF.
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/** folders under `src/` of spider, and what of them a game does not need */
const PARTS = ['plants', 'sky'];
const SKIPPED = /(^|\/)demo\/|\.test\.ts$|\.md$/;

const source = process.env.SPIDER ?? join(homedir(), 'MyBrew', 'spider');
const target = join(resolve(dirname(fileURLToPath(import.meta.url)), '..'), 'src', 'spider-vendor');
const ref = process.env.SPIDER_REF ?? 'main';
const git = (...args) => execFileSync('git', ['-C', source, ...args], { maxBuffer: 1 << 26 });

const files = PARTS.flatMap((part) => git('ls-tree', '-r', '--name-only', ref, `src/${part}/`).toString().split('\n'))
  .filter((file) => file && !SKIPPED.test(file));
if (!files.length) throw new Error(`Nothing to copy in ${source}`);
if (git('status', '--porcelain', '--', ...PARTS.map((part) => `src/${part}`)).toString().trim() !== '') {
  console.warn('spider: uncommitted changes are NOT copied');
}
const copies = files.map((file) => [file.slice('src/'.length), git('show', `${ref}:${file}`)]);

rmSync(target, { recursive: true, force: true });
for (const [file, content] of copies) {
  const path = join(target, file);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content);
}
const commit = git('log', '-1', '--format=%H %cs', ref).toString().trim();
writeFileSync(join(target, 'versions.json'), `${JSON.stringify({ spider: commit }, null, 2)}\n`);
writeFileSync(join(target, 'README.md'), 'Generated copy, never edit here: change the spider project, then `npm run sync:spider`.\n');
console.log(`spider: ${copies.length} files, ${commit}`);
