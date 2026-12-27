/* The city list, loaded once and read everywhere a city is shown or chosen.
 *
 * Cities used to be free text, and the marketplace compares them exactly — talent_search filters with
 * `city_code = any (...)` and talent_facet_counts groups by the same value. While it was text, the filter's
 * options were whatever anyone had typed, so the day somebody wrote الرياض instead of Riyadh they became two
 * cities with split counts and a producer ticking one would not see the other.
 *
 * So the server now stores a code and this turns a code into a name in whichever language is on screen.
 * Two rules follow from that and are worth stating because they are easy to undo by accident:
 *
 *   - A code is never shown to anybody. If a code arrives that is not in the list, it is printed as-is
 *     rather than hidden, because that case is somebody's typed city coming back from the Other row.
 *   - The list is fetched once per page load, not per card. It is twenty-one rows that change about never.
 */
(function () {
  const MPH = (window.MPH = window.MPH || {});
  const C = (MPH.cities = {});

  let rows = null;        // [{code, name_en, name_ar, sort, is_other}]
  let inflight = null;

  /* Resolved once and shared. A failed load leaves `rows` null rather than an empty array, so a later call
     retries instead of quietly deciding there are no cities — an empty picker is worse than a slow one. */
  C.load = async function load() {
    if (rows) return rows;
    if (inflight) return inflight;
    inflight = MPH.sb.from('cities').select('code, name_en, name_ar, sort, is_other')
      .order('sort').order('name_en')
      .then(({ data, error }) => {
        inflight = null;
        if (error || !data) return null;
        rows = data;
        return rows;
      });
    return inflight;
  };

  C.all = () => rows || [];
  C.ready = () => !!rows;
  C.otherCode = () => (rows || []).find((c) => c.is_other)?.code || 'other';

  /* The name in the language on screen. Anything unknown is returned untouched: that is either a city typed
     into Other, or a code from a row added to the table after this page loaded. Both should be readable. */
  C.label = function label(value) {
    if (!value) return '';
    const hit = (rows || []).find((c) => c.code === value);
    if (!hit) return value;
    return MPH.state && MPH.state.lang === 'ar' ? hit.name_ar : hit.name_en;
  };

  /* <option> list for a picker. `current` keeps a selection the list does not contain — a code added and
     later removed should not silently reset somebody's profile to blank. */
  C.options = function options(current, placeholder) {
    const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
    const ar = MPH.state && MPH.state.lang === 'ar';
    const list = (rows || []).map((c) => ({ code: c.code, name: ar ? c.name_ar : c.name_en }));
    if (current && !list.some((c) => c.code === current)) list.push({ code: current, name: current });
    return `<option value="">${esc(placeholder || '')}</option>`
      + list.map((c) => `<option value="${esc(c.code)}"${c.code === current ? ' selected' : ''}>${esc(c.name)}</option>`).join('');
  };
})();
