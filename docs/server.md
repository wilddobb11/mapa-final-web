# The server

Accounts, and from phase 3 the roles in the cloud, live in [Supabase](https://supabase.com): a PostgreSQL database with users, files and access rules. Design in [superpowers/specs](superpowers/specs/2026-12-26-cloud-accounts-design.md).

## How it is protected

Anybody can read the page and its public key, so the page protects nothing: the server does.

- `supabase/migrations/` describes it all: tables, rules, functions. It is the only place to change them, with a new file each time.
- **Tables:** `plans` (limits of each plan), `accounts` (user and plan), `roles` (one per role: the exported file as text, its counts, size, revision and date), `images` (permissions to upload), `settings` (what fits in the whole project: 200 accounts, 300 MB of roles, 900 MB of images). An account reads its own rows and writes none.
- **Functions**, the only way to write: `save_role`, `delete_role`, `allow_image`. They check owner, revision and limits, and count characters, scenes, maps and bytes themselves. The saves of an account go one by one, so several at once do not pass a limit. When the whole project is full they answer `server_full`, before Supabase stops the database for everybody. `delete_my_roles` and `delete_account` delete the whole account. Also `my_usage` and `registration_open`, which only read, and `image_allowed`, for the rule of the files.
- **Revision:** a save says which one it started from; if the server has another, it answers `conflict` and changes nothing.
- **Limits:** over one, only what adds is refused; a role can always be made smaller or deleted. To change a plan, edit its row in `plans`; to give an account another plan, its `plan_id`.
- **Images:** private bucket, PNG or WebP up to 2 MB, at `<account>/<role>/<image>`, never replaced. They go before the role that names them: a role naming one that is not there is refused (`missing_image`). `allow_image` answers false for one already stored. A file cannot be measured while it arrives, so the page first asks permission with its size. Once stored the real size counts, whatever was said; a false size could gain 20 MB at most, once (10 permissions waiting, for an hour). Addresses to upload later ("signed") are not given: they would skip the rule. Files left behind keep counting until they are removed: `unused_files` lists those that no role names and are not being uploaded (their permission lasts an hour), and only those can be removed, asked again at that moment.
- **New accounts:** refused when the project is full; several at the same instant could pass it by a few. Whoever does not confirm the email in a day loses the place, so that invented emails do not keep the registration closed.

- **Growth:** each save leaves the old text in the database until PostgreSQL cleans it, once a minute, and then that room is used again. Measured (2026-12-27, 100 saves of 1 MB in 90 s): 75 MB at most, 10 per 10 saves between cleanings. At one save every 10 s, a role takes up to 7 times its size while it is being edited; 200 MB are left for that over the 300 of all the roles.

## The accounts

- Passwords are handled by Supabase alone; at least 8 characters. The page refuses the most used ones (`src/cloud/passwords.js`, a list of 3,000 and some of ours); the server does not, that is of the paid plan. "Mi cuenta" changes it: the present one is proved first, and the other sessions end, though each may last until its key expires, an hour at most.
- The link that confirms an email does not log in: anybody could send one of an account of their own, and whoever opened it would keep their roles there. The one of a forgotten password only serves to change it.
- The page never tells whether an email has an account. For the server not to tell so easily either, the confirmation of phones must be on, though phones are not used. Called directly it can still be found out (a field that differs, "too many emails" only for those that exist); that belongs to Supabase, and the check against robots of phase 5 makes it slow.
- With the email service of Supabase only the members of the project receive emails, 2 per hour for the whole project (sign-ups and passwords together, on any paid plan too) and one per minute for each person. Over that nothing is sent, and the page answers as if it had been, not to tell who has an account. Only an email service of our own (phase 5) raises it. Its emails are in English until phase 5.

- **Deleting the account**, in two calls with the files removed between them, because they can only be removed from outside: `delete_my_roles` returns them, and `delete_account` refuses while anything is left (`files_left`). Cut halfway, it can be repeated. Other tabs and computers find that the account is not there and close its session.
- **Check against robots** (Turnstile, of Cloudflare): each log in, new account and forgotten password brings a pass, which the server asks for once it is turned on in its panel. The code of Cloudflare runs in `check/index.html`, in a frame from another address, so that it never reaches the session. Without `VITE_CHECK_URL` and `VITE_CHECK_KEY` nothing is asked, as in the test project. If something blocks it, the page says so in 15 seconds.

## On this computer

Needs Docker running. Emails are not sent: they stay in the mailbox at <http://127.0.0.1:55324>.

```
npm run server        # starts it (the first time downloads some GB)
npm run test:server   # the checks, from outside, with the public key
npm run test:accounts # the entrance in a browser, against this server
npm run test:backup   # a backup put back; it empties this server
npm run test:program  # the Windows program, a copy with its own data (needs the .NET SDK)
npx supabase db reset --local   # empties it and applies the files again
npx supabase stop     # stops it
```

Its ports (553xx) are not the usual ones, so it lives beside other local projects.

## A project in Supabase

There will be two: one for tests, connected to the page while it is built, and the real one (phase 5). For each:

1. Apply `supabase/migrations/` in order: `npx supabase link` and `npx supabase db push`, which ask the owner to sign in, or paste each file in the SQL editor of the panel. In the test project the first one was pasted (2026-12-27), so the tool does not know it is there: the next ones are pasted too. The second, `20261227100000_cloud_roles.sql`, was pasted too (2026-12-27). The third, `20261228000000_delete_account.sql`, was pasted too (2026-12-27).
2. In the panel, under Authentication:
   - addresses: the site and the return address are those of the page, <https://wilddobb11.github.io/mapa-final-web/>;
   - email: confirmation on, minimum password of 8 characters, and asking for the present password to change it, if the panel offers it. In the test project the confirmation goes off while others evaluate the page, since they would get no email; anybody can then use an email that is not theirs, so it is never off in the real one, and the accounts of the evaluation are deleted at the end;
   - phone: confirmation on, without turning on access by phone (see "The accounts");
   - anonymous access off, and the limits of requests looked at: those of `config.jsonc` are high only for the tests.
3. Put in `.env` the address (`VITE_SUPABASE_URL`), the public key that starts with `sb_publishable_` (`VITE_SUPABASE_KEY`) and the address of the page (`VITE_PAGE_URL`), and build. Those three are public. The `.exe` takes them in the same way: it speaks to the project it was built with, and has to be built again when that changes. `.env.local` is ignored by git, for anything else. The key that starts with `sb_secret_` and the password of the database never go in the repository, the page nor a chat.

A free project is paused after a week without use; it is started again from its panel. The page shares its address with every other page of `wilddobb11.github.io`, which could read the session and the roles kept in the browser: none that is not trusted should be published there, and the public opening needs its own domain.

## The real page

`npm run build:site` builds it: `site/` is the page and `site-check/` the check against robots, each for an address of its own (Cloudflare Pages), with its headers. Its values are in `.env.production-site`, all public; with one missing it is not built, so that nothing of the test project gets in. Every other build says "Versión de pruebas" at the entrance.

- The texts are in `pages/`; who is responsible, whom to write to and where the data is come from those values. What is behind them: [privacy.md](privacy.md).
- The emails are in `supabase/emails/`. In a hosted project they are pasted in its panel, with the subjects of `config.jsonc`.
- In the panel of Turnstile the check must allow the address where `check/` is published. The secret goes only in the panel of Supabase.

## Backups

The free plan of Supabase makes none. `npm run backup -- <project>` saves the accounts, the roles and the images in `constelarol-backups`, in the user's folder (`BACKUP_FOLDER` for another), and removes those older than 30 days, which is what the privacy page says. Nothing runs it by itself. It needs `npm run server`, whose PostgreSQL tools it uses, and a file `.env.backup.local`, written by the owner and ignored by git:

```
BACKUP_URL=https://<project>.supabase.co
BACKUP_SECRET=<the key that starts with sb_secret_>
BACKUP_DB_URL=<Connect, "Session pooler", with the password of the database>
```

Without the name of a project it saves that of this computer. `npm run backup:restore -- "<folder>" <project>` puts one back, only in a project that is empty and has the files of `supabase/migrations/` applied. Everybody logs in again, with the same password. An account deleted after that backup comes back: it has to be deleted again.

**A backup holds emails, encrypted passwords and all the roles: it is private.** Tried only on this computer; with a hosted project, in task 5.

The checks of `supabase/tests/` create and delete accounts: they only know the local server.
