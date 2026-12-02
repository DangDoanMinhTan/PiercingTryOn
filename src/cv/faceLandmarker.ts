import { FaceLandmarker, FilesetResolver } from '@mediapipe/tasks-vision'
import { MODEL_URL, WASM_URL } from '../config'

export type Delegate = 'GPU' | 'CPU'

export interface Tracker {
  landmarker: FaceLandmarker
  delegate: Delegate
}

type Fileset = Awaited<ReturnType<typeof FilesetResolver.forVisionTasks>>

function create(fileset: Fileset, delegate: Delegate) {
  return FaceLandmarker.createFromOptions(fileset, {
    baseOptions: { modelAssetPath: MODEL_URL, delegate },
    runningMode: 'VIDEO',
    numFaces: 1,
    outputFaceBlendshapes: false,
    outputFacialTransformationMatrixes: true,
  })
}

/** Initialises FaceLandmarker on the WebGL GPU delegate, falling back to CPU. */
export async function initFaceLandmarker(): Promise<Tracker> {
  const fileset = await FilesetResolver.forVisionTasks(WASM_URL)
  try {
    return { landmarker: await create(fileset, 'GPU'), delegate: 'GPU' }
  } catch (e) {
    console.warn('GPU delegate failed, falling back to CPU', e)
    return { landmarker: await create(fileset, 'CPU'), delegate: 'CPU' }
  }
}
