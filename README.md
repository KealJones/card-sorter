# Card sorter

Lay a trading card under a phone camera and this page says what it is, what it sells for, and which pile it goes in. It's the brain for a cardboard sorting machine, and it works by hand without the machine.

- **First pass:** a personal collection by name, full art, foil, energy, trainer, garbage (under $1), $1 to $5, and good stuff ($5 and up, or anything it isn't sure about).
- **Good pile:** the good stuff again, split at $5, $10, $20, $50 and $100, plus future bets and "check me".
- **By energy:** the eight energy types, plus other.

Bins are checked in order and the first match wins, so drag them to set which one gets first pick. Every bin can be renamed and given its own rule: card names, types, kind or price. Up to nine bins each.

Every card scanned in the first pass also goes in a digital collection, with the date and price at each scan, plus what it's worth now. It lives in the browser (IndexedDB), and saves to and loads from a JSON file.

Search for a Pokémon to add it to a bin, then tick which of its evolutions count too. Or type it: `Pikachu+` adds what it evolves into, `Pikachu-` adds what it evolves from, and `Pikachu+-` is the whole family.

## The cardboard machine

Every cardboard piece starts as a rectangle that can be drawn with a pencil and ruler: 18 pieces from 9 patterns, plus a strip of junk card. No glue and no soldering. Sizes are in `cutouts/measurements.md`, and there's a full-size PDF for each piece for anyone who would rather print them.

In simulation, 215 of 216 cards landed flat in the right box, at about 1.5 seconds each. Nobody has built one yet, and feeding one card at a time is untested.

## How it works

`public/core.js` finds the card in the picture, straightens it, boils its picture down to 360 numbers and compares those with every card in the list. It all runs on the phone, so there's no daily limit.

Prices are TCGplayer market prices from [tcgcsv.com](https://tcgcsv.com), saved into the page when the list is built.

## Use it

```sh
npm install
npm run data   # downloads about 28,000 cards and pictures the first time, then rebuilds prices
npm test
npx http-server public   # run it on this computer
```

Every push to main puts `public/` on GitHub Pages (`.github/workflows/pages.yml`). In the repo's settings, set Pages to deploy from GitHub Actions once. The same job runs daily to refresh `prices.json`, which the page's **Update prices** button reads. Rerun `npm run data` to add new cards. Phones only allow the camera on an https page, which Pages is.

`node test/measure.mjs 1000` checks accuracy on pretend photos (turned, tinted, blurred, with glare). `node test/real.mjs <folder>` checks real phone photos: on 200 held-out photos of cards on carpet, many in sleeves ([Edobranchi/pokemon-card-phone-photos](https://huggingface.co/datasets/Edobranchi/pokemon-card-phone-photos)), it got the right name on 199 and the exact card number on 181, gave no answer on 1, and was never confidently wrong.

## Known limits

- It can't tell a reverse holo or a first edition from the plain card. If any version is worth $5 or more, the card goes in good stuff.
- Reprints with the same art can come up as the wrong set.
- English cards only.
- It doesn't talk to the machine's motors yet.
