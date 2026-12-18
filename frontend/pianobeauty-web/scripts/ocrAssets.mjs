import { createRequire } from 'node:module';
import { createReadStream, readFileSync } from 'node:fs';

const resolve = createRequire(import.meta.url).resolve;
const assets = new Map([
  ['worker.min.js', resolve('tesseract.js/dist/worker.min.js')],
  ['tesseract-core-lstm.wasm.js', resolve('tesseract.js-core/tesseract-core-lstm.wasm.js')],
  ['eng.traineddata.gz', resolve('@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz')],
]);

// Tesseract loads classic scripts via importScripts. Serve the packaged bytes
// unchanged under the same paths in development and the production build.
export function ocrAssets() {
  return {
    name: 'local-ocr-assets',
    configureServer(server) {
      server.middlewares.use('/ocr-assets', (req, res, next) => {
        const name = req.url.split('?')[0].slice(1);
        const file = assets.get(name);
        if (!file) {
          return next();
        }
        res.setHeader(
          'Content-Type',
          name.endsWith('.js') ? 'text/javascript' : 'application/octet-stream',
        );
        createReadStream(file).on('error', next).pipe(res);
      });
    },
    generateBundle() {
      for (const [name, file] of assets) {
        this.emitFile({
          type: 'asset',
          fileName: 'ocr-assets/' + name,
          source: readFileSync(file),
        });
      }
    },
  };
}
