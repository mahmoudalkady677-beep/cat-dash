/* Run before every release:  node tools/stamp.js catdash-vNNN
   Writes the version and the fingerprint of every saved file into sw.js, so a player's phone downloads only the files that really changed. */
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const root = path.join(__dirname, '..'), p = path.join(root, 'sw.js'); let s = fs.readFileSync(p, 'utf8');
const m = s.match(/var FILES = (\{[\s\S]*?\n\});/), F = JSON.parse(m[1]), out = {};
// a new recording is saved for offline play too, without having to add it by hand
fs.readdirSync(path.join(root, 'sfx')).filter(f => f.endsWith('.mp3')).forEach(f => { F['sfx/' + f] = F['sfx/' + f] || ''; });
fs.readdirSync(path.join(root, 'sfx/en')).filter(f => f.endsWith('.mp3')).forEach(f => { F['sfx/en/' + f] = F['sfx/en/' + f] || ''; });
fs.readdirSync(path.join(root, 'img')).filter(f => /^alb-\d+\.webp$/.test(f)).forEach(f => { F['img/' + f] = F['img/' + f] || ''; }); F['js/places.js'] = F['js/places.js'] || '';      // and a new place's album picture
Object.keys(F).forEach(f => { out[f] = crypto.createHash('sha256').update(fs.readFileSync(path.join(root, f))).digest('hex').slice(0, 12); });
s = s.replace(m[0], () => 'var FILES = ' + JSON.stringify(out, null, 0).replace(/^\{/, '{\n').replace(/\}$/, '\n}') + ';');
if (process.argv[2]) s = s.replace(/var VERSION = '[^']+'/, "var VERSION = '" + process.argv[2] + "'");
fs.writeFileSync(p, s); console.log(Object.keys(out).length, 'files', s.match(/var VERSION = '([^']+)'/)[1]);
