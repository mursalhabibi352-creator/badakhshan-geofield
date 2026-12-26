export function MetamorphicPTSvg({ isFa }: { isFa: boolean }) {
  return (
    <svg
      viewBox="0 0 640 280"
      direction="ltr"
      style={{ direction: 'ltr' }}
      className="w-full max-w-2xl mx-auto"
      role="img"
      aria-label="Metamorphic facies P-T diagram showing Badakhshan units"
    >
      <rect x="0" y="0" width="640" height="280" fill="#f8fafc" />
      {/* Plot frame: x=68..606 (T 100..900 C), y=24..234 (P 0..1.4 GPa, inverted down = depth) */}
      <rect x="68" y="24" width="538" height="210" fill="#ffffff" stroke="#0f172a" strokeWidth="1.2" />

      {/* Facies fields */}
      {/* Zeolite / Prehnite-pumpellyite */}
      <polygon points="68,24 215,24 195,95 68,85" fill="#e2e8f0" fillOpacity="0.6" stroke="#94a3b8" strokeWidth="0.9" />
      {/* Greenschist */}
      <polygon points="215,24 335,24 320,122 195,95" fill="#bbf7d0" fillOpacity="0.55" stroke="#16a34a" strokeWidth="0.9" />
      {/* Blueschist */}
      <polygon points="68,85 195,95 250,185 68,175" fill="#bae6fd" fillOpacity="0.55" stroke="#0284c7" strokeWidth="0.9" />
      {/* Eclogite */}
      <polygon points="68,175 250,185 415,234 68,234" fill="#c7d2fe" fillOpacity="0.5" stroke="#4338ca" strokeWidth="0.9" />
      {/* Amphibolite */}
      <polygon points="335,24 475,24 490,145 415,234 250,185 195,95 320,122" fill="#fed7aa" fillOpacity="0.5" stroke="#c2410c" strokeWidth="0.9" />
      {/* Granulite */}
      <polygon points="475,24 606,24 606,234 415,234 490,145" fill="#fecaca" fillOpacity="0.52" stroke="#b91c1c" strokeWidth="0.9" />

      {/* Badakhshan unit badges */}
      {/* PZms Wakhan slate */}
      <ellipse cx="268" cy="68" rx="38" ry="18" fill="#166534" fillOpacity="0.18" stroke="#14532d" strokeWidth="1.4" strokeDasharray="4 2" />
      <text x="268" y="66" textAnchor="middle" className="font-mono text-[9.5px] font-bold fill-emerald-950">PZms</text>
      <text x="268" y="77" textAnchor="middle" className="text-[7.5px] fill-emerald-900">{isFa ? 'اسلیت واخان' : 'Wakhan slate'}</text>

      {/* PRm Sar-e-Sang marble/skarn */}
      <ellipse cx="445" cy="112" rx="46" ry="24" fill="#1d4ed8" fillOpacity="0.22" stroke="#1e3a8a" strokeWidth="1.8" />
      <text x="445" y="109" textAnchor="middle" className="font-mono text-[10px] font-bold fill-blue-950">PRm</text>
      <text x="445" y="121" textAnchor="middle" className="text-[7.5px] fill-blue-900">{isFa ? 'سرسنگ (لاجورد)' : 'Sar-e-Sang'}</text>

      {/* AR-PRg Badakhshan gneiss/migmatite */}
      <ellipse cx="516" cy="158" rx="48" ry="24" fill="#6b21a8" fillOpacity="0.22" stroke="#581c87" strokeWidth="1.8" />
      <text x="516" y="155" textAnchor="middle" className="font-mono text-[10px] font-bold fill-purple-950">AR-PRg</text>
      <text x="516" y="167" textAnchor="middle" className="text-[7.5px] fill-purple-900">{isFa ? 'گنیس بدخشان' : 'Gneiss / Mig.'}</text>

      {/* Facies text labels */}
      <text x="128" y="54" textAnchor="middle" className="text-[8.5px] fill-slate-600 font-semibold">{isFa ? 'زئولیت' : 'Zeolite'}</text>
      <text x="148" y="138" textAnchor="middle" className="text-[9px] fill-sky-900 font-semibold">{isFa ? 'شیست آبی' : 'Blueschist'}</text>
      <text x="175" y="216" textAnchor="middle" className="text-[9px] fill-indigo-900 font-semibold">{isFa ? 'اکلوژیت' : 'Eclogite'}</text>
      <text x="352" y="165" textAnchor="middle" className="text-[9.5px] fill-orange-900 font-semibold">{isFa ? 'آمفیبولیت' : 'Amphibolite'}</text>
      <text x="556" y="64" textAnchor="middle" className="text-[9.5px] fill-red-900 font-semibold">{isFa ? 'گرانولیت' : 'Granulite'}</text>

      {/* T ticks */}
      {[100, 300, 500, 700, 900].map((t) => {
        const x = 68 + ((t - 100) / 800) * 538;
        return (
          <g key={t}>
            <line x1={x} y1="234" x2={x} y2="240" stroke="#0f172a" strokeWidth="1" />
            <text x={x} y="252" textAnchor="middle" className="font-mono text-[9px] fill-slate-700">{t}°C</text>
          </g>
        );
      })}
      {/* P ticks */}
      {[0, 0.35, 0.7, 1.05, 1.4].map((p) => {
        const y = 24 + (p / 1.4) * 210;
        return (
          <g key={p}>
            <line x1="62" y1={y} x2="68" y2={y} stroke="#0f172a" strokeWidth="1" />
            <text x="58" y={y + 3} textAnchor="end" className="font-mono text-[9px] fill-slate-700">{p.toFixed(2)}</text>
          </g>
        );
      })}
      <text x="337" y="270" textAnchor="middle" className="text-[10px] font-semibold fill-slate-700">
        {isFa ? 'دما (درجه سانتی‌گراد — T °C)' : 'Temperature (T °C)'}
      </text>
      <text x="20" y="130" textAnchor="middle" transform="rotate(-90 20 130)" className="text-[10px] font-semibold fill-slate-700">
        {isFa ? 'فشار (گیگاپاسکال — P GPa)' : 'Pressure (P GPa) / Depth ↓'}
      </text>
      <text
        x="337"
        y="15"
        textAnchor="middle"
        style={isFa ? { direction: 'rtl', unicodeBidi: 'isolate' } : undefined}
        className="text-[10.5px] font-bold fill-slate-800"
      >
        {isFa ? 'دیاگرام رخساره‌های دگرگونی فشار–دما و جایگاه واحدهای بدخشان' : 'Conceptual P–T Metamorphic Facies Diagram & Badakhshan Units'}
      </text>
    </svg>
  );
}

export function StrainShearSvg({ isFa }: { isFa: boolean }) {
  return (
    <svg
      viewBox="0 0 640 215"
      direction="ltr"
      style={{ direction: 'ltr' }}
      className="w-full max-w-2xl mx-auto"
      role="img"
      aria-label="Sinistral shear zone strain ellipse and S-C fabric schematic"
    >
      <rect x="0" y="0" width="640" height="215" fill="#f8fafc" />
      {/* Shear zone boundaries */}
      <line x1="30" y1="44" x2="610" y2="44" stroke="#b91c1c" strokeWidth="2.5" />
      <line x1="30" y1="166" x2="610" y2="166" stroke="#b91c1c" strokeWidth="2.5" />
      <rect x="30" y="44" width="580" height="122" fill="#fee2e8" fillOpacity="0.24" />

      {/* Sinistral shear arrows (top moves left, bottom moves right) */}
      <line x1="395" y1="31" x2="245" y2="31" stroke="#b91c1c" strokeWidth="2.2" />
      <polygon points="245,31 257,26 257,36" fill="#b91c1c" />
      <line x1="245" y1="180" x2="395" y2="180" stroke="#b91c1c" strokeWidth="2.2" />
      <polygon points="395,180 383,175 383,185" fill="#b91c1c" />

      {/* C-planes (horizontal, parallel to shear margin) */}
      {[74, 105, 136].map((cy) => (
        <line key={cy} x1="56" y1={cy} x2="290" y2={cy} stroke="#0f172a" strokeWidth="1.2" strokeDasharray="6 3" />
      ))}
      {/* S-foliation sigmoids for sinistral shear (tilted NW-SE, curving into C) */}
      {[85, 130, 175, 220, 265].map((sx) => (
        <path
          key={sx}
          d={`M ${sx - 20},152 C ${sx - 10},135 ${sx + 10},75 ${sx + 20},58`}
          fill="none"
          stroke="#2563eb"
          strokeWidth="1.8"
        />
      ))}

      {/* Strain ellipse on right side */}
      <g transform="translate(470, 105)">
        <circle cx="0" cy="0" r="42" fill="none" stroke="#94a3b8" strokeWidth="1" strokeDasharray="3 3" />
        <ellipse cx="0" cy="0" rx="64" ry="26" transform="rotate(-32)" fill="#dbeafe" fillOpacity="0.55" stroke="#1d4ed8" strokeWidth="2" />
        {/* Long axis (λ1) */}
        <line x1="-54" y1="34" x2="54" y2="-34" stroke="#1e3a8a" strokeWidth="1.5" />
        <text x="58" y="-36" className="font-mono text-[9.5px] font-bold fill-blue-900">λ₁</text>
        {/* Short axis (λ3) */}
        <line x1="-14" y1="-22" x2="14" y2="22" stroke="#b91c1c" strokeWidth="1.5" />
        <text x="-20" y="-26" className="font-mono text-[9.5px] font-bold fill-red-700">λ₃</text>
      </g>

      {/* Labels */}
      <text
        x="320"
        y="16"
        textAnchor="middle"
        style={isFa ? { direction: 'rtl', unicodeBidi: 'isolate' } : undefined}
        className="text-[10.5px] font-bold fill-slate-800"
      >
        {isFa ? 'بافت برشی و بیضی کرنش در زون چپ‌گرد (الگوی گسل مرکزی بدخشان)' : 'S–C Fabric & Finite Strain Ellipse — Sinistral Shear Zone (Central Badakhshan Model)'}
      </text>
      <text
        x="170"
        y="159"
        textAnchor="middle"
        style={isFa ? { direction: 'rtl', unicodeBidi: 'isolate' } : undefined}
        className="text-[9px] font-semibold fill-blue-800"
      >
        {isFa ? 'منحنی آبی: برگوارگی S · خط‌چین سیاه: صفحه برش C' : 'Blue: S-foliation · Dashed: C-shear planes'}
      </text>
      <text
        x="470"
        y="159"
        textAnchor="middle"
        style={isFa ? { direction: 'rtl', unicodeBidi: 'isolate' } : undefined}
        className="text-[9px] font-semibold fill-slate-700"
      >
        {isFa ? 'دایره مرجع به بیضی کرنش (کشش λ₁ · کوتاه‌شدگی λ₃)' : 'Initial Circle → Strain Ellipse (λ₁ stretch · λ₃ shortening)'}
      </text>
      <text
        x="320"
        y="203"
        textAnchor="middle"
        style={isFa ? { direction: 'rtl', unicodeBidi: 'isolate' } : undefined}
        className="text-[9px] fill-slate-500"
      >
        {isFa ? 'برش چپ‌گرد: بلوک مقابل به چپ جابه‌جا می‌شود و رگه‌های کششی عمود بر λ₁ تشکیل می‌شوند' : 'Sinistral shear: opposite block moves left · Read slickenlines & tension gashes parallel to λ₃'}
      </text>
    </svg>
  );
}

export function PegmatiteZoningSvg({ isFa }: { isFa: boolean }) {
  const zones = [
    { label: isFa ? '1. عقیم' : '1. Barren', sub: 'Olg-Mc', color: '#e2e8f0', x: 56, y: 158 },
    { label: isFa ? '2. شورل–بریل' : '2. Schorl-Brl', sub: 'Mc-Ms', color: '#cbd5e1', x: 146, y: 142 },
    { label: isFa ? '3. بریل درشت' : '3. Coarse Brl', sub: 'Wk Ab', color: '#fde68a', x: 236, y: 122 },
    { label: isFa ? '4. آلبیتی' : '4. Albite', sub: 'Spd+Tur', color: '#fed7aa', x: 326, y: 100 },
    { label: isFa ? '5. اسپودومن' : '5. Spodumene', sub: 'Li Peak', color: '#f9a8d4', x: 422, y: 78 },
    { label: isFa ? '6. لپیدولیت–جواهر' : '6. Lpd-Clv', sub: 'Cs-Ta-GEM', color: '#93c5fd', x: 526, y: 54 },
  ];

  return (
    <svg
      viewBox="0 0 640 252"
      direction="ltr"
      style={{ direction: 'ltr' }}
      className="w-full max-w-2xl mx-auto"
      role="img"
      aria-label="Six-stage zoning of Laghman rare-metal pegmatites from parent granite"
    >
      <rect x="0" y="0" width="640" height="252" fill="#f8fafc" />
      <text
        x="320"
        y="16"
        textAnchor="middle"
        style={isFa ? { direction: 'rtl', unicodeBidi: 'isolate' } : undefined}
        className="text-[10.5px] font-bold fill-slate-800"
      >
        {isFa ? 'مدل زون‌بندی ۶ مرحله‌ای پگماتیت‌های فلزات نادر لغمان–بدخشان' : '6-Stage Rare-Metal Pegmatite Zoning Model'}
      </text>
      <text x="320" y="29" textAnchor="middle" className="font-mono text-[8.5px] fill-slate-500">
        Evdokimov &amp; Yosufzai, 2025
      </text>

      {/* Parent Granite Phase III block */}
      <path d="M22,208 L22,165 Q95,126 168,208 Z" fill="#dc685a" fillOpacity="0.8" stroke="#7f1d1d" strokeWidth="1.5" />
      <text x="72" y="191" textAnchor="middle" className="font-mono text-[9.5px] font-bold fill-white">P₃gr</text>
      <text
        x="72"
        y="203"
        textAnchor="middle"
        style={isFa ? { direction: 'rtl', unicodeBidi: 'isolate' } : undefined}
        className="text-[7.5px] fill-red-50"
      >
        {isFa ? 'گرانیت فاز ۳' : 'Phase III Granite'}
      </text>

      {/* Host schist background wedge */}
      <polygon points="168,208 618,208 618,38 140,145" fill="#6b9080" fillOpacity="0.16" stroke="#475569" strokeWidth="0.9" strokeDasharray="3 3" />

      {/* Steeply dipping dike examples (left-mid, in schists) */}
      <polygon points="244,175 256,110 264,112 252,175" fill="#f9a8d4" stroke="#9d174d" strokeWidth="1" />
      <polygon points="416,158 438,68 448,70 426,158" fill="#f472b6" stroke="#831843" strokeWidth="1" />
      {/* Gently dipping flat dike example (far right, gem pocket) */}
      <polygon points="502,130 598,108 601,120 505,142" fill="#93c5fd" stroke="#1e3a8a" strokeWidth="1" />
      <text
        x="554"
        y="156"
        textAnchor="middle"
        style={isFa ? { direction: 'rtl', unicodeBidi: 'isolate' } : undefined}
        className="text-[8px] font-semibold fill-blue-900"
      >
        {isFa ? 'دایک کم‌شیب (جواهر در نیلاو)' : 'Flat dike (gems in Nilau)'}
      </text>
      <text
        x="425"
        y="182"
        textAnchor="middle"
        style={isFa ? { direction: 'rtl', unicodeBidi: 'isolate' } : undefined}
        className="text-[8px] font-semibold fill-pink-900"
      >
        {isFa ? 'دایک پرشیب (لیتیوم در شیست)' : 'Steep dike (Li in schist)'}
      </text>

      {/* 6 zoning step badges along ascent arrow */}
      <line x1="88" y1="158" x2="544" y2="54" stroke="#334155" strokeWidth="1.2" strokeDasharray="5 3" />
      {zones.map((z) => (
        <g key={z.sub}>
          <rect x={z.x - 36} y={z.y - 16} width="72" height="32" rx="5" fill={z.color} stroke="#0f172a" strokeWidth="1" />
          <text
            x={z.x}
            y={z.y - 2}
            textAnchor="middle"
            style={isFa ? { direction: 'rtl', unicodeBidi: 'isolate' } : undefined}
            className="text-[8.2px] font-bold fill-slate-900"
          >
            {z.label}
          </text>
          <text x={z.x} y={z.y + 10} textAnchor="middle" className="font-mono text-[7.6px] fill-slate-700">{z.sub}</text>
        </g>
      ))}

      {/* Bottom annotations */}
      <text
        x="320"
        y="226"
        textAnchor="middle"
        style={isFa ? { direction: 'rtl', unicodeBidi: 'isolate' } : undefined}
        className="text-[8.6px] fill-slate-600"
      >
        {isFa ? 'با افزایش فاصله از گرانیت مادر: بیوتیت کاهش می‌یابد و مسکوویت، کلیولاندیت، لیتیوم، سزیم و تانتالیم افزایش می‌یابد' : 'Distance & hypsometric level above parent granite ↑ · Biotite ↓ · Muscovite, Cleavelandite, Li, Cs, Ta ↑'}
      </text>
      <text
        x="320"
        y="241"
        textAnchor="middle"
        style={isFa ? { direction: 'rtl', unicodeBidi: 'isolate' } : undefined}
        className="text-[8.2px] fill-slate-500"
      >
        {isFa ? 'نشانه اکتشافی کلیدی: نبود بیوتیت و فراوانی کلیولاندیت در بخش‌های بالایی' : 'Key exploration vector: zero biotite + high cleavelandite in upper productive zone'}
      </text>
    </svg>
  );
}

export function ApparentDipSvg({ isFa }: { isFa: boolean }) {
  return (
    <svg
      viewBox="0 0 640 205"
      direction="ltr"
      style={{ direction: 'ltr' }}
      className="w-full max-w-2xl mx-auto"
      role="img"
      aria-label="True dip versus apparent dip geometric block diagram"
    >
      <rect x="0" y="0" width="640" height="205" fill="#f8fafc" />
      <text
        x="320"
        y="18"
        textAnchor="middle"
        style={isFa ? { direction: 'rtl', unicodeBidi: 'isolate' } : undefined}
        className="text-[10.5px] font-bold fill-slate-800"
      >
        {isFa ? 'هندسه شیب واقعی و شیب ظاهری نسبت به زاویه تقاطع با امتداد' : 'True Dip (δ) vs. Apparent Dip (α) Geometry Relative to Strike Angle (β)'}
      </text>

      {/* Top horizontal reference plane */}
      <polygon points="150,46 430,46 340,118 60,118" fill="#e2e8f0" fillOpacity="0.65" stroke="#0f172a" strokeWidth="1.2" />
      {/* Dipping geological plane dropping down */}
      <polygon points="150,46 320,174 230,174 60,118" fill="#93c5fd" fillOpacity="0.55" stroke="#1e3a8a" strokeWidth="1.5" />
      {/* Cross section vertical plane (apparent dip) */}
      <polygon points="150,46 430,46 430,136 320,174" fill="#fde68a" fillOpacity="0.32" stroke="#b45309" strokeWidth="1" strokeDasharray="4 2" />

      {/* Strike line */}
      <line x1="60" y1="118" x2="150" y2="46" stroke="#0f172a" strokeWidth="2.8" />
      <text x="82" y="74" transform="rotate(-38 82 74)" className="text-[9px] font-bold fill-slate-900">
        {isFa ? 'امتداد' : 'Strike'}
      </text>

      {/* True dip vector perpendicular to strike */}
      <line x1="150" y1="46" x2="232" y2="148" stroke="#1d4ed8" strokeWidth="2.2" />
      <text x="172" y="128" className="font-mono text-[10px] font-bold fill-blue-900">δ</text>
      <text
        x="172"
        y="141"
        style={isFa ? { direction: 'rtl', unicodeBidi: 'isolate' } : undefined}
        className="text-[8px] font-semibold fill-blue-900"
      >
        {isFa ? 'شیب واقعی' : 'True dip'}
      </text>

      {/* Apparent dip line along oblique cut */}
      <line x1="150" y1="46" x2="320" y2="122" stroke="#b45309" strokeWidth="2.2" />
      <text x="278" y="88" className="font-mono text-[10px] font-bold fill-amber-900">α</text>
      <text
        x="291"
        y="88"
        style={isFa ? { direction: 'rtl', unicodeBidi: 'isolate' } : undefined}
        className="text-[8px] font-semibold fill-amber-900"
      >
        {isFa ? 'ظاهری' : 'App.'}
      </text>

      {/* Formula panel */}
      <rect x="448" y="54" width="174" height="96" rx="8" fill="#ffffff" stroke="#cbd5e1" strokeWidth="1.2" />
      <text
        x="535"
        y="78"
        textAnchor="middle"
        style={isFa ? { direction: 'rtl', unicodeBidi: 'isolate' } : undefined}
        className="text-[9.5px] font-bold fill-slate-700"
      >
        {isFa ? 'رابطه مثلثاتی پایه' : 'Fundamental Relation'}
      </text>
      <text x="535" y="102" textAnchor="middle" className="font-mono text-[11px] font-bold fill-blue-900">
        tan(α) = tan(δ) · sin(β)
      </text>
      <text
        x="535"
        y="124"
        textAnchor="middle"
        style={isFa ? { direction: 'rtl', unicodeBidi: 'isolate' } : undefined}
        className="text-[8.5px] fill-slate-600"
      >
        {isFa ? 'زاویه β بین خط برش و امتداد است' : 'β = angle between cut & strike'}
      </text>
      <text x="535" y="139" textAnchor="middle" className="font-mono text-[8.2px] fill-slate-500">
        β = 90° → α = δ · β = 0° → α = 0°
      </text>

      <text
        x="320"
        y="196"
        textAnchor="middle"
        style={isFa ? { direction: 'rtl', unicodeBidi: 'isolate' } : undefined}
        className="text-[8.8px] fill-slate-600"
      >
        {isFa ? 'شیب ظاهری همیشه کوچک‌تر یا مساوی شیب واقعی است' : 'Apparent dip is always less than or equal to true dip (α ≤ δ).'}
      </text>
    </svg>
  );
}
