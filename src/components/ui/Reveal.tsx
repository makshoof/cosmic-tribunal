"use client";

import { motion, type HTMLMotionProps } from "framer-motion";
import { useTribunal } from "@/components/providers/TribunalProvider";

type RevealProps = HTMLMotionProps<"div"> & {
  delay?: number;
  y?: number;
  once?: boolean;
};

/** Fades a block in as it enters the viewport. Honours the reduced-motion setting. */
export function Reveal({ delay = 0, y = 22, once = true, children, ...rest }: RevealProps) {
  const { state } = useTribunal();
  const reduced = state.settings.reducedMotion;
  return (
    <motion.div
      initial={reduced ? false : { opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once, amount: 0.2 }}
      transition={{ duration: reduced ? 0 : 0.9, delay: reduced ? 0 : delay, ease: [0.22, 1, 0.36, 1] }}
      {...rest}
    >
      {children}
    </motion.div>
  );
}
