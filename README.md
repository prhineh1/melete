# melete

Melete is an api that allows you to query data related to philosophy that has been scraped from Wikipedia.
API documentation and demos available at https://meleteapi.dev

## Getting Started

- install [docker](https://www.docker.com/products/docker-desktop/) for your platform
- clone or fork the repo
- start docker and run `docker compose up`

## Scripts
You can run the following scripts on the api container in docker using [docker exec](https://docs.docker.com/engine/reference/commandline/exec/).

- `npm run crawl` fetches Wikipedia/Wikiquote pages and resolves infobox titles into `data/crawl/` (resumes from cached files by default; pass `--force` or `CRAWL_FORCE=1` to re-fetch, or `CRAWL_LIMIT=N` for a scoped crawl)
- `npm run extract` parses the local HTML files in `data/crawl/` offline and generates the seed files in `prisma/seeds/`
- `npm run pipeline` runs `npm run crawl` followed by `npm run extract`
- `npx prisma migrate deploy` creates the database and applies migrations
- `npx prisma db seed` seeds the database with the content in `prisma/seeds`
- `npm run watch` starts the typescript compiler in watch mode. Any .ts file under src will be compiled
