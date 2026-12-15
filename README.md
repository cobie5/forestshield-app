# ForestShield

Nuxt 3, Pinia, Leaflet, Supabase Auth and Postgres, Groq. The deployment at https://forestshield-butuan.vercel.app/ is the production site. No demo accounts or production credentials are included. The current implementation serves one office.

## Connect a Supabase project

1. Use Node 24 and run `npm ci`. Choose an available Supabase project. A dedicated project is preferable. Sharing an existing project shares its Auth users, provider settings and quotas. Keep email verification enabled and preserve other apps' redirect URLs.
2. Get the project URL and **publishable** key from Supabase Connect. Run the following with the actual project URL, publishable key and verified administrator email. The email receives both administrator and coordinator access. Verify the spelling before running the SQL.

```sh
npm run setup -- https://PROJECT.supabase.co sb_publishable_REPLACE admin@example.org
```

3. Run the generated **install.sql** once in the Supabase SQL Editor as the project owner. The migration template includes placeholders and must be rendered with the setup script first. Keep the generated .env private. The SQL stores a SHA-256 digest of the generated server key. Changing that key requires updating the digest in forestshield.settings. The API uses the caller's Supabase token plus the server-only key to access the private schema. It needs no Supabase service role key.
4. Add the three generated variables to the Vercel project's production environment and redeploy. Keep NUXT_FOREST_KEY sensitive and server-only. NUXT_PUBLIC_SUPABASE_URL and NUXT_PUBLIC_SUPABASE_KEY are public. For local use, run `npm run dev`. Add http://localhost:3000/ and https://forestshield-butuan.vercel.app/ to Supabase Authentication → URL Configuration → Redirect URLs. For a dedicated project, set the Site URL to the production address.
5. Under Google Cloud → Google Auth Platform, configure the consent screen, add test users if appropriate and create a Web application client. Add the site origin https://forestshield-butuan.vercel.app and local origin http://localhost:3000. Use the callback shown under Supabase Authentication → Providers → Google as the authorized redirect URI (normally https://PROJECT.supabase.co/auth/v1/callback). Enable Google there and save the client ID and secret directly in Supabase. Never put the Google secret in frontend code. See https://supabase.com/docs/guides/auth/social-login/auth-google.
6. Sign in with the selected administrator email. If using email signup, open the confirmation link in the same browser. Check Accounts and coverage, assign an officer by verified email, and have that user sign in before assigning work. Each role is bound to an Auth UUID after the first verified login. New users default to reporter. Use Refresh to fetch other users' changes.

## My profile and signup

Run `202612150001_profile_name.sql` once on an existing deployment to enable display name changes. Also apply `202612150002_profile_picture.sql` to enable optional profile photos. New installations include both migrations in the generated setup SQL. Authenticated users may change only their own display name. The account password controls use Supabase Auth.

Email signup asks users to accept the terms and stores the accepted version with the Supabase signup metadata. The app checks eight characters, uppercase and lowercase letters, a number, and a symbol for email signup and password updates. Mirror these rules in the Supabase Email provider settings to enforce them for direct Auth API calls as well.

Password recovery uses the same app redirect URL as email confirmation. Open the reset email in the browser where it was requested. A successful recovery link opens My profile for a new password. Delivery depends on Supabase Auth email settings. The Quick guide opens for a first sign-in or a newly detected role and can be reopened from the menu. Completion is remembered per account and browser.

## Review and field work

Submit a fictional report, open Review queue as administrator or coordinator and select Check with AI. This sends the category, title, description, any category answer and the optional first compressed photo to Qwen 3.8 27B through Groq. Remove personal information first. Coordinates, account details and other photos are not added separately. Set GROQ_API_KEY as a sensitive production variable in Vercel and redeploy. For local development put it in .env. Use a Groq Free Plan account to keep usage within its limits. Each account has separate hourly caps of 30 submissions and 30 AI checks.

Reviewers compare the advisory result with the evidence. They can edit suggested questions, request a correction, decline with a reason or accept for investigation. A failed check leaves the report available for manual review. The office can assign an accepted incident to a field officer, record inspections and follow-ups, then decide the final disposition. Reports do not establish violations.

## Checks

```sh
npm test
npm run build
npm --prefix integration install
npm --prefix integration test
```

The integration test uses local ports 3580 and 3581, a temporary PGlite database, simulated identity and PostgREST transport, and the built Nuxt API. It does not contact Google, Supabase or Groq. After deployment test with separate reporter, officer and admin accounts, confirm Google redirects to the correct site, check private photo visibility, run a real AI review on fictional data and test a correction and visit.

## Pilot limits

The 15 km service circle is illustrative. Update it in Accounts and coverage. Compressed JPEGs are stored in a private Postgres table and retrieved on demand. Use fewer or smaller photos if a request is too large. Reports refresh on demand. Unsubmitted drafts can remain in browser storage, including field photos. Use a trusted device. Before real public intake, establish retention, backup, consent and AI processing policies, and plan pagination and object storage for larger volumes. No browser demo data is imported.
