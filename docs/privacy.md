# Privacy and safety

What stands behind the texts of `pages/`, and what the owner has to do for them to be true. Researched 2026-12-27 in the sources at the end. It is not legal advice: with many people, or money, a professional should read it.

## Which rules

The owner is in **Colombia** (user, 2026-12-27): its Law 1581 of 2012 is the first to follow. Anybody can join from anywhere, so the texts also follow the European GDPR, which applies to an owner outside the Union who offers the service to people in it (art. 3).

### Colombia

| Rule | What it asks | Where it is |
| --- | --- | --- |
| Law 1581, arts. 9 and 12; decree 1377, arts. 5 to 8 | Authorization before keeping anything, informed, by writing or by an unmistakable act, with proof kept. Giving a service is not an exception, as it is in Europe | Under "Crear cuenta nueva", and pressing it. The proof: the date of the account and the text of that day, in the history of this repository |
| Decree 1377, art. 13 | A policy with name, town, address, email and **telephone** of who is responsible, purposes, rights, how to use them, date and how long the database will last | `privacidad.html`; the owner's data still missing |
| Law 1581, art. 7; decree 1377, art. 12 | Data of anybody **under 18** only in their best interest and authorized by their parents | **The texts say 16. To decide by the user: 18 is the simple way** |
| Law 1581, arts. 14 and 15 | Questions answered in 10 working days (5 more, explained); claims in 15 (8 more) | `privacidad.html` |
| Law 1581, art. 17 n | Tell the Superintendencia de Industria y Comercio (SIC) about a breach | Below |
| Law 1581, art. 26 | Sending data to a country without enough protection needs an express authorization, or being necessary for the contract | In the authorization |
| Decree 90 of 2018 | Registering the database: companies with over 100,000 UVT of assets, and public bodies | Not for a person |

A reform of the law is in Congress (bill 282 of 2026), not passed as far as was found.

### The others

| Rule | What it asks | Where it is |
| --- | --- | --- |
| GDPR, art. 13 | Who is responsible and how to write to them; purposes and legal basis; who receives the data; other countries; how long; rights; complaints; what is compulsory; automatic decisions | `privacidad.html` |
| Spain, LOPDGDD art. 11 | A first layer where the data is asked (who, what for, rights) and a link to the rest | Under "Crear cuenta nueva" |
| Age | 16 in the GDPR, which countries may lower to 13 (art. 8); 14 in Spain (LOPDGDD art. 7); under 13 the United States ask for the parents (COPPA) | 16 for everybody |
| Storage in the device, LSSI art. 22.2 | Permission, except for what is strictly necessary for what the person asked for | Only the necessary: no notice. Statistics or advertising would need it. Looked at on the published page, logging in too (2026-12-27): no cookie is kept. Colombia has no law of its own for them; with personal data in them, Law 1581 applies |
| Spain, LSSI art. 10 | Name, address, tax number and email of whoever offers the service, if it is an economic activity | Not for an owner in Colombia; name and email are there anyway |
| GDPR, art. 27 | An owner outside the Union who offers the service in it names a representative there, unless it is occasional, without delicate data on a large scale and of little risk | **To decide by the owner** |
| Digital Services Act, arts. 11 to 17 | A contact; terms with what is restricted; a way to report illegal content, with an answer and the reason of each decision | `condiciones.html` |

## What is kept (GDPR art. 30)

| Data | For | Where | Until |
| --- | --- | --- | --- |
| Email, hash of the password | The account | Supabase | The account is deleted |
| Roles and images | The service | Supabase | The same |
| Date, IP address and browser of each access | Sessions and safety | Supabase, Cloudflare | Their own terms |
| Email address and sending of each message | Confirming and recovering | Resend | Its own terms |
| Backups | Recovering from a failure | The owner's computer | 30 days |
| Messages to the contact address | Answering | The mail of the owner | A year |

## Before opening

- [ ] `VITE_OWNER`, `VITE_ADDRESS`, `VITE_CONTACT` and `VITE_DATA_PLACE`. The real page is not built without them. They may go in `.env.production-site.local`, out of the public repository, but the page shows them.
- [ ] The region of the real project, chosen on creating it: it cannot be changed later. In the Union (Frankfurt, Ireland, Paris, Stockholm) it avoids most of the transfers.
- [ ] The data processing agreements (DPA) of Supabase, Cloudflare and Resend, looked at and accepted where they ask for it (GDPR art. 28).
- [ ] Two-step access in GitHub, Supabase, Cloudflare, Resend and the contact mail.
- [ ] In Supabase: SSL enforcement; links of the emails of an hour at most; the check against robots on; its security advisor without warnings.
- [ ] In Resend: no tracking of opens nor links. It breaks the links and would be a use of data the texts deny.
- [ ] The disk of the computer with the backups encrypted (BitLocker or device encryption). **Nothing deletes a backup if `npm run backup` is not run again: by hand after 30 days.**

## When something arrives

- **Somebody asks for their data, or to correct or delete it:** make sure that they are the owner of the account (a message from its address), and answer in 10 working days, or 15 if it is a claim. Deleting: their user in the panel, after its files in Storage.
- **Somebody reports illegal content:** confirm that it arrived; look at it; decide; tell the reason to who reported and to the account. Keep the exchange a year.
- **A leak or a lost backup:** note when it was known and what it touches. Change the keys. Tell the SIC. If people in Europe may be harmed, tell also the authority there within 72 hours (art. 33), and the people if the risk is high (art. 34). Note it down even if nobody is told.

## Against the OWASP standard (ASVS 5.0)

Looked at, not certified: the parts on passwords, sessions, data and headers.

- **Met:** at least 8 characters, any of them, pasting allowed; the emails do not tell who has an account; a forgotten password closes every session; closing the session clears the computer; deleting the account ends it everywhere; headers and content policy; nothing secret in the page; dependencies without known failures (`npm audit`, 2026-12-27).
- **Missing at the first level:** common passwords refused (6.2.4); changing the password from inside, asking for the present one (6.2.2, 6.2.3). Now it is changed only through the email.
- **Recommended:** 15 characters when the password is the only thing asked (also NIST 800-63B). Supabase refuses leaked passwords and ends idle sessions only on the paid plan.
- **Kept in the device:** the roles, not encrypted, to go on without connection (against 14.3.3). The texts say to log out on a shared computer.

## Sources

[Law 1581 of 2012](https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=49981) · [Decree 1377 of 2013](https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=53646) · [Decree 90 of 2018](https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=85039) · [GDPR 3](https://gdpr-info.eu/art-3-gdpr/), [8](https://gdpr-info.eu/art-8-gdpr/), [13](https://gdpr-info.eu/art-13-gdpr/), [27](https://gdpr-info.eu/art-27-gdpr/), [30](https://gdpr-info.eu/art-30-gdpr/), [33](https://gdpr-info.eu/art-33-gdpr/) · [LOPDGDD](https://www.boe.es/buscar/act.php?id=BOE-A-2018-16673) · [LSSI](https://www.boe.es/buscar/act.php?id=BOE-A-2002-13758) · [AEPD, what to tell](https://www.aepd.es/preguntas-frecuentes/2-tus-obligaciones-como-responsable-del-tratamiento/6-el-deber-de-informacion/FAQ-0217-que-informacion-debe-facilitarse-cuando-los-datos-se-obtengan-directamente-del-afectado) · [DSA 14](https://www.eu-digital-services-act.com/Digital_Services_Act_Article_14.html), [16](https://www.eu-digital-services-act.com/Digital_Services_Act_Article_16.html) · [COPPA](https://www.federalregister.gov/documents/2025/04/22/2025-05904/childrens-online-privacy-protection-rule) · [DPA of Supabase](https://supabase.com/legal/customer-resources/data-processing-addendum), [Cloudflare](https://www.cloudflare.com/cloudflare-customer-dpa/), [Resend](https://resend.com/legal/dpa) · [Supabase, before production](https://supabase.com/docs/guides/security/production-checklist) · [ASVS 5.0](https://github.com/OWASP/ASVS/tree/v5.0.0) · [NIST 800-63B](https://pages.nist.gov/800-63-4/sp800-63b/passwords)
