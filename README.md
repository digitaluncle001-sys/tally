# Akosile

Money tracker and book notes in one app. Records are saved on the device first, then backed up automatically to the person's own Google Drive. No database and no build step.

## 1. Deploy on Vercel
Import this repository in Vercel. Leave Framework Preset as "Other" and the build settings empty, then deploy. Note the address, for example `https://your-app.vercel.app`.

## 2. Switch on Google Drive backup (once, about 10 minutes)
In https://console.cloud.google.com:

1. Create a project called Akosile. Under APIs and services, find **Google Drive API** and enable it.
2. Open **Google Auth Platform** and get started. App name Akosile, your email for support and contact, audience **External**.
3. Under **Branding**, set the home page to your Vercel address and the privacy page to `https://your-app.vercel.app/privacy.html`. Add your full Vercel address without https (`your-app.vercel.app`) as an authorised domain. Do not upload a logo, since that starts a review.
4. Under **Data access**, add the scope `https://www.googleapis.com/auth/drive.file`.
5. Under **Audience**, press **Publish app**. If it stays on Testing, Google ends every connection after 7 days.
6. Under **Clients**, create a client of type **Web application**. Add this authorised redirect URI, with your own address: `https://your-app.vercel.app/api/callback`
7. In Vercel, open Settings, then Environment Variables, and add `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` from that client. Redeploy.

Open the app and tap Connect. Never put the secret in this repository.

## 3. Better voice notes (once, about 3 minutes, optional)
Without this, voice notes use the browser's own speech service. With it, they use Whisper on Groq, which is also told the book's title, the author and the person's own list of words.

1. Create a free key at https://console.groq.com/keys. No card is needed.
2. In Vercel, add it as an environment variable called `GROQ_API_KEY`, then redeploy.
3. In Groq, open Settings, then Data Controls, and switch on Zero Data Retention.

Everyone who uses this site shares the free daily limit. If it runs out, the recording is held on screen so it can be tried again.

## Sharing with other people
The setup above is done once, by the owner. Everyone else opens the link, taps Connect and picks their own Google account. Each person's records go to their own Drive, and nobody can see another person's, the owner included.

## How backup works
- It runs a few seconds after each change, when the app opens, and when the internet returns.
- It uses one file in Drive. Akosile can only see files it created.
- Two devices are joined record by record. The newer edit wins.
- Records go straight from the browser to Drive. The server only handles the Google sign-in.
- If `GOOGLE_CLIENT_SECRET` changes, everyone connects again. No records are lost, but a journal password forgotten at that moment can only be reset with the written code, so avoid changing it.

## Files
- To switch a whole section on or off for a person, see `hide` in `app.js`
- `app.js`: everything the app does. New sections go in `TABS` and `VIEWS`
- `style.css`, `index.html`, `privacy.html`: look and pages
- `journal.js`: the private journal. Entries are encrypted in the browser (AES-GCM, key locked with PBKDF2)
- `api/`: Google sign-in, speech, and the journal password reset
- `hanken*`, `rethink*`, `manrope*`: the lettering for Quiet, Market and Night, under the licences in `fonts-LICENSE.txt`
- The three looks are the `data-look` blocks at the top of `style.css`
- `sw.js`: opens the app without internet

Keep the storage key `tally.v1` in `app.js`. It keeps the app's first name on purpose. Changing it hides people's saved records.
