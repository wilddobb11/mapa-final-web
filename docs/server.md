# The server

Accounts, and from phase 3 the roles in the cloud, live in [Supabase](https://supabase.com): a PostgreSQL database with users, files and access rules. Design in [superpowers/specs](superpowers/specs/2026-12-26-cloud-accounts-design.md).

## How it is protected

Anybody can read the page and its public key, so the page protects nothing: the server does.

- `supabase/migrations/` describes it all: tables, rules, functions. It is the only place to change them, with a new file each time.
- **Tables:** `plans` (limits of each plan), `accounts` (user and plan), `roles` (one per role: the exported file as text, its counts, size, revision and date), `images` (permissions to upload), `settings` (what fits in the whole project: 200 accounts, 300 MB of roles, 900 MB of images). An account reads its own rows and writes none.
- **Functions**, the only way to write: `save_role`, `delete_role`, `allow_image`. They check owner, revision and limits, and count characters, scenes, maps and bytes themselves. The saves of an account go one by one, so several at once do not pass a limit. When the whole project is full they answer `server_full`, before Supabase stops the database for everybody. Also `my_usage` and `registration_open`, which only read, and `image_allowed`, for the rule of the files.
- **Revision:** a save says which one it started from; if the server has another, it answers `conflict` and changes nothing.
- **Limits:** over one, only what adds is refused; a role can always be made smaller or deleted. To change a plan, edit its row in `plans`; to give an account another plan, its `plan_id`.
- **Images:** private bucket, PNG or WebP up to 2 MB, at `<account>/<role>/<image>`, never replaced. They go before the role that names them: a role naming one that is not there is refused (`missing_image`). `allow_image` answers false for one already stored. A file cannot be measured while it arrives, so the page first asks permission with its size. Once stored the real size counts, whatever was said; a false size could gain 20 MB at most, once (10 permissions waiting, for an hour). Addresses to upload later ("signed") are not given: they would skip the rule. Files left behind keep counting until they are removed: `unused_files` lists those that no role names and are not being uploaded (their permission lasts an hour), and only those can be removed, asked again at that moment.
- **New accounts:** refused when the project is full; several at the same instant could pass it by a few. Whoever does not confirm the email in a day loses the place, so that invented emails do not keep the registration closed.

- **Growth:** each save leaves the old text in the database until PostgreSQL cleans it, once a minute, and then that room is used again. Measured (2026-12-27, 100 saves of 1 MB in 90 s): 75 MB at most, 10 per 10 saves between cleanings. At one save every 10 s, a role takes up to 7 times its size while it is being edited; 200 MB are left for that over the 300 of all the roles.

## The accounts

- Passwords are handled by Supabase alone; at least 8 characters.
- The link that confirms an email does not log in: anybody could send one of an account of their own, and whoever opened it would keep their roles there. The one of a forgotten password only serves to change it.
- The page never tells whether an email has an account. For the server not to tell so easily either, the confirmation of phones must be on, though phones are not used. Called directly it can still be found out (a field that differs, "too many emails" only for those that exist); that belongs to Supabase, and the check against robots of phase 5 makes it slow.
- With the email service of Supabase only the members of the project receive emails, 2 per hour for the whole project (sign-ups and passwords together, on any paid plan too) and one per minute for each person. Over that nothing is sent, and the page answers as if it had been, not to tell who has an account. Only an email service of our own (phase 5) raises it. Its emails are in English until phase 5.

## On this computer

Needs Docker running. Emails are not sent: they stay in the mailbox at <http://127.0.0.1:55324>.

```
npm run server        # starts it (the first time downloads some GB)
npm run test:server   # the checks, from outside, with the public key
npm run test:accounts # the entrance in a browser, against this server
npm run test:program  # the Windows program, a copy with its own data (needs the .NET SDK)
npx supabase db reset --local   # empties it and applies the files again
npx supabase stop     # stops it
```

Its ports (553xx) are not the usual ones, so it lives beside other local projects.

## A project in Supabase

There will be two: one for tests, connected to the page while it is built, and the real one (phase 5). For each:

1. Apply `supabase/migrations/` in order: `npx supabase link` and `npx supabase db push`, which ask the owner to sign in, or paste each file in the SQL editor of the panel. In the test project the first one was pasted (2026-12-27), so the tool does not know it is there: the next ones are pasted too. The second, `20261227100000_cloud_roles.sql`, was pasted too (2026-12-27).
2. In the panel, under Authentication:
   - addresses: the site and the return address are those of the page, <https://wilddobb11.github.io/mapa-final-web/>;
   - email: confirmation on, minimum password of 8 characters;
   - phone: confirmation on, without turning on access by phone (see "The accounts");
   - anonymous access off, and the limits of requests looked at: those of `config.jsonc` are high only for the tests.
3. Put in `.env` the address (`VITE_SUPABASE_URL`), the public key that starts with `sb_publishable_` (`VITE_SUPABASE_KEY`) and the address of the page (`VITE_PAGE_URL`), and build. Those three are public. The `.exe` takes them in the same way: it speaks to the project it was built with, and has to be built again when that changes. `.env.local` is ignored by git, for anything else. The key that starts with `sb_secret_` and the password of the database never go in the repository, the page nor a chat.

A free project is paused after a week without use; it is started again from its panel. The page shares its address with every other page of `wilddobb11.github.io`, which could read the session and the roles kept in the browser: none that is not trusted should be published there, and the public opening needs its own domain.

The checks of `supabase/tests/` create and delete accounts: they only know the local server.
