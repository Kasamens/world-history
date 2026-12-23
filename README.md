# World history in 3D

**Fourteen turning points in history, each one a small 3D game.**
Live: **[kasamens.github.io/world-history](https://kasamens.github.io/world-history/)**

You start on a globe and travel to fourteen moments, from the first walk out of Africa to the end of smallpox. Each has its own hands-on game, with up to three stars and a relic to win. Below each game are the story, its sources, a quick question, and what was happening elsewhere at the time.

## The moments

| When | Where | What you do |
|---|---|---|
| About 70,000 years ago | East Africa | Date people's arrivals around the globe |
| About 9000 BCE | Upper Mesopotamia | Swipe a sickle through wild wheat until it becomes a crop |
| About 2560 BCE | Giza, Egypt | Wet the sand and haul the stones |
| About 50 CE | Nîmes, Roman Gaul | Raise aqueduct piers, then let the water go |
| 984 | Huai'an, China | Work the gates of a canal lock |
| About 1200 | Rapa Nui | Steer a canoe by the stars |
| 1352 | Timbuktu, Mali | Load camels and cross the Sahara |
| About 1450 | Mainz, Germany | Set mirror-image type and pull the press |
| About 1480 | Cusco, Peru | Tie and read the knots of a khipu |
| 1492 and after | The Atlantic | Sort crops and animals to the shore they came from |
| 1829 | Rainhill, England | Drive the Rocket |
| 1940 | Bletchley Park, England | Crack an Enigma message |
| 1969 | The Moon | Land the Eagle before the fuel runs out |
| 1977 | Merca, Somalia | Stop the last outbreak of smallpox |

The globe also has a slider through 57 dated moments and a "put five in order" test.

Early dates are estimates. Stars and relics are saved only in the browser you play in.

## How it's built

- **Plain HTML, CSS and JavaScript modules:** no framework and no build step.
- **Three.js 0.170** and all the fonts are served from this repo, so nothing loads from a CDN.
- **One file per game:** each `js/<moment-id>.js` exports `{ look, build }`.

```
index.html          shell and styles
css/panels.css      the panel each era is played from (papyrus, brass, clipboard…)
js/main.js          timeline, stars, relics and questions
js/engine.js        shared Three.js stage, controls and input
js/content.js       all the text, dates, sources and colours
js/globe.js         the home globe
js/earth.js         draws the Earth, with js/landmask.js for the coastlines
js/icons.js         the timeline icons
js/<moment-id>.js   one game per moment
```

## Run it locally

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Credits

Built with [Claude Code](https://claude.com/claude-code). Land outlines come from [Natural Earth](https://www.naturalearthdata.com/) (public domain). Three.js is under the MIT License, Special Elite is under the Apache License 2.0, and the other fonts are under the SIL Open Font License; the licence texts sit beside the files.
