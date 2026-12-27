// Lazy-loaded real-time AI Person Segmenter + Face Landmarker for TemuKuy Photobooth.
// Loads MediaPipe Tasks Vision WASM only when the user enables Virtual Backgrounds or Face Filters,
// and gracefully falls back from GPU -> CPU -> clean non-AI mode on older mobile browsers.

import type { FaceLandmarker, ImageSegmenter } from '@mediapipe/tasks-vision';

const WASM_CDN = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22-rc.20250304/wasm';

let filesetPromise: Promise<Awaited<ReturnType<typeof import('@mediapipe/tasks-vision').FilesetResolver.forVisionTasks>>> | null = null;
let segmenterPromise: Promise<ImageSegmenter | null> | null = null;
let faceLandmarkerPromise: Promise<FaceLandmarker | null> | null = null;

async function getVisionFileset() {
  if (!filesetPromise) {
    filesetPromise = (async () => {
      const vision = await import('@mediapipe/tasks-vision');
      return vision.FilesetResolver.forVisionTasks(WASM_CDN);
    })();
  }
  return filesetPromise;
}

export function getLivePersonSegmenter(): Promise<ImageSegmenter | null> {
  if (segmenterPromise) return segmenterPromise;
  segmenterPromise = (async () => {
    const modelAssetPath =
      'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite';
    try {
      const vision = await import('@mediapipe/tasks-vision');
      const fileset = await getVisionFileset();
      return await vision.ImageSegmenter.createFromOptions(fileset, {
        baseOptions: { modelAssetPath, delegate: 'GPU' },
        runningMode: 'VIDEO',
        outputCategoryMask: false,
        outputConfidenceMasks: true,
      });
    } catch {
      try {
        const vision = await import('@mediapipe/tasks-vision');
        const fileset = await getVisionFileset();
        return await vision.ImageSegmenter.createFromOptions(fileset, {
          baseOptions: { modelAssetPath, delegate: 'CPU' },
          runningMode: 'VIDEO',
          outputCategoryMask: false,
          outputConfidenceMasks: true,
        });
      } catch {
        return null;
      }
    }
  })();
  return segmenterPromise;
}

export function getLiveFaceLandmarker(): Promise<FaceLandmarker | null> {
  if (faceLandmarkerPromise) return faceLandmarkerPromise;
  faceLandmarkerPromise = (async () => {
    const modelAssetPath =
      'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';
    try {
      const vision = await import('@mediapipe/tasks-vision');
      const fileset = await getVisionFileset();
      return await vision.FaceLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath, delegate: 'GPU' },
        runningMode: 'VIDEO',
        numFaces: 1,
        outputFaceBlendshapes: false,
        outputFacialTransformationMatrixes: false,
      });
    } catch {
      try {
        const vision = await import('@mediapipe/tasks-vision');
        const fileset = await getVisionFileset();
        return await vision.FaceLandmarker.createFromOptions(fileset, {
          baseOptions: { modelAssetPath, delegate: 'CPU' },
          runningMode: 'VIDEO',
          numFaces: 1,
          outputFaceBlendshapes: false,
          outputFacialTransformationMatrixes: false,
        });
      } catch {
        return null;
      }
    }
  })();
  return faceLandmarkerPromise;
}
