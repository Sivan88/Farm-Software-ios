# Farm Manager

An iPhone app for a small vegetable farm: money, crops and tasks. Version 0.1.1, 31 December 2026.

It is made of plain HTML, CSS and JavaScript, so there is nothing to build. The same `www` folder runs in two ways:

1. **Home Screen app:** free, needs no Mac and no Apple Developer account.
2. **App Store or TestFlight app:** the `iphone` folder wraps `www` as a real iPhone app. Needs the paid Apple Developer Program.

## What it does

- **Today:** each bed with its crop's day count, spray warnings, work that is due, and the month's money. "Send list" shares the day's work as text, for example on WhatsApp.
- **Money:** expenses and sales in rupees, weight times rate, commission taken off, cash, UPI or bank, money still to collect or pay, months and farm years (April to March), profit for each crop, and a file for Excel.
- **Crops:** beds with their size in cents, planting and expected first picking, a diary of watering, fertiliser, sprays, weeding and picking, cost and price of 1 kg, yield from 1 cent. A spray with waiting days blocks picking until it is safe, unless the user chooses to save anyway.
- **Tasks:** day, time, person, crop, repeats. Ticking off field work offers to add it to the crop's diary.
- **Settings:** backup file, restore, and joining the entries of two phones.

## Rules worth knowing

- Unpaid sales and unpaid bills are counted in the totals on the day they were entered, and also listed under "Not settled yet".
- Costs not tied to a crop are shown as "Whole farm" and are not shared out between crops.
- "Every 2 days" counts from the day the work was really done. Weekly and monthly tasks keep their weekday or date.
- When two phones are joined, the newest change to an entry wins.
- Dates follow the phone's own time zone.
- Rupees are stored as whole paise and weights as whole grams.

## Your records

Records stay in the app's own storage on the phone and are sent nowhere. The app keeps working without internet. If the phone is lost or the app icon is deleted, the records go with it, so save the backup file to iCloud Drive. The app reminds you when the last backup is a week old.

## Put it on an iPhone (Home Screen app)

The `www` folder has to be on a website that starts with https. GitHub Pages is free for a public repository. The code is then public. The farm's records are not in it. Once the repository is public, set **Settings > Pages > Source** to **GitHub Actions**, and each release then updates the page by itself.

1. Open the address in Safari on the iPhone.
2. Tap Share, then **Add to Home Screen**. Keep **Open as Web App** on if it is shown.
3. Start the app from the new icon and tap **Start my farm**. Entries made in Safari itself do not move to the icon.

It cannot sound an alert at a set time. The App Store version can.

## Later: TestFlight or App Store

Needs the Apple Developer Program (99 USD a year when checked on 31 December 2026). A GitHub Mac can do the building, so no Mac has to be bought. The "iPhone test" workflow builds the app and uses it in the iPhone simulator, without an Apple account. Signing and uploading still have to be added once there is an account. The app id in `iphone/capacitor.config.json` is a placeholder to change before the first upload.

    cd iphone
    npm install
    npm run project

Records do not move from the Home Screen app to the App Store app by themselves: save a backup in one and open it in the other.

## Crop days

The first picking day and suggested tasks come from Tamil Nadu Agricultural University pages, and every date can be changed:

- Tomato, picking from day 60, stakes on day 30; chilli, picking from day 70; ladies finger, picking from day 45: https://agritech.tnau.ac.in/horticulture/PRECISION_FARMING_TECHNOLOGIES_new.pdf
- Chilli top-dressing on days 30, 60 and 90: https://agritech.tnau.ac.in/horticulture/horti_vegetables_chilli_Manuring.html
- Ladies finger hand weeding on day 30: https://agritech.tnau.ac.in/horticulture/horti_vegetables_bhendi_Fertigation.html
- Small onion, top-dressing on day 30, harvest from day 70 to 90, watering stopped 10 days before: https://agritech.tnau.ac.in/horticulture/horti_vegetables_small%20onion.html

## Tests

    npm install
    npm test

26 checks cover the rules and the real screens in a pretend browser (jsdom) with pretend phone storage. The "iPhone test" workflow also builds the App Store version, uses it in the iPhone simulator, closes and reopens it, and measures every screen. Its pictures are on the branch `iphone-pictures`. **Not tested:** a real iPhone, and the Home Screen version in Safari.

## Releases

Every version is on this repository's Releases page with its own zip, and the main branch shows the newest one. A released version is never changed. For a new one:

1. Change the version in `www/js/core.js`, `www/sw.js` and `package.json` (a check fails if they differ).
2. Add a part `## <version> - <date>` to CHANGELOG.md. It becomes the release notes.
3. Push to main. GitHub runs the checks, tags the version and releases it.

`sh tools/make-tryit.sh <new folder>` makes the try-it page.
