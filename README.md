# Tamil Mani E – Portfolio

Personal portfolio of Tamil Mani E, Senior Full-Stack Engineer in Coimbatore, India.

Live site: https://tamilmani-17.github.io

Hand-built with plain HTML and CSS, plus Three.js for the interactive 3D system-architecture scene. There's no build step.

## Files
- `index.html` – the main site (light/dark theme, project popups, animations)
- `resume.html` – interactive résumé page; prints to a one-page A4
- `resume.pdf` – the downloadable résumé, generated from `resume.html`
- `assets/system.js` – the 3D system-architecture scene used by both pages
- `photo.jpg` – profile photo
- `robots.txt`, `sitemap.xml` – help search engines find the site

## Updating
Edit the files and push to `main`. GitHub Pages redeploys in about a minute.

To rebuild `resume.pdf` after editing `resume.html`, serve the folder locally and print it with headless Edge or Chrome:

```
msedge --headless=new --no-pdf-header-footer --print-to-pdf=resume.pdf http://127.0.0.1:5173/resume.html
```
