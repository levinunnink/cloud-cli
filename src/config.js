'use strict';

const fs = require('fs');
const path = require('path');
const os = require('os');

const CONFIG_DIR = path.join(os.homedir(), '.smmall');
const CONFIG_FILE = path.join(CONFIG_DIR, 'config.json');

function read() {
  try {
    const raw = fs.readFileSync(CONFIG_FILE, 'utf8');
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

function write(data) {
  if (!fs.existsSync(CONFIG_DIR)) {
    fs.mkdirSync(CONFIG_DIR, { recursive: true });
  }
  const current = read();
  fs.writeFileSync(CONFIG_FILE, JSON.stringify({ ...current, ...data }, null, 2));
}

function clear() {
  try {
    fs.unlinkSync(CONFIG_FILE);
  } catch {
    // already gone
  }
}

module.exports = { read, write, clear, CONFIG_FILE };
