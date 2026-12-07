// A tiny stand-in for supabase-js, used only by tests/e2e/sync.js.
// The browser side builds each query and sends it to the test server (POST /__db),
// which keeps the tables in memory and is shared by every "phone" in the test.
(function(){
  const uid = () => localStorage.getItem('fake-uid');
  const call = body => fetch('/__db', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({...body, uid: uid()})}).then(r => r.json());
  class Q {
    constructor(table){ this.q = {table, op: 'select', filters: [], cols: '*'}; }
    select(cols){ if(this.q.op === 'select') this.q.cols = cols || '*'; this.q.returning = true; return this; }
    insert(v){ this.q.op = 'insert'; this.q.values = v; return this; }
    upsert(v){ this.q.op = 'upsert'; this.q.values = v; return this; }
    update(v){ this.q.op = 'update'; this.q.values = v; return this; }
    delete(){ this.q.op = 'delete'; return this; }
    eq(c, v){ this.q.filters.push(['eq', c, v]); return this; }
    in(c, v){ this.q.filters.push(['in', c, v]); return this; }
    not(c, op, v){ this.q.filters.push(['notin', c, String(v).replace(/^\(|\)$/g, '').split(',').filter(Boolean).map(x => x.replace(/^"|"$/g, ''))]); return this; }
    order(){ return this; } limit(){ return this; } gte(){ return this; } lte(){ return this; } or(){ return this; } neq(){ return this; } ilike(){ return this; } range(){ return this; }
    single(){ this.q.single = true; return this; }
    maybeSingle(){ this.q.maybe = true; return this; }
    then(ok, fail){ return call(this.q).then(ok, fail); }
  }
  window.supabase = {createClient: () => ({
    from: t => new Q(t),
    rpc: () => Promise.resolve({data: null, error: null}),
    channel: () => ({on(){ return this; }, subscribe(){ return this; }}), removeChannel(){},
    auth: {
      getSession: async () => ({data: {session: uid() ? {user: {id: uid(), email: uid() + '@test'}} : null}}),
      signInWithPassword: async ({email}) => { localStorage.setItem('fake-uid', email.split('@')[0]); await call({table: 'profiles', op: 'ensure'}); return {error: null}; },
      signUp: async ({email}) => { localStorage.setItem('fake-uid', email.split('@')[0]); await call({table: 'profiles', op: 'ensure'}); return {data: {session: {}}, error: null}; },
      signOut: async () => { localStorage.removeItem('fake-uid'); return {error: null}; },
      resend: async () => ({error: null}), resetPasswordForEmail: async () => ({error: null}), updateUser: async () => ({error: null}),
    }})};
})();
