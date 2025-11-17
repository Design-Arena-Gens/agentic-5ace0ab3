# Sentiment Cut Agent for n8n

Generate a ready-to-import n8n workflow that slices video content using Whisper transcription and GPT-driven sentiment analysis. The tool ships as a Next.js web app that collects requirements, builds an edit-decision JSON, and produces ffmpeg-ready commands so your automation agent can deliver emotion-aligned clips automatically.

## Features

- Guided form to configure workflow name, segment length, sentiment focus, and narrative prompts
- Server-side generator that assembles an n8n workflow blueprint with webhook intake, Whisper transcription, GPT-4o-mini scoring, and an edit decision list
- Downloadable JSON ready for `Settings → Import from File` inside n8n
- Tailwind-styled dashboard with workflow preview and deployment notes

## Getting Started

```bash
npm install
npm run dev
```

Open http://localhost:3000 to access the builder.

## Scripts

- `npm run dev` – start the local development server
- `npm run build` – create the production bundle
- `npm start` – run the optimized production server
- `npm run lint` – lint the project with Next.js rules

## Deploying

The project is optimized for Vercel. After installing dependencies and running `npm run build` successfully, deploy with:

```bash
vercel deploy --prod --yes --token $VERCEL_TOKEN --name agentic-5ace0ab3
```

Confirm the deployment by curling the production URL once DNS has propagated.

## n8n Workflow Overview

1. **Webhook Intake** – receives a job payload with video metadata.
2. **Normalize Config** – stores runtime options and ensures consistent defaults.
3. **Download + Whisper** – fetches the source video and transcribes with verbose segment data.
4. **Chunk & Score** – groups the transcript into timed beats and rates each excerpt with GPT-4o-mini.
5. **Edit Decision List** – selects clips based on sentiment/threshold rules and emits ffmpeg command recipes.

After import, attach your OpenAI credentials to the OpenAI nodes and direct the final instructions node to the worker responsible for delivering clips.
