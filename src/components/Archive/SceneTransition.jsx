import { motion } from "motion/react";

function SceneTransition({
  children,
  opacity = 1,
  scale = 1,
  x = 0,
  y = 0,
  rotate = 0,
}) {
  return (
    <motion.div
      className="scene-transition"
      style={{
        opacity,
        scale,
        x,
        y,
        rotate,
      }}
    >
      {children}
    </motion.div>
  );
}

export default SceneTransition;