import { useEffect, useState } from 'react';
import { BookMarked, GraduationCap, KeyRound, Library, MapPin, ScrollText } from 'lucide-react';
import { ATTACHED_PAPERS_DATA, type BadakhshanOfrRecord } from '../data/attachedPapersData';
import type { ChapterId, UniversityBookLocaleData } from '../data/universityBookData';
import { PegmatiteZoningSvg } from './UniversityDiagrams';
import { ChapterAcademicHeader, ChapterAssessment } from './ChapterAssessment';
import { makeUsgsRecordAnchorId, parseUsgsRecordCoords, USGS_CATEGORY_COLORS } from '../utils/usgsMapLinks';

interface RoadmapProps {
  uni: UniversityBookLocaleData;
  onJump: (id: string) => void;
  totalCorrect: number;
  totalMcqs: number;
}

export function CurriculumRoadmap({ uni, onJump, totalCorrect, totalMcqs }: RoadmapProps) {
  return (
    <section
      id="book-curriculum"
      className="book-card rounded-xl border border-[#E5E9E8] bg-[#F6F7F6] p-5 space-y-4 break-inside-avoid"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E9E8] pb-2.5">
        <div className="flex items-center gap-2">
          <GraduationCap className="w-5 h-5 text-[#143A39] shrink-0" />
          <div>
            <h2 className="text-sm sm:text-base font-bold text-[#142F2E]">{uni.curriculumTitle}</h2>
            <p className="text-xs text-[#617372] mt-0.5">{uni.curriculumSubtitle}</p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#C89B3C]/12 border border-[#C89B3C]/40 text-xs font-semibold text-[#8A6619] font-mono ltr-nums shrink-0 print:hidden">
          {uni.labels.scoreLabel}: {totalCorrect}/{totalMcqs}
        </span>
      </div>
      <div className="grid sm:grid-cols-2 gap-3">
        {uni.curriculumYears.map((yr) => (
          <div key={yr.year} className="rounded-lg border border-[#E5E9E8] bg-white p-3 space-y-2">
            <div className="text-xs font-bold text-[#133432]">{yr.label}</div>
            <p className="text-[11px] text-[#809190] leading-snug">{yr.focus}</p>
            <div className="space-y-1.5 pt-1">
              {yr.chapters.map((ch) => (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => onJump(`book-ch-${ch.num}`)}
                  className="flex w-full items-start justify-between gap-2 px-2.5 py-1.5 rounded text-[11px] bg-[#F3F5F4] hover:bg-[#143A39]/8 border border-[#E5E9E8] hover:border-[#143A39]/40 text-[#142F2E] hover:text-[#133432] cursor-pointer text-start transition-colors"
                >
                  <span className="leading-snug">
                    <span className="font-mono font-bold text-[#143A39] me-1.5">{String(ch.num).padStart(2, '0')}</span>
                    {ch.shortTitle}
                  </span>
                  <span className="text-[10px] text-[#809190] shrink-0 pt-0.5">{ch.sem}</span>
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

interface ExtraChaptersProps {
  locale: 'en' | 'fa';
  uni: UniversityBookLocaleData;
  answers: Record<string, number>;
  onSelectAnswer: (qId: string, idx: number) => void;
  onResetChapter: (chId: ChapterId) => void;
  onShowUsgsOnMap?: (rec: BadakhshanOfrRecord) => void;
  externalCategoryFilter?: 'all' | BadakhshanOfrRecord['category'];
  highlightedRecordName?: string | null;
}

export function UniversityExtraChapters({
  locale,
  uni,
  answers,
  onSelectAnswer,
  onResetChapter,
  onShowUsgsOnMap,
  externalCategoryFilter,
  highlightedRecordName,
}: ExtraChaptersProps) {
  const isFa = locale === 'fa';
  const p = ATTACHED_PAPERS_DATA[locale];
  const [catFilter, setCatFilter] = useState<'all' | BadakhshanOfrRecord['category']>(
    externalCategoryFilter ?? 'all'
  );

  useEffect(() => {
    if (externalCategoryFilter) {
      setCatFilter(externalCategoryFilter);
    }
  }, [externalCategoryFilter]);

  const filteredRecords =
    catFilter === 'all'
      ? p.ch10.catalogRecords
      : p.ch10.catalogRecords.filter((r) => r.category === catFilter);

  const categories = Object.keys(p.ch10.categoryLabels) as BadakhshanOfrRecord['category'][];

  return (
    <>
      {/* CHAPTER 9: RARE-METAL PEGMATITES (Evdokimov & Yosufzai, 2025) */}
      <section id="book-ch-9" className="book-chapter space-y-6 scroll-mt-4">
        <div className="border-b-2 border-[#133432] pb-2">
          <div className="text-xs font-semibold text-[#143A39]">{p.ch9.eyebrow}</div>
          <h2 className="text-xl sm:text-2xl font-bold text-[#142F2E] mt-0.5">{p.ch9.title}</h2>
          <p className="text-xs sm:text-sm text-[#617372] mt-1">{p.ch9.subtitle}</p>
        </div>

        <ChapterAcademicHeader extras={uni.chapters.ch9} labels={uni.labels} isFa={isFa} />

        <div className="rounded-lg border border-[#2E7D5B]/30 bg-[#2E7D5B]/8 px-3.5 py-2.5 text-[11px] text-[#142F2E]">
          {p.ch9.sourceNote}
        </div>

        <div className={`space-y-3 text-sm text-slate-700 ${isFa ? 'leading-[1.9]' : 'leading-7'}`}>
          {p.ch9.leadParagraphs.map((txt, i) => (
            <p key={i}>{txt}</p>
          ))}
        </div>

        {/* Belts Table */}
        <div className="space-y-2 break-inside-avoid">
          <h3 className="text-sm font-bold text-slate-900">{p.ch9.beltsTitle}</h3>
          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full text-xs text-start border-collapse">
              <thead className="bg-slate-100 text-slate-800 border-b border-slate-200">
                <tr>
                  {p.ch9.beltsHeaders.map((h) => (
                    <th key={h} className="px-3 py-2 font-semibold text-start">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {p.ch9.belts.map((row) => (
                  <tr key={row.belt} className="align-top">
                    <td className="px-3 py-2 font-semibold text-slate-900 whitespace-nowrap">{row.belt}</td>
                    <td className="px-3 py-2 font-mono ltr-nums">{row.lengthKm}</td>
                    <td className="px-3 py-2 text-slate-700">{row.massif}</td>
                    <td className="px-3 py-2 text-slate-600">{row.fieldsNote}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Intrusive Phases Table */}
        <div className="space-y-2 break-inside-avoid">
          <h3 className="text-sm font-bold text-slate-900">{p.ch9.intrusiveTitle}</h3>
          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full text-xs text-start border-collapse">
              <thead className="bg-slate-100 text-slate-800 border-b border-slate-200">
                <tr>
                  {p.ch9.intrusiveHeaders.map((h) => (
                    <th key={h} className="px-3 py-2 font-semibold text-start">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {p.ch9.intrusivePhases.map((row) => (
                  <tr key={row.code} className="align-top">
                    <td className="px-3 py-2 font-mono font-bold text-[#133432] ltr-nums whitespace-nowrap">{row.code}</td>
                    <td className="px-3 py-2 font-semibold text-[#142F2E]">{row.phase}</td>
                    <td className="px-3 py-2 text-[#617372] whitespace-nowrap">{row.age}</td>
                    <td className="px-3 py-2 text-[#617372]">{row.lithology}</td>
                    <td className="px-3 py-2 text-[#617372]">{row.metallogenicRole}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Alingar Batholith Box */}
        <div className="rounded-lg border-s-4 border-[#143A39] bg-[#F6F7F6] p-4 break-inside-avoid">
          <h4 className="text-xs font-bold text-[#133432] mb-1">{p.ch9.alingarBoxTitle}</h4>
          <p className={`text-xs text-[#617372] ${isFa ? 'leading-[1.9]' : 'leading-relaxed'}`}>
            {p.ch9.alingarBoxBody}
          </p>
        </div>

        {/* 6-Stage Zoning SVG Diagram */}
        <figure className="rounded-lg border border-[#E5E9E8] bg-white p-3 break-inside-avoid">
          <PegmatiteZoningSvg isFa={isFa} />
        </figure>

        {/* 6-Stage Zoning Table */}
        <div className="space-y-2 break-inside-avoid">
          <h3 className="text-sm font-bold text-[#142F2E]">{p.ch9.zoningTitle}</h3>
          <div className="overflow-x-auto rounded-lg border border-[#E5E9E8]">
            <table className="w-full text-xs text-start border-collapse">
              <thead className="bg-[#F3F5F4] text-[#142F2E] border-b border-[#E5E9E8]">
                <tr>
                  {p.ch9.zoningHeaders.map((h) => (
                    <th key={h} className="px-3 py-2 font-semibold text-start">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E9E8]">
                {p.ch9.zoningStages.map((row) => (
                  <tr key={row.stage} className={`align-top ${row.stage === 6 ? 'bg-[#143A39]/8' : ''}`}>
                    <td className="px-3 py-2 font-mono font-bold text-[#133432] ltr-nums">{row.stage}</td>
                    <td className="px-3 py-2 font-semibold text-[#142F2E]">{row.name}</td>
                    <td className="px-3 py-2 text-[#617372]">{row.position}</td>
                    <td className="px-3 py-2 text-[#617372]">{row.minerals}</td>
                    <td className="px-3 py-2 text-[#617372]">{row.economicRole}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Depth Formations & Steep vs Flat */}
        <div className="grid md:grid-cols-2 gap-4">
          <div className="space-y-2 break-inside-avoid">
            <h3 className="text-sm font-bold text-slate-900">{p.ch9.depthTitle}</h3>
            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full text-[11px] text-start border-collapse">
                <thead className="bg-slate-100 border-b border-slate-200">
                  <tr>
                    {p.ch9.depthHeaders.map((h) => (
                      <th key={h} className="px-2.5 py-2 font-semibold text-start">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {p.ch9.depthFormations.map((row) => (
                    <tr key={row.level}>
                      <td className="px-2.5 py-2 font-mono font-bold">{row.level}</td>
                      <td className="px-2.5 py-2 font-semibold text-slate-900">{row.name}</td>
                      <td className="px-2.5 py-2 font-mono ltr-nums whitespace-nowrap">{row.depth}</td>
                      <td className="px-2.5 py-2 text-slate-600">{row.keyCommodities}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="space-y-2 break-inside-avoid">
            <h3 className="text-sm font-bold text-slate-900">{p.ch9.morphologyTitle}</h3>
            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full text-[11px] text-start border-collapse">
                <thead className="bg-slate-100 border-b border-slate-200">
                  <tr>
                    {p.ch9.morphologyHeaders.map((h) => (
                      <th key={h} className="px-2.5 py-2 font-semibold text-start">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {p.ch9.morphologyRows.map((row) => (
                    <tr key={row.feature} className="align-top">
                      <td className="px-2.5 py-2 font-semibold text-slate-900">{row.feature}</td>
                      <td className="px-2.5 py-2 text-slate-700">{row.steepDikes}</td>
                      <td className="px-2.5 py-2 text-slate-700">{row.flatDikes}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Regional Stratigraphy & Petrogenesis */}
        <div className="space-y-2 break-inside-avoid">
          <h3 className="text-sm font-bold text-slate-900">{p.ch9.stratTitle}</h3>
          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full text-xs text-start border-collapse">
              <thead className="bg-slate-100 border-b border-slate-200">
                <tr>
                  {p.ch9.stratHeaders.map((h) => (
                    <th key={h} className="px-3 py-2 font-semibold text-start">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {p.ch9.stratUnits.map((row) => (
                  <tr key={row.code} className="align-top">
                    <td className="px-3 py-2 font-mono font-bold text-[#133432] ltr-nums whitespace-nowrap">{row.code}</td>
                    <td className="px-3 py-2 text-[#617372] whitespace-nowrap">{row.age}</td>
                    <td className="px-3 py-2 text-[#617372]">{row.lithology}</td>
                    <td className="px-3 py-2 text-[#617372]">{row.metamorphism}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-2 break-inside-avoid">
          <h3 className="text-sm font-bold text-slate-900">{p.ch9.petrogenesisTitle}</h3>
          {p.ch9.petrogenesisParagraphs.map((txt, i) => (
            <p key={i} className={`text-xs text-slate-700 ${isFa ? 'leading-[1.9]' : 'leading-relaxed'}`}>
              {txt}
            </p>
          ))}
        </div>

        <ChapterAssessment
          chapterId="ch9"
          extras={uni.chapters.ch9}
          labels={uni.labels}
          answers={answers}
          onSelectAnswer={onSelectAnswer}
          onResetChapter={onResetChapter}
          isFa={isFa}
        />
      </section>

      {/* CHAPTER 10: USGS BADAKHSHAN GOLD AOI & OFR 02-110 CATALOG */}
      <section id="book-ch-10" className="book-chapter space-y-6 scroll-mt-4">
        <div className="border-b-2 border-[#133432] pb-2">
          <div className="text-xs font-semibold text-[#143A39]">{p.ch10.eyebrow}</div>
          <h2 className="text-xl sm:text-2xl font-bold text-[#142F2E] mt-0.5">{p.ch10.title}</h2>
          <p className="text-xs sm:text-sm text-[#617372] mt-1">{p.ch10.subtitle}</p>
        </div>

        <ChapterAcademicHeader extras={uni.chapters.ch10} labels={uni.labels} isFa={isFa} />

        <div className="rounded-lg border border-[#C89B3C]/40 bg-[#C89B3C]/10 px-3.5 py-2.5 text-[11px] text-[#8A6619] leading-relaxed">
          {p.ch10.sourceNote}
        </div>

        <div className={`space-y-3 text-sm text-slate-700 ${isFa ? 'leading-[1.9]' : 'leading-7'}`}>
          {p.ch10.leadParagraphs.map((txt, i) => (
            <p key={i}>{txt}</p>
          ))}
        </div>

        {/* AOI Subareas */}
        <div className="space-y-2 break-inside-avoid">
          <h3 className="text-sm font-bold text-slate-900">{p.ch10.aoiTitle}</h3>
          <p className="text-xs text-slate-500">{p.ch10.aoiSummary}</p>
          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full text-xs text-start border-collapse">
              <thead className="bg-slate-100 text-slate-800 border-b border-slate-200">
                <tr>
                  {p.ch10.aoiHeaders.map((h) => (
                    <th key={h} className="px-3 py-2 font-semibold text-start">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {p.ch10.aoiSubareas.map((s) => (
                  <tr key={s.name} className="align-top">
                    <td className="px-3 py-2 font-bold text-slate-900 whitespace-nowrap">{s.name}</td>
                    <td className="px-3 py-2 font-mono ltr-nums">{s.areaKm2}</td>
                    <td className="px-3 py-2 text-slate-600">{s.position}</td>
                    <td className="px-3 py-2 text-slate-700">{s.foldingStyle}</td>
                    <td className="px-3 py-2 text-slate-700">{s.depositTypes}</td>
                    <td className="px-3 py-2 text-slate-700">{s.keyProspects}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Weka Dur Case Study + Table 3A-1 */}
        <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 space-y-3 break-inside-avoid">
          <h3 className="text-sm font-bold text-slate-900">{p.ch10.wekaTitle}</h3>
          <p className={`text-xs text-slate-700 ${isFa ? 'leading-[1.9]' : 'leading-relaxed'}`}>
            {p.ch10.wekaBody}
          </p>
          <div className="text-[11px] font-semibold text-slate-700">{p.ch10.wekaTableCaption}</div>
          <div className="overflow-x-auto rounded border border-slate-300 bg-white">
            <table className="w-full text-xs text-start border-collapse">
              <thead className="bg-slate-100 border-b border-slate-200">
                <tr>
                  {p.ch10.wekaHeaders.map((h) => (
                    <th key={h} className="px-3 py-2 font-semibold text-start">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {p.ch10.wekaAdits.map((row) => (
                  <tr key={row.adit} className={row.adit === 3 ? 'bg-amber-50/70 font-semibold' : ''}>
                    <td className="px-3 py-1.5 font-mono ltr-nums">{row.adit}</td>
                    <td className="px-3 py-1.5 font-mono ltr-nums">{row.orebodyWidthM}</td>
                    <td className="px-3 py-1.5 font-mono ltr-nums">{row.mineralizedWidthM}</td>
                    <td className="px-3 py-1.5 font-mono ltr-nums text-amber-900">{row.gradeGtAu}</td>
                    <td className="px-3 py-1.5 text-slate-700">{row.comments}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="rounded border-s-4 border-amber-500 bg-white px-3 py-2 text-xs text-slate-700 leading-relaxed">
            <strong className="text-slate-900">{p.ch10.explorationBoxTitle}: </strong>
            {p.ch10.explorationBoxBody}
          </div>
        </div>

        {/* Curated Badakhshan OFR 02-110 Catalog with Interactive Category Filter */}
        <div className="space-y-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">{p.ch10.catalogTitle}</h3>
            <p className="text-xs text-slate-600 mt-0.5">{p.ch10.catalogSubtitle}</p>
          </div>
          <div className="flex flex-wrap gap-1.5 print:hidden">
            <button
              type="button"
              onClick={() => setCatFilter('all')}
              className={`px-2.5 py-1 rounded text-[11px] font-medium border cursor-pointer ${
                catFilter === 'all'
                  ? 'bg-[#133432] text-white border-[#133432]'
                  : 'bg-white text-[#617372] border-[#E5E9E8] hover:bg-[#F3F5F4]'
              }`}
            >
              {isFa ? `همه (${p.ch10.catalogRecords.length})` : `All (${p.ch10.catalogRecords.length})`}
            </button>
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCatFilter(cat)}
                className={`px-2.5 py-1 rounded text-[11px] font-medium border cursor-pointer ${
                  catFilter === cat
                    ? 'bg-[#143A39] text-white border-[#143A39]'
                    : 'bg-white text-[#617372] border-[#E5E9E8] hover:bg-[#F3F5F4]'
                }`}
              >
                {p.ch10.categoryLabels[cat]}
              </button>
            ))}
          </div>
          <div className="overflow-x-auto rounded-lg border border-[#E5E9E8]">
            <table className="w-full text-[11px] text-start border-collapse">
              <thead className="bg-[#F3F5F4] text-[#142F2E] border-b border-[#E5E9E8]">
                <tr>
                  {p.ch10.catalogHeaders.map((h) => (
                    <th key={h} className="px-2.5 py-2 font-semibold text-start whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E9E8]">
                {filteredRecords.map((rec) => {
                  const isHighlighted = highlightedRecordName === rec.name;
                  const canPlot = Boolean(parseUsgsRecordCoords(rec));
                  const catColor = USGS_CATEGORY_COLORS[rec.category];
                  return (
                    <tr
                      key={rec.name}
                      id={makeUsgsRecordAnchorId(rec.name)}
                      className={`align-top scroll-mt-20 transition-colors ${
                        isHighlighted
                          ? 'bg-[#C89B3C]/12 ring-2 ring-inset ring-[#C89B3C]'
                          : 'hover:bg-[#F6F7F6]'
                      }`}
                    >
                      <td className="px-2.5 py-2 font-semibold text-[#142F2E]">
                        <div>{rec.name}</div>
                        <div className="mt-0.5 flex items-center gap-1 text-[10px] font-normal">
                          <span
                            className="inline-block h-2 w-2 rounded-[2px] shrink-0"
                            style={{ backgroundColor: catColor }}
                          />
                          <span style={{ color: catColor }}>{p.ch10.categoryLabels[rec.category]}</span>
                        </div>
                        {onShowUsgsOnMap && canPlot ? (
                          <button
                            type="button"
                            onClick={() => onShowUsgsOnMap(rec)}
                            data-testid={`show-usgs-map-${makeUsgsRecordAnchorId(rec.name)}`}
                            className="print:hidden mt-1.5 inline-flex items-center gap-1 rounded border border-[#143A39]/30 bg-[#F6F7F6] px-1.5 py-0.5 text-[10px] font-medium text-[#133432] hover:bg-[#143A39] hover:text-white cursor-pointer whitespace-nowrap transition-colors"
                          >
                            <MapPin className="h-2.5 w-2.5" />
                            <span>{isFa ? 'نمایش روی نقشه' : 'Show on Map'}</span>
                          </button>
                        ) : null}
                      </td>
                      <td className="px-2.5 py-2 font-mono text-[10.5px] ltr-nums whitespace-nowrap">{rec.commodity}</td>
                      <td className="px-2.5 py-2 font-mono text-[10.5px] ltr-nums whitespace-nowrap">
                        <div>{rec.lat}</div>
                        <div className="text-slate-500">{rec.lon}</div>
                      </td>
                      <td className="px-2.5 py-2 text-slate-700">
                        <div className="text-slate-500">{rec.hostAge}</div>
                        <div>{rec.hostRock}</div>
                      </td>
                      <td className="px-2.5 py-2 text-slate-700">{rec.minerals}</td>
                      <td className="px-2.5 py-2 text-slate-800 font-medium">{rec.gradeSize}</td>
                      <td className="px-2.5 py-2 text-slate-600">
                        <div className="font-medium text-slate-700">{rec.status}</div>
                        <div>{rec.notes}</div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* USGS Table 2 Commodity Codes */}
        <div className="space-y-2 break-inside-avoid">
          <h3 className="text-sm font-bold text-slate-900">{p.ch10.codesTitle}</h3>
          <p className="text-xs text-slate-500">{p.ch10.codesSubtitle}</p>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-1.5">
            {p.ch10.commodityCodes.map((cc) => (
              <div
                key={cc.code}
                className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded border border-[#E5E9E8] bg-[#F6F7F6] text-[11px]"
              >
                <span className="font-mono font-bold text-[#133432] ltr-nums">{cc.code}</span>
                <span className="text-[#617372] truncate">{cc.label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Historical Research Timeline */}
        <div className="space-y-2 break-inside-avoid">
          <h3 className="text-sm font-bold text-[#142F2E]">{p.ch10.historyTitle}</h3>
          <div className="overflow-x-auto rounded-lg border border-[#E5E9E8]">
            <table className="w-full text-xs text-start border-collapse">
              <thead className="bg-[#F3F5F4] border-b border-[#E5E9E8]">
                <tr>
                  {p.ch10.historyHeaders.map((h) => (
                    <th key={h} className="px-3 py-2 font-semibold text-start">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E9E8]">
                {p.ch10.historyRows.map((hr) => (
                  <tr key={hr.period} className="align-top">
                    <td className="px-3 py-2 font-mono font-bold text-[#142F2E] ltr-nums whitespace-nowrap">{hr.period}</td>
                    <td className="px-3 py-2 font-medium text-[#142F2E]">{hr.authors}</td>
                    <td className="px-3 py-2 text-[#617372]">{hr.focus}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <ChapterAssessment
          chapterId="ch10"
          extras={uni.chapters.ch10}
          labels={uni.labels}
          answers={answers}
          onSelectAnswer={onSelectAnswer}
          onResetChapter={onResetChapter}
          isFa={isFa}
        />
      </section>

      {/* REFERENCE A: BILINGUAL GLOSSARY */}
      <section id="book-glossary" className="book-chapter space-y-4 scroll-mt-4">
        <div className="border-b-2 border-[#133432] pb-2">
          <div className="flex items-center gap-2 text-[#143A39] text-xs font-semibold">
            <ScrollText className="w-4 h-4" />
            {isFa ? 'مرجع الف' : 'Reference A'}
          </div>
          <h2 className="text-xl font-bold text-[#142F2E] mt-0.5">{uni.labels.glossaryTitle}</h2>
          <p className="text-xs text-[#617372] mt-1">{uni.labels.glossarySubtitle}</p>
        </div>
        <div className="grid sm:grid-cols-2 gap-2.5">
          {uni.glossary.map((g) => (
            <div key={g.termEn} className="rounded-lg border border-[#E5E9E8] bg-[#F6F7F6] p-3 break-inside-avoid">
              <div className="flex flex-wrap items-baseline justify-between gap-2 mb-1">
                <span className="text-xs font-bold text-[#142F2E]">{g.termFa}</span>
                <span dir="ltr" className="font-mono text-[11px] font-semibold text-[#133432]">{g.termEn}</span>
              </div>
              <p className="text-[11.5px] text-[#617372] leading-relaxed">{g.definition}</p>
            </div>
          ))}
        </div>
      </section>

      {/* REFERENCE B: BIBLIOGRAPHY */}
      <section id="book-references" className="book-chapter space-y-4 scroll-mt-4">
        <div className="border-b-2 border-[#133432] pb-2">
          <div className="flex items-center gap-2 text-[#143A39] text-xs font-semibold">
            <Library className="w-4 h-4" />
            {isFa ? 'مرجع ب' : 'Reference B'}
          </div>
          <h2 className="text-xl font-bold text-[#142F2E] mt-0.5">{uni.labels.referencesTitle}</h2>
          <p className="text-xs text-[#617372] mt-1">{uni.labels.referencesSubtitle}</p>
        </div>
        <ol className="space-y-2 text-xs text-[#617372] list-decimal ps-5">
          {uni.references.map((r) => (
            <li key={r.tag} className="leading-relaxed break-inside-avoid">
              <span className="inline-block px-1.5 py-0.5 rounded bg-[#F3F5F4] border border-[#E5E9E8] text-[10px] font-semibold text-[#142F2E] me-2">
                {r.tag}
              </span>
              <span dir="ltr" className="font-sans">{r.citation}</span>
            </li>
          ))}
        </ol>
      </section>

      {/* APPENDIX: MASTER MCQ ANSWER KEY */}
      <section id="book-answer-key" className="book-chapter space-y-4 scroll-mt-4">
        <div className="border-b-2 border-[#133432] pb-2">
          <div className="flex items-center gap-2 text-[#143A39] text-xs font-semibold">
            <KeyRound className="w-4 h-4" />
            {isFa ? 'پیوست امتحانی' : 'Exam Appendix'}
          </div>
          <h2 className="text-xl font-bold text-[#142F2E] mt-0.5">{uni.labels.answerKeyTitle}</h2>
          <p className="text-xs text-[#617372] mt-1">{uni.labels.answerKeySubtitle}</p>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          {(['ch1', 'ch2', 'ch3', 'ch4', 'ch5', 'ch6', 'ch7', 'ch8', 'ch9', 'ch10'] as ChapterId[]).map((cid, idx) => (
            <div key={cid} className="rounded-lg border border-[#E5E9E8] bg-white p-2.5 break-inside-avoid">
              <div className="text-[11px] font-bold text-[#142F2E] border-b border-[#E5E9E8] pb-1 mb-1.5 flex items-center gap-1">
                <BookMarked className="w-3 h-3 text-[#143A39]" />
                {isFa ? `فصل ${idx + 1}` : `Ch. ${idx + 1}`}
              </div>
              <ul className="space-y-1 text-[11px] font-mono ltr-nums text-[#617372]">
                {uni.chapters[cid].mcqs.map((q, qi) => (
                  <li key={qi} className="flex items-center justify-between">
                    <span>Q{qi + 1}</span>
                    <span className="font-bold text-[#2E7D5B]">{['A', 'B', 'C', 'D'][q.correctIndex]}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
