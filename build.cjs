// Create a portable, network-independent browser demo from the project's local assets.
const fs = require('node:fs');
const path = require('node:path');
const read = (file) => fs.readFileSync(path.join(__dirname, file), 'utf8');
const model = fs.readFileSync(path.join(__dirname, 'assets/models/order.glb')).toString('base64');
function pack(entry, target) {
  const page = read(entry)
    .replace('id="valleyData"></script>', () => {
      const here = path.join(__dirname, 'assets/valley');
      const data = {};
      for (const filename of fs.readdirSync(here))
        if (/\.(jpg|glb)$/.test(filename)) {
          data[filename] =
            'data:' +
            (filename.endsWith('.jpg') ? 'image/jpeg' : 'model/gltf-binary') +
            ';base64,' +
            fs.readFileSync(path.join(here, filename)).toString('base64');
        }
      return 'id="valleyData">' + JSON.stringify(data) + '</script>';
    })
    .replace(
      /id="(Ash|Briar|Moon)Data"><\/script>/g,
      (_, id) =>
        'id="' +
        id +
        'Data">' +
        fs.readFileSync(path.join(__dirname, 'assets/models', id + '.glb')).toString('base64') +
        '</script>',
    )
    .replace('id="knightData"></script>', () => 'id="knightData">' + model + '</script>')
    .replace(
      /<link rel="stylesheet" href="([^"]+)">/g,
      (_, file) =>
        '<style>\n' +
        read(file).replace(
          /url\((fonts\/[^)]+\.woff2)\)/g,
          (_, font) =>
            'url(data:font/woff2;base64,' +
            fs.readFileSync(path.join(__dirname, font)).toString('base64') +
            ')',
        ) +
        '\n</style>',
    )
    .replace(
      /<script src="([^"]+)"><\/script>/g,
      (_, file) => '<script>\n' + read(file).replace(/<\/script/gi, '<\\/script') + '\n</script>',
    )
    .replace(
      '</body>',
      () =>
        '<!--\n' +
        ['vendor/THREE-LICENSE.txt', 'fonts/Spectral-LICENSE.txt', 'fonts/Golos-LICENSE.txt']
          .map(read)
          .join('\n\n') +
        '\n-->\n</body>',
    );
  const bundled = page.replace(
    /src="(assets\/\w+\.png)"/g,
    (_, file) =>
      'src="data:image/png;base64,' + fs.readFileSync(path.join(__dirname, file)).toString('base64') + '"',
  );
  const output = path.join(__dirname, target);
  fs.writeFileSync(output, bundled);
  console.log(output, Buffer.byteLength(bundled), 'bytes');
}
pack('index.html', 'Ashen-Choir.html');
if (fs.existsSync(path.join(__dirname, 'workshop.html'))) pack('workshop.html', 'Templar-Viewer.html');
