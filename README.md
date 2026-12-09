# M. Abdullah Naeem — Portfolio

A fully static, code-only portfolio site. All content lives in the codebase as
data files — there is **no CMS and no runtime API calls**. Built with React +
Vite and deployed as a static site on GitHub Pages at
[muhammadabdullahnaeem1.github.io](https://muhammadabdullahnaeem1.github.io/).

> This started from a React + Sanity template and was migrated to a
> self-contained static build. Sanity (client, image builder, `backend_sanity/`,
> and all environment variables) has been removed entirely.

## Architecture

The page is plain React; behind it sits one WebGL particle field that changes
shape with whatever you're looking at:

| Section | Shape |
| --- | --- |
| Hero | a neural orb with a rising scan band |
| About | a rolling wave surface (the headshot card sits beside it) |
| Experience | a turning double helix |
| Work | each project's own symbol: heart (cardiac MRI), agent graph (multi-agent support), waveform (voice agent), envelope (inbox), radar (churn), database (NL2SQL), shopping bag (e-commerce), document stack (legal RAG). Hover a project on desktop; on phones the project in the middle of the screen drives it. |
| Skills, Certifications | orbits |
| Contact | a signal rippling outwards |

Click empty space to send a ripple; the cursor pushes particles aside. The
field pauses while a project modal is open or the tab is hidden, uses fewer
particles on phones, and calms down for `prefers-reduced-motion`.

```
frontend_react/src/
├── data/                  # all content (unchanged format, see below)
├── field/
│   ├── shapes.js          # point-cloud generators + PROJECT_SHAPES map
│   ├── engine.js          # three.js renderer, morph shader, CPU twin of its motion
│   ├── director.js        # picks the shape from section / active / hovered project
│   └── FieldCanvas.jsx    # lazy-loads the engine (three.js is its own chunk)
├── sections/              # Nav, Intro (Hero/About/Experience), Work (+ project modal), Outro
├── components/            # FlowChart and the ProjectWarp opening transition
├── hooks.js · ui.jsx      # scroll/section hooks, theme, reveal helpers
└── styles.scss            # design tokens for both themes + layout
```

**Adding a project's symbol:** add its id to `PROJECT_SHAPES` in
`src/field/shapes.js`. Without an entry it uses the agent graph.

### Editing content

All content is edited in code — no external dashboard:

| To change…                                   | Edit                                    |
| -------------------------------------------- | --------------------------------------- |
| Projects (title, description, case study, tech, images) | `src/data/projects.js`     |
| Project modal summary, diagram, problem/approach/outcome | `src/data/projectFlows.js` |
| Bio / About text                             | `src/data/profile.js` → `aboutMe`       |
| Skills                                       | `src/data/profile.js` → `skills`        |
| Experience timeline                          | `src/data/profile.js` → `experience`    |
| Certifications                               | `src/data/profile.js` → `certifications` |
| Contact email, Cal.com link, socials, résumé | `src/data/profile.js` → `profile`       |
| Hero headline and the three client metrics   | `src/sections/Intro.jsx`                |
| SEO title, description, OG/Twitter tags      | `frontend_react/index.html`             |

**Adding a project:** drop its screenshots in
`public/projects/<project-id>/` and add an entry to the array in
`src/data/projects.js` (and, optionally, a diagram in `projectFlows.js` and a
symbol in `PROJECT_SHAPES`).

## Getting started

```sh
cd frontend_react
npm install
npm run dev      # local dev server
npm run build    # static production build → frontend_react/build/
npm run preview  # preview the production build locally
```

## Built with

- [React](https://react.dev/) + [Vite](https://vitejs.dev/)
- [Three.js](https://threejs.org/) with custom GLSL shaders for the particle field
- [SCSS](https://sass-lang.com/) for styling
- [Framer Motion](https://www.framer.com/motion/) for the project modal
- Space Grotesk, Inter and JetBrains Mono via Fontsource (self-hosted)
- [react-icons](https://react-icons.github.io/react-icons/) for iconography

## Deployment (GitHub Pages)

Live at **https://muhammadabdullahnaeem1.github.io/**. Published from the
[`MuhammadAbdullahNaeem1.github.io`](https://github.com/MuhammadAbdullahNaeem1/MuhammadAbdullahNaeem1.github.io)
repo via GitHub Actions (`.github/workflows/deploy.yml`), which builds
`frontend_react` and deploys the output. Because this is a **user site** (repo
named `<username>.github.io`), it is served from the domain root, so no base
path is needed.

Static build, no server or environment variables required.

- **App directory:** `frontend_react`
- **Build command:** `npm run build`
- **Output directory:** `build`

## Contact

M. Abdullah Naeem — Abdullahnaeem175@gmail.com
· [LinkedIn](https://www.linkedin.com/in/abdullahnaeem-)
· [GitHub](https://github.com/MuhammadAbdullahNaeem1)
