# SkillSwap security checklist

Checked 31 December 2026, PortSwigger-style (OWASP) pass.

## Done and tested
- [x] XSS: all user data escaped (`esc()`) before innerHTML; CSP `script-src 'self'` as second layer
- [x] Security headers: CSP, X-Content-Type-Options, X-Frame-Options DENY (clickjacking), Referrer-Policy, Permissions-Policy, COOP
- [x] IDOR: only own profile editable (`PUT /api/profiles/:id` returns 403 for others); only receiver can accept/decline a request; messaging only after accepted swap
- [x] Mass assignment: profile fields whitelisted server-side; rating/swapsDone/id cannot be set by client
- [x] Input validation: length limits on every field, skill/language list caps, status allowlist
- [x] Path traversal: static files confined to `public/`, `../` returns app shell, never server code or db
- [x] Body size limit 100 KB, invalid JSON rejected, writes require `Content-Type: application/json` (415 otherwise)
- [x] Rate limiting: 60 write requests/minute per IP, then 429
- [x] Prototype pollution: `__proto__` in payloads has no effect (whitelisted fields only)
- [x] No SQL database, so no SQL injection surface; search input treated as plain text
- [x] Errors return generic messages, no stack traces or internal paths

## Before public launch (April)
- [ ] Real authentication (email+password with hashed passwords, or Google login) + sessions
- [ ] CSRF tokens once cookie sessions exist
- [ ] HTTPS only (hosting provides), HSTS header
- [ ] Proper database with parameterised queries
- [ ] Report/block users, moderation for messages
- [ ] Email verification and password reset flow
- [ ] Dependency updates if dependencies are added (currently zero dependencies)
