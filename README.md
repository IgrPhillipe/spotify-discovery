# Spotify Discovery

Unfinished web app meant to help you discover new artists and music based on your taste, using data from the Spotify API. The Express server implements the Spotify authorization flow; the React client is still the Create React App starter.

## Features
- `GET /auth` redirects to Spotify's authorization page with the user, email and playlist scopes
- `GET /auth/callback` receives the authorization code and returns it in a JSON envelope (`status`, `message`, `data`)
- Shared response handler that builds every JSON response from `res.locals`

## Tech Stack
- **Frontend:** React 17, TypeScript, styled-components (Create React App)
- **Backend:** Node.js, Express, TypeScript, spotify-web-api-node, dotenv
- **Tooling:** ts-node-dev, ESLint (Airbnb config), Yarn

## Getting Started

### Prerequisites
- Node.js, Yarn
- Node.js 16 or earlier for the client (react-scripts 4 does not build on newer Node.js versions)

### Installation
```bash
git clone git@github.com:IgrPhillipe/spotify-discovery.git
cd spotify-discovery
cd server
yarn install
cp .env.example .env
cd ../client
yarn install
```

The server loads `server/.env` through `dotenv`. Fill in `SPOTIFY_CLIENT_ID` and `SPOTIFY_CLIENT_SECRET` with the credentials of an app created in the [Spotify Developer Dashboard](https://developer.spotify.com/dashboard), and register `http://localhost:3000/auth/callback` as its redirect URI. `PORT` is the port the server listens on (defaults to `3000`). The Spotify redirect URI in the code points to `http://localhost:3000/auth/callback`, so keep the server on port 3000 for the authorization flow to work.

### Running
```bash
cd server
yarn start
```

```bash
cd client
yarn start
```

Other client scripts:
- `yarn build`: production build in `client/build/`

## Project Structure
```text
client/              Create React App starter (React + TypeScript)
server/
  src/server.ts      loads .env and starts Express
  src/app.ts         Express app, routes and response handler
  src/routes/        /auth routes
  src/controllers/   Spotify authorization controllers
  src/helpers/       redirect and JSON response helpers
```

## Context
Study project started in March 2021 to practice Node.js, React and the Spotify Web API. It was left unfinished and is no longer maintained.
