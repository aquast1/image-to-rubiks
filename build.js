// Packs everything into one file that works offline: index.html
const fs = require('fs'), read = (f, e) => fs.readFileSync(__dirname + '/src/' + f, e);
fs.writeFileSync(__dirname + '/index.html', read('page.html', 'utf8')
  .replace('/*ENGINE*/', () => read('engine.js', 'utf8'))
  .replace('/*PLAYER*/', () => read('player.js', 'utf8'))
  .replace('/*SAMPLE*/', () => 'data:image/jpeg;base64,' + read('mona.jpg', 'base64')));
