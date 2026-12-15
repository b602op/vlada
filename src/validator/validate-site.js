// src/validator/validate-site.js
// Проверка config/site.json (агентство, главная, реквизиты).

import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const REQUIRED = [
  'baseUrl',
  'agency.name',
  'agency.phone',
  'seo.title',
  'seo.description',
  'home.h1',
  'legal.fullName',
  'legal.ogrnip',
  'legal.inn',
];

function getByPath(obj, path) {
  return path.split('.').reduce((acc, key) => (acc == null ? undefined : acc[key]), obj);
}

export function validateSite(configDir) {
  const file = join(configDir, 'site.json');
  const errors = [];
  const warnings = [];

  if (!existsSync(file)) {
    return { valid: false, errors: [`site.json не найден: ${file}`], warnings };
  }

  let site;
  try {
    site = JSON.parse(readFileSync(file, 'utf-8'));
  } catch (error) {
    return { valid: false, errors: [`site.json: некорректный JSON (${error.message})`], warnings };
  }

  for (const path of REQUIRED) {
    const value = getByPath(site, path);
    if (typeof value !== 'string' || value.trim() === '') {
      errors.push(`site.json: не заполнено поле "${path}"`);
    }
  }

  if (typeof site.baseUrl === 'string') {
    if (!/^https:\/\//.test(site.baseUrl)) errors.push('site.json: baseUrl должен начинаться с https://');
    if (site.baseUrl.endsWith('/')) warnings.push('site.json: baseUrl лучше писать без / в конце');
  }

  const title = site.seo?.title || '';
  const description = site.seo?.description || '';
  if (title.length > 70) warnings.push(`site.json: seo.title ${title.length} симв. (лучше до 70)`);
  if (description && (description.length < 70 || description.length > 170)) {
    warnings.push(`site.json: seo.description ${description.length} симв. (лучше 70–170)`);
  }

  if (site.legal?.ogrnip && !/^\d{15}$/.test(site.legal.ogrnip)) {
    errors.push('site.json: ОГРНИП должен состоять из 15 цифр');
  }
  if (site.legal?.inn && !/^\d{12}$/.test(site.legal.inn)) {
    errors.push('site.json: ИНН индивидуального предпринимателя должен состоять из 12 цифр');
  }

  return { valid: errors.length === 0, errors, warnings };
}