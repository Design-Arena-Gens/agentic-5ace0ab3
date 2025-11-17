'use client';

import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { asJSONPretty } from '@/lib/utils';

const formSchema = z.object({
  name: z
    .string()
    .min(3, 'Workflow name needs at least 3 characters.')
    .max(64),
  videoUrl: z.string().url('Provide a valid video URL.'),
  transcriptLanguage: z.string().min(2).max(5),
  segmentLength: z
    .number({ invalid_type_error: 'Segment length must be a number.' })
    .min(10, 'Keep segments at least 10 seconds long.')
    .max(600, 'Segments longer than 600 seconds are not supported.'),
  sentimentFocus: z.enum(['positive', 'negative', 'neutral', 'mixed']),
  sentimentThreshold: z
    .number({ invalid_type_error: 'Threshold must be a number.' })
    .min(-1)
    .max(1),
  narrativePrompt: z.string().max(400).optional()
});

type FormValues = z.infer<typeof formSchema>;

function useSentimentForm() {
  return useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: 'Highlight Builder',
      videoUrl: 'https://storage.googleapis.com/sample-videos/marketing-demo.mp4',
      transcriptLanguage: 'en',
      segmentLength: 45,
      sentimentFocus: 'positive',
      sentimentThreshold: 0.25,
      narrativePrompt:
        'Craft a feel-good highlight reel that celebrates customer excitement.'
    }
  });
}

export default function Home() {
  const form = useSentimentForm();
  const [isSubmitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{
    json: string;
    name: string;
    downloadName: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(values: FormValues) {
    setSubmitting(true);
    setError(null);

    try {
      const response = await fetch('/api/generate-workflow', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values)
      });

      if (!response.ok) {
        const payload = await response.json();
        throw new Error(payload.error || 'Unable to generate workflow');
      }

      const payload = await response.json();
      setResult({
        json: asJSONPretty(payload.workflow),
        name: payload.meta.agentName,
        downloadName: payload.meta.fileName
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unexpected error');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-6xl flex-col gap-12 px-4 py-16">
      <section className="flex flex-col gap-6 text-center">
        <span className="mx-auto rounded-full border border-primary/30 bg-primary/10 px-4 py-1 text-xs font-semibold uppercase text-primary">
          n8n Video Sentiment Agent
        </span>
        <h1 className="text-4xl font-semibold text-slate-900 md:text-5xl">
          Cut videos by emotion with an autonomous n8n workflow.
        </h1>
        <p className="mx-auto max-w-2xl text-base text-slate-600 md:text-lg">
          Generate a production-ready agent that downloads long-form footage,
          runs sentiment analysis on each beat, and returns edit decisions you
          can route into ffmpeg or your favorite finishing pipeline.
        </p>
      </section>

      <section className="grid gap-8 md:grid-cols-[2fr,3fr]">
        <Card className="p-6">
          <form className="flex flex-col gap-5" onSubmit={form.handleSubmit(onSubmit)}>
            <div className="flex flex-col gap-2">
              <Label htmlFor="name">Workflow Name</Label>
              <Input id="name" {...form.register('name')} placeholder="Campaign Highlights" />
              {form.formState.errors.name ? (
                <p className="text-sm text-red-500">{form.formState.errors.name.message}</p>
              ) : null}
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="videoUrl">Source Video URL</Label>
              <Input
                id="videoUrl"
                {...form.register('videoUrl')}
                placeholder="https://..."
              />
              {form.formState.errors.videoUrl ? (
                <p className="text-sm text-red-500">
                  {form.formState.errors.videoUrl.message}
                </p>
              ) : null}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-2">
                <Label htmlFor="transcriptLanguage">Transcript Language</Label>
                <Input
                  id="transcriptLanguage"
                  {...form.register('transcriptLanguage')}
                  placeholder="en"
                />
                {form.formState.errors.transcriptLanguage ? (
                  <p className="text-sm text-red-500">
                    {form.formState.errors.transcriptLanguage.message}
                  </p>
                ) : null}
              </div>

              <div className="flex flex-col gap-2">
                <Label htmlFor="segmentLength">Segment Length (seconds)</Label>
                <Input
                  id="segmentLength"
                  type="number"
                  step="5"
                  {...form.register('segmentLength', { valueAsNumber: true })}
                />
                {form.formState.errors.segmentLength ? (
                  <p className="text-sm text-red-500">
                    {form.formState.errors.segmentLength.message}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-2">
                <Label htmlFor="sentimentFocus">Sentiment Focus</Label>
                <select
                  id="sentimentFocus"
                  className="flex w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm shadow-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
                  {...form.register('sentimentFocus')}
                >
                  <option value="positive">Positive highlights</option>
                  <option value="negative">Negative tone</option>
                  <option value="neutral">Neutral storytelling</option>
                  <option value="mixed">Mixed / contrast</option>
                </select>
                {form.formState.errors.sentimentFocus ? (
                  <p className="text-sm text-red-500">
                    {form.formState.errors.sentimentFocus.message}
                  </p>
                ) : null}
              </div>

              <div className="flex flex-col gap-2">
                <Label htmlFor="sentimentThreshold">
                  Sentiment Threshold (-1 to 1)
                </Label>
                <Input
                  id="sentimentThreshold"
                  type="number"
                  step="0.05"
                  {...form.register('sentimentThreshold', { valueAsNumber: true })}
                />
                {form.formState.errors.sentimentThreshold ? (
                  <p className="text-sm text-red-500">
                    {form.formState.errors.sentimentThreshold.message}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="narrativePrompt" optional>
                Narrative Prompt
              </Label>
              <Input
                id="narrativePrompt"
                multiline
                placeholder="Guide the agent to focus on reactions, quotes, or emotional arcs."
                {...form.register('narrativePrompt')}
              />
              {form.formState.errors.narrativePrompt ? (
                <p className="text-sm text-red-500">
                  {form.formState.errors.narrativePrompt.message}
                </p>
              ) : null}
            </div>

            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Generating workflow…' : 'Generate n8n Workflow'}
            </Button>
            {error ? <p className="text-sm text-red-500">{error}</p> : null}
          </form>
        </Card>

        <Card className="flex flex-col gap-6 p-6">
          <header className="flex flex-col gap-2">
            <h2 className="text-xl font-semibold text-slate-900">
              Agent Preview
            </h2>
            <p className="text-sm text-slate-500">
              Sync the JSON blueprint directly into n8n (Settings → Import) and
              attach your OpenAI credentials to the Whisper + sentiment nodes.
            </p>
          </header>

          {result ? (
            <div className="flex flex-col gap-4">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600">
                <p className="font-semibold text-slate-700">{result.name}</p>
                <p>Saved as <span className="font-mono">{result.downloadName}</span></p>
              </div>
              <textarea
                readOnly
                value={result.json}
                className="min-h-[420px] w-full rounded-lg border border-slate-200 bg-slate-900/90 font-mono text-xs text-slate-100"
              />
              <Button
                variant="outline"
                onClick={() => {
                  const blob = new Blob([result.json], { type: 'application/json' });
                  const url = URL.createObjectURL(blob);
                  const link = document.createElement('a');
                  link.href = url;
                  link.download = result.downloadName;
                  document.body.appendChild(link);
                  link.click();
                  document.body.removeChild(link);
                  URL.revokeObjectURL(url);
                }}
              >
                Download Workflow JSON
              </Button>
            </div>
          ) : (
            <div className="flex min-h-[420px] flex-col items-center justify-center gap-4 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 text-center text-slate-500">
              <p className="text-sm font-medium text-slate-600">
                Configure your agent to see a tailored workflow preview.
              </p>
              <ul className="flex flex-col gap-2 text-xs text-slate-500">
                <li>• Whisper transcription with automatic chunking</li>
                <li>• GPT-powered emotional scoring per beat</li>
                <li>• Edit decision list with ffmpeg-ready commands</li>
              </ul>
            </div>
          )}
        </Card>
      </section>

      <section className="grid gap-6 md:grid-cols-3">
        {[
          {
            title: '1. Capture',
            description:
              'The webhook ingests long-form footage links or direct uploads and normalizes metadata with your preset defaults.'
          },
          {
            title: '2. Analyse',
            description:
              'OpenAI Whisper handles transcription while GPT-4o-mini scores each beat for emotional resonance and story value.'
          },
          {
            title: '3. Cut',
            description:
              'A generated edit decision list delivers ffmpeg commands and summaries so your n8n agent exports sentiment-perfect clips.'
          }
        ].map((step) => (
          <Card key={step.title} className="flex flex-col gap-3 p-6">
            <h3 className="text-lg font-semibold text-slate-900">{step.title}</h3>
            <p className="text-sm text-slate-500">{step.description}</p>
          </Card>
        ))}
      </section>
    </main>
  );
}
