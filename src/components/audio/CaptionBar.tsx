"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useTribunal } from "@/components/providers/TribunalProvider";
import { useCaption } from "@/lib/caption-store";

/** Fixed subtitle strip for dialogue spoken inside the chambers. The prologue draws its own. */
export function CaptionBar() {
  const caption = useCaption();
  const { state } = useTribunal();
  const visible = Boolean(caption) && state.settings.subtitles;
  return (
    <div className="caption-bar" aria-live="polite" aria-atomic="true">
      <AnimatePresence>
        {visible && caption && (
          <motion.p
            key={caption.text}
            initial={state.settings.reducedMotion ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
          >
            <span>{caption.speaker}</span>
            {caption.text}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}
