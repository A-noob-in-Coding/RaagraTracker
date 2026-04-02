import React from 'react';
import { motion } from 'framer-motion';

export default function FadeContent({
  children,
  blur = false, // kept for API compat but no longer applies CSS blur (perf)
  duration = 1,
  initialOpacity = 0,
  delay = 0,
  className = '',
  yOffset = 20,
}) {
  return (
    <motion.div
      initial={{ opacity: initialOpacity, y: yOffset }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration, delay, ease: 'easeOut' }}
      style={{ willChange: 'opacity, transform' }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
