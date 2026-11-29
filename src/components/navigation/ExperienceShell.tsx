"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Captions, Settings, Volume2, VolumeX } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CaptionBar } from "@/components/audio/CaptionBar";
import { chapters } from "@/data/chapters";
import { useTribunal } from "@/components/providers/TribunalProvider";
import { SettingsPanel } from "@/components/ui/SettingsPanel";
import { getAudioEngine } from "@/engine/audio-engine";

export function ExperienceShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { immersive, state, updateSettings, setSettingsOpen } = useTribunal();
  const opened = chapters.filter((chapter) => state.visited[chapter.id]).length;
  const hideChrome = immersive && pathname === "/";
  const current = chapters.find((chapter) => chapter.href === pathname);

  return (
    <>
      <div className="film-grain" aria-hidden="true" />
      <div className="vignette" aria-hidden="true" />
      {hideChrome ? (
        children
      ) : (
        <>
          <a className="skip-link" href="#chamber">
            Skip to chamber
          </a>
          <header className="topbar">
            <Link href="/trial" className="brand">
              <strong>The Cosmic Tribunal</strong>
              <span>Nexora · Case 001</span>
            </Link>
            <nav className="nav-links" aria-label="Chambers">
              {chapters.map((chapter) => (
                <Link
                  key={chapter.id}
                  href={chapter.href}
                  aria-current={pathname === chapter.href ? "page" : undefined}
                  className={state.visited[chapter.id] ? "active" : undefined}
                >
                  <span className="nav-index">{chapter.short}</span>
                  {chapter.label}
                </Link>
              ))}
              <Link href="/about" aria-current={pathname === "/about" ? "page" : undefined}>
                <span className="nav-index">∞</span>
                Nexora
              </Link>
            </nav>
            <div className="top-actions">
              <button
                className="icon-button"
                type="button"
                aria-label={state.settings.muted ? "Unmute" : "Mute"}
                aria-pressed={state.settings.muted}
                onClick={() => {
                  getAudioEngine().unlock();
                  updateSettings({ muted: !state.settings.muted });
                }}
              >
                {state.settings.muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
              </button>
              <button
                className="icon-button"
                type="button"
                aria-label="Toggle subtitles"
                aria-pressed={state.settings.subtitles}
                onClick={() => updateSettings({ subtitles: !state.settings.subtitles })}
              >
                <Captions size={18} />
              </button>
              <button className="icon-button" type="button" aria-label="Open settings" onClick={() => setSettingsOpen(true)}>
                <Settings size={18} />
              </button>
            </div>
          </header>
          <div className="progress-rail" aria-label="Audit progress">
            <span>
              {current ? `${current.short} · ${current.title}` : "Nexora"}
            </span>
            <div className="rail" aria-hidden="true">
              <span style={{ width: `${(opened / chapters.length) * 100}%` }} />
            </div>
            <span>
              {opened} / {chapters.length} chambers · {state.vote ? "Ballot cast" : "Ballot open"}
            </span>
          </div>
          <div className="shell-main">
            <AnimatePresence mode="wait">
              <motion.div
                key={pathname}
                initial={state.settings.reducedMotion ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={state.settings.reducedMotion ? undefined : { opacity: 0 }}
                transition={{ duration: state.settings.reducedMotion ? 0 : 0.6, ease: [0.22, 1, 0.36, 1] }}
              >
                {children}
              </motion.div>
            </AnimatePresence>
          </div>
          <CaptionBar />
        </>
      )}
      <SettingsPanel />
    </>
  );
}
