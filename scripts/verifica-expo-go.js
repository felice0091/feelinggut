#!/usr/bin/env node
// Controlla che ogni dipendenza sia utilizzabile in Expo Go: le librerie
// native devono essere tra quelle incluse nell'app Expo Go per questo SDK,
// con la stessa versione minore. Esce con codice 1 se qualcosa non va.

const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const pkg = require(path.join(root, 'package.json'));
const bundled = require(path.join(root, 'node_modules', 'expo', 'bundledNativeModules.json'));

const strip = (v) => v.replace(/^[~^]/, '');
const minor = (v) => strip(v).split('.').slice(0, 2).join('.');
const exists = (p) => fs.existsSync(path.join(root, 'node_modules', p));

let problems = 0;
console.log(`Expo SDK ${require(path.join(root, 'node_modules', 'expo', 'package.json')).version}\n`);
Object.keys(pkg.dependencies).sort().forEach((name) => {
  if (name === 'expo') return;
  const installed = require(path.join(root, 'node_modules', name, 'package.json')).version;
  const native = exists(`${name}/android`) || exists(`${name}/ios`) || exists(`${name}/expo-module.config.json`);
  const want = bundled[name];
  let status;
  if (want) {
    const ok = minor(installed) === minor(want) || (want.startsWith('^') && installed.split('.')[0] === strip(want).split('.')[0]);
    status = ok ? `ok (Expo Go: ${want})` : `VERSIONE DIVERSA da Expo Go (${want})`;
    if (!ok) problems += 1;
  } else if (native) {
    status = 'NATIVA E NON INCLUSA IN EXPO GO: serve una development build';
    problems += 1;
  } else {
    status = 'solo JavaScript';
  }
  console.log(`${name.padEnd(44)} ${installed.padEnd(10)} ${status}`);
});

console.log(problems ? `\n${problems} problemi: esegui "npx expo install --fix" o rimuovi le librerie segnalate.` : '\nTutto compatibile con Expo Go.');
process.exit(problems ? 1 : 0);
