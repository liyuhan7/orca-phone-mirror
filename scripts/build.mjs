import { build } from 'esbuild'
import { readFileSync } from 'node:fs'

// The engine also runs as a classic worker. Only the browser bundle needs ESM exports.
await build({
  entryPoints: ['web/main.js'], outfile: 'web/app.js', bundle: true,
  minify: true, target: 'chrome120', legalComments: 'inline',
  plugins: [{
    name: 'mirror-engine',
    setup(builder) {
      builder.onResolve({ filter: /^\.\/engine$/ }, () => ({ path: 'engine', namespace: 'mirror' }))
      builder.onLoad({ filter: /.*/, namespace: 'mirror' }, () => ({
        contents: readFileSync('server/engine.js', 'utf8') + '\nexport { createMirrorEngine }'
      }))
    }
  }]
})
