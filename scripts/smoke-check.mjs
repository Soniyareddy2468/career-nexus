import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const pages = ['index.html', 'dashboard.html', 'portal.html'];
const failures = [];

for (const page of pages) {
  const fullPath = path.join(root, page);
  if (!fs.existsSync(fullPath)) {
    failures.push(`Missing page: ${page}`);
    continue;
  }
  const html = fs.readFileSync(fullPath, 'utf8');
  const references = [
    ...[...html.matchAll(/<script[^>]+src=["']([^"']+)["']/gi)].map(match => match[1]),
    ...[...html.matchAll(/<link[^>]+href=["']([^"']+\.css)["']/gi)].map(match => match[1])
  ];
  for (const reference of references) {
    if (/^(https?:)?\/\//i.test(reference) || reference.startsWith('data:')) continue;
    const localPath = path.resolve(path.dirname(fullPath), reference.split(/[?#]/)[0]);
    if (!localPath.startsWith(root + path.sep) || !fs.existsSync(localPath)) {
      failures.push(`${page} references missing or unsafe local asset: ${reference}`);
    }
  }
}

const required = [
  'supabase/schema.sql',
  'supabase/portal_permissions.sql',
  'supabase/migrations/20261217_production_hardening.sql',
  'supabase/migrations/20261218_operational_readiness.sql'
];
for (const file of required) {
  if (!fs.existsSync(path.join(root, file))) failures.push(`Missing database migration: ${file}`);
}

if (failures.length) {
  console.error(failures.join('\n'));
  process.exit(1);
}
console.log('CareerNexus smoke checks passed: pages, local assets and database migrations are present.');
