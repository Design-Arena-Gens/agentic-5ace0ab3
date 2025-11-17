import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  createSentimentCutWorkflow,
  type SentimentFocus
} from '@/lib/workflow';

const workflowSchema = z.object({
  name: z.string().min(3).max(64),
  videoUrl: z.string().url(),
  transcriptLanguage: z.string().default('en'),
  segmentLength: z.number().min(10).max(600),
  sentimentFocus: z.custom<SentimentFocus>((value) =>
    ['positive', 'negative', 'neutral', 'mixed'].includes(String(value))
  ),
  sentimentThreshold: z.number().min(-1).max(1),
  narrativePrompt: z.string().max(400).optional()
});

export async function POST(request: Request) {
  try {
    const payload = await request.json();
    const parsed = workflowSchema.parse(payload);
    const workflow = createSentimentCutWorkflow(parsed);

    return NextResponse.json({
      success: true,
      workflow,
      meta: {
        fileName: `${parsed.name.replace(/\\s+/g, '-').toLowerCase()}-sentiment-agent.json`,
        agentName: workflow.name
      }
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        {
          success: false,
          error: 'Invalid input',
          details: error.issues
        },
        { status: 400 }
      );
    }

    return NextResponse.json(
      {
        success: false,
        error: 'Unable to generate workflow'
      },
      { status: 500 }
    );
  }
}
