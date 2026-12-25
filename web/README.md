# Web

This project was generated using [Angular CLI](https://github.com/angular/angular-cli) version 22.3.0.

## Development server

To start a local development server, run:

```bash
ng serve
```

Once the server is running, open your browser and navigate to `http://localhost:4200/`. The application will automatically reload whenever you modify any of the source files.

## Code scaffolding

Angular CLI includes powerful code scaffolding tools. To generate a new component, run:

```bash
ng generate component component-name
```

For a complete list of available schematics (such as `components`, `directives`, or `pipes`), run:

```bash
ng generate --help
```

## Building

To build the project run:

```bash
ng build
```

This will compile your project and store the build artifacts in the `dist/` directory. By default, the production build optimizes your application for performance and speed.

Use `npm run build` (production) or `npm run build:preview` (preview, output `dist/web-preview`) instead of a
bare `ng build`: they set the per-build `appVersion` (`web-prod-<7 hex of the commit>`). Deploy notes,
including the preview-channel command `npm run deploy:preview -- <channel>`, are in the repo `README.md`.

## Running unit tests

To execute unit tests with the [Vitest](https://vitest.dev/) test runner, use the following command:

```bash
npm test
```

It runs the unit tests, then the speed tests (`*.timing.spec.ts`, each file in its own worker). `ng test`, `--filter` and an
`--include` of a folder leave the speed tests out. One file: `npm test -- --include=src/app/core/wishlist/wishlist.timing.spec.ts`.

## Running end-to-end tests

For end-to-end (e2e) testing, run:

```bash
ng e2e
```

Angular CLI does not come with an end-to-end testing framework by default. You can choose one that suits your needs.

## Additional Resources

For more information on using the Angular CLI, including detailed command references, visit the [Angular CLI Overview and Command Reference](https://angular.dev/tools/cli) page.
