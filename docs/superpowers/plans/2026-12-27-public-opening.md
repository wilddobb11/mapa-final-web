# Opening to the public (phase 5) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

State: waiting for the user's approval and answers. Nothing built.

**Goal:** Anybody can create an account on the page, at its own address, and use it safely; and can delete it.

**Architecture:** Two environments. The one of today (GitHub Pages and the test project) stays for trying things; the real one has its own domain, hosting, project and email service. The code is the same: what changes is `.env`. Tasks 1 to 4 need nothing from the user; task 5 is made with them, step by step.

**Tech Stack:** what the project already uses; Cloudflare Pages (hosting) and Turnstile (check against robots), an email service (Resend). No new library in the page.

**Spec:** [2026-12-26-cloud-accounts-design.md](../specs/2026-12-26-cloud-accounts-design.md), sections "Security", "Limits" and "Constraints".

## What was found (2026-12-27, official pages)

- **GitHub Pages** says its sites "shouldn't be used for sensitive transactions like sending passwords", nor for commercial software as a service. It serves for trying, not for opening. Besides, its address is shared with any other page of the same user.
- **Supabase, free:** two active projects per person, 500 MB of database, 1 GB of files, 5 GB of traffic a month, pause after a week without use and **no backups**. Pro, 25 dollars a month: daily backups kept 7 days, no pause.
- **Its emails** only reach the project's team, 2 an hour, on every plan. An email service of our own works on the free plan, 30 an hour at first, adjustable.
- **Resend, free:** 100 emails a day, 3,000 a month, 3 domains. It needs a domain.
- **The check against robots** of Supabase covers signing up, logging in and recovering the password, not renewing the session. So the program needs it too, and its address (`https://friends.local`) is nobody's.
- An account that owns files cannot be deleted before its files.

**State:** approved (user, 2026-12-27), as Constelarol. Tasks 1 to 4 built; what differs is in [progress.md](../../progress.md). `public/check.html` is `check/index.html`, `public/` is `pages/`, `scripts/` is `tools/`.

## Global Constraints

- Never `sb_secret_…`, the password of the database, the key of the email service nor the secret of Turnstile in the repository, the page or the chat: the user pastes them where they go.
- Tests only on the local server; on the real project only what a visitor can do, with the user's own account.
- The migrations already pasted are not edited: a third file.
- The program stays apart (user, 2026-12-27): not published nor in the repository. It must go on working.
- Interface in Spanish; code and documents in English. Each task updates its documents.

## Decisions *(calls)*

- **Check against robots in a small page of its own**, `check.html`, shown in a frame of the entrance; it hands over the pass. The code of Cloudflare never runs in the page that holds the session and the roles, and the program uses the same frame. It is asked only on sending the form.
- **Deleting the account:** in "Mi cuenta", "Eliminar mi cuenta…", which says what is lost, offers exporting first and asks to type the email. It deletes the files, then the user; the roles go with it. If it is cut, it can be repeated. It cannot be undone. The lists of the guest stay.
- **Backups:** without paying there are none. `npm run backup` on the user's computer saves the database and the files in a folder outside the repository, and `docs/server.md` says how to put them back. It is a remedy: it depends on running it. Pro is advised as soon as there are strangers with work of theirs in it.
- **Privacy page** in Spanish: what is kept, why, where, who else handles it (Supabase, Cloudflare, the email service), how to delete it and whom to write to. And short terms: use as it is, what is not allowed, minimum age. They are a sensible draft, not legal advice.
- **Opening in two steps:** first registration for 10 accounts, for the user's group; then 200.
- **Not included:** payments, links for players, phone layout, statistics of use, an administration page. The panel of Supabase serves for that; the steps are written.

## Review Focus

1. A pass that expired, used twice or never given (blocker, Cloudflare down): a clear message, and what was typed is kept.
2. Deleting the account with another tab or computer open, cut halfway, or with a role being sent: nothing comes back to life and nothing gets stuck.
3. Many signing up at once, or a robot calling the server directly: the emails of the day are not used up by one.
4. The page of tests and the real one mixed up: a session, an email link or a build of one in the other.
5. A backup that cannot be put back.

---

### Task 1: Deleting the account

**Files:** create `supabase/migrations/20261228000000_delete_account.sql`; modify `supabase/tests/run.js`, `src/cloud/server.js`, `src/cloud/sync.js`, `src/ui/account.js`, `src/main.js`, `e2e/accounts.js`; documents `docs/server.md`, `docs/project.md`.

**Produces:** `delete_my_roles() → setof text` (deletes the roles and gives the files left) and `delete_account()`, which raises `files_left` while there are any. `sync.removeAccount() → { ok, message }`. A save that arrives later is refused, since its account does not exist.

- [x] **Step 1:** Failing checks in `supabase/tests/run.js`: it deletes the user, roles and files of that account only; refused with files left and without a session; the old session cannot save nor upload.
- [x] **Step 2:** Failing checks in `e2e/accounts.js`: wrong email typed; deleted, and the entrance appears with the lists of the guest intact; another tab and another computer say that the session ended; cut between the files and the user, and repeated.
- [x] **Step 3:** Implement, all suites, commit.

### Task 2: The check against robots

**Files:** create `public/check.html`, `src/ui/robotCheck.js`; modify `src/cloud/config.js`, `src/cloud/session.js`, `src/cloud/messages.js`, `src/ui/entrance.js`, `vite.config.js`, `supabase/config.jsonc`, `e2e/accounts.js`, `e2e/program.js`; documents.

**Produces:** `askPass() → Promise<string>`, given to `signInWithPassword`, `signUp` and `resetPasswordForEmail` as `captchaToken`. `VITE_CHECK_URL` and `VITE_CHECK_KEY`; without them nothing is asked, as now. The frame only answers to the page and the program (`postMessage` with the origins checked on both sides).

- [x] **Step 1:** Prove first, with the test keys of Cloudflare, that the frame gives a pass in the browser and inside the program. If the program cannot, stop and raise it.
- [x] **Step 2:** Failing checks: each of the three forms sends a pass; one refused, expired or that never comes gives its message in 15 s and keeps what was typed; the server refuses without it.
- [x] **Step 3:** Implement, all suites, commit.

### Task 3: Privacy, terms and emails in Spanish

**Files:** create `public/privacidad.html`, `public/condiciones.html`, `supabase/emails/` (confirm, recover); modify `src/ui/entrance.js`, `src/ui/account.js`, `supabase/config.jsonc`; documents.

- [x] **Step 1:** The two pages, with the light and dark looks of the app and no script; links at the entrance ("Al crear la cuenta aceptas…") and in "Mi cuenta".
- [x] **Step 2:** The emails, used by the local server and checked in its mailbox; the user pastes them in the panel in task 5.
- [ ] **Step 3:** The user reads the texts before the opening. Commit.

### Task 4: Two environments and backups

**Files:** create `.env.production-site`, `public/_headers`, `scripts/backup.js`; modify `vite.config.js`, `package.json`, `.gitignore`; documents `docs/server.md`.

**Produces:** `npm run build:site` builds the real page in `site/`; `npm run build` goes on building the one of tests, with a visible "Versión de pruebas" at its entrance. `npm run backup` and `npm run backup:restore`, the second only on the local server unless told the project by name.

- [x] **Step 1:** Failing check: each build only holds the address and keys of its own.
- [x] **Step 2:** Headers: the content policy, no frames from others, no referrer, the page never kept old by the browser.
- [x] **Step 3:** A backup of the local server, emptied, put back: the same accounts, roles and images, and logging in works. Commit.

### Task 5: The real project, with the user

One step at a time, with its link, and checked from outside after each one.

- [ ] **Step 1:** Domain, in Cloudflare. **Step 2:** The real project of Supabase, with the three files pasted, the settings of `docs/server.md` and two-step access in the user's accounts. **Step 3:** The email service, with the records of the domain and the emails in Spanish. **Step 4:** Turnstile. **Step 5:** The page in Cloudflare Pages at its address.
- [ ] **Step 6:** From outside: without an account everything is closed, the headers, the three emails arrive (also in Gmail and Outlook, not in spam), registration closed at its limit.
- [ ] **Step 7:** A first backup of the real project.

### Task 6: Closing the phase

- [ ] **Step 1:** Independent review, security first, with the Review Focus. Findings corrected, each with a check that failed first.
- [ ] **Step 2:** All the suites; the program built with the real project, for the user.
- [ ] **Step 3:** All documents against the app; section 20 of the test guide, in Spanish. Commit.
- [ ] **Step 4:** Opening for 10 accounts; after the user's approval, for 200.
