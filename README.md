# kushpaliwal.com

A plain HTML, CSS and JavaScript site. There is nothing to install or build.

| File | What it is |
| --- | --- |
| `index.html` | Home page with the interactive river |
| `lab.html` | Water Lab: four experiments |
| `research.html` | Publications and talks |
| `experience.html` | Work, teaching, tools, honors, service |
| `Kush-Paliwal-CV.pdf` | CV (phone number removed) |
| `js/physics.js` | The equations behind the lab |
| `js/lab.js`, `js/hero.js` | Drawing and controls |
| `css/site.css`, `fonts/`, `img/` | Look, fonts and photo |
| `CNAME` | Tells GitHub Pages to use www.kushpaliwal.com |

## See it on your computer

Open `index.html` in a browser.

## Put it online with GitHub Pages

1. Create a public repository on GitHub, for example `website`.
2. Upload everything in this folder, with `index.html` at the top level.
3. In the repository, open Settings, then Pages. Under "Build and deployment", choose "Deploy from a branch", then `main` and `/ (root)`.
4. To test before moving your domain, leave `CNAME` out of the upload. The site then appears at `https://YOUR-USERNAME.github.io/website/`.
5. When you are happy, add `CNAME`, then change the DNS record for `www` where your domain is registered: a CNAME record pointing to `YOUR-USERNAME.github.io`. Your Google Sites page stops showing at that address once the change takes effect.
6. Back in Settings, Pages, turn on "Enforce HTTPS".

GitHub's own guide: https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site

## Common updates

- **New paper or talk:** copy an existing entry in `research.html` and change the text.
- **New CV:** replace `Kush-Paliwal-CV.pdf`, keeping the same name.
- **New photo:** replace `img/kush-paliwal.jpg` (portrait shape, about 800 by 1000 pixels).
