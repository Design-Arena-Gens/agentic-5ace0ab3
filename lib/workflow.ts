import { normalizeThreshold, slugify, titleCase } from './utils';

export type SentimentFocus = 'positive' | 'negative' | 'mixed' | 'neutral';

export interface GenerateWorkflowInput {
  name: string;
  videoUrl: string;
  transcriptLanguage: string;
  segmentLength: number;
  sentimentFocus: SentimentFocus;
  sentimentThreshold: number;
  narrativePrompt?: string;
}

interface N8nNode {
  id: string;
  name: string;
  type: string;
  typeVersion: number;
  position: [number, number];
  parameters: Record<string, unknown>;
  credentials?: Record<string, unknown>;
}

interface N8nWorkflow {
  name: string;
  nodes: N8nNode[];
  connections: Record<string, Record<string, { node: string; type: string }[]>>;
  active: boolean;
  settings: {
    executionOrder: string;
  };
  pinData: Record<string, unknown>;
  versionId: string;
}

const NODE_OFFSET_Y = 180;

function createWebhookNode(path: string): N8nNode {
  return {
    id: 'WebhookTrigger',
    name: 'Receive Video Job',
    type: 'n8n-nodes-base.webhook',
    typeVersion: 1,
    position: [280, 200],
    parameters: {
      httpMethod: 'POST',
      path,
      responseMode: 'onReceived',
      responseData: 'allEntries',
      options: {
        returnFullResponse: true
      }
    }
  };
}

function createSystemContextNode(input: GenerateWorkflowInput): N8nNode {
  return {
    id: 'FunctionNormalize',
    name: 'Normalize Input',
    type: 'n8n-nodes-base.function',
    typeVersion: 1,
    position: [580, 200],
    parameters: {
      functionCode: `
const payload = items[0].json || {};
const config = {
  videoUrl: payload.videoUrl || '${input.videoUrl}',
  referenceName: payload.referenceName || '${input.name}',
  transcriptLanguage: payload.transcriptLanguage || '${input.transcriptLanguage}',
  sentimentFocus: '${input.sentimentFocus}',
  sentimentThreshold: ${normalizeThreshold(input.sentimentThreshold)},
  segmentLength: ${input.segmentLength},
  narrativePrompt: \`${(input.narrativePrompt || '').trim()}\`
};

const staticData = this.getWorkflowStaticData('global');
staticData.agentConfig = config;

return [{ json: config }];
      `.trim()
    }
  };
}

function createTranscriptNode(): N8nNode {
  return {
    id: 'WhisperTranscription',
    name: 'Transcribe with Whisper',
    type: 'n8n-nodes-base.openAi',
    typeVersion: 4,
    position: [880, 200],
    parameters: {
      resource: 'audioTranscription',
      operation: 'create',
      model: 'whisper-1',
      binaryPropertyName: 'video',
      additionalFields: {
        temperature: 0,
        prompt: 'Transcribe the provided video accurately and include timestamps if available.',
        responseFormat: 'verboseJson'
      }
    },
    credentials: {
      openAiApi: {
        id: '={{$credentials.openAiApi.id}}'
      }
    }
  };
}

function createDownloadNode(): N8nNode {
  return {
    id: 'DownloadVideo',
    name: 'Download Video',
    type: 'n8n-nodes-base.httpRequest',
    typeVersion: 2,
    position: [880, 200 - NODE_OFFSET_Y],
    parameters: {
      requestMethod: 'GET',
      url: '={{$json["videoUrl"]}}',
      responseFormat: 'file',
      dataPropertyName: 'video',
      options: {
        followRedirect: true
      }
    }
  };
}

function createChunkNode(): N8nNode {
  return {
    id: 'FunctionChunk',
    name: 'Create Segments',
    type: 'n8n-nodes-base.function',
    typeVersion: 1,
    position: [1180, 200],
    parameters: {
      functionCode: `
const transcript = items[0].json;
if (!transcript || !transcript.segments) {
  throw new Error('Transcription did not return structured segments.');
}

const staticData = this.getWorkflowStaticData('global');
const config = staticData.agentConfig || {};
const segmentLength = Number(config.segmentLength) || 30;
const chunks = [];
let currentChunk = [];
let accumulator = 0;

for (const entry of transcript.segments) {
  const duration = entry.end - entry.start;
  if (accumulator + duration > segmentLength && currentChunk.length) {
    chunks.push({
      start: currentChunk[0].start,
      end: currentChunk[currentChunk.length - 1].end,
      text: currentChunk.map((c) => c.text).join(' ').trim()
    });
    currentChunk = [];
    accumulator = 0;
  }

  currentChunk.push(entry);
  accumulator += duration;
}

if (currentChunk.length) {
  chunks.push({
    start: currentChunk[0].start,
    end: currentChunk[currentChunk.length - 1].end,
    text: currentChunk.map((c) => c.text).join(' ').trim()
  });
}

return chunks.map((chunk, index) => ({
  json: {
    ...chunk,
    batchIndex: index,
    sentimentFocus: config.sentimentFocus,
    sentimentThreshold: config.sentimentThreshold,
    narrativePrompt: config.narrativePrompt,
    referenceName: config.referenceName,
    videoUrl: config.videoUrl
  }
}));
      `.trim()
    }
  };
}

function createSentimentNode(focus: SentimentFocus): N8nNode {
  const sentimentPrompt = `
You are a post-production analyst. Evaluate the provided transcript excerpt.
Return JSON with keys: sentiment (positive|neutral|negative|mixed), score (-1..1), 
summary (single sentence), highlight (quote to caption).
Prioritize ${focus} sentiment when describing output.
`;

  return {
    id: 'ChatSentiment',
    name: 'Sentiment Scoring',
    type: 'n8n-nodes-base.openAi',
    typeVersion: 4,
    position: [1480, 200],
    parameters: {
      resource: 'chat',
      operation: 'chat',
      model: 'gpt-4o-mini',
      temperature: 0.2,
      maxTokens: 400,
      messages: [
        {
          role: 'system',
          content: sentimentPrompt.trim()
        },
        {
          role: 'user',
          content:
            'Transcript excerpt:\n{{ $json.text }}\n\nNarrative guidance: {{ $json.narrativePrompt || "Default highlight style" }}\n\nReturn ONLY valid JSON.'
        }
      ],
      responseFormat: 'jsonObject'
    },
    credentials: {
      openAiApi: {
        id: '={{$credentials.openAiApi.id}}'
      }
    }
  };
}

function createDecisionNode(): N8nNode {
  return {
    id: 'FunctionDecide',
    name: 'Select Segments',
    type: 'n8n-nodes-base.function',
    typeVersion: 1,
    position: [1780, 200],
    parameters: {
      functionCode: `
const staticData = this.getWorkflowStaticData('global');
const config = staticData.agentConfig || {};
const focus = config.sentimentFocus || 'positive';
const threshold = Number(config.sentimentThreshold) || 0.5;
const results = [];

for (const item of items) {
  const analysis = item.json.data || item.json;
  if (!analysis) continue;
  const score = Number(analysis.score ?? 0);
  const sentiment = String(analysis.sentiment ?? '').toLowerCase();

  const isMatch =
    (focus === 'positive' && score >= threshold) ||
    (focus === 'negative' && score <= -Math.abs(threshold)) ||
    (focus === 'neutral' && Math.abs(score) <= Math.abs(threshold)) ||
    (focus === 'mixed' && sentiment === 'mixed');

  if (isMatch) {
    results.push({
      start: item.json.start,
      end: item.json.end,
      score,
      sentiment,
      summary: analysis.summary,
      highlight: analysis.highlight,
      batchIndex: item.json.batchIndex
    });
  }
}

return [
  {
    json: {
      focus,
      threshold,
      referenceName: config.referenceName,
      videoUrl: config.videoUrl,
      selections: results
    }
  }
];
      `.trim()
    }
  };
}

function createEdlNode(): N8nNode {
  return {
    id: 'FunctionEDL',
    name: 'Build Edit Decision List',
    type: 'n8n-nodes-base.function',
    typeVersion: 1,
    position: [2080, 200],
    parameters: {
      functionCode: `
const selections = $json.selections || [];
const staticData = this.getWorkflowStaticData('global');
const config = staticData.agentConfig || {};
const reference = config.referenceName;
const videoUrl = config.videoUrl;
const annotated = selections.map((clip, index) => ({
  clipLabel: \`Clip_\${String(index + 1).padStart(3, '0')}\`,
  start: Number(clip.start.toFixed(2)),
  end: Number(clip.end.toFixed(2)),
  duration: Number((clip.end - clip.start).toFixed(2)),
  score: Number(clip.score.toFixed(3)),
  sentiment: clip.sentiment,
  highlight: clip.highlight,
  summary: clip.summary
}));

const ffmpeg = annotated.length
  ? annotated
      .map(
        (clip) =>
          \`ffmpeg -ss \${clip.start} -i "\${videoUrl}" -t \${clip.duration} -c copy \${clip.clipLabel}.mp4\`
      )
      .join(' && ')
  : 'echo "No matching clips were identified for the selected sentiment focus."';

return [
  {
    json: {
      referenceName: reference,
      focus: $json.focus,
      threshold: $json.threshold,
      selections: annotated,
      instructions: {
        description: 'Run the commands to render the clips that match the sentiment focus.',
        commands: ffmpeg,
        notes: [
          'Ensure ffmpeg is installed on the worker executing this workflow.',
          'Use the generated clip files to assemble the final highlight reel.'
        ]
      }
    }
  }
];
      `.trim()
    }
  };
}

function createRespondNode(): N8nNode {
  return {
    id: 'RespondWebhook',
    name: 'Return Edit Decision List',
    type: 'n8n-nodes-base.respondToWebhook',
    typeVersion: 1,
    position: [2380, 200],
    parameters: {
      responseMode: 'responseNode',
      responseData: 'json',
      options: {
        responseContentType: 'application/json'
      }
    }
  };
}

export function createSentimentCutWorkflow(input: GenerateWorkflowInput): N8nWorkflow {
  const path = slugify(input.name || 'sentiment-cut');
  const focusLabel = titleCase(input.sentimentFocus);

  const nodes = [
    createWebhookNode(path),
    createSystemContextNode(input),
    createDownloadNode(),
    createTranscriptNode(),
    createChunkNode(),
    createSentimentNode(input.sentimentFocus),
    createDecisionNode(),
    createEdlNode(),
    createRespondNode()
  ];

  const connections = {
    'Receive Video Job': {
      main: [
        {
          node: 'Normalize Input',
          type: 'main'
        }
      ]
    },
    'Normalize Input': {
      main: [
        {
          node: 'Download Video',
          type: 'main'
        }
      ]
    },
    'Download Video': {
      main: [
        {
          node: 'Transcribe with Whisper',
          type: 'main'
        }
      ]
    },
    'Transcribe with Whisper': {
      main: [
        {
          node: 'Create Segments',
          type: 'main'
        }
      ]
    },
    'Create Segments': {
      main: [
        {
          node: 'Sentiment Scoring',
          type: 'main'
        }
      ]
    },
    'Sentiment Scoring': {
      main: [
        {
          node: 'Select Segments',
          type: 'main'
        }
      ]
    },
    'Select Segments': {
      main: [
        {
          node: 'Build Edit Decision List',
          type: 'main'
        }
      ]
    },
    'Build Edit Decision List': {
      main: [
        {
          node: 'Return Edit Decision List',
          type: 'main'
        }
      ]
    }
  };

  return {
    name: `${titleCase(input.name)} • ${focusLabel} Sentiment Agent`,
    nodes,
    connections,
    active: false,
    settings: {
      executionOrder: 'v0'
    },
    pinData: {},
    versionId: `sentiment-cut-${Date.now()}`
  };
}
