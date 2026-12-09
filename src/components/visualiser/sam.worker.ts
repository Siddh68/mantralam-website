/// <reference lib="webworker" />
// Segment-anything (SlimSAM, open source) running entirely in the visitor's browser.
// The model files are downloaded from the Hugging Face CDN the first time; the customer's photo
// never leaves the device.
// The library (and its ~27 MB WebAssembly runtime) is fetched from the jsDelivr CDN when the
// visualiser is first opened, so none of it is stored on the website's own hosting.
import type * as TJS from '@huggingface/transformers';

const LIB = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/+esm';
const MODEL = 'Xenova/slimsam-77-uniform';
let T: typeof TJS | null = null;

type Msg =
  | { type: 'embed'; data: Uint8ClampedArray; width: number; height: number }
  | { type: 'segment'; points: { x: number; y: number; label: 0 | 1 }[] };

let model: any = null;
let processor: any = null;
let inputs: any = null;
let embeddings: any = null;

const post = (m: unknown, transfer: Transferable[] = []) => (self as DedicatedWorkerGlobalScope).postMessage(m, transfer);

async function load() {
  if (model && processor) return;
  T ??= (await import(/* @vite-ignore */ LIB)) as typeof TJS;
  T.env.allowLocalModels = false;
  const progress = (p: { status: string; progress?: number; file?: string }) => {
    if (p.status === 'progress' && p.file?.endsWith('.onnx')) post({ type: 'progress', file: p.file, progress: p.progress ?? 0 });
  };
  [model, processor] = await Promise.all([
    T.SamModel.from_pretrained(MODEL, { dtype: 'q8', device: 'wasm', progress_callback: progress }),
    T.AutoProcessor.from_pretrained(MODEL),
  ]);
}

self.onmessage = async (e: MessageEvent<Msg>) => {
  const msg = e.data;
  try {
    if (msg.type === 'embed') {
      await load();
      post({ type: 'status', text: 'Reading your room…' });
      const image = new T!.RawImage(msg.data, msg.width, msg.height, 4).rgb();
      inputs = await (processor as any)(image);
      embeddings = await (model as any).get_image_embeddings(inputs);
      post({ type: 'ready' });
      return;
    }
    if (msg.type === 'segment') {
      if (!embeddings) throw new Error('Image not prepared yet');
      const [rh, rw] = inputs.reshaped_input_sizes[0];
      const n = msg.points.length;
      const input_points = new T!.Tensor('float32', msg.points.flatMap((p) => [p.x * rw, p.y * rh]), [1, 1, n, 2]);
      const input_labels = new T!.Tensor('int64', msg.points.map((p) => BigInt(p.label)), [1, 1, n]);
      const out = await (model as any)({ ...embeddings, input_points, input_labels });
      const masks = await (processor as any).post_process_masks(out.pred_masks, inputs.original_sizes, inputs.reshaped_input_sizes);
      const scores: number[] = Array.from(out.iou_scores.data as Float32Array);
      const best = scores.indexOf(Math.max(...scores));
      const m = masks[0]; // [1, 3, H, W]
      const [, , H, W] = m.dims as number[];
      const all = m.data as Uint8Array | boolean[];
      const mask = new Uint8Array(W * H);
      const off = best * W * H;
      for (let i = 0; i < W * H; i++) mask[i] = all[off + i] ? 255 : 0;
      post({ type: 'mask', mask, width: W, height: H, score: scores[best] }, [mask.buffer]);
    }
  } catch (err) {
    post({ type: 'error', text: err instanceof Error ? err.message : String(err) });
  }
};
