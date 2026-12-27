# Klaket Talent Marketplace: requirements

Asked by Nawaf on 2026-11-27. The aim is to connect film and TV talent (crew and cast) with the productions that need
them, inside Klaket. Every talent has a public profile with their roles, ratings and a credit list of every project they
worked on, both on Klaket and outside it, with videos to show their work.

The role list comes from **"وظائف وأقسام الفريق السينمائي" (Dramaturgys, Dec 2021)**, in
`~/Downloads/DT Crew الفريق السينمائي.pdf`. The full taxonomy is in section 3.

---

## 1. Who uses it

| Who | What they do |
|---|---|
| **Talent**: crew or cast, freelance | Signs up, builds a profile, adds credits and videos, sets availability, answers booking requests, sees their ratings. |
| **Production house**: an org with owners and producers, the existing users | Searches the marketplace, shortlists people, sends booking requests, adds the people they book to a production's Crew & Talent, and rates them after wrap. |
| **Klaket admin** | Verifies profiles, handles reports, removes fake credits or abusive reviews, and keeps the role list up to date. |

Production houses come first: talent is free, and the marketplace is a reason for productions to use Klaket.

## 2. What exists today, and what changes

- `public.people` is **per production**: a name, role, dept, kind (crew/talent/extra/vendor/client), phone, email and status.
  Rates live in `people_rates`, which only owners and producers can read. Nothing ties two rows for the same person on two
  productions together, so there is no history today.
- `docs/js/views/crew.js` is the Crew & Talent tab. Its `DEPTS` list is shorter than the PDF's.
- `profiles` holds only email, name and phone. `org_members.role` already has `crew` and `hod`.

**The core change:** add a global **talent profile** that exists outside any one production, and link `people` rows to
it. Each link is a verified on-platform credit. The existing Crew & Talent tab keeps working as it does now; a
person can simply be linked to a profile.

## 3. Roles and departments (from the PDF)

Store these as a seeded lookup table, `talent_roles`, with columns `dept`, `code`, `name_en`, `name_ar` and `line`
(above or below the line). Don't hard-code them: an admin can add roles. A talent can hold several roles, one of them
primary. Each role also has a **line** flag:
- **Above the line** (الوظائف الإبداعية): creative roles, usually paid for the whole project.
- **Below the line** (الوظائف التقنية): technical roles, usually paid by the day or hour.

This flag drives the rate unit (see section 4.5).

| Department | Roles |
|---|---|
| Key Creatives · المبدعون الرئيسيون | Producer المنتج · Director المخرج · Screenwriter الكاتب |
| Production · قسم الإنتاج | Executive Producer المنتج التنفيذي · Line Producer مدير خط الإنتاج · First Assistant Director المخرج المساعد الأول · Assistant to the Director مساعد مخرج · Executive Director مخرج منفذ · Production Manager مدير الإنتاج · Production Supervisor مشرف مرحلة الإنتاج · Production Coordinator منسق الإنتاج · Production Assistant مساعد إنتاج |
| Art · قسم الفنون البصرية | Production Designer مصمم إنتاج · Art Director المخرج الفني · Set Designer مهندس الديكور · Set Decorator مشرف الديكور · Prop Master مشرف الإكسسوارات · Art Department PA مساعد قسم الفنون البصرية |
| Camera · قسم التصوير | Director of Photography مدير التصوير · Camera Operator المصور · 1st Assistant Camera مساعد كاميرا أول · 2nd Assistant Camera مساعد كاميرا ثاني · DIT فني التصوير الرقمي · Data Wrangler ناقل بيانات · Camera PA مساعد قسم التصوير |
| Grip & Electric · قسم الإضاءة | Gaffer مشرف الإضاءة · Grip فني · Key Grip فني أول · Best Boy بيست بوي · G&E PA مساعد قسم الإضاءة |
| Sound · قسم الصوت | Sound Department Supervisor مشرف قسم الصوت · Sound Engineer مهندس الصوت · Boom Operator مساعد صوت أول (فني بووم) · Sound Assistant مساعد صوت ثانٍ · Sound Designer / Mixer مصمم وميكساج الصوت · ADR مسؤول استبدال الحوارات · Foley Artist فنان فولي · Composer ملحن |
| Post-production · قسم ما بعد الإنتاج | Editor مونتير · Post-Production Supervisor مشرف مرحلة ما بعد الإنتاج · Visual Effects Supervisor مشرف المؤثرات البصرية · Assistant Editor مونتير مساعد · Colorist فني تلوين |
| Other key roles · وظائف مهمة من أقسام أخرى | Script Supervisor مشرف النص · Location Manager مشرف المواقع · Behind the Scenes خلف الكواليس · 2nd Unit Director مخرج الوحدة الثانية · Casting Director مدير الممثلين |
| Cast · طاقم التمثيل | Starring Role دور البطولة · Main / Leading Role دور رئيسي · Supporting Role دور مساند · Extra ممثل كومبارس · Bit Part دور صغير · Cameo ظهور شرف · Background Cast ممثل خلفية · Voice Actor ممثل صوتي |

Klaket's own `DEPTS` also has Wardrobe, Hair & Makeup, Transport, Catering and Vendors, which the PDF doesn't cover. Keep
them so nothing in Crew & Talent breaks. The PDF only lists the departments; the role table needs the final say from Nawaf.

## 4. Features

### 4.1 Talent profile (public page)
- **Identity:** photo, display name in Arabic and English, city, languages, primary role plus other roles, years of
  experience and a short bio in both languages.
- **Verified badge,** given by a Klaket admin after checking ID or a known credit.
- **Showreel:** one main video at the top (see 4.3).
- **Credits:** the full project list (see 4.2), grouped by year and filterable by role.
- **Rating:** the average, the number of ratings and a breakdown by criterion, plus written reviews (see 4.4).
- **Availability:** free, on hold or booked, by date (see 4.5).
- **Contact:** a **Request booking** button for signed-in production houses. Phone, email and WhatsApp stay hidden from
  the public and show only after the talent accepts a request.
- **Cast extras:** for cast only — age range, height, look tags, accents and dialects, and skills (riding, swimming,
  driving…). These matter for casting searches.
- **Privacy controls:** the profile can be Public, Production houses only, or Hidden. Each credit and video has its own
  visibility setting.
- **URLs:** a shareable `klaket.com/t/<handle>`, with an Arabic (RTL) and an English view. Public pages need SEO
  meta tags and an OG image.

### 4.2 Credits: projects worked on, on and off the platform
Each credit holds: project title (AR/EN), type (film, series, TVC, music video, documentary…), year, role (from
`talent_roles`), character name for cast, production company, director, client or brand, and optional links (IMDb,
elCinema, YouTube) and videos.

There are two kinds of credit:
1. **On Klaket (verified, automatic).** When a production house adds someone to a production's Crew & Talent and that
   row is linked to their profile, the credit appears on its own once the production reaches *Delivered*, or earlier if
   the producer marks the person *wrapped*. It shows a **"Verified on Klaket"** tick. The production house can hide a
   confidential project (NDA): it then shows as "Confidential TVC · 2026" with no client name.
2. **Outside Klaket (self-reported).** The talent adds these by hand. They show as *Self-reported* until verified, in
   one of two ways:
   - **Confirmation by a colleague:** the talent invites someone who was on that project. If that person has a Klaket
     profile and confirms, the credit becomes *Confirmed by N colleagues*.
   - **Admin check:** for example, against IMDb or elCinema.

**Import** (phase 2): paste an IMDb or elCinema profile link, or upload a CV PDF. An AI step (the same pattern as the
Brief Agent and the shot-list upload) turns it into credits for the talent to review before they are saved.

**Credit order and naming:** the PDF's section on moral rights (الحقوق الأدبية) says credits must use each person's
correct job title. Credits always show the exact role from the role list, never free text alone. A free-text
"as credited" field is allowed next to it.

### 4.3 Videos and media
- **Showreel:** one or more, with one pinned to the top of the profile.
- **Per credit:** a clip or the finished piece for each project.
- **Sources:** a YouTube or Vimeo link (embedded, no hosting cost), or an upload to Supabase Storage. Uploads need a size
  cap (for example 500 MB and 5 minutes), a transcode to H.264 MP4 with a poster frame, and streaming. A video service
  such as Mux or Cloudflare Stream is worth considering here, because raw files in Storage are slow on phones. That is
  a paid service, so it is Nawaf's decision.
- **Photos:** headshots for cast, set photos and stills, in a gallery.
- **Rights (Work for Hire, العمل مقابل أجر):** the PDF notes that whoever paid for the work owns it. Before uploading a
  clip, the talent ticks "I have permission to show this". The production house that owns a project can ask for a clip
  to be removed, through the report flow (4.8).

### 4.4 Ratings and reviews
- **Who can rate:** only a production house (owner or producer) that had this person on a production in Klaket, after
  the person is wrapped or the production is Delivered. That is one rating per person per production per org. This
  stops fake reviews; there is no open rating by strangers.
- **The talent rates back** (phase 2): talent can rate the production house (paid on time, safe set, organisation). A
  marketplace has to be fair both ways.
- **What is rated:** an overall score of 1–5 stars, plus 1–5 for Skill, Reliability and punctuality, Communication,
  Teamwork, and "Would hire again" (yes/no). There is optional written text in either language.
- **Blind until both sides submit, or 14 days pass,** so neither side retaliates.
- **Display:** the average and the number of ratings. A profile with fewer than 3 ratings shows "New", not a number.
  The production name is shown only if that production allows it; otherwise the review reads "a TVC, 2026".
- **The talent can reply publicly once, and report a review.** They cannot delete it. An admin decides on reports.
- **Private notes:** a production house's own internal notes on a person ("great with kids, late twice") stay
  private to that org and are separate from the public rating.

### 4.5 Availability and booking
- **Calendar:** the talent marks dates free or unavailable. Dates booked through Klaket fill in automatically.
- **Booking request:** sent from a profile or from search results. It holds the production, role, dates, location,
  a rate offer (day rate for below-the-line roles, flat fee for above-the-line), and a message.
  - The talent can **Accept**, **Decline** or **Counter**.
  - A **Hold** (first or second hold, as productions do today) has an expiry.
  - On Accept, the talent is added to that production's Crew & Talent (`people` row with `talent_id`, status
    `confirmed`). The rate goes into `people_rates`.
- **Notifications:** email first, plus WhatsApp. The app already builds WhatsApp links in `crew.js`. A WhatsApp Business
  API is a paid service and needs Nawaf's decision.
- **Optional (phase 3):** a contract or deal memo PDF from the accepted request, in Klaket colours, like the call
  sheet export.

### 4.6 Search and discovery (production house side)
- **Filters:**
  - department and role
  - city, with a willing-to-travel option
  - available on given dates
  - rating
  - verified only
  - languages
  - day-rate range, if the talent chose to show one
  - for cast: age range, gender, look and skills
- **Sort by:** best match, rating, number of verified credits, or recently active.
- **Shortlists:** save talents into a named list per production ("DoP options – Najm X7"). Share a shortlist with the
  client, with a client-safe view that hides rates.
- **From inside a production:** on the Crew & Talent tab, an empty role gets a **Find on Klaket** button that opens
  the search filtered by role and shoot dates. The AI Breakdown's cast list can do the same for cast.
- **Saud:** add Saud actions (`agent/actions/`) such as "find me a gaffer in Jeddah free 3–5 Dec rated 4+" and
  "shortlist", following the same approval-in-chat rule as `update-brief`.

### 4.7 Talent onboarding
- Sign-up with email or phone OTP, in Arabic or English.
- A wizard in the same style as the New production form (`docs/js/flow.js`):
  1. pick your roles
  2. city and languages
  3. add 3 credits
  4. add a showreel link
  5. photo
- A **profile strength** meter that nudges talent to add credits, a reel and verification.
- **Invite from a production:** when a producer adds a crew member by phone or email, Klaket can invite that person
  to claim a profile. Their credit from that production is waiting when they sign up. This is the main growth loop.

### 4.8 Trust, safety and admin
- An admin queue for verification requests, reported reviews, reported media and claimed duplicate profiles.
- **Duplicate handling:** the same phone or email means the same person. An admin can merge two profiles.
- **Saudi PDPL compliance:**
  - Get consent for a public profile.
  - Hide phone numbers and email addresses by default.
  - Let talent download or delete their data; deleting it anonymises their ratings rather than removing them.
  - Store ID documents for verification privately, and delete them after review.
- Rate limits on booking requests, so production houses can't spam talent.

## 5. Data model (Supabase; a starting point for the developer to refine)

```
talent_profiles   id, user_id → auth.users (nullable until claimed), handle (unique), name_en, name_ar, photo_path,
                  bio_en, bio_ar, city, travels bool, languages text[], years_exp, kind ('crew'|'cast'),
                  cast_attrs jsonb (age_min, age_max, height_cm, looks[], skills[], dialects[]),
                  visibility ('public'|'houses'|'hidden'), verified_at, phone, email (private), created_at, updated_at
talent_roles      id, dept, code, name_en, name_ar, line ('above'|'below'), sort            -- seeded from section 3
talent_profile_roles  talent_id, role_id, is_primary
talent_credits    id, talent_id, role_id, as_credited, character_name, project_title_en/ar, project_type, year,
                  company, director, client, links jsonb,
                  source ('platform'|'self'|'import'), production_id (null when off-platform), person_id → people,
                  confidential bool, verified ('platform'|'peer'|'admin'|null), visibility, sort
talent_credit_confirmations  credit_id, confirmer_talent_id, confirmed_at
talent_media      id, talent_id, credit_id (nullable), kind ('reel'|'clip'|'photo'|'headshot'),
                  provider ('youtube'|'vimeo'|'upload'), url_or_path, poster_path, duration_s, pinned bool,
                  rights_confirmed bool, visibility, status ('processing'|'ready'|'removed')
talent_ratings    id, talent_id, org_id, production_id, person_id, rater_user_id, overall 1-5, skill, reliability,
                  communication, teamwork, hire_again bool, body, published_at (null while blind), reply, reply_at,
                  unique (talent_id, production_id, org_id)
org_ratings       (phase 2) the same shape, talent → org
talent_availability  talent_id, day date, state ('free'|'unavailable'|'hold'|'booked'), source_booking_id
booking_requests  id, org_id, production_id, talent_id, role_id, dates daterange, location, rate numeric,
                  rate_unit ('day'|'flat'|'hour'), message, status ('sent'|'countered'|'accepted'|'declined'|
                  'expired'|'withdrawn'), hold_rank, expires_at, created_by, thread jsonb
shortlists / shortlist_items   org_id, production_id, name / shortlist_id, talent_id, note
org_talent_notes  org_id, talent_id, body          -- private to that org
reports           id, target_type, target_id, reason, reporter, status, resolved_by
people            + talent_id → talent_profiles (nullable), + wrapped_at
```

**RLS, the important part:**
- Public profiles, credits and media are readable by anyone, through an RPC or view that strips phone and email.
- Phone and email are readable by the talent, and by an org only once one of its booking requests is accepted.
- `people_rates` keeps its existing rule (owners and producers only).
- An org can insert a rating only when a `people` row links that talent to one of the org's productions and that
  production is wrapped. Enforce this in a security-definer RPC (`rate_talent`), not only in the UI.
- Ratings stay hidden (`published_at` null) until both sides have rated or 14 days have passed. A cron job, like the
  existing `MPH_CRON_SECRET` jobs, publishes them.
- Org notes are visible only to that org.

**Triggers:**
- A production moving to *Delivered*, or a `people.wrapped_at` being set, creates or updates the platform credit.
- An accepted booking fills availability and inserts the `people` row.

**Search:** Postgres full-text search (Arabic and English) plus filters, in one RPC. A materialised
`talent_search` view can hold the average rating, rating count and verified-credit count, refreshed on rating or credit
changes. A separate search engine isn't needed until there are thousands of profiles.

## 6. Screens

1. **Marketplace** (new top-level nav for production houses): search, filters, result cards (photo, name, primary
   role, city, rating, verified tick, reel thumbnail), and shortlists.
2. **Talent profile** (public): the page in 4.1.
3. **Talent dashboard** (signed in as talent): edit profile, credits, media, availability, booking inbox, ratings
   received.
4. **Booking request** modal and thread.
5. **Rate crew:** after a production is wrapped, a card on its Overview reads "Rate your crew (12)". The page lists
   everyone linked, with quick star rows.
6. **Crew & Talent tab changes:** each row gets "Linked to profile ✓" or "Invite to Klaket". Empty roles get a
   "Find on Klaket" button. A person's row opens their profile.
7. **Admin:** verification, reports and merges.

Everything is bilingual and works right to left, using Klaket's existing tokens (`docs/css/app.css`) and the same
chip and wizard components as `flow.js`. It must work well on a phone, because crew will mostly use it there.

## 7. Phases

| Phase | Scope |
|---|---|
| **1 — MVP** | Role table · talent sign-up and profile · self-reported credits · YouTube/Vimeo reels · platform credits from linked `people` rows · production-house search with filters · booking request (accept/decline) → adds to Crew & Talent · ratings by production houses after wrap |
| **2** | Video uploads with transcoding · peer confirmation of credits · talent rates production houses · blind reviews · shortlists shared with the client · claim-your-profile invites · IMDb/elCinema/CV import with AI · Saud actions |
| **3** | Availability calendar sync · counter-offers and holds · deal memo PDF · WhatsApp notifications · verified ID |

## 8. Questions for Nawaf before building
1. **Openness:** is the marketplace open to the public (anyone can view profiles and anyone can sign up as talent), or
   only to production houses on Klaket?
2. **Money:** does Klaket take a fee per booking or charge a subscription, or is it free for now? This decides whether
   payments and contracts belong in scope.
3. **Region:** Saudi Arabia only at launch, or the GCC and Egypt? This decides cities, currency and language defaults.
4. **Cast:** are cast (actors, extras) in phase 1, or crew only first? Cast needs the extra attributes and casting
   filters.
5. **Rating rights:** may heads of department (`hod`) rate their own team, or only owners and producers?
6. **Video hosting:** links only at first, or pay for a video service (Mux / Cloudflare Stream) from day one?
