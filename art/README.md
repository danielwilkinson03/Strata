# Making models for the map

The map is a 3D scene. Every model on it is made in Blender by the Python files in `art/blender`, so any of
them can be changed and made again. Nobody edits a `.glb` file by hand.

## Set up (once for each machine)
Blender comes from PyPI, so no installer is needed. It wants Python 3.13.
```
pip install uv
uv venv --python 3.13 /opt/blender
uv pip install --python /opt/blender/bin/python bpy==5.3.1 pillow
```

## Make and look
```
/opt/blender/bin/python art/blender/build.py units_ancient.units/warrior     # one model
/opt/blender/bin/python art/blender/build.py city_mediterranean              # a whole set
```
Each model is saved to `packages/app/src/map/models/<name>.glb`, and a picture of it to `shots/models/<name>.png`.
**Open the picture and look at it.** Fix what looks wrong before going on.

`/opt/blender/bin/python art/blender/backs.py <files.glb>` finds surfaces facing the wrong way. The map leaves
them out, so they show as holes, but the picture hides them. Keep it under 1%.

Then look at it in the game: `cd packages/app && npx vite`, and open `/gallery.html?turn=90&all&zoom=1.7`.
- `unit=tank` shows that unit in every movement (`clip=walk`, `attack` or `die`), `sampler` puts every
  improvement round the city, and `props=wonders/colosseum,natural/uluru` stands models on nearby tiles.
- `unit=archer&civ=japan` shows it in that country's dress.
- `style=desert&era=5&size=14` shows a city in that style, era and size. `wonders=petra,colosseum` puts wonders
  in it, and `walls` surrounds it.
- `woe=eruption` warns of a disaster near the city (any kind in `content/disasters.ts`), `play()` in the browser's
  console lets it strike, and `woe=flood&after` shows what it leaves.
- `wonders=petra&film=petra` films that wonder being built. The film comes four times as close as a player can, and shows
  walls from the inside while they rise.
- `role=mining` shows the city as a small town with that job.
- `districts=0` puts every district round the city as in the first eras, 4 as in the age of steam and 6 as in
  modern times. Add `ruins` to wreck half of them.
- `roads=1` leads roads out of the city, `roads=2` railways and `roads=3` both. Add `rivers` to see the bridges.
- `hour=0` shows midnight (0.5 is noon), `year=0` midwinter in the north, `wind=300` other clouds, and `clear` no weather.

A model is used as soon as its file exists. Nothing else has to be registered. Until then the map shows the
closest thing it has.

## Names
| What | File name | Units |
|---|---|---|
| Units | `units/<unit id>` | metres |
| The same unit in the dress of one part of the world | `units/<dress>/<unit id>` | metres |
| Boat for land units at sea | `units/embarked` | metres |
| City buildings | `cities/<style>/house-a`, `house-b`, `house-c`, `grand` | tile units |
| Later buildings, every country | `cities/industrial/{factory,terrace}`, `cities/modern/{block-a,block-b,tower-a,tower-b}`, `cities/future/{tower-a,tower-b}` | tile units |
| Improvements | `improvements/<id>`, also `building-site`, `raider-camp`, `ruins`, `bridge`, `rail-bridge`, `trenches`, `park-lodge`, `park-lookout` and `park-sign` | tile units |
| City districts, in the look of three ages | `districts/{old,steam,new}/<district id>` | tile units |
| Wonders | `wonders/<wonder id>` | tile units |
| Natural wonders | `natural/<id>` | tile units |
| Every volcano that is not a wonder | `natural/volcano` | tile units |
| Trees and stones | `nature/<name>` | tile units |
| Things only a wonder's film shows | `film/<name>` | tile units |

City styles are `mediterranean`, `desert`, `east-asian`, `south-asian`, `mesoamerican` and `northern`.
`scenery.ts` says which country uses which.

Soldiers wear one of the dresses `near-eastern`, `african`, `south-asian`, `east-asian`, `mesoamerican` or `northern`, and
`formation.ts` says which country wears which. Greece, Rome and Brazil use the shared models in `units/`, and so does
anything without a model of its own dress, such as tanks, ships and soldiers of the future.

## Sizes
- Everything stands on z = 0, is centred on x = 0, y = 0 and **faces -Y**, which is towards the player.
  The game turns improvements and camps by up to 60 degrees either way.
- In **metres**, a person is 1.85 tall. A whole unit, with all its figures, has to fit in a circle 6 metres
  across, so big things are made smaller than life: a tank about 4 long, a ship 5 to 6, an aircraft 4.5 to 5.5.
- In **tile units**, a tile measures 10 from its middle to a corner. A house is about 2.4 wide and 2 to 3.2 high.
  A wonder fits in 5.5 by 5.5 (the game shrinks it a little, to fit inside town walls) and is at most 9 high, because it stands among houses. A natural wonder may fill
  its tile (radius 8) and be up to 11 high. An improvement stays within a radius of 7.5.
- Let anything that stands on land reach 0.3 below z = 0, so that uneven ground leaves no gap.
- Ships float with their waterline at z = 0. Aircraft are made at z = 0 with `info={"lift": 7}`.

## Limits, so that it runs smoothly on a Pixel 9 Pro
The whole scene has to stay under 1.5 million triangles and 90 draw calls in a frame, shadows included.
Always pass `limit=` to `save`, which removes the triangles that matter least.

| Model | Triangles | Picture size | File |
|---|---|---|---|
| Soldier (3 or 4 in a unit) | 3,600 | 512 | 450 KB |
| Horse and rider, gun and crew (1 to 3 in a unit) | 6,000 | 512 | 600 KB |
| Vehicle, ship or aircraft (1 or 2 in a unit) | 8,000 | 1024 | 800 KB |
| House | 500 | 256 | 80 KB |
| Main city building | 2,600 | 512 | 250 KB |
| Wonder or natural wonder | 5,000 | 1024 | 700 KB |
| Improvement | 1,500 | 512 | 250 KB |
| City district | 2,600 | 512 | 250 KB |
| Tree or stone | 420 | 256 | 60 KB |

The map draws only the outside of a surface, though Blender's preview shows both sides: give flat parts some thickness.
One model has one material and at most 32 bones. No see-through parts: glass is a dark shiny surface.

## Look
- Rich, slightly enlarged and easy to read from above: chunky weapons, thick columns, bold roof shapes. The
  phone shows a soldier about 40 pixels tall, so the outline matters more than small detail.
- Natural, a little muted colours. Leave the strongest colours to the countries.
- **Country colours**: use `M.main_cloth()`, `M.main_paint()`, `M.trim_cloth()` and `M.trim_paint()`. The game
  dyes them. Every unit shows its main colour on 25 to 40 % of what is seen from above, and the trim colour
  somewhere. City buildings and districts use a little, on banners and awnings. Wonders use none.
- Base everything on the real thing. For wonders, landmarks and named weapons, put a link to the source you
  worked from in a comment above the function.
- Do not copy models, pictures or designs from another game, and add no downloaded models or pictures.

## Movement
Units need four clips, which `save` takes as name to (seconds, pose function):
- `idle` and `walk` loop, so the last pose equals the first. `attack` ends as it began. `die` stays as it ends.
- Lengths: idle 2 to 3 seconds, walk 0.8 to 1.1, attack 0.9 to 1.3 (1.5 for siege engines), die 1.2 to 1.5.
- `info={"count": 4, "hit": 0.42, "space": 1.25}`: figures in the unit, how far into the attack the blow or shot
  lands, and metres between figures.
- People use `people.py` (`body`, clothes, `keyed`, `wave`, `march`, `fall`). `warrior` is the example.
- A unit has the same movements in every dress: `dress_*.py` calls the `..._moves` functions of the shared unit.
  `dress_common.py` has the clothes, armour, hats, shields and weapons. Its `strap`, `cloak` and `over` lie on what is
  already worn, so make them after the clothes. Look at every soldier from behind too.
- The unit that only one country has is made in `own_*.py`, and saved under its own name in `units/`. What flies from
  a unit that strikes from a distance is chosen in `packages/app/src/map/shots.ts`.
- Elephants and their riders use `elephant.py`, which takes the poses and gaits of `horse.py`.
- Anything else has its own skeleton: `{bone: (parent or None, head, tail)}`, and a pose function that takes
  0 to 1 and returns `{bone: 4x4 matrix}` in model space for each bone that moves. Give each part its `bones`.
- Buildings and nature have no clips.

## Working at the same time as others
Give each set its own file in `art/blender/sets`, and leave `kit.py`, `materials.py` and `people.py` alone, so
that sets made at the same time do not clash. Make a special material with `M.surface(...)` in your own file.
