# Nor Umayah — Portfolio

Personal portfolio site for **Nor Umayah**, an Information Systems student
(Data Science concentration) at President University. Built as a static,
no-framework HTML/CSS/JS page with a distinct 3D interactive centerpiece:
a rotating ring carousel for showcasing projects.

**Live repo:** https://github.com/mayonicee/norumayah-portofolio

## Sections

- **Hero** — intro with an auto-scrolling, draggable background reel.
- **About Me** — bio, focus areas, and quick stats (GPA, core tools).
- **Projects** — a 3D ring carousel (mouse/touch/keyboard-nav driven) with a
  detail modal per project (description, live/GitHub links).
- **Skills** — tool/language pills grouped by category (Programming
  Languages, Databases, Data Analytics & Visualization, AI & Machine
  Learning, Tools & Platforms), each with a brand icon via
  [Simple Icons](https://simpleicons.org/).
- **Organization Experience & Certifications** — an accordion timeline of
  organizational roles/activities plus a certificate gallery, with a
  lightbox for viewing certificate images/PDFs.
- **Footer** — contact links (email, LinkedIn, GitHub).

## Tech stack

- Plain HTML5, CSS3, and vanilla JavaScript (ES5-style, no build step,
  no dependencies to install)
- Google Fonts (JetBrains Mono, Space Grotesk)
- Simple Icons CDN for skill/tool icons

## Running locally

No build step is required — just serve the folder statically, e.g.:

```bash
npx serve .
# or
python -m http.server 8000
```

Then open the printed local URL in a browser.

## Project structure

```
index.html          Markup for all sections
css/style.css        All styling (design tokens, layout, components)
js/script.js         Hero reel, project carousel, modals, accordion/lightbox
assets/images/       Profile photo and certificate/documentation files
```
