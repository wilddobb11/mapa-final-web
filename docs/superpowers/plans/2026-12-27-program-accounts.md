# The Windows program with accounts (phase 4) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

State: approved by the user 2026-12-27 and built; the user has not tried it yet and asked to go on with phase 5. What differs is in [progress.md](../../progress.md).

**Goal:** The `.exe` logs in and has the roles of the cloud, the same as the page, and a guest finds their lists as they were.

**Architecture:** The program already shows the built page inside its window, so phases 1 to 3 are in it, switched off by one condition in `src/cloud/config.js`. It is switched on, and what a window has and a tab does not is adapted: closing, the texts that speak of reloading or of the browser, and the links of the emails.

**Tech Stack:** what the project already uses (.NET 10, WebView2, puppeteer-core); the local Supabase for the tests.

**Spec:** [2026-12-26-cloud-accounts-design.md](../specs/2026-12-26-cloud-accounts-design.md), section "The Windows program".

## Global Constraints

- The data of the user (`%LOCALAPPDATA%\friends`) is neither moved nor renamed, and no test opens it.
- As a guest nothing changes, neither on closing.
- Only the public key is in the program. The session is kept in its data folder, as a browser does; never the password.
- The published page behaves as now.
- Interface in Spanish; code and documents in English. Each task updates its documents.
- Tests only against the local server.

## Decisions *(calls)*

- **Emails:** their links open the published page in the normal browser, which confirms the account or changes the password; then the person logs in in the program. The program needs no address of its own.
- **Closing with an account:** what is being typed is applied, the changes are written on the computer and sent, waiting 5 s at most. If they could not be sent it closes without asking: they are on the computer and go the next time it opens, as when a tab is closed. It only asks if they could not be written on the computer either.
- **Program and page on the same computer** count as two computers: each has its own copy, and the question of phase 3 appears if both change the same role.
- **No update from inside:** an old program that finds a role of a newer version says to get the new program. Where it is downloaded from belongs to phase 5.
- **Which project:** the program carries the address of the one it was built with, today the test one. When the real one exists (phase 5) it is built again; until then it is not for handing out.

## Review Focus

1. The user's program open while the tests run: the tests must refuse to start, never close it nor use its data.
2. Closing twice, or closing while a role is being sent or a question is on screen: it closes, or asks once; it never hangs.
3. Closing without connection right after typing: the change is there on opening again, and goes when the connection returns.
4. Lists made with the version before the accounts: intact for the guest after logging in, copying them, logging out.
5. Turning Windows off with an account: no warning when the computer already has everything.

---

### Task 1: Driving the real program without touching the user's data

**Files:** create `e2e/program.js`; modify `desktop/desktop.csproj`, `package.json`; documents `docs/testing.md`, `docs/project.md`.

**Produces:** `npm run test:program`: builds the page for the local server, publishes the program with it in `node_modules/.cache/program/` and drives that file. `desktop.csproj` takes the page from `$(Page)`, by default `..\dist\index.html`.

WebView2 reads its data folder and its debugging port from the environment (`WEBVIEW2_USER_DATA_FOLDER`, `WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS`), so the program needs no code for tests.

- [ ] **Step 1:** Prove first, with a throwaway copy whose own folder is already another one, that the variable wins over the folder given in the code. If it does not, the folder becomes a build property, as `$(Page)`.
- [ ] **Step 2:** `e2e/program.js` stops before anything if a program is open, and after starting its own checks that the process of WebView2 uses the test folder, or ends it at once.
- [ ] **Step 3:** First checks, as a guest, which must pass with the program as it is: create, edit, export, close with changes (it asks), open again (they are there).
- [ ] **Step 4:** The date of `%LOCALAPPDATA%\friends` is the same before and after. Commit.

### Task 2: The accounts in the program

**Files:** modify `src/cloud/config.js`, `src/cloud/messages.js`, `src/main.js`, `desktop/MainForm.cs`, `e2e/accounts.js`, `e2e/program.js`; create `tests/config.test.js`; documents `docs/project.md`, `docs/server.md`, `README.md`.

**Produces:** `CLOUD` no longer depends on the window; `RETURN_TO` is `VITE_PAGE_URL` in the program (its own address, `https://friends.local`, exists nowhere else). `IN_PROGRAM` in `src/cloud/config.js`, for the texts. Messages between the window and the page: the window sends `closing`; the page answers `ready` once everything is written and sent, or after 5 s.

- [ ] **Step 1: Failing tests:** in the program the emails lead to the published page; without a project the accounts are disabled as now; in the program no text says to reload the page nor speaks of the browser ("Cierra el programa y vuelve a abrirlo", "Consigue la versión nueva del programa").
- [ ] **Step 2: Failing checks in `e2e/program.js`:** logging in, a role with a map and its background, `Guardado`, closing, opening again without the entrance; the role made in the program opens in a browser with the same account, and the other way round; creating an account, whose link opens in a browser, and then logging in; logging out leaves the guest's lists.
- [ ] **Step 3: Failing checks of closing:** a change typed and closed at once is in the cloud; the same without connection closes in under 7 s without asking, and is sent on opening again; closing twice; closing with the question of two computers on screen; as a guest it asks as now.
- [ ] **Step 4:** Implement. With an account, `unsaved` is told to the window only for what this computer does not have, the same rule as `beforeunload`; the window's question then says "Hay cambios sin guardar", without "en archivo".
- [ ] **Step 5:** `npm test`, `npm run test:browser`, `npm run test:accounts`, `npm run test:program`. Commit.

### Task 3: Closing the phase

- [ ] **Step 1:** Lists made with the earlier program, opened with the new one as a guest, copied to an account, logged out: the same (Review Focus 4).
- [ ] **Step 2:** Screenshots of the entrance, "Mis roles" and a role in the program.
- [ ] **Step 3:** One independent review with the Review Focus; its findings corrected, each with a check that failed first.
- [ ] **Step 4:** All the suites; `npm run build:exe`, with the test project; the published page updated.
- [ ] **Step 5:** All documents against the app: `project.md`, `server.md`, `progress.md`, `testing.md` (section 19 of the guide, in Spanish), `pending-checks.md`, `conversations.md`, `README.md`, `CLAUDE.md`. Commit and stop for the user's review, with the steps to try it.
