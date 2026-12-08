// Account snapshot: ids/counts only. Usage: node _snap.cjs <label>
const fs = require('fs');
const { signedIn, STATE_DIR } = require('./live-session.cjs');
(async () => {
  const s = await signedIn({ fresh: process.env.FRESH === '1' });
  const r = await s.page.evaluate(async () => {
    const j = async (u) => { const x = await fetch(u); let b = null; try { b = await x.json(); } catch {} return { st: x.status, b }; };
    const orgs = await j('/api/organizations');
    const admin = await j('/api/admin/check');
    const list = (orgs.b && orgs.b.all) || [];
    const ids = [null, ...(Array.isArray(list) ? list.map((o) => o.id || (o.organization && o.organization.id)) : [])];
    const out = { orgStatus: orgs.st, orgs: (Array.isArray(list) ? list.map((o) => ({ id: o.id || o.organization?.id, name: o.name || o.organization?.name, role: o.user_role, personal: o.is_personal })) : []), isAdmin: admin.b && admin.b.isAdmin, ws: {} };
    for (const id of ids) {
      const q = id ? `organization_id=${id}` : 'organization_id=null';
      const c = await j(`/api/chats?${q}&limit=100`);
      const d = await j(`/api/documents?${q}`);
      const chats = (c.b && (c.b.chats || c.b.data)) || [];
      const docs = (d.b && (d.b.documents || d.b.data)) || [];
      out.ws[id || 'personal'] = { chatsStatus: c.st, chatIds: chats.map((x) => x.id), docsStatus: d.st, docCount: Array.isArray(docs) ? docs.length : null, docTotal: d.b && (d.b.total ?? d.b.count) };
    }
    const f = await j('/api/folders'); out.folders = { st: f.st, ids: ((f.b && (f.b.folders || f.b.data)) || []).map((x) => x.id) };
    return out;
  });
  const file = `${STATE_DIR}/snap-${process.argv[2] || 'x'}.json`;
  fs.writeFileSync(file, JSON.stringify(r, null, 2));
  const summary = { isAdmin: r.isAdmin, orgs: r.orgs.map(o => ({ name: o.name, role: o.user_role, personal: o.is_personal })), ws: Object.fromEntries(Object.entries(r.ws).map(([k, v]) => [k.slice(0, 8), { chats: v.chatIds.length, docs: v.docCount, docTotal: v.docTotal, st: [v.chatsStatus, v.docsStatus] }])), folders: r.folders.ids.length, reused: !!s.reused };
  console.log(JSON.stringify(summary));
  await s.browser.close();
})().catch((e) => { console.error('ERR', String(e).replace(/[\w.+-]+@[\w.-]+/g, '<email>').slice(0, 300)); process.exit(1); });
