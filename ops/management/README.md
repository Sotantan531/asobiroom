asobiroom OPS API v1
Authorization: Bearer <role token> (never put tokens in URLs or public repositories)
GET /api/tasks : role, permitted kinds, items (with next allowed statuses)
POST /api/tasks : JSON {kind,title,body,priority}; priority: 高 / 通常 / 低
PATCH /api/tasks/{id} : JSON {status,note,expected}; expected = previous updated timestamp; only permitted transitions
GET /api/tasks/{id}/audit : audit records
GET /api/stats : aggregate existing game popularity, read only
Kinds: proposal, development, social, report, adsense, finance, release
Roles: owner (all), muse (proposal/social/report creation), developer (development/adsense/release/report creation)
All roles can read non-finance task records. Finance records owner only.
Only owner can approve proposals and releases. No API automatically launches ChatGPT or posts SNS.

Deployment: standalone Worker with D1 binding DB and secret bindings OWNER_TOKEN, MUSE_TOKEN, DEV_TOKEN. No credentials belong in this repository. Never merge into public site without checking static asset exposure; the Worker is independent.