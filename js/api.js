/* MPH data layer: Supabase client, session and membership, AI calls, small query helpers.
   Every query runs as the signed-in user; the database's Row Level Security decides what comes back. */
(function () {
  const cfg = window.MPH_CONFIG;
  const configured = !/PLACEHOLDER/.test(cfg.supabaseUrl + cfg.supabaseKey);
  /* PKCE, not the default implicit flow. An implicit sign-in comes back with the session in the URL *hash*
     (#access_token=...), and this app routes on the hash: the router would try to open a section called
     "access_token" while the client was still reading it, which is the blank screen after a Google sign-in.
     PKCE comes back as ?code= in the query string instead, so the hash stays the router's alone. It is also
     the flow Supabase and OAuth both recommend now; implicit is deprecated. */
  const sb = configured ? window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey, {
    auth: {
      persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce',
      /* Pinned, not derived from the URL — see MPH_CONFIG.authStorageKey. The
         sign-up writes the session under this key and this client reads it. */
      storageKey: cfg.authStorageKey,
    },
  }) : null;
  MPH.sb = sb;

  const api = (MPH.api = { configured });

  /* session: { user, profile, orgs: [{ id, name, role }], org, clientProductions: [ids] } */
  MPH.session = null;

/* ---- the workspaces nobody asked for --------------------------------------
     Until 927f013, onboarding called create_org for every account, "Individual"
     included, naming the workspace after the person. Everyone who signed up as
     a freelancer before that owns a one-person production house called after
     themselves. The fix stopped it happening again; it cannot reach them, so
     they still get the producer dashboard instead of their own page.

     Rather than delete those rows — the owner's call, and not reversible — a
     workspace is treated as a SHELL and ignored when all of:
       - its kind is 'individual', which create_org stamped from the account
         type, so it is what the code recorded and not a guess from a name;
       - the person is its only member;
       - it holds no productions.
     The last two are what make this safe. A workspace with work in it, or with
     somebody else in it, is a real workspace whatever its kind says and is
     never hidden. Nothing is written, so a shell becomes real again the moment
     it gets a production or a second member.

     Costs nothing for an ordinary company account: with no individual-kind org
     there is nothing to check and no query runs. */
  async function markShellOrgs(orgs) {
    orgs.forEach((o) => { o.shell = false; });
    const maybe = orgs.filter((o) => o.kind === 'individual');
    if (!maybe.length) return;
    await Promise.all(maybe.map(async (o) => {
      const [{ count: prods }, { count: members }] = await Promise.all([
        sb.from('productions').select('id', { count: 'exact', head: true }).eq('org_id', o.id),
        sb.from('org_members').select('user_id', { count: 'exact', head: true }).eq('org_id', o.id),
      ]);
      /* A failed count comes back null. Read that as "not a shell": guessing
         wrong this way shows a freelancer the old screen, and guessing wrong
         the other way makes a real workspace disappear. */
      o.shell = prods === 0 && members !== null && members <= 1;
    }));
  }

  api.loadSession = async () => {
    if (!sb) return null;
    const { data: { session } } = await sb.auth.getSession();
    if (!session) { MPH.session = null; return null; }
    const user = session.user;
    const [{ data: profile }, { data: memberships }, { data: clientRows }, mine] = await Promise.all([
      sb.from('profiles').select('*').eq('id', user.id).maybeSingle(),
      sb.from('org_members').select('role, org_id, orgs(id, name, name_ar, city, kind)').eq('user_id', user.id),
      sb.from('production_members').select('production_id').eq('user_id', user.id).eq('role', 'client'),
      /* Whether this person has a talent profile, asked once at sign-in.
         The rail's "My profile" / "Join" label reads MPH.hasTalent, which until
         now only the two views that fetch my_talent ever set — Home and the
         profile page itself. So the label was right on those two screens and
         wrong on every other one: a freelancer with a finished profile reading
         their own public page at /t/<handle> was invited to "Join".
         A null here is the honest answer for somebody who has no profile, and
         for an error too: the rail then says Join, which is where that person
         needs to go anyway. */
      sb.rpc('my_talent').then((r) => (r.error ? null : r.data)).catch(() => null),
    ]);
    MPH.hasTalent = !!mine;
    const orgs = (memberships || []).filter((m) => m.orgs).map((m) => ({ ...m.orgs, role: m.role }));
    await markShellOrgs(orgs);
    /* Prefer a real workspace over a shell when picking the current one, so a
       freelancer who later starts a company lands in the company. */
    const real = orgs.filter((o) => !o.shell);
    const org = real.find((o) => o.id === MPH.state.orgId) || real[0]
      || orgs.find((o) => o.id === MPH.state.orgId) || orgs[0] || null;
    MPH.session = {
      user,
      profile: profile || { id: user.id, email: user.email, full_name: user.email },
      orgs, org,
      role: org?.role || null,
      clientProductions: (clientRows || []).map((r) => r.production_id),
    };
    return MPH.session;
  };

  /* Three questions the router and the onboarding form both ask, answered in one
     place so they cannot disagree about the answer.

     They used to be one condition — `!orgs.length && !clientProductions.length`
     meaning all of "is new", "has nowhere to work" and "should be shown the
     company form". A freelancer is none of those things and all of them at once:
     they have no workspace and never will, which is not a state to be fixed.

     hasWorkspace  — is there a house or a client production behind this account?
     needsWorkspace — should we be asking them to make one? Only a company should;
                      an individual signing up is not founding a production house.
     landing       — which page is this account's front door. */
  api.hasWorkspace = (s) => !!s && !!(s.orgs.some((o) => !o.shell) || s.clientProductions.length);
  api.needsWorkspace = (s) => !!s && !api.hasWorkspace(s) && s.profile.account_type !== 'individual';
  /* Home for everybody now. It used to be 'me' for a freelancer because Home
     was a production house's dashboard and there was nothing on it for them;
     they have their own Home now. */
  api.landing = () => 'home';

  /* Come back to this page, not to the site root: the app can be served from a sub-path (GitHub Pages
     serves it under /mph-platform/), and the hash is dropped on purpose so the router starts clean. */
  api.authRedirect = () => location.origin + location.pathname + location.search.replace(/[?&](code|error|error_description|state)=[^&]*/g, '').replace(/^&/, '?');

  /* The address printed on an export: "klaket.ai".
     Exports leave the building — a shot list goes to a client, a call sheet to the crew — and should carry
     Klaket's own address rather than whatever host the producer happened to be using. It is branding text,
     not a link, so it does NOT follow the current origin the way authRedirect above must: "localhost:5174"
     in a footer, or a github.io address on a document sent to a client, is worse than useless.
     Links the app actually navigates to are untouched by this and still follow the origin they came from. */
  api.publicHost = () => {
    const url = (window.MPH_CONFIG || {}).publicUrl || location.origin;
    try { return new URL(url).host.replace(/^www\./, ''); } catch (e) { return 'klaket.ai'; }
  };

  /* Sign in with a Google account. Returns { error } like the password calls, so the screen handles both the
     same way; on success the browser leaves for Google and comes back to authRedirect() with ?code=. */
  api.signInWithGoogle = () => sb.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: api.authRedirect(),
      // a refresh token from Google, and an account chooser rather than silently reusing one session
      queryParams: { access_type: 'offline', prompt: 'select_account' },
    },
  });

  /* Google hands errors back on the URL (access_denied when someone closes the chooser). Read it once,
     then take it off the URL so a refresh does not show it again. */
  api.takeAuthError = () => {
    const q = new URLSearchParams(location.search);
    const e = q.get('error_description') || q.get('error');
    if (!e) return null;
    ['error', 'error_description', 'error_code', 'state'].forEach((k) => q.delete(k));
    const qs = q.toString();
    history.replaceState(null, '', location.pathname + (qs ? '?' + qs : '') + location.hash);
    return e.replace(/\+/g, ' ');
  };

  api.signIn = (email, password) => sb.auth.signInWithPassword({ email, password });
  /* H3: without emailRedirectTo the confirmation link lands on Supabase's own
     page and the person is told to go and sign in — two sign-ins for one
     sign-up. The link now comes back to the app, already signed in. */
  api.signUp = (email, password, fullName) => sb.auth.signUp({
    email, password,
    options: { data: { full_name: fullName }, emailRedirectTo: new URL('./', location.href).href },
  });
  api.signOut = () => sb.auth.signOut();
  api.resetPassword = (email) => sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname + '#account' });

  /* throw on Supabase errors so views can use try/catch */
  api.must = ({ data, error }) => { if (error) throw new Error(error.message); return data; };

  /* permissions for one production, from the session */
  api.accessFor = (prod) => {
    const s = MPH.session;
    if (!s || !prod) return { role: null, isTeam: false, isClient: false, canEdit: false, canSeeInternal: false };
    const org = s.orgs.find((o) => o.id === prod.org_id);
    const role = org?.role || (s.clientProductions.includes(prod.id) ? 'client' : null);
    return {
      role,
      isTeam: !!org,
      isClient: role === 'client',
      canEdit: ['owner', 'producer', 'hod'].includes(role),
      canSeeInternal: ['owner', 'producer'].includes(role),
    };
  };

  /* AI: POST to the "ai" Edge Function. Resolves with the JSON result or throws Error(message). */
  api.ai = async (action, payload) => {
    const { data, error } = await sb.functions.invoke('ai', { body: { action, ...payload } });
    if (error) {
      // turn gateway errors into something a producer can act on; prefer the function's own message when it sent one
      const status = error.context && error.context.status;
      let msg = {
        504: 'The AI took longer than the server allows for one request. Try again; long scripts are now read in parts.',
        546: 'The AI took longer than the server allows for one request. Try again; long scripts are now read in parts.',
        413: 'This file is too large to send in one go.',
        429: 'The AI is busy right now. Wait a minute and try again.',
        401: 'Your session has expired. Sign in again.',
      }[status] || (error.name === 'FunctionsFetchError' ? 'Couldn’t reach the AI service. Check your connection and try again.' : `The AI service returned an error${status ? ` (${status})` : ''}. Try again.`);
      let code = [504, 546].includes(status) ? 'too_slow' : null;
      try { const body = await error.context.clone().json(); if (body?.error) msg = body.error; if (body?.code) code = body.code; } catch (e) { /* not JSON */ }
      const ex = new Error(msg); ex.status = status; ex.code = code;
      throw ex;
    }
    return data;
  };

  /* call an Edge Function action (integrations, email-intake). Resolves with its JSON or throws Error(message). */
  api.fn = async (name, action, payload) => {
    const { data, error } = await sb.functions.invoke(name, { body: { action, ...payload } });
    if (error) {
      let msg = error.name === 'FunctionsFetchError' ? 'Couldn’t reach the server. Check your connection and try again.' : 'The server returned an error. Try again.';
      try { const body = await error.context.clone().json(); if (body?.error) msg = body.error; } catch (e) { /* not JSON */ }
      throw new Error(msg);
    }
    return data;
  };
  api.integrations = (action, payload) => api.fn('integrations', action, payload);

  /* file upload into the private "scripts" bucket under <production_id>/ */
  api.uploadScript = async (productionId, file) => {
    const safe = file.name.replace(/[^\w.\-]+/g, '_');
    const path = `${productionId}/${Date.now()}_${safe}`;
    api.must(await sb.storage.from('scripts').upload(path, file, { contentType: file.type || 'application/octet-stream' }));
    return path;
  };

  /* media (images and files) in the private "media" bucket.
     scope 'client'   → <pid>/client/<sub>/…   (a client may open it once the row that uses it is shared with them)
     scope 'internal' → <pid>/internal/<sub>/… (team only: receipts, internal documents, location photos) */
  api.uploadMedia = async (productionId, file, scope = 'internal', sub = 'files') => {
    if (!['client', 'internal'].includes(scope)) throw new Error('Unknown media scope');
    const safe = (file.name || 'file').replace(/[^\w.\-]+/g, '_').slice(-80);
    const path = `${productionId}/${scope}/${sub}/${Date.now()}_${Math.random().toString(36).slice(2, 7)}_${safe}`;
    api.must(await sb.storage.from('media').upload(path, file, { contentType: file.type || 'application/octet-stream' }));
    return path;
  };
  const urlCache = new Map();
  /* a signed link valid for an hour, cached for 50 minutes */
  api.mediaUrl = async (path) => {
    if (!path) return null;
    const hit = urlCache.get(path);
    if (hit && hit.until > Date.now()) return hit.url;
    const { data, error } = await sb.storage.from('media').createSignedUrl(path, 3600);
    if (error) return null;
    urlCache.set(path, { url: data.signedUrl, until: Date.now() + 50 * 60 * 1000 });
    return data.signedUrl;
  };
  /* sign many paths in one request: returns { path: url } */
  api.mediaUrls = async (paths) => {
    const need = [...new Set(paths.filter(Boolean))].filter((p) => !(urlCache.get(p)?.until > Date.now()));
    if (need.length) {
      const { data } = await sb.storage.from('media').createSignedUrls(need, 3600);
      (data || []).forEach((d) => { if (d.signedUrl) urlCache.set(d.path, { url: d.signedUrl, until: Date.now() + 50 * 60 * 1000 }); });
    }
    return Object.fromEntries(paths.filter(Boolean).map((p) => [p, urlCache.get(p)?.url || null]));
  };
  api.removeMedia = async (paths) => { const list = [].concat(paths).filter(Boolean); if (list.length) await sb.storage.from('media').remove(list); };

  /* A talent's photo, in its own public bucket.
     Public because a profile photo has to load for somebody with no Klaket account — that is what the
     marketplace is for — so there is no signing step and no expiry to manage. The path starts with the
     profile's id, which is what the storage policy checks before allowing a write. */
  api.uploadTalentPhoto = async (talentId, file) => {
    if (!/^image\//.test(file.type || '')) throw new Error('That needs to be an image.');
    if (file.size > 5 * 1024 * 1024) throw new Error('That image is over 5MB. A smaller one loads faster on set.');
    const ext = (file.name.match(/\.([a-z0-9]+)$/i) || [, 'jpg'])[1].toLowerCase();
    const path = `${talentId}/photo_${Date.now()}.${ext}`;
    api.must(await sb.storage.from('talent-photos').upload(path, file, { contentType: file.type, upsert: true }));
    return path;
  };
  api.talentPhotoUrl = (path) => (path
    ? sb.storage.from('talent-photos').getPublicUrl(path).data.publicUrl
    : null);
  api.removeTalentPhoto = async (path) => { if (path) await sb.storage.from('talent-photos').remove([path]); };

  /* unapplied AI results ("Decide later") kept in ai_pending so they survive a reload.
     kind 'shots' is keyed by scene, kind 'schedule' by production (sceneId null). */
  api.pending = {
    list: async (productionId, kind) => api.must(await sb.from('ai_pending').select('id, scene_id, payload')
      .eq('production_id', productionId).eq('kind', kind).eq('status', 'pending')),
    /* replaces any open result for the same scene/production */
    save: async (productionId, kind, sceneId, payload) => {
      await api.pending.close(productionId, kind, sceneId, 'discarded');
      api.must(await sb.from('ai_pending').insert({ production_id: productionId, kind, scene_id: sceneId || null, payload, created_by: MPH.session?.user?.id || null }));
    },
    close: async (productionId, kind, sceneId, status = 'applied') => {
      let q = sb.from('ai_pending').update({ status, closed_at: new Date().toISOString() })
        .eq('production_id', productionId).eq('kind', kind).eq('status', 'pending');
      q = sceneId ? q.eq('scene_id', sceneId) : q.is('scene_id', null);
      api.must(await q);
    },
  };

  /* realtime-free "next number" helper for versions/sorts */
  api.nextVersion = async (table, productionId, column = 'version') => {
    const { data } = await sb.from(table).select(column).eq('production_id', productionId).order(column, { ascending: false }).limit(1);
    return ((data && data[0] && data[0][column]) || 0) + 1;
  };
})();
