# Card sorter

Lay a trading card under a phone camera and this page says what it is, what it sells for, and which pile it goes in. It's the brain for a cardboard sorting machine, and it works by hand without the machine.

- **First pass:** under $1, $1 to $5, foil, full art, energy, trainer, and good stuff ($5 and up, or anything it isn't sure about).
- **Good pile:** the good stuff again, split at $10, $20, $50 and $100, plus a "check me" pile.

## How it works

`public/core.js` finds the card in the picture, straightens it, boils it down to 528 numbers and compares those with every card in the list. It all runs on the phone, so there's no daily limit and no server.

Prices are TCGplayer market prices from [tcgcsv.com](https://tcgcsv.com), saved into the page when the list is built.

## Use it

```sh
npm install
npm run data   # downloads about 28,000 cards and pictures the first time, then rebuilds prices
npm test
npx serve public
```

Rerun `npm run data` for fresh prices. Phones only allow the camera on an https page, so put `public/` on an https host to use it there.

`node test/measure.mjs 1000` checks accuracy on pretend photos (turned, tinted, blurred, with glare). It hasn't been measured on real ones.

## Known limits

- It can't tell a reverse holo or a first edition from the plain card. If any version is worth $5 or more, the card goes in good stuff.
- Reprints with the same art can come up as the wrong set.
- English cards only.
- It doesn't talk to the machine's motors yet.
