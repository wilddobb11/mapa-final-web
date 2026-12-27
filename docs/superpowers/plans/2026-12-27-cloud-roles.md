# Roles in the cloud (phase 3) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

State: approved by the user 2026-12-27 and built; waits for the second file of tables in the user's project, to be published, and for the user's review. What differs is in [progress.md](../../progress.md).

**Goal:** With an account, "Mis roles" shows the roles of the cloud on any computer, and they save themselves, images included, without losing work when the connection fails or two computers change the same role.

**Architecture:** The app inside a role does not change: it goes on working on the store, saved in the browser's database. Each account has its own database there, apart from the guest's. A new module, `sync`, sends what the store marks as changed and brings what is newer in the cloud. Entering or leaving an account reloads the page, which opens the right database: nothing of one is ever in memory with the other.

**Tech Stack:** what the project already uses; the local Supabase for the tests.

**Spec:** [2026-12-26-cloud-accounts-design.md](../specs/2026-12-26-cloud-accounts-design.md), sections "Data", "Saving" and "Limits".

## Global Constraints

- Free plan: 10 roles, 150 characters, 60 scenes, 8 maps, 3 MB per role and 10 MB in all without images, name of 200 characters; chosen image 10 MB, stored image 2 MB and 3000 px per side; 25 MB per account. The page reads them from the server (`my_usage`), never written twice.
- First to the computer, then to the cloud: 10 s after the last change, at most every 30 s, and on leaving the role, "Guardar" and hiding the tab.
- Nothing is overwritten without asking. As a guest nothing changes, neither its database (`friends`, version 5) nor its files.
- Over a limit only what adds is refused; changing, deleting and exporting always work.
- `sync` and the server module are the only ones that know about the cloud; views get plain texts and states.
- Interface in Spanish; code and documents in English. Each task updates its documents.
- Built and tested on the local server. The published page changes only at the end of task 5, and the user's project before it.

## What the exported file does not keep

Compared with the browser's database: the ids of characters, statuses, scenes, tables, maps, attributes and missions (made again on reading, and only used inside the role), the undo steps (never stored), the date (the server has it) and **the ids of the images**, which are needed to find their files. So the content sent is the exported file with each image replaced by its id, size and type.

## Decisions *(calls)*

- **"Changed" means "not in the cloud yet"** with an account: the mark that today says "Sin guardar en archivo" is reused. It is already written together with the role in one operation, so a cut at any moment never leaves a change without its mark.
- **The revision of the cloud** a role comes from is kept in the role itself, as its date is.
- **An empty account shows no example and no "Rol 1"**, only "Aún no tienes roles" and its two buttons.
- **A role is downloaded when it is opened**, not all at the start. Without connection, the cards not on this computer say so and do not open.
- **Deleting needs connection**, unless the role was never sent.
- **Coming back to the tab** looks for something newer: an open role without own changes is updated, and it says so; with changes, it is the question of two computers.
- **Two computers:** "«X» ha cambiado en otro ordenador." with "Cargar la de la nube" and "Conservar la mía como copia". If it was deleted there: "Volver a subirlo" or "Eliminarlo también aquí".
- **Limits while editing:** adding character 151 is refused at once with its message, as other refused edits are. The size is known only on saving: then the role goes on being saved on the computer, and the state says which limit and by how much.
- **"Guardar"** sends now, without a file. "Opciones" does not offer the autosave time with an account.
- **From guest to account:** asked once per account and computer, choosing which; also later from "Mi cuenta". They are copies: the guest's stay. The example is not offered if it was never touched.
- **Logging out** removes the copy of the account from this computer; with something not sent, it asks first. A session that ends by itself removes nothing.
- **Files no longer used** are found by the server and removed by the page after a save and at the start, so a failure is repaired by itself.

## Review Focus

1. The connection is cut, the tab closed or the computer turned off at any point of a save: after opening again, nothing typed is missing, here or in the cloud.
2. Two computers, or two tabs of the same browser, with the same role: no change disappears without a question.
3. Entering with another account on the same computer: nothing of the first is seen or sent.
4. Images: a large one, WebP, the same one in two layers, replaced and brought back with undo, a role duplicated, a file with images over the limit imported.
5. A role made by a newer version of the page, or a content that cannot be read: a clear message, and it is not replaced.

---

### Task 1: The server for images and leftovers

**Files:** create `supabase/migrations/20261227100000_cloud_roles.sql`; modify `supabase/tests/run.js`, `docs/server.md`.

**Produces:** the bucket accepts PNG and WebP; path `<owner>/<role>/<image>`, without extension; `allow_image(...) → boolean`, false if the file is already there; `unused_files() → setof text`, the files of one's own whose role does not exist, or that its content no longer names and are over an hour old.

- [ ] **Step 1: Failing checks:** WebP passes, GIF does not; the answer of `allow_image`; `unused_files` returns the ones of a deleted role at once, a replaced one only after an hour, never one in use nor of another account.
- [ ] **Step 2:** Migration, `npm run test:server` complete, documents. Commit: `Server: WebP images and unused files`.
- [ ] **Step 3:** Measure how the database grows with 200 saves of 1 MB, 10 s apart in the clock of the server, and write it in `docs/server.md`. If it does not settle, longer times between saves.

### Task 2: A role as the cloud keeps it

**Files:** create `src/cloud/roleContent.js`, `src/cloud/images.js`, `tests/roleContent.test.js`; modify `src/model/fileMaps.js` (reads the `id` of an image), `src/ui/imageImport.js`.

**Produces:** `toCloud(role) → { text, images: Map<id, dataUrl> }`; `fromCloud(text, { id, revision, modifiedAt, images }) → role`; `imageIdsOf(text) → string[]`; `fitImage({ dataUrl, width, height }, { maxSide, maxBytes }) → Promise<image>`.

- [ ] **Step 1: Failing tests:** a role with everything (scenes, statuses, maps, fog, drawings, missions, attributes, WebP and PNG) and 50 random campaigns: back from the cloud they export the same file, with the same image ids; the text holds no image; a newer version gives its message.
- [ ] **Step 2:** Implement. Commit: `Roles in the form of the cloud`.

### Task 3: A database for each account

**Files:** modify `src/model/store.js`, `src/model/storage.js`, `src/model/autosave.js`, `src/main.js`, `src/ui/home.js`, `src/ui/entrance.js`, `src/ui/account.js`; tests of each.

**Produces:** `createStore(initial, { now, account })`: with `account` it can be empty (`getState().roles` is `[]` and `activeRole()` a blank one that is never stored); `store.fromCloud(role)` puts or replaces a role without marking it; `store.sent(id, { revision, cloudRevision })` unmarks it only if it has not changed since; `role.cloudRevision`, absent in duplicates and copies. `openStorage({ name: 'friends-account-<user>' })`. `autosave.flush() → Promise<'saved' | 'conflict' | 'failed'>`.

- [ ] **Step 1: Failing tests:** the empty store and its views; a duplicate has no revision; a change made while sending stays marked; what is marked survives closing at any point (a cut between each pair of operations).
- [ ] **Step 2: Failing browser checks:** the guest's roles are not seen inside the account nor the other way round; another account sees nothing of the first; the guest's are intact after logging out; the reload does not ask "¿Salir del sitio?".
- [ ] **Step 3:** Implement. Commit: `Each account with its own database`.

### Task 4: Sending and bringing

**Files:** create `src/cloud/server.js`, `src/cloud/sync.js`, `tests/sync.test.js`, `src/ui/saveState.js`, `src/ui/conflict.js`; modify `src/cloud/messages.js`, `src/main.js`, `src/ui/topbar.js`, `src/styles.css`, `e2e/accounts.js`.

**Produces:**

- `createServer(client) → { list(), read(id), save(id, text, revision), remove(id), usage(), hasImage/upload(role, id, dataUrl), download(role, id), clean() }`; each rejects with `{ code }`.
- `createSync(store, { server, autosave, ask, timers, online }) → { state(), subscribe(fn), changed(), sendNow(), open(id), refresh(), pending() }`; `state()` is `{ kind: 'saved' | 'saving' | 'offline' | 'refused' | 'signed-out', message }`. One save at a time; a failure is tried again after 10, 30 and 60 s and when the connection returns.

- [ ] **Step 1: Failing tests** with a false server and clock: the 10 and 30 s; images before the content, and only once; the same content is not sent twice; a cut at each step; `conflict` with each answer, also with 10 roles; deleted elsewhere; each limit; the session ended; coming back to the tab.
- [ ] **Step 2: Failing browser checks** with two contexts as two computers: a role with map and image made in one opens the same in the other; both change it; offline, change, close, open, connection back; server stopped in the middle of a save.
- [ ] **Step 3:** Implement. Commit: `Roles saved in the cloud`.

### Task 5: "Mis roles" with an account

**Files:** modify `src/ui/home.js`, `src/ui/account.js`, `src/ui/roleFiles.js`, `src/ui/options.js`, `src/model/store.js` (limits on editing), `src/ui/places.js` or where the background is chosen; create `src/cloud/limits.js`, `src/ui/copyRoles.js`; tests, `e2e/accounts.js`; docs `project.md`, `README.md`, `testing.md` (section 18), `pending-checks.md`; texts of the tutorial about "Guardar".

- Cards of the cloud and of the computer together; space used ("3,2 de 25 MB"), which warns from 80 %; every action of the cards; importing, with images made to fit; copying from guest; logging out with something not sent.
- [ ] **Step 1: Failing checks** for each of them, the limits at their value and one over, and the texts of each refusal.
- [ ] **Step 2:** Implement; whole suites; screenshots at 1366 px light and 360 px dark. Commit: `"Mis roles" of the account`.
- [ ] **Step 3:** The user pastes the second file of tables in the project; checked from outside; the page is published.

### Task 6: Review and closing

- [ ] **Step 1:** Independent review, loss of work and security first; fix what it finds.
- [ ] **Step 2:** All the suites, the benchmark, and the `.exe` on a copy with its own data (as a guest, everything as before).
- [ ] **Step 3:** Every document against the app; `progress.md`, `testing.md`, `conversations.md`, `CLAUDE.md`. Commit: `Phase 3 finished: roles in the cloud`. Stop for the user's review.

## What the user does

One thing, at the end of task 5: paste a second file of tables in the SQL editor, as the first time.
