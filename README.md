# Card sorter

Point your phone at a Pokémon card and it tells you what it is, what it's worth, and which pile it goes in. Most of them go in **Garbage**. That's a real bin.

**[Try it on your phone](https://kealjones.com/card-sorter/)**

There's also a plan for a cardboard robot that does the sorting, because nobody wants to flip through 1,000 cards that are mostly worth 8 cents.

![3D model of the cardboard card sorter: a tower with a chute, a phone on top, and nine bins in a half circle](docs/machine.png)

## Where it's at

- **The app works.** It reads real cards from a live phone camera, foils included.
- **The robot is a plan with software.** In a computer simulation, 216 of 216 cards landed flat in the right bin. The program that runs the motors is written too. The phone's half passes tests against a pretend board, and the board's half compiles, but nobody has built the thing yet, so it has never moved a real motor.

Expect about 2 seconds a card. That's a guess until somebody builds one.

## Build the robot

**[Watch it go together in 3D](https://kealjones.com/card-sorter/build.html)**, one step at a time, wiring included.

No 3D printer, no soldering, no glue. It's cardboard, skewers, tape and rubber bands, plus about $24 to $37 of electronics before tax and shipping.

| Get this | What it has |
|---|---|
| **[Shopping list](docs/shopping-list.pdf)** (PDF) | Everything to buy or dig out of a drawer, with checkboxes |
| **[3D build guide](https://kealjones.com/card-sorter/build.html)** | 25 animated steps you can spin and zoom, from folding the tower to plugging in every wire |
| **[Draw it yourself](cutouts/draw-it-yourself.pdf)** (PDF) | Every piece shrunk to fit a page, with every hole, fold and slot measured from its nearest side. All you need is a ruler |
| **[Ruler sizes](cutouts/measurements.md)** | The same numbers as plain text |
| **[Full-size cutouts](cutouts/all-pieces.pdf)** (PDF) | For tracing. Print at 100% and tape the pages together. [One PDF per piece](cutouts) too |

**Try this before you cut anything:** put a rubber band around a bottle cap and roll it across a stack of about 20 junk cards. If it slides off one card at a time, you're good. If it grabs a clump, that's the part that needs fixing first.

### Buy

| Part | How many | Where | About |
|---|---|---|---|
| ESP32 board with a servo shield, already soldered | 1 | [Amazon](https://www.amazon.com/dp/B0H74SJNXP) | $13 |
| SG90 servo, the 360 degree "continuous rotation" kind | 1 | [ProtoSupplies](https://protosupplies.com/product/servo-motor-micro-sg90-360-degree-continuous-rotation/) or [Micro Center](https://www.microcenter.com/product/647076/leo-sales-ltd-plastic-gear-servo-360) | $4 to $14 |
| SG90 servos, the 180 degree kind | 2 | [Amazon 2-packs](https://www.amazon.com/s?k=DIYables+SG90+servo+180+degree+2+pieces) or [AliExpress](https://www.aliexpress.us/item/3256807825623296.html) | $7 to $10 for a 2-pack |

Prices are from December 2026. A plain ESP32 board works too, with a mini breadboard and some jumper wires. If you swap in a different one, make sure its servo pins can put out **5 V**. A lot of the tiny ESP32-C3 ones only do 3.3 V there, and the servos barely move on that.

### Find around the house

- 1 moving box, 18 × 18 × 24 in
- 2 more boxes for it to stand on. Garbage drops into one, so make it a big one
- 7 bamboo skewers, 12 in
- 9 paper clips
- 1 stiff cap or lid, 1½ to 2 in wide, like a milk jug cap. A water bottle cap is too small, and the arm drags on the cards
- Tape
- Rubber bands, including one wide one
- 1 full half-liter water bottle, so the phone doesn't tip it over
- A USB-C cable and a phone charger, 5 V and 2 A or more
- A spare phone

### Wake it up

1. On a computer, open the [robot setup page](https://kealjones.com/card-sorter/robot.html) in Chrome or Edge. It puts the program on the board over USB, gets it on your Wi-Fi, and gives you a code. There's a wiring picture there too.
2. On the phone, open the card sorter, tap **Robot**, and type in the code. That screen also walks through setting up the wheel, the gate and the chute.
3. Follow the last few steps of the 3D guide to aim the chute and the gate, then go to **Scan** and hit **Start sorting**. Tick **Scan only** there if you just want every card read and dropped in one pile.

If it can't read a card after 4 seconds, the card goes in the last box. If that happens 3 times in a row, it stops, because it's probably out of cards.

The phone and the board talk through a free public relay ([HiveMQ](https://www.hivemq.com/mqtt/public-mqtt-broker/)). All that goes over it is stuff like "turn to 90", but anyone with your code could move your robot.

### The cardboard

All 28 pieces fit on the four sides of that one box.

| Piece | Cut | Inches |
|---|---|---|
| Box | 9 | 16 × 3 |
| Box bottom | 8 | 3 × 4 |
| Tower | 1 | 22¾ × 16¼ |
| Foot | 2 | 10¾ × 3 |
| Servo deck | 1 | 7¼ × 3 |
| Swivel | 1 | 7¾ × 2 |
| Chute | 1 | 5¼ × 12¾ |
| Stack tray | 1 | 2½ × 6¾ |
| Phone rail | 1 | 8¼ × 18½ |
| Chute leg | 1 | 4¾ × 6½ |
| Feed arm | 1 | 3½ × 6 |
| Feed arm patch | 1 | 1 × 2½ |

Those are the outside sizes. [Draw it yourself](cutouts/draw-it-yourself.pdf) shows the folds and holes.

![Where every piece goes on the four sides of one moving box](docs/one-box.svg)

### Optional: print the feed arm and wheel

The cardboard feed arm and cap wheel are all you need. If you have a 3D printer, there's a sturdier version of both in [`print`](print): one [3MF with both](print/feed-arm-and-wheel.3mf), or separate files. They take about 28 g of PLA at 0.2 mm layers and need no supports. The printed wheel is about 2⅜ inches across, so keep the stack of cards under 1¼ inches, and tap **Roll less** in the app until one card comes out at a time. Everything else stays the same. Nobody has printed these yet.

- **Wheel:** press any plastic arm from the servo's bag into the star-shaped pocket and put two of the pointed servo screws through its holes. The slits underneath take the screws wherever the holes land. The big middle hole is for the tiny center screw
- **Arm:** the full-spin servo goes in from the flat side, with two pointed screws through its ears. A skewer goes through the long sleeve

## Use the app

Open [kealjones.com/card-sorter](https://kealjones.com/card-sorter/), start the camera, and show it a card. It doesn't need to hold still.

It comes with three setups:

- **First pass:** cards you collect, full art, foil, energy, trainer, $1 to $5, garbage (under $1), good stuff ($5 and up), and **Check me** for anything it isn't sure about
- **Good pile:** the good stuff again, split at $5, $10, $20, $50 and $100
- **By energy:** the eight energy types, plus other

Bins get checked top to bottom and the **first match wins**, so drag them into the order you want. Rename them, change what goes in them, make your own. Up to nine.

To keep a set together, search for it under **From these sets**. If it can't tell which set a card is from, it goes with the likeliest one and tells you to check it.

To send a whole evolution line to a bin, search for a Pokémon and tick the ones you want, or type it. `Wartortle+` adds what it evolves into, `Wartortle-` adds what it came from, and `Wartortle+-` gets the whole family.

You can delete the Check me bin if you need the space, but keep it if you can. Without it, those cards go with the app's best guess, so some piles will have wrong cards in them. Either way, the list puts a ⚠ on every card it wasn't sure about.

Cards from the first pass also go in a digital collection, with the price on the day you scanned them. That lives in your browser and nowhere else, so save it to a file now and then.

## How it works

It all runs on your phone, with no AI model and no account. The only thing it downloads as you scan is official card pictures. It finds the card's four edges, straightens it out, boils the picture down to 360 numbers, and compares those with about 28,000 cards. It only looks at the picture because on a reverse holo everything else is shiny, and the glare hides it.

A lot of cards share a picture, and sometimes one is worth 20 cents and the other is worth $20. When that happens, the app grabs the official picture of each card it could be and plays spot the difference, mostly on the number, set badge and symbol. That's how it can tell a plain Bidoof from one with a Ditto hiding under it.

On 400 [real phone photos](https://huggingface.co/datasets/Edobranchi/pokemon-card-phone-photos) of cards on carpet, lots of them in sleeves, it found a match for 393 and got the exact card on 379 of those.

Prices are TCGplayer market prices from [tcgcsv.com](https://tcgcsv.com), refreshed once a day.

**What it can't do yet**

- Tell a reverse holo or first edition from the plain version. If any version is worth $5 or more, the first pass puts it in Check me
- Tell apart every reprint. Two cards that only differ by a stamp on the picture still look the same to it
- Price graded cards. The prices are for loose ones
- Price cards that aren't in English. It'll often still recognize one by the picture, but it shows the English card's price

## Work on it

```sh
npm install
npm run data             # downloads about 28,000 cards and pictures the first time
npm test
npx http-server public   # run it on this computer
```

The page is plain JavaScript in `public/`, and `public/core.js` is the interesting part. Every push to main goes live on GitHub Pages, and the same job runs daily for fresh prices. Rerun `npm run data` to add new cards.

The robot's program is in `firmware/`. `firmware/build.sh` tests it, builds it with PlatformIO, and copies it to `public/robot/` for the setup page. The phone's half is `public/robot.js`.

`node test/real.mjs <folder>` scores it on real photos and `node test/measure.mjs 1000` on fake ones.

Not affiliated with Nintendo, The Pokémon Company or TCGplayer.
