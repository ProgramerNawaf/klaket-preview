/* The Arabic of the app, keyed by the English it replaces.

   Why a file and not inline ternaries: the screens that were already bilingual (talent, marketplace, cast)
   each did it their own way, with `const ar = MPH.state.lang === 'ar'` and a ternary per string, so the
   Arabic was scattered through the logic, impossible to read as language, and impossible to hand to anyone
   who writes Arabic but not JavaScript. Everything here is one list a translator can read top to bottom.

   How a screen uses it: `t('Confirmed')` for a fixed label, and `T('en', 'ar')` for a sentence that has a
   count or a name in it, where the two languages put the pieces in different places. A missing key is not an
   error, it stays English, which is the right way for this to be incomplete.

   Arabic is written, not translated, the same rule the marketing site runs on (docs/site/SPEC.md): these are
   the words a Saudi crew actually uses on a job. "Call" on a call sheet is النداء, a gaffer is a جافر, and a
   day rate is الأجر اليومي, not the dictionary rendering of "daily wage".

   Keys that are also a database value (department names, a person's kind, a status) are translated for
   DISPLAY ONLY. What is stored stays English, because the schema, the call sheet PDF and the AI breakdown
   all agree on the English spelling. Never translate on the way into the database. */
(function () {
  Object.assign(window.MPH.AR, {

    /* ---------------------------------------------------------------- departments
       The stored value is the English one (crew.js DEPTS). These are only ever shown. */
    'Production': 'الإنتاج', 'Direction': 'الإخراج', 'Camera': 'التصوير', 'Grip & Electric': 'الجريب والكهرباء',
    'Lighting': 'الإضاءة', 'Art': 'الديكور', 'Wardrobe': 'الملابس', 'Hair & Makeup': 'الشعر والمكياج',
    'Sound': 'الصوت', 'Locations': 'المواقع', 'Transport': 'النقل', 'Catering': 'الإعاشة',
    'Post': 'ما بعد الإنتاج', 'Casting': 'اختيار الممثلين', 'Cast': 'الممثلون', 'Extras': 'الكومبارس',
    'Vendors': 'الموردون', 'Client': 'العميل', 'No department': 'بدون قسم',

    /* ------------------------------------------------------------- who someone is */
    'Crew': 'الطاقم', 'Talent': 'المواهب', 'Extra': 'كومبارس', 'Vendor': 'مورد', 'All': 'الكل',
    'Confirmed': 'مؤكد', 'On hold': 'حجز مبدئي', 'Invited': 'مدعو',
    'Person': 'الشخص', 'Role': 'الدور', 'Status': 'الحالة', 'Phone': 'الجوال', 'Call': 'النداء',
    'Day rate': 'الأجر اليومي', 'Days': 'الأيام', 'Total': 'الإجمالي', 'Actions': 'إجراءات',
    'Department': 'قسم', 'Departments': 'أقسام', 'Type': 'النوع', 'Show': 'اعرض',

    /* -------------------------------------------------------------- Crew & Talent */
    'Confirmed people': 'المؤكدون',
    'Not confirmed yet': 'لم يتأكدوا بعد',
    'Crew and talent cost': 'تكلفة الطاقم والمواهب',
    'Internal · day rate × days': 'داخلي · الأجر اليومي × الأيام',
    'Internal': 'داخلي',
    'Internal: owners and producers only': 'داخلي: للمالك والمنتجين فقط',
    'Day rates and cost are internal. Clients never see this module.': 'الأجور والتكلفة داخلية. العميل لا يرى هذه الشاشة أبدًا.',
    'No phone': 'لا يوجد جوال',
    'Klaket profile': 'ملف كلاكيت',
    'Link to a Klaket profile': 'اربطه بملف كلاكيت',
    'Linked to a Klaket profile': 'مرتبط بملف كلاكيت',
    'Edit': 'تعديل',
    'Remove from the job': 'إزالة من العمل',
    'Remove?': 'إزالة؟',
    'Find on Klaket': 'ابحث في كلاكيت',
    'Find crew and cast on Klaket': 'ابحث عن طاقم وممثلين في كلاكيت',
    'Add from breakdown': 'أضف من التفريغ',
    'Add cast from breakdown': 'أضف الممثلين من التفريغ',
    'Paste a list': 'الصق قائمة',
    'Add person': 'أضف شخصًا',
    'No one on this job yet': 'لا أحد على هذا العمل بعد',
    'Add your crew and cast one by one, paste a list straight from a spreadsheet, or pull the cast roles from the AI Breakdown and fill in who plays them.':
      'أضف الطاقم والممثلين واحدًا واحدًا، أو الصق قائمة من ملف إكسل، أو اسحب أدوار الممثلين من التفريغ الذكي واكتب من يؤديها.',
    'Producers and heads of department add the crew and cast here.': 'المنتجون ورؤساء الأقسام يضيفون الطاقم والممثلين هنا.',
    'Search name, role, department, phone': 'ابحث بالاسم أو الدور أو القسم أو الجوال',
    'Search people': 'البحث عن أشخاص',
    'No one matches': 'لا أحد يطابق',
    'Try another filter or search.': 'جرّب فلترًا أو بحثًا آخر.',
    'Clear filters': 'امسح الفلاتر',

    /* person form */
    'Full name': 'الاسم الكامل',
    'Default call time': 'وقت النداء الافتراضي',
    'Phone (WhatsApp)': 'الجوال (واتساب)',
    'Email (optional)': 'البريد الإلكتروني (اختياري)',
    'Day rate (SAR)': 'الأجر اليومي (ريال)',
    'Notes (optional)': 'ملاحظات (اختياري)',
    'e.g. Bader Al-Otaibi': 'مثال: بدر العتيبي',
    'e.g. Gaffer, or the character name': 'مثال: جافر، أو اسم الشخصية',
    'e.g. Camera': 'مثال: التصوير',
    'Agent, dietary needs, guardian for a minor…': 'الوكيل، احتياجات الطعام، ولي أمر للقاصر…',
    'Cancel': 'إلغاء',
    'Close': 'إغلاق',
    'Done': 'تم',
    'Save changes': 'احفظ التعديلات',
    'Add the person’s name.': 'اكتب اسم الشخص.',
    'That email address doesn’t look right.': 'البريد الإلكتروني غير صحيح.',
    'Day rate and days must be zero or more.': 'الأجر اليومي والأيام لازم تكون صفرًا أو أكثر.',

    /* link to a Klaket profile */
    'Find their profile on Klaket': 'ابحث عن ملفه في كلاكيت',
    'This person is linked to a Klaket profile. Ratings and verified credits for this production go to it.':
      'هذا الشخص مرتبط بملف في كلاكيت. التقييمات والأعمال الموثّقة من هذا الإنتاج تذهب إليه.',
    'Unlink': 'فك الارتباط',
    'Search Klaket': 'ابحث في كلاكيت',
    'Name, craft or city': 'الاسم أو المهنة أو المدينة',
    'Searching…': 'جارٍ البحث…',
    'Nobody on Klaket matches that. They may not have a profile yet.': 'لا أحد في كلاكيت يطابق هذا. قد لا يكون له ملف بعد.',
    'Unnamed': 'بدون اسم',
    'New': 'جديد',

    /* cast from the breakdown */
    'Add cast from the breakdown': 'أضف الممثلين من التفريغ',
    'Accepted cast roles that aren’t on the job yet': 'أدوار الممثلين المعتمدة وغير المضافة للعمل بعد',
    'No accepted cast yet': 'لا ممثلين معتمدين بعد',
    'Run the AI Breakdown and accept its cast suggestions. Each character then shows up here, ready for you to add the actor who plays them.':
      'شغّل التفريغ الذكي واعتمد اقتراحاته للممثلين. بعدها تظهر كل شخصية هنا، جاهزة لتكتب من يؤديها.',
    'Open AI Breakdown': 'افتح التفريغ الذكي',
    'Every cast role is on the job': 'كل أدوار الممثلين على العمل',
    'All the accepted cast roles in the breakdown already have someone assigned.': 'كل أدوار الممثلين المعتمدة في التفريغ لها شخص بالفعل.',
    'Type who plays each role, then add them. They join as talent with the character as their role, under Cast. Not cast yet? Type “TBC” and update the name once they’re booked.':
      'اكتب من يؤدي كل دور ثم أضفه. يدخل كموهبة باسم الشخصية كدوره، تحت قسم الممثلين. لم يُختر بعد؟ اكتب «يُحدد لاحقًا» وعدّل الاسم عند الحجز.',
    'Actor’s name': 'اسم الممثل',
    'Phone (optional)': 'الجوال (اختياري)',
    'Add': 'أضف',
    'Add everyone with a name': 'أضف كل من له اسم',
    'Type the actor’s name first (or TBC)': 'اكتب اسم الممثل أولًا (أو «يُحدد لاحقًا»)',

    /* paste a list */
    'Add many people at once, straight from a spreadsheet or a message': 'أضف عدة أشخاص دفعة واحدة، من ملف إكسل أو من رسالة',
    'One person per line: Name, Role, Department, Phone': 'شخص في كل سطر: الاسم، الدور، القسم، الجوال',
    'Commas or tabs both work, so you can paste columns from Excel or Google Sheets. Only the name is required; leave a field empty with two commas.':
      'الفاصلة أو المسافة الجدولية كلاهما يعمل، فتقدر تلصق أعمدة من إكسل أو قوقل شيت. الاسم وحده مطلوب، واترك أي خانة فاضية بفاصلتين.',
    'Add as': 'أضفهم كـ',
    'Anyone in the Cast department is added as talent.': 'أي شخص في قسم الممثلين يُضاف كموهبة.',
    'Paste a list first': 'الصق قائمة أولًا',
    'Nothing selected': 'لم تختر شيئًا',
    'Missing name': 'الاسم ناقص',
    'Already on the job': 'موجود على العمل',
    'Listed twice': 'مكرر',
    'Name': 'الاسم',
    'Adding…': 'جارٍ الإضافة…',
    'Try again': 'حاول مرة أخرى',

    /* ------------------------------------------------------------- Rate your crew */
    'Rate your crew': 'قيّم طاقمك',
    'Rate the crew': 'قيّم الطاقم',
    'Nobody to rate yet': 'لا أحد للتقييم بعد',
    'Rating is per role, because the job is a different job. What you leave is private to Klaket and shown only as an average.':
      'التقييم لكل دور على حدة، فالعمل يختلف. ما تكتبه يبقى خاصًا بكلاكيت ولا يظهر إلا كمعدل.',
    'Rated': 'تم التقييم',
    'Not rated yet': 'لم يُقيَّم بعد',
    'Save rating': 'احفظ التقييم',
    'Thanks, that’s saved.': 'شكرًا، تم الحفظ.',

    /* ------------------------------------------------------ a talent's own profile */
    'My profile': 'ملفي',
    'Your Klaket profile': 'ملفك في كلاكيت',
    'Visible on the marketplace': 'ظاهر في السوق',
    'Hidden from the marketplace': 'مخفي عن السوق',
    'Bookings': 'الحجوزات',
    'Availability': 'التوفّر',
    'Credits': 'الأعمال',
    'Rates': 'الأسعار',
    'Save': 'احفظ',
    'Saved': 'تم الحفظ',
    'English name': 'الاسم بالإنجليزية',
    'Arabic name': 'الاسم بالعربية',
    'English bio': 'نبذة بالإنجليزية',
    'Arabic bio': 'نبذة بالعربية',
    'City': 'المدينة',
    'Years of experience': 'سنوات الخبرة',
    'Travels for work': 'يسافر للعمل',
    'Accept': 'اقبل',
    'Decline': 'ارفض',
    'Accepted': 'مقبول',
    'Declined': 'مرفوض',
    'Pending': 'بانتظار الرد',

    /* ----------------------------------------------------------- the production itself */
    'Sign in': 'تسجيل الدخول',
    'Create account': 'أنشئ حسابًا',
    'Or invite someone to start one': 'أو ادعُ أحدًا ليبدأ واحدًا',
    'New production': 'إنتاج جديد',
    'No productions yet': 'لا إنتاجات بعد',
    'Start your first production and Klaket carries it from the brief to the wrap.': 'ابدأ أول إنتاج وكلاكيت يحمله من الموجز إلى الختام.',
    'Title': 'العنوان',
    'Arabic title (optional)': 'العنوان بالعربي (اختياري)',
    'Client': 'العميل',
    'Agency': 'الوكالة',
    'Format': 'الصيغة',
    'Shoot dates': 'تواريخ التصوير',
    'No client yet': 'لا يوجد عميل بعد',
    'Next up': 'التالي',
    'Nothing waiting on you': 'لا شيء ينتظرك',
    'Shoot day': 'يوم التصوير',
    'days to the shoot': 'يومًا على التصوير',
    'Delivered': 'تم التسليم',
    'In production': 'قيد الإنتاج',
    'Planning': 'التخطيط',
  });
})();
