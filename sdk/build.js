const { buildSync } = require('esbuild');

buildSync({
  entryPoints: ['src/index.js'],
  bundle: true,
  minify: true,
  outfile: '../backend/public/sdk.js',
  format: 'iife',
  target: ['es2020'],
});

console.log('SDK built → backend/public/sdk.js');
