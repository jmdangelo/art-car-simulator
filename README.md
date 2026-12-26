# Stuck Together

An art car simulator. You built a giant glue bottle that serves soft serve, you put a cuddle puddle on top, and you brought it to Burning Man.

Runs in the browser, on phones and desktops. No build step: serve the folder with any static server (`python3 -m http.server`) and open it.

## Driving

| | Phone | Keyboard |
|---|---|---|
| Drive | left thumb | WASD or arrows |
| Squeeze the bottle (go faster) | orange button | Space |
| Launch a cone | cone | F |
| Honk | horn | H |
| Flames | flame | R |
| Build a drop, let go to drop it | pink button | hold B |
| Talk, pick up, serve | yellow button | E |
| Camera | camera | C |
| Garage | wrench | G |

## Where things are

- `js/content.js`: every name, camp, DJ, order and joke
- `js/car.js`: the car. `PARTS` lists what can be customized, `build()` turns a config into a model
- `js/bodies.js`: the vehicle bodies (bottle, snail, sardine tin, sandwich, banana, piano). Add an entry and it shows up in the garage
- `js/audio.js`: the sequencer and synths. `SETS` holds one recipe per DJ
- `js/world.js`, `js/art.js`: the city, the Man, the Temple, big art, other art cars
- `js/odd.js`: roadside oddities and hoop runs
- `js/people.js`, `js/crowd.js`: burners, how they move and what they want
- `js/main.js`: driving, missions, the week, the camera

Unofficial fan project, not affiliated with Burning Man or any glue company. All DJs are invented. [three.js](https://threejs.org) is included under the MIT license.
