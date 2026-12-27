/* Every word on the site lives here, so 24 variants never drift apart on copy
   and a wording change is one edit. Arabic sits beside English, never as a
   literal translation: the Arabic is what a crew would actually say. */
window.KLDATA = {

  /* ------------------------------------------------------------ audience
     The two sides of the toggle, and the name of the choice itself.

     Here rather than in the markup because this is copy, and copy that lives
     in an attribute or a text node is copy ar.js cannot reach: the two links
     were written into both pages by hand and so were the only words on the
     site that stayed English on the Arabic page, sitting between لماذا كلاكيت
     and اطلب عرضًا.

     The markup keeps its English text all the same. It is the fallback for a
     reader with no JavaScript, and audience.js writes over it when it runs,
     which is the same bargain the rest of that file makes.

     Shared by both pages on purpose: the pair names both sides wherever you
     are standing, so it is NOT overridden inside the crew tree below. */
  audience: {
    label:      'Who you are',
    production: 'Production house',
    crew:       'Crew & talent',
  },

  /* ---------------------------------------------------------------- hero */
  hero: {
    /* The owner's headline, and the positioning in POSITIONING.md. Klaket is
       for every kind of media production, never "for film crews". */
    slogan:   'One continuous take, from brief to wrap.',
    /* Every *Ar slot on this page is filled from ar.js at runtime (lang.js,
       fillAr), because ar.js is the Arabic of record and two hand-kept copies
       drifted once already: this file still said البريف after the Arabic was
       rewritten to الموجز, so the English page printed one sentence under its
       headline and the Arabic page printed another. The value here is only
       what renders if ar.js never loads, so it is kept equal to ar.js rather
       than edited on its own. Change the Arabic in ar.js. */
    sloganAr: 'من الموجز إلى التسليم، في لقطة واحدة.',
    lede: 'The media production platform for every project and everyone on the crew. AI carries the work from brief to approved deliverable, in one journey.',
    ledeAr: 'منصة الإنتاج الإعلامي لكل مشروع ولكل فرد في الطاقم. الذكاء الاصطناعي يحمل العمل من الموجز إلى التسليم المعتمد، في رحلة واحدة.',
    /* Two calls to action now. Signing in belongs to the app, and this used to
       say the app had no public host, so the site did not offer a door that
       went nowhere. It has one: /login is a Pages Function that serves the app
       shell under the address the visitor typed, and the app routes itself
       from there. hero.secondary was always read as optional by every module
       for exactly this day. */
    /* One way in, and it is the sign-up.
       This used to be Request Demo, with the sign-up beside it. Two front
       doors meant two half-answers about the same company — a lead in one
       table, an account in another, neither knowing about the other — and it
       asked a house that had already decided to book a meeting first. The
       sign-up now asks what the demo form asked, including how much work a
       year and anything they want to say, and still leaves the team the same
       row to work down. ?as= says which side of the fork they came from. */
    primary:   { label: 'Create your account', href: '/signup?as=production' },
    join:      { label: 'Create your account', href: '/signup?as=production' },
    secondary: { label: 'Sign in', href: '/login' },
    /* A screen filled edge to edge by a clapperboard reads as a finished
       page: the board is cut to the words, there is room around it, and
       nothing on it says that anything follows. So the hero asks, at its
       foot, rather than drawing a bare arrow and hoping. A question gets
       answered; an arrow gets ignored. */
    scroll:    'Want to see more?',
  },

  /* ----------------------------------------------------------- nav items
     Each carries the still shown in the island's preview panel. */
  nav: [
    { id: 'value',    label: 'Why Klaket',   caption: 'What the scattered thread costs you', still: 'thread' },
    { id: 'journey',  label: 'How it works', caption: 'Brief to wrap, one continuous take',  still: 'route' },
    { id: 'features', label: 'Features',     caption: 'What the crew gets on the day',       still: 'callsheet' },
    { id: 'faq',      label: 'Questions',    caption: 'Pricing, data, languages, rollout',   still: 'slate' },
    { id: 'blog',     label: 'Journal',      caption: 'Notes from the set',                  still: 'journal', href: '../blog/' },
  ],

  /* --------------------------------------------------------------- value
     The split-headline reel: the problem reads across the gap, the cards
     fall through it, and the headline resolves. */
  value: {
    /* Any media production, per POSITIONING.md: the cards walk one project from
       the brief to the shoot, and the answer names the three things that hold
       it together (one place, versions, approvals). */
    problem: ['The brief is in a group chat.', 'The approval is lost in an inbox.'],
    answer:  ['Klaket keeps every brief, version', 'and approval in one place.'],
    phases: ['SCATTERED', 'IN ONE PLACE', 'APPROVED'],
    cards: [
      { app: 'WhatsApp', who: 'Client',          time: '23:41',     body: 'Loved it. Can we see three more concepts by the morning? Same budget.' },
      { app: 'Email',    who: 'Agency producer', time: '08:02',     body: 'Re: Re: Fwd: script_v7_FINAL-2. Which version did the client approve?' },
      { app: 'Excel',    who: 'budget_v11.xlsx', time: 'Yesterday', body: 'Crew rates are on tab 3. Sent to the whole crew by mistake.' },
      { app: 'PDF',      who: 'callsheet_FINAL.pdf', time: 'Mon',   body: 'Printed before the location moved.' },
    ],
    resolved: { app: 'Klaket', who: 'Summer campaign · Script v3', time: 'Now', body: 'Approved by the client. Budget visible to producers only. Call sheet read by 14 of 14.' },

    /* The messy reading of the same argument. Eight channels rather than four,
       each with the icon people actually recognise it by, plus the scraps of
       paper a production leaves behind. */
    mess: {
      /* One project, any kind of media production, coming apart in the usual
         places: concepts, script versions, the budget, the treatment, the crew,
         the shoot and the cut. Its own headline, so the other value options
         keep theirs. */
      problem: ['Every project starts', 'in forty places.'],
      answer:  ['Klaket keeps it in one,', 'brief to approved deliverable.'],
      /* The app names are the keys the pile draws its marks from, so they are
         the real product names, not categories: 'Gmail', not 'Email'. The
         first eight carry the argument on their own, because a phone only has
         room for eight; the rest fill the pile out on a wide screen. Both
         missed calls and both notes sit inside that first eight. */
      channels: [
        { icon: '💬', app: 'WhatsApp',    who: 'Client',           time: '23:41',     body: 'Loved it. Can we see three more concepts by the morning? Same budget.' },
        { icon: '✉️', app: 'Gmail',       who: 'Agency producer',  time: '08:02',     body: 'Re: Re: Fwd: script_v7_FINAL-2. Which version did the client sign off?' },
        { icon: '📞', app: 'Missed call', who: 'DOP',              time: '23:58',     body: 'Twice. Booked on another shoot the same day.' },
        { icon: '📊', app: 'Excel',       who: 'budget_v11.xlsx',  time: 'Yesterday', body: 'Crew rates are on tab 3. Forwarded to the whole crew by mistake.' },
        { icon: '📌', app: 'Sticky note', who: 'On the monitor',   time: 'Somewhere', body: 'DID WE GET 1C??' },
        { icon: '📞', app: 'Missed call', who: 'Client',           time: '09:12',     body: 'Three times since the treatment went out. No voicemail.' },
        { icon: '📄', app: 'PDF',         who: 'treatment_draft.pdf', time: '03:12',  body: 'Due at 09:00. The storyboards are still on a napkin.' },
        { icon: '📌', app: 'Sticky note', who: 'Taped to the slate', time: 'Day 2',   body: 'CALL 05:30 NOT 06:00' },
        { icon: '🎙️', app: 'Voice note',  who: 'Director',         time: '00:14',     body: '0:47 of notes on the cut. Nobody has listened to it.' },
        { icon: '💬', app: 'Slack',       who: '#summer-campaign', time: '16:38',     body: 'Thread with 41 replies. The decision is somewhere in it.' },
        { icon: '🖨️', app: 'Printed',     who: 'callsheet_FINAL.pdf', time: '05:05',  body: '14 copies. All of them say the old location.' },
      ],
      /* What falls out of the pile while nobody is looking. */
      scraps: [
        'Which version?', 'Three more concepts', 'v7-FINAL-2', 'Budget +18%',
        'Rates: do not share', 'Call 05:30', 'Shot 1C?', 'Ask the client',
        'Approved?', 'Who has the deck?', 'Scene 4 is out', 'Reprint the sheets',
        'DOP unavailable', 'Storyboard on a napkin', 'Chase the signature', 'North gate',
      ],
      phases: ['SCATTERED', 'IN ONE PLACE', 'APPROVED'],
    },
    pillars: [
      { title: 'One thread the crew already reads', body: 'The call sheet, the schedule and the brief live in the same place, in Arabic and English, and the crew gets them where they already look.' },
      { title: 'The breakdown writes itself', body: 'Drop in a script and Klaket pulls the scenes, cast, props, locations and the day count, then hands you the list to correct rather than to build.' },
      { title: 'Approvals that leave a trail', body: 'Clients approve a treatment or a cut on a link. Every version is kept, so nobody shoots last week’s plan.' },
      { title: 'Built by people who shoot', body: 'Every screen comes from a real production day, not from a project-management template with film words pasted on it.' },
    ],

    /* Used by the slate treatment only: the four fields a real board carries,
       in board order, so each claim is read where a crew expects to read it.
       PRODUCTION holds the one place, SCENE the breakdown, TAKE the versions,
       DIRECTOR the people. */
    slateFields: ['PRODUCTION', 'SCENE', 'TAKE', 'DIRECTOR'],

    /* Used by the counter treatment only. Every figure here is true by
       construction and the line says what it counts. Klaket has published no
       usage numbers, so nothing here may imply a measured result. */
    counters: {
      title: 'The whole production, counted.',
      items: [
        { n: 6, unit: 'STEPS', line: 'Brief, breakdown, board, call sheet, shoot, wrap. That is the whole route, and it is the only one.' },
        { n: 0, unit: 'SIGN-UPS ON SET', line: 'The crew opens the call sheet on a link. Nobody on the day makes an account.' },
        { n: 2, unit: 'LANGUAGES', line: 'Every call sheet goes out in Arabic and English, and each crew member reads the one they chose.' },
        { n: 1, unit: 'VERSION', line: 'One plan, one thread, one sheet. Move the location and the whole crew has the new one.' },
      ],
    },
  },

  /* -------------------------------------------------------------- agents
     The chain a production actually runs through. Every node is real: the four
     queued agents are the ones the schema allows (agent in 'brief', 'creative',
     'script', 'treatment'), the client's pick is concept_sets.selected_concept_id,
     and the budget is the ai function's own 'budget' action. */
  agents: {
    title: 'The whole crew, in one conversation.',
    steps: [
      { icon: 'inbox',  label: 'Briefing agent' },
      { icon: 'bulb',   label: 'Creative agent' },
      { icon: 'check',  label: 'Client approves', human: true },
      { icon: 'script', label: 'Script agent', live: true },
      { icon: 'slate',  label: 'Director\u2019s treatment' },
      { icon: 'chart',  label: 'Budgeting agent' },
    ],
  },

  /* ------------------------------------------------------------- journey
     Six waypoints. The camera flies the 3D set between them. */
  journey: {
    /* The route in POSITIONING.md, folded into the six stations the journeys
       draw (brief, script, board, call sheet, slate, reel). Feedback and access
       are not a step: they show up inside the steps where they happen. */
    title: 'From the first message to the signed-off cut.',
    steps: [
      { n: '01', title: 'The brief lands',          body: 'A client sends a deck, a voice note or a paragraph. Klaket turns it into a brief with deliverables, audience and a budget band, ready for you to correct.' },
      { n: '02', title: 'Concepts, script, treatment', body: 'Klaket drafts three concepts and the client picks one on a link. Then it writes the script and the director’s treatment, and keeps every version.' },
      { n: '03', title: 'Storyboards and budget',   body: 'Each scene comes back as storyboard frames with shot sizes, and every person, prop and location is broken down and costed. Rates are labelled, so only producers see them.' },
      { n: '04', title: 'Crew, locations, call sheets', body: 'Book the crew and the locations, share them, and send a call sheet anyone on set can open on a phone. You see who has read it.' },
      { n: '05', title: 'On set',                   body: 'The shot list is ticked off setup by setup, so the whole crew can see what is done and what is still owed before the light goes.' },
      { n: '06', title: 'Approved deliverable',     body: 'The cut goes out on a link. Comments sit on the frame they are about, every version is kept, and the client approves the one it was for.' },
    ],
  },

  /* ------------------------------------------------------------ features */
  features: {
    title: 'What the crew gets on the day.',
    /* In the order the app puts them in, which is the order a production runs
       through them: the phases and tabs in docs/js/app.js are the source, so
       someone who sees this strip and then opens Klaket finds the same
       sequence rather than having to re-learn it. Brief, script and shot list
       and stripboard are pre-production; call sheets are the shoot; approvals
       are post (the app's Review & Approvals). */
    items: [
      { key: 'brief',     title: 'AI brief',          body: 'A deck, a voice note or a WhatsApp paragraph becomes a structured brief with scenes, deliverables and a budget band.' },
      { key: 'breakdown', title: 'Script breakdown',  body: 'Scenes, cast, props, locations and stunts tagged out of the script, with the page count and the day estimate attached.' },
      { key: 'shots',     title: 'Shot lists',        body: 'Shots carry size, angle, movement and lens, group into setups with a time estimate, and come drawn as storyboard frames the crew ticks off on the day.' },
      { key: 'board',     title: 'Stripboard',        body: 'Drag a strip and the whole plan recalculates: day count, call times, cast days and the cost that follows them.' },
      { key: 'callsheet', title: 'Call sheets',       body: 'Built from the schedule, published in Arabic and English, and every crew member can view, confirm or decline, so you know who actually has it. Reissue in one tap when the day moves.' },
      { key: 'approvals', title: 'Client approvals',  body: 'Treatments and cuts go out on a link with no account to create. The client approves or asks for changes, signs with their name, and the note they leave stays attached to the version it was about.' },
    ],
  },

  /* ----------------------------------------------------------------- faq */
  faq: {
    title: 'Questions crews ask first.',
    items: [
      { q: 'Does the crew need an account?', a: 'No. Call sheets, approvals and shot lists open on a link, on a phone, with no sign-up. Accounts are for the people who build the plan, not for everyone who reads it.' },
      { q: 'Does it work in Arabic?', a: 'The whole platform runs in Arabic and English, right to left or left to right, and each crew member reads it in the language they chose. Call sheets go out in both.' },
      { q: 'What happens to our data?', a: 'Your productions are yours. Data sits in the region you pick, nothing is used to train anything, and you can export every production as files you own at any time.' },
      { q: 'How much does it cost?', a: 'Pricing is per production, not per seat, so putting the whole crew on it costs nothing extra. Make an account and we price it against the slate you actually shoot.' },
      { q: 'Can we bring our old productions in?', a: 'Yes. Scripts, schedules and call sheets come in as files, and Klaket breaks them down the same way it breaks down a new one.' },
      { q: 'What does the AI actually do?', a: 'It reads scripts and briefs, drafts the breakdown, suggests the schedule order and drafts the shot list. It never sends anything to a client or a crew on its own: a person approves every outgoing thing.' },
    ],
  },

  /* ----------------------------------------------------- companies strip
     TODO(nawaf): PLACEHOLDERS. These are not the founders' real employers.
     Replace this array with the real names before this page is shown to anyone
     outside the team. Grep for PLACEHOLDER-COMPANIES to find every use. */
  companies: {
    placeholder: true,
    label: 'The crew behind it has shipped at',
    label2: 'Still the same crew, still on the same side of the camera',
    names: ['NORTHLIGHT', 'STUDIO ONE', 'ATLAS PICTURES', 'MERIDIAN', 'REDLINE FILMS', 'HARBOUR', 'SIXTH STAGE', 'LONGFORM'],
  },

  /* -------------------------------------------------------------- footer */
  footer: {
    /* Read by the footer rather than written into it, or it is the one line on
       the page that cannot be translated. */
    tag: 'The media production platform, brief to wrap.',
    cta: 'See it on your own production.',
    ctaSub: 'Make an account and put your real slate in it. No sandbox, no sales call first.',
    columns: [
      /* Objects, not pairs: boot.js rebases every href it finds in this file,
         and it finds them by the key. A [label, href] pair has no key, so the
         two links below used to ship unrebased and resolved to /blog/ and
         /demo/ at the deploy root - which Pages answers with the landing page.
         The footer's Request a demo quietly led back to the home page. */
      { title: 'Platform', links: [{ label: 'Why Klaket', href: '#value' }, { label: 'How it works', href: '#journey' }, { label: 'Features', href: '#features' }, { label: 'Questions', href: '#faq' }] },
      { title: 'Company',  links: [{ label: 'Journal', href: '../blog/' }, { label: 'For crew and talent', href: '/for-crew' }] },
      /* The way in. Absolute, not rebased like the two above: these are the
         app's own addresses, served by Pages Functions at the deploy root, and
         they are the same from every page on the site. */
      { title: 'Your account', links: [{ label: 'Create your account', href: '/signup?as=production' }, { label: 'Sign in', href: '/login' }] },
    ],
    legal: '© 2026 Klaket',
  },

  /* ------------------------------------------------------- the other side
     Klaket is two sided: a production house books, a freelancer gets booked.
     The hero is the same promise to both, so the audience toggle sits under
     it and everything below swaps. core/audience.js merges this tree over the
     one above on /for-crew/, after lang.js has had its say, so the Arabic in
     ar.js under the same key still wins on the Arabic page.

     Only the keys that differ are written here. Anything left out keeps the
     production page's value, which is why the nav, the stills and the section
     ids are absent: they are the same on both pages and the nav must go on
     working unchanged. */
  /* The join flow's copy is shared, not the crew page's, even though it used
     to live in the crew tree: it carries the production steps too, and the
     signup page had to claim data-audience="crew" just to reach them —
     which then gave a production house a menu and a button written for
     freelancers. One level up, both sides read it and neither has to
     pretend to be the other. */
  /* ----------------------------------------------------------- the join
     What /signup/ asks, in the order it asks it. The account itself is made
     in the app: a marketing page has no business handling a password, and
     the app already has a sign-up that works. So this collects the three
     things that are tedious to type later, hands them over, and gets out of
     the way.

     The crafts are a curated list, not the whole talent_roles taxonomy. The
     taxonomy has about 56 entries and is the right thing for the app's own
     picker, where somebody is looking for their exact title. Here the job is
     to be recognised in two seconds, so these are the ones a crew actually
     calls itself. It will drift from talent_roles, and that is the trade. */
  join: {
    /* Two routes through the same four boxes. A freelancer does roles then
       rate; a house does its company. Both end on the same account step,
       because the account is the same thing either way. */
    steps: ['Who you are', 'Your roles', 'Rate and days', 'Your account'],
    stepsProduction: ['Who you are', 'Your company', 'Your account'],
    /* The chrome. These were written into join-flow.js and so stayed English
       on the Arabic page, which is the one kind of bug a bilingual site
       produces over and over: a string that never left the code. */
    next: 'Continue',
    back: 'Back',
    noRate: 'Rate on request',
    sampleRole: 'Gaffer',
    /* Where the flow hands over. Separate from hero.primary, which now points
       AT this flow: reading the CTA here would send the last button back to
       the first step. '../../app/' is the app, the parent of site/.

       No hash: join-flow.js adds one only for a freelancer. This used to end
       '#me' for everybody, which sent a production house that had just named
       its company into the talent profile builder — see appUrl() for why that
       address in particular was the wrong one to hand them. */
    appHref: '../../app/',

    type: {
      title: 'How will you mostly use Klaket?',
      body: 'This sets your home, your menu and what you get told about. It does not lock anything, and you can switch later.',
      options: [
        { id: 'talent', label: 'Crew or cast', line: 'I am looking for work.',
          bullets: ['A profile with your reel, credits and day rate', 'Found by craft, city and the dates you are free', 'Your phone and email stay hidden until you accept'],
          next: 'Next: your roles, about 2 minutes' },
        { id: 'production', label: 'Production house', line: 'I hire crew and cast.',
          bullets: ['Search people by role, city and your shoot dates', 'Booking requests that carry the whole cost', 'One place from the brief to the approved cut'],
          next: 'Next: your company, about 2 minutes' },
      ],
      note: 'A producer who also shoots? Pick either. It is a starting point, not a cage.',
    },

    roles: {
      title: 'What do you do on set?',
      body: 'Pick everything you do. The first one is your headline, and it is what a producer reads first.',
      headline: 'HEADLINE',
      setHeadline: 'Make this the headline',
      empty: 'Pick at least one so producers know what to look for.',
      groups: [
        { dept: 'Camera',            roles: ['Director of photography', 'Camera operator', 'Focus puller', 'Steadicam', 'DIT'] },
        { dept: 'Lighting and grip', roles: ['Gaffer', 'Key grip', 'Electrician'] },
        { dept: 'Direction',         roles: ['Director', '1st assistant director'] },
        { dept: 'Sound',             roles: ['Sound recordist', 'Boom operator'] },
        { dept: 'Art and wardrobe',  roles: ['Production designer', 'Wardrobe', 'Hair and make-up'] },
        { dept: 'Post',              roles: ['Editor', 'Colourist'] },
        { dept: 'Cast',              roles: ['Actor', 'Voice actor', 'Extra'] },
      ],
    },

    rate: {
      title: 'Your rate, and the days you are not free.',
      body: 'Houses search by the dates they are shooting. Tap the days you are already busy. They stay yours, and nobody sees why.',
      rateLabel: 'Day rate as',
      rateHint: 'Hidden on your profile unless you choose to show it. You can leave it blank.',
      currency: 'SAR',
      busyLegend: 'Busy',
      freeLegend: 'Free',
      busyNote: 'day marked busy',
      busyNotePlural: 'days marked busy',
    },

    ready: {
      title: 'That is your profile.',
      body: 'Make the account and it goes live. Everything here comes with you, so there is nothing to type twice.',
      cta: 'Create your account',
      strength: 'Profile strength',
      /* The payoff, and the honest version of it: this is what a request
         looks like when one arrives, drawn from the real shape of a
         booking_request. It is a picture, not a promise that one is
         waiting. */
      previewLabel: 'What a booking request looks like',
      preview: {
        chip: 'BOOKING REQUEST',
        who: 'Najd Films',
        wants: 'wants you as',
        production: 'Summer campaign · TVC',
        city: 'Riyadh',
        days: '4 shoot days',
        dates: '12 to 15 March',
        free: 'You are free on all 4 days',
        clash: 'You marked 1 of these days busy',
        offer: 'Offer',
        total: 'Total',
        accept: 'Accept',
        decline: 'Decline',
        privacy: 'Your phone and email are shared only after you accept.',
      },
    },

    /* The house's own step. Arabic is a field rather than an afterthought:
       orgs carries name_ar, every call sheet goes out in both, and a company
       that only exists in Latin letters reads as a foreign one here. */
    company: {
      title: 'About your house.',
      body: 'This is the name on your call sheets and on anything a client or a crew member opens.',
      nameEn: 'Company name',
      nameAr: 'Company name in Arabic',
      nameArHint: 'Optional, but it is what a crew sees on the call sheet.',
      roleLabel: 'Your role',
      roles: [
        { id: 'owner',    label: 'Owner',    line: 'Everything, including billing and cost.' },
        { id: 'producer', label: 'Producer', line: 'Runs productions and sees cost and margin.' },
        { id: 'hod',      label: 'Head of department', line: 'Edits the schedule, shots and crew. No budget.' },
      ],
      cityLabel: 'City',
      /* The two questions the demo form used to ask and nothing else did. A
         house that signs up instead of booking a call should not arrive as a
         name with no shape to it: how much work a year is what tells a
         producer whether this is one project or a slate, and it is the one
         number that was worth a meeting to find out. */
      volumeLabel: 'Productions per year',
      volumeHint: 'Roughly. It sets what we show you first, and nothing is locked by it.',
      volumes: [
        { id: '1-5',   label: '1 to 5' },
        { id: '6-15',  label: '6 to 15' },
        { id: '16-40', label: '16 to 40' },
        { id: '40+',   label: 'More than 40' },
      ],
      empty: 'Add your company name so your call sheets have one.',
    },

    /* The step names the tracker reads. Built from this rather than from the
       two fixed lists that used to sit here: Google skips the confirm step,
       so the count is not a constant. */
    stepNames: {
      email: 'Email', verify: 'Confirm email', type: 'Who you are',
      about: 'About you', roles: 'Your roles', rate: 'Rate and days',
      company: 'Your company',
    },

    /* Step one, and the whole reason the flow was reordered: the address
       comes before the work, so the work has an account to be saved to. */
    email: {
      title: 'Create your Klaket account',
      body: 'One account for everything you shoot. Free to start.',
      label: 'Email',
      hint: "We'll email you a code to type in — {n} digits, {from}. No password yet.",
      footer: 'Already on Klaket?',
      login: 'Log in',
    },

    verify: {
      title: 'Check your inbox',
      body: 'We sent a code to {email}, {from}. Type its {n} digits here, or tap the button in the email.',
      label: 'Your code',
      hint: 'It expires in 10 minutes. Closing this tab is fine — the link in the email brings you back.',
      wrong: "That code doesn't match. Check the latest email we sent you.",
      expired: 'That code has expired. Send yourself another.',
      resend: 'Send it again',
      resendIn: 'Send it again in {s}s',
      sent: 'Sent. Check your inbox.',
      change: 'Use a different email',
      spam: 'Nothing yet? Look in Spam or Promotions for {search}.',
    },

    about: {
      title: 'About you',
      body: 'What a call sheet needs. You can change any of it later.',
      confirmed: '{email} is confirmed',
      viaGoogle: 'through Google',
      name: 'Full name',
      nameAr: 'Name in Arabic',
      phone: 'Mobile',
      phoneHint: 'Shared only after you accept a booking.',
      city: 'Based in',
      password: 'Create a password',
      passwordHint: '8+ characters. Or skip it and sign in with an emailed code each time.',
    },

    /* The account. Google first because it is one tap and most people here
       already have one, the typed route under it for everyone else. */
    account: {
      title: 'Make your account.',
      bodyTalent: 'Everything you just chose comes with you. Nothing is public until you say so.',
      bodyProduction: 'You can invite the rest of your team once you are in.',
      /* H5: a required box, not the passive line that used to sit under the
         button. The version is stored with the date, so a later revision can
         tell who has seen which. */
      termsHtml: 'I agree to Klaket\u2019s <a href="/terms/" target="_blank" rel="noopener">Terms</a> and <a href="/privacy/" target="_blank" rel="noopener">Privacy policy</a>',
      termsRequired: 'Tick the box to continue.',
      termsVersion: '2026-12',
      /* The last line of the old demo form, kept because it is the one place
         somebody says the thing no field asked for — a deadline, a pitch next
         week, the agency they work through. */
      messageLabel: 'Anything we should know',
      messageHint: 'Optional. A deadline, a pitch next week, how you work — whatever would have come up on a call.',
      phoneProductionHint: 'For booking updates and nothing else.',
      google: 'Continue with Google',
      or: 'or',
      name: 'Full name',
      email: 'Email',
      password: 'Password',
      passwordHint: 'At least 8 characters.',
      cityLabel: 'City',
      phoneLabel: 'Mobile',
      phoneHint: 'Private. It is only shared after you accept a booking.',
      cta: 'Create account',
      working: 'Creating your account…',
      confirm: 'Check your email to confirm the account, then sign in.',
      terms: 'Creating an account means you accept the terms and the privacy notice.',
      haveOne: 'Already have an account?',
      signIn: 'Sign in',
    },
  },

  crew: {
    /* Request Demo is the wrong ask of a gaffer. The nav, the hero and the
       footer all read hero.primary, so overriding it here swaps all three at
       once and the crew page never asks anyone to book a sales call.
       '../../app/' is the app, the parent of site/, per the rebase in boot.js. */
    /* Absolute, like the footer's pair: ../../ from /for-crew/ only lands on
       /signup/ because a browser clamps at the root, and it resolves somewhere
       else entirely in the repo's own layout. The door is one address. */
    hero: {
      primary: { label: 'Create your profile', href: '/signup?as=crew' },
      join:    { label: 'Create your profile', href: '/signup?as=crew' },
    },

    value: {
      /* The same pile, the same clap, the same wipe as the production page.
         The argument is a freelancer's, so the channels are: this is the mess
         on the other side of the same group chat, where the job you are owed
         is in somebody else's phone and your credits are in a PDF nobody can
         check. Everything here feeds the production page's own module, so the
         motion is identical and only the content changes. */
      mess: {
        problem: ['Your next job is in', 'somebody else’s phone.'],
        answer:  ['Klaket puts you where', 'the work is looking.'],
        channels: [
          { icon: '💬', app: 'WhatsApp',    who: 'A producer you met once', time: '23:41',     body: 'Hey, are you free the 14th? Might be 3 days. Will confirm.' },
          { icon: '📞', app: 'Missed call', who: 'Unknown number',          time: '08:02',     body: 'No voicemail. Could have been the job.' },
          { icon: '📄', app: 'PDF',         who: 'CV_v4_final.pdf',         time: 'Last March', body: 'Four credits out of date. Nobody can check any of them.' },
          { icon: '💬', app: 'Instagram',   who: 'DM request',              time: 'Tuesday',   body: 'Saw your reel. What do you charge for a day?' },
          { icon: '📌', app: 'Sticky note', who: 'On the fridge',           time: 'Somewhere', body: 'CALL AHMED BACK' },
          { icon: '📊', app: 'Excel',       who: 'crew_rates_FINAL.xlsx',   time: 'Yesterday', body: 'Forwarded to you by mistake. Now you know what everyone earns.' },
          { icon: '🎙️', app: 'Voice note',  who: 'Line producer',           time: '00:14',     body: '1:12 of dates and a location. You are driving.' },
          { icon: '✉️', app: 'Gmail',       who: 'Re: availability?',       time: '09:12',     body: 'Third chase. You answered the first one.' },
          { icon: '💬', app: 'Group chat',  who: 'Camera crew · 61 people', time: '16:38',     body: 'A gig posted at 2am. Taken by 2:05.' },
          { icon: '📞', app: 'Missed call', who: 'The same producer',       time: '23:58',     body: 'Twice. You were on another set with your phone off.' },
          { icon: '🖨️', app: 'Printed',     who: 'callsheet_FINAL.pdf',     time: '05:05',     body: 'Handed to you at the gate. It says the old call time.' },
        ],
        scraps: [
          'Are you free?', 'What do you charge?', 'Send your reel', 'Which days again?',
          'CV_v4.pdf', 'Call Ahmed back', 'Did they confirm?', 'Still waiting',
          'Rate: do not say', 'Was it 3 days or 5?', 'Who was the DoP?', 'Ask for the call time',
          'Invoice not paid', 'Reel is two years old', 'They went with someone else', 'North gate',
        ],
        phases: ['SCATTERED', 'IN ONE PLACE', 'BOOKED'],
      },

      /* Counters are kept for any page that wants the quieter reading, but the
         crew page now runs the pile, so this is unused there. */
      counters: {
        title: 'One profile, and the work comes to you.',
        items: [
          { n: 1, unit: 'PROFILE', line: 'Your craft, your reel, your credits and the dates you are free, in one place. It is yours, not a production house’s record of you.' },
          { n: 0, unit: 'FORMS ON THE DAY', line: 'A house books you and you are already on the crew list and the call sheet. Nothing to fill in twice.' },
          { n: 2, unit: 'LANGUAGES', line: 'Your profile carries your name in Arabic and English, and every call sheet reaches you in the one you chose.' },
          { n: 6, unit: 'STEPS', line: 'Profile, dates, found, asked, the job, the credit. That is the whole route, and it is the only one.' },
        ],
      },
    },

    /* The chain that sits under the answer, same rail and the same dots as the
       production page's agent chain. Here it is the booking's own life, and
       the human step is the one that matters: nothing is booked until the
       person being booked says yes. */
    agents: {
      title: 'One thread, from your profile to your credit.',
      steps: [
        { icon: 'inbox',  label: 'Your profile' },
        { icon: 'bulb',   label: 'A house finds you' },
        { icon: 'script', label: 'The request arrives', live: true },
        { icon: 'check',  label: 'You accept', human: true },
        { icon: 'slate',  label: 'On the call sheet' },
        { icon: 'chart',  label: 'Rated, and credited' },
      ],
    },

    journey: {
      title: 'From your profile to a credit nobody has to take your word for.',
      /* These six are written to the six stations the flythrough actually
         draws, because the words and the picture have to agree. Station one
         resolves drifting scraps into a single card, two is three things with
         one chosen, three totals a column up, four multiplies one sheet out to
         a crew and lights up the confirmations, five is the clap and the shots
         ticking off, six winds the strip onto the reel. A freelancer's route
         fits all six without anything being bent to make it fit. */
      steps: [
        { n: '01', title: 'Everything you are, on one card',
          body: 'Credits in an old PDF, a reel on a link, dates in your head. They become one profile, with your phone and your email private until somebody books you.' },
        /* Rewritten for the grid. The old wording ("three names come back") was
           written to a drawing of three options being chosen between, which put
           the reader on the wrong side of the transaction: on this page they
           ARE one of the options. It also buried the one filter a freelancer
           can actually act on — being free on the dates — which is why that is
           now the clause the sentence ends on. */
        { n: '02', title: 'A house searches, and you are still there',
          body: 'They filter by craft, by city, and by the days they are shooting. Most of the field goes. You are still in it, because your face leads the card and your rating and your verified work decide the order.' },
        { n: '03', title: 'The offer, and what it adds up to',
          body: 'The request carries the role, the dates, the location and the rate with its unit, so the total is on it before you answer rather than after you ask.' },
        /* Still no notification, so this says the sheet reaches you, never
           that something pings. */
        { n: '04', title: 'The call sheet reaches you',
          body: 'Your own call time, the location and who to ring, on a link with no account to make. You confirm, and the production can see that you have it.' },
        { n: '05', title: 'The day itself',
          body: 'You are on the crew list under your own department, and the shot list ticks off setup by setup, so everyone can see what is done before the light goes.' },
        { n: '06', title: 'The credit winds on',
          body: 'The job is delivered, the house rates you, and the credit on your profile says verified on Klaket. That rating is what the next house filters by.' },
      ],
    },

    features: {
      title: 'What you get, as a freelancer.',
      /* Six keys, six drawings, and every one of them is a picture of the
         thing its caption describes. Four are the production page's own: a
         call sheet is the same object whoever opens it, the board is the
         schedule you are booked on, the shot list is what the day runs off,
         and the approval panel is the shape of saying yes to work. The two
         that would have been a producer's screens, the brief and the script
         breakdown, are replaced by the profile and the month, which are the
         two screens a freelancer actually lives in. */
      items: [
        { key: 'cr-profile', title: 'One profile, and it is yours',
          body: 'Craft, city, languages, reel and credits. Public, visible to production houses only, or hidden. You choose, and it is houses-only the day you join.' },
        { key: 'cr-dates',   title: 'A month that answers for you',
          body: 'Block the days you are away and a job you accept blocks its own. Houses search by their shoot dates, so the answer is already there when they look.' },
        { key: 'callsheet',  title: 'The call sheet, on your phone',
          body: 'Your call time, the location, the nearest hospital and who to ring, on a link with no account to make. Confirm or decline so the production knows you have it.' },
        { key: 'approvals',  title: 'The offer, before you answer',
          body: 'The rate and its unit, a day rate or a flat fee or an hourly, arrive on the request. Klaket checks the dates against what you already hold and shows you any overlap.' },
        { key: 'board',      title: 'The days you are booked for',
          body: 'Once you accept, the shoot days are yours on the schedule, and only the production that booked you can give them back.' },
        { key: 'shots',      title: 'What the day is actually doing',
          body: 'The shot list ticks off setup by setup, so the whole unit can see what is done and what is still owed before the light goes.' },
      ],
    },

    faq: {
      title: 'Questions freelancers ask first.',
      items: [
        { q: 'Who sees my day rate?', a: 'Nobody, unless you turn it on. Your rate is hidden by default, and your phone and email stay private until a booking is accepted.' },
        { q: 'Can I keep my profile private?', a: 'Yes. Public, visible to production houses only, or hidden entirely. Houses-only is what you get the day you join, and you can change it whenever you like.' },
        { q: 'Do I have to take a job I am offered?', a: 'No. Accept or decline, and nothing happens to your profile either way. If the dates clash with something you already took, Klaket shows you exactly what before you answer.' },
        { q: 'Who can rate me?', a: 'Only a house you actually worked for, and only once the production is delivered. One rating per production. They cannot be removed, and you can reply once to any review.' },
        { q: 'What makes a credit verified?', a: 'That Klaket wrote it, because the job ran on Klaket. Credits you add yourself are kept and shown as self-reported, so nobody has to guess which is which.' },
        { q: 'Does it work in Arabic?', a: 'The whole platform, in Arabic and English, right to left or left to right. Your profile carries your name in both, and call sheets reach you in the one you chose.' },
      ],
    },

    footer: {
      cta: 'Put your name where the work is.',
      ctaSub: 'A profile production houses can find by craft, city and the dates you are free.',
      /* The whole column, because the merge replaces arrays rather than
         zipping them: a freelancer makes a profile, not an account, and the
         door they came through should still say so on the way out. */
      columns: [
        { title: 'Platform', links: [{ label: 'Why Klaket', href: '#value' }, { label: 'How it works', href: '#journey' }, { label: 'Features', href: '#features' }, { label: 'Questions', href: '#faq' }] },
        { title: 'Company',  links: [{ label: 'Journal', href: '../../site/blog/' }, { label: 'For production houses', href: '/' }] },
        { title: 'Your account', links: [{ label: 'Create your profile', href: '/signup?as=crew' }, { label: 'Sign in', href: '/login' }] },
      ],
    },

  },
};
