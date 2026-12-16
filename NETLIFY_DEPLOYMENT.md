# Netlify deployment

The site uses `netlify.toml` to stage and publish only the static pages, then route `/api/*` to the Express application in `netlify/functions/api.js`. Backend source files are not included in the published site.

## Required environment variables

Configure these in Netlify under **Site configuration → Environment variables** for both Deploy Previews and Production:

- `MONGODB_URI`: MongoDB connection string for a persistent database.
- `MONGODB_DB`: database name containing KaryaMitra data.
- `CAPTCHA_SECRET`: a private random signing secret of at least 32 characters. Do not commit it or use the development fallback.

Do not set `USE_IN_MEMORY=true` in a Netlify deployment. Production health, verification, registration, and login stay unavailable unless persistent MongoDB storage and `CAPTCHA_SECRET` are configured. This prevents accounts from being written only to a short-lived function instance.

For MongoDB Atlas, configure network access for Netlify Functions using a provider-supported static egress option where available. Do not open database access to all IP addresses unless you understand and accept that exposure.

## Publishing code changes

Editing files in VS Code changes only your local working copy; it does not update the public Netlify URL by itself.

If the Netlify site is connected to this Git repository, commit and push your changes to the branch configured for Production. Netlify will run `npm run build:netlify`, publish `dist`, and deploy the API function. Wait for the Production deploy to finish successfully, then verify the public URL. Changes pushed to other branches may create Deploy Previews instead.

If the site is not connected to Git, publish through the Netlify UI or CLI using the configured build command and publish directory. Environment-variable changes also require a new deploy to take effect.

## Existing accounts

If existing accounts are already in MongoDB, point `MONGODB_URI` and `MONGODB_DB` at that same database so their records and password hashes remain available. If moving to a different MongoDB cluster, back up and migrate the `karyamitrousers` collection before enabling production registration and login. Confirm the source and target database names before migrating; this project cannot recover accounts that existed only in a local in-memory process.

Production does not seed local demo accounts or sample listings. Do not copy real account credentials into source files or deployment logs.

## Preview checks before publishing

After setting the Deploy Preview environment variables, deploy a preview and verify:

1. `GET /api/health` returns HTTP 200 and reports `"database":"connected"`.
2. The login page loads a verification code, and its refresh button returns a new one.
3. Register a disposable test account, then sign in with it.
4. Publish a job, mark it as fulfilled, and publish one service and one community post; confirm the profile counts and history update after reloading.
5. Ask the help assistant a question and confirm it receives a response.

Use a preview database for these checks, not the production account database. Do not publish registration or login until storage is persistent and any existing accounts have been migrated.

The current verification challenge is a lightweight app challenge, not a bot-resistant CAPTCHA provider. For stronger bot protection, add a provider such as Cloudflare Turnstile and verify its token on the server.
