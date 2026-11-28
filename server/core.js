'use strict';
/**
 * Loads the browser game core (../script.js) headlessly inside a Node VM so the
 * server runs the exact same battle simulation as the client. Used to verify
 * battle results (anti-cheat) and to share ball data, rewards and rules.
 */
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const SCRIPT = path.join(__dirname, '..', 'script.js');
const SUPREME = path.join(__dirname, '..', 'supreme.js');   // 2.1.0 Supreme Admin Balls (same simulation as the browser)
const GODS = path.join(__dirname, '..', 'gods.js');         // 2.2.0 free Supreme God Balls (needs supreme.js)
const GODS2 = path.join(__dirname, '..', 'gods2.js');       // 2.3.0 Premium God Balls (needs gods.js)
const GODS3 = path.join(__dirname, '..', 'gods3.js');       // 2.4.0 God of Absolute, limited edition (needs gods2.js)
const SKILLS = path.join(__dirname, '..', 'skills.js');     // 2.6.0 unique skill registry, new skills, mastery, evolutions, combinations (needs gods3.js)
const ANTI = path.join(__dirname, '..', 'anti.js');         // 2.8.0 Anti Ball limited edition kit (needs skills.js)
const REALITY = path.join(__dirname, '..', 'reality.js');   // 2.9.0 Reality Gods, Reality Collision, the Collision Zone arena, the Fractured Archon (needs anti.js)
const ARENA10 = path.join(__dirname, '..', 'arena.js');      // 2.10.0 the Arena God Ball and custom arenas (needs reality.js)

function loadCore() {
  const src = fs.readFileSync(SCRIPT, 'utf8');
  const noop = () => {};
  const ctx = {
    NBB_HEADLESS: true, console,
    performance: { now: () => Number(process.hrtime.bigint() / 1000000n) },
    setTimeout, clearTimeout, setInterval, clearInterval,
    localStorage: { getItem: () => null, setItem: noop, removeItem: noop },
    document: { readyState: 'complete', addEventListener: noop, createElement: () => ({ getContext: () => null, style: {} }), querySelector: () => null, querySelectorAll: () => [] },
    navigator: {}, addEventListener: noop, removeEventListener: noop, devicePixelRatio: 1, innerWidth: 1280, innerHeight: 720,
  };
  ctx.window = ctx; ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(src, ctx, { filename: 'script.js' });
  if (fs.existsSync(SUPREME)) vm.runInContext(fs.readFileSync(SUPREME, 'utf8'), ctx, { filename: 'supreme.js' });
  if (fs.existsSync(SUPREME) && fs.existsSync(GODS)) vm.runInContext(fs.readFileSync(GODS, 'utf8'), ctx, { filename: 'gods.js' });
  if (fs.existsSync(GODS) && fs.existsSync(GODS2)) vm.runInContext(fs.readFileSync(GODS2, 'utf8'), ctx, { filename: 'gods2.js' });
  if (fs.existsSync(GODS2) && fs.existsSync(GODS3)) vm.runInContext(fs.readFileSync(GODS3, 'utf8'), ctx, { filename: 'gods3.js' });
  if (fs.existsSync(GODS3) && fs.existsSync(SKILLS)) vm.runInContext(fs.readFileSync(SKILLS, 'utf8'), ctx, { filename: 'skills.js' });
  if (fs.existsSync(SKILLS) && fs.existsSync(ANTI)) vm.runInContext(fs.readFileSync(ANTI, 'utf8'), ctx, { filename: 'anti.js' });
  if (fs.existsSync(ANTI) && fs.existsSync(REALITY)) vm.runInContext(fs.readFileSync(REALITY, 'utf8'), ctx, { filename: 'reality.js' });
  if (fs.existsSync(REALITY) && fs.existsSync(ARENA10)) vm.runInContext(fs.readFileSync(ARENA10, 'utf8'), ctx, { filename: 'arena.js' });
  if (!ctx.NBB_CORE) throw new Error('Game core failed to load');
  return ctx.NBB_CORE;
}

module.exports = { loadCore };
