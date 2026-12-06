// H-865: the dev config for the browser tests on the Firebase emulators (`npm run e2e:emulators`, `ng serve
// --configuration emulators`). A `demo-` project id, as `test:rules` and `test:functions` use: the emulators never reach a
// real project with it, and the Auth email-link, Firestore and Functions emulators all run under this id.
import { environment as dev } from './environment.development';

export const environment = {
  ...dev,
  firebase: { ...dev.firebase, projectId: 'demo-rift-builder' },
};
