# Privacy guidance — PROJECT LITRACK

**Disclaimer:** This is operational guidance aligned with the spirit of the Philippines **Data Privacy Act of 2012 (RA 10173)** and common DepEd data-handling expectations. It is **not** a legal certification, DPIA, or substitute for counsel / your organization’s DPO.

## Why this matters

LITRACK stores **learner personal data** (names, age, gender, reading profiles, attendance, ARAL interventions) and staff profiling data. Treat learners as a **sensitive educational dataset** — minimize access, logging, and export scope.

## Roles & access control

- **Tenant isolation:** School users only access their school’s data. Super Admin cross-school views are audited (`ADMIN_SCHOOL_VIEW`).
- **Teacher scope:** Assigned grades / own learners for create/edit/import.
- **Least privilege:** Prefer grade-scoped import and filtered exports (grade / ARAL-only).

## Retention & deletion

- Soft deletes (`deletedAt`) and learner archive (`archivedAt`) support operational undo; define an institutional retention schedule for hard purge (not automated in-app today).
- When a school is deactivated, restrict logins (`isActive`) and review whether data must be retained for DepEd reporting.
- Audit logs retain action metadata (IDs, counts) — avoid putting names/PII into audit `metadata`.

## What the audit log records

Since 2026-09-27 (project owner's decision, driven by free-tier database size)
`AuditLog` keeps **security events only**. The allow-list is
`SECURITY_AUDIT_ACTIONS` in `src/lib/audit-actions.ts`; `writeAudit` drops
every other action before it reaches the database. The categories are:

- **Sign-in and credentials:** failed sign-ins, password changes and reset
  requests, email changes, School Head / teacher / district admin credential
  resets and reveals.
- **Access to someone else's account or school:** impersonation start/end,
  Super Admin school views and staff-room chat views.
- **Account and tenant lifecycle:** school create/delete/activate, teacher
  invite/approve/reject/deactivate/reactivate/remove, restoring a removed
  teacher account, district admin creation,
  Super Admin retirement, admin email sends.
- **Data entering or leaving the system:** learner imports and every export
  (learner Excel, printable reports, term grades, Kindergarten checklist,
  division/district summaries).
- **Deletes and cross-tenant moves:** learner delete, cross-school transfer,
  permanent archive purges, moderated photo removal.
- **Database console:** backup create/delete/download, restore, rollback and
  resets, including the demo reset.
- **Opening closed editing windows:** unlock grants (personal and school-wide),
  submission-locking and reading-level unlock-all switches, term window
  overrides, the all-schools term-subject reset.

Routine work — attendance, reading levels, grades, learner edits, successful
sign-ins, chat messages, assistant queries — is no longer written to the audit
log. The domain tables already record who saved what (`recordedById`,
`updatedAt`), and "last signed in" is `User.lastLoginAt`. Rows written before
the change stay until the general `AUDIT_LOG_RETENTION_DAYS` rule ages them out.

## Export & import controls

- Exports (Excel / printable) are authorized + audited. Do not share download files outside authorized school staff.
- CSV import validates server-side (Zod); commit valid rows only. Do not email raw CSV with learner data over unsecured channels.
- Import audit records **counts**, not full row dumps.

## Email & synthetic accounts

- Prefer real staff emails for invite/recovery when available.
- Synthetic emails (`SYNTHETIC_EMAIL_DOMAIN`) exist for Auth bridging — they are not privacy-safe contact addresses. Do not assume learners/parents are emailed by this system (current product does not parent-notify).

## The assistant, and data leaving the country

The in-app assistant answers by asking Google's Gemini API, and that is a
cross-border transfer of personal data under the Data Privacy Act. It is a
deliberate decision by the project owner, recorded here rather than left
implicit.

Every question goes to Google — there is no second answerer. The hand-written
help index that ships with the app is now the model's reference material rather
than a fallback voice: it is quoted into the prompt, never rendered as an answer
of its own.

**What is sent to Google**, per question asked:

- The question as typed.
- The help topics the asker's role can see — public product documentation, no
  personal data. All of them, so the model's knowledge tracks the app.
- The app's recent release notes (`src/lib/releases.ts`) — committed product
  copy, no personal data.
- A summary of the **asker's own scope only**: their school name, learner counts
  by grade and section, the current week's attendance totals, the current
  month's reading-level completion, whether editing deadlines are switched on,
  and the learners who still need an ARAL profile, identified as first name plus
  last initial (`Asriel A.`).

**What is never sent:** another teacher's learners, another school, full names,
LRNs, birthdates, addresses, contact numbers, email addresses, credentials, or
audit records. The boundary is one file — `src/lib/assistant/prompt.ts` — and
the `AssistantScope` type has no field capable of carrying any of it. Tests in
`tests/unit/assistant-prompt.test.ts` assert the exclusions.

**What is retained:** Google's API terms govern retention on their side; assume
prompts may be retained and do not treat this channel as confidential. LITRACK
itself stores neither the question nor the answer, because both can name a
learner. (It used to log an `ASSISTANT_AI_QUERY` audit row with token counts
only; since the audit log became security-only on 2026-09-27 it logs nothing.)

**Disclosure:** the panel states, before anyone types, that answers come from
Google Gemini and that a summary of their own class is sent to produce them.

**Turning it off:** unset `GEMINI_API_KEY`. No data leaves the country, and the
panel says plainly that the assistant is not switched on rather than answering
from anything else. The support-ticket and chat routes to a real person are
untouched, as is the rest of the app.

## Microsoft Clarity

Clarity shows where each role clicks and scrolls (heatmaps and
session recordings). It is a third-party service and a cross-border transfer of
staff usage data, chosen by the project owner on 2026-12-23. It is on in
the Cloudflare build (project `zx7rej5skb`, set in `next.config.mjs`) and off
everywhere else. To turn it off, build with `NEXT_PUBLIC_CLARITY_PROJECT_ID=off`.
The project owner reports that the Data Protection Officer agreed (2026-12-23).

**Who is recorded:** every signed-in role in its own session: teachers, School
Heads, district admins, Division Admins and Developer Admins, including the
first-time profiling pages. Never an admin impersonating a real account. Never
the sign-in, password, profile, settings, accounts, audit, import, database,
error-log or rate-limit pages, or a page whose address holds a search. A browser that sends Global Privacy Control is never recorded.
The rules live in `src/lib/clarity/policy.ts`.

**Test Lab:** "Record with Clarity" records demo accounts under the same rules.
It is off by default, lasts for the browser tab, and appears only in a session
the server has confirmed belongs to a demo school. Those recordings carry the
custom tag `source = test-lab`, so filter them out when reading real usage.

**What is sent to Microsoft:** clicks, scrolls, mouse movement, page layout
with text and images masked, whether a box is ticked (never its wording), the
account's role as a tag, page titles, device and browser details, the IP
address the request comes from, and page addresses. **Addresses can contain
record IDs** (a learner's random database ID, a grade ID). An ID names nobody
without LITRACK's database, but it is still pseudonymous personal data. Element
`id`, `name` and `class` attributes, input placeholders and page titles are sent
unmasked, so never put a person's name in one. On leaving a page, Clarity sends
one last batch stamped with the next page's address, even when that page is not
recorded; a search word in it is replaced with `*na*`.

**What is not sent:** page text, typed values, images, search words, user names,
emails or account IDs. Our code does not call Clarity's `identify`. Clarity can
also send a short hash of each typed value (`fraud`); 3.10.0 did, and it has been
off since 3.11.0 because a surname or LRN could be guessed back from one.

**How it is enforced:** `data-clarity-mask` on `<html>`, start settings forced in
`privateStartConfig` (no cookies, everything masked), and a gate that stops
Clarity from starting on any other page. The gate relies on Clarity honoring
Global Privacy Control, which Microsoft documents.

**Before using another project ID:**

1. Get the agreement of the division's Data Protection Officer. Microsoft says
   Clarity must not be used on sites aimed at people under 18. LITRACK's users
   are staff, but its records are about children.
2. In the Clarity dashboard, set masking to **Strict** and turn cookies **off**.
   The cookie switch matters: Clarity's tag otherwise loads an image from
   `c.clarity.ms` that can set Microsoft's own cookies, which our code does not
   block.
3. Open `https://www.clarity.ms/tag/<project ID>` and confirm that it says
   `"track":false` and `"content":false`, and that `c.gif` loads only when
   `ad_Storage` is granted. LITRACK never grants it.

**Retention:** Microsoft keeps recordings for 30 days and heatmaps for up to 9
months. Deleting one person's data means deleting the whole Clarity project.

## School Head passwords are recoverable by a Super Admin

Deliberate, and a genuine trade-off, so it is written down rather than left to
be discovered in the schema.

**What is stored:** when a School Head sets or changes their own password,
LITRACK keeps a copy of it in `User.passwordVaultCipher`, sealed with
AES-256-GCM (`src/lib/auth/password-vault.ts`). Supabase Auth still holds the
bcrypt hash that actually authenticates; this copy exists only so the Super
Admin accounts console can show the credential instead of resetting it out from
under a head who phoned for help.

**Who else:** nobody. Teachers and Super Admins are never sealed — no console
displays them. A head who set their password before this shipped has no stored
copy and never will; bcrypt does not run backwards.

**The exposure this creates:** a database dump plus the key decrypts real
personal passwords, and people reuse passwords. Before, a dump was worthless
for that. The key is `PASSWORD_VAULT_KEY`, or — unset — one derived from
`SUPABASE_SERVICE_ROLE_KEY`; either way it lives in deployment env and never in
Postgres, so a dump on its own still decrypts nothing. The in-app backups at
`/admin/database` null both columns (`REDACTED_SNAPSHOT_COLUMNS`), so a
downloaded backup file carries no password material at all; Supabase's own
platform backups are full dumps and do. Set
`PASSWORD_VAULT_KEY` explicitly if you want password recovery to survive a
service-role rotation, or to be able to destroy every stored password at once by
discarding the key.

**Accountability:** every reveal writes a `SCHOOL_HEAD_PASSWORD_VIEWED` audit
row naming the admin, the account, and the time — never the password —
viewable at `/admin/audit`. The reveal action is Super-Admin-only and rate
limited to 20 per 15 minutes so the console cannot be scripted into a
password dump.

**Turning it off:** unset both `PASSWORD_VAULT_KEY` and
`SUPABASE_SERVICE_ROLE_KEY`… which also disables admin Auth APIs, so in
practice: set `PASSWORD_VAULT_KEY` to a value you then discard. Nothing new is
sealed that can be opened, existing blobs stop opening, and the console returns
to saying a custom password is not readable. Clearing the stored copies
outright is a `UPDATE "User" SET "passwordVaultCipher" = NULL` — a destructive
statement, so it follows `docs/migrate-checklist.md`, not an ad-hoc console.

**Tell people.** A head's password is now visible to the deployment's Super
Admins. Say so in the privacy notice the schools are given; the alternative is
a surprise during an audit.

## Profile photos

A profile photo is personal information about a member of staff. Learners have
no photo anywhere in LITRACK; this is teachers, School Heads and Super Admins
only, and it is always optional — an account with no photo shows initials and
loses nothing.

**What is stored.** The browser crops and re-encodes the picture before it
leaves the device, which discards everything a camera writes alongside the
image — most importantly the GPS coordinates a phone records. The server
rejects any upload that still carries that metadata, so stripping it is not
merely a promise made by the page. What lands in storage is two square images,
512px and 128px, and what lands in the database is the object's key, not a URL.

**Who can see it.** The photo is served from a public Supabase Storage bucket
under a key nobody can guess (`<userId>/<random uuid>`). There is no listing:
holding the public API key does not let anyone enumerate the bucket or discover
a single photo. The practical consequence to be honest about is that anyone who
obtains a photo's exact URL — by being shown it in the app, or by copying the
link out of a browser — can keep opening it afterwards, without signing in.
Photos are shown to people who can already see the person's name and role: the
account owner, their School Head, and Super Admins.

**Removal.** A person can remove their own photo at any time from
Settings → Profile. A School Head can remove the photo of a teacher in their
own school, and a Super Admin can remove any account's. A removal deletes the
stored files outright — nothing is kept for review, and the audit log records
only who removed whose photo and when. The owner is told through the
notification bell when someone else removed it.

Two limits worth stating plainly in a school's own privacy notice: a removed
photo may still be served from a browser or CDN cache for up to 24 hours, and a
URL that was already copied elsewhere before the removal cannot be recalled.

## Security measures in product

- Private passwords (School ID is not the password), with the School Head
  exception documented above.
- Rate limiting on login/invite/recovery (soft / per-instance).
- Security headers via Next config.
- Secrets only in server env (`SUPABASE_SERVICE_ROLE_KEY`, etc.).

## Recommended organizational practices

1. Appoint a privacy contact for the deployment.
2. Limit Super Admin accounts; use strong unique passwords / IdP where available.
3. Document lawful basis / consent for learner profiling under school authority.
4. Train teachers not to download/export more than needed.
5. Align backup retention with your privacy notice.
6. For incidents, see `docs/runbook.md`.

## Gaps / product limitations (transparency)

- No built-in parent portal or automated data-subject request workflow.
- No automated retention purge job.
- Migrations / backups are operational responsibilities outside the app UI.
