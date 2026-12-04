# ECAL Client Security (the client repo)

A minimal React app (React 18 and Vite, nothing else) for testing, by hand, that the Uniwidget does not obey messages from a stranger and still works. It is the **client** half: the test index of each environment, and the page of a publisher that embeds the widget. The second site is another repo, on another address (see "Two origins"): `https://github.com/jopi-ardona/ECAL-Security-StressTester`.

One page per environment, with its own results: **local** (the widget on your machine, `https://localhost:2090`), **test** (`testing-sync.ecal.com`), **stage** (`staging-sync.ecal.com`) and **prod** (`sync.ecal.com`, read only). Nothing is switched inside a page, so one environment cannot affect another.

## Run it locally

```bash
yarn install
yarn dev          # http://localhost:5201
```

`public/sites.local.json` (git-ignored) holds the localhost addresses of the two dev servers. To draw the widget's button, put the real test button of an environment in `public/envs.local.json` (git-ignored): `{ "test": { "widgetId": "...", "apiKey": "..." } }`. The checks need no button.

## Publish it on GitHub Pages

The app uses relative paths and hash routes, so it runs from any address and needs no server.

1. Settings > Pages > Source: **GitHub Actions** (once).
2. Push to `main`. `.github/workflows/pages.yml` builds and publishes `dist/`.
3. Open `https://<owner>.github.io/<repo>/`.

`public/sites.json` holds the two addresses and can be edited after a deploy.

## Two origins

The tests need the second site to be **another site** than the client. All repos of one GitHub account are paths of one address (`<owner>.github.io`), which is one origin: the app shows a red warning when that is the case. This repo (`JackHappyWriter`) and the second site (`jopi-ardona`) are already under different accounts, so this should not come up; if it ever does, give one of the two its own address:

- a custom domain on one repo (Settings > Pages > Custom domain), or
- the other repo under another GitHub account or organisation, or
- another host for the second site (any static host).

Then put both addresses in `public/sites.json`.

## What Pages cannot do

- **The local widget.** A page on `https://` cannot reach `https://localhost:2090` (the browser's local network rule). Use the local environment from `yarn dev` instead; test, stage and prod work from Pages.
- **Keep a secret.** A Pages site is public: `public/envs.json` carries no key (`none`), and the real test button belongs in `envs.local.json` only.

## Safety

Production is read only: never press **Next** on a registration form (it creates a subscriber) and never use a real customer's key. A page of this tester only sends messages to pages of this tester.
