import fs from 'node:fs';
import path from 'node:path';

const projectRoot = process.cwd();
const sourceRoot = path.join(projectRoot, 'src');
const sourceExtensions = new Set(['.js', '.jsx', '.ts', '.tsx', '.mjs', '.cjs']);
const resolvedExtensions = [
  '',
  '.js',
  '.jsx',
  '.ts',
  '.tsx',
  '.mjs',
  '.cjs',
  '.json',
  '.css',
  '.scss',
  '.sass',
  '.less',
  '.svg',
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.gif',
  '.woff',
  '.woff2',
];
const indexFiles = ['index.js', 'index.jsx', 'index.ts', 'index.tsx'];

function walk(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const absolutePath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      return walk(absolutePath);
    }
    return sourceExtensions.has(path.extname(entry.name)) ? [absolutePath] : [];
  });
}

function importedPaths(source) {
  const paths = new Set();
  const patterns = [
    /\bfrom\s*["'](\.[^"']+)["']/g,
    /\b(?:import|require)\s*\(\s*["'](\.[^"']+)["']\s*\)/g,
    /(?:^|[;\n])\s*import\s*["'](\.[^"']+)["']/gm,
  ];
  for (const pattern of patterns) {
    for (const match of source.matchAll(pattern)) {
      paths.add(match[1]);
    }
  }
  return paths;
}

function candidates(importer, specifier) {
  const cleanSpecifier = specifier.split(/[?#]/, 1)[0];
  const base = path.resolve(path.dirname(importer), cleanSpecifier);
  return [
    ...resolvedExtensions.map((extension) => `${base}${extension}`),
    ...indexFiles.map((file) => path.join(base, file)),
  ];
}

function casingMismatch(absolutePath) {
  const relativePath = path.relative(projectRoot, absolutePath);
  if (relativePath.startsWith('..') || path.isAbsolute(relativePath)) {
    return null;
  }

  let current = projectRoot;
  for (const segment of relativePath.split(path.sep)) {
    const entries = fs.readdirSync(current);
    if (entries.includes(segment)) {
      current = path.join(current, segment);
      continue;
    }
    const actual = entries.find((entry) => entry.toLowerCase() === segment.toLowerCase());
    if (actual) {
      return { requested: segment, actual };
    }
    return null;
  }
  return null;
}

const errors = [];
for (const importer of walk(sourceRoot)) {
  const source = fs.readFileSync(importer, 'utf8');
  for (const specifier of importedPaths(source)) {
    const resolved = candidates(importer, specifier).find((candidate) => fs.existsSync(candidate));
    const importerName = path.relative(projectRoot, importer).replaceAll(path.sep, '/');
    if (!resolved) {
      errors.push(`${importerName}: cannot resolve ${specifier}`);
      continue;
    }
    const mismatch = casingMismatch(resolved);
    if (mismatch) {
      errors.push(
        `${importerName}: ${specifier} uses "${mismatch.requested}"; filesystem name is "${mismatch.actual}"`,
      );
    }
  }
}

if (errors.length) {
  console.error('Import path casing check failed:\n');
  console.error(errors.map((error) => `- ${error}`).join('\n'));
  process.exit(1);
}

console.log('Import path casing check passed.');
