import base from './playwright.emulators.config';

/** The project's own emulator config, with Chrome's debugging port open for watch-moving.mjs. Nothing else differs. */
export default {
  ...base,
  projects: base.projects!.map((p) => ({ ...p, use: { ...p.use, launchOptions: { args: ['--remote-debugging-port=9333'] } } })),
};
