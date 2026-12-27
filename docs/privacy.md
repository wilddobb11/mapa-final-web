# Privacy and safety

What stands behind the texts of `pages/`, and what the owner has to do for them to be true. Researched 2026-12-27 in the sources at the end. It is not legal advice: with many people, or money, a professional should read it.

## Which rules

Anybody can join from anywhere, so the texts follow the strictest of the known ones, the European GDPR, and the rest are close to it. It applies to an owner in the Union, and also to one outside who offers the service to people in it (art. 3).

| Rule | What it asks | Where it is |
| --- | --- | --- |
| GDPR, art. 13 | Who is responsible and how to write to them; purposes and legal basis; who receives the data; other countries; how long; rights; complaints; what is compulsory; automatic decisions | `privacidad.html` |
| Spain, LOPDGDD art. 11 | A first layer where the data is asked (who, what for, rights) and a link to the rest | Under "Crear cuenta nueva" |
| Age | 16 in the GDPR, which countries may lower to 13 (art. 8); 14 in Spain (LOPDGDD art. 7); under 13 the United States ask for the parents (COPPA) | 16 for everybody |
| Storage in the device, LSSI art. 22.2 | Permission, except for what is strictly necessary for what the person asked for | Only the necessary: no notice. Statistics or advertising would need it |
| Spain, LSSI art. 10 | Name, address, tax number and email of whoever offers the service, if it is an economic activity | Name and email. **To look at if the owner is in Spain, and before charging** |
| GDPR, art. 27 | An owner outside the Union who offers the service in it names a representative there, unless it is occasional, without delicate data on a large scale and of little risk | **To decide by the owner** |
| Digital Services Act, arts. 11 to 17 | A contact; terms with what is restricted; a way to report illegal content, with an answer and the reason of each decision | `condiciones.html` |
| Mexico, LFPDPPP art. 15 | The notice names who is responsible **and their address** (read in secondary sources) | **If the owner is in Mexico** |
| Chile, law 21.719 | In force from 2026-12-01, or put off to 2027: the postponement was passed, its publication not found | To look at if the owner is in Chile |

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

- [ ] `VITE_OWNER`, `VITE_CONTACT` and `VITE_DATA_PLACE`. The real page is not built without them. The name may go in `.env.production-site.local`, out of the public repository, but the page shows it.
- [ ] The region of the real project, chosen on creating it: it cannot be changed later. In the Union (Frankfurt, Ireland, Paris, Stockholm) it avoids most of the transfers.
- [ ] The data processing agreements (DPA) of Supabase, Cloudflare and Resend, looked at and accepted where they ask for it (GDPR art. 28).
- [ ] Two-step access in GitHub, Supabase, Cloudflare, Resend and the contact mail.
- [ ] In Supabase: SSL enforcement; links of the emails of an hour at most; the check against robots on; its security advisor without warnings.
- [ ] In Resend: no tracking of opens nor links. It breaks the links and would be a use of data the texts deny.
- [ ] The disk of the computer with the backups encrypted (BitLocker or device encryption). **Nothing deletes a backup if `npm run backup` is not run again: by hand after 30 days.**

## When something arrives

- **Somebody asks for their data, or to correct or delete it:** make sure that they are the owner of the account (a message from its address), and answer within a month. Deleting: their user in the panel, after its files in Storage.
- **Somebody reports illegal content:** confirm that it arrived; look at it; decide; tell the reason to who reported and to the account. Keep the exchange a year.
- **A leak or a lost backup:** note when it was known and what it touches. Change the keys. If it may harm people, tell the data protection authority within 72 hours (art. 33), and the people if the risk is high (art. 34). Note it down even if nobody is told.

## Against the OWASP standard (ASVS 5.0)

Looked at, not certified: the parts on passwords, sessions, data and headers.

- **Met:** at least 8 characters, any of them, pasting allowed; the emails do not tell who has an account; a forgotten password closes every session; closing the session clears the computer; deleting the account ends it everywhere; headers and content policy; nothing secret in the page; dependencies without known failures (`npm audit`, 2026-12-27).
- **Missing at the first level:** common passwords refused (6.2.4); changing the password from inside, asking for the present one (6.2.2, 6.2.3). Now it is changed only through the email.
- **Recommended:** 15 characters when the password is the only thing asked (also NIST 800-63B). Supabase refuses leaked passwords and ends idle sessions only on the paid plan.
- **Kept in the device:** the roles, not encrypted, to go on without connection (against 14.3.3). The texts say to log out on a shared computer.

## Sources

[GDPR 3](https://gdpr-info.eu/art-3-gdpr/), [8](https://gdpr-info.eu/art-8-gdpr/), [13](https://gdpr-info.eu/art-13-gdpr/), [27](https://gdpr-info.eu/art-27-gdpr/), [30](https://gdpr-info.eu/art-30-gdpr/), [33](https://gdpr-info.eu/art-33-gdpr/) · [LOPDGDD](https://www.boe.es/buscar/act.php?id=BOE-A-2018-16673) · [LSSI](https://www.boe.es/buscar/act.php?id=BOE-A-2002-13758) · [AEPD, what to tell](https://www.aepd.es/preguntas-frecuentes/2-tus-obligaciones-como-responsable-del-tratamiento/6-el-deber-de-informacion/FAQ-0217-que-informacion-debe-facilitarse-cuando-los-datos-se-obtengan-directamente-del-afectado) · [DSA 14](https://www.eu-digital-services-act.com/Digital_Services_Act_Article_14.html), [16](https://www.eu-digital-services-act.com/Digital_Services_Act_Article_16.html) · [COPPA](https://www.federalregister.gov/documents/2025/04/22/2025-05904/childrens-online-privacy-protection-rule) · [DPA of Supabase](https://supabase.com/legal/customer-resources/data-processing-addendum), [Cloudflare](https://www.cloudflare.com/cloudflare-customer-dpa/), [Resend](https://resend.com/legal/dpa) · [Supabase, before production](https://supabase.com/docs/guides/security/production-checklist) · [ASVS 5.0](https://github.com/OWASP/ASVS/tree/v5.0.0) · [NIST 800-63B](https://pages.nist.gov/800-63-4/sp800-63b/passwords)
