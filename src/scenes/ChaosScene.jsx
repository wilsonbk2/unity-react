import { defineSceneComposition } from '../scene-runtime/sceneDefinition';

export const sceneComposition = defineSceneComposition({
  id: 'chaos',
  surfaces: [], // D3.2: native core energy replaces the Chaos-only XMB sheets.
  streams: [{ id: 'rim-current', formation: 'supernova-edge' }],
  effects: [{ id: 'optical-shell', renderer: 'canvas2d' },
    { id: 'core-energy', renderer: 'native-particles' }],
});

import {
  motion,
  useTransform,
} from "motion/react";

const nodes = [
  {
    id: "access",
    label: "ACCESS",
    x: -360,
    y: -170,
    size: 70,
    delay: 0,
  },
  {
    id: "lists",
    label: "SHAREPOINT",
    x: 340,
    y: -190,
    size: 66,
    delay: 0.03,
  },
  {
    id: "manual",
    label: "MANUAL",
    x: -440,
    y: 70,
    size: 62,
    delay: 0.07,
  },
  {
    id: "files",
    label: "FILES",
    x: 420,
    y: 90,
    size: 64,
    delay: 0.1,
  },
  {
    id: "legacy",
    label: "LEGACY",
    x: -180,
    y: 260,
    size: 60,
    delay: 0.14,
  },
  {
    id: "process",
    label: "PROCESS",
    x: 220,
    y: 270,
    size: 66,
    delay: 0.18,
  },
];

const particles = Array.from(
  { length: 36 },
  (_, index) => ({
    id: index,

    x:
      ((index * 83) % 760) - 380,

    y:
      ((index * 47) % 500) - 250,

    size:
      index % 4 === 0
        ? 3
        : index % 3 === 0
          ? 2
          : 1,

    duration:
      1.8 + (index % 7) * 0.25,
  })
);

function ChaosNode({ node, progress }) {
  const x = useTransform(
    progress,
    [0, 0.38],
    [node.x, node.x * 0.13]
  );

  const y = useTransform(
    progress,
    [0, 0.38],
    [node.y, node.y * 0.13]
  );

  const scale = useTransform(
    progress,
    [0, 0.22, 0.38],
    [1, 1.05, 0.48]
  );

  const opacity = useTransform(
    progress,
    [0, 0.28, 0.48],
    [0.95, 0.95, 0]
  );

  const rotate = useTransform(
    progress,
    [0, 0.38],
    [0, 90]
  );

  return (
    <motion.div
      className="chaos-node"
      style={{
        x,
        y,
        scale,
        opacity,
        rotate,
        width: node.size,
        height: node.size,
      }}
      whileHover={{
        scale: 1.15,
      }}
    >
      <div className="chaos-node-ring" />

      <div className="chaos-node-inner">
        <span className="chaos-node-pulse" />
        <span>{node.label}</span>
      </div>
    </motion.div>
  );
}

function ChaosConnections({ progress }) {
  const opacity = useTransform(
    progress,
    [0, 0.2, 0.4],
    [0.42, 0.5, 0]
  );

  const scale = useTransform(
    progress,
    [0, 0.38],
    [1, 0.24]
  );

  return (
    <motion.svg
      className="chaos-connections"
      viewBox="0 0 1000 650"
      style={{
        opacity,
        scale,
      }}
    >
      <path d="M150 160 C300 260 350 300 500 325" />
      <path d="M850 140 C700 250 650 290 500 325" />
      <path d="M120 400 C290 370 360 350 500 325" />
      <path d="M880 420 C720 390 650 350 500 325" />
      <path d="M320 560 C380 450 430 390 500 325" />
      <path d="M680 560 C620 450 570 390 500 325" />

      <circle cx="500" cy="325" r="130" />
      <circle cx="500" cy="325" r="190" />
    </motion.svg>
  );
}

function TransformationParticles({ progress }) {
  const opacity = useTransform(
    progress,
    [0.12, 0.25, 0.48],
    [0, 1, 0]
  );

  return (
    <motion.div
      className="transformation-particles"
      style={{ opacity }}
    >
      {particles.map((particle) => {
        const x = useTransform(
          progress,
          [0.12, 0.42],
          [particle.x, 0]
        );

        const y = useTransform(
          progress,
          [0.12, 0.42],
          [particle.y, 0]
        );

        const scale = useTransform(
          progress,
          [0.12, 0.35, 0.48],
          [0.5, 1, 0]
        );

        return (
          <motion.span
            key={particle.id}
            className="transformation-particle"
            style={{
              x,
              y,
              scale,
              width: particle.size,
              height: particle.size,
            }}
            animate={{
              opacity: [0.25, 1, 0.3],
            }}
            transition={{
              duration: particle.duration,
              repeat: Infinity,
            }}
          />
        );
      })}
    </motion.div>
  );
}

function ChaosScene({ progress }) {
  const centerRotate = useTransform(
    progress,
    [0, 0.38],
    [0, 360]
  );

  const centerScale = useTransform(
    progress,
    [0, 0.38],
    [1, 0.7]
  );

  return (
    <div className="chaos-scene">
      <div className="chaos-grid" />

      <ChaosConnections progress={progress} />

      <TransformationParticles
        progress={progress}
      />

      <div className="chaos-center">
        <motion.div
          className="chaos-center-ring"
          style={{
            rotate: centerRotate,
            scale: centerScale,
          }}
        />

        <motion.div
          className="chaos-center-ring-inner"
          style={{
            rotate: useTransform(
              progress,
              [0, 0.38],
              [360, 0]
            ),
          }}
        />

        <div className="chaos-center-core" />
      </div>

      {nodes.map((node) => (
        <ChaosNode
          key={node.id}
          node={node}
          progress={progress}
        />
      ))}

      <div className="chaos-label">
        <span>LEGACY STATE</span>

        <span className="chaos-label-divider" />

        <span>DISCONNECTED SYSTEMS</span>
      </div>
    </div>
  );
}

export default ChaosScene;
