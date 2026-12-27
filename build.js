// Packs everything into one file that works offline: index.html
const fs = require('fs'), vm = require('vm');
const read = (f, e) => fs.readFileSync(__dirname + '/src/' + f, e);
const html = read('page.html', 'utf8')
  .replace('/*ENGINE*/', () => read('engine.js', 'utf8'))
  .replace('/*PLAYER*/', () => read('player.js', 'utf8'))
  .replace('/*MUXER*/', () => read('vendor/mp4-muxer.js', 'utf8'))
  .replace('/*VIDEO*/', () => read('video.js', 'utf8'))
  .replace('/*SAMPLE*/', () => 'data:image/jpeg;base64,' + read('mona.jpg', 'base64'));
// Stop here if any script has a syntax error, instead of publishing a broken page.
for (const [, code] of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) new vm.Script(code, { filename: 'index.html' });
fs.writeFileSync(__dirname + '/index.html', html);
