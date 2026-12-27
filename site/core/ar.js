/* The Arabic side of the site, in one file so it can be read and corrected on
   its own rather than hunted for between English lines.

   It mirrors the shape of KLDATA: a key here replaces the same key there when
   the page is in Arabic, and anything missing falls back to the English. That
   fallback is deliberate — a half-translated section reads as English with
   holes in it, not as a broken build — but it also means an untranslated key
   is invisible.

   ---- the words -----------------------------------------------------------
   A crew on a Gulf set says "brief" and "call sheet" out loud, and an earlier
   draft of this file wrote those down as بريف and كول شيت. But that is a crew
   talking, not a platform writing, and a company asking to be trusted with a
   production cannot address it in English spelled in Arabic letters. So the
   terms are Arabic, and they are the same term every time:

     brief        الموجز             call sheet   ورقة النداء
     treatment    المعالجة           location     موقع التصوير
     storyboard   القصة المصوّرة      props        المستلزمات
     deck         عرض تقديمي         frame        الإطار
     concepts     التصوّرات           thread       سلسلة ردود
     stunts       المشاهد الخطرة      rates        الأجور

   Four words stay as they are because they are already Arabic rather than
   loans wearing Arabic letters: السيناريو, المونتاج, الميزانية, and كلاكيت.

   ---- the voice -----------------------------------------------------------
   Two registers, on purpose. Everything the platform says in its own voice —
   headings, steps, features, answers — is standard Arabic, plainly written.
   The cards in the pile are not the platform talking: they are a client at
   23:41 and a director at midnight, and nobody texts at 23:41 in standard
   Arabic. Those keep the spoken register, because the whole point of that
   section is that you recognise the message as one you have had.

   TODO(arabic): this has been through three passes by its author, which can
   catch a wrong word and cannot judge rhythm. It still has not had a native
   read, per rule 6. Nothing here should go in front of a client until it has. */
window.KLAR = {

  /* The audience toggle. "شركة إنتاج" is what a house calls itself on a
     contract, and "طاقم ومواهب" is the pairing the marketplace already uses
     for the two kinds of person it lists: الطاقم behind the camera, المواهب in
     front of it. Not "طاقم وموهبة": the singular reads as one person's talent
     rather than as the people. */
  audience: {
    label:      'من أنت',
    production: 'شركة إنتاج',
    crew:       'طاقم ومواهب',
  },

  hero: {
    slogan: 'من الموجز إلى التسليم، في لقطة واحدة.',
    lede: 'منصة الإنتاج الإعلامي لكل مشروع ولكل فرد في الطاقم. الذكاء الاصطناعي يحمل العمل من الموجز إلى التسليم المعتمد، في رحلة واحدة.',
    primary:   { label: 'أنشئ حسابك' },
    join:      { label: 'أنشئ حسابك' },
    secondary: { label: 'تسجيل الدخول' },
    /* The owner's own wording, and deliberately spoken rather than written:
       the rest of the page is the language a brief is written in, and this
       one line is the page turning round and talking to the reader. */
    scroll:    'ودّك تعرف أكثر؟',
  },

  nav: [
    { label: 'لماذا كلاكيت', caption: 'ما يكلّفه العمل المبعثر' },
    { label: 'كيف يعمل',     caption: 'من الموجز إلى التسليم، لقطة واحدة' },
    { label: 'المزايا',       caption: 'ما يحصل عليه الطاقم يوم التصوير' },
    { label: 'أسئلة',         caption: 'الأسعار والبيانات واللغات والتشغيل' },
    { label: 'المدوّنة',       caption: 'ملاحظات من موقع التصوير' },
  ],

  value: {
    problem: ['الموجز في مجموعة واتساب.', 'والاعتماد ضائع في البريد.'],
    answer:  ['كلاكيت يجمع كل موجز ونسخة', 'واعتماد في مكان واحد.'],
    phases: ['مبعثر', 'في مكان واحد', 'معتمد'],

    mess: {
      problem: ['كل مشروع يبدأ', 'في أربعين مكانًا.'],
      answer:  ['كلاكيت يجمعه في مكان واحد،', 'من الموجز إلى التسليم المعتمد.'],
      /* The app name is the key the pile draws its mark from, so it is not
         translated; who and body are. File names and clock times stay Latin,
         because that is how they appear on the phone the card is imitating.
         These are people talking, so they talk the way people do. */
      channels: [
        { who: 'العميل',              body: 'عجبني. ممكن نشوف ثلاثة تصوّرات ثانية الصبح؟ بنفس الميزانية.' },
        { who: 'منتج الوكالة',        body: 'Re: Re: Fwd: script_v7_FINAL-2. أي نسخة اللي اعتمدها العميل؟' },
        { who: 'مدير التصوير',        body: 'مرتين. مرتبط بتصوير ثاني نفس اليوم.' },
        { who: 'budget_v11.xlsx',     body: 'أجور الطاقم في الورقة الثالثة. انرسلت للطاقم كله بالغلط.' },
        { who: 'على الشاشة',          body: 'صوّرنا 1C ولا لا؟؟' },
        { who: 'العميل',              body: 'ثلاث مرات من يوم ما طلعت المعالجة. وما خلّى رسالة.' },
        { who: 'treatment_draft.pdf', body: 'المطلوب الساعة 09:00. والقصة المصوّرة لين الحين على منديل.' },
        { who: 'ملصوقة على الكلاكيت', body: 'النداء 05:30 مو 06:00' },
        { who: 'المخرج',              body: '0:47 ملاحظات على المونتاج. ولا أحد سمعها.' },
        { who: '#summer-campaign',    body: 'سلسلة فيها 41 ردًا. والقرار ضايع بينها مكان ما.' },
        { who: 'callsheet_FINAL.pdf', body: '14 نسخة. كلها فيها الموقع القديم.' },
      ],
      scraps: [
        'أي نسخة؟', 'ثلاثة تصوّرات ثانية', 'v7-FINAL-2', 'الميزانية +18%',
        'الأجور: لا تنشر', 'النداء 05:30', 'لقطة 1C؟', 'اسأل العميل',
        'معتمد؟', 'مين عنده العرض؟', 'مشهد 4 طار', 'أعد طباعة الأوراق',
        'مدير التصوير مشغول', 'قصة مصوّرة على منديل', 'الحق التوقيع', 'البوابة الشمالية',
      ],
      phases: ['مبعثر', 'في مكان واحد', 'معتمد'],
    },
  },

  agents: {
    title: 'الطاقم كله، في محادثة واحدة.',
    steps: [
      { label: 'وكيل الموجز' },
      { label: 'وكيل التصوّرات' },
      { label: 'العميل يعتمد' },
      { label: 'وكيل السيناريو' },
      { label: 'معالجة المخرج' },
      { label: 'وكيل الميزانية' },
    ],
  },

  journey: {
    title: 'من أول رسالة إلى المونتاج المعتمد.',
    steps: [
      { title: 'يصل الموجز',
        body: 'يرسل العميل عرضًا تقديميًا أو رسالة صوتية أو فقرة مكتوبة، فيحوّلها كلاكيت إلى موجز يضمّ المخرجات والجمهور ونطاق الميزانية، جاهزًا لتصحّحه.' },
      { title: 'التصوّرات والسيناريو والمعالجة',
        body: 'يكتب كلاكيت ثلاثة تصوّرات يختار العميل واحدًا منها عبر رابط، ثم يكتب السيناريو ومعالجة المخرج، ويحفظ كل نسخة.' },
      { title: 'القصة المصوّرة والميزانية',
        body: 'يعود كل مشهد بلقطات مرسومة بأحجامها، وكل شخص ومستلزَم وموقع مفصّل ومسعّر. الأجور مخفية، لا يراها غير المنتجين.' },
      { title: 'الطاقم والمواقع وورقة النداء',
        body: 'احجز الطاقم والمواقع وشاركها، وأرسل ورقة نداء يفتحها أي فرد من هاتفه، وترى من قرأها.' },
      { title: 'يوم التصوير',
        body: 'تُعلَّم قائمة اللقطات لقطةً بلقطة، فيرى الطاقم كله ما أُنجز وما بقي قبل أن يغيب الضوء.' },
      { title: 'تسليم معتمد',
        body: 'يخرج المونتاج عبر رابط، وتستقرّ كل ملاحظة على الإطار الذي تتحدث عنه، وتُحفظ كل نسخة، ويعتمد العميل النسخة التي كانت له.' },
    ],
  },

  features: {
    title: 'ما يحصل عليه الطاقم يوم التصوير.',
    /* The merge is by position, so this list has to stay in the same order as
       the English one, which is the app's own order. */
    items: [
      { title: 'موجز بالذكاء الاصطناعي',
        body: 'عرض تقديمي أو رسالة صوتية أو فقرة واتساب تصير موجزًا مرتّبًا فيه المشاهد والمخرجات ونطاق الميزانية.' },
      { title: 'تفصيل السيناريو',
        body: 'المشاهد والممثلون والمستلزمات والمواقع والمشاهد الخطرة تُسحب من السيناريو موسومة، ومعها عدد الصفحات وتقدير الأيام.' },
      { title: 'قوائم اللقطات',
        body: 'كل لقطة معها الحجم والزاوية والحركة والعدسة، وتتجمّع في إعدادات كاميرا مع تقدير وقت، وتصلك مرسومة قصةً مصوّرة يعلّم عليها الطاقم يوم التصوير.' },
      { title: 'لوح الشرائح',
        body: 'حرّك شريحة فيُعاد حساب الجدول كله: عدد الأيام وأوقات النداء وأيام الممثلين والتكلفة التي تتبعها.' },
      { title: 'ورقة النداء',
        body: 'تُبنى من الجدول، وتصدر بالعربية والإنجليزية، ويستطيع كل فرد في الطاقم أن يراها ويؤكّد أو يعتذر، فتعرف من استلمها فعلًا. وإذا تغيّر اليوم، أعد إرسالها بضغطة.' },
      { title: 'اعتماد العميل',
        body: 'تخرج المعالجة والمونتاج عبر رابط دون أن ينشئ العميل حسابًا. يعتمد أو يطلب تعديلًا، ويوقّع باسمه، وتبقى ملاحظته مع النسخة التي كانت عنها.' },
    ],
  },

  faq: {
    title: 'أسئلة تسألها الطواقم أولًا.',
    items: [
      { q: 'هل يحتاج الطاقم إلى حسابات؟',
        a: 'لا. أوراق النداء والاعتمادات وقوائم اللقطات تُفتح من رابط، على الهاتف، دون تسجيل. الحسابات لمن يبني الخطة، لا لكل من يقرأها.' },
      { q: 'هل يعمل بالعربية؟',
        a: 'المنصة كاملة تعمل بالعربية والإنجليزية، من اليمين إلى اليسار أو العكس، ويقرأها كل فرد باللغة التي اختارها. وأوراق النداء تصدر باللغتين.' },
      { q: 'ماذا يحدث لبياناتنا؟',
        a: 'أعمالكم لكم. البيانات تبقى في المنطقة التي تختارونها، ولا نستخدم منها شيئًا لتدريب أي نموذج، وتستطيعون تصدير أي عمل كملفات تملكونها في أي وقت.' },
      { q: 'كم تكلّف؟',
        a: 'التسعير على العمل لا على المستخدم، فإدخال الطاقم كله لا يكلّف زيادة. أنشئ حسابًا ونسعّرها على الأعمال التي تصوّرونها فعلًا.' },
      { q: 'هل ندخل أعمالنا السابقة؟',
        a: 'نعم. السيناريوهات والجداول وأوراق النداء تدخل كملفات، ويفصّلها كلاكيت بالطريقة نفسها التي يفصّل بها عملًا جديدًا.' },
      { q: 'ماذا يفعل الذكاء الاصطناعي تحديدًا؟',
        a: 'يقرأ السيناريوهات والموجزات، ويكتب التفصيل، ويقترح ترتيب الجدول، ويكتب مسودة قائمة اللقطات. ولا يرسل شيئًا إلى عميل أو طاقم من تلقاء نفسه: كل ما يخرج يعتمده إنسان.' },
    ],
  },

  companies: {
    label: 'الطاقم الذي وراءها عمل في',
    label2: 'الطاقم نفسه، والجهة نفسها من الكاميرا',
  },

  footer: {
    cta: 'شاهدها على عملك أنت.',
    ctaSub: 'أنشئ حسابًا وضع فيه أعمالك الحقيقية. لا بيئة تجريبية، ولا مكالمة مبيعات أولًا.',
    columns: [
      /* Labels only: the merge matches by key and leaves every href alone. */
      { title: 'المنصة', links: [{ label: 'لماذا كلاكيت' }, { label: 'كيف يعمل' }, { label: 'المزايا' }, { label: 'أسئلة' }] },
      { title: 'الشركة', links: [{ label: 'المدوّنة' }, { label: 'للطاقم والمواهب' }] },
      { title: 'حسابك', links: [{ label: 'أنشئ حسابك' }, { label: 'تسجيل الدخول' }] },
    ],
    tag: 'منصة الإنتاج الإعلامي، من الموجز إلى التسليم.',
  },

  /* ------------------------------------------------------- the other side
     The Arabic for /for-crew/. It has to live here and not in data.js for the
     same reason everything else does: ar.js is the Arabic of record, and
     lang.js merges it over KLDATA before core/audience.js promotes the crew
     tree, so this wins on the Arabic page.

     Written the way a crew member talks, not translated from the English
     beside it, per rule 6. The merge is by position, so every list here stays
     in the same order as its English twin, and keys the English owns alone
     (n, unit's number, each feature's key) are left out and kept.

     NEEDS A NATIVE READ before it ships. This is a careful draft, not a
     checked one, and the English it sits beside was written first. */
  /* /signup/. The merge is by position, so the role groups and the options
     stay in the English order; `id`, `appHref` and the crafts' own keys are
     the English file's and are left alone. Crafts ARE translated, because a
     gaffer reading Arabic looks for مسؤول الإضاءة, not for Gaffer.
     NEEDS A NATIVE READ, like the rest of the crew tree. */
  join: {
    steps: ['من أنت', 'أدوارك', 'الأجر والأيام', 'حسابك'],
    stepsProduction: ['من أنت', 'شركتك', 'حسابك'],
    next: 'متابعة',
    back: 'رجوع',
    noRate: 'الأجر عند الطلب',
    sampleRole: 'مسؤول الإضاءة',

    type: {
      title: 'كيف راح تستخدم كلاكيت غالبًا؟',
      body: 'هذا يحدّد صفحتك الأولى وقائمتك وما يوصلك من إشعارات. ما يقفل عليك شيئًا، وتقدر تغيّره بعدين.',
      options: [
        { label: 'طاقم أو ممثل', line: 'أدوّر على شغل.',
          bullets: ['ملف فيه ريلك وأعمالك وأجرك اليومي', 'يلقونك بالحرفة والمدينة والأيام اللي أنت فاضي فيها', 'جوالك وبريدك مخفيان إلى أن تقبل'],
          next: 'التالي: أدوارك، دقيقتان تقريبًا' },
        { label: 'شركة إنتاج', line: 'أحجز طاقمًا وممثلين.',
          bullets: ['ابحث عن الناس بالدور والمدينة وأيام تصويرك', 'طلبات حجز تحمل التكلفة كاملة', 'مكان واحد من الموجز إلى المونتاج المعتمد'],
          next: 'التالي: شركتك، دقيقتان تقريبًا' },
      ],
      note: 'منتج ويصوّر كمان؟ اختر أيًّا منهما. هذه نقطة بداية، لا قفص.',
    },

    roles: {
      title: 'وش تسوي في الموقع؟',
      body: 'اختر كل ما تعمله. الأول هو عنوانك، وهو أول ما يقرأه المنتج.',
      headline: 'العنوان',
      setHeadline: 'اجعله العنوان',
      empty: 'اختر واحدًا على الأقل ليعرف المنتجون عمّا يبحثون.',
      groups: [
        { dept: 'التصوير',          roles: ['مدير تصوير', 'مشغّل كاميرا', 'مساعد تصوير', 'ستيدي كام', 'فني بيانات'] },
        { dept: 'الإضاءة والمعدات', roles: ['مسؤول الإضاءة', 'كبير الفنيين', 'كهربائي'] },
        { dept: 'الإخراج',          roles: ['مخرج', 'مساعد مخرج أول'] },
        { dept: 'الصوت',            roles: ['مسجّل صوت', 'حامل بوم'] },
        { dept: 'الديكور والأزياء', roles: ['مصمم إنتاج', 'أزياء', 'شعر ومكياج'] },
        { dept: 'ما بعد الإنتاج',   roles: ['مونتير', 'مصحّح ألوان'] },
        { dept: 'التمثيل',          roles: ['ممثل', 'ممثل صوتي', 'كومبارس'] },
      ],
    },

    rate: {
      title: 'أجرك، والأيام اللي أنت مشغول فيها.',
      body: 'الشركات تبحث بأيام تصويرها. علّم الأيام اللي أنت مشغول فيها. تبقى لك، ولا أحد يرى السبب.',
      rateLabel: 'الأجر اليومي كـ',
      rateHint: 'مخفي في ملفك إلا إذا اخترت إظهاره. وتقدر تتركه فارغًا.',
      currency: 'ريال',
      busyLegend: 'مشغول',
      freeLegend: 'فاضي',
      busyNote: 'يوم معلَّم مشغولًا',
      busyNotePlural: 'أيام معلَّمة مشغولة',
    },

    ready: {
      title: 'هذا ملفك.',
      body: 'أنشئ الحساب وينشر. كل ما هنا يجي معك، فما فيه شي تكتبه مرتين.',
      cta: 'أنشئ حسابك',
      strength: 'اكتمال الملف',
      previewLabel: 'شكل طلب الحجز حين يصل',
      preview: {
        chip: 'طلب حجز',
        who: 'نجد فيلمز',
        wants: 'يريدك',
        production: 'حملة الصيف · إعلان',
        city: 'الرياض',
        days: '٤ أيام تصوير',
        dates: '١٢ إلى ١٥ مارس',
        free: 'أنت فاضي في الأيام الأربعة كلها',
        clash: 'علّمت يومًا من هذه الأيام مشغولًا',
        offer: 'العرض',
        total: 'الإجمالي',
        accept: 'اقبل',
        decline: 'اعتذر',
        privacy: 'جوالك وبريدك يُشاركان بعد قبولك فقط.',
      },
    },

    stepNames: {
      email: 'البريد', verify: 'تأكيد البريد', type: 'من أنت',
      about: 'عنك', roles: 'أدوارك', rate: 'الأجر والأيام',
      company: 'شركتك',
    },

    email: {
      title: 'أنشئ حسابك في كلاكيت',
      body: 'حساب واحد لكل ما تصوّره. البداية مجانية.',
      label: 'البريد الإلكتروني',
      hint: 'راح نرسل لك رمزًا على بريدك — {n} أرقام، {from}. بدون كلمة مرور الآن.',
      footer: 'عندك حساب في كلاكيت؟',
      login: 'سجّل دخولك',
    },

    verify: {
      title: 'شوف بريدك',
      body: 'أرسلنا رمزًا إلى {email}، {from}. اكتب أرقامه الـ{n} هنا، أو اضغط الزر في الرسالة.',
      label: 'الرمز',
      hint: 'صالح لمدة ١٠ دقائق. تقدر تقفل الصفحة — الرابط في الرسالة يرجّعك.',
      wrong: 'الرمز ما يطابق. راجع آخر رسالة أرسلناها لك.',
      expired: 'انتهت صلاحية الرمز. أرسل لنفسك واحدًا جديدًا.',
      resend: 'أرسله مرة ثانية',
      resendIn: 'أرسله مرة ثانية بعد {s} ثانية',
      sent: 'أُرسل. شوف بريدك.',
      change: 'استخدم بريدًا آخر',
      spam: 'ما وصلك شيء؟ شوف في الرسائل غير المرغوبة أو العروض عن {search}.',
    },

    about: {
      title: 'عنك',
      body: 'اللي تحتاجه ورقة النداء. تقدر تغيّر أيًا منه لاحقًا.',
      confirmed: 'تم تأكيد {email}',
      viaGoogle: 'عبر جوجل',
      name: 'الاسم الكامل',
      nameAr: 'الاسم بالعربية',
      phone: 'الجوال',
      phoneHint: 'ما يُشارَك إلا بعد ما تقبل الحجز.',
      city: 'مقرّك',
      password: 'أنشئ كلمة مرور',
      passwordHint: '٨ أحرف فأكثر. أو تخطّها وادخل برمز يوصلك على بريدك كل مرة.',
    },

    company: {
      title: 'عن شركتك.',
      body: 'هذا هو الاسم الذي يظهر على أوراق النداء وعلى كل ما يفتحه عميل أو فرد من الطاقم.',
      nameEn: 'اسم الشركة',
      nameAr: 'اسم الشركة بالعربية',
      nameArHint: 'اختياري، لكنه ما يراه الطاقم على ورقة النداء.',
      roleLabel: 'دورك',
      roles: [
        { label: 'مالك',           line: 'كل شيء، بما فيه الفوترة والتكلفة.' },
        { label: 'منتج',           line: 'يدير الإنتاجات ويرى التكلفة والهامش.' },
        { label: 'رئيس قسم',       line: 'يعدّل الجدول واللقطات والطاقم. بلا ميزانية.' },
      ],
      cityLabel: 'المدينة',
      /* السؤالان المنقولان من نموذج طلب العرض. */
      volumeLabel: 'عدد الإنتاجات في السنة',
      volumeHint: 'تقريبًا. يحدّد ما نعرضه عليك أولًا، ولا يقفل عليك شيئًا.',
      volumes: [
        { label: 'من ١ إلى ٥' },
        { label: 'من ٦ إلى ١٥' },
        { label: 'من ١٦ إلى ٤٠' },
        { label: 'أكثر من ٤٠' },
      ],
      empty: 'اكتب اسم شركتك ليكون على أوراق ندائك.',
    },

    account: {
      title: 'أنشئ حسابك.',
      bodyTalent: 'كل ما اخترته يجي معك. ولا شيء يصير عامًا إلا إذا قلت أنت.',
      bodyProduction: 'تقدر تدعو بقية فريقك بعد ما تدخل.',
      termsHtml: 'أوافق على <a href="/terms/" target="_blank" rel="noopener">شروط</a> كلاكيت و<a href="/privacy/" target="_blank" rel="noopener">سياسة الخصوصية</a>',
      termsRequired: 'علّم على المربع للمتابعة.',
      messageLabel: 'شيء تحب نعرفه؟',
      messageHint: 'اختياري. موعد نهائي، عرض الأسبوع الجاي، طريقة شغلكم — أي شيء كان بيطلع في المكالمة.',
      phoneProductionHint: 'لتحديثات الحجز فقط.',
      google: 'المتابعة بحساب جوجل',
      or: 'أو',
      name: 'الاسم الكامل',
      email: 'البريد الإلكتروني',
      password: 'كلمة المرور',
      passwordHint: 'ثمانية أحرف على الأقل.',
      cityLabel: 'المدينة',
      phoneLabel: 'الجوال',
      phoneHint: 'خاص. لا يُشارك إلا بعد قبولك حجزًا.',
      cta: 'أنشئ الحساب',
      working: 'جارٍ إنشاء حسابك…',
      confirm: 'افتح بريدك لتأكيد الحساب، ثم سجّل الدخول.',
      terms: 'إنشاء الحساب يعني موافقتك على الشروط وإشعار الخصوصية.',
      haveOne: 'عندك حساب؟',
      signIn: 'سجّل الدخول',
    },
  },

  crew: {
    hero: { primary: { label: 'أنشئ ملفك' }, join: { label: 'أنشئ ملفك' } },

    value: {
      /* The same pile the production page draws, from the other side of it. */
      mess: {
        problem: ['شغلتك الجاية في', 'جوال واحد ثاني.'],
        answer:  ['كلاكيت يحطّك حيث', 'يدوّر الشغل.'],
        channels: [
          { app: 'واتساب',      who: 'منتج قابلته مرة',        body: 'هلا، أنت فاضي يوم ١٤؟ يمكن ٣ أيام. راح أأكد لك.' },
          { app: 'مكالمة فائتة', who: 'رقم غير معروف',          body: 'بلا رسالة. يمكن كانت هي الشغلة.' },
          { app: 'PDF',          who: 'CV_v4_final.pdf',        body: 'أربعة أعمال قديمة. ولا أحد يقدر يتأكد منها.' },
          { app: 'إنستغرام',    who: 'رسالة',                   body: 'شفت ريلك. كم تاخذ على اليوم؟' },
          { app: 'ورقة لاصقة',   who: 'على الثلاجة',            body: 'كلّم أحمد' },
          { app: 'إكسل',        who: 'crew_rates_FINAL.xlsx',   body: 'وصلك بالغلط. الحين تعرف كم يأخذ الكل.' },
          { app: 'رسالة صوتية', who: 'منتج منفّذ',              body: '١:١٢ فيها تواريخ وموقع. وأنت تسوق.' },
          { app: 'جيميل',       who: 'Re: متوفر؟',              body: 'ثالث تذكير. وأنت رديت على الأول.' },
          { app: 'مجموعة',      who: 'طاقم التصوير · ٦١ شخصًا', body: 'شغلة انكتبت الساعة ٢ فجرًا. وانحجزت ٢:٠٥.' },
          { app: 'مكالمة فائتة', who: 'نفس المنتج',             body: 'مرتين. وأنت في موقع ثاني وجوالك مقفل.' },
          { app: 'مطبوعة',      who: 'callsheet_FINAL.pdf',     body: 'انعطتك على البوابة. وفيها وقت النداء القديم.' },
        ],
        scraps: [
          'أنت فاضي؟', 'كم تاخذ؟', 'ارسل ريلك', 'كم يوم بالضبط؟',
          'CV_v4.pdf', 'كلّم أحمد', 'أكّدوا؟', 'لين الحين أنتظر',
          'الأجر: لا تقول', 'ثلاثة أيام ولا خمسة؟', 'منهو مدير التصوير؟', 'اسأل عن وقت النداء',
          'الفاتورة ما انصرفت', 'الريل صار له سنتين', 'أخذوا غيرك', 'البوابة الشمالية',
        ],
        phases: ['مبعثر', 'في مكان واحد', 'محجوز'],
      },
      counters: {
        title: 'ملف واحد، والشغل يجيك.',
        items: [
          { unit: 'ملف',               line: 'حرفتك وريلك وأعمالك والأيام اللي أنت فاضي فيها، في مكان واحد. الملف لك، مو سجلًا عند شركة إنتاج.' },
          { unit: 'أوراق يوم التصوير', line: 'تحجزك الشركة فتلقى نفسك في قائمة الطاقم وفي ورقة النداء. ما فيه شي تعبّيه مرتين.' },
          { unit: 'لغتان',             line: 'ملفك يحمل اسمك بالعربية والإنجليزية، وكل ورقة نداء توصلك باللغة اللي اخترتها.' },
          { unit: 'خطوات',             line: 'ملف، أيام، يلقونك، يطلبونك، الشغلة، ثم العمل الموثّق. هذا كل الطريق، وما فيه غيره.' },
        ],
      },
    },

    /* The chain under the answer: the booking's own life. */
    agents: {
      title: 'خيط واحد، من ملفك إلى عملك.',
      steps: [
        { label: 'ملفك' },
        { label: 'شركة تلقاك' },
        { label: 'يوصل الطلب' },
        { label: 'تقبل أنت' },
        { label: 'في ورقة النداء' },
        { label: 'مقيَّم وموثَّق' },
      ],
    },

    /* Written to the six stations the flythrough draws, like the English. */
    journey: {
      title: 'من ملفك إلى عمل لا يحتاج أحد أن يصدّقك فيه.',
      steps: [
        { title: 'كل ما أنت عليه، في بطاقة واحدة',
          body: 'أعمال في PDF قديم، وريل على رابط، وتواريخ في راسك. تصير ملفًا واحدًا، ويظل جوالك وبريدك مخفيين إلى أن يحجزك أحد.' },
        /* Rewritten with the English: the drawing is now a field being filtered
           rather than three options being chosen between, and the reader is one
           of the field. «ما زلت فيها» is the whole point of the step. */
        { title: 'تبحث شركة، وما زلت فيها',
          body: 'تفلتر بالحرفة والمدينة والأيام اللي تصوّر فيها. أكثر الأسماء تطيح. أنت باقٍ، لأن وجهك يتصدّر بطاقتك وتقييمك وأعمالك الموثّقة هي اللي ترتّبها.' },
        { title: 'العرض، وكم يطلع',
          body: 'الطلب يحمل الدور والأيام والموقع والأجر ووحدته، فالإجمالي مكتوب قبل أن تردّ، لا بعد أن تسأل.' },
        { title: 'توصلك ورقة النداء',
          body: 'وقت ندائك أنت والموقع ومن تتصل به، على رابط بلا حساب. تؤكّد، فيرى الإنتاج أنها وصلتك.' },
        { title: 'اليوم نفسه',
          body: 'تكون في قائمة الطاقم تحت قسمك، وتُعلَّم قائمة اللقطات لقطةً بلقطة، فيرى الجميع ما بقي قبل أن يغيب الضوء.' },
        { title: 'يلتفّ العمل على البكرة',
          body: 'يُسلَّم العمل، وتقيّمك الشركة، ويُكتب في ملفك موثّقًا على كلاكيت. وذاك التقييم هو ما تبحث به الشركة التالية.' },
      ],
    },

    features: {
      title: 'ما تحصل عليه، كمستقل.',
      items: [
        { title: 'ملف واحد، وهو لك',
          body: 'الحرفة والمدينة واللغات والريل والأعمال. عام، أو لشركات الإنتاج فقط، أو مخفي. أنت تختار، وهو لشركات الإنتاج يوم تنضم.' },
        { title: 'شهر يردّ عنك',
          body: 'احجز أيام غيابك، والشغلة اللي تقبلها تحجز أيامها بنفسها. الشركات تبحث بأيام تصويرها، فالجواب موجود قبل أن يسألوا.' },
        { title: 'ورقة النداء في جوالك',
          body: 'وقت ندائك والموقع وأقرب مستشفى ومن تتصل به، على رابط بلا حساب. أكّد أو اعتذر ليعرف الإنتاج أنها وصلتك.' },
        { title: 'العرض، قبل أن تردّ',
          body: 'الأجر ووحدته، باليوم أو مبلغًا مقطوعًا أو بالساعة، يصل مع الطلب. وكلاكيت يقارن الأيام بما بيدك ويريك أي تقاطع.' },
        { title: 'الأيام المحجوزة لك',
          body: 'إذا قبلت صارت أيام التصوير لك في الجدول، ولا يعيدها غير الإنتاج الذي حجزك.' },
        { title: 'وش يسوي اليوم فعلًا',
          body: 'تُعلَّم قائمة اللقطات لقطةً بلقطة، فترى الوحدة كلها ما أُنجز وما بقي قبل أن يغيب الضوء.' },
      ],
    },

    faq: {
      title: 'أسئلة يسألها المستقلون أولًا.',
      items: [
        { q: 'من يرى أجري اليومي؟',
          a: 'لا أحد، إلا إذا أظهرته أنت. أجرك مخفي من البداية، ويظل جوالك وبريدك مخفيين إلى أن يُقبل حجز.' },
        { q: 'أقدر أخلي ملفي خاصًا؟',
          a: 'نعم. عام، أو لشركات الإنتاج فقط، أو مخفي تمامًا. وتبدأ على خيار شركات الإنتاج يوم تنضم، وتغيّره متى شئت.' },
        { q: 'لازم أقبل أي شغلة تُعرض عليّ؟',
          a: 'لا. اقبل أو اعتذر، ولا يتأثر ملفك في الحالتين. وإذا تعارضت الأيام مع شيء أخذته، أراك كلاكيت ما يتعارض بالضبط قبل أن تردّ.' },
        { q: 'من يقدر يقيّمني؟',
          a: 'الشركة التي اشتغلت عندها فعلًا، وبعد تسليم العمل فقط. تقييم واحد لكل عمل. ولا يُحذف، ولك ردّ واحد على أي مراجعة.' },
        { q: 'وش يعني عمل موثّق؟',
          a: 'أن كلاكيت هو من كتبه، لأن الشغلة جرت عليه. وما تضيفه بنفسك يُحفظ ويظهر أنه منك، فلا يحتاج أحد أن يخمّن.' },
        { q: 'يشتغل بالعربية؟',
          a: 'المنصة كلها، بالعربية والإنجليزية، من اليمين أو من اليسار. ملفك يحمل اسمك باللغتين، وورقة النداء توصلك باللغة التي اخترتها.' },
      ],
    },

    footer: {
      cta: 'حطّ اسمك حيث الشغل.',
      ctaSub: 'ملف تلقاك فيه شركات الإنتاج بالحرفة والمدينة والأيام اللي أنت فاضي فيها.',
      /* Labels only, and all three columns, because the English side replaces
         the whole array for the crew page and the merge matches by position. */
      columns: [
        { title: 'المنصة', links: [{ label: 'لماذا كلاكيت' }, { label: 'كيف يعمل' }, { label: 'المزايا' }, { label: 'أسئلة' }] },
        { title: 'الشركة', links: [{ label: 'المدوّنة' }, { label: 'لشركات الإنتاج' }] },
        { title: 'حسابك', links: [{ label: 'أنشئ ملفك' }, { label: 'تسجيل الدخول' }] },
      ],
    },

  },
};
