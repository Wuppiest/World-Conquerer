// Baut die einzelne spielbare index.html aus src/
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const tpl = fs.readFileSync(path.join(root, 'src/template.html'), 'utf8');
const css = fs.readFileSync(path.join(root, 'src/style.css'), 'utf8');
const dir = path.join(root, 'src/js');
const js = fs.readdirSync(dir).filter(f => f.endsWith('.js')).sort()
  .map(f => `// ==== ${f} ====\n` + fs.readFileSync(path.join(dir, f), 'utf8')).join('\n');
const out = tpl.replace('/*CSS*/', () => css).replace('/*JS*/', () => js);
fs.writeFileSync(path.join(root, 'index.html'), out);
console.log('index.html gebaut:', (out.length / 1024).toFixed(1), 'KB');
