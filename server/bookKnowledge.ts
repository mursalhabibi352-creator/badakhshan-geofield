import { FIELD_BOOK_CONTENT } from '../src/data/fieldBookContent.ts';
import { UNIVERSITY_BOOK_DATA, type ChapterId } from '../src/data/universityBookData.ts';
import { ATTACHED_PAPERS_DATA } from '../src/data/attachedPapersData.ts';
import {
  DISTRICT_ZONES,
  FAULT_LINES,
  GEOLOGICAL_UNITS,
  MINERAL_DEPOSITS,
  OFFLINE_SECTORS,
  PEAKS_AND_TOWNS,
  RIVERS,
  SIMULATION_ROUTES,
} from '../src/data/badakhshanGeo.ts';
import { GEO_DATA_FA, TRANSLATIONS, type Locale } from '../src/i18n/translations.ts';
import { buildFieldBookMarkdown } from '../src/utils/bookExport.ts';

export type KnowledgeScope = 'all' | ChapterId | 'glossary' | 'references' | 'app';

interface KnowledgeChunk {
  id: string;
  chapterId: ChapterId | 'glossary' | 'references' | 'app';
  chapterLabelEn: string;
  chapterLabelFa: string;
  titleEn: string;
  titleFa: string;
  contentEn: string;
  contentFa: string;
  keywords: string[];
}

function normalizeQuery(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\u200c\u200f\u200e]/g, ' ') // zero-width joiners/markers in Persian
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/sar[- ]?[ei][- ]?sang/g, 'sarysang')
    .replace(/sary[- ]?sang/g, 'sarysang')
    .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenize(text: string): string[] {
  const stopWords = new Set([
    'the', 'and', 'for', 'with', 'that', 'this', 'from', 'are', 'was', 'were',
    'what', 'which', 'who', 'where', 'when', 'how', 'why', 'about', 'into',
    'tell', 'give', 'explain', 'does', 'can', 'could', 'would', 'should',
    'please', 'book', 'chapter', 'section', 'in', 'of', 'to', 'on', 'at', 'by', 'is', 'a', 'an', 'it', 'me',
    'در', 'از', 'به', 'با', 'که', 'این', 'آن', 'برای', 'است', 'هست', 'را', 'و', 'یا', 'چی', 'چیست',
    'چطور', 'چگونه', 'کجا', 'کدام', 'درباره', 'بخش', 'فصل', 'کتاب', 'بگو', 'توضیح', 'بده', 'لطفا', 'می', 'شود',
    'های', 'ها', 'یک', 'همه', 'من', 'برایم', 'مرا', 'کن', 'دارد', 'بود', 'شد', 'چه',
  ]);
  return normalizeQuery(text)
    .split(' ')
    .filter((tok) => tok.length >= 2 && !stopWords.has(tok));
}

function buildChapterChunks(): KnowledgeChunk[] {
  const chunks: KnowledgeChunk[] = [];
  const tEn = TRANSLATIONS.en;
  const tFa = TRANSLATIONS.fa;
  const cEn = FIELD_BOOK_CONTENT.en;
  const cFa = FIELD_BOOK_CONTENT.fa;
  const uEn = UNIVERSITY_BOOK_DATA.en;
  const uFa = UNIVERSITY_BOOK_DATA.fa;
  const pEn = ATTACHED_PAPERS_DATA.en;
  const pFa = ATTACHED_PAPERS_DATA.fa;

  const formatAcademicExtras = (cid: ChapterId, loc: Locale): string => {
    const uni = loc === 'fa' ? uFa : uEn;
    const ex = uni.chapters[cid];
    const parts: string[] = [
      `[${loc === 'fa' ? 'سطح دانشگاهی' : 'Academic Level'}: ${ex.yearSem}]`,
      `${loc === 'fa' ? 'اهداف آموزشی' : 'Objectives'}: ${ex.objectives.join(' | ')}`,
      `${loc === 'fa' ? 'جعبه تئوری' : 'Theory Box'} — ${ex.theoryBox.title}${ex.theoryBox.formula ? ` | Formula: ${ex.theoryBox.formula}` : ''}: ${ex.theoryBox.body}`,
      `${loc === 'fa' ? 'کلیدواژه‌ها' : 'Key Terms'}: ${ex.keyTerms.join(', ')}`,
    ];
    if (ex.mcqs.length > 0) {
      parts.push(
        `${loc === 'fa' ? 'سوالات چهارگزینه‌ای و پاسخ تشریحی' : 'MCQs & Explanations'}: ` +
          ex.mcqs
            .map(
              (q, i) =>
                `Q${i + 1}: ${q.question} | Answer: ${['A', 'B', 'C', 'D'][q.correctIndex]}) ${q.options[q.correctIndex]} — ${q.explanation}`
            )
            .join(' ; ')
      );
    }
    if (ex.essays.length > 0) {
      parts.push(
        `${loc === 'fa' ? 'سوالات تشریحی' : 'Essay Prompts'}: ` +
          ex.essays.map((e) => `${e.prompt} (Rubric: ${e.rubric})`).join(' ; ')
      );
    }
    if (ex.practical) {
      parts.push(
        `${loc === 'fa' ? 'تمرین عملی' : 'Practical Problem'}: ${ex.practical.title} — ${ex.practical.statement} | Solution: ${ex.practical.solution}`
      );
    }
    return parts.join('\n');
  };

  // Ch 1: Geography, Projections, Sectors, Rivers, Peaks/Passes
  const ch1EnParts = [
    tEn.book.chapters.ch1.intro,
    ...cEn.ch1.deepParagraphs,
    `Projections: ${cEn.ch1.projectionRows.map((r) => `${r.system}: ${r.detail} (${r.usage})`).join(' | ')}`,
    `Sectors: ${DISTRICT_ZONES.map((z) => {
      const d = cEn.ch1.sectors[z.id];
      return `${z.name} (${z.center[0].toFixed(2)}°N, ${z.center[1].toFixed(2)}°E, ${z.elevationM}m): ${z.focus}. ${d ? `Terrain: ${d.terrain} Season: ${d.season} Geology: ${d.geologyNotes} Targets: ${d.targets}` : ''}`;
    }).join(' || ')}`,
    `Rivers: ${RIVERS.map((r) => {
      const d = cEn.ch1.rivers[r.id];
      return `${r.name}: ${d ? `${d.hydrology} Control: ${d.control} Notes: ${d.fieldNotes}` : ''}`;
    }).join(' || ')}`,
    `Peaks/Passes/Towns: ${PEAKS_AND_TOWNS.map((p) => {
      const d = cEn.ch1.landmarks[p.id];
      return `${p.name} (${p.type}, ${p.elevM}m, ${p.lat.toFixed(2)}°N ${p.lon.toFixed(2)}°E): ${d?.significance ?? ''}`;
    }).join(' | ')}`,
    formatAcademicExtras('ch1', 'en'),
  ];
  const ch1FaParts = [
    tFa.book.chapters.ch1.intro,
    ...cFa.ch1.deepParagraphs,
    `سیستم‌های مختصات: ${cFa.ch1.projectionRows.map((r) => `${r.system}: ${r.detail} (${r.usage})`).join(' | ')}`,
    `بخش‌های میدانی: ${DISTRICT_ZONES.map((z) => {
      const loc = GEO_DATA_FA.districtZones[z.id];
      const d = cFa.ch1.sectors[z.id];
      return `${loc?.name ?? z.name} (${z.center[0].toFixed(2)}°N, ${z.center[1].toFixed(2)}°E, ${z.elevationM}m): ${loc?.focus ?? z.focus}. ${d ? `توپوگرافی: ${d.terrain} فصل: ${d.season} زمین‌شناسی: ${d.geologyNotes} اهداف: ${d.targets}` : ''}`;
    }).join(' || ')}`,
    `دریاها: ${RIVERS.map((r) => {
      const d = cFa.ch1.rivers[r.id];
      return `${GEO_DATA_FA.rivers[r.id] ?? r.name}: ${d ? `${d.hydrology} کنترل: ${d.control} نکات: ${d.fieldNotes}` : ''}`;
    }).join(' || ')}`,
    `قله‌ها و کوتل‌ها: ${PEAKS_AND_TOWNS.map((p) => {
      const d = cFa.ch1.landmarks[p.id];
      return `${GEO_DATA_FA.peaksAndTowns[p.id] ?? p.name} (${p.elevM}m): ${d?.significance ?? ''}`;
    }).join(' | ')}`,
    formatAcademicExtras('ch1', 'fa'),
  ];
  chunks.push({
    id: 'ch1',
    chapterId: 'ch1',
    chapterLabelEn: 'Chapter 1',
    chapterLabelFa: 'فصل ۱',
    titleEn: tEn.book.chapters.ch1.title,
    titleFa: tFa.book.chapters.ch1.title,
    contentEn: ch1EnParts.join('\n'),
    contentFa: ch1FaParts.join('\n'),
    keywords: ['utm', 'zone', '42n', '43n', 'sector', 'geography', 'wakhan', 'kokcha', 'panj', 'noshaq', 'fayzabad', 'jurm', 'darvaz', 'ishkashim', 'جغرافیا', 'واخان', 'کوکچه', 'پنج', 'نوشاخ', 'فیض آباد', 'جرم', 'درواز', 'اشکاشم', 'یوتی‌ام'],
  });

  // Ch 2: Stratigraphy & 7 Geological Units
  chunks.push({
    id: 'ch2',
    chapterId: 'ch2',
    chapterLabelEn: 'Chapter 2',
    chapterLabelFa: 'فصل ۲',
    titleEn: tEn.book.chapters.ch2.title,
    titleFa: tFa.book.chapters.ch2.title,
    contentEn: [
      tEn.book.chapters.ch2.intro,
      ...cEn.ch2.deepParagraphs,
      ...GEOLOGICAL_UNITS.map((u) => {
        const m = cEn.ch2.units[u.id];
        return `Unit ${u.code} — ${u.name} (${u.age}): Lithology=${u.lithology}. ${u.description} ${m ? `Tectonic: ${m.tectonicSetting} Assemblage: ${m.assemblage} Recognition: ${m.fieldRecognition} Contacts: ${m.contacts} Economic: ${m.economicSignificance} Localities: ${m.keyLocalities}` : ''}`;
      }),
      formatAcademicExtras('ch2', 'en'),
    ].join('\n'),
    contentFa: [
      tFa.book.chapters.ch2.intro,
      ...cFa.ch2.deepParagraphs,
      ...GEOLOGICAL_UNITS.map((u) => {
        const loc = GEO_DATA_FA.geologyUnits[u.id];
        const m = cFa.ch2.units[u.id];
        return `واحد ${u.code} — ${loc?.name ?? u.name} (${loc?.age ?? u.age}): سنگ‌شناسی=${loc?.lithology ?? u.lithology}. ${loc?.description ?? u.description} ${m ? `تکتونیک: ${m.tectonicSetting} مجموعه کانی: ${m.assemblage} تشخیص: ${m.fieldRecognition} تماس‌ها: ${m.contacts} اقتصادی: ${m.economicSignificance} محل‌ها: ${m.keyLocalities}` : ''}`;
      }),
      formatAcademicExtras('ch2', 'fa'),
    ].join('\n'),
    keywords: ['stratigraphy', 'lithology', 'gneiss', 'marble', 'slate', 'granitoid', 'alluvium', 'glacial', 'carbonate', 'ar-prg', 'prm', 'pzms', 'mzgr', 'mzc', 'qal', 'qgl', 'چینه‌شناسی', 'گنیس', 'مرمر', 'اسلیت', 'گرانیتوئید', 'آبرفت', 'یخچالی', 'واحد'],
  });

  // Ch 3: Tectonics & Faults
  chunks.push({
    id: 'ch3',
    chapterId: 'ch3',
    chapterLabelEn: 'Chapter 3',
    chapterLabelFa: 'فصل ۳',
    titleEn: tEn.book.chapters.ch3.title,
    titleFa: tFa.book.chapters.ch3.title,
    contentEn: [
      tEn.book.chapters.ch3.intro,
      ...cEn.ch3.deepParagraphs,
      ...FAULT_LINES.map((f) => {
        const m = cEn.ch3.faults[f.id];
        return `Fault ${f.name} (${f.faultType}): ${f.description} ${m ? `Geometry: ${m.geometry} Fabrics: ${m.fabrics} Geomorph: ${m.geomorphology} Metallogeny: ${m.metallogeny} Hazards: ${m.hazards}` : ''}`;
      }),
      formatAcademicExtras('ch3', 'en'),
    ].join('\n'),
    contentFa: [
      tFa.book.chapters.ch3.intro,
      ...cFa.ch3.deepParagraphs,
      ...FAULT_LINES.map((f) => {
        const loc = GEO_DATA_FA.faultLines[f.id];
        const m = cFa.ch3.faults[f.id];
        return `گسل ${loc?.name ?? f.name} (${f.faultType}): ${loc?.description ?? f.description} ${m ? `هندسه: ${m.geometry} فابریک: ${m.fabrics} ژئومورفولوژی: ${m.geomorphology} کانی‌زایی: ${m.metallogeny} خطرات: ${m.hazards}` : ''}`;
      }),
      formatAcademicExtras('ch3', 'fa'),
    ].join('\n'),
    keywords: ['fault', 'thrust', 'shear', 'tectonics', 'pamir', 'suture', 'zebak', 'central badakhshan', 'earthquake', 'seismic', 'گسل', 'راندگی', 'برش', 'تکتونیک', 'پامیر', 'زیباک', 'زلزله', 'درز'],
  });

  // Ch 4: Mineral Deposits
  chunks.push({
    id: 'ch4',
    chapterId: 'ch4',
    chapterLabelEn: 'Chapter 4',
    chapterLabelFa: 'فصل ۴',
    titleEn: tEn.book.chapters.ch4.title,
    titleFa: tFa.book.chapters.ch4.title,
    contentEn: [
      tEn.book.chapters.ch4.intro,
      ...cEn.ch4.deepParagraphs,
      ...MINERAL_DEPOSITS.map((d) => {
        const m = cEn.ch4.deposits[d.id];
        return `Deposit ${d.name} (${d.commodity}, ${d.status}, ${d.lat.toFixed(3)}°N ${d.lon.toFixed(3)}°E, ${d.elevationM}m): Host=${d.hostRock}. ${d.notes} ${m ? `Ore/Gangue: ${m.oreAndGangue} Genesis: ${m.genesis} Control: ${m.structuralControl} Pathfinders: ${m.pathfinders} Access: ${m.accessAndStatus}` : ''}`;
      }),
      formatAcademicExtras('ch4', 'en'),
    ].join('\n'),
    contentFa: [
      tFa.book.chapters.ch4.intro,
      ...cFa.ch4.deepParagraphs,
      ...MINERAL_DEPOSITS.map((d) => {
        const loc = GEO_DATA_FA.mineralDeposits[d.id];
        const m = cFa.ch4.deposits[d.id];
        return `کانسار ${loc?.name ?? d.name} (${loc?.commodity ?? d.commodity}, ${d.status}, ${d.lat.toFixed(3)}°N ${d.lon.toFixed(3)}°E, ${d.elevationM}m): میزبان=${loc?.hostRock ?? d.hostRock}. ${loc?.notes ?? d.notes} ${m ? `کانه‌سنگ و باطله: ${m.oreAndGangue} پیدایش: ${m.genesis} کنترل: ${m.structuralControl} ردیاب‌ها: ${m.pathfinders} دسترسی: ${m.accessAndStatus}` : ''}`;
      }),
      formatAcademicExtras('ch4', 'fa'),
    ].join('\n'),
    keywords: ['lapis', 'lazuli', 'sarysang', 'ruby', 'spinel', 'gold', 'iron', 'copper', 'skarn', 'deposit', 'mineral', 'لاجورد', 'لعل', 'یاقوت', 'اسپینل', 'طلا', 'آهن', 'مس', 'اسکارن', 'کانسار', 'معدن'],
  });

  // Ch 5: IUGS Classification & Mineral ID
  chunks.push({
    id: 'ch5',
    chapterId: 'ch5',
    chapterLabelEn: 'Chapter 5',
    chapterLabelFa: 'فصل ۵',
    titleEn: tEn.book.chapters.ch5.title,
    titleFa: tFa.book.chapters.ch5.title,
    contentEn: [
      tEn.book.chapters.ch5.intro,
      ...cEn.ch5.deepParagraphs,
      `IUGS Classes: ${Object.entries(cEn.ch5.classes).map(([k, v]) => `${k}: ${v.overview} Recognition: ${v.fieldRecognition} Examples: ${v.badakhshanExamples}`).join(' || ')}`,
      `Mineral ID Table: ${Object.entries(cEn.ch5.minerals).map(([k, v]) => `${k}: H=${v.hardness}, Cleavage=${v.cleavage}, Luster=${v.luster}, Test=${v.fieldTest}, Range=${v.typicalRange}`).join(' | ')}`,
      formatAcademicExtras('ch5', 'en'),
    ].join('\n'),
    contentFa: [
      tFa.book.chapters.ch5.intro,
      ...cFa.ch5.deepParagraphs,
      `رده‌های IUGS: ${Object.entries(cFa.ch5.classes).map(([k, v]) => `${k}: ${v.overview} تشخیص: ${v.fieldRecognition} نمونه‌ها: ${v.badakhshanExamples}`).join(' || ')}`,
      `جدول شناسایی کانی‌ها: ${Object.entries(cFa.ch5.minerals).map(([k, v]) => `${k}: سختی=${v.hardness}, رخ=${v.cleavage}, جلا=${v.luster}, آزمایش=${v.fieldTest}, بازه=${v.typicalRange}`).join(' | ')}`,
      formatAcademicExtras('ch5', 'fa'),
    ].join('\n'),
    keywords: ['iugs', 'qapf', 'qap', 'granite', 'granodiorite', 'tonalite', 'basalt', 'gabbro', 'quartz', 'feldspar', 'plagioclase', 'mica', 'ternary', 'mineralogy', 'گرانیت', 'گرانودیوریت', 'تونالیت', 'بازالت', 'گابرو', 'کوارتز', 'فلدسپات', 'پلاژیوکلاز', 'میکا', 'مثلث', 'سنگ‌شناسی', 'کانی'],
  });

  // Ch 6: Structural Geology & Strike/Dip
  chunks.push({
    id: 'ch6',
    chapterId: 'ch6',
    chapterLabelEn: 'Chapter 6',
    chapterLabelFa: 'فصل ۶',
    titleEn: tEn.book.chapters.ch6.title,
    titleFa: tFa.book.chapters.ch6.title,
    contentEn: [
      tEn.book.chapters.ch6.intro,
      ...cEn.ch6.deepParagraphs,
      `Structures: ${cEn.ch6.structuresRows.map((r) => `${r.feature} (${r.symbol}): ${r.measure} — ${r.significance}`).join(' | ')}`,
      `Dip classes: ${cEn.ch6.dipClasses.map((d) => `${d.range} ${d.term}: ${d.example}`).join(' | ')}`,
      `Pitfalls: ${cEn.ch6.pitfalls.join(' | ')}`,
      formatAcademicExtras('ch6', 'en'),
    ].join('\n'),
    contentFa: [
      tFa.book.chapters.ch6.intro,
      ...cFa.ch6.deepParagraphs,
      `ساختارها: ${cFa.ch6.structuresRows.map((r) => `${r.feature} (${r.symbol}): ${r.measure} — ${r.significance}`).join(' | ')}`,
      `طبقه‌بندی شیب: ${cFa.ch6.dipClasses.map((d) => `${d.range} ${d.term}: ${d.example}`).join(' | ')}`,
      `اشتباهات رایج: ${cFa.ch6.pitfalls.join(' | ')}`,
      formatAcademicExtras('ch6', 'fa'),
    ].join('\n'),
    keywords: ['strike', 'dip', 'rhr', 'right hand rule', 'clinometer', 'stereonet', 'schmidt', 'rose diagram', 'foliation', 'lineation', 'apparent dip', 'declination', 'امتداد', 'شیب', 'دست راست', 'کلینومتر', 'استریونت', 'گل‌سرخی', 'فولیاسیون', 'خط‌وارگی', 'شیب ظاهری', 'انحراف مغناطیسی'],
  });

  // Ch 7: Offline Packs, Routes & Field Workflows
  chunks.push({
    id: 'ch7',
    chapterId: 'ch7',
    chapterLabelEn: 'Chapter 7',
    chapterLabelFa: 'فصل ۷',
    titleEn: tEn.book.chapters.ch7.title,
    titleFa: tFa.book.chapters.ch7.title,
    contentEn: [
      tEn.book.chapters.ch7.intro,
      ...cEn.ch7.deepParagraphs,
      `Offline Packs: ${OFFLINE_SECTORS.map((s) => {
        const d = cEn.ch7.packs[s.id];
        return `${s.name} (Z${s.minZoom}-${s.maxZoom}): ${d?.purpose ?? ''} Coverage: ${d?.coverage ?? ''}`;
      }).join(' | ')}`,
      `Routes: ${SIMULATION_ROUTES.map((r) => {
        const d = cEn.ch7.routes[r.id];
        return `${r.name}: ${d?.summary ?? ''} Highlights: ${d?.geologyHighlights ?? ''} Logistics: ${d?.logistics ?? ''}`;
      }).join(' | ')}`,
      formatAcademicExtras('ch7', 'en'),
    ].join('\n'),
    contentFa: [
      tFa.book.chapters.ch7.intro,
      ...cFa.ch7.deepParagraphs,
      `بسته‌های آفلاین: ${OFFLINE_SECTORS.map((s) => {
        const loc = GEO_DATA_FA.offlineSectors[s.id];
        const d = cFa.ch7.packs[s.id];
        return `${loc?.name ?? s.name} (Z${s.minZoom}-${s.maxZoom}): ${d?.purpose ?? ''} پوشش: ${d?.coverage ?? ''}`;
      }).join(' | ')}`,
      `مسیرهای شبیه‌سازی: ${SIMULATION_ROUTES.map((r) => {
        const d = cFa.ch7.routes[r.id];
        return `${r.name}: ${d?.summary ?? ''} نکات: ${d?.geologyHighlights ?? ''} تدارکات: ${d?.logistics ?? ''}`;
      }).join(' | ')}`,
      formatAcademicExtras('ch7', 'fa'),
    ].join('\n'),
    keywords: ['offline', 'pwa', 'indexeddb', 'tile', 'cache', 'gps', 'track', 'sync', 'firestore', 'simulation', 'route', 'آفلاین', 'نقشه', 'ذخیره', 'جی‌پی‌اس', 'مسیر', 'همگام‌سازی'],
  });

  // Ch 8: Field Station Logbook & Worksheet
  chunks.push({
    id: 'ch8',
    chapterId: 'ch8',
    chapterLabelEn: 'Chapter 8',
    chapterLabelFa: 'فصل ۸',
    titleEn: tEn.book.chapters.ch8.title,
    titleFa: tFa.book.chapters.ch8.title,
    contentEn: [
      tEn.book.chapters.ch8.intro,
      ...cEn.ch8.deepParagraphs,
      `Worksheet columns: ${cEn.ch8.worksheetCols.join(', ')}`,
      formatAcademicExtras('ch8', 'en'),
    ].join('\n'),
    contentFa: [
      tFa.book.chapters.ch8.intro,
      ...cFa.ch8.deepParagraphs,
      `ستون‌های کاربرگ میدانی: ${cFa.ch8.worksheetCols.join('، ')}`,
      formatAcademicExtras('ch8', 'fa'),
    ].join('\n'),
    keywords: ['logbook', 'worksheet', 'geojson', 'csv', 'export', 'station', 'photo', 'outcrop', 'دفترچه', 'کاربرگ', 'خروجی', 'ایستگاه', 'عکس', 'رخنمون', 'یادداشت'],
  });

  // Ch 9: Rare-Metal Pegmatites (Evdokimov & Yosufzai, 2025)
  chunks.push({
    id: 'ch9',
    chapterId: 'ch9',
    chapterLabelEn: 'Chapter 9',
    chapterLabelFa: 'فصل ۹',
    titleEn: pEn.ch9.title,
    titleFa: pFa.ch9.title,
    contentEn: [
      pEn.ch9.subtitle,
      pEn.ch9.sourceNote,
      ...pEn.ch9.leadParagraphs,
      `Pegmatite Belts: ${pEn.ch9.belts.map((b) => `${b.belt} (${b.lengthKm} km, ${b.massif}): ${b.fieldsNote}`).join(' | ')}`,
      `Intrusive Phases: ${pEn.ch9.intrusivePhases.map((r) => `${r.code} ${r.phase} (${r.age}): ${r.lithology} — ${r.metallogenicRole}`).join(' | ')}`,
      `${pEn.ch9.alingarBoxTitle}: ${pEn.ch9.alingarBoxBody}`,
      `Zoning Stages: ${pEn.ch9.zoningStages.map((z) => `Stage ${z.stage} ${z.name} (${z.position}): ${z.minerals} — ${z.economicRole}`).join(' | ')}`,
      formatAcademicExtras('ch9', 'en'),
    ].join('\n'),
    contentFa: [
      pFa.ch9.subtitle,
      pFa.ch9.sourceNote,
      ...pFa.ch9.leadParagraphs,
      `کمربندهای پگماتیتی: ${pFa.ch9.belts.map((b) => `${b.belt} (${b.lengthKm} km, ${b.massif}): ${b.fieldsNote}`).join(' | ')}`,
      `فازهای نفوذی: ${pFa.ch9.intrusivePhases.map((r) => `${r.code} ${r.phase} (${r.age}): ${r.lithology} — ${r.metallogenicRole}`).join(' | ')}`,
      `${pFa.ch9.alingarBoxTitle}: ${pFa.ch9.alingarBoxBody}`,
      `زون‌بندی: ${pFa.ch9.zoningStages.map((z) => `مرحله ${z.stage} ${z.name} (${z.position}): ${z.minerals} — ${z.economicRole}`).join(' | ')}`,
      formatAcademicExtras('ch9', 'fa'),
    ].join('\n'),
    keywords: ['pegmatite', 'lithium', 'spodumene', 'tantalum', 'niobium', 'cesium', 'pollucite', 'beryl', 'kunzite', 'tourmaline', 'alingar', 'eshkashim', 'kokcha', 'zoning', 'rare metal', 'پگماتیت', 'لیتیوم', 'اسپودومن', 'تانتالوم', 'نیوبیوم', 'سزیم', 'پولوسیت', 'بریل', 'کونزیت', 'تورمالین', 'الینگار', 'اشکاشم', 'زون‌بندی', 'فلزات نادر'],
  });

  // Ch 10: USGS Gold AOI & OFR 02-110 Catalog (ALL 34 Badakhshan records!)
  chunks.push({
    id: 'ch10',
    chapterId: 'ch10',
    chapterLabelEn: 'Chapter 10',
    chapterLabelFa: 'فصل ۱۰',
    titleEn: pEn.ch10.title,
    titleFa: pFa.ch10.title,
    contentEn: [
      pEn.ch10.subtitle,
      pEn.ch10.sourceNote,
      ...pEn.ch10.leadParagraphs,
      `Gold AOI Subareas: ${pEn.ch10.aoiSubareas.map((s) => `${s.name} (${s.areaKm2} km2, ${s.position}): ${s.foldingStyle} | Deposits: ${s.depositTypes} | Prospects: ${s.keyProspects}`).join(' || ')}`,
      `${pEn.ch10.wekaTitle}: ${pEn.ch10.wekaBody} Adits: ${pEn.ch10.wekaAdits.map((a) => `Adit ${a.adit}: ${a.orebodyWidthM}m / ${a.mineralizedWidthM}m @ ${a.gradeGtAu} g/t Au (${a.comments})`).join(' | ')}`,
      `ALL 34 Badakhshan USGS OFR 02-110 Records:\n${pEn.ch10.catalogRecords.map((r, i) => `${i + 1}. ${r.name} [${r.category}] | ${r.commodity} | ${r.lat}, ${r.lon} | Host: ${r.hostAge} ${r.hostRock} | Minerals: ${r.minerals} | Grade/Size: ${r.gradeSize} | Status: ${r.status} | Notes: ${r.notes}`).join('\n')}`,
      `Commodity Codes: ${pEn.ch10.commodityCodes.map((cc) => `${cc.code}=${cc.label}`).join(', ')}`,
      formatAcademicExtras('ch10', 'en'),
    ].join('\n'),
    contentFa: [
      pFa.ch10.subtitle,
      pFa.ch10.sourceNote,
      ...pFa.ch10.leadParagraphs,
      `زیرناحیه‌های طلا: ${pFa.ch10.aoiSubareas.map((s) => `${s.name} (${s.areaKm2} km2, ${s.position}): ${s.foldingStyle} | ذخایر: ${s.depositTypes} | کانسارها: ${s.keyProspects}`).join(' || ')}`,
      `${pFa.ch10.wekaTitle}: ${pFa.ch10.wekaBody} تونل‌ها: ${pFa.ch10.wekaAdits.map((a) => `تونل ${a.adit}: ضخامت ${a.orebodyWidthM}m / ${a.mineralizedWidthM}m با عیار ${a.gradeGtAu} g/t Au (${a.comments})`).join(' | ')}`,
      `تمام ۳۴ محل کاتالوگ بدخشان USGS OFR 02-110:\n${pFa.ch10.catalogRecords.map((r, i) => `${i + 1}. ${r.name} [${r.category}] | ${r.commodity} | ${r.lat}, ${r.lon} | میزبان: ${r.hostAge} ${r.hostRock} | کانی‌ها: ${r.minerals} | عیار/اندازه: ${r.gradeSize} | وضعیت: ${r.status} | یادداشت: ${r.notes}`).join('\n')}`,
      `کدهای ماده معدنی: ${pFa.ch10.commodityCodes.map((cc) => `${cc.code}=${cc.label}`).join(', ')}`,
      formatAcademicExtras('ch10', 'fa'),
    ].join('\n'),
    keywords: ['usgs', 'ofr', '02-110', '03a', 'catalog', '34', 'weka dur', 'adit', 'furmorah', 'syakh jar', 'chilkonshar', 'vekadur', 'sarysang', 'kuh-i-lal', 'sanglich', 'bosh-kunak', 'peat', 'terrace', 'gold aoi', 'کاتالوگ', 'ویکادور', 'فورموراه', 'سیاه جار', 'چلکنشار', 'ویکادور', 'سرسنگ', 'کوه لعل', 'سنگلیچ', 'بوش کونک', 'پیت', 'تراس', 'طلا', 'آهن'],
  });

  // Glossary
  chunks.push({
    id: 'glossary',
    chapterId: 'glossary',
    chapterLabelEn: 'Reference A: Glossary',
    chapterLabelFa: 'مرجع الف: واژه‌نامه',
    titleEn: uEn.labels.glossaryTitle,
    titleFa: uFa.labels.glossaryTitle,
    contentEn: uEn.glossary.map((g) => `- ${g.termEn} (${g.termFa}): ${g.definition}`).join('\n'),
    contentFa: uFa.glossary.map((g) => `- ${g.termFa} (${g.termEn}): ${g.definition}`).join('\n'),
    keywords: ['glossary', 'definition', 'term', 'meaning', 'واژه', 'واژه‌نامه', 'تعریف', 'معنی', 'اصطلاح'],
  });

  // References / Bibliography
  chunks.push({
    id: 'references',
    chapterId: 'references',
    chapterLabelEn: 'Reference B: Bibliography',
    chapterLabelFa: 'مرجع ب: منابع و مآخذ',
    titleEn: uEn.labels.referencesTitle,
    titleFa: uFa.labels.referencesTitle,
    contentEn: uEn.references.map((r, i) => `${i + 1}. [${r.tag}] ${r.citation}`).join('\n'),
    contentFa: uFa.references.map((r, i) => `${i + 1}. [${r.tag}] ${r.citation}`).join('\n'),
    keywords: ['reference', 'citation', 'author', 'bibliography', 'paper', 'pdf', 'منبع', 'مآخذ', 'کتابنامه', 'مقاله', 'نویسنده'],
  });

  // App features & tools guide
  chunks.push({
    id: 'app',
    chapterId: 'app',
    chapterLabelEn: 'App Guide',
    chapterLabelFa: 'راهنمای اپلیکیشن',
    titleEn: 'Badakhshan GeoField Features & Tools',
    titleFa: 'امکانات و ابزارهای بدخشان ژئوفیلد',
    contentEn:
      'Badakhshan GeoField includes: (1) Interactive Leaflet map with Satellite, Topographic, Offline Relief, and Street layers, 7 geological formations, faults, mineral deposits, and all 34 USGS OFR 02-110 sites linked bidirectionally to Chapter 10. (2) Field Note Editor with GPS auto-fill, interactive draggable QAPF ternary diagram (Plutonic & Volcanic), IUGS rock classification, modal mineralogy percentages summing to 100%, digital Strike & Dip clinometer using device sensors, and offline compressed outcrop photos (1280px JPEG in IndexedDB) with zoomable lightbox. (3) Stereonet & Rose Diagram modal (lower-hemisphere Schmidt equal-area net, great circles, poles, 15° bidirectional strike rose diagram, mean strike, resultant R, SVG/CSV export). (4) GPS Track Recorder & route simulation with elevation gain/loss. (5) Comprehensive 10-chapter bilingual 4-year university textbook with live search, chapter bookmarks, 30 MCQs, essays, practical exercises, 20-minute Timed Final Exam, print/PDF, and Markdown download. (6) Full PWA offline support and optional Firebase Google Sign-In auto-sync.',
    contentFa:
      'اپلیکیشن بدخشان ژئوفیلد شامل این بخش‌هاست: (۱) نقشه تعاملی با لایه‌های ماهواره‌ای، توپوگرافی، ناهمواری آفلاین، خیابانی، ۷ واحد زمین‌شناسی، گسل‌ها، کانسارها و تمام ۳۴ محل کاتالوگ USGS OFR 02-110 متصل به فصل ۱۰ کتاب. (۲) ویرایشگر یادداشت میدانی با GPS خودکار، مثلث تعاملی قابل کشیدن QAPF (پلووتونیک و آتشفشانی)، رده‌بندی IUGS، درصد کانی‌ها، کلینومتر دیجیتال امتداد و شیب با حسگرهای گوشی، و ذخیره آفلاین عکس‌های فشرده شده رخنمون با لایت‌باکس بزرگ‌نمایی. (۳) استریونت اشمیت هم‌مساحت و نمودار گل‌سرخی امتداد (۱۵ درجه‌ای، میانگین امتداد، قدرت محوری R، خروجی SVG و CSV). (۴) ثبت مسیر GPS و شبیه‌سازی مسیرها. (۵) کتاب جامع ۱۰ فصلی دانشگاهی دوزبانه (دوره ۴ ساله) با جستجوی زنده، نشانه‌گذاری فصول، ۳۰ سوال چهارگزینه‌ای، سوالات تشریحی و عملی، آزمون زمان‌دار ۲۰ دقیقه‌ای، چاپ PDF و دانلود Markdown. (۶) قابلیت PWA آفلاین و همگام‌سازی ابری اختیاری با Google Sign-In.',
    keywords: ['app', 'how to use', 'feature', 'tool', 'stereonet', 'qapf', 'clinometer', 'pwa', 'offline', 'exam', 'bookmark', 'search', 'اپلیکیشن', 'ابزار', 'استفاده', 'چطور کار', 'آزمون', 'نشانک', 'جستجو', 'نصب'],
  });

  return chunks;
}

const ALL_CHUNKS = buildChapterChunks();

export function getMasterOutline(locale: Locale): string {
  const isFa = locale === 'fa';
  const lines = [
    isFa ? 'فهرست کامل کتاب و بخش‌ها:' : 'Complete Textbook & App Outline:',
    ...ALL_CHUNKS.map((ch) =>
      isFa ? `- [${ch.chapterLabelFa}] ${ch.titleFa}` : `- [${ch.chapterLabelEn}] ${ch.titleEn}`
    ),
  ];
  return lines.join('\n');
}

export interface RetrievedContext {
  selectedChapterIds: string[];
  contextText: string;
}

export function retrieveBookContext(params: {
  query: string;
  locale: Locale;
  scope: KnowledgeScope;
  maxChars?: number;
}): RetrievedContext {
  const { query, locale, scope, maxChars = 28000 } = params;
  const isFa = locale === 'fa';

  // If user explicitly pinned a chapter scope, prioritize it in full first
  if (scope !== 'all') {
    const pinned = ALL_CHUNKS.find((ch) => ch.id === scope);
    if (pinned) {
      const pinnedText = isFa ? pinned.contentFa : pinned.contentEn;
      // Also attach up to 1 extra relevant chunk (e.g. glossary or cross-referenced chapter)
      const tokens = tokenize(query);
      const secondary = ALL_CHUNKS.filter((c) => c.id !== scope)
        .map((c) => ({ chunk: c, score: scoreChunk(c, tokens, query) }))
        .filter((x) => x.score >= 4)
        .sort((a, b) => b.score - a.score)
        .slice(0, 1);

      const parts = [
        `=== ${isFa ? pinned.chapterLabelFa : pinned.chapterLabelEn}: ${isFa ? pinned.titleFa : pinned.titleEn} ===\n${pinnedText}`,
        ...secondary.map(
          (s) =>
            `=== ${isFa ? s.chunk.chapterLabelFa : s.chunk.chapterLabelEn}: ${isFa ? s.chunk.titleFa : s.chunk.titleEn} ===\n${(isFa ? s.chunk.contentFa : s.chunk.contentEn).slice(0, 4500)}`
        ),
      ];
      return {
        selectedChapterIds: [pinned.id, ...secondary.map((s) => s.chunk.id)],
        contextText: parts.join('\n\n').slice(0, maxChars),
      };
    }
  }

  // Open-book search across ALL chunks
  const tokens = tokenize(query);
  const scored = ALL_CHUNKS.map((chunk) => ({
    chunk,
    score: scoreChunk(chunk, tokens, query),
  })).sort((a, b) => b.score - a.score);

  const chosen = scored.filter((s) => s.score > 0).slice(0, 4);
  const finalChunks = chosen.length > 0 ? chosen.map((s) => s.chunk) : [ALL_CHUNKS[0], ALL_CHUNKS[3], ALL_CHUNKS[9]];

  let used = 0;
  const parts: string[] = [];
  const selectedIds: string[] = [];
  const perChunkCap = Math.floor(maxChars / finalChunks.length);

  for (const ch of finalChunks) {
    const raw = isFa ? ch.contentFa : ch.contentEn;
    const header = `=== ${isFa ? ch.chapterLabelFa : ch.chapterLabelEn}: ${isFa ? ch.titleFa : ch.titleEn} ===\n`;
    const budget = Math.min(perChunkCap, maxChars - used);
    if (budget <= 200) break;
    const body = raw.slice(0, budget - header.length);
    parts.push(header + body);
    selectedIds.push(ch.id);
    used += header.length + body.length + 2;
  }

  return {
    selectedChapterIds: selectedIds,
    contextText: parts.join('\n\n'),
  };
}

function scoreChunk(chunk: KnowledgeChunk, tokens: string[], rawQuery: string): number {
  const normQ = normalizeQuery(rawQuery);
  let score = 0;

  // Explicit chapter number mentions (English & Persian digits/words)
  const chNumMatch = chunk.id.match(/^ch(\d+)$/);
  if (chNumMatch) {
    const n = chNumMatch[1];
    const faDigits = n.replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
    const patterns = [`ch ${n}`, `ch${n}`, `chapter ${n}`, `فصل ${n}`, `فصل ${faDigits}`, `بخش ${n}`, `بخش ${faDigits}`];
    if (patterns.some((p) => normQ.includes(p))) {
      score += 40;
    }
  }

  const hayEn = normalizeQuery(`${chunk.titleEn} ${chunk.contentEn}`);
  const hayFa = normalizeQuery(`${chunk.titleFa} ${chunk.contentFa}`);
  const kwHay = normalizeQuery(chunk.keywords.join(' '));

  for (const tok of tokens) {
    if (kwHay.includes(tok)) score += 6;
    if (normalizeQuery(chunk.titleEn).includes(tok) || normalizeQuery(chunk.titleFa).includes(tok)) score += 8;
    // Count occurrences up to 5 to reward dense topical relevance
    const enCount = Math.min(5, countOccurrences(hayEn, tok));
    const faCount = Math.min(5, countOccurrences(hayFa, tok));
    score += enCount + faCount;
  }

  return score;
}

function countOccurrences(haystack: string, needle: string): number {
  if (!needle) return 0;
  let count = 0;
  let idx = 0;
  while ((idx = haystack.indexOf(needle, idx)) !== -1) {
    count++;
    idx += needle.length;
    if (count >= 5) break;
  }
  return count;
}

export function getBookExportSnippet(locale: Locale): string {
  // Keeps reference link available if needed without bloating memory
  return buildFieldBookMarkdown({ locale, pois: [], tracks: [] }).slice(0, 600);
}
