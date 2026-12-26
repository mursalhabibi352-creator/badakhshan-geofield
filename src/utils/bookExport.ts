import type { ExpeditionTrack, PoiNote } from '../types/geo';
import {
  DISTRICT_ZONES,
  FAULT_LINES,
  GEOLOGICAL_UNITS,
  MINERAL_DEPOSITS,
  OFFLINE_SECTORS,
  PEAKS_AND_TOWNS,
  RIVERS,
  SIMULATION_ROUTES,
} from '../data/badakhshanGeo';
import { FIELD_BOOK_CONTENT } from '../data/fieldBookContent';
import { ATTACHED_PAPERS_DATA } from '../data/attachedPapersData';
import { UNIVERSITY_BOOK_DATA, type ChapterId } from '../data/universityBookData';
import {
  bearingToCardinal,
  computeDipDirectionDeg,
  formatDMS,
  formatDuration,
  formatStrikeDipRhr,
  IUGS_ROCK_CLASSES,
  IUGS_ROCK_NAMES_BY_CLASS,
  latLonToUTM,
} from './geoMath';
import {
  formatMineralSummaryLocalized,
  GEO_DATA_FA,
  localizeSeedNote,
  TRANSLATIONS,
  translateRockName,
  type Locale,
} from '../i18n/translations';

/**
 * Generates a complete, monograph-grade 8-chapter Markdown field book
 * in either Farsi (fa) or English (en), including live user POI notes and GPS tracks.
 */
export function buildFieldBookMarkdown(params: {
  locale: Locale;
  pois: PoiNote[];
  tracks: ExpeditionTrack[];
  generatedAtIso?: string;
}): string {
  const { locale, pois, tracks } = params;
  const t = TRANSLATIONS[locale];
  const b = t.book;
  const c = FIELD_BOOK_CONTENT[locale];
  const isFa = locale === 'fa';
  const dateStr = (params.generatedAtIso ?? new Date().toISOString()).slice(0, 10);

  const lines: string[] = [];

  // Title & Metadata
  lines.push(`# ${b.bookTitle}`);
  lines.push(`> ${b.bookSubtitle}`);
  lines.push('');
  lines.push(`- **${b.editionLabel}** | ${dateStr}`);
  lines.push(
    `- ${b.statsUnits}: ${GEOLOGICAL_UNITS.length} · ${b.statsFaults}: ${FAULT_LINES.length} · ${b.statsDeposits}: ${MINERAL_DEPOSITS.length} · ${b.statsNotes}: ${pois.length} · ${b.statsTracks}: ${tracks.length}`
  );
  lines.push('');

  // Preface
  lines.push(`## ${c.prefaceTitle}`);
  for (const p of c.prefaceParagraphs) {
    lines.push(p);
    lines.push('');
  }

  // Table of Contents
  lines.push(`## ${b.tocTitle}`);
  lines.push(`1. ${b.chapterLabel(1)}: ${b.chapters.ch1.title}`);
  lines.push(`2. ${b.chapterLabel(2)}: ${b.chapters.ch2.title}`);
  lines.push(`3. ${b.chapterLabel(3)}: ${b.chapters.ch3.title}`);
  lines.push(`4. ${b.chapterLabel(4)}: ${b.chapters.ch4.title}`);
  lines.push(`5. ${b.chapterLabel(5)}: ${b.chapters.ch5.title}`);
  lines.push(`6. ${b.chapterLabel(6)}: ${b.chapters.ch6.title}`);
  lines.push(`7. ${b.chapterLabel(7)}: ${b.chapters.ch7.title}`);
  lines.push(`8. ${b.chapterLabel(8)}: ${b.chapters.ch8.title}`);
  lines.push('');

  // Chapter 1: Geography & Field Sectors
  lines.push('---');
  lines.push(`## ${b.chapterLabel(1)}: ${b.chapters.ch1.title}`);
  lines.push(b.chapters.ch1.intro);
  lines.push('');
  for (const p of c.ch1.deepParagraphs) {
    lines.push(p);
    lines.push('');
  }
  lines.push(`### ${c.ch1.projectionHeading}`);
  lines.push(c.ch1.projectionIntro);
  lines.push('');
  for (const row of c.ch1.projectionRows) {
    lines.push(`- **${row.system}:** ${row.detail} (${row.usage})`);
  }
  lines.push('');

  lines.push(`### ${b.chapters.ch1.sectorsHeading}`);
  lines.push(`| ${b.chapters.ch1.colSector} | ${b.chapters.ch1.colCenter} | ${b.chapters.ch1.colElev} | ${b.chapters.ch1.colFocus} |`);
  lines.push('| --- | --- | --- | --- |');
  for (const z of DISTRICT_ZONES) {
    const loc = isFa ? GEO_DATA_FA.districtZones[z.id] : undefined;
    lines.push(
      `| ${loc?.name ?? z.name} | ${z.center[0].toFixed(2)}°N, ${z.center[1].toFixed(2)}°E | ${z.elevationM.toLocaleString()} ${t.tracksPanel.m} | ${loc?.focus ?? z.focus} |`
    );
  }
  lines.push('');

  lines.push(`### ${c.ch1.sectorsDetailHeading}`);
  for (const z of DISTRICT_ZONES) {
    const loc = isFa ? GEO_DATA_FA.districtZones[z.id] : undefined;
    const d = c.ch1.sectors[z.id];
    lines.push(`#### ${loc?.name ?? z.name}`);
    if (d) {
      lines.push(`- **${c.ch1.lblTerrain}:** ${d.terrain}`);
      lines.push(`- **${c.ch1.lblSeason}:** ${d.season}`);
      lines.push(`- **${c.ch1.lblGeology}:** ${d.geologyNotes}`);
      lines.push(`- **${c.ch1.lblTargets}:** ${d.targets}`);
    }
    lines.push('');
  }

  lines.push(`### ${c.ch1.riversDetailHeading}`);
  for (const r of RIVERS) {
    const rName = isFa ? GEO_DATA_FA.rivers[r.id] ?? r.name : r.name;
    const d = c.ch1.rivers[r.id];
    lines.push(`#### ${rName}`);
    if (d) {
      lines.push(`- **${c.ch1.lblHydrology}:** ${d.hydrology}`);
      lines.push(`- **${c.ch1.lblControl}:** ${d.control}`);
      lines.push(`- **${c.ch1.lblFieldNotes}:** ${d.fieldNotes}`);
    }
    lines.push('');
  }

  lines.push(`### ${c.ch1.landmarksDetailHeading}`);
  for (const group of [
    { heading: b.chapters.ch1.peaksHeading, items: PEAKS_AND_TOWNS.filter((x) => x.type === 'peak') },
    { heading: b.chapters.ch1.passesHeading, items: PEAKS_AND_TOWNS.filter((x) => x.type === 'pass') },
    { heading: b.chapters.ch1.townsHeading, items: PEAKS_AND_TOWNS.filter((x) => x.type === 'town') },
  ]) {
    lines.push(`#### ${group.heading}`);
    for (const p of group.items) {
      const name = isFa ? GEO_DATA_FA.peaksAndTowns[p.id] ?? p.name : p.name;
      const d = c.ch1.landmarks[p.id];
      lines.push(`- **${name} (${p.elevM.toLocaleString()} ${t.tracksPanel.m}):** ${d ? `${d.significance} ${d.accessGeo}` : ''}`);
    }
    lines.push('');
  }

  // Chapter 2: Lithostratigraphy
  lines.push('---');
  lines.push(`## ${b.chapterLabel(2)}: ${b.chapters.ch2.title}`);
  lines.push(b.chapters.ch2.intro);
  lines.push('');
  for (const p of c.ch2.deepParagraphs) {
    lines.push(p);
    lines.push('');
  }
  for (const u of GEOLOGICAL_UNITS) {
    const loc = isFa ? GEO_DATA_FA.geologyUnits[u.id] : undefined;
    const d = c.ch2.units[u.id];
    lines.push(`### ${u.code} — ${loc?.name ?? u.name}`);
    lines.push(`- **${b.chapters.ch2.colAge}:** ${loc?.age ?? u.age}`);
    lines.push(`- **${b.chapters.ch2.colLithology}:** ${loc?.lithology ?? u.lithology}`);
    lines.push(`- ${loc?.description ?? u.description}`);
    if (d) {
      lines.push(`- **${c.ch2.lblTectonic}:** ${d.tectonicSetting}`);
      lines.push(`- **${c.ch2.lblAssemblage}:** ${d.assemblage}`);
      lines.push(`- **${c.ch2.lblRecognition}:** ${d.fieldRecognition}`);
      lines.push(`- **${c.ch2.lblContacts}:** ${d.contacts}`);
      lines.push(`- **${c.ch2.lblEconomic}:** ${d.economicSignificance}`);
      lines.push(`- **${c.ch2.lblLocalities}:** ${d.keyLocalities}`);
    }
    lines.push('');
  }

  // Chapter 3: Faults & Tectonics
  lines.push('---');
  lines.push(`## ${b.chapterLabel(3)}: ${b.chapters.ch3.title}`);
  lines.push(b.chapters.ch3.intro);
  lines.push('');
  for (const p of c.ch3.deepParagraphs) {
    lines.push(p);
    lines.push('');
  }
  for (const f of FAULT_LINES) {
    const loc = isFa ? GEO_DATA_FA.faultLines[f.id] : undefined;
    const fType = t.map.faultTypes[f.faultType] ?? f.faultType;
    const d = c.ch3.faults[f.id];
    lines.push(`### ${loc?.name ?? f.name} (${fType})`);
    lines.push(loc?.description ?? f.description);
    lines.push('');
    if (d) {
      lines.push(`- **${c.ch3.lblGeometry}:** ${d.geometry}`);
      lines.push(`- **${c.ch3.lblFabrics}:** ${d.fabrics}`);
      lines.push(`- **${c.ch3.lblGeomorph}:** ${d.geomorphology}`);
      lines.push(`- **${c.ch3.lblMetallogeny}:** ${d.metallogeny}`);
      lines.push(`- **${c.ch3.lblHazards}:** ${d.hazards}`);
      lines.push('');
    }
  }

  // Chapter 4: Mineral Deposits
  lines.push('---');
  lines.push(`## ${b.chapterLabel(4)}: ${b.chapters.ch4.title}`);
  lines.push(b.chapters.ch4.intro);
  lines.push('');
  for (const p of c.ch4.deepParagraphs) {
    lines.push(p);
    lines.push('');
  }
  lines.push(`| ${b.chapters.ch4.colName} | ${b.chapters.ch4.colCommodity} | ${b.chapters.ch4.colStatus} | ${b.chapters.ch4.colCoords} | ${b.chapters.ch4.colHost} |`);
  lines.push('| --- | --- | --- | --- | --- |');
  for (const d of MINERAL_DEPOSITS) {
    const loc = isFa ? GEO_DATA_FA.mineralDeposits[d.id] : undefined;
    const status = t.map.depositStatuses[d.status] ?? d.status;
    lines.push(
      `| ${loc?.name ?? d.name} | ${loc?.commodity ?? d.commodity} | ${status} | ${d.lat.toFixed(4)}°N, ${d.lon.toFixed(4)}°E (${d.elevationM} ${t.tracksPanel.m}) | ${loc?.hostRock ?? d.hostRock} |`
    );
  }
  lines.push('');
  lines.push(`### ${c.ch4.profilesHeading}`);
  for (const d of MINERAL_DEPOSITS) {
    const loc = isFa ? GEO_DATA_FA.mineralDeposits[d.id] : undefined;
    const m = c.ch4.deposits[d.id];
    lines.push(`#### ${loc?.name ?? d.name}`);
    if (m) {
      lines.push(`- **${c.ch4.lblOre}:** ${m.oreAndGangue}`);
      lines.push(`- **${c.ch4.lblGenesis}:** ${m.genesis}`);
      lines.push(`- **${c.ch4.lblControl}:** ${m.structuralControl}`);
      lines.push(`- **${c.ch4.lblPathfinders}:** ${m.pathfinders}`);
      lines.push(`- **${c.ch4.lblAccess}:** ${m.accessAndStatus}`);
    }
    lines.push('');
  }

  // Chapter 5: IUGS & Mineral Composition
  lines.push('---');
  lines.push(`## ${b.chapterLabel(5)}: ${b.chapters.ch5.title}`);
  lines.push(b.chapters.ch5.intro);
  lines.push('');
  for (const p of c.ch5.deepParagraphs) {
    lines.push(p);
    lines.push('');
  }
  lines.push(`### ${c.ch5.classGuideHeading}`);
  for (const cls of IUGS_ROCK_CLASSES) {
    const guide = c.ch5.classes[cls];
    const names = IUGS_ROCK_NAMES_BY_CLASS[cls]
      .map((n) => translateRockName(n, locale))
      .join(isFa ? '، ' : ', ');
    lines.push(`#### ${t.iugsClasses[cls]}`);
    lines.push(guide.overview);
    lines.push(`- **${c.ch5.lblRecognition}:** ${guide.fieldRecognition}`);
    lines.push(`- **${c.ch5.lblExamples}:** ${guide.badakhshanExamples}`);
    lines.push(`- **${b.chapters.ch5.classesHeading}:** ${names}`);
    lines.push('');
  }
  lines.push(`### ${c.ch5.mineralIdHeading}`);
  lines.push(`| ${c.ch5.colMineral} | ${c.ch5.colHardness} | ${c.ch5.colCleavage} | ${c.ch5.colLuster} | ${c.ch5.colTest} | ${c.ch5.colRange} |`);
  lines.push('| --- | --- | --- | --- | --- | --- |');
  for (const key of Object.keys(t.mineralLabels) as (keyof typeof t.mineralLabels)[]) {
    const mi = c.ch5.minerals[key];
    lines.push(`| ${t.mineralLabels[key]} | ${mi.hardness} | ${mi.cleavage} | ${mi.luster} | ${mi.fieldTest} | ${mi.typicalRange} |`);
  }
  lines.push('');
  lines.push(`### ${c.ch5.workedHeading}`);
  for (const s of c.ch5.workedSteps) {
    lines.push(`- ${s}`);
  }
  lines.push('');

  // Chapter 6: Structural Geology (RHR)
  lines.push('---');
  lines.push(`## ${b.chapterLabel(6)}: ${b.chapters.ch6.title}`);
  lines.push(b.chapters.ch6.intro);
  lines.push('');
  for (const p of c.ch6.deepParagraphs) {
    lines.push(p);
    lines.push('');
  }
  lines.push(`### ${b.chapters.ch6.rhrHeading}`);
  for (const pt of b.chapters.ch6.rhrPoints) {
    lines.push(`- ${pt}`);
  }
  lines.push('');
  lines.push(`### ${b.chapters.ch6.protocolHeading}`);
  b.chapters.ch6.protocolSteps.forEach((step, idx) => {
    lines.push(`${idx + 1}. ${step}`);
  });
  lines.push('');
  lines.push(`### ${c.ch6.structuresHeading}`);
  for (const row of c.ch6.structuresRows) {
    lines.push(`- **${row.feature}** (${row.symbol}): ${row.measure} — ${row.significance}`);
  }
  lines.push('');
  lines.push(`### ${c.ch6.dipClassHeading}`);
  for (const row of c.ch6.dipClasses) {
    lines.push(`- **${row.range} — ${row.term}:** ${row.example}`);
  }
  lines.push('');
  lines.push(`### ${c.ch6.pitfallsHeading}`);
  for (const pt of c.ch6.pitfalls) {
    lines.push(`- ${pt}`);
  }
  lines.push('');
  lines.push(`### ${c.ch6.workedDeclHeading}`);
  for (const s of c.ch6.workedDeclSteps) {
    lines.push(`- ${s}`);
  }
  lines.push('');

  // Chapter 7: Offline Operations
  lines.push('---');
  lines.push(`## ${b.chapterLabel(7)}: ${b.chapters.ch7.title}`);
  lines.push(b.chapters.ch7.intro);
  lines.push('');
  for (const p of c.ch7.deepParagraphs) {
    lines.push(p);
    lines.push('');
  }
  lines.push(`### ${c.ch7.packsDetailHeading}`);
  for (const s of OFFLINE_SECTORS) {
    const loc = isFa ? GEO_DATA_FA.offlineSectors[s.id] : undefined;
    const d = c.ch7.packs[s.id];
    const layer = s.recommendedLayer === 'satellite' ? t.offlinePanel.satellite : t.offlinePanel.topo;
    lines.push(`#### ${loc?.name ?? s.name} (${layer}, Z${s.minZoom}–Z${s.maxZoom})`);
    if (d) {
      lines.push(`- **${c.ch7.lblPurpose}:** ${d.purpose}`);
      lines.push(`- **${c.ch7.lblCoverage}:** ${d.coverage}`);
      lines.push(`- **${c.ch7.lblTip}:** ${d.tip}`);
    }
    lines.push('');
  }
  lines.push(`### ${c.ch7.routesDetailHeading}`);
  for (const r of SIMULATION_ROUTES) {
    const loc = isFa ? GEO_DATA_FA.simulationRoutes[r.id] : undefined;
    const d = c.ch7.routes[r.id];
    lines.push(`#### ${loc?.name ?? r.name} (${loc?.district ?? 'Badakhshan'})`);
    if (d) {
      lines.push(`- **${c.ch7.lblSummary}:** ${d.summary}`);
      lines.push(`- **${c.ch7.lblHighlights}:** ${d.geologyHighlights}`);
      lines.push(`- **${c.ch7.lblLogistics}:** ${d.logistics}`);
    }
    lines.push('');
  }
  lines.push(`### ${c.ch7.syncArchHeading}`);
  for (const st of c.ch7.syncArchSteps) {
    lines.push(`- **${st.title}:** ${st.body}`);
  }
  lines.push('');
  lines.push(`### ${c.ch7.safetyHeading}`);
  for (const grp of c.ch7.safetyGroups) {
    lines.push(`#### ${grp.heading}`);
    for (const item of grp.items) {
      lines.push(`- [ ] ${item}`);
    }
    lines.push('');
  }

  // Chapter 8: Field Log Appendix
  lines.push('---');
  lines.push(`## ${b.chapterLabel(8)}: ${b.chapters.ch8.title}`);
  lines.push(b.chapters.ch8.intro);
  lines.push('');
  for (const p of c.ch8.deepParagraphs) {
    lines.push(p);
    lines.push('');
  }
  lines.push(`### ${b.chapters.ch8.notesHeading} (${pois.length})`);
  if (pois.length === 0) {
    lines.push(b.chapters.ch8.noNotes);
  } else {
    pois.forEach((note, idx) => {
      const loc = localizeSeedNote(note, locale);
      const rock = note.iugsRockName ? translateRockName(note.iugsRockName, locale) : loc.rockType;
      const mins = formatMineralSummaryLocalized(note.mineralComposition, locale);
      const utm = latLonToUTM(note.latitude, note.longitude);
      const dmsLat = formatDMS(note.latitude, 'lat');
      const dmsLon = formatDMS(note.longitude, 'lon');
      lines.push(`#### ${idx + 1}. ${loc.title}`);
      lines.push(
        `- **${t.categories[note.category]}** | ${t.syncStates[note.syncStatus]} | ${note.latitude.toFixed(4)}°N, ${note.longitude.toFixed(4)}°E | ${Math.round(note.elevationM)} ${t.tracksPanel.m}`
      );
      lines.push(`- **${c.ch8.lblDms}:** ${dmsLat} ${dmsLon} | **${c.ch8.lblUtm}:** ${utm.zone}${utm.hemisphere} ${Math.round(utm.easting)}E ${Math.round(utm.northing)}N`);
      if (rock) {
        const cls = note.iugsClass ? ` (${t.iugsClasses[note.iugsClass]})` : '';
        lines.push(`- **${note.iugsRockName ? t.map.popupIugs : t.map.popupRock}:** ${rock}${cls}`);
      }
      if (mins) lines.push(`- ${mins}`);
      if (note.strikeDeg !== null && note.dipDeg !== null) {
        const dipDir = computeDipDirectionDeg(note.strikeDeg);
        const card = t.cardinals[bearingToCardinal(dipDir)] ?? bearingToCardinal(dipDir);
        lines.push(
          `- **${t.map.popupStrike} / ${t.map.popupDip}:** ${formatStrikeDipRhr(note.strikeDeg, note.dipDeg)} (${c.ch8.lblDipDir}: ${dipDir}° ${card})`
        );
      }
      if (loc.notes) lines.push(`- ${loc.notes}`);
      lines.push('');
    });
  }

  lines.push(`### ${b.chapters.ch8.tracksHeading} (${tracks.length})`);
  if (tracks.length === 0) {
    lines.push(b.chapters.ch8.noTracks);
  } else {
    lines.push(`| ${b.chapters.ch8.colTrack} | ${b.chapters.ch8.colDist} | ${b.chapters.ch8.colGainLoss} | ${b.chapters.ch8.colPoints} | ${b.chapters.ch8.colDuration} | ${b.chapters.ch8.colSync} |`);
    lines.push('| --- | --- | --- | --- | --- | --- |');
    for (const tr of tracks) {
      lines.push(
        `| ${tr.name} | ${tr.distanceKm.toFixed(2)} ${t.tracksPanel.km} | +${tr.elevationGainM} / -${tr.elevationLossM} ${t.tracksPanel.m} | ${tr.points.length} | ${formatDuration(tr.durationSec)} | ${t.syncStates[tr.syncStatus]} |`
      );
    }
  }
  lines.push('');

  const uni = UNIVERSITY_BOOK_DATA[locale];
  const papers = ATTACHED_PAPERS_DATA[locale];

  const pushChapterAssessment = (chId: ChapterId) => {
    const ex = uni.chapters[chId];
    lines.push(`### ${uni.labels.objectivesTitle} (${ex.yearSem})`);
    for (const o of ex.objectives) lines.push(`- ${o}`);
    lines.push('');
    lines.push(`### ${uni.labels.theoryTitle}: ${ex.theoryBox.title}`);
    if (ex.theoryBox.formula) lines.push(`> \`${ex.theoryBox.formula}\``);
    lines.push(ex.theoryBox.body);
    lines.push('');
    lines.push(`### ${uni.labels.assessmentTitle}`);
    lines.push(`#### ${uni.labels.mcqHeading}`);
    ex.mcqs.forEach((q, qi) => {
      lines.push(`${qi + 1}. ${q.question}`);
      q.options.forEach((opt, oi) => lines.push(`   - ${['A', 'B', 'C', 'D'][oi]}) ${opt}`));
    });
    lines.push('');
    lines.push(`#### ${uni.labels.essayHeading}`);
    ex.essays.forEach((e, ei) => {
      lines.push(`${ei + 1}. ${e.prompt}`);
      lines.push(`   - *${isFa ? 'معیار پاسخ' : 'Rubric'}:* ${e.rubric}`);
    });
    lines.push('');
    if (ex.practical) {
      lines.push(`#### ${uni.labels.practicalHeading}: ${ex.practical.title}`);
      lines.push(ex.practical.statement);
      lines.push(`- **${isFa ? 'راه‌حل' : 'Solution'}:** ${ex.practical.solution}`);
      lines.push('');
    }
  };

  // Curriculum Roadmap
  lines.push('---');
  lines.push(`## ${uni.curriculumTitle}`);
  lines.push(uni.curriculumSubtitle);
  lines.push('');
  for (const yr of uni.curriculumYears) {
    lines.push(`- **${yr.label}:** ${yr.focus} (${yr.chapters.map((ch) => `Ch.${ch.num} ${ch.shortTitle}`).join(' · ')})`);
  }
  lines.push('');

  // Assessments for Chapters 1-8
  lines.push('---');
  lines.push(`## ${isFa ? 'مبانی نظری و سوالات دانشگاهی فصل‌های ۱ تا ۸' : 'Academic Theory & Assessments for Chapters 1–8'}`);
  (['ch1', 'ch2', 'ch3', 'ch4', 'ch5', 'ch6', 'ch7', 'ch8'] as ChapterId[]).forEach((cid, i) => {
    lines.push(`### ${isFa ? `فصل ${i + 1}` : `Chapter ${i + 1}`}`);
    pushChapterAssessment(cid);
  });

  // Chapter 9: Laghman Rare-Metal Pegmatites (2025)
  lines.push('---');
  lines.push(`## ${b.chapterLabel(9)}: ${papers.ch9.title}`);
  lines.push(papers.ch9.subtitle);
  lines.push(`*${papers.ch9.sourceNote}*`);
  lines.push('');
  for (const txt of papers.ch9.leadParagraphs) {
    lines.push(txt);
    lines.push('');
  }
  lines.push(`### ${papers.ch9.beltsTitle}`);
  lines.push(`| ${papers.ch9.beltsHeaders.join(' | ')} |`);
  lines.push(`| ${papers.ch9.beltsHeaders.map(() => '---').join(' | ')} |`);
  for (const r of papers.ch9.belts) {
    lines.push(`| ${r.belt} | ${r.lengthKm} | ${r.massif} | ${r.fieldsNote} |`);
  }
  lines.push('');
  lines.push(`### ${papers.ch9.intrusiveTitle}`);
  lines.push(`| ${papers.ch9.intrusiveHeaders.join(' | ')} |`);
  lines.push(`| ${papers.ch9.intrusiveHeaders.map(() => '---').join(' | ')} |`);
  for (const r of papers.ch9.intrusivePhases) {
    lines.push(`| ${r.code} | ${r.phase} | ${r.age} | ${r.lithology} | ${r.metallogenicRole} |`);
  }
  lines.push('');
  lines.push(`### ${papers.ch9.alingarBoxTitle}`);
  lines.push(papers.ch9.alingarBoxBody);
  lines.push('');
  lines.push(`### ${papers.ch9.zoningTitle}`);
  lines.push(`| ${papers.ch9.zoningHeaders.join(' | ')} |`);
  lines.push(`| ${papers.ch9.zoningHeaders.map(() => '---').join(' | ')} |`);
  for (const z of papers.ch9.zoningStages) {
    lines.push(`| ${z.stage} | ${z.name} | ${z.position} | ${z.minerals} | ${z.economicRole} |`);
  }
  lines.push('');
  pushChapterAssessment('ch9');

  // Chapter 10: USGS Gold AOI & OFR 02-110 Catalog
  lines.push('---');
  lines.push(`## ${b.chapterLabel(10)}: ${papers.ch10.title}`);
  lines.push(papers.ch10.subtitle);
  lines.push(`*${papers.ch10.sourceNote}*`);
  lines.push('');
  for (const txt of papers.ch10.leadParagraphs) {
    lines.push(txt);
    lines.push('');
  }
  lines.push(`### ${papers.ch10.aoiTitle}`);
  lines.push(`| ${papers.ch10.aoiHeaders.join(' | ')} |`);
  lines.push(`| ${papers.ch10.aoiHeaders.map(() => '---').join(' | ')} |`);
  for (const s of papers.ch10.aoiSubareas) {
    lines.push(`| ${s.name} | ${s.areaKm2} | ${s.position} | ${s.foldingStyle} | ${s.depositTypes} | ${s.keyProspects} |`);
  }
  lines.push('');
  lines.push(`### ${papers.ch10.wekaTitle}`);
  lines.push(papers.ch10.wekaBody);
  lines.push(`| ${papers.ch10.wekaHeaders.join(' | ')} |`);
  lines.push(`| ${papers.ch10.wekaHeaders.map(() => '---').join(' | ')} |`);
  for (const a of papers.ch10.wekaAdits) {
    lines.push(`| ${a.adit} | ${a.orebodyWidthM} | ${a.mineralizedWidthM} | ${a.gradeGtAu} | ${a.comments} |`);
  }
  lines.push('');
  lines.push(`### ${papers.ch10.catalogTitle}`);
  lines.push(`| ${papers.ch10.catalogHeaders.join(' | ')} |`);
  lines.push(`| ${papers.ch10.catalogHeaders.map(() => '---').join(' | ')} |`);
  for (const rec of papers.ch10.catalogRecords) {
    lines.push(`| ${rec.name} | ${rec.commodity} | ${rec.lat}, ${rec.lon} | ${rec.hostAge} · ${rec.hostRock} | ${rec.minerals} | ${rec.gradeSize} | ${rec.status} — ${rec.notes} |`);
  }
  lines.push('');
  pushChapterAssessment('ch10');

  // Glossary, References & Answer Key
  lines.push('---');
  lines.push(`## ${uni.labels.glossaryTitle}`);
  for (const g of uni.glossary) {
    lines.push(`- **${g.termFa} (${g.termEn}):** ${g.definition}`);
  }
  lines.push('');
  lines.push('---');
  lines.push(`## ${uni.labels.referencesTitle}`);
  uni.references.forEach((r, i) => lines.push(`${i + 1}. **[${r.tag}]** ${r.citation}`));
  lines.push('');
  lines.push('---');
  lines.push(`## ${uni.labels.answerKeyTitle}`);
  (['ch1', 'ch2', 'ch3', 'ch4', 'ch5', 'ch6', 'ch7', 'ch8', 'ch9', 'ch10'] as ChapterId[]).forEach((cid, i) => {
    const key = uni.chapters[cid].mcqs
      .map((q, qi) => `Q${qi + 1}: ${['A', 'B', 'C', 'D'][q.correctIndex]}`)
      .join(' · ');
    lines.push(`- **${isFa ? `فصل ${i + 1}` : `Chapter ${i + 1}`}:** ${key}`);
  });
  lines.push('');

  return lines.join('\n');
}
