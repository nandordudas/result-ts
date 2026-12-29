import { Composition, registerRoot } from 'remotion'

import { FPS, HEIGHT, WIDTH } from './kit.tsx'
import { scenes } from './scenes.tsx'

import '@fontsource/maple-mono/700.css'

const Videos = () =>
  Object.entries(scenes).map(([id, { scene, seconds }]) => (
    <Composition
      key={id} id={id} component={scene} durationInFrames={Math.round(seconds * FPS)} fps={FPS} width={WIDTH} height={HEIGHT}
    />
  ))

registerRoot(Videos)
