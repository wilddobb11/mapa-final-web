# Accounts and roles in the cloud: design

State: approved by the user 2026-12-26, with the limits and the Supabase library. Phase 1 is built and approved ([plan](../plans/2026-12-26-my-roles.md)); phase 2 too ([plan](../plans/2026-12-26-accounts.md)); phase 3 too ([plan](../plans/2026-12-27-cloud-roles.md)); phase 4 is built, not tried yet by the user ([plan](../plans/2026-12-27-program-accounts.md)); phase 5 has its [plan](../plans/2026-12-27-public-opening.md).

"Role" here is what the app calls a "lista" today. Lines marked *(call)* were decided by the builder, not by the user.

## Intent

Anybody who plays tabletop roleplaying games can use the whole app from a web page, without downloading it. They log in, choose one of their roles saved in the cloud and work as in the app of today. The Windows program offers the same. Both can also be used as a guest, without an account.

## Goals

- Log in, create an account, recover the password, or enter as a guest, on the page and in the `.exe`.
- "Mis roles": open, create, rename, duplicate, delete, export and import.
- With an account everything is saved in the cloud by itself; as a guest, on the computer, as now.
- Limits enforced by the server, so that nobody can fill or break it.
- Limits kept as data per plan, so that a paid plan with higher ones can come later.

## Non-goals

- Sharing a role by link (later; see "Ready for links"), several people editing, payments, a phone layout.

## Failures to avoid

- Losing or silently overwriting somebody's work.
- One account reading the roles of another.
- A limit that only the page checks.
- Changing how the app works inside a role.

## Approaches

| | For | Against |
| --- | --- | --- |
| **A. Supabase (chosen by the user)** | Accounts, passwords, database and files solved; the database itself separates the accounts | The free project pauses after a week without use |
| B. Cloudflare with accounts of our own | Generous free plan | Passwords and recovery to build and maintain |
| C. A rented server | Full control | Monthly cost, updates, backups and security on the user |

## Screens

Mockups approved 2026-12-26.

1. **Entrance:** email and password, "Entrar", "Crear cuenta", "He olvidado la contraseña", "Entrar como invitado" with the note that roles stay in that browser. Somebody already logged in, or a returning guest, goes straight to "Mis roles" *(call)*.
2. **"Mis roles":** a card per role (name, characters, maps, scenes, last change); its menu has "Cambiar nombre", "Duplicar", "Exportar" and "Eliminar…", which asks first. Above, "Importar…", "Crear rol", space used and "Mi cuenta" (log out, delete the account). A guest sees the same with their local roles and "Crear cuenta" in place of the account.
3. **Inside a role:** the app of today. "‹ Mis roles" and the state of the saving replace the "Lista" selector. The list actions of "Archivo" that move to "Mis roles" leave the menu *(call)*.

After creating an account, a guest is asked once whether to copy their local roles to it. The local ones are not deleted *(call)*.

## Limits

Sizes measured with the generators of `bench/`, as exported files: 200 characters with every relation filled, 0.6 MB; 100 characters and 50 scenes that all differ, 1 MB; the same with 5 maps, 0.6 MB; with a very heavy use of fog or drawings, 5 to 6 MB.

Free plan *(all calls; the user delegated them)*:

| Limit | Value |
| --- | --- |
| Roles per account | 10 |
| Characters per role | 150 |
| Scenes per role | 60 |
| Maps per role | 8 |
| Size of a role, without images | 3 MB |
| Image chosen by the user | 10 MB, PNG as today (the app keeps it as PNG or WebP, whichever weighs less) |
| Image as stored | 2 MB; reduced to 3000 px per side, then further until it fits |
| Roles of an account together, without images | 10 MB (added in phase 2: they take room in the database, 500 MB in all) |
| Name of a role | 200 characters (added in phase 2) |
| Space per account | 25 MB, roles and images together (50 MB in the mockup) |
| Accounts | 200; then registration closes with a message |

- With 1 GB of files, 25 MB is about 40 full accounts. The real stop is the size: the counts keep the app comfortable, the bytes keep the server safe.
- The server checks every limit but the size of the chosen image, which never reaches it. The page checks the same first, to explain it in Spanish before work is lost.
- Near a limit it warns; at the limit it refuses only what adds. Changing, deleting and exporting always work.
- The values live in a table of plans, and each account names its plan. A paid plan is a new row. If an account goes back to a smaller plan, nothing is deleted: it can open, export and delete, not add.
- A guest has no new limits, because they cost the server nothing. A role that exceeds the plan is not uploaded; the message says which limit and by how much, and the role stays on the computer.

## Data

- **Plans:** name and limits. **Accounts:** user, plan. **Roles:** id, owner, name, counts and size for the cards, revision, date, and the content in the format of the exported file, without images. **Images:** private files, under owner and role; an image never changes once stored.
- One record per role, not the pieces of the local autosave: with 3 MB at most it is simpler, and it reuses the reading, checking and upgrading of files that already exists *(call)*. Images are sent once and kept on the computer after the first download.
- Anything the file format does not keep today and the local autosave does (ids of images among them) must survive a save and an opening. The plan starts by listing it.

## Saving

- Changes are written to the computer first and then to the cloud: 10 seconds after the last change, at most every 30 seconds, and on leaving the role. "Guardar" does it at once; the file is made with "Exportar" *(call)*. As a guest "Guardar" stays as it is.
- States shown: "Guardado", "Guardando…", "Sin conexión: guardado en este equipo", and the error with what to do.
- Without connection the roles already opened on that computer can be edited, and are sent when it returns.
- Each save says which revision it starts from. If the cloud has another one, nothing is overwritten: the user chooses between loading the cloud version and keeping theirs as a copy. If the copy exceeds the number of roles, it stays on the computer and can be exported.
- Logging out with changes not sent asks first. The local copy of an account is separate from the guest's and is removed on logging out.

## Security

- Every table and file is closed by default; an account reaches only its own. Roles are written only through server functions that check owner, revision and limits.
- Only the public key is in the page. The administration key never enters the repository, which is public, nor the program.
- Registration asks for a confirmed email and a check against robots. Passwords are handled by Supabase alone.
- The page's content policy, which today allows no connection, allows only the project's address and that check.
- Deleting the account deletes its roles and images. A short privacy page says what is kept and why.

## The Windows program

The same page inside the same window. Links in emails open in the normal browser. The lists already there appear when entering as a guest: that data is not moved or renamed. If a role in the cloud was saved by a newer version of the app, an older program does not open it and asks to update.

## Ready for links

Nothing is built for them now. What makes them possible later: roles and images have ids of their own, everything is private, and access goes through the server, where a function can remove the secrets before sending anything to the players.

## Constraints

- New work on the branch `cloud`; `master` changes only when the user approves. Never push to `friends`.
- `@supabase/supabase-js` would be the first runtime dependency, against the rule of none *(call)*: sessions and their renewal are better left to the official library. Approved by the user.
- The interface is in Spanish, code and documents in English.
- Two free Supabase projects: one for tests, one real. Tests never touch the real one.
- Without a sending service, Supabase only sends emails to the project's own team, 2 per hour. Real users need one; the free plan of Resend, for example, sends 100 a day and verifies a domain. A domain has a yearly cost. Only the last phase needs both.

## Phases

Each one ends with the user's review.

1. **"Mis roles" for the guest**, without server.
2. **Accounts:** the project, the tables, access rules and limits; entrance screen.
3. **Roles in the cloud:** saving, images, no connection, two computers at once, from guest to account.
4. **The Windows program.**
5. **Opening to the public:** domain, emails, check against robots, closing the registration, deleting the account, privacy.

The page is on GitHub Pages while it is built (user, 2026-12-26): <https://wilddobb11.github.io/mapa-final-web/>, public. Cloudflare *(call)* is decided in phase 5.

The user creates the accounts of Supabase, Cloudflare and the email service, and buys the domain; the steps are given when each is needed. That of Supabase is needed to try phase 2; the others can wait for the end.

## Checks that matter most

- With two accounts, neither reads, changes or deletes anything of the other, also calling the server without the page.
- Each limit is refused by the server when the page is bypassed.
- A role with everything in it is the same after saving to the cloud and opening on another computer.
- Losing the connection at any moment of a save loses nothing.
- Two computers with the same role: no change disappears without a question.
- The guest's existing lists are intact after updating.

## Left to the builder

Names of tables and functions, texts of the messages, how the screens are split in files, and how the server counts the space of images, which must be proved in phase 2 before going on: no per-account quota was found in the service.
