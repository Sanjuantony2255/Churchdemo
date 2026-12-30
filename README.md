# Kerala Churches 3D: Way of the Cross (കുരിശിന്റെ വഴി)

A 3D walk through the 14 Stations of the Cross in **English and Malayalam**, in front of five Kerala churches.

- **Choose a church** by district: Kottayam (Parel, Kurumpanadom), Trivandrum (Vettucaud, Puthenthope), Ernakulam (Edappally). The surroundings change too: hills, beach or city.
- **Choose a season**: Christmas (star lanterns, crib, tree), Easter (empty tomb, lilies) or Perunal (fireworks, umbrellas, procession).
- **Listen** to every wall in English, Malayalam or both, with a female or male voice.
- **Parish desk**: notices, Mass times, next programme, church ads and an auditorium booking form.

It's a plain static site (HTML + CSS + JavaScript + three.js), so there's no build step and nothing to install.

## Run it locally

Browsers block some features when a page is opened as `file://`, so serve the folder:

```bash
# any one of these, from the project folder
python3 -m http.server 8080
npx serve .
```

Then open <http://localhost:8080>.

## Deploy to GitHub Pages

1. Create a repository and push this folder to the `main` branch.
2. In the repo go to **Settings → Pages → Build and deployment → Source** and choose **GitHub Actions**.
3. The workflow in `.github/workflows/deploy-pages.yml` publishes the site on every push to `main`
   (you can also run it by hand from the **Actions** tab).

The site will be at `https://<your-user>.github.io/<repo-name>/`. All asset paths are relative,
so it works from a sub-folder without changes.

*Prefer no Actions?* Choose **Deploy from a branch → main → / (root)** instead. The `.nojekyll`
file is already there, so GitHub serves the files as they are.

## Controls

| Action | Keyboard | Touch / mouse |
| --- | --- | --- |
| Walk (moves Daniel only, camera stays put) | `W A S D` / arrow keys, `Shift` to run | on-screen arrows |
| Turn / tilt the camera | drag with the mouse, wheel to zoom | drag with one finger |
| Camera auto-follows behind Daniel (optional) | `C` | camera button |
| Read a wall, help, open doors | `Enter` | the prompt button or click |
| Auto play all 14 stations | `P` | ▶ Auto play |
| English ⇄ Malayalam | `G` | EN ⇄ മലയാളം |
| First-person / third-person | `V` | 👁 |
| Lanterns, bell, doors | `L`, `B`, `O` | bottom bar |
| Sound, voice | `M`, `T` | toolbar |
| Back to the gate | `R` | ↺ |
| Choose a church | `H` | blue church button |
| Christmas / Easter / Perunal | `Y` | season button |
| Parish desk | `N` | red Parish button, or the boards in front of the church |
| Close menu or card | `Esc` | ✕ |

## Edit the content

- **Notices, Mass times, programmes, ads, booking**: `assets/js/parish.js`. Everything there is sample text. Set `sample: false` when your real details are in.
- **Booking requests** go to the WhatsApp number or email in `contact` in the same file. Until you add one, visitors get a "Copy request" button. Nothing is stored on a server.
- **Church names and descriptions**: top of `assets/js/churches.js`. The models are artistic impressions, not official church websites.
- **Direct links**: `?church=edappally&season=perunal` opens that view. Churches: `parel`, `kurumpanadam`, `vettucaud`, `puthenthope`, `edappally`. Seasons: `normal`, `christmas`, `easter`, `perunal`.

## Voices

Reading uses the voices installed on the visitor's device. Microsoft Edge has male and female Malayalam voices. Where a device has
no Malayalam voice, the site says so. Where only one gender exists, the pitch is shifted.

## Speed

The site lowers its resolution automatically on slow devices. Add `?quality=high` to switch that off.

## Colour grading

A final post-process pass gives the scene a filmic look: ACES tone mapping, cool shadows and warm
highlights, a soft vignette and light film grain. Its strength changes with the time of day (day, golden hour,
night). The grain stays still if the visitor has *reduce motion* turned on.

- It needs WebGL2. Older devices automatically get the plain (un-graded) render.
- Add `?grade=0` to the address to switch the grade off, e.g. to compare or on a slow device.
- Tweak it in `assets/js/world.js`: search for **Final Colour Grade** for the tints and shader, and see the
  `split`, `vignette` and `grain` values in `MOODS`.

## Project structure

```
index.html                  page shell, menus and no-WebGL text fallback
404.html                    not-found page for GitHub Pages
assets/css/                 style.css, fonts.css
assets/fonts/               self-hosted Fraunces, Nunito, Noto Sans Malayalam (OFL)
assets/js/stations.js       the 14 stations, kindness tasks, bilingual text
assets/js/parish.js         EDIT ME: notices, Mass times, programmes, ads, booking
assets/js/parish-ui.js      parish panel and the painted 3D boards
assets/js/churches.js       districts, church list and the church models
assets/js/environments.js   beach and city surroundings
assets/js/seasons.js        Christmas, Easter and Perunal
assets/js/audio.js          ambience, bell and speech
assets/js/world.js          3D world, characters, lighting and game logic
assets/vendor/three.min.js  three.js r149 (MIT, see three.LICENSE)
```

## Credits

- 3D engine: [three.js](https://threejs.org) r149, MIT License.
- Fonts: Fraunces, Nunito and Noto Sans Malayalam, SIL Open Font License (`assets/fonts/OFL.txt`).
