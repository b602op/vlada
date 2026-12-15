#!/usr/bin/env node
// CLI-обёртка для валидации.
//
// Использование:
//   node src/validator/validate-cli.js
//       → многостраничный режим: config/site.json + все папки в config/objects/
//   node src/validator/validate-cli.js --config=config/objects/zhk-forma
//       → проверка одной папки с property.json и landing.json
//   node src/validator/validate-cli.js [configDir] [imagesRoot]   (устаревший вариант)
//
// По умолчанию: config/ и public/images/

import { validateAll } from './validate.js';
import { validateSite } from './validate-site.js';
import { resolve, join } from 'node:path';
import { existsSync, readdirSync } from 'node:fs';
import process from 'node:process';

function parseArgs(argv) {
  const options = {};
  const positional = [];
  for (const arg of argv) {
    const match = /^--([^=]+)=(.*)$/.exec(arg);
    if (match) {
      options[match[1]] = match[2];
    } else if (!arg.startsWith('--')) {
      positional.push(arg);
    }
  }
  return { options, positional };
}

const { options, positional } = parseArgs(process.argv.slice(2));

const explicitConfig = options.config || positional[0];
const imagesRoot = resolve(options.images || positional[1] || 'public/images');

let valid = true;

if (explicitConfig) {
  // Одна папка, как раньше
  valid = validateAll(resolve(explicitConfig), imagesRoot).valid;
} else {
  const configDir = resolve('config');
  const objectsDir = join(configDir, 'objects');

  if (existsSync(objectsDir)) {
    // Многостраничный режим
    console.log('============================================================');
    console.log('🔍  Проверка site.json');
    console.log('============================================================');
    const site = validateSite(configDir);
    for (const error of site.errors) console.log(`❌  ${error}`);
    for (const warning of site.warnings) console.log(`⚠️   ${warning}`);
    if (site.valid && site.warnings.length === 0) console.log('✅  site.json в порядке');
    if (!site.valid) valid = false;

    const slugs = readdirSync(objectsDir, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort();

    if (slugs.length === 0) {
      console.log(`❌  В ${objectsDir} нет ни одной папки с объектом`);
      valid = false;
    }

    for (const slug of slugs) {
      console.log(`\n>>>>>>>>>> Объект: ${slug}`);
      const result = validateAll(join(objectsDir, slug), imagesRoot);
      if (!result.valid) valid = false;
    }
  } else {
    // Старая структура: config/property.json и config/landing.json
    valid = validateAll(configDir, imagesRoot).valid;
  }
}

process.exit(valid ? 0 : 1);