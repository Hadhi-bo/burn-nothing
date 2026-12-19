# Optional sync: Google Sheet + Apps Script

The Burn Log app works fully offline with no sync. Sync only copies records between phones through a Google Sheet that your team owns.

## Set up (about 10 minutes)

1. Create a new Google Sheet, for example "Burn Nothing data". Leave it empty. The script creates the `farms`, `burns` and `sands` tabs on first sync.
2. In the sheet choose **Extensions > Apps Script**. Delete the sample code and paste the whole of `apps-script/Code.gs`. Save.
3. Choose a long random secret (at least 24 characters). In Apps Script open **Project Settings > Script Properties > Add script property**. Name: `BURN_TOKEN`. Value: your secret.
4. Click **Deploy > New deployment > Web app**. Execute as: **Me**. Who has access: **Anyone**. Deploy, and approve the permissions when asked.
5. Copy the web app URL (it ends in `/exec`).
6. In the app, as operator, open **More > Settings > Sync**. Paste the URL and the secret, then press **Sync now**.
7. A farmer who wants to see their reports on another phone needs the same URL and secret in their Settings, then enters their farm code.

## What to know

- Records are merged by id; the one with the newer `updatedAt` wins. Deleting a record on one phone does **not** delete it elsewhere (not built).
- Sample data is never sent.
- The shared secret gives access to the whole sheet. This is a prototype shortcut. Share it only with operators. Per-user sign-in is in the full design (`docs/architecture.md`) and is not built.
- "Anyone" access means the URL is reachable by anyone who has it, but every request is rejected without the secret.
- If you change the script, use **Deploy > Manage deployments > Edit > New version**.
- The sheet holds farm codes and burn weights only. The app asks for no personal names or phone numbers.
