"use client";
import { ArrowDown, ArrowUpRight, Plus } from "lucide-react";
import { useLibrary } from "@/components/layout/SiteShell";
import {
  GridBackground,
  SegmentedCTA,
  SectionLabel,
  SectionHeading,
  BrutalistButton,
  Typography,
} from "@/components/ui/system";
import { subjects } from "@/data/library";
export default function Home() {
  const open = useLibrary();
  return (
    <main id="main">
      <GridBackground dark className="hero">
        <div className="panel-edge type-label">
          <span>[ PANEL 01 / THE KNOWLEDGE SYSTEM ]</span>
          <span>
            EST. 2026 <Plus size={13} />
          </span>
        </div>
        <div className="hero-content">
          <span className="hero-sticker type-label">
            THE KNOWLEDGE SYSTEM / 001
          </span>
          <Typography as="h1" role="hero">
            LEARN TO
            <br />
            <span>UNDERSTAND.</span>
          </Typography>
          <div className="hero-byline type-label">
            <span /> MATH/OS <span />
          </div>
          <Typography role="subtitle">
            An independent archive of mathematics, programming,
            <br className="desktop-break" /> electronics and intelligent
            systems.
          </Typography>
          <SegmentedCTA onClick={open} />
        </div>
        <div className="hero-bottom type-label">
          <span>FOUR DISCIPLINES. ONE CONNECTED SYSTEM.</span>
          <a href="#about">
            SCROLL TO DISCOVER <ArrowDown size={16} />
          </a>
          <span>01 — 02</span>
        </div>
      </GridBackground>
      <GridBackground id="about" className="about">
        <div className="section-strip type-label">
          <span>[ PANEL 02 / INTRODUCTION ]</span>
          <span>
            ABOUT MATH/OS <Plus size={16} />
          </span>
        </div>
        <div className="about-content">
          <div className="about-statement">
            <SectionLabel>INDEPENDENT / OPEN TO READ</SectionLabel>
            <SectionHeading>
              KNOWLEDGE
              <br />
              IS BUILT.
              <br />
              <span className="highlight">NOT GIVEN.</span>
            </SectionHeading>
            <p className="type-small">
              For the curious. For the builders.
              <br />
              For the ones who ask why.
            </p>
            <span className="statement-mark" aria-hidden="true">
              ↳
            </span>
          </div>
          <div className="about-details">
            <Typography role="subtitle">
              A place to connect the dots.
            </Typography>
            <Typography>
              MATH/OS is a personal knowledge archive built around a simple
              idea: understanding comes from taking things apart, asking better
              questions, and putting them back together.
            </Typography>
            <Typography>
              Detailed explanations, mathematical derivations, code, and
              technical notes. Organized to be explored. Written to be
              understood.
            </Typography>
            <ul className="subject-summary" aria-label="Archive disciplines">
              {subjects.map((subject, i) => (
                <li key={subject.id}>
                  <span className="subject-number type-label">0{i + 1}</span>
                  <span className="type-list-title">{subject.title}</span>
                </li>
              ))}
            </ul>
            <BrutalistButton onClick={open}>
              DISCOVER THE LIBRARY <ArrowUpRight size={20} />
            </BrutalistButton>
          </div>
        </div>
        <div className="about-bottom type-label">
          <span>NO SHORTCUTS. JUST UNDERSTANDING.</span>
          <span>AN EVER-EVOLVING ARCHIVE ↗</span>
        </div>
      </GridBackground>
    </main>
  );
}
