# Farm Manager

An iPhone app for a small vegetable farm: money, crops, tasks and weather. Version 0.2.0, 31 December 2026.

It is made of plain HTML, CSS and JavaScript, so there is nothing to build. The same `www` folder runs in two ways:

1. **Home Screen app:** free, needs no Mac and no Apple Developer account.
2. **App Store or TestFlight app:** the `iphone` folder wraps `www` as a real iPhone app. Needs the paid Apple Developer Program.

## What it does

- **Today:** each bed with its crop's day count, spray warnings, work that is due, and the month's money. "Send list" shares the day's work as text, for example on WhatsApp.
- **Money:** expenses and sales in rupees, weight times rate, commission taken off, cash, UPI or bank, money still to collect or pay, months and farm years (April to March), profit for each crop, and a file for Excel.
- **Crops:** beds with their size in cents, planting and expected first picking, a diary of watering, fertiliser, sprays, weeding and picking, cost and price of 1 kg, yield from 1 cent. A spray with waiting days blocks picking until it is safe, unless the user chooses to save anyway.
- **Tasks:** day, time, person, crop, repeats. Ticking off field work offers to add it to the crop's diary.
- **Weather:** the farm's forecast by hour and by day, with advice on spraying and watering.
- **Settings:** the farm's place, backup file, restore, and joining the entries of two phones.

## Rules worth knowing

- Unpaid sales and unpaid bills are counted in the totals on the day they were entered, and also listed under "Not settled yet".
- Costs not tied to a crop are shown as "Whole farm" and are not shared out between crops.
- "Every 2 days" counts from the day the work was really done. Weekly and monthly tasks keep their weekday or date.
- When two phones are joined, the newest change to an entry wins.
- Dates follow the phone's own time zone.
- Rupees are stored as whole paise and weights as whole grams.

## Your records

Records stay in the app's own storage on the phone and are sent nowhere. An update of the app does not touch them. Records and a backup file made by 0.1.1 are part of the tests, so every later version has to open them. The app keeps working without internet. If the phone is lost or the app icon is deleted, the records go with it, so save the backup file to iCloud Drive. The app reminds you when the last backup is a week old.

## Put it on an iPhone (Home Screen app)

The `www` folder has to be on a website that starts with https. GitHub Pages is free for a public repository. The code is then public. The farm's records are not in it. Each push to main updates the page by itself.

1. Open https://sivan88.github.io/Farm-Software-ios/ in Safari on the iPhone.
2. Tap Share, then **Add to Home Screen**. Keep **Open as Web App** on if it is shown.
3. Start the app from the new icon and tap **Start my farm**. Entries made in Safari itself do not move to the icon.

It cannot sound an alert at a set time. The App Store version can.

## Weather

The forecast comes from [MET Norway](https://api.met.no/) (Locationforecast 2.0, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)). It is free, needs no key, and may be used for any purpose, a farm that sells its produce included. Open-Meteo has more data, but its free service is for non-commercial use only.

- **Sent out:** the farm's place, rounded to 2 decimals (about 1 km), and the phone's internet address, as with any website. The place is set in the app and is not in this code or in backup files. The words of a place search go to OpenStreetMap's Nominatim, only when Find is pressed.
- **How often:** when the app is open, at most every 3 hours and not before the time in the answer's Expires header, as MET Norway asks.
- **Not in the forecast outside the Nordic countries:** the chance of rain, gusts, and official warnings. The app says so and points to the India Meteorological Department.
- **Farm time:** days and hours are India time, wherever the phone is. A place outside India is refused.
- **For an App Store version:** MET Norway wants the app to name itself in the User-Agent header, which needs a native request in the wrapper.

Where the advice comes from:

- **Wind for spraying, 3 to 15 km/h, and Delta T up to 8:** https://agriculture.vic.gov.au/farm-management/chemicals/spraying-agricultural-chemicals/managing-spray-drift . The forecast's wind is for 10 m above the ground and beds get a little less, so up to 20 km/h is shown as "Breezy" and not as "No".
- **Not in high wind, high temperature or rain:** https://agritech.tnau.ac.in/crop_protection/crop_prot_pesticides_safe%20use%20of%20pesticides.html
- **No rain for 6 hours after:** many insecticides need 2 to 6 hours to dry, https://sprayers101.com/rainfastness-pesticide/ . The label comes first. Less than 0.5 mm is not counted, which is this app's own choice.
- **Not within an hour of sunrise or sunset:** still air near the ground, https://grdc.com.au/resources-and-publications/grownotes/technical-manuals/spray-application-manual/preparing-for-spraying/module-10-weather-monitoring-for-spraying-operations/10.8-summary
- **Water loss:** FAO paper 56, Penman-Monteith for a full grass cover, with sunshine estimated from the day's high and low. Rain under a fifth of the loss is not counted: https://www.fao.org/4/x0490e/x0490e0e.htm . A young crop needs less than this.
- **Heat:** tomato above 35°, pepper above 32°: https://www.ontario.ca/page/extreme-temperature-effects-tomato-and-pepper-crops
- **Damp:** onion purple blotch at 21 to 30° and 90% humidity: https://agritech.tnau.ac.in/crop_protection/onion_phdiseases_6.html . The note appears for 8 such hours or more in a day, which is this app's own choice.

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

45 checks cover the rules and the real screens in a pretend browser (jsdom) with pretend phone storage. The "iPhone test" workflow also builds the App Store version, uses it in the iPhone simulator, closes and reopens it, and measures every screen. It also opens the last released version in the simulator's Safari, makes records, updates to the new version with the app's own Update button, and checks that every record is still there (`tools/update-test.sh`). Its pictures are on the branch `iphone-pictures`. **Not tested:** a real iPhone, and the Home Screen version in Safari.

## Releases

Every version is on this repository's Releases page with its own zip, and the main branch shows the newest one. A released version is never changed. For a new one:

1. Change the version in `www/js/core.js`, `www/sw.js` and `package.json` (a check fails if they differ).
2. Add a part `## <version> - <date>` to CHANGELOG.md. It becomes the release notes.
3. Push to main. GitHub runs the checks, tags the version and releases it.

`sh tools/make-tryit.sh <new folder>` makes the try-it page.
