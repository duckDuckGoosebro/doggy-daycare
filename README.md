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
- `boot.js` starts the app. When a phone still holds old files right after an update, it gets them all again and reopens.
- Videos: 25 MB each. Keep the data repo under about 1 GB.
- iPhone `.mov` videos may not play on some Android phones.

## Virtual dog
- Profile > Virtual dog. Rules, breeds and prices are in `pet.js`, the drawing in `dog-art.js`, the games in `pet-games.js` (the puzzle and its level maker in `pet-puzzle.js`).
- Art: the dogs are cut from Austin's own sheets (`dog-sprites.png`) and recolored, reshaped and animated in `dog-art.js`. Items and icons are drawn in `pet-sprites.js`, both on top of `pixel.js`. Places are `room-*.png`, the font is `pixel.woff`.
- Sounds are made in `sound.js`. The note button turns them off and on, per device.
- Dog market (`market.js`): every day care dog can have one owner. Photos, friends, visits and good notes raise the price, high energy lowers it.
  The day care buys back at 90%, one day after purchase at the earliest. People can set a price or trade dogs and points.
- A dog's game sprite (`look`) is set on its profile. Without one it is made from the breed text, also for two breeds ("lab / pit mix").
- A dog's age text (or birthday) is read by `lifeOf` in `market.js`: puppies up to 1 year, full size at 2, gray faces from about 6 to 8 (big dogs sooner). It sets the sprite, the walking pace and the price, and counts up by itself.
- 3D yards (`#yards`, button on the day screen): the world and camera are in `yard3d.js`, what dogs do by energy in `yard-sim.js`, and `yard-worker.js` draws them off the main thread. Built for 30 dogs a yard (`ROOM`); it is shown, not enforced.
- App look: `body.pixel` (end of `pet.css`) is the game look. The menu and "My profile" switch to the old one, saved per device as `look`.
- Mutts: `MUTTS` in `pet.js` lists the named ones (pit mixes, doodles and more). Any two breeds can be mixed (`mutt`), with a litter of 6 to pick from.
- Wheelchair: `look.wheels`, set in the sprite form or by writing "wheelchair" in the breed. It comes off for naps and belly rubs.
- Points to spend = work points + what the dog earns - what was spent. Spending never changes the leaderboard.
- Care is saved in batches (about once a minute, or on leaving the page), because every save is a commit and GitHub limits
  how many one token can make per hour.

## Check
    node test.mjs
