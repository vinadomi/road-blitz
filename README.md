# Road Blitz

An arcade top-down car racing game built with React + Canvas.

![Road Blitz](https://img.shields.io/badge/game-arcade%20racer-F59E0B?style=flat-square)
![React](https://img.shields.io/badge/React-18-61DAFB?style=flat-square&logo=react)
![Vite](https://img.shields.io/badge/Vite-5-646CFF?style=flat-square&logo=vite)

## Features

- 7 playable cars with unique colors
- 3 power-ups: Shield, Slow-Mo, and Cannon
- Road blockers: Traffic Cones (spin your car) and Potholes (slow you down)
- Fire rockets to blast enemy cars for bonus points
- Increasing difficulty as your score climbs
- Mobile touch controls + keyboard support
- Zero-lag canvas rendering

## Controls

| Key | Action |
|-----|--------|
| Arrow Left / Right | Change lane |
| Arrow Up | Accelerate |
| Arrow Down | Brake |
| Space | Fire cannon (when loaded) |

## Getting Started

### Prerequisites
- Node.js 18+
- npm or yarn

### Install & Run

```bash
npm install
npm run dev
```

Then open [http://localhost:5173](http://localhost:5173) in your browser.

### Build for Production

```bash
npm run build
npm run preview
```

## Deploy to Vercel (one click)

1. Push this repo to GitHub
2. Go to [vercel.com](https://vercel.com) and import your repo
3. Vercel auto-detects Vite — just click **Deploy**

## Deploy to Netlify

```bash
npm run build
# Then drag the `dist/` folder to netlify.com/drop
```

## Project Structure

```
road-blitz/
  src/
    App.jsx       # Full game (canvas renderer, game loop, UI)
    main.jsx      # React entry point
  index.html
  vite.config.js
  package.json
```

## Built With

- [React 18](https://react.dev)
- [Vite 5](https://vitejs.dev)
- HTML5 Canvas API
- [Orbitron](https://fonts.google.com/specimen/Orbitron) font (Google Fonts)
