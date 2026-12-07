## 1. Workspace layout

- [ ] 1.1 Move Core source, tests, package metadata, build scripts, API documentation, and notice to `packages/bible-core`; verify all original public exports and fixtures remain present.
- [ ] 1.2 Create a private root manifest and configure `packages/*` in the pnpm workspace; verify Core is discoverable with pnpm and a temporary second package is discovered without committing it.
- [ ] 1.3 Update shared Vite+, Fallow, TypeScript, and root scripts for the new paths; verify build, typecheck, format check, lint, and all Core tests through documented root commands.
- [ ] 1.4 Update the lockfile and verify a clean, frozen workspace install with the supported pnpm and Node versions.

## 2. Independent releases

- [ ] 2.1 Update the existing packed-consumer test for the new paths; verify six runtime entry points, strict NodeNext types, the fixture conversion, and the packaged notice.
- [ ] 2.2 Implement a local release-tree command derived from a clean package build and archive, with a root manifest that needs no consumer build; verify its contents and that unknown packages or unsupported `workspace:` dependencies fail without producing a release.
- [ ] 2.3 Add an isolated Git consumer test that commits the release tree to a temporary repository, installs a pinned commit with pnpm, and verifies all exports, declarations, representative conversion, and the notice without workspace aliases.

## 3. Documentation and final checks

- [ ] 3.1 Update root and Core documentation with workspace commands, local release preparation, Git branch or repository publication, pinned installs, ownership transfer, migration, and rights-review steps; verify links and archive contents.
- [ ] 3.2 Run the workspace checks, packed-consumer test, and isolated Git install test; record results and any environment limitations, including whether a hosted GitHub smoke test was possible.
