# Credits and licences

Where everything in the game that was not written for it comes from. Add a line here in the same pull request that adds an asset. Only use what may be shared in a public repository.

## Music
Every recording in `packages/app/public/audio` is made by `npm run audio` from the scores in `tools/audio`. No recording was copied from anywhere.

These pieces are arrangements of music old enough to be free for anyone to use:

| File | Piece | Composer | Date | Heard in | Source |
| --- | --- | --- | --- | --- | --- |
| `greensleeves` | Greensleeves | Unknown, English | A ballad to the tune was registered in September 1580 | Renaissance | [Wikipedia](https://en.wikipedia.org/wiki/Greensleeves), [transcription consulted](https://folktunefinder.com/tunes/137619) |
| `bach-prelude` | Prelude in C major, BWV 846, from The Well-Tempered Clavier, Book 1 | Johann Sebastian Bach (died 1750) | 1722 | Renaissance | [Wikipedia](https://en.wikipedia.org/wiki/The_Well-Tempered_Clavier) |
| `ode-to-joy` | Theme from the last movement of Symphony No. 9 | Ludwig van Beethoven (died 1827) | 1824 | Industrial | [Wikipedia](https://en.wikipedia.org/wiki/Symphony_No._9_(Beethoven)) |
| `new-world-largo` | Theme from the Largo of Symphony No. 9, "From the New World" | Antonín Dvořák (died 1904) | 1893 | Industrial | [Wikipedia](https://en.wikipedia.org/wiki/Symphony_No._9_(Dvo%C5%99%C3%A1k)) |
| `jupiter-hymn` | Hymn theme from "Jupiter" in The Planets | Gustav Holst (died 1934) | First performed 1918 | Modern | [Wikipedia](https://en.wikipedia.org/wiki/The_Planets) |
| `england-1` to `-4` | Bonny at Morn | Unknown, Northumbrian | Printed in 1882 in Northumbrian Minstrelsy | England | [Wikipedia](https://en.wikipedia.org/wiki/Northumbrian_Minstrelsy), [transcription consulted](https://tunearch.org/wiki/Bonny_at_Morn) |
| `greece-1` to `-4` | The song of Seikilos. The part that answers it is new | Seikilos | 1st or 2nd century | Greece | [Wikipedia](https://en.wikipedia.org/wiki/Seikilos_epitaph) |
| `japan-1` to `-4` | Sakura Sakura | Unknown, Japanese | Edo period, printed in 1888 | Japan | [Wikipedia](https://en.wikipedia.org/wiki/Sakura_Sakura) |
| `china-1` to `-4` | Mo Li Hua (Jasmine Flower) | Unknown, Chinese | Usually dated to the 18th century, printed in Europe in 1804 | China | [Wikipedia](https://en.wikipedia.org/wiki/Mo_Li_Hua) |
| `korea-1` to `-4` | Arirang | Unknown, Korean | A folk song. This version became known through a film of 1926 | Korea | [Wikipedia](https://en.wikipedia.org/wiki/Arirang) |
| `france-1` to `-4` | À la claire fontaine. The middle is new | Unknown, French | Between the 15th and 18th centuries | France | [Wikipedia](https://fr.wikipedia.org/wiki/%C3%80_la_claire_fontaine), [transcription consulted](https://new.folktunefinder.com/tunes/134386) |
| `russia-1` to `-4` | The Birch Tree (Vo pole beryoza stoyala). The middle is new | Unknown, Russian | Older than Tchaikovsky’s Symphony No. 4, which uses it | Russia | [mfiles](https://www.mfiles.co.uk/scores/the-birch-tree.htm) |
| `america-1` to `-4` | Simple Gifts | Joseph Brackett (died 1882) | 1848 | United States | [Wikipedia](https://en.wikipedia.org/wiki/Simple_Gifts) |

All the other pieces were written for Strata, and so were the tunes of the other twelve countries. The ones for eras before written music was common use instruments and scales meant to suggest the time. They are not reconstructions of real ancient music.

## Sound effects
All were made for Strata in `tools/audio/effects.ts`, from the instruments below or from generated noise.

## Instruments
The music is played on the MuseScore_General sound font, version 0.2.1 as packaged by Debian and Ubuntu (`musescore-general-soundfont`). The font itself is not in this repository or the app, only recordings made with it.

- MuseScore_General: MIT licence, copyright 2018-2021 S. Christian Collins. Some samples are public domain or CC0.
- Based on FluidR3Mono: MIT licence, copyright 2014-2017 Michael Cowgill.
- Based on FluidR3 GM: MIT licence, copyright 2000-2002, 2008 Frank Wen.
- [Full licence text](https://sources.debian.org/copyright/license/musescore-general-soundfont/0.2-3)

## Names
The names of rivers, mountain ranges and deserts, and where the real ones lie on the Earth map, are from [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/), which is in the public domain. A few it does not have come from the Wikipedia pages listed beside them in `packages/engine/src/content/names.ts`.

## Generals
The names and stories of the generals are Strata's own words, from the Wikipedia pages listed beside each in `packages/engine/src/content/generals.ts`.

## Lettering
Both are used unchanged, from the [Fontsource](https://fontsource.org) packages, under the [SIL Open Font License 1.1](https://openfontlicense.org). Their licences go along with the app in `packages/app/public/font-licences.txt`.

- Titles: Rokkitt, copyright 2016 The Rokkit Project Authors, [source](https://github.com/googlefonts/RokkittFont)
- Everything else: Libre Franklin, copyright 2020 The Libre Franklin Project Authors, [source](https://github.com/googlefonts/Libre-Franklin)

## Pictures and models
The app icon and the drawings on the main menu were made for Strata.

Every 3D model and ground surface in `packages/app/src/map/models` is made for Strata by the Blender files in `art/blender`. Flags and signs are drawn by the app's own code, and so are the portraits of the rulers, in `packages/app/src/portraits`. They loosely follow well-known statues, coins and paintings, but no picture was copied or traced. What the rulers say was written for Strata and quotes nobody. Nothing was copied or downloaded. Blender itself (GPL) is only a tool here and is not part of the app.

The map is drawn with [Three.js](https://github.com/mrdoob/three.js), MIT licence, copyright 2010-2026 Three.js authors.
