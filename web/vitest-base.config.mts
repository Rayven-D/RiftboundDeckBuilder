// Base Vitest settings for `ng test` (angular.json `test.options.runnerConfig`). The Angular builder supplies
// everything else (build, jsdom, setup files); this only adds what it leaves at Vitest's defaults.
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // H-1313: the first test of a page spec pays that page's first render (about 1.5 to 2.5 s on an idle machine:
    // Material and the page's component tree). Under a loaded machine (the full suite plus other work) that went past
    // Vitest's 5 s default in COLL-001 S1, AC 45, H-679, OWN-008 and R-06, with nothing wrong. A test that hangs still
    // fails, at 15 s.
    testTimeout: 15_000,
  },
});
