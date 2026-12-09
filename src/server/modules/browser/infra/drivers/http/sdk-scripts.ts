import { Router } from 'express';

/** The scripts of the browser SDK, by the name they are served at under /sdk. */
export const SDK_SCRIPTS = {
  'browser.js': { entry: 'src/client/sdk/browser-sdk.ts', globalName: 'Tracklime' },
  'browser-recorder.js': { entry: 'src/client/sdk/browser-recorder.ts', globalName: 'TracklimeRecorder' },
} as const;

type Bundle = (entry: string, globalName: string) => Promise<string>;

/**
 * In development the SDK is bundled on each request, so a change shows on reload; in production `npm run build:sdk`
 * writes the same files to dist/web/sdk, served as static files.
 */
export function createSdkScriptsRouter(bundle: Bundle): Router {
  const sdkRouter = Router();
  sdkRouter.get('/sdk/:file', (req, res, next) => {
    const script = SDK_SCRIPTS[req.params.file as keyof typeof SDK_SCRIPTS];
    if (!script) {
      next();
      return;
    }
    bundle(script.entry, script.globalName)
      .then((code) => res.type('application/javascript').set('cache-control', 'no-cache').send(code))
      .catch(next);
  });
  return sdkRouter;
}

/** Bundles an SDK script with esbuild, loaded only in development. */
export const esbuildBundle: Bundle = async (entry, globalName) => {
  const { build } = await import('esbuild');
  const result = await build({ entryPoints: [entry], bundle: true, format: 'iife', globalName, target: 'es2019', write: false });
  return result.outputFiles[0]?.text ?? '';
};
