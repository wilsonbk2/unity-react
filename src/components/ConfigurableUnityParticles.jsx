import { SCENE_REGISTRY } from '../scenes/sceneRegistry.js';

import { useEffect, useState } from "react";

import UnityWebGLScene from "./UnityWebGLScene";

import {
  getSceneAtProgress,
} from "../scenes/scenePresets";

import {
  getSceneParticleAppearance,
  subscribeParticleAppearance,
} from "../webgl/particles/particleAppearance";

export default function ConfigurableUnityParticles({
  progress = 0,
  particleCount = 20000,
  ...props
}) {
  const [capacity, setCapacity] = useState(() => {
    // Reserve the journey's existing maximum at mount. A direct Foundation
    // bookmark must not remount the particle system when Chaos needs more slots.
    const requested = Math.max(...SCENE_REGISTRY.map(scene =>
      getSceneParticleAppearance(scene.id).particleCount));

    return requested > particleCount
      ? 50000
      : particleCount;
  });

  useEffect(() => {
    function updateCapacity() {
      const sceneId = getSceneAtProgress(
        progress
      ).id;

      const requested =
        getSceneParticleAppearance(
          sceneId
        ).particleCount;

      /*
       * Keep the existing buffers when reducing
       * count or making appearance changes.
       *
       * Expand to 50,000 only once when needed.
       */
      setCapacity((current) => {
        if (requested <= current) {
          return current;
        }

        return 50000;
      });
    }

    updateCapacity();

    return subscribeParticleAppearance(
      updateCapacity
    );
  }, [progress]);

  return (
    <UnityWebGLScene
      key={capacity}
      {...props}
      progress={progress}
      particleCount={capacity}
    />
  );
}
