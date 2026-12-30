/**
 * `quickdesign video generate|status|wait|history|models`
 *
 * Wraps four BFF provider families:
 *   sora2    → /api/async-sora2-video/*      (retired upstream 2026-09-23 —
 *                                             status/history/wait only)
 *   kling    → alias of seedance with model kling-4.0 (kie.ai); the fal
 *              /api/async-kling-video/* models are retired
 *   seedance → /api/async-seedance-video/*   (Seedance 2.5 / 2.0, and every
 *                                             other family the BFF routes
 *                                             there: flux-3-*, gemini-omni-video)
 *   ugc      → /api/async-ugc-video/*
 *
 * Subtitle subcommands live in video-subtitle.ts, upscale in video-upscale.ts,
 * replicate in video-replicate.ts, from-url in video-from-url.ts, lipsync in
 * video-lipsync.ts;
 * shared response shapes/extractors in video-shared.ts.
 *
 * Unlike image generation, video endpoints don't expose a separate `/result/:id`
 * route — the result URLs are embedded in the status response. So our poll loop
 * looks for `status === 'completed'` on the status call and pulls the URL from
 * there.
 */
import { Command } from 'commander';
import ora from 'ora';
import { request } from '../client.js';
import { emitJson, fail, note } from '../utils/output.js';
import { pollUntilDone } from '../utils/poll.js';
import { downloadTo } from '../utils/download.js';
import { ensureRemoteUrl, looksLikeLocalPath } from '../utils/upload.js';
import {
  BffStartResponse,
  BffStatusResponse,
  extractFailureMessage,
  extractRequestId,
  extractResultUrl,
} from './video-shared.js';
import { registerVideoSubtitleCommands } from './video-subtitle.js';
import { registerVideoUpscaleCommands } from './video-upscale.js';
import { registerVideoReplicateCommands } from './video-replicate.js';
import { registerVideoFromUrlCommands } from './video-from-url.js';
import { registerVideoLipsyncCommands } from './video-lipsync.js';

type Provider = 'sora2' | 'kling' | 'seedance' | 'ugc';
const PROVIDERS: readonly Provider[] = ['sora2', 'kling', 'seedance', 'ugc'];

function providerRoutes(provider: Provider): {
  i2v?: string; t2v?: string; start?: string; status: string; history: string;
} {
  switch (provider) {
    case 'sora2':
      return {
        i2v: '/api/async-sora2-video/start-image-to-video',
        t2v: '/api/async-sora2-video/start-text-to-video',
        status: '/api/async-sora2-video/status',
        history: '/api/async-sora2-video/history',
      };
    case 'kling':
      // Status/history for jobs started on the retired fal endpoint. New
      // Kling generations go through the Seedance-family routes (see
      // effectiveVideoProvider).
      return {
        status: '/api/async-kling-video/status',
        history: '/api/async-kling-video/history',
      };
    case 'seedance':
      return {
        i2v: '/api/async-seedance-video/start-image-to-video',
        t2v: '/api/async-seedance-video/start-text-to-video',
        status: '/api/async-seedance-video/status',
        history: '/api/async-seedance-video/history',
      };
    case 'ugc':
      return {
        start: '/api/async-ugc-video/start',
        status: '/api/async-ugc-video/status',
        history: '/api/async-ugc-video/history',
      };
  }
}

/**
 * `/start-text-to-video` submits through the fal SDK and only knows the fal
 * text-to-video slugs (`seedance-2.0-t2v`, `flux-3-t2v`); anything else falls
 * back to the legacy Seedance 1.0 model there while still being billed at the
 * requested model's rate. The `-t2v` suffix is the registry's naming contract
 * for those rows, so it is what decides the route.
 */
export function isTextToVideoSlug(model: string): boolean {
  return model.endsWith('-t2v');
}

/** Models that run from a last frame alone. Every other model needs a first frame with it. */
const LAST_FRAME_ONLY_MODELS = new Set(['happywan', 'happywan-prime']);

/** True when `--end-image` was given with nothing it can attach to. */
export function isOrphanEndImage(opts: VideoGenerateOpts): boolean {
  if (!opts.endImage || opts.image) return false;
  const hasRefs =
    toArray(opts.referenceImage).length > 0 ||
    toArray(opts.referenceVideo).length > 0 ||
    toArray(opts.referenceAudio).length > 0;
  // With references the route itself refuses the combination before any credits are spent.
  if (hasRefs) return false;
  return !LAST_FRAME_ONLY_MODELS.has(opts.model ?? '');
}

/**
 * How long `generate --wait` keeps polling when `--timeout` is not given.
 * HappyWan is the slowest model on the platform (the provider advises 28
 * minutes, 16 for Prime); everything else finishes well inside 15.
 */
export function defaultWaitTimeoutMs(model: string | undefined): number {
  if (model === 'happywan') return 1_800_000;
  if (model === 'happywan-prime') return 1_200_000;
  return 900_000;
}

/**
 * Pick the Seedance-family route and body together so they can't disagree.
 *   refs  → i2v  (start-image-to-video accepts image_urls[] / video_urls[] / audio_urls[])
 *   image → i2v  (single imageUrl)
 *   none  → t2v for `*-t2v` slugs; otherwise i2v, which serves a bare prompt
 *           for models that support it (seedance-2.5 on kie) and rejects the
 *           rest with a 400 before any credits are consumed.
 */
export function buildSeedanceRequest(opts: VideoGenerateOpts): {
  route: 'i2v' | 't2v';
  body: Record<string, unknown>;
} {
  const refImages = toArray(opts.referenceImage);
  const refVideos = toArray(opts.referenceVideo);
  const refAudios = toArray(opts.referenceAudio);
  // Audio alone is a valid reference set for the BFF's i2v route.
  const hasRefs = refImages.length > 0 || refVideos.length > 0 || refAudios.length > 0;

  if (hasRefs) {
    return { route: 'i2v', body: {
      prompt: opts.prompt,
      model: opts.model ?? 'seedance-2.0-r2v',
      imageUrl: opts.image,
      end_image_url: opts.endImage,
      image_urls: refImages.length ? refImages : undefined,
      video_urls: refVideos.length ? refVideos : undefined,
      // Voice continuity across multi-segment videos: pass extracted audio
      // from segment 1 as audio_urls reference here, Seedance R2V matches
      // the voice character natively. Beats TTS+lipsync for cost+quality.
      audio_urls: refAudios.length ? refAudios : undefined,
      duration: opts.duration,
      aspect_ratio: opts.aspectRatio,
      resolution: opts.resolution,
      generate_audio: opts.generateAudio,
    } };
  }
  if (opts.image) {
    return { route: 'i2v', body: {
      prompt: opts.prompt,
      imageUrl: opts.image,
      end_image_url: opts.endImage,
      model: opts.model ?? 'seedance-2.0-i2v',
      duration: opts.duration,
      aspect_ratio: opts.aspectRatio,
      resolution: opts.resolution,
      generate_audio: opts.generateAudio,
    } };
  }
  const model = opts.model ?? 'seedance-2.0-t2v';
  return {
    route: isTextToVideoSlug(model) ? 't2v' : 'i2v',
    body: {
      prompt: opts.prompt,
      model,
      // A last frame with no first frame: HappyWan only (see isOrphanEndImage).
      end_image_url: LAST_FRAME_ONLY_MODELS.has(model) ? opts.endImage : undefined,
      duration: opts.duration,
      aspect_ratio: opts.aspectRatio,
      // Both routes read these; the t2v body used to drop them, so
      // `--resolution` and `--no-generate-audio` were silently ignored.
      resolution: opts.resolution,
      generate_audio: opts.generateAudio,
    },
  };
}

/**
 * Kling 4.0 is a kie.ai model served by the registry-driven Seedance-family
 * routes (`/api/async-seedance-video/*`); the fal.ai Kling models the
 * `/api/async-kling-video/*` endpoint ran (2.1 / 2.6 / 3 / O1 Edit) are
 * retired. `--provider kling` stays as an alias: it means the Seedance-family
 * routes with `kling-4.0` as the default model, and the job is polled as
 * provider 'seedance'.
 */
export const KLING_DEFAULT_MODEL = 'kling-4.0';
export function effectiveVideoProvider(provider: Provider): Provider {
  return provider === 'kling' ? 'seedance' : provider;
}

function toArray(v: string | string[] | undefined): string[] {
  if (!v) return [];
  return Array.isArray(v) ? v : [v];
}

export interface VideoGenerateOpts {
  provider: Provider;
  prompt: string;
  image?: string;
  endImage?: string;
  audio?: string;
  referenceImage?: string | string[];
  referenceVideo?: string | string[];
  referenceAudio?: string | string[];
  model?: string;
  duration?: number;
  aspectRatio?: string;
  resolution?: string;
  generateAudio?: boolean;
  wait?: boolean;
  timeout?: number;
  output?: string;
}

export function registerVideoCommands(program: Command): void {
  const video = program.command('video').description('AI video generation (Seedance, Flux 3, Gemini Omni, Kling 4.0, UGC)');

  video
    .command('generate')
    .description('Start a video generation job')
    .requiredOption('--provider <name>', 'Provider: seedance | kling | ugc (seedance also runs flux-3-*, gemini-omni-video, kling-4.0, kling-4.5, muse-video-2, happywan and happywan-prime via --model; kling = seedance with --model kling-4.0; sora2 is retired)')
    .requiredOption('-p, --prompt <text>', 'Prompt')
    .option('--image <url|path>', 'Source image URL or local path (image-to-video modes; auto-uploaded)')
    .option('--end-image <url|path>', 'Last frame URL or local path (with --image; Seedance 2.5 / 2.0 i2v, Flux 3 i2v, Gemini Omni Flash 1.2 i2v ≤ 10 s; auto-uploaded). Kling 4.5 and HappyWan take it too, and HappyWan runs from it alone. Seedance 2.5, Kling 4.5 and HappyWan refuse it together with references; Kling 4.0 and Muse Video 2.0 have no last frame')
    .option('--audio <url|path>', 'Audio URL or local path (ugc only, required; auto-uploaded)')
    .option('--reference-image <url|path>', 'Reference image URL or local path (Seedance 2.5 max 30 / Kling 4.0 max 10 / Kling 4.5 max 9 / Muse Video 2.0 max 20 / HappyWan max 50 / 2.0 r2v max 9; see `video models`; repeatable; auto-uploaded)', collect, [] as string[])
    .option('--reference-video <url|path>', 'Reference video URL or local path (Seedance 2.5 max 3 / Kling 4.0 max 5, each 2-30 s / Muse Video 2.0 max 5, 30 s in total / HappyWan max 10, each 2-45 s, 45 s in total, and their seconds are billed / 2.0 r2v; Kling 4.5 takes none; repeatable; auto-uploaded)', collect, [] as string[])
    .option('--reference-audio <url|path>', 'Reference audio URL or local path (Seedance voice continuity; repeatable, mp3/wav ≤15MB; auto-uploaded)', collect, [] as string[])
    .option('--model <slug>', 'Model slug, e.g. seedance-2.5, kling-4.0, kling-4.5, muse-video-2, happywan, flux-3-t2v, gemini-omni-video. Without it seedance falls back to the 2.0 models and kling to kling-4.0 (see `video models`)')
    .option('--duration <n>', 'Duration in seconds', (v) => parseInt(v, 10))
    .option('--aspect-ratio <ratio>', 'Aspect ratio (9:16 | 16:9 | 1:1 | ...)')
    .option('--resolution <res>', 'Resolution (480p | 720p | 1080p | 4k | auto; see `video models` for what the model offers)')
    // Audio defaults to on for Seedance/Kling/UGC. --no-generate-audio disables.
    .option('--no-generate-audio', 'Disable audio generation (Seedance, HappyWan; Kling 4.0, Kling 4.5 and Muse Video 2.0 always have audio)')
    .option('--wait', 'Block until the job completes', false)
    .option('--timeout <ms>', 'Wait timeout in ms (default 900000; 1800000 for happywan, 1200000 for happywan-prime)', (v) => parseInt(v, 10))
    .option('-o, --output <path>', 'Save the result video to this path (implies --wait)')
    .action(async (opts: VideoGenerateOpts) => {
      try {
        if (!PROVIDERS.includes(opts.provider)) {
          fail(`Unknown provider: ${opts.provider}. Expected one of ${PROVIDERS.join(', ')}.`, 2);
        }
        if (opts.provider === 'sora2') {
          fail(
            'Sora 2 was retired upstream on 2026-09-23. Use --provider seedance --model seedance-2.5 ' +
              '(spoken / UGC) or --model flux-3-t2v / flux-3-i2v (cinematic single shot). ' +
              '`video status|wait|history sora2` still work for existing jobs.',
            2
          );
        }

        // `--provider kling` = the Seedance-family routes with kling-4.0.
        if (opts.provider === 'kling' && !opts.model) opts.model = KLING_DEFAULT_MODEL;

        if (opts.provider !== 'ugc' && isOrphanEndImage(opts)) {
          fail(
            '--end-image needs --image (the first frame). Only happywan and happywan-prime run from a last frame alone. ' +
              'Nothing was started.',
            2
          );
        }

        // Auto-upload local file paths and replace with the resulting public URL.
        // URLs and data: URIs pass through. Done up-front so each builder below
        // sees only URLs.
        const uploadSpin = ora({ text: 'Resolving inputs…', stream: process.stderr });
        const filesToUpload = [
          opts.image,
          opts.endImage,
          opts.audio,
          ...toArray(opts.referenceImage),
          ...toArray(opts.referenceVideo),
          ...toArray(opts.referenceAudio),
        ].filter((s): s is string => typeof s === 'string' && s.length > 0 && looksLikeLocalPath(s));
        if (filesToUpload.length > 0) uploadSpin.start();
        try {
          if (opts.image) opts.image = await ensureRemoteUrl(opts.image);
          if (opts.endImage) opts.endImage = await ensureRemoteUrl(opts.endImage);
          if (opts.audio) opts.audio = await ensureRemoteUrl(opts.audio);
          opts.referenceImage = await Promise.all(
            toArray(opts.referenceImage).map((s) => ensureRemoteUrl(s))
          );
          opts.referenceVideo = await Promise.all(
            toArray(opts.referenceVideo).map((s) => ensureRemoteUrl(s))
          );
          opts.referenceAudio = await Promise.all(
            toArray(opts.referenceAudio).map((s) => ensureRemoteUrl(s))
          );
        } finally {
          if (filesToUpload.length > 0) {
            uploadSpin.succeed(`Uploaded ${filesToUpload.length} local file(s)`);
          }
        }

        const provider = effectiveVideoProvider(opts.provider);
        const routes = providerRoutes(provider);

        let url: string;
        let body: Record<string, unknown>;

        if (provider === 'ugc') {
          if (!opts.image || !opts.audio) {
            fail('UGC requires both --image and --audio URLs.', 2);
          }
          url = routes.start!;
          body = {
            prompt: opts.prompt,
            imageUrl: opts.image,
            audioUrl: opts.audio,
            aspect_ratio: opts.aspectRatio,
            model: opts.model,
          };
        } else {
          // seedance (and the kling alias): the registry-driven family.
          const seedance = buildSeedanceRequest(opts);
          url = seedance.route === 't2v' ? routes.t2v! : routes.i2v!;
          body = seedance.body;
        }

        const shouldWait = opts.wait === true || Boolean(opts.output);

        const start = await request<BffStartResponse>(url, { method: 'POST', body });
        const requestId = extractRequestId(start);
        if (!requestId) {
          fail(`No jobId/request_id in response: ${JSON.stringify(start)}`);
        }

        if (!shouldWait) {
          emitJson({
            provider,
            request_id: requestId,
            status: start.data?.status ?? 'queued',
            estimated_completion_at: start.data?.estimated_completion_at,
            token_cost: start.data?.token_cost,
          });
          return;
        }

        const spin = ora({ text: `Waiting for ${provider} video (${requestId})…`, stream: process.stderr }).start();
        const status = await pollUntilDone<BffStatusResponse>(async () => {
          const s = await request<BffStatusResponse>(`${routes.status}/${requestId}`);
          if (s.data?.status === 'failed') return { done: false, error: extractFailureMessage(s) };
          if (s.data?.status !== 'completed') {
            spin.text = `Waiting for ${provider} (${requestId})… ${s.data?.status ?? '?'}${s.data?.pipeline_stage ? ` · ${s.data.pipeline_stage}` : ''}`;
            return { done: false };
          }
          return { done: true, result: s };
        }, { intervalMs: 3000, timeoutMs: opts.timeout ?? defaultWaitTimeoutMs(opts.model) });
        spin.succeed(`${provider} video ready`);

        const videoUrl = extractResultUrl(status);
        if (!videoUrl) fail(`Result had no video URL: ${JSON.stringify(status)}`);

        if (opts.output) {
          await downloadTo(videoUrl!, opts.output);
          note(`Saved ${opts.output}`);
          emitJson({ provider, request_id: requestId, url: videoUrl, outputPath: opts.output });
        } else {
          emitJson({ provider, request_id: requestId, url: videoUrl });
        }
      } catch (err) { fail(err); }
    });

  video
    .command('status')
    .description('Check a video job status')
    .argument('<provider>', `One of: ${PROVIDERS.join(' | ')}`)
    .argument('<jobId>', 'Job id returned by `generate`')
    .action(async (provider: Provider, jobId: string) => {
      try {
        if (!PROVIDERS.includes(provider)) fail(`Unknown provider: ${provider}`, 2);
        const s = await request<BffStatusResponse>(`${providerRoutes(provider).status}/${jobId}`);
        emitJson(s);
      } catch (err) { fail(err); }
    });

  video
    .command('wait')
    .description('Resume waiting on a previously-started video job and (optionally) save the result')
    .argument('<provider>', `One of: ${PROVIDERS.join(' | ')}`)
    .argument('<jobId>', 'Job id returned by `generate`')
    .option('--timeout <ms>', 'Wait timeout in ms', (v) => parseInt(v, 10), 1_800_000)
    .option('--interval <ms>', 'Poll interval in ms', (v) => parseInt(v, 10), 5_000)
    .option('-o, --output <path>', 'Save the result video to this path')
    .action(async (provider: Provider, jobId: string, opts: { timeout?: number; interval?: number; output?: string }) => {
      try {
        if (!PROVIDERS.includes(provider)) fail(`Unknown provider: ${provider}`, 2);
        const routes = providerRoutes(provider);

        const spin = ora({ text: `Waiting for ${provider} (${jobId})…`, stream: process.stderr }).start();
        const status = await pollUntilDone<BffStatusResponse>(async () => {
          const s = await request<BffStatusResponse>(`${routes.status}/${jobId}`);
          if (s.data?.status === 'failed') return { done: false, error: extractFailureMessage(s) };
          if (s.data?.status !== 'completed') {
            spin.text = `Waiting for ${provider} (${jobId})… ${s.data?.status ?? '?'}${s.data?.pipeline_stage ? ` · ${s.data.pipeline_stage}` : ''}`;
            return { done: false };
          }
          return { done: true, result: s };
        }, { intervalMs: opts.interval, timeoutMs: opts.timeout });
        spin.succeed(`${provider} video ready`);

        const videoUrl = extractResultUrl(status);
        if (!videoUrl) fail(`Result had no video URL: ${JSON.stringify(status)}`);

        if (opts.output) {
          await downloadTo(videoUrl!, opts.output);
          note(`Saved ${opts.output}`);
          emitJson({ provider, request_id: jobId, url: videoUrl, outputPath: opts.output });
        } else {
          emitJson({ provider, request_id: jobId, url: videoUrl });
        }
      } catch (err) { fail(err); }
    });

  video
    .command('history')
    .description("List your video generation jobs for a provider")
    .argument('<provider>', `One of: ${PROVIDERS.join(' | ')}`)
    .option('--limit <n>', 'Limit', (v) => parseInt(v, 10), 20)
    .option('--page <n>', 'Page', (v) => parseInt(v, 10), 1)
    .option('--status <s>', 'Filter by status')
    .action(async (provider: Provider, opts: { limit?: number; page?: number; status?: string }) => {
      try {
        if (!PROVIDERS.includes(provider)) fail(`Unknown provider: ${provider}`, 2);
        const r = await request<unknown>(providerRoutes(provider).history, {
          query: { limit: opts.limit, page: opts.page, status: opts.status },
        });
        emitJson(r);
      } catch (err) { fail(err); }
    });

  registerVideoSubtitleCommands(video);
  registerVideoUpscaleCommands(video);
  registerVideoReplicateCommands(video);
  registerVideoFromUrlCommands(video);
  registerVideoLipsyncCommands(video);

  video
    .command('models')
    .description('List active video models (generate / upscale / post-processing) with cost / durations / aspect ratios')
    .action(async () => {
      try {
        // BFF expects exact category names — fetch all + filter client-side
        // so the agent gets every video_* model in one call (generate +
        // upscale + post-processing).
        const r = await request<{ success?: boolean; data?: Array<{ category?: string }> }>(
          '/api/models',
          { auth: false },
        );
        const data = Array.isArray(r?.data)
          ? r.data.filter((m) => typeof m.category === 'string' && m.category.startsWith('video_'))
          : [];
        emitJson({ success: true, data });
      } catch (err) { fail(err); }
    });
}

function collect(value: string, previous: string[]): string[] {
  return [...previous, value];
}
