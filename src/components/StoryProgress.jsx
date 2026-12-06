import { motion } from "motion/react";

function StoryProgress({ progress }) {
  return (
    <div className="story-progress">
      <motion.div
        className="story-progress-fill"
        style={{ scaleX: progress }}
      />

      <div className="story-progress-glow" />
    </div>
  );
}

export default StoryProgress;