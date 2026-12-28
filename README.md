<div align="center">

<img src="app/icon.svg" width="88" height="88" alt="matinee">

# matinee

**Your watchlist, on your own computer.**

`matinee` is a private catalogue of the movies and series you want to watch, are watching and have seen, written in **TypeScript** with **Next.js** and **MongoDB**. It **tracks episodes**, **suggests titles from your ratings** and **shows where to watch**, for one person, with no account and no login.

[![Next.js](https://img.shields.io/badge/Next.js-16-4cb3f0?style=flat-square&logo=nextdotjs&logoColor=white&labelColor=0d3a55)](package.json)
[![Node](https://img.shields.io/badge/Node-22%2B-4cb3f0?style=flat-square&logo=nodedotjs&logoColor=white&labelColor=0d3a55)](#prerequisites)
[![MongoDB](https://img.shields.io/badge/MongoDB-7.0-4cb3f0?style=flat-square&logo=mongodb&logoColor=white&labelColor=0d3a55)](docker-compose.yml)
[![Docker](https://img.shields.io/badge/run%20with-Docker%20Compose-4cb3f0?style=flat-square&logo=docker&logoColor=white&labelColor=0d3a55)](#option-a-docker-compose-with-traefik-recommended)
[![Image](https://img.shields.io/badge/image-ghcr.io-4cb3f0?style=flat-square&logo=github&logoColor=white&labelColor=0d3a55)](#option-b-the-published-image)

[**Website**](https://github.swayam.li/matinee/) &nbsp;&middot;&nbsp; [Features](#features) &nbsp;&middot;&nbsp; [Setup](#running-the-app) &nbsp;&middot;&nbsp; [Configuration](#configuration) &nbsp;&middot;&nbsp; [Back Up](#backing-up) &nbsp;&middot;&nbsp; [API](#api-reference)

<br>

<img src="docs/home.webp" width="900" alt="The home page: a film picked from the watchlist, with recently added titles below it">

</div>

<br>

## Table of Contents

| | |
| :--- | :--- |
| **Overview** | [Screenshots](#screenshots) &middot; [Features](#features) |
| **Setup** | [Prerequisites](#prerequisites) &middot; [Running the App](#running-the-app) &middot; [Option A: Docker Compose with Traefik (Recommended)](#option-a-docker-compose-with-traefik-recommended) &middot; [Option B: The Published Image](#option-b-the-published-image) &middot; [Option C: Locally (Bare Metal)](#option-c-locally-bare-metal) &middot; [Configuration](#configuration) |
| **Your data** | [Import and Export](#import-and-export) &middot; [Backing Up](#backing-up) &middot; [Moving from the Old App](#moving-from-the-old-app) |
| **Reference** | [API Reference](#api-reference) &middot; [Verification & Testing](#verification--testing) &middot; [License](#license) |

<br>

## Screenshots

| A title | Discover |
| :---: | :---: |
| <img src="docs/title.webp" alt="A film's page: plot, where to watch, cast, and a panel for status, rating, dates and notes"> | <img src="docs/discover.webp" alt="The Discover page: suggestions, each saying which liked title it is based on"> |

<br>

## Features

| Feature | What it means |
| :--- | :--- |
| **Library** | Every title has a status (Watchlist, Watching, Watched or Dropped), a rating in half stars, watch dates and notes. |
| **Search** | By name, IMDb ID or IMDb link. |
| **Episodes** | Tick single episodes or a whole season. Home shows the next one to watch and when new ones air. |
| **Discover** | Suggestions based on titles rated 4 stars or higher, each with its reason, plus what is trending this week. Dismissed titles stay gone. |
| **Where to watch** | Streaming, rental and purchase options in your country. |
| **Collections** | Named lists in an order you choose. |
| **Stats** | Hours watched, average rating, months, genres, decades, and the 12 actors you have watched most. |
| **Import and export** | Reads Letterboxd and IMDb CSV files, and writes your library as CSV. |

<br>

## Prerequisites

| Requirement | When |
| :--- | :--- |
| **A TMDB API key** | Always. It is free: copy the 32-character **API Key** (v3), not the longer read access token, from [your TMDB settings](https://www.themoviedb.org/settings/api). |
| **Docker & Docker Compose** | Always. The database runs in it. |
| **Traefik** | Option A only, on a Docker network called `proxy`, with an entrypoint called `web`. |
| **Node 22+** | Option C, the tests and the move from the old app. |

> [!IMPORTANT]
> There is no login, so anyone who can reach the app can read and change the library. The commands below only listen on your own computer. For option A, that depends on your Traefik being bound to `127.0.0.1`.

<br>

## Running the App

### Option A: Docker Compose with Traefik (Recommended)

**1. Clone it**

```bash
git clone https://github.com/swayam5342/matinee.git
cd matinee
cp .env.example .env
```

**2. Put your key in `.env`**, as `TMDB_API_KEY`.

**3. Run it**

```bash
docker compose up -d --build
```

Open <http://movies.localhost>. The app and its database start again with Docker. Run the same command after changing the code or `.env`.

> [!TIP]
> To use the published image instead of building, run `docker compose pull app`, then `docker compose up -d`.

### Option B: The Published Image

Needs no Traefik and no clone. Each push to `main` publishes `ghcr.io/swayam5342/matinee:latest` for `linux/amd64`. Releases are also tagged by version, such as `1.0.0`.

```bash
docker network create matinee
docker run -d --name matinee-mongo --network matinee --restart unless-stopped \
  -v matinee:/data/db mongo:7.0
docker run -d --name matinee --network matinee --restart unless-stopped \
  -p 127.0.0.1:3210:3000 \
  -e MONGODB_URI=mongodb://matinee-mongo:27017/matinee \
  -e SITE_URL=http://localhost:3210 \
  -e TMDB_API_KEY=YOUR_KEY \
  -e COUNTRY=IN \
  -e TZ=Asia/Kolkata \
  ghcr.io/swayam5342/matinee:latest
```

Open <http://localhost:3210>.

### Option C: Locally (Bare Metal)

With `.env` filled in as in option A:

```bash
docker compose up -d mongo
npm install
npm run dev
```

Open <http://localhost:3210>. It uses the same library as option A.

<br>

## Configuration

| Variable | Default | What it does |
| :--- | :--- | :--- |
| `TMDB_API_KEY` | none, required | The v3 key for title details, search and suggestions. |
| `MONGODB_URI` | none, required | The database. Compose sets it for the app container. |
| `SITE_URL` | `http://localhost:3210` | The address in the sitemap and link previews. Compose sets it to `http://movies.localhost`. |
| `COUNTRY` | this computer's region, `IN` in Compose | Two-letter country for where to watch. |
| `TZ` | this computer's time zone, `Asia/Kolkata` in Compose | Decides what counts as today. |

> [!NOTE]
> Some networks cut connections to TMDB at random. The app tries a cut request again, up to 8 times within 8 seconds.

<br>

## Import and Export

Open Library, then **Import or export**. Importing never replaces a rating or note you already have, and doing it twice adds nothing.

> [!WARNING]
> The CSV export cannot restore collections or watched episodes. Use a [full backup](#backing-up) for that.

<br>

## Backing Up

This copies everything into `matinee.dump`:

```bash
docker compose exec mongo mongodump --db matinee --archive=/tmp/matinee.dump
docker compose cp mongo:/tmp/matinee.dump .
```

> [!WARNING]
> `docker compose down -v` deletes the database. `docker compose down` does not.

<br>

## Moving from the Old App

`scripts/migrate.ts` copies titles, watched marks and collections from the earlier single-user app, which used OMDb. It only reads the old database and skips what is already here, so it is safe to run again. In PowerShell, after `npm install`:

```powershell
$env:OLD_MONGODB_URI = "mongodb://USER:PASSWORD@localhost:27017"
npx tsx --env-file=.env scripts/migrate.ts           # shows what would happen
npx tsx --env-file=.env scripts/migrate.ts --apply   # does it
```

<br>

## API Reference

The pages use this JSON API. Changes requested by other websites are refused with `403`.

| Method | Route | Purpose |
| :--- | :--- | :--- |
| `GET` | `/api/search?q=` | Search TMDB |
| `GET` `POST` | `/api/library` | List the library, or save a title |
| `PATCH` `DELETE` | `/api/library/:entryId` | Change or remove a saved title |
| `PUT` | `/api/library/:entryId/episodes` | Mark episodes as watched or not |
| `POST` | `/api/library/restore` | Undo a removal |
| `GET` | `/api/series/:tmdbId/seasons/:season` | Episodes of a season |
| `GET` `POST` | `/api/collections` | List or create collections |
| `GET` `PATCH` `DELETE` | `/api/collections/:id` | Read, rename, reorder or delete a collection |
| `POST` `DELETE` | `/api/collections/:id/titles` | Add or remove a title |
| `POST` `DELETE` | `/api/dismissed` | Hide a suggestion, or undo it |
| `POST` | `/api/import/match` | Find the titles for up to 10 imported rows |
| `POST` | `/api/import` | Save up to 10 matched rows |
| `GET` | `/api/export` | Download the library as CSV |

<details>
<summary><b>Error Response (4xx/5xx)</b></summary>

```json
{ "error": "Library entry not found" }
```

</details>

<br>

## Verification & Testing

```bash
docker compose up -d mongo
npm install
npm run lint
npm run build
npm test
```

The tests start the built app with a stand-in for TMDB and their own throwaway database, so they need no key and leave your library alone.

<br>

## License

[MIT](LICENSE). This product uses the [TMDB](https://www.themoviedb.org) API but is not endorsed or certified by TMDB.
