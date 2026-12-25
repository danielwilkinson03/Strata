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

All the other pieces were written for Strata. The ones for eras before written music was common use instruments and scales meant to suggest the time. They are not reconstructions of real ancient music.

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

## Pictures and models
Every 3D model and ground surface in `packages/app/src/map/models` is made for Strata by the Blender files in `art/blender`. Flags and signs are drawn by the app's own code, and so are the portraits of the rulers, in `packages/app/src/portraits`. They loosely follow well-known statues, coins and paintings, but no picture was copied or traced. What the rulers say was written for Strata and quotes nobody. Nothing was copied or downloaded. Blender itself (GPL) is only a tool here and is not part of the app.

The map is drawn with [Three.js](https://github.com/mrdoob/three.js), MIT licence, copyright 2010-2026 Three.js authors.
