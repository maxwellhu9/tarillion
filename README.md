# Tarillion

A daily UNC trivia game where rarer answers score more points. COMP 426 Final Project, Fall 2026.

Team: Maxwell Hu, Yewon Song, Ethan Tran, Aiden Li

- [Project description](docs/PROJECT_DESCRIPTION.md)
- [Database schema and API](docs/SCHEMA_AND_API.md)

## Setup

```bash
npm install
cp .env.example .env   # add Supabase values
npm run db:push        # create tables
npm run db:seed        # add UNC prompts and answers
npm run dev
```

## Structure

- `app/` pages
- `server/db/` schema, relations, seed data
- `server/models/` Zod input and output types
- `server/api/routers/` tRPC procedures (unfinished ones throw NOT_IMPLEMENTED)
- `utils/` Supabase and tRPC clients

## Game pages

- `/`: today's three rounds and combined daily score
- `/unlimited`: choose a category and find a random playable prompt
- `/archive`: browse past daily prompts by category, with pagination
- `/unlimited/[promptId]`: play a selected prompt in Unlimited mode

Guests can browse prompts; sign in to play. Unlimited includes past daily and
Unlimited-only prompts. Today's and future daily prompts are excluded.

## Verification

```bash
npm test
npx tsc --noEmit
npm run build
```

Tests run prompt/category queries and full gameplay rounds against isolated
in-memory PostgreSQL (PGlite), without Supabase credentials or a live database.
They cover daily attempt limits, scoring, strikes, answer reveals, ownership,
Unlimited replay, and rendering of the game board and daily score. The app and
production build use the Supabase environment values described above.
