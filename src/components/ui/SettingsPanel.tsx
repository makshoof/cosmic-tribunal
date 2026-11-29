"use client";

import { useEffect, useRef } from "react";
import { useTribunal } from "@/components/providers/TribunalProvider";
import { getAudioEngine } from "@/engine/audio-engine";
import { studioCoverage } from "@/lib/audio/voice-manifest";

function Toggle({ label, checked, onChange, hint }: { label: string; checked: boolean; onChange: () => void; hint?: string }) {
  return (
    <div className="toggle-row">
      <div>
        <span>{label}</span>
        {hint && <p className="meta" style={{ margin: "0.1rem 0 0", fontSize: "0.78rem" }}>{hint}</p>}
      </div>
      <button className="switch" type="button" role="switch" aria-checked={checked} aria-label={label} onClick={onChange} />
    </div>
  );
}

function Slider({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  return (
    <label className="slider-row">
      <span className="label">
        <span>{label}</span>
        <span>{Math.round(value * 100)}%</span>
      </span>
      <input type="range" min={0} max={1} step={0.01} value={value} onChange={(event) => onChange(Number(event.target.value))} />
    </label>
  );
}

export function SettingsPanel() {
  const ref = useRef<HTMLDivElement>(null);
  const { settingsOpen, setSettingsOpen, state, updateSettings } = useTribunal();
  const coverage = studioCoverage();

  useEffect(() => {
    if (!settingsOpen) return;
    const root = ref.current;
    if (!root) return;
    const previous = document.activeElement as HTMLElement | null;
    const focusable = () =>
      Array.from(root.querySelectorAll<HTMLElement>("button, input, a, [href], [tabindex]:not([tabindex='-1'])")).filter(
        (item) => !item.hasAttribute("disabled"),
      );
    focusable()[0]?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Tab") return;
      const items = focusable();
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      previous?.focus();
    };
  }, [settingsOpen]);

  if (!settingsOpen) return null;
  const { settings } = state;

  return (
    <div className="dialog-back" onMouseDown={() => setSettingsOpen(false)}>
      <div
        ref={ref}
        className="dialog stack"
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div style={{ display: "flex", justifyContent: "space-between", gap: "1rem", alignItems: "flex-start" }}>
          <div>
            <p className="kicker">Hearing controls</p>
            <h2 id="settings-title" className="display">
              Sound, captions, motion
            </h2>
          </div>
          <button className="ghost-button" type="button" onClick={() => setSettingsOpen(false)}>
            Close
          </button>
        </div>

        <section>
          <Toggle
            label="Master sound"
            checked={!settings.muted}
            onChange={() => {
              getAudioEngine().unlock();
              updateSettings({ muted: !settings.muted });
            }}
            hint="Music, voices and effects together."
          />
          <Slider label="Master volume" value={settings.master} onChange={(value) => updateSettings({ master: value })} />
          <Slider label="Background music" value={settings.music} onChange={(value) => updateSettings({ music: value })} />
          <Slider label="Dialogue" value={settings.dialogue} onChange={(value) => updateSettings({ dialogue: value })} />
          <Slider label="Sound effects" value={settings.sfx} onChange={(value) => updateSettings({ sfx: value })} />
        </section>

        <section>
          <Toggle label="Subtitles" checked={settings.subtitles} onChange={() => updateSettings({ subtitles: !settings.subtitles })} hint="Every spoken line is also printed on the page." />
          <Toggle
            label="Reduced motion"
            checked={settings.reducedMotion}
            onChange={() => updateSettings({ reducedMotion: !settings.reducedMotion, motionTouched: true })}
            hint="Stops camera moves, rotation and reveals."
          />
          <Toggle label="High contrast" checked={settings.highContrast} onChange={() => updateSettings({ highContrast: !settings.highContrast })} hint="Removes backdrops and raises text contrast." />
        </section>

        <div className="control-cluster">
          <button className="ghost-button" type="button" onClick={() => window.dispatchEvent(new CustomEvent("tribunal:skip"))}>
            Skip scene
          </button>
          <button className="ghost-button" type="button" onClick={() => window.dispatchEvent(new CustomEvent("tribunal:replay"))}>
            Replay scene
          </button>
        </div>

        <p className="meta">
          Keyboard: <kbd>M</kbd> mute, <kbd>C</kbd> captions, <kbd>K</kbd> skip scene, <kbd>R</kbd> replay scene, <kbd>Esc</kbd> close. Shortcuts do
          not fire while you are typing.
        </p>
        <p className="meta">
          Voices: {coverage.recorded} of {coverage.total} fixed lines have a studio recording. The rest use this browser’s speech synthesis, and
          every line is printed on screen regardless. The score is synthesized live in the browser.
        </p>
      </div>
    </div>
  );
}
