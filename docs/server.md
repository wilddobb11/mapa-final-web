# The server

Accounts, and from phase 3 the roles in the cloud, live in [Supabase](https://supabase.com): a PostgreSQL database with users, files and access rules. Design in [superpowers/specs](superpowers/specs/2026-12-26-cloud-accounts-design.md).

## How it is protected

Anybody can read the page and its public key, so the page protects nothing: the server does.

- `supabase/migrations/` describes it all: tables, rules, functions. It is the only place to change them, with a new file each time.
- **Tables:** `plans` (limits of each plan), `accounts` (user and plan), `roles` (one per role: the exported file as text, its counts, size, revision and date), `images` (permissions to upload), `settings` (how many accounts fit: 200). An account reads its own rows and writes none.
- **Functions**, the only way to write: `save_role`, `delete_role`, `allow_image`. They check owner, revision and limits, and count characters, scenes, maps and bytes themselves. The saves of an account go one by one, so several at once do not pass a limit. Also `my_usage` and `registration_open`, which only read, and `image_allowed`, for the rule of the files.
- **Revision:** a save says which one it started from; if the server has another, it answers `conflict` and changes nothing.
- **Limits:** over one, only what adds is refused; a role can always be made smaller or deleted. To change a plan, edit its row in `plans`; to give an account another plan, its `plan_id`.
- **Images:** private bucket, PNG up to 2 MB, never replaced. A file cannot be measured while it arrives, so the page first asks permission with its size. Once stored the real size counts, whatever was said; a false size could gain 20 MB at most, once (10 permissions waiting, for an hour). Files left behind by a deleted role keep counting until they are removed.
- **New accounts:** the database counts them one at a time and refuses the one that does not fit.

## On this computer

Needs Docker running. Emails are not sent: they stay in the mailbox at <http://127.0.0.1:55324>.

```
npm run server        # starts it (the first time downloads some GB)
npm run test:server   # the checks, from outside, with the public key
npx supabase db reset --local   # empties it and applies the files again
npx supabase stop     # stops it
```

Its ports (553xx) are not the usual ones, so it lives beside other local projects.
