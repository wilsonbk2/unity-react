import { defineSceneComposition } from '../scene-runtime/sceneDefinition';

export const sceneComposition = defineSceneComposition({
  id: 'foundation',
  wave: { enabled: true },
  particles: { enabled: true },
});

import {
  motion,
  useTransform,
} from "motion/react";

const systems = [
  {
    id: "powerapps",
    label: "POWER APPS",
    angle: -90,
  },
  {
    id: "sql",
    label: "SQL SERVER",
    angle: -18,
  },
  {
    id: "python",
    label: "PYTHON / ETL",
    angle: 54,
  },
  {
    id: "automation",
    label: "POWER AUTOMATE",
    angle: 126,
  },
  {
    id: "powerbi",
    label: "POWER BI",
    angle: 198,
  },
];

function SystemNode({ system, progress }) {
  const radius = 225;

  const radians =
    (system.angle * Math.PI) / 180;

  const finalX =
    Math.cos(radians) * radius;

  const finalY =
    Math.sin(radians) * radius;

  const x = useTransform(
    progress,
    [0.2, 0.55],
    [0, finalX]
  );

  const y = useTransform(
    progress,
    [0.2, 0.55],
    [0, finalY]
  );

  const opacity = useTransform(
    progress,
    [0.22, 0.42],
    [0, 1]
  );

  const scale = useTransform(
    progress,
    [0.22, 0.5],
    [0.55, 1]
  );

  return (
    <motion.div
      className="foundation-node"
      style={{
        x,
        y,
        opacity,
        scale,
      }}
      whileHover={{
        scale: 1.12,
      }}
    >
      <div className="foundation-node-dot">
        <span />
      </div>

      <div className="foundation-node-label">
        <span>{system.label}</span>
        <small>ACTIVE LAYER</small>
      </div>
    </motion.div>
  );
}

function FoundationConnections({ progress }) {
  const opacity = useTransform(
    progress,
    [0.24, 0.48],
    [0, 0.8]
  );

  const scale = useTransform(
    progress,
    [0.22, 0.55],
    [0.05, 1]
  );

  return (
    <motion.svg
      className="foundation-connections"
      viewBox="0 0 1000 650"
      style={{
        opacity,
        scale,
      }}
    >
      {systems.map((system) => {
        const radians =
          (system.angle * Math.PI) / 180;

        const x =
          500 +
          Math.cos(radians) * 225;

        const y =
          325 +
          Math.sin(radians) * 225;

        return (
          <line
            key={system.id}
            x1="500"
            y1="325"
            x2={x}
            y2={y}
          />
        );
      })}

      <circle
        cx="500"
        cy="325"
        r="225"
      />

      <circle
        cx="500"
        cy="325"
        r="165"
      />
    </motion.svg>
  );
}

function FoundationScene({ progress }) {
  const coreScale = useTransform(
    progress,
    [0.25, 0.55],
    [0.4, 1]
  );

  /*
   * Explicitly rotate exactly one full turn.
   * This prevents UNITY from ending upside down
   * because of an ambiguous interpolation.
   */
  const coreRotate = useTransform(
    progress,
    [0.25, 0.65],
    [0, 360]
  );

  const coreOpacity = useTransform(
    progress,
    [0.25, 0.38],
    [0, 1]
  );

  return (
    <div className="foundation-scene">
      <div className="foundation-grid" />

      <FoundationConnections
        progress={progress}
      />

      <motion.div
        className="foundation-core"
        style={{
          scale: coreScale,
          rotate: coreRotate,
          opacity: coreOpacity,
        }}
      >
        <div className="foundation-core-outer">
          <div className="foundation-core-inner">
            <span>UNITY</span>

            <small>
              CORE SYSTEM
            </small>
          </div>
        </div>
      </motion.div>

      {systems.map((system) => (
        <SystemNode
          key={system.id}
          system={system}
          progress={progress}
        />
      ))}

      <motion.div
        className="foundation-label"
        style={{
          opacity: useTransform(
            progress,
            [0.35, 0.5],
            [0, 1]
          ),
        }}
      >
        <span>FOUNDATION</span>

        <span className="foundation-label-divider" />

        <span>
          ONE SYSTEM / MANY SPECIALIZED LAYERS
        </span>
      </motion.div>
    </div>
  );
}

export default FoundationScene;