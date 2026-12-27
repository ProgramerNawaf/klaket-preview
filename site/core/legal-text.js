/* The terms and the privacy notice, in both languages.

   These live here rather than in data.js because they are documents, not
   interface copy: they are long, they are versioned, and they change for legal
   reasons rather than design ones. lang.js merges ar.js over data.js for the
   interface; this file carries both languages side by side instead, so a
   change to one is visibly a change to one.

   ------------------------------------------------------------------------
   THINGS ONLY NAWAF CAN FILL IN are written as TODO(...) and render as a
   marked span, so an unfilled one is impossible to miss on the page rather
   than quietly shipping as a blank. Nothing here should be guessed: a
   registered company name or a hosting region that is wrong is worse in a
   privacy notice than one that is openly missing.

   The factual parts were read out of the code, not assumed:
   - the fields are the columns the sign-up writes to public.profiles
   - PostHog is configured but its key is still PLACEHOLDER_POSTHOG_PROJECT_KEY,
     so analytics genuinely does not run; analytics.js stays inert
   - mail leaves through Resend's eu-west-1 (Ireland) region
   - the browser stores a Supabase session, a language choice and a brand choice
   ------------------------------------------------------------------------ */
(function () {
  const VERSION = '2026-12';           // keep in step with KLDATA.join.account.termsVersion
  const UPDATED_EN = '15 December 2026';
  const UPDATED_AR = '١٥ ديسمبر ٢٠٢٦';
  const CONTACT = 'hello@klaket.ai';

  /* What the sign-up actually writes. Keeping this as data rather than prose
     means the notice and the schema can be compared without reading English. */
  const FIELDS_EN = [
    ['Your email address', 'How you sign in, and how we send your code. Required.'],
    ['Your name', 'In English and, if you give it, in Arabic.'],
    ['Mobile number', 'A Saudi number, so a production can reach you about work.'],
    ['City', 'Where you are available to work.'],
    ['Account type', 'Whether you are crew and cast, or a production house.'],
    ['Your crafts', 'The roles you work in — only if you are crew or cast.'],
    ['Day rate', 'Optional. You choose whether to show it.'],
    ['Company name and team size', 'Only if you are a production house.'],
    ['Consent record', 'The date you accepted these documents, and which version.'],
  ];
  const FIELDS_AR = [
    ['بريدك الإلكتروني', 'به تسجّل الدخول، وإليه نرسل الرمز. مطلوب.'],
    ['اسمك', 'بالإنجليزية، وبالعربية إذا أضفته.'],
    ['رقم الجوال', 'رقم سعودي، ليتواصل معك الإنتاج بخصوص العمل.'],
    ['المدينة', 'المكان الذي تتوفر فيه للعمل.'],
    ['نوع الحساب', 'هل أنت من الطاقم والممثلين، أم شركة إنتاج.'],
    ['تخصصاتك', 'الأدوار التي تعمل بها — فقط إن كنت من الطاقم أو الممثلين.'],
    ['أجر اليوم', 'اختياري. أنت تقرر إظهاره من عدمه.'],
    ['اسم الشركة وحجم الفريق', 'فقط إن كنت شركة إنتاج.'],
    ['سجل الموافقة', 'تاريخ قبولك لهذه المستندات، وأي نسخة منها.'],
  ];

  const PROCESSORS_EN = [
    ['Supabase', 'Holds the database and runs sign-in.', 'Germany (eu-central-1)'],
    ['Resend', 'Sends your sign-in code and other email from hello@klaket.ai.', 'Ireland (eu-west-1)'],
    ['Cloudflare', 'Serves klaket.ai and its DNS.', 'Global network'],
    ['Netlify', 'Runs Saud, the assistant, when you use it.', 'Global network'],
    ['Google', 'Only if you choose to sign in with Google. Google tells us your email address and basic profile.', 'Global network'],
  ];
  const PROCESSORS_AR = [
    ['Supabase', 'يحتفظ بقاعدة البيانات ويشغّل تسجيل الدخول.', 'ألمانيا (eu-central-1)'],
    ['Resend', 'يرسل رمز الدخول والرسائل الأخرى من hello@klaket.ai.', 'أيرلندا (eu-west-1)'],
    ['Cloudflare', 'يقدّم موقع klaket.ai ونطاقه.', 'شبكة عالمية'],
    ['Netlify', 'يشغّل سعود، المساعد، عند استخدامك له.', 'شبكة عالمية'],
    ['Google', 'فقط إذا اخترت الدخول بحساب جوجل. تخبرنا جوجل ببريدك وملفك الأساسي.', 'شبكة عالمية'],
  ];

  const STORED_EN = [
    ['sb-…-auth-token', 'Keeps you signed in. Cleared when you sign out.'],
    ['klaket.lang', 'Remembers whether you read Klaket in Arabic or English.'],
    ['klaket.join', 'Holds what you typed during sign-up, so a refresh does not lose it. Cleared when you finish.'],
  ];
  const STORED_AR = [
    ['sb-…-auth-token', 'يبقيك مسجّل الدخول. يُمسح عند تسجيل الخروج.'],
    ['klaket.lang', 'يتذكّر إن كنت تقرأ كلاكيت بالعربية أو الإنجليزية.'],
    ['klaket.join', 'يحفظ ما كتبته أثناء التسجيل، حتى لا يضيع عند تحديث الصفحة. يُمسح عند الانتهاء.'],
  ];

  window.KLLEGAL = {
    version: VERSION,

    privacy: {
      en: {
        title: 'Privacy notice',
        updated: 'Version ' + VERSION + ' · Last updated ' + UPDATED_EN,
        intro: [
          'This notice explains what Klaket collects about you, why, who else sees it, and what you can ask us to do about it. It covers klaket.ai and the Klaket application.',
          'Klaket is operated by TODO(LEGAL_ENTITY_NAME), TODO(CR_NUMBER), at TODO(REGISTERED_ADDRESS). We are the party responsible for the personal data described here.',
        ],
        sections: [
          { h: 'What we collect, and why',
            p: ['Everything below, you type into the sign-up or your profile. We do not buy personal data, and we do not collect it from anywhere else.'],
            fields: FIELDS_EN,
            after: ['If you sign in with Google instead of a code, Google tells us your email address and basic profile information. We do not receive your Google password, and we cannot see anything else in your Google account.'] },
          { h: 'Why we are allowed to hold it',
            p: ['We hold it because you asked us to create an account and because we cannot run the service without it — a production cannot find a gaffer in Jeddah if no one has said they are a gaffer in Jeddah. Your day rate is optional and shown only if you choose to show it. Where we rely on your consent, you can withdraw it at any time by writing to ' + CONTACT + '.'] },
          { h: 'Who else sees it',
            p: ['Other people on Klaket see the parts of your profile you publish — your name, your crafts, your city, and your rate if you chose to show it. Your email address and mobile number are not shown publicly.',
                'We also use these companies to run the service. They process data on our instructions and are not allowed to use it for their own purposes:'],
            table: { head: ['Company', 'What it does', 'Where'], rows: PROCESSORS_EN },
            after: ['Some of these are outside Saudi Arabia, which means your data is transferred abroad to run the service you asked for. We do not sell your data, and we do not share it for advertising.'] },
          { h: 'Tracking',
            p: ['Klaket does not run advertising trackers, and at the time of writing it runs no analytics at all. If that changes, this notice will say so before it happens.',
                'The site keeps a small amount of information in your own browser:'],
            table: { head: ['Name', 'What it is for'], rows: STORED_EN },
            after: ['None of these follow you to other websites.'] },
          { h: 'How long we keep it',
            p: ['We keep your profile for as long as your account exists. If you ask us to delete your account, we remove your profile and your personal details. We may keep a minimal record that an account existed and that these terms were accepted, where the law requires us to.'] },
          { h: 'What you can ask for',
            p: ['Under the Saudi Personal Data Protection Law you can ask us to show you the data we hold about you, correct it if it is wrong, delete it, or stop using it in a particular way. You can also ask for a copy in a portable form.',
                'Write to ' + CONTACT + ' and we will answer. If you are not satisfied with how we have handled your request, you can complain to the Saudi Data & AI Authority (SDAIA).'] },
          { h: 'Keeping it safe',
            p: ['Sign-in uses a one-time code sent to your email, or Google — there is no password for us to lose. Data is encrypted in transit. Access to the database is restricted by row-level rules, so one account cannot read another account’s private fields.'] },
          { h: 'Children',
            p: ['Klaket is not intended for anyone under 18, and we do not knowingly collect data from anyone younger. Do not create an account if you are under 18.',
                'Children do work in production. A performer under 18 does not hold an account here: a parent, guardian or agency holds it, accepts these terms, and is the person we deal with. If you believe a child has given us data directly, write to ' + CONTACT + ' and we will delete it.'] },
          { h: 'Changes',
            p: ['If we change this notice we will update the version and the date at the top. If a change materially affects you, we will tell you rather than relying on you noticing.'] },
          { h: 'Contact',
            p: ['Questions about this notice, or about your data: ' + CONTACT + '.'] },
        ],
      },
      ar: {
        title: 'إشعار الخصوصية',
        updated: 'النسخة ' + VERSION + ' · آخر تحديث ' + UPDATED_AR,
        intro: [
          'يوضّح هذا الإشعار ما الذي تجمعه كلاكيت عنك، ولماذا، ومن يطّلع عليه، وما الذي يمكنك طلبه بشأنه. ويشمل موقع klaket.ai وتطبيق كلاكيت.',
          'تُشغّل كلاكيت من قِبل TODO(LEGAL_ENTITY_NAME)، سجل تجاري TODO(CR_NUMBER)، في TODO(REGISTERED_ADDRESS). ونحن الجهة المسؤولة عن البيانات الشخصية الموضّحة هنا.',
        ],
        sections: [
          { h: 'ما الذي نجمعه، ولماذا',
            p: ['كل ما يلي تكتبه أنت في صفحة التسجيل أو في ملفك. نحن لا نشتري بيانات شخصية، ولا نجمعها من أي مكان آخر.'],
            fields: FIELDS_AR,
            after: ['إذا سجّلت الدخول بحساب جوجل بدلًا من الرمز، تخبرنا جوجل ببريدك الإلكتروني ومعلومات ملفك الأساسية. لا نستلم كلمة مرور جوجل، ولا يمكننا الاطلاع على أي شيء آخر في حسابك.'] },
          { h: 'ما الذي يبيح لنا الاحتفاظ بها',
            p: ['نحتفظ بها لأنك طلبت إنشاء حساب، ولأن الخدمة لا تعمل بدونها — لا تستطيع شركة إنتاج أن تجد فنّي إضاءة في جدة إن لم يقل أحد إنه فنّي إضاءة في جدة. وأجر اليوم اختياري ولا يظهر إلا إذا اخترت إظهاره. وحين نعتمد على موافقتك، يمكنك سحبها في أي وقت بالكتابة إلى ' + CONTACT + '.'] },
          { h: 'من يطّلع عليها',
            p: ['يرى الآخرون على كلاكيت الأجزاء التي تنشرها من ملفك — اسمك وتخصصاتك ومدينتك، وأجرك إن اخترت إظهاره. أما بريدك الإلكتروني ورقم جوالك فلا يظهران للعموم.',
                'ونستعين كذلك بهذه الشركات لتشغيل الخدمة. تعالج بياناتك بناءً على تعليماتنا، ولا يُسمح لها باستخدامها لأغراضها الخاصة:'],
            table: { head: ['الشركة', 'دورها', 'أين'], rows: PROCESSORS_AR },
            after: ['بعضها خارج المملكة، ما يعني نقل بياناتك إلى خارجها لتشغيل الخدمة التي طلبتها. نحن لا نبيع بياناتك، ولا نشاركها لأغراض إعلانية.'] },
          { h: 'التتبّع',
            p: ['لا تستخدم كلاكيت أدوات تتبّع إعلاني، ولا تستخدم حتى الآن أي تحليلات على الإطلاق. وإن تغيّر ذلك، سيقول هذا الإشعار ذلك قبل حدوثه.',
                'ويحفظ الموقع قدرًا بسيطًا من المعلومات داخل متصفحك أنت:'],
            table: { head: ['الاسم', 'الغرض منه'], rows: STORED_AR },
            after: ['ولا يتبعك أي منها إلى مواقع أخرى.'] },
          { h: 'مدة الاحتفاظ',
            p: ['نحتفظ بملفك ما دام حسابك قائمًا. وإذا طلبت حذف حسابك، نحذف ملفك وبياناتك الشخصية. وقد نحتفظ بسجل بالحد الأدنى يفيد بوجود حساب وبقبول هذه الشروط، حيث يلزمنا النظام بذلك.'] },
          { h: 'ما الذي يمكنك طلبه',
            p: ['بموجب نظام حماية البيانات الشخصية السعودي، يمكنك أن تطلب الاطلاع على بياناتك لدينا، أو تصحيحها إن كانت خاطئة، أو حذفها، أو إيقاف استخدامها بطريقة معيّنة. ويمكنك كذلك طلب نسخة منها بصيغة قابلة للنقل.',
                'اكتب إلى ' + CONTACT + ' وسنردّ عليك. وإن لم تكن راضيًا عن طريقة تعاملنا مع طلبك، فلك أن تتقدّم بشكوى إلى الهيئة السعودية للبيانات والذكاء الاصطناعي (سدايا).'] },
          { h: 'حمايتها',
            p: ['يتم تسجيل الدخول برمز لمرة واحدة يُرسل إلى بريدك، أو عبر جوجل — فلا توجد كلمة مرور لدينا لنفقدها. والبيانات مشفّرة أثناء النقل. والوصول إلى قاعدة البيانات مقيّد بقواعد على مستوى الصف، فلا يستطيع حساب أن يقرأ الحقول الخاصة بحساب آخر.'] },
          { h: 'الأطفال',
            p: ['كلاكيت ليست موجّهة لمن هم دون ١٨ عامًا، ولا نجمع عن قصد بيانات ممن هم أصغر من ذلك. لا تنشئ حسابًا إن كان عمرك دون الثامنة عشرة.',
                'والأطفال يعملون في الإنتاج فعلًا. ومن كان دون الثامنة عشرة لا يملك حسابًا هنا: يملكه أحد والديه أو وليّه أو وكالته، وهو من يقبل هذه الشروط ومن نتعامل معه. وإن كنت تعتقد أن طفلًا زوّدنا ببياناته مباشرة، فاكتب إلى ' + CONTACT + ' وسنحذفها.'] },
          { h: 'التغييرات',
            p: ['إذا غيّرنا هذا الإشعار سنحدّث النسخة والتاريخ في الأعلى. وإن كان التغيير يمسّك جوهريًا، سنخبرك بدل أن ننتظر أن تلاحظه.'] },
          { h: 'التواصل',
            p: ['للأسئلة حول هذا الإشعار أو حول بياناتك: ' + CONTACT + '.'] },
        ],
      },
    },

    terms: {
      en: {
        title: 'Terms of service',
        updated: 'Version ' + VERSION + ' · Last updated ' + UPDATED_EN,
        intro: [
          'These terms are the agreement between you and Klaket when you use klaket.ai or the Klaket application. By creating an account you accept them.',
          'Klaket is operated by TODO(LEGAL_ENTITY_NAME), TODO(CR_NUMBER), at TODO(REGISTERED_ADDRESS).',
        ],
        sections: [
          { h: 'What Klaket is',
            p: ['Klaket is a platform where production houses plan work and find crew and cast, and where crew and cast publish what they do, where they are, and when they are free.',
                'Klaket introduces people. It is not an employer, an agency, or a party to any booking you agree through it. Pay, scheduling, conduct on set and anything else between a production and the people it hires are between them.'] },
          { h: 'Your account',
            p: ['You need to be at least 18 to use Klaket. One account belongs to one person or one company. Keep access to your email secure — anyone who can read your inbox can sign in as you, because the code goes there.',
                'What you put on your profile should be true. Claiming credits that are not yours, or a craft you do not work in, wastes the time of people hiring and is grounds for us closing the account.'] },
          { h: 'What you put on Klaket',
            p: ['Your work stays yours. By putting a reel, a photograph or a credit on Klaket you allow us to show it on Klaket for the purpose of running the service, and nothing more. You can remove it.',
                'Do not upload anything you do not have the right to, and do not upload anything unlawful.'] },
          { h: 'Using it properly',
            p: ['Do not scrape the platform, do not use it to send unsolicited marketing, do not try to reach other accounts’ private data, and do not use Klaket to harass anyone. We may close an account that does.'] },
          { h: 'Cost',
            p: ['TODO(FEES — state plainly whether Klaket is free today, and what is chargeable. Do not leave this vague.)'] },
          { h: 'Stopping',
            p: ['You can close your account whenever you want, and we will delete your profile as described in the privacy notice. We may suspend or close an account that breaks these terms, and we will say why unless there is a legal reason not to.'] },
          { h: 'What we do not promise',
            p: ['Klaket is provided as it is. We work to keep it running and accurate, but we do not promise it will be uninterrupted, and we do not vouch for anyone on it — we do not verify every credit, and an introduction is not a recommendation.',
                'We are not liable for losses arising from a booking, an engagement or a dispute between you and anyone you met through Klaket. Nothing here limits liability that the law does not allow us to limit.'] },
          { h: 'Changes',
            p: ['If we change these terms we will update the version and date above, and tell you if the change materially affects you. Continuing to use Klaket after that means you accept the new version.'] },
          { h: 'Law',
            p: ['These terms are governed by the laws of the Kingdom of Saudi Arabia, and disputes go to the competent courts there.'] },
          { h: 'Contact',
            p: ['Questions about these terms: ' + CONTACT + '.'] },
        ],
      },
      ar: {
        title: 'شروط الخدمة',
        updated: 'النسخة ' + VERSION + ' · آخر تحديث ' + UPDATED_AR,
        intro: [
          'هذه الشروط هي الاتفاق بينك وبين كلاكيت عند استخدامك لموقع klaket.ai أو تطبيق كلاكيت. وبإنشائك حسابًا فإنك تقبلها.',
          'تُشغّل كلاكيت من قِبل TODO(LEGAL_ENTITY_NAME)، سجل تجاري TODO(CR_NUMBER)، في TODO(REGISTERED_ADDRESS).',
        ],
        sections: [
          { h: 'ما هي كلاكيت',
            p: ['كلاكيت منصّة تخطّط فيها شركات الإنتاج أعمالها وتجد الطاقم والممثلين، وينشر فيها الطاقم والممثلون ما يعملونه، وأين هم، ومتى يتوفّرون.',
                'كلاكيت تعرّف الناس ببعضهم. وهي ليست جهة توظيف ولا وكالة ولا طرفًا في أي ارتباط تتفقون عليه عبرها. فالأجر والجدولة والسلوك في موقع التصوير وكل ما بين الإنتاج ومن يستعين بهم، هو شأن بينهم.'] },
          { h: 'حسابك',
            p: ['يلزم ألّا يقل عمرك عن ١٨ عامًا لاستخدام كلاكيت. والحساب الواحد لشخص واحد أو شركة واحدة. واحرص على تأمين بريدك — فمن يستطيع قراءة بريدك يستطيع الدخول باسمك، لأن الرمز يصل إليه.',
                'وما تضعه في ملفك ينبغي أن يكون صحيحًا. فادّعاء أعمال ليست لك، أو تخصّص لا تعمل به، يضيّع وقت من يبحث عن فريق، وهو سبب كافٍ لإغلاق الحساب.'] },
          { h: 'ما تضعه على كلاكيت',
            p: ['عملك يبقى لك. وبوضعك عرضًا أو صورة أو عملًا سابقًا على كلاكيت، فإنك تأذن لنا بعرضه على كلاكيت لغرض تشغيل الخدمة، لا أكثر. ويمكنك إزالته.',
                'ولا ترفع ما لا تملك حق رفعه، ولا ترفع ما يخالف النظام.'] },
          { h: 'الاستخدام السليم',
            p: ['لا تسحب بيانات المنصّة آليًا، ولا تستخدمها لإرسال تسويق غير مرغوب، ولا تحاول الوصول إلى البيانات الخاصة بحسابات أخرى، ولا تستخدم كلاكيت للإساءة إلى أحد. وقد نغلق الحساب الذي يفعل ذلك.'] },
          { h: 'التكلفة',
            p: ['TODO(FEES — اذكر بوضوح هل كلاكيت مجانية اليوم، وما الذي يُحتسب عليه مقابل. لا تترك هذا غامضًا.)'] },
          { h: 'الإيقاف',
            p: ['يمكنك إغلاق حسابك متى شئت، وسنحذف ملفك وفق ما ورد في إشعار الخصوصية. وقد نوقف أو نغلق حسابًا يخالف هذه الشروط، وسنبيّن السبب ما لم يمنعنا سبب نظامي.'] },
          { h: 'ما لا نعد به',
            p: ['تُقدَّم كلاكيت كما هي. ونعمل على إبقائها تعمل وصحيحة، لكننا لا نعد بأنها لن تنقطع، ولا نضمن أحدًا عليها — فنحن لا نتحقّق من كل عمل سابق، والتعريف ليس توصية.',
                'ولسنا مسؤولين عن خسائر تنشأ عن ارتباط أو تعاقد أو نزاع بينك وبين من تعرّفت عليه عبر كلاكيت. ولا شيء هنا يحدّ من مسؤولية لا يجيز النظام الحدّ منها.'] },
          { h: 'التغييرات',
            p: ['إذا غيّرنا هذه الشروط سنحدّث النسخة والتاريخ أعلاه، وسنخبرك إن كان التغيير يمسّك جوهريًا. واستمرارك في استخدام كلاكيت بعد ذلك يعني قبولك بالنسخة الجديدة.'] },
          { h: 'النظام الواجب التطبيق',
            p: ['تخضع هذه الشروط لأنظمة المملكة العربية السعودية، وتختص بها المحاكم المختصة فيها.'] },
          { h: 'التواصل',
            p: ['للأسئلة حول هذه الشروط: ' + CONTACT + '.'] },
        ],
      },
    },
  };
})();
