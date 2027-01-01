# Austin's Day Care Tracker (Dogville on Barbur)

## How it saves
- **App** (this folder): a public repo served by GitHub Pages. Holds no dog data and no readable passwords.
- **Data**: a second, **private** repo. Dogs, moves, tips, photos and videos are committed there.

## Set up (once, by the admin)
1. On GitHub create a **private** repo, e.g. `daycare-data`, and tick "Add a README".
2. GitHub > Settings > Developer settings > Fine-grained tokens > Generate.
   Repository access: **only** `daycare-data`. Permissions: **Contents: Read and write**. Note the expiry date.
3. Create a **public** repo, e.g. `daycare-tracker`, upload everything in this folder except any `PRIVATE-*` file.
   Then Settings > Pages > Deploy from branch `main`, folder `/`.
4. Open `https://<you>.github.io/daycare-tracker/#setup`. Enter the data repo, the token and one login per person,
   then download both files.
5. Upload `users.json` to the app repo. Keep `PRIVATE-logins.txt` off GitHub (print it or put it in a password manager).
6. On each phone: open the site, then "Add to Home Screen".

## Adding or removing people
To add someone, enter just them on the setup page, leave "Keep the existing logins" ticked, and upload the new
`users.json`. The password sheet then lists only the new logins.

When someone leaves, **delete the old token on GitHub and make a new one**, then redo setup for everyone who stays, with "Keep the existing logins" **unticked**.
Removing their line alone is not enough: anyone who has logged in could have kept the token.

## Security
- `users.json` is public. Each entry can be guessed at offline, so use the **random password** button.
- Every site on your `github.io` address shares browser storage; don't host untrusted pages there.

## Limits
- Anyone with a login can change any data. The name on a move comes from the login, and the
  data repo's commit history is the backup.
- Other phones update about every 15 seconds.
- Videos: 25 MB each. Keep the data repo under about 1 GB.
- iPhone `.mov` videos may not play on some Android phones.

## Virtual dog
- Profile > Virtual dog. Rules, breeds and prices are in `pet.js`, the drawing in `dog-art.js`, the games in `pet-games.js` (the puzzle and its level maker in `pet-puzzle.js`).
- Points to spend = work points + what the dog earns - what was spent. Spending never changes the leaderboard.
- Care is saved in batches (about once a minute, or on leaving the page), because every save is a commit and GitHub limits
  how many one token can make per hour.

## Check
    node test.mjs
