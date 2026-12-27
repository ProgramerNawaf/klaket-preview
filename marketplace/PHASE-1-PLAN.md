# Talent Marketplace — phase 1 plan

Written 2026-11-27 against `REQUIREMENTS.md` in this folder. It plans the **MVP row of section 7** and nothing beyond it.

Everything below was checked against the running local database (`127.0.0.1:55322`) and the current `docs/js/views/`,
not against the requirements' sketch of them. Section 1 lists the places the two disagree — those are the parts worth
reading before anything is built, because three of them change the shape of phase 1.

---

## 1. What the schema says that the requirements don't

| # | Finding | Why it matters |
|---|---|---|
| 1.1 | **For cast rows, `people.role` holds the character name, not a role.** The seed has `role='Abu Fahad', dept='Cast'` beside `role='Director of photography', dept='Direction'`. | The platform-credit trigger in §5 maps `people → talent_roles`. It cannot do that uniformly: for crew the role is in `role`, for cast it is in `dept` and `role` is `character_name`. The trigger needs two branches, and cast credits need a role chosen explicitly. |
| 1.2 | **No table in the database is readable by `anon`** — the only anon policy anywhere is on `demo_requests`. | "Public profiles readable by anyone" is a brand-new access class, not an extension of an existing one. Recommendation below is an RPC, not anon policies. |
| 1.3 | **SEO and OG images are not achievable on this app as it is built.** `docs/` is a static SPA served as files; there is no server to render `<meta>` per handle. | §4.1 asks for SEO meta and an OG image on `klaket.com/t/<handle>`. That needs pre-rendering or an edge function per profile. It is a separate piece of work, not a detail of the profile page. |
| 1.4 | **`profiles.professions` is live, and is already multi-select.** Onboarding asks "What do you do?" and requires at least one (`app.js:454-599`); all four seeded profiles have it filled. It is not a vestige. | Every person who signs up today already declares **one or more** professions. The marketplace must carry that forward, not replace it with a single primary role. See 1.9. |
| 1.9 | **There are three overlapping role taxonomies, and the marketplace would be the fourth.** `app.js` `PROFESSIONS` (8 groups, ~40 roles, used at sign-up) · `crew.js` `DEPTS` (18 departments, free-text roles beside them) · the PDF's `talent_roles` (9 departments, ~70 roles). | A person signs up as a "Director of photography" (PROFESSIONS), is added to a production as "Director of photography" in dept "Camera" (DEPTS, free text), and would hold the role `camera.dop` (talent_roles). Three spellings of one fact. `talent_roles` should become the single taxonomy and the other two should read from it. |
| 1.5 | **`people.role` is free text with inconsistent casing** ("Director of photography" vs the role list's "Director of Photography"), and `crew.js` `DEPTS` has 18 departments against the PDF's 9. | Linking existing rows to the seeded role table is a matching problem, not a join. It needs a confirm step, not an automatic migration. |
| 1.6 | **Blind reviews have nothing to wait for in phase 1.** §4.4 holds a rating back until *both sides* submit — but talent rating the house is phase 2. | In phase 1 the only outcome of the blind rule is a flat 14-day delay before any rating is visible. Either publish on submit in phase 1, or accept that the marketplace shows no ratings at all for its first fortnight. Recommendation: publish on submit, and add the blind window with the phase-2 work that makes it meaningful. |
| 1.7 | `productions.status` does include `'Delivered'`, and `org_members.role` does include `'hod'` and `'crew'`. | The §5 trigger condition and open question 5 are both valid as written. |
| 1.8 | A materialised `talent_search` "refreshed on rating or credit changes" will contend under concurrent writes; `REFRESH` takes a lock and cannot run per-row in a trigger. | At MVP scale use a plain view, or a small summary table maintained by trigger. Materialising is a later optimisation, not a starting point. |

**The existing patterns phase 1 should follow** (they already exist and work): `is_org_member(org)`, `is_team(prod)`,
`can_edit(prod)`, `is_staff()` for admin, security-definer RPCs in the shape of `approve_on_behalf` / `decide_*`, and
`get_call_sheet(p_token)` as the model for reaching data without being a member.

---

## 2. Phase 1 scope

**In.** Role table seeded from §3 · talent sign-up and profile · self-reported credits · YouTube/Vimeo reels by link ·
platform credits from linked `people` rows · production-house search with filters · booking request (accept/decline)
that adds the person to Crew & Talent · ratings by production houses after wrap.

**Out, and deliberately so.** Video upload and transcoding · peer confirmation of credits · talent rating houses ·
blind windows · shortlists shared with the client · claim-your-profile invites · IMDb/CV import · Saud actions ·
counter-offers and holds · availability calendar · deal memos · WhatsApp · verified ID.

**Out because it cannot be done here yet** (finding 1.3): public SEO meta and OG images. The profile page itself is in;
the share-preview card is not.

**Shortlists**: the requirements put them in phase 1's prose (§4.6) but phase 2's table (§7, "shared with the client").
Phase 1 includes *private* shortlists — a named list per production — because search is much less useful without
somewhere to put the results. Sharing them with a client stays in phase 2.

---

## 3. Migrations

Nine files, in order. Naming follows the existing `YYYYMMDDHHMMSS_name.sql` convention.

| # | File | What it does |
|---|---|---|
| 1 | `..._talent_roles.sql` | `talent_roles(id, dept, code, name_en, name_ar, line, sort, active)`. Seeded with the §3 table, ~70 rows, `code` stable and human-readable (`camera.dop`). Readable by everyone signed in; written by `is_staff()` only. |
| 2 | `..._talent_profiles.sql` | `talent_profiles` per §5, plus `talent_profile_roles(talent_id, role_id, is_primary)` — **many-to-many, because a person holds more than one profession** (1.4). One primary, enforced by a partial unique index on `(talent_id) where is_primary`. `handle` unique, lower-case, checked against a reserved-word list. `phone`/`email` live here but are never selected by the public path (§4). Carries `cast_attrs jsonb`, since cast is in phase 1. |
| 2b | `..._professions_to_roles.sql` | Maps the existing `profiles.professions` strings onto seeded `talent_roles` codes, so a person who already said what they do does not say it again. The `PROFESSIONS` names are close but not identical to the PDF's ("Camera assistant" vs "1st Assistant Camera"), so the mapping is written out by hand, once, and anything unmatched is left for the person to pick. `professions` stays on `profiles` as the sign-up answer; `talent_profile_roles` becomes the marketplace truth. |
| 3 | `..._talent_credits.sql` | `talent_credits` per §5 plus `confidential`, `verified`, `visibility`. No `talent_credit_confirmations` — peer confirmation is phase 2. |
| 4 | `..._talent_media.sql` | `talent_media` restricted to `provider in ('youtube','vimeo')` in phase 1, with `rights_confirmed` required true. The `upload` provider and `status` lifecycle arrive with phase 2 so the column shapes don't churn. |
| 5 | `..._people_talent_link.sql` | `people.talent_id → talent_profiles` (nullable), `people.wrapped_at`, **and `people.role_id → talent_roles` (nullable)** — finding 1.1/1.5. Backfills nothing; existing rows stay unlinked until someone confirms the match. |
| 6 | `..._talent_ratings.sql` | `talent_ratings` per §5. `published_at` kept in the schema but set on insert in phase 1 (finding 1.6). Unique `(talent_id, production_id, org_id)`. |
| 7 | `..._booking_requests.sql` | `booking_requests` with `status in ('sent','accepted','declined','withdrawn','expired')` — no `countered`, no `hold_rank` until phase 3. A partial unique index stops one org spamming one talent for one production+role while a request is still open. |
| 8 | `..._shortlists.sql` | `shortlists`, `shortlist_items`, `org_talent_notes`. |
| 9 | `..._talent_credit_sync.sql` | The trigger: production → `Delivered`, or `people.wrapped_at` set, creates/updates the platform credit. Two branches by `people.kind` (finding 1.1). Idempotent — it is an upsert keyed on `person_id`, so re-delivering a production does not duplicate credits. |

`reports` is deferred: with no peer confirmation, no uploads and no public reviews from strangers in phase 1, the only
reportable thing is a rating, and that can be handled by `is_staff()` directly until there is volume.

---

## 4. RPCs

All security-definer, all `search_path = public`, following `approve_on_behalf`.

### `rate_talent(p_person uuid, p_overall int, p_skill int, p_reliability int, p_communication int, p_teamwork int, p_hire_again bool, p_body text)`

The rule the UI must not be trusted with. It takes the **`people` row**, not a talent id, because the people row is
what proves the working relationship:

1. Load the `people` row and its production; fail if the row has no `talent_id`.
2. Fail unless the caller is `owner` or `producer` of that production's org — and *also* `hod` if question 5 says so.
   This is the one place question 5 lands; everything else about it is UI.
3. Fail unless `people.wrapped_at is not null` **or** `productions.status = 'Delivered'`.
4. Clamp every score to 1–5; `overall` required, the four criteria optional.
5. Upsert on `(talent_id, production_id, org_id)` so a second call edits rather than duplicates.
6. Set `published_at = now()` (finding 1.6).

Returns the saved row. Rating is therefore impossible for an org that never had the person, and impossible before wrap,
regardless of what the client sends.

### `talent_search(p_q text, p_role_ids uuid[], p_dept text, p_city text, p_travels bool, p_min_rating numeric, p_verified_only bool, p_langs text[], p_kind text, p_limit int, p_offset int)`

One RPC, as §5 asks. Phase 1 behaviour:

- Visibility: a row is returned if `visibility = 'public'`, or `visibility = 'houses'` and the caller is a member of
  any org. `hidden` never returns. (The exact rule depends on question 1.)
- Text: `websearch_to_tsquery` over a generated `tsvector` of `name_en || name_ar || bio_en || bio_ar`, with
  `'simple'` configuration — Postgres has no Arabic stemmer, and `'simple'` at least matches whole Arabic words
  correctly rather than mangling them with English rules.
- Filters: role via `talent_profile_roles`, dept via `talent_roles.dept`, plus city/travels/langs/kind as plain
  predicates, and rating/verified counts from the summary (below).
- Never selects `phone` or `email`.
- Sorts by best match, then rating, then verified-credit count.

Backed by **`talent_stats`**, a small table keyed `(talent_id, role_id)` holding `rating_avg`, `rating_count` and
`verified_credits`, with a `role_id is null` row carrying the overall figures — maintained by trigger on
`talent_ratings` and `talent_credits`, not a materialised view (finding 1.8). Keyed by role because ratings are about
a role (§4a); when the caller filters by role, ranking reads that role's row.

### `talent_public(p_handle text)`

The public profile read, and the answer to finding 1.2: one security-definer function returning the profile, its roles,
visible credits and visible media, **with `phone` and `email` omitted in the function body**. Stripping contact details
in one function is far easier to keep right than a column-level policy spread across tables. Honours `visibility`, and
hides `confidential` credits' client and company names.

### `accept_booking(p_request uuid)` / `decline_booking(p_request uuid)`

Accept, run as the talent: flips status, inserts the `people` row on the production with `talent_id`, `role_id`,
`status='confirmed'`, writes `people_rates` when a rate was offered, and returns the new person id. All one
transaction, so a booking can never be accepted without the crew row appearing.

### `claim_contact(p_talent uuid, p_production uuid)`

Returns phone and email **only** if that org has an accepted booking with this talent (§5's rule). Small, but it is the
rule that makes "contact details stay hidden" true rather than merely displayed-as-hidden.

---

## 4a. What more than one profession changes

A person holding several roles is not just a longer list on their profile. Three things follow from it, and two are
easy to get wrong:

**Ratings are about a role, not only a person.** Someone can be a sought-after gaffer and a mediocre DoP. One blended
average across both hides exactly the thing a producer is searching for. Every rating already knows its role —
`talent_ratings.person_id → people.role_id` — so the role is there without adding a column. Phase 1 therefore:

- stores nothing extra, but **shows the average per role** on the profile ("Gaffer 4.8 (9) · DoP 4.1 (3)"), with the
  overall average alongside it;
- ranks `talent_search` by **the rating for the role being searched for**, not the overall one. A producer filtering
  for gaffers should see gaffer ratings;
- keeps the §4.4 "fewer than 3 ratings shows New" rule **per role**, so a strong gaffer does not lend borrowed
  credibility to a first-time DoP credit.

`talent_stats` is therefore keyed `(talent_id, role_id)` with a `role_id is null` row for the overall figure, rather
than one row per person.

**Rate unit is a property of the role, not the person.** `talent_roles.line` decides it: flat fee above the line, day
rate below (§4.5). A person who is both a Director (above) and a Camera Operator (below) has no single rate unit, so
a day-rate filter in search only means anything **within a role filter**. The search UI should enable the rate range
only once a role or department is chosen, and the booking form should take its unit from the role being booked.

**Search matches any role, and says which one matched.** The join through `talent_profile_roles` already matches any
of a person's roles; the result card should name the role that matched rather than always the primary, or a producer
searching for a gaffer sees a card headed "Director" and distrusts the result.

None of this adds a table. It is mostly a matter of keying `talent_stats` by role and letting the role filter flow
through to ranking and display.

---

## 5. Views that change

| File | Change |
|---|---|
| `docs/js/views/crew.js` | Each row gains "Linked ✓" or **Link to a Klaket profile**; empty roles gain **Find on Klaket** (opens the marketplace filtered by role and the production's shoot dates); a linked row opens the profile. Rows also gain a role picker writing `people.role_id`, which is what makes a verified credit possible (finding 1.5). `DEPTS` stays exactly as it is so nothing breaks; the role picker is additive. |
| `docs/js/views/marketplace.js` | **New.** Search, filter rail, result cards, and shortlists. Registered with `MPH.view('marketplace', …)`; reachable from the left nav, which already has a Marketplace item marked SOON. |
| `docs/js/views/talent.js` | **New.** The public profile page, by handle. |
| `docs/js/views/talent-me.js` | **New.** The talent's own dashboard: profile, credits, media, booking inbox, ratings received. |
| `docs/js/views/overview.js` | After wrap, a "Rate your crew (N)" card linking to the rating page. |
| `docs/js/views/rate-crew.js` | **New.** The list of linked people with quick star rows, calling `rate_talent`. |
| `docs/js/app.js` | Routes for `#t.<handle>`, `#marketplace`, `#talent`, and sign-in handling for a talent who is not an org member — **the one structural change**, because every route today assumes a production and an org. |
| `docs/index.html` | New files plus the `?v=N` bump. |

The talent-side routes are the real work here: the app's shell, nav and `ctx` are built around "a member of an org
looking at a production". A talent has neither. Expect that to be the slowest part of the UI work, not the profile page.

---

## 6. Estimate

One developer, working days, assuming the six questions are answered before the start.

| Area | Days |
|---|---|
| Migrations 1–9 incl. seeding ~70 roles | 2 |
| RLS policies + the five RPCs + `talent_stats` triggers | 3 |
| Talent sign-up, profile edit, credits, media (dashboard) | 3.5 |
| Public profile page, bilingual + RTL | 2 |
| Marketplace search, filters, cards, shortlists | 3.5 |
| Booking request send → accept → crew row | 2 |
| Ratings: rate-crew page, display on profile | 2 |
| `crew.js` link / role picker / Find on Klaket | 1.5 |
| Non-org session handling in `app.js` | 1.5 |
| Seed data, fixtures, and testing the RLS rules properly | 2 |
| **Total** | **≈ 23 days (4.5 weeks)** |

Range **20–26 days**. What moves it: cast in phase 1 (question 4) adds ~3 days for `cast_attrs` and casting filters;
a fully public marketplace (question 1) adds ~2 days of RLS and abuse work, and SEO/OG adds ~3 more on top because it
needs a rendering path that does not exist yet (finding 1.3); paid video hosting (question 6) adds ~3 days.

A fair reading: **plan on five to six weeks** unless cast and public access are both deferred.

---

## 7. Nawaf's answers (2026-11-27)

All six are answered; nothing is blocked. Two go against the recommendation below and both widen phase 1.

| # | Question | Answer | Effect |
|---|---|---|---|
| 1 | Openness | **Fully public** | Anyone can view profiles and sign up as talent. Creates the anon access class (finding 1.2) and puts SEO/OG back in scope, which needs a rendering path the app does not have (finding 1.3). **+5 days.** |
| 2 | Money | **Free for now** | Payments stay out of scope entirely. |
| 3 | Region | **Saudi only** | SAR, a short city list, both as defaults. |
| 4 | Cast | **Crew and cast together** | `cast_attrs` and casting filters are in. The credit trigger's two-branch problem (finding 1.1) must be solved now, not deferred. **+3 days.** |
| 5 | Rating rights | **Owners and producers only** | One condition in `rate_talent`; `hod` excluded for now. |
| 6 | Video | **YouTube/Vimeo links only** | Migration 4 keeps its narrow provider list. No new vendor, no bill. |

### What the answers change

- **Revised estimate: ≈ 31 days (6 weeks)**, range 28–34. Section 6's table stands; add 5 days for public access and
  SEO, and 3 for cast.
- **`talent_public` becomes genuinely public**, callable by `anon`. It is now the single most security-sensitive
  function in the codebase: it is the only thing standing between a scraper and every talent's phone number. Its tests
  come before its UI.
- **Public sign-up needs abuse control** that houses-only would not have: rate limits on profile creation, and
  `visibility` defaulting to `houses` until a profile has something in it, so empty scraped-looking profiles are not
  the marketplace's public face on day one.
- **SEO/OG needs a decision of its own.** Pre-rendering handles per profile, or a small edge function serving
  `/t/<handle>` with meta tags and handing off to the SPA. The second fits the existing Supabase functions better.
  It is listed in section 6's "what moves it" and is now in scope, but it should be built last — the profile page
  works without it.
- **Cast changes migration 2 and 9.** `cast_attrs jsonb` ships in the first profile migration rather than being added
  later, and the credit trigger takes its two branches from the start: crew read their role from `people.role_id`,
  cast read `character_name` from `people.role` and need `role_id` set explicitly by whoever adds them.

The recommendations I made before the answers are kept below, for the record.

## 7a. What I had recommended

Mine, for what they are worth, so the questions are easier to answer than from a blank page:

1. **Houses-only at launch.** It removes the anon access class (1.2), the SEO work (1.3) and most abuse surface, and it
   can be opened later without changing the schema — `visibility` already carries it.
2. **Free.** Payments drag contracts, invoicing and tax in with them; the marketplace's job in phase 1 is to make
   Klaket worth using.
3. **Saudi only.** Cities and currency as single defaults; the GCC is a data change later, not a schema one.
4. **Crew only.** Cast is the larger half of the surface — the attributes, the casting filters, headshots — and crew
   alone proves the loop. Finding 1.1 also means cast credits need their own thinking.
5. **Owners and producers only.** `hod` can be added in one line of `rate_talent` once the rule is wanted; starting
   narrow keeps the first ratings trustworthy.
6. **Links only.** Mux or Cloudflare is a real monthly bill for a feature nobody has asked for yet.

Taken together these put the estimate at the low end, ~20 days.

---

## 8. Order of work

Nothing is blocked. The order that keeps the risky parts early:

1. **Migrations 1–5** (roles, profiles, credits, media, the `people` link). Migration 2 now carries `cast_attrs`.
2. **`talent_public` and its RLS, with tests, before any UI.** It is the function that can leak phone numbers to the
   whole internet; it should be provably right while it is still small.
3. **Migrations 6–9** (ratings, bookings, shortlists, the credit trigger with both branches).
4. `rate_talent`, `talent_search`, `talent_stats`, `accept_booking`, `claim_contact`.
5. Non-org session handling in `app.js` — the structural change, and the thing most likely to surprise us.
6. Talent dashboard, then the public profile page, then the marketplace, then bookings, then ratings.
7. `crew.js` link / role picker / Find on Klaket.
8. SEO and OG last, as its own piece.

**On `profiles.professions`** (findings 1.4 and 1.9, corrected 2026-11-27 after Nawaf pointed out that a person has
more than one profession): it is live, it is already multi-select, and every profile has it filled, so it is migrated
rather than abandoned. `talent_profiles.user_id → auth.users` directly; `profiles` keeps `account_type` and
`professions` as the sign-up answer; migration 2b maps those strings onto `talent_roles` so nobody re-enters what they
have already said; and `talent_profile_roles` is the marketplace's truth from then on.

The taxonomy itself is the thing to settle before step 1: **`talent_roles` should become the single role list**, with
`app.js`'s `PROFESSIONS` picker reading from it and `crew.js`'s free-text role field backed by it. Otherwise the same
person is a "Director of photography" at sign-up, a "Director of photography" in dept "Camera" on a production, and a
`camera.dop` in the marketplace — and the credit that is supposed to prove they did the job cannot be matched to the
role they claim. Consolidating is roughly a day; leaving it costs a matching step forever.
