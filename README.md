# Munch Membership — Render edition

This is a standalone membership site, pricing comparison preview, and working one-time invitation service. No customer account or payment is required. The AI chatbot, advanced generation, image limits, and hourly usage enforcement are not connected to the service in this package.

## Deploy once

1. Extract this ZIP, upload its contents into a GitHub repository (include render.yaml, package.json and public/). No secrets should be committed.
2. From CMD in the extracted folder, run:

       node admin.mjs /create-owner-secret

   Save the generated private 64-character owner credential. Never share it or embed it in the public website.
3. In an authorized Render workspace, create a PostgreSQL database or use a persistent PostgreSQL database you already control. Copy its connection URL privately. A Render database in the same region can use its internal URL. A free Render PostgreSQL instance currently expires after 30 days, and free web services can sleep. Permanent single-use status requires a database that remains available. Check the provider's current terms and keep backups; no paid resource is created by this package.
4. In Render, choose New → Blueprint, select the GitHub repository, and supply DATABASE_URL and OWNER_SECRET at the prompt. The included render.yaml uses a free web instance and does not automatically create a paid resource. Alternatively create a Node Web Service manually with build command npm ci --omit=dev and start command npm start, then set the two private environment variables. The application creates its table on first startup. Copy the assigned HTTPS URL from Render.
5. Open the assigned URL and use Pricing in the bottom-right corner. The page and API share the same URL. There is no Cloudflare deployment, config.js, or Pages configuration.

## Generate keys whenever you want

Open CMD in the extracted folder and set the variables with your own values (replace placeholders). You can close CMD afterward; the hosted service does not depend on your PC.

    set "MUNCH_API_URL=https://YOUR-SERVICE.onrender.com"
    set "MUNCH_OWNER_SECRET=YOUR_PRIVATE_64_CHARACTER_SECRET"
    node admin.mjs /generate-key

Successful command output consists only of the new invitation key. Users enter that key in the pricing screen. A transaction-safe conditional UPDATE ensures only the first redemption succeeds, even if two people redeem simultaneously. The server stores hashes rather than plaintext keys. The browser stores a separate membership token.

The private owner credential is the security boundary. There is no public or hidden in-chat generator. Keep it out of the repository, shared logs, chat, and URLs.

## Persistence and limitations

Redeeming a key permanently consumes it as long as the database is preserved. Clearing browser storage deletes the membership token; the used invitation is not restored. A token copied to another browser can be used there. No identity or device tracking is performed. Use a durable database to avoid losing all redemption records. Free service cold starts may make the first request slow.

The feature comparison lists proposed plan benefits, not implemented AI entitlements. This is a standalone membership starter; it does not add code-generation or chatbot capabilities. Tests exercise actual PostgreSQL-compatible SQL locally via PGlite and HTTP requests. A live Render deployment needs your authorized hosting and database configuration.

## Local tests

    npm ci
    npm test

Official references:
- https://render.com/docs/infrastructure-as-code
- https://render.com/docs/configure-environment-variables
- https://render.com/docs/faq
- https://render.com/hosting/postgresql
