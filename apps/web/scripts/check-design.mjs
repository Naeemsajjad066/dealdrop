#!/usr/bin/env node
/**
 * Design discipline check.
 * Fails if any source file (excluding tokens.css) contains forbidden patterns.
 */

import { readFileSync, readdirSync, statSync } from 'fs';
import { join, relative } from 'path';

const ROOT = new URL('../src', import.meta.url).pathname;
const TOKENS_FILE = 'src/styles/tokens.css';

const FORBIDDEN = [
  { pattern: /gradient/g, label: 'gradient' },
  { pattern: /backdrop-filter/g, label: 'backdrop-filter' },
  // Raw hex colors (3, 4, 6, or 8 digit) — only flagged outside tokens.css
  { pattern: /#[0-9a-fA-F]{3,8}\b/g, label: 'raw hex color' },
  // Emoji unicode ranges (common blocks)
  { pattern: /[\u{1F300}-\u{1FAFF}]/gu, label: 'emoji character' },
];

const EXTENSIONS = new Set(['.ts', '.tsx', '.css', '.html']);

function walk(dir) {
  const results = [];
  for (const entry of readdirSync(dir)) {
    if (entry === 'node_modules' || entry === 'dist') continue;
    const full = join(dir, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) {
      results.push(...walk(full));
    } else {
      const ext = full.slice(full.lastIndexOf('.'));
      if (EXTENSIONS.has(ext)) results.push(full);
    }
  }
  return results;
}

const srcRoot = join(process.cwd(), 'src');
const files = walk(srcRoot);

let violations = 0;

for (const file of files) {
  const rel = relative(process.cwd(), file).replace(/\\/g, '/');
  const isTokens = rel === TOKENS_FILE;
  const content = readFileSync(file, 'utf8');

  for (const { pattern, label } of FORBIDDEN) {
    if (isTokens && label === 'raw hex color') continue;
    const matches = content.match(pattern);
    if (matches) {
      console.error(`[check:design] ${rel}: found "${label}" (${matches.length} occurrence${matches.length > 1 ? 's' : ''})`);
      violations++;
    }
  }
}

if (violations > 0) {
  console.error(`\n${violations} violation${violations > 1 ? 's' : ''} found. Fix them before shipping.`);
  process.exit(1);
} else {
  console.log('check:design passed — no violations found.');
}
