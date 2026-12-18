"use client";

import Link from "next/link";
import { CharacterPortrait } from "@/components/characters/CharacterPortrait";
import { ChamberScene } from "@/components/ui/ChamberScene";
import { Reveal } from "@/components/ui/Reveal";
import { characters } from "@/data/characters";
import { evidenceRecords } from "@/data/evidence";
import { studioCoverage } from "@/lib/audio/voice-manifest";

const sources = [
  "Intergovernmental Panel on Climate Change (IPCC)",
  "Food and Agriculture Organization of the United Nations (FAO)",
  "Intergovernmental Science-Policy Platform on Biodiversity and Ecosystem Services (IPBES)",
  "International Renewable Energy Agency (IRENA)",
  "United Nations Environment Programme (UNEP) and its International Resource Panel",
  "World Health Organization (WHO)",
  "Convention on Biological Diversity (CBD)",
  "United Nations Office for Disaster Risk Reduction (UNDRR)",
];

export function AboutChamber() {
  const coverage = studioCoverage();

  return (
    <ChamberScene
      env="about"
      kicker="Nexora · about this work"
      title="An original hearing."
      lede="The Cosmic Tribunal is a cinematic case about guardianship. It uses real public science where it cites a record, and it labels everything else as testimony, illustration, or fiction."
    >
      <div className="split even">
        <Reveal>
          <section className="panel stack" style={{ height: "100%" }}>
            <h2 className="display">What is true in the room</h2>
            <p>
              {evidenceRecords.length} exhibits quote assessments and statistics from public institutions. Each card links to its source document. The
              witness speeches, the court, the three sentences and the time chamber’s index are original fiction and are labelled as such wherever they
              appear.
            </p>
            <ul className="meta" style={{ margin: 0, paddingLeft: "1.1rem", display: "grid", gap: "0.3rem" }}>
              {sources.map((source) => (
                <li key={source}>{source}</li>
              ))}
            </ul>
          </section>
        </Reveal>
        <Reveal delay={0.08}>
          <section className="panel stack" style={{ height: "100%" }}>
            <h2 className="display">The limit</h2>
            <p>
              Nothing in the verdict predicts the climate, the extinction of a species, or the result of a policy. The Time-Reversal Chamber restates
              four slider positions and calls that an illustration, because that is all it is.
            </p>
            <p>
              Chronos is a fictional judicial assistant. When a model is connected it reasons only from the case file; when it is not, the chamber says
              so and offers a prepared demonstration. It is never a legal or scientific authority.
            </p>
            <p>
              The jury counts one ballot per browser. Local ballots are never presented as a worldwide result. A verified aggregate appears only when a
              database is configured on the server.
            </p>
          </section>
        </Reveal>
      </div>

      <section className="section">
        <Reveal className="section-head">
          <h2 className="display">The company</h2>
          <p className="meta">Six original characters. No film’s cast, images or music are used.</p>
        </Reveal>
        <div className="cast-grid">
          {characters.map((character, index) => (
            <Reveal key={character.id} delay={index * 0.06}>
              <div className="cast-card" style={{ cursor: "default" }}>
                <CharacterPortrait id={character.id} animate={false} />
                <div>
                  <p className="kicker plain" style={{ marginBottom: "0.3rem" }}>{character.role}</p>
                  <h3 className="display">{character.name}</h3>
                </div>
                <p className="meta">{character.voice}</p>
                <p style={{ margin: 0, fontSize: "0.95rem", color: "#e6e8ef" }}>“{character.signature}”</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      <div className="split even">
        <Reveal>
          <section className="panel stack" style={{ height: "100%" }}>
            <h2 className="display">Sound and image</h2>
            <p>
              The prologue’s score is an original instrumental piece, synthesized by this project’s own code (no recordings of instruments, no sample
              library, no AI music service) and shipped as one audio file. The music of the chambers is synthesized live in the browser with the Web
              Audio API. Fixed dialogue is pre-generated with
              a text-to-speech studio voice and stored as files ({coverage.recorded} of {coverage.total} lines recorded); lines without a recording, and
              Chronos’s generated opinions when the studio is unavailable, use the browser’s own speech synthesis. Captions are available for every line.
            </p>
            <p>
              Earth textures come from the three.js example set, which is built on NASA imagery. The courtroom is an original architecture rendered in
              real time. If WebGL is unavailable the hearing continues with still imagery.
            </p>
          </section>
        </Reveal>
        <Reveal delay={0.08}>
          <section className="panel stack" style={{ height: "100%" }}>
            <h2 className="display">Privacy</h2>
            <p>
              Progress, settings, challenges and your ballot are kept in this browser’s storage. The only name the court ever sees is the optional one you
              type onto the covenant, and it is used solely to render that document. Questions for Chronos are sent to the server, stripped of
              identifiers, and forwarded to the model with the case file.
            </p>
            <p>Keyboard: M mute · C captions · K skip · R replay · Esc close.</p>
          </section>
        </Reveal>
      </div>

      <div className="chamber-footer">
        <p className="meta">Nexora · The Cosmic Tribunal · Case 001 — The Last Audit of Humanity.</p>
        <div className="control-cluster">
          <Link className="ghost-button" href="/">
            Prologue
          </Link>
          <Link className="ghost-button" href="/evidence">
            Earth
          </Link>
          <Link className="gold-button" href="/jury">
            Jury
          </Link>
        </div>
      </div>
    </ChamberScene>
  );
}
