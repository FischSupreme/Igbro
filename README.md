# Munch AI — all-in-one study edition

This is one hosted, sunset-themed web application containing a study chat, saved browser conversations, pricing dialog, single-use invitation keys, and PostgreSQL-backed membership and usage enforcement.

**Scope:** This edition uses a built-in, structured coding tutor (HTML, Python, JavaScript and Python debugging lessons). It does not call Gemini or any external language model. Advanced Thinking adds a worked reasoning/test checklist; Longer Code selects extended examples. Uploaded images are accepted and counted, but are not interpreted. Nothing is executed on the server. No payments or accounts.

## Upgrade your existing Render deployment

1. Extract the ZIP. Open the extracted files. In the same GitHub repository and branch connected to your existing Render service, replace the previous project files with the new files, including the `public` folder. Keep `package.json`, `package-lock.json`, `server.mjs`, `coach.mjs`, `schema.sql`, `render.yaml` and `public/index.html` at the repository root.
2. Commit changes. Do not upload secrets or .env files.
3. In the existing Render web service, check Environment: `DATABASE_URL` and `OWNER_SECRET` should still be present. Reuse both; you do not need a new service or database. If the database no longer exists, create one and use its internal database URL.
4. In Settings, confirm build command `npm ci --omit=dev` and start command `npm start`. The web service health path is `/health`.
5. Under Deploys, use Manual Deploy → Deploy latest commit (or wait for automatic deploy). Open your existing web service URL after deployment succeeds. Do not open index.html directly or enable GitHub Pages.
6. The default page is the study chat. Click Pricing in the bottom-right.

Unused invitations from the earlier membership backend remain usable. Previously redeemed invitations stay spent. Previous memberships used local-storage tokens rather than the new HttpOnly cookie; issue replacement invitations for previously activated browsers. No old data is deleted.

## Generate and redeem a key

Open **Owner command** in the sidebar. In its private input, type:

    /munch-owner-issue-pro-REPLACE_WITH_YOUR_OWNER_SECRET

Replace the placeholder with the 64-character lowercase hexadecimal OWNER_SECRET from Render. Do not share it or put it into chat or GitHub. The private form sends the secret over HTTPS to the backend, does not store it in browser history or conversation logs, and returns only the key on success. Copy only the MUNCH-... key and send it to your friend.

Your friend opens Pricing, pastes their invitation, and clicks Activate. The database atomically consumes the invitation. Pro remains on that browser profile while the secure cookie exists. A different browser, incognito session, or cleared cookie starts free. Browser credentials can be deliberately copied, so this is not a person-level guarantee.

## Enforced plan limits

| | Free | Pro |
|---|---:|---:|
| Images per request | 3 | 5 |
| Prompt characters | 2,000 | 12,000 |
| Reasoning/test checklist | No | Yes |
| Extended code examples | No | Yes |
| Active minutes/day | 120 | 300 |

The backend reads the membership from a hashed browser cookie, not the plan badge or client flags. It checks options, prompt length, attachment count, and usage budget on each chat request. Images must be supplied as PNG/JPEG/WebP data URLs capped at 2 MB each; they are not persisted or analyzed.

Usage is measured in one-minute server-clock intervals when sending a chat or using a visible conversation with recent interaction. Multiple tabs share the same browser's meter. Resets at midnight UTC. This is approximate active use, not billable compute time; clearing cookies or using another browser can create a new Free identity. It cannot enforce per-person limits without accounts.

To run tests locally, install Node 24, run `npm ci`, then `npm test`. The test uses a local in-memory PostgreSQL engine (PGlite) and does not need your real database or secret.

The included Render blueprint declares the existing free service name. Render hosting and database terms can change. Check your dashboard for actual service/database availability.
