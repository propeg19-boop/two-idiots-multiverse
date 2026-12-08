import fs from 'node:fs';
import path from 'node:path';

/**
 * Mirrors `shared/*.ts` into `supabase/functions/_shared/*.ts` and appends explicit `.ts`
 * extensions to relative imports so Deno / Supabase Edge Functions bundle cleanly.
 */
const root = process.cwd();
const srcRoot = path.join(root, 'shared');
const destRoot = path.join(root, 'supabase', 'functions', '_shared');

fs.rmSync(destRoot, { recursive: true, force: true });

function rewriteImports(content) {
  return content.replace(
    /(from\s+['"])(\.[^'"]+?)(['"])/g,
    (_m, pre, rel, post) => (rel.endsWith('.ts') ? `${pre}${rel}${post}` : `${pre}${rel}.ts${post}`)
  );
}

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    const rel = path.relative(srcRoot, full);
    const out = path.join(destRoot, rel);
    if (entry.isDirectory()) {
      fs.mkdirSync(out, { recursive: true });
      walk(full);
    } else if (entry.isFile() && entry.name.endsWith('.ts')) {
      fs.mkdirSync(path.dirname(out), { recursive: true });
      const text = fs.readFileSync(full, 'utf8');
      fs.writeFileSync(out, rewriteImports(text), 'utf8');
    }
  }
}

walk(srcRoot);
console.log('Synced shared/ -> supabase/functions/_shared/ cleanly.');
