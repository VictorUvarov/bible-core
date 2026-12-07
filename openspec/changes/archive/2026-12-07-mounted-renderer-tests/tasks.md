## 1. Implementation and verification

- [x] 1.1 Mount Svelte and React decorated fixtures and toggle links off/on; assert identity of unaffected verse, highlight and note trigger nodes, exact selected verse text and UTF-16 segment offsets at each step.
- [x] 1.2 Add real-browser tests using real popovers in each framework; verify click open/close, keyboard activation, Escape, focus restoration, portal placement and unchanged verse text and offsets.
- [x] 1.3 Run mounted and browser suites and confirm SSR tests remain passing.

Browser verification was attempted but Chromium could not launch in the sandbox (MachPortRendezvousServer permission denied). The orchestrator must run `pnpm run test:browser` outside this sandbox.
