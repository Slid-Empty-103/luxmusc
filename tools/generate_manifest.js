// node tools/generate_manifest.js
import fs from 'fs';
import path from 'path';

const musicDir = path.join(process.cwd(), 'music');
const manifestPath = path.join(musicDir, 'manifest.json');

if (!fs.existsSync(musicDir)){
  console.error('Folder music/ not found');
  process.exit(1);
}

const files = fs.readdirSync(musicDir)
  .filter(f => /\.(mp3|m4a|wav|flac)$/i.test(f))
  .sort();

fs.writeFileSync(manifestPath, JSON.stringify(files, null, 2), 'utf8');
console.log(`Generated ${manifestPath} (${files.length} files).`);
