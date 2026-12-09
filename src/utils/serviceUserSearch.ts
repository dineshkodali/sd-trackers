import type { ServiceUserMaster } from '../types/masterData';

const norm = (s?: string | null) => (s || '').toLowerCase().replace(/\s+/g, ' ').trim();

/** Best-first ranking: exact Port Ref, exact SU ref, Port Ref prefix, SU ref prefix, any ref match, then name. */
export function rankServiceUserMatches(users: ServiceUserMaster[], query: string, limit = 8): ServiceUserMaster[] {
  const q = norm(query);
  if (q.length < 2) return [];
  const scored: { u: ServiceUserMaster; score: number }[] = [];
  for (const u of users) {
    const port = norm(u.externalReference);
    const su = norm(u.suReference);
    const name = norm(`${u.firstName} ${u.middleName || ''} ${u.lastName}`);
    let score = 0;
    if (port && port === q) score = 100;
    else if (su && su === q) score = 95;
    else if (port && port.startsWith(q)) score = 80;
    else if (su && su.startsWith(q)) score = 75;
    else if (port && port.includes(q)) score = 60;
    else if (su && su.includes(q)) score = 55;
    else if (name.includes(q)) score = 40;
    // among equals, the shorter (closer) reference first
    if (score > 0) scored.push({ u, score: score - Math.min((port || su || name).length, 50) / 100 });
  }
  return scored
    .sort((a, b) => b.score - a.score || (a.u.lastName || '').localeCompare(b.u.lastName || ''))
    .slice(0, limit)
    .map(s => s.u);
}
