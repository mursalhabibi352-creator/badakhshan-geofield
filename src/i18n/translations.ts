import type {
  BaseLayerId,
  IugsRockClass,
  MineralComposition,
  PoiCategory,
  PoiNote,
  SyncStatus,
} from '../types/geo';

export type Locale = 'en' | 'fa';

export const LOCALE_STORAGE_KEY = 'geofield_locale';

export function getInitialLocale(): Locale {
  if (typeof window === 'undefined') return 'en';
  const stored = window.localStorage.getItem(LOCALE_STORAGE_KEY);
  return stored === 'fa' ? 'fa' : 'en';
}

export interface TranslationDict {
  appTitle: string;
  pageTitle: string;
  fieldConsole: string;
  closeFieldConsole: string;
  toggleFieldConsole: string;
  navAriaLabel: string;
  tabs: {
    layers: string;
    notes: string;
    tracks: string;
    offline: string;
  };
  topBar: {
    offline: string;
    syncing: string;
    pendingCount: (n: number) => string;
    synced: string;
    local: string;
    newFieldNote: string;
    fieldBook: string;
    fieldBookAria: string;
    syncSettingsAriaOnline: string;
    syncSettingsAriaOffline: string;
    switchLanguageAria: string;
  };
  categories: Record<PoiCategory, string>;
  syncStates: Record<SyncStatus, string>;
  cardinals: Record<string, string>;
  iugsClasses: Record<IugsRockClass, string>;
  iugsRockNames: Record<string, string>;
  mineralAbbr: Record<keyof MineralComposition, string>;
  mineralLabels: Record<keyof MineralComposition, string>;
  layersPanel: {
    baseImagery: string;
    baseLayers: Record<BaseLayerId, { label: string; desc: string }>;
    overlaysTitle: string;
    overlays: {
      showGeology: string;
      showFaults: string;
      showMinerals: string;
      showUsgsOccurrences: string;
      showContoursOverlay: string;
      showProvinceBoundary: string;
      showRivers: string;
      showPeaks: string;
      showPois: string;
      showTracks: string;
    };
    geologyOpacity: string;
    contourOpacity: string;
    lithostratKey: string;
    fieldSectors: string;
  };
  notesPanel: {
    title: string;
    pickMap: string;
    pickMapTitle: string;
    addNote: string;
    searchPlaceholder: string;
    searchAria: string;
    allCategories: string;
    filterCategoryAria: string;
    allSyncStates: string;
    filterSyncAria: string;
    pendingSync: string;
    syncedCloud: string;
    localOnly: string;
    exportGeoJSON: string;
    exportCSV: string;
    emptyTitle: string;
    emptyHint: string;
    locate: string;
    edit: string;
    delete: string;
    locateAria: (title: string) => string;
    editAria: (title: string) => string;
    deleteAria: (title: string) => string;
    syncRetryNeeded: string;
  };
  tracksPanel: {
    title: string;
    subtitle: string;
    startLiveGps: string;
    previewRouteLabel: string;
    simulate: string;
    simulatingTrek: string;
    recordingLiveGps: string;
    fixes: (n: number) => string;
    distance: string;
    elevation: string;
    gainLoss: string;
    bearingAcc: string;
    min: string;
    max: string;
    elevationProfile: string;
    recordTwoFixes: string;
    dropWaypointAtGps: string;
    trackNameAria: string;
    trackNamePlaceholder: string;
    defaultTrackName: string;
    stopAndSave: string;
    discard: string;
    savedTracks: string;
    noSavedTracks: string;
    points: (n: number) => string;
    visible: string;
    hidden: string;
    hideAria: (name: string) => string;
    showAria: (name: string) => string;
    deleteAria: (name: string) => string;
    delete: string;
    geojson: string;
    km: string;
    m: string;
  };
  offlinePanel: {
    connectionTitle: string;
    onlineAutoSync: string;
    offlineSavingLocally: string;
    queued: (n: number) => string;
    simulateOfflineLabel: string;
    checkingSession: string;
    signOut: string;
    syncingQueue: string;
    syncNow: (n: number) => string;
    signInDescription: string;
    signInWithGoogle: string;
    offlinePacksTitle: string;
    clearCache: string;
    cachedSummary: (tiles: number, size: string) => string;
    packsDescription: string;
    satellite: string;
    topo: string;
    tiles: (n: number) => string;
    saved: (size: string) => string;
    cachingProgress: (done: number, total: number, pct: number) => string;
    refreshPack: string;
    downloadPack: string;
    installTitle: string;
    installDescription: string;
    installApp: string;
    installIos: string;
    iosStep1Prefix: string;
    iosShare: string;
    iosStep1Suffix: string;
    iosStep2Prefix: string;
    iosAddHome: string;
    iosStep2Suffix: string;
  };
  map: {
    ariaLabel: string;
    attribution: string;
    dropBanner: string;
    cancelWaypointAria: string;
    zoomIn: string;
    zoomOut: string;
    fitProvince: string;
    locateGps: string;
    dropWaypoint: string;
    exitDropMode: string;
    toggleLegend: string;
    legendTitle: string;
    closeLegend: string;
    legendFault: string;
    legendMineral: string;
    legendRiver: string;
    legendTrack: string;
    insideProvince: string;
    outsideBorder: string;
    popupLithology: string;
    popupStructure: string;
    popupHost: string;
    popupSavedTrack: string;
    popupIugs: string;
    popupRock: string;
    popupStrike: string;
    popupDip: string;
    popupOpenNote: string;
    faultTypes: Record<string, string>;
    depositStatuses: Record<string, string>;
  };
  noteModal: {
    editTitle: string;
    newTitle: string;
    closeAria: string;
    titleLabel: string;
    titlePlaceholder: string;
    categoryLabel: string;
    districtLabel: string;
    districtPlaceholder: string;
    gpsCoordsLabel: string;
    useGpsFix: string;
    latitude: string;
    longitude: string;
    elevationM: string;
    insideBadakhshan: string;
    outsideBadakhshan: string;
    gpsUnavailableError: string;
    structuralSectionTitle: string;
    measureStrikeDip: string;
    hideClinometer: string;
    fieldLithology: string;
    lithologyPlaceholder: string;
    strikeLabel: string;
    dipLabel: string;
    iugsSectionTitle: string;
    clearPct: string;
    iugsClassLabel: string;
    unspecified: string;
    iugsRockNameLabel: string;
    iugsNamePlaceholderSelected: string;
    iugsNamePlaceholderEmpty: string;
    modalMineralTitle: string;
    totalLabel: (val: string) => string;
    exceeds100: string;
    qapfSuggestion: string;
    useSuggestion: string;
    qapfHintSelectClass: string;
    fieldNotesLabel: string;
    fieldNotesPlaceholder: string;
    fieldPhotoTitle: string;
    replacePhoto: string;
    attachPhoto: string;
    removePhoto: string;
    photoHint: string;
    photoTooLarge: string;
    cancel: string;
    save: string;
  };
  clinometer: {
    title: string;
    sensorsOn: string;
    useSensors: string;
    close: string;
    statusRequesting: string;
    statusDenied: string;
    statusUnsupported: string;
    statusLive: (isAbs: boolean) => string;
    compassRef: string;
    relativeRef: string;
    statusManualPrefix: string;
    statusManualSuffix: string;
    strikeRhr: string;
    dipAngle: string;
    dipDir: string;
    notation: string;
    declinationLabel: string;
    declinationAria: string;
    strikeSlider: string;
    dipSlider: string;
    unlock: string;
    sampling: (count: number) => string;
    captureAvg: string;
    holdReading: string;
    reset: string;
    applyToNote: (notation: string) => string;
    dialCardinalN: string;
    dialCardinalE: string;
    dialCardinalS: string;
    dialCardinalW: string;
  };
  validation: {
    titleMin: string;
    titleMax: (max: number) => string;
    categoryInvalid: string;
    iugsClassInvalid: string;
    iugsNameMax: (max: number) => string;
    mineralRange: (label: string) => string;
    mineralTotalExceeded: (total: number) => string;
    latitudeRange: string;
    longitudeRange: string;
    elevationRange: string;
    rockTypeMax: (max: number) => string;
    strikeRange: string;
    dipRange: string;
    notesMax: (max: number) => string;
    districtMax: (max: number) => string;
  };
  toasts: {
    savedLocallySignIn: string;
    signInPrompt: string;
    offlineQueued: string;
    syncPartial: (synced: number, failed: number) => string;
    syncDone: (count: number) => string;
    allUpToDate: (time: string) => string;
    syncError: (msg: string) => string;
    cloudSyncFailed: string;
    cloudListenerIssue: (msg: string) => string;
    savedSyncing: string;
    savedOfflineQueued: string;
    savedLocalSignInTab: string;
    deletedNote: (title: string) => string;
    geoUnavailable: string;
    gpsSignalError: (msg: string) => string;
    recordTwoFixesToast: string;
    savedTrackOffline: (name: string) => string;
    gpsUnavailableSim: string;
    gpsLockFailed: string;
    reconnectForPacks: string;
    cachedTiles: (count: number, name: string) => string;
    sectorRegisteredOffline: (name: string) => string;
    cacheCleared: string;
    signedInAs: (name: string) => string;
    signInCancelled: string;
    signedOut: string;
    offlineModeOn: string;
    offlineModeOff: string;
    defaultExpeditionTrack: string;
  };
  errorBoundary: {
    title: string;
    fallbackMsg: string;
    reload: string;
  };
  book: {
    modalTitle: string;
    bookTitle: string;
    bookSubtitle: string;
    editionLabel: string;
    printPdf: string;
    downloadMd: string;
    closeAria: string;
    tocTitle: string;
    statsUnits: string;
    statsFaults: string;
    statsDeposits: string;
    statsNotes: string;
    statsTracks: string;
    chapterLabel: (n: number) => string;
    chapters: {
      ch1: {
        title: string;
        intro: string;
        coordsLabel: string;
        utmLabel: string;
        declinationLabel: string;
        sectorsHeading: string;
        colSector: string;
        colCenter: string;
        colElev: string;
        colFocus: string;
        riversHeading: string;
        peaksHeading: string;
        passesHeading: string;
        townsHeading: string;
      };
      ch2: {
        title: string;
        intro: string;
        colCode: string;
        colUnit: string;
        colAge: string;
        colLithology: string;
      };
      ch3: {
        title: string;
        intro: string;
      };
      ch4: {
        title: string;
        intro: string;
        colName: string;
        colCommodity: string;
        colStatus: string;
        colCoords: string;
        colHost: string;
      };
      ch5: {
        title: string;
        intro: string;
        classesHeading: string;
        mineralHeading: string;
        mineralRule: string;
        qapfHeading: string;
        qapfCaption: string;
      };
      ch6: {
        title: string;
        intro: string;
        rhrHeading: string;
        rhrPoints: string[];
        protocolHeading: string;
        protocolSteps: string[];
        diagramCaption: string;
        diagramStrike: string;
        diagramDip: string;
        diagramDir: string;
      };
      ch7: {
        title: string;
        intro: string;
        packsHeading: string;
        colPack: string;
        colLayer: string;
        colZoom: string;
        routesHeading: string;
        workflowHeading: string;
        workflowSteps: string[];
      };
      ch8: {
        title: string;
        intro: string;
        notesHeading: string;
        noNotes: string;
        tracksHeading: string;
        noTracks: string;
        colTrack: string;
        colDist: string;
        colGainLoss: string;
        colPoints: string;
        colDuration: string;
        colSync: string;
      };
    };
  };
}

export const TRANSLATIONS: Record<Locale, TranslationDict> = {
  en: {
    appTitle: 'Badakhshan GeoField',
    pageTitle: 'Badakhshan GeoField — Offline Geological Field Maps & GPS',
    fieldConsole: 'Field Console',
    closeFieldConsole: 'Close field console',
    toggleFieldConsole: 'Toggle field console',
    navAriaLabel: 'Field console sections',
    tabs: {
      layers: 'Layers',
      notes: 'Notes',
      tracks: 'Tracks',
      offline: 'Offline',
    },
    topBar: {
      offline: 'Offline',
      syncing: 'Syncing',
      pendingCount: (n) => `${n} Pending`,
      synced: 'Synced',
      local: 'Local',
      newFieldNote: 'New Field Note',
      fieldBook: 'Book',
      fieldBookAria: 'Open comprehensive geological field book',
      syncSettingsAriaOnline: 'Open sync and offline settings',
      syncSettingsAriaOffline: 'Offline mode active, open settings',
      switchLanguageAria: 'Switch language to Farsi',
    },
    categories: {
      outcrop: 'Outcrop',
      mineral: 'Mineral Occurrence',
      fault: 'Fault / Structure',
      sample: 'Sample Site',
      water_camp: 'Water / Camp',
      hazard: 'Hazard',
    },
    syncStates: {
      synced: 'Synced',
      pending: 'Pending sync',
      local: 'Local',
      error: 'Sync retry needed',
    },
    cardinals: {
      N: 'N',
      NE: 'NE',
      E: 'E',
      SE: 'SE',
      S: 'S',
      SW: 'SW',
      W: 'W',
      NW: 'NW',
    },
    iugsClasses: {
      plutonic_igneous: 'Plutonic Igneous (QAPF)',
      volcanic_igneous: 'Volcanic Igneous (QAPF)',
      metamorphic: 'Metamorphic',
      sedimentary: 'Sedimentary',
      vein_hydrothermal: 'Vein / Hydrothermal / Pegmatite',
    },
    iugsRockNames: {},
    mineralAbbr: {
      quartzPct: 'Qtz',
      alkaliFeldsparPct: 'Kfs',
      plagioclasePct: 'Pl',
      micaPct: 'Mica',
      amphibolePyroxenePct: 'Amp/Px',
      calciteCarbonatePct: 'Cal',
      otherAccessoryPct: 'Acc',
    },
    mineralLabels: {
      quartzPct: 'Quartz',
      alkaliFeldsparPct: 'Alkali Feldspar',
      plagioclasePct: 'Plagioclase',
      micaPct: 'Mica (Bt / Ms)',
      amphibolePyroxenePct: 'Amphibole / Px',
      calciteCarbonatePct: 'Calcite / Carb.',
      otherAccessoryPct: 'Other / Accessory',
    },
    layersPanel: {
      baseImagery: 'Base Imagery',
      baseLayers: {
        diagram: { label: 'Badakhshan Diagram', desc: 'Clean isolated province dot-matrix' },
        satellite: { label: 'Satellite Imagery', desc: 'Esri high-res aerial imagery' },
        topo: { label: 'Topographic Map', desc: 'OpenTopoMap contours & relief' },
        relief: { label: 'Offline Relief', desc: 'On-device shaded contour DEM' },
        osm: { label: 'Street & Trails', desc: 'OpenStreetMap paths & towns' },
      },
      overlaysTitle: 'Geological & Topographic Overlays',
      overlays: {
        showGeology: 'Lithology Formations (7 Units)',
        showFaults: 'Tectonic Faults & Shear Zones',
        showMinerals: 'Mineral Deposits & Prospects',
        showUsgsOccurrences: 'USGS OFR 02-110 Catalog (34 Sites)',
        showContoursOverlay: 'Offline Contour Overlay',
        showProvinceBoundary: 'Badakhshan Province Boundary',
        showRivers: 'Major Rivers (Kokcha, Panj, Wakhan)',
        showPeaks: 'Peaks, Passes & Towns',
        showPois: 'Field Note Waypoints',
        showTracks: 'Expedition GPS Tracks',
      },
      geologyOpacity: 'Geology Overlay Opacity',
      contourOpacity: 'Contour Line Opacity',
      lithostratKey: 'Lithostratigraphic Key',
      fieldSectors: 'Badakhshan Field Sectors',
    },
    notesPanel: {
      title: 'Field Notes',
      pickMap: 'Pick Map',
      pickMapTitle: 'Drop waypoint on map',
      addNote: 'Add Note',
      searchPlaceholder: 'Search rock type, district, notes...',
      searchAria: 'Search field notes',
      allCategories: 'All categories',
      filterCategoryAria: 'Filter by category',
      allSyncStates: 'All sync states',
      filterSyncAria: 'Filter by sync status',
      pendingSync: 'Pending sync',
      syncedCloud: 'Synced to cloud',
      localOnly: 'Local only',
      exportGeoJSON: 'Export GeoJSON',
      exportCSV: 'Export CSV',
      emptyTitle: 'No field notes match your filters.',
      emptyHint: 'Click any point on the map or tap Add Note to record a geological observation.',
      locate: 'Locate',
      edit: 'Edit',
      delete: 'Delete',
      locateAria: (title) => `Locate '${title}' on map`,
      editAria: (title) => `Edit '${title}'`,
      deleteAria: (title) => `Delete '${title}'`,
      syncRetryNeeded: 'Sync retry needed',
    },
    tracksPanel: {
      title: 'Offline GPS Expedition Recorder',
      subtitle: 'Device GPS works without cellular signal. Recorded breadcrumbs are saved locally to IndexedDB and sync when online.',
      startLiveGps: 'Start Live GPS Tracking',
      previewRouteLabel: 'Or preview a field trek route',
      simulate: 'Simulate',
      simulatingTrek: 'Simulating Trek',
      recordingLiveGps: 'Recording Live GPS',
      fixes: (n) => `${n} fixes`,
      distance: 'Distance',
      elevation: 'Elevation',
      gainLoss: 'Gain / Loss',
      bearingAcc: 'Bearing / Acc',
      min: 'Min',
      max: 'Max',
      elevationProfile: 'Elevation Profile',
      recordTwoFixes: 'Record 2+ fixes to render elevation profile',
      dropWaypointAtGps: 'Drop Waypoint at Current Position',
      trackNameAria: 'Track name',
      trackNamePlaceholder: 'Track name...',
      defaultTrackName: 'Badakhshan Field Traverse',
      stopAndSave: 'Stop & Save',
      discard: 'Discard',
      savedTracks: 'Saved Tracks',
      noSavedTracks: 'No saved tracks yet. Start GPS recording or simulate a trek above to capture a route.',
      points: (n) => `${n} points`,
      visible: 'Visible',
      hidden: 'Hidden',
      hideAria: (name) => `Hide '${name}'`,
      showAria: (name) => `Show '${name}'`,
      deleteAria: (name) => `Delete '${name}'`,
      delete: 'Delete',
      geojson: 'GeoJSON',
      km: 'km',
      m: 'm',
    },
    offlinePanel: {
      connectionTitle: 'Connection & Automatic Cloud Sync',
      onlineAutoSync: 'Online — Auto-sync active',
      offlineSavingLocally: 'Offline — Saving locally',
      queued: (n) => `${n} queued`,
      simulateOfflineLabel: 'Simulate offline field mode',
      checkingSession: 'Checking account session...',
      signOut: 'Sign Out',
      syncingQueue: 'Syncing queue...',
      syncNow: (n) => `Sync Now (${n} queued)`,
      signInDescription: 'Field notes always save locally first. Sign in with Google to automatically sync queued notes and tracks across devices once online.',
      signInWithGoogle: 'Sign in with Google for Cloud Sync',
      offlinePacksTitle: 'Offline Map Packs',
      clearCache: 'Clear Cache',
      cachedSummary: (tiles, size) => `${tiles} cached tiles · ${size} on device`,
      packsDescription: 'Pre-download satellite or topographic tiles before entering remote valleys. Procedural elevation contours remain available offline even without cached imagery.',
      satellite: 'Satellite',
      topo: 'Topo',
      tiles: (n) => `${n} tiles`,
      saved: (size) => `Saved (${size})`,
      cachingProgress: (done, total, pct) => `Caching ${done} / ${total} tiles (${pct}%)`,
      refreshPack: 'Refresh Offline Pack',
      downloadPack: 'Download Offline Pack',
      installTitle: 'Install Field App',
      installDescription: 'Install Badakhshan GeoField to your home screen for full-screen offline field operation.',
      installApp: 'Install App',
      installIos: 'Install on iPhone / iPad',
      iosStep1Prefix: '1. Tap the ',
      iosShare: 'Share',
      iosStep1Suffix: ' icon in Safari.',
      iosStep2Prefix: '2. Select ',
      iosAddHome: 'Add to Home Screen',
      iosStep2Suffix: '.',
    },
    map: {
      ariaLabel: 'Interactive geological map of Badakhshan Province',
      attribution: 'Satellite: Esri · Topo: OpenTopoMap · Geology: USGS/AGS Regional',
      dropBanner: 'Click anywhere on the map to place a field note',
      cancelWaypointAria: 'Cancel waypoint placement',
      zoomIn: 'Zoom in',
      zoomOut: 'Zoom out',
      fitProvince: 'Fit Badakhshan Province',
      locateGps: 'Locate GPS',
      dropWaypoint: 'Drop Waypoint',
      exitDropMode: 'Exit waypoint placement mode',
      toggleLegend: 'Toggle geological map legend',
      legendTitle: 'Geological Legend',
      closeLegend: 'Close legend',
      legendFault: 'Major Fault / Shear Zone',
      legendMineral: 'Mineral Deposit / Prospect',
      legendRiver: 'Major River',
      legendTrack: 'Expedition GPS Track',
      insideProvince: 'Badakhshan',
      outsideBorder: 'Outside Border',
      popupLithology: 'Lithology',
      popupStructure: 'Structure',
      popupHost: 'Host',
      popupSavedTrack: 'Saved Track',
      popupIugs: 'IUGS',
      popupRock: 'Rock',
      popupStrike: 'Strike',
      popupDip: 'Dip',
      popupOpenNote: 'Open Field Note',
      faultTypes: {
        Thrust: 'Thrust',
        'Strike-Slip': 'Strike-Slip',
        Normal: 'Normal',
        'Shear Zone': 'Shear Zone',
      },
      depositStatuses: {
        Active: 'Active',
        Historic: 'Historic',
        Prospect: 'Prospect',
      },
    },
    noteModal: {
      editTitle: 'Edit Field Note',
      newTitle: 'New Geological Field Note',
      closeAria: 'Close field note editor',
      titleLabel: 'Observation Title *',
      titlePlaceholder: 'e.g., Sar-e-Sang Marble Contact Zone',
      categoryLabel: 'Category',
      districtLabel: 'District / Sector',
      districtPlaceholder: 'e.g., Jurm, Wakhan, Fayzabad',
      gpsCoordsLabel: 'GPS Coordinates (WGS84)',
      useGpsFix: 'Use GPS Fix',
      latitude: 'Latitude',
      longitude: 'Longitude',
      elevationM: 'Elevation (m)',
      insideBadakhshan: 'Inside Badakhshan',
      outsideBadakhshan: 'Outside Badakhshan border',
      gpsUnavailableError: 'GPS fix unavailable; enter coordinates manually.',
      structuralSectionTitle: 'Lithology & Structural Plane (RHR)',
      measureStrikeDip: 'Measure Strike & Dip',
      hideClinometer: 'Hide Clinometer',
      fieldLithology: 'Field Lithology',
      lithologyPlaceholder: 'e.g., Marble, Gneiss',
      strikeLabel: 'Strike (°)',
      dipLabel: 'Dip (°)',
      iugsSectionTitle: 'IUGS Classification & Modal Mineralogy',
      clearPct: 'Clear %',
      iugsClassLabel: 'IUGS Rock Class',
      unspecified: 'Unspecified',
      iugsRockNameLabel: 'Standardized IUGS Rock Name',
      iugsNamePlaceholderSelected: 'Select or type IUGS name',
      iugsNamePlaceholderEmpty: 'e.g., Granite, Marble',
      modalMineralTitle: 'Modal Mineral Composition (vol. %)',
      totalLabel: (val) => `Total: ${val}%`,
      exceeds100: ' (exceeds 100%)',
      qapfSuggestion: 'QAPF Suggestion',
      useSuggestion: 'Use suggestion',
      qapfHintSelectClass: 'Select Plutonic or Volcanic Igneous class above to plot QAPF coordinates and get an automatic IUGS rock name suggestion.',
      fieldNotesLabel: 'Field Notes',
      fieldNotesPlaceholder: 'Texture, foliation, alteration, vein thickness, access notes...',
      fieldPhotoTitle: 'Field Photo (Stored Offline)',
      replacePhoto: 'Replace Photo',
      attachPhoto: 'Attach Photo',
      removePhoto: 'Remove',
      photoHint: 'Photos remain stored locally on this device in IndexedDB to save satellite bandwidth.',
      photoTooLarge: 'Photo must be smaller than 2 MB.',
      cancel: 'Cancel',
      save: 'Save Field Note',
    },
    clinometer: {
      title: 'Digital Strike & Dip Clinometer (RHR)',
      sensorsOn: 'Sensors On',
      useSensors: 'Use Sensors',
      close: 'Close',
      statusRequesting: 'Requesting device orientation sensor access…',
      statusDenied: 'Motion/orientation permission was denied. Adjust the plane manually below or enable sensor access in browser settings.',
      statusUnsupported: 'No live orientation sensor readings detected on this device. Use the manual strike/dip controls below to align and record the plane.',
      statusLive: (isAbs) =>
        `Lay the device flat against the bedding or fault plane. ${isAbs ? 'Compass-referenced' : 'Relative heading'} · tap Capture Avg to average 12 samples.`,
      compassRef: 'Compass-referenced',
      relativeRef: 'Relative heading',
      statusManualPrefix: 'Tap ',
      statusManualSuffix: ' on a phone/tablet, or dial in a Right-Hand-Rule plane manually below.',
      strikeRhr: 'Strike (RHR)',
      dipAngle: 'Dip Angle',
      dipDir: 'Dip Dir.',
      notation: 'Notation',
      declinationLabel: 'Decl. (°E)',
      declinationAria: 'Magnetic declination degrees East',
      strikeSlider: 'Strike Azimuth',
      dipSlider: 'Dip Angle',
      unlock: 'Unlock',
      sampling: (count) => `Sampling ${count}/12…`,
      captureAvg: 'Capture Avg',
      holdReading: 'Hold Reading',
      reset: 'Reset',
      applyToNote: (notation) => `Apply ${notation} to Note`,
      dialCardinalN: 'N',
      dialCardinalE: 'E',
      dialCardinalS: 'S',
      dialCardinalW: 'W',
    },
    validation: {
      titleMin: 'Title must be at least 2 characters.',
      titleMax: (max) => `Title must be ${max} characters or fewer.`,
      categoryInvalid: 'Select a valid geological category.',
      iugsClassInvalid: 'Select a valid IUGS rock class.',
      iugsNameMax: (max) => `IUGS rock name must be ${max} characters or fewer.`,
      mineralRange: (label) => `${label} percentage must be between 0 and 100.`,
      mineralTotalExceeded: (total) => `Mineral percentages sum to ${total}% (must be 100% or less).`,
      latitudeRange: 'Latitude must be between -90 and 90.',
      longitudeRange: 'Longitude must be between -180 and 180.',
      elevationRange: 'Elevation must be between 0 and 9,000 m.',
      rockTypeMax: (max) => `Rock type must be ${max} characters or fewer.`,
      strikeRange: 'Strike must be between 0° and 360°.',
      dipRange: 'Dip must be between 0° and 90°.',
      notesMax: (max) => `Field notes must be ${max} characters or fewer.`,
      districtMax: (max) => `District must be ${max} characters or fewer.`,
    },
    toasts: {
      savedLocallySignIn: 'Saved locally — sign in with Google to sync to the cloud.',
      signInPrompt: 'Sign in on the Offline tab to cloud-sync your queued notes.',
      offlineQueued: 'Offline — changes remain queued on this device.',
      syncPartial: (synced, failed) => `Synced ${synced}, ${failed} failed — will retry.`,
      syncDone: (count) => `Synced ${count} queued item${count === 1 ? '' : 's'} to cloud.`,
      allUpToDate: (time) => `All field records up to date (${time}).`,
      syncError: (msg) => `Sync error: ${msg}`,
      cloudSyncFailed: 'Cloud sync failed.',
      cloudListenerIssue: (msg) => `Cloud listener issue: ${msg}`,
      savedSyncing: 'Saved locally — syncing to cloud...',
      savedOfflineQueued: 'Saved offline — queued to auto-sync once back online.',
      savedLocalSignInTab: 'Saved locally — sign in on Offline tab to sync.',
      deletedNote: (title) => `Deleted '${title}'.`,
      geoUnavailable: 'Geolocation is unavailable in this browser. Try Simulate Trek below.',
      gpsSignalError: (msg) => `GPS signal error: ${msg}. You can use Simulate Trek to preview tracking.`,
      recordTwoFixesToast: 'Record at least 2 GPS fixes before saving a track.',
      savedTrackOffline: (name) => `Saved track '${name}' offline.`,
      gpsUnavailableSim: 'Device GPS unavailable. Open Tracks to simulate a trek.',
      gpsLockFailed: 'Could not lock GPS — use Tracks → Simulate to preview field GPS.',
      reconnectForPacks: 'Reconnect to download offline map packs.',
      cachedTiles: (count, name) => `Cached ${count} tiles for ${name}.`,
      sectorRegisteredOffline: (name) =>
        `${name} registered for offline relief contours (remote tile server unreachable).`,
      cacheCleared: 'Offline map tile cache cleared.',
      signedInAs: (name) => `Signed in as ${name}.`,
      signInCancelled: 'Google sign-in was cancelled or blocked.',
      signedOut: 'Signed out — local offline notes remain on device.',
      offlineModeOn: 'Offline mode enabled — tiles and notes use local storage.',
      offlineModeOff: 'Back online — checking queued field notes for sync.',
      defaultExpeditionTrack: 'Expedition Track',
    },
    errorBoundary: {
      title: 'Something went wrong',
      fallbackMsg: 'An unexpected application error occurred.',
      reload: 'Reload App',
    },
    book: {
      modalTitle: 'Comprehensive Field Book',
      bookTitle: 'Comprehensive Geological Field Book of Badakhshan Province',
      bookSubtitle: 'Regional Lithostratigraphy, Tectonics, Mineral Resources, IUGS Reference, Structural Guide & Live Expedition Log',
      editionLabel: 'Offline Field Atlas',
      printPdf: 'Print / PDF',
      downloadMd: 'Download .md',
      closeAria: 'Close field book',
      tocTitle: 'Table of Contents',
      statsUnits: 'Geological Units',
      statsFaults: 'Fault Systems',
      statsDeposits: 'Mineral Deposits',
      statsNotes: 'Field Notes',
      statsTracks: 'GPS Tracks',
      chapterLabel: (n) => `Chapter ${n}`,
      chapters: {
        ch1: {
          title: 'Geography, Physiography & Field Sectors',
          intro: 'Badakhshan Province occupies the rugged northeastern tip of Afghanistan, spanning the western Hindu Kush, the Panj River Darvaz bend, and the high-altitude Wakhan Corridor reaching Wakhjir Pass.',
          coordsLabel: 'Geographic Extent',
          utmLabel: 'UTM Projection Zones',
          declinationLabel: 'Approx. Magnetic Declination',
          sectorsHeading: 'Operational Field Sectors',
          colSector: 'Sector',
          colCenter: 'Center (Lat, Lon)',
          colElev: 'Elevation',
          colFocus: 'Geological Focus',
          riversHeading: 'Major River Systems',
          peaksHeading: 'Major Peaks',
          passesHeading: 'High Mountain Passes',
          townsHeading: 'Key Towns & Bases',
        },
        ch2: {
          title: 'Regional Lithostratigraphy & Geological Units',
          intro: 'Seven regional lithotectonic units define Badakhshan, ranging from Archean–Paleoproterozoic crystalline basement gneiss to active Pleistocene–Holocene Pamir glacial moraines.',
          colCode: 'Code',
          colUnit: 'Formation / Complex',
          colAge: 'Geological Age',
          colLithology: 'Primary Lithology',
        },
        ch3: {
          title: 'Tectonics, Fault Systems & Shear Zones',
          intro: 'Active continental convergence between India and Eurasia drives left-lateral strike-slip faulting, crustal thrusting, and ductile shear zones controlling Badakhshan valleys and mineral belts.',
        },
        ch4: {
          title: 'Mineral Deposits, Gem Belts & Prospects',
          intro: 'Badakhshan hosts world-renowned metamorphic and pegmatitic mineral belts, including historic Sar-e-Sang lapis lazuli, ruby-spinel marbles, gold reefs, lithium pegmatites, and alpine copper skarns.',
          colName: 'Deposit / Prospect',
          colCommodity: 'Commodity',
          colStatus: 'Status',
          colCoords: 'Coords / Elev.',
          colHost: 'Host Rock',
        },
        ch5: {
          title: 'IUGS Rock Classification & Modal Mineralogy',
          intro: 'All outcrop observations can be standardized using the International Union of Geological Sciences (IUGS) rock classes and volume-percent modal mineral abundances summing to 100% or less.',
          classesHeading: 'Standardized Rock Classes & Reference Names',
          mineralHeading: 'Modal Mineral Composition Fields (vol. %)',
          mineralRule: 'Total volume percentages must not exceed 100%. For plutonic and volcanic igneous rocks, Quartz (Q), Alkali Feldspar (A), and Plagioclase (P) are automatically normalized to plot on the QAPF ternary diagram.',
          qapfHeading: 'QAPF Igneous Reference Diagram',
          qapfCaption: 'Normalized Q + A + P = 100% classification triangle for igneous rocks.',
        },
        ch6: {
          title: 'Structural Geology & Strike/Dip Measurement (RHR)',
          intro: 'Planar geological features—bedding, foliation, joints, veins, and fault planes—are recorded consistently using the Right-Hand-Rule (RHR) strike and dip convention.',
          rhrHeading: 'Right-Hand-Rule (RHR) Convention',
          rhrPoints: [
            'Strike (0°–360°): horizontal azimuth of the line formed by the intersection of the inclined plane with a horizontal surface.',
            'Dip direction: always 90° clockwise from the RHR strike azimuth (when facing along strike, the plane slopes downward to your right).',
            'Dip angle (0°–90°): steepest angle of inclination measured downward from horizontal perpendicular to strike.',
            'Notation format: always recorded as 3-digit strike / 2-digit dip (e.g., 045° / 35° means strike 045°, dipping 35° toward 135° SE).',
          ],
          protocolHeading: 'Digital Clinometer Field Protocol',
          protocolSteps: [
            'Open any POI Field Note and tap Measure Strike & Dip to launch the digital clinometer.',
            'Tap Use Sensors on a mobile device or tablet and lay the back of the device flat against the rock plane.',
            'Verify regional magnetic declination (~+4°E for Badakhshan) when compass-referenced absolute heading is active.',
            'Tap Capture Avg to average 12 upper-hemisphere normal-vector samples and eliminate hand jitter, then Apply to Note.',
          ],
          diagramCaption: 'Schematic Right-Hand-Rule plane: tick mark points 90° clockwise down-dip.',
          diagramStrike: 'Strike',
          diagramDip: 'Dip',
          diagramDir: 'Down-dip (+90°)',
        },
        ch7: {
          title: 'Offline Field Operations, GPS & Data Sync',
          intro: 'Designed for zero-connectivity valleys across Badakhshan, all basemap tiles, waypoints, photos, and GPS breadcrumb tracks persist locally in IndexedDB and sync automatically to the cloud once online.',
          packsHeading: 'Recommended Offline Map Packs',
          colPack: 'Sector Pack',
          colLayer: 'Layer',
          colZoom: 'Zoom Range',
          routesHeading: 'Reference Trekking / Traverse Routes',
          workflowHeading: 'Field Expedition Workflow',
          workflowSteps: [
            'Before departure, pre-download satellite or topographic packs for your target sectors on the Offline tab.',
            'Switch on GPS tracking in the Tracks tab to record offline breadcrumbs, distance, elevation gain/loss, and bearing.',
            'Drop waypoints directly on the map or at your live GPS fix, recording lithology, IUGS minerals, strike/dip, and local photos.',
            'Export GeoJSON/CSV backups anytime or sign in with Google when back online to auto-sync queued records.',
          ],
        },
        ch8: {
          title: 'Field Log Appendix: Recorded Notes & Tracks',
          intro: 'Dynamic appendix generated directly from your current field notes and saved GPS expedition tracks on this device.',
          notesHeading: 'Field Note Waypoints',
          noNotes: 'No field notes recorded yet.',
          tracksHeading: 'Saved Expedition GPS Tracks',
          noTracks: 'No GPS tracks saved yet.',
          colTrack: 'Track Name',
          colDist: 'Distance',
          colGainLoss: 'Gain / Loss',
          colPoints: 'Points',
          colDuration: 'Duration',
          colSync: 'Status',
        },
      },
    },
  },

  fa: {
    appTitle: 'نقشه زمین‌شناسی بدخشان',
    pageTitle: 'نقشه زمین‌شناسی بدخشان — نقشه‌های آفلاین و GPS میدانی',
    fieldConsole: 'پنل میدانی',
    closeFieldConsole: 'بستن پنل میدانی',
    toggleFieldConsole: 'باز و بسته کردن پنل میدانی',
    navAriaLabel: 'بخش‌های پنل میدانی',
    tabs: {
      layers: 'لایه‌ها',
      notes: 'یادداشت‌ها',
      tracks: 'مسیرها',
      offline: 'آفلاین',
    },
    topBar: {
      offline: 'آفلاین',
      syncing: 'در حال همگام‌سازی',
      pendingCount: (n) => `${n} در صف`,
      synced: 'همگام‌شده',
      local: 'محلی',
      newFieldNote: 'یادداشت میدانی جدید',
      fieldBook: 'کتاب جامع',
      fieldBookAria: 'باز کردن کتاب جامع زمین‌شناسی بدخشان',
      syncSettingsAriaOnline: 'باز کردن تنظیمات همگام‌سازی و آفلاین',
      syncSettingsAriaOffline: 'حالت آفلاین فعال است، باز کردن تنظیمات',
      switchLanguageAria: 'تغییر زبان به انگلیسی',
    },
    categories: {
      outcrop: 'رخنمون سنگی',
      mineral: 'کانسار / ماده معدنی',
      fault: 'گسل / ساختار',
      sample: 'محل نمونه‌برداری',
      water_camp: 'آب / کمپ',
      hazard: 'خطر میدانی',
    },
    syncStates: {
      synced: 'همگام‌شده',
      pending: 'در انتظار همگام‌سازی',
      local: 'محلی',
      error: 'نیاز به تلاش مجدد',
    },
    cardinals: {
      N: 'شمال',
      NE: 'ش.شرق',
      E: 'شرق',
      SE: 'ج.شرق',
      S: 'جنوب',
      SW: 'ج.غرب',
      W: 'غرب',
      NW: 'ش.غرب',
    },
    iugsClasses: {
      plutonic_igneous: 'آذرین درونی / پلوتونیک (QAPF)',
      volcanic_igneous: 'آذرین بیرونی / آتشفشانی (QAPF)',
      metamorphic: 'دگرگونی',
      sedimentary: 'رسوبی',
      vein_hydrothermal: 'رگه‌ای / گرمابی / پگماتیت',
    },
    iugsRockNames: {
      'Alkali feldspar granite': 'گرانیت آلکالی فلدسپات',
      Granite: 'گرانیت',
      Granodiorite: 'گرانودیوریت',
      Tonalite: 'تونالیت',
      'Quartz alkali feldspar syenite': 'سینیت آلکالی فلدسپات کوارتزدار',
      'Quartz syenite': 'سینیت کوارتزدار',
      'Quartz monzonite': 'مونزونیت کوارتزدار',
      'Quartz monzodiorite': 'مونزودیوریت کوارتزدار',
      'Quartz diorite / gabbro': 'دیوریت / گابروی کوارتزدار',
      'Alkali feldspar syenite': 'سینیت آلکالی فلدسپات',
      Syenite: 'سینیت',
      Monzonite: 'مونزونیت',
      'Monzodiorite / Monzogabbro': 'مونزودیوریت / مونزوگابرو',
      'Diorite / Gabbro / Anorthosite': 'دیوریت / گابرو / آنورتوزیت',
      Quartzolite: 'کوارتزولیت',
      'Quartz-rich granitoid': 'گرانیتوئید غنی از کوارتز',
      'Alkali feldspar rhyolite': 'ریولیت آلکالی فلدسپات',
      Rhyolite: 'ریولیت',
      Dacite: 'داسیت',
      'Quartz trachyte': 'تراکیت کوارتزدار',
      'Quartz latite': 'لاتیت کوارتزدار',
      'Quartz andesite': 'آندزیت کوارتزدار',
      'Quartz-rich rhyolite': 'ریولیت غنی از کوارتز',
      'Quartz alkali feldspar trachyte': 'تراکیت آلکالی فلدسپات کوارتزدار',
      'Alkali feldspar trachyte': 'تراکیت آلکالی فلدسپات',
      'Latite-andesite': 'لاتیت-آندزیت',
      'Andesite / Basalt': 'آندزیت / بازالت',
      Andesite: 'آندزیت',
      Basalt: 'بازالت',
      Trachyte: 'تراکیت',
      Latite: 'لاتیت',
      'Forsterite marble': 'مرمر فورستریت',
      'Dolomitic marble': 'مرمر دولومیتی',
      'Calc-silicate skarn': 'اسکارن کالک-سیلیکات',
      'Biotite-garnet gneiss': 'گنیس بیوتیت-گارنت',
      Migmatite: 'میگماتیت',
      Amphibolite: 'آمفیبولیت',
      'Phlogopite schist': 'شیست فلوگوپیت',
      'Mica schist': 'میکاشیست',
      Quartzite: 'کوارتزیت',
      'Graphitic slate': 'اسلیت گرافیتی',
      Phyllite: 'فیلیت',
      'Cataclasite / Mylonite': 'کاتاکلازیت / میلونیت',
      Limestone: 'سنگ آهک',
      Dolostone: 'دولومیت',
      'Quartz arenite': 'کوارتز آرنایت',
      Arkose: 'آرکوز',
      'Lithic sandstone': 'ماسه سنگ لیتیک',
      Siltstone: 'سیلت‌استون',
      'Shale / Mudstone': 'شیل / گِل‌سنگ',
      Conglomerate: 'کنگلومرا',
      'Alluvial gravel': 'ریگ آبرفتی',
      'Granitic pegmatite': 'پگماتیت گرانیتی',
      'Spodumene-Li pegmatite': 'پگماتیت اسپودومن لیتیوم‌دار',
      'Quartz vein': 'رگه کوارتز',
      'Quartz-carbonate vein': 'رگه کوارتز-کربنات',
      'Lazurite-pyrite skarn vein': 'رگه اسکارن لاجورد-پیریت',
      'Fault gouge / breccia': 'خرده‌سنگ / برش گسلی',
    },
    mineralAbbr: {
      quartzPct: 'کوارتز',
      alkaliFeldsparPct: 'فلدسپات K',
      plagioclasePct: 'پلاژیوکلاز',
      micaPct: 'میکا',
      amphibolePyroxenePct: 'آمفیبول/پیر.',
      calciteCarbonatePct: 'کلسیت',
      otherAccessoryPct: 'سایر',
    },
    mineralLabels: {
      quartzPct: 'کوارتز (Quartz)',
      alkaliFeldsparPct: 'آلکالی فلدسپات (K-Feldspar)',
      plagioclasePct: 'پلاژیوکلاز (Plagioclase)',
      micaPct: 'میکا (بیوتیت / مسکوویت)',
      amphibolePyroxenePct: 'آمفیبول / پیروکسن',
      calciteCarbonatePct: 'کلسیت / کربنات',
      otherAccessoryPct: 'کانی‌های فرعی / سایر',
    },
    layersPanel: {
      baseImagery: 'نقشه پایه',
      baseLayers: {
        diagram: { label: 'دیاگرام بدخشان', desc: 'نقشه نقطه‌ای خالص فقط ولایت بدخشان' },
        satellite: { label: 'تصویر ماهواره‌ای', desc: 'تصاویر هوایی باکیفیت Esri' },
        topo: { label: 'نقشه توپوگرافی', desc: 'منحنی‌های میزان و پستی‌وبلندی' },
        relief: { label: 'پستی‌وبلندی آفلاین', desc: 'مدل ارتفاعی سایه‌دار روی دستگاه' },
        osm: { label: 'راه‌ها و شهرها', desc: 'مسیرها و آبادی‌های OpenStreetMap' },
      },
      overlaysTitle: 'لایه‌های زمین‌شناسی و توپوگرافی',
      overlays: {
        showGeology: 'واحدهای سنگ‌شناسی (۷ واحد)',
        showFaults: 'گسل‌های تکتونیکی و مناطق برشی',
        showMinerals: 'ذخایر و اندیس‌های معدنی',
        showUsgsOccurrences: 'کاتالوگ USGS OFR 02-110 (۳۴ محل)',
        showContoursOverlay: 'منحنی میزان آفلاین',
        showProvinceBoundary: 'مرز ولایت بدخشان',
        showRivers: 'رودهای اصلی (کوکچه، پنج، واخان)',
        showPeaks: 'قله‌ها، کوتل‌ها و شهرها',
        showPois: 'نقاط یادداشت میدانی',
        showTracks: 'مسیرهای GPS اکتشاف',
      },
      geologyOpacity: 'شفافیت لایه زمین‌شناسی',
      contourOpacity: 'شفافیت خطوط میزان',
      lithostratKey: 'راهنمای سنگ‌چینه‌شناسی',
      fieldSectors: 'بخش‌های میدانی بدخشان',
    },
    notesPanel: {
      title: 'یادداشت‌های میدانی',
      pickMap: 'انتخاب از نقشه',
      pickMapTitle: 'ثبت نقطه روی نقشه',
      addNote: 'افزودن یادداشت',
      searchPlaceholder: 'جستجوی نوع سنگ، ولسوالی، یادداشت...',
      searchAria: 'جستجوی یادداشت‌های میدانی',
      allCategories: 'همه دسته‌ها',
      filterCategoryAria: 'فیلتر بر اساس دسته',
      allSyncStates: 'همه وضعیت‌ها',
      filterSyncAria: 'فیلتر بر اساس وضعیت همگام‌سازی',
      pendingSync: 'در انتظار همگام‌سازی',
      syncedCloud: 'همگام‌شده با ابر',
      localOnly: 'فقط محلی',
      exportGeoJSON: 'خروجی GeoJSON',
      exportCSV: 'خروجی CSV',
      emptyTitle: 'هیچ یادداشتی با فیلترهای شما مطابقت ندارد.',
      emptyHint: 'روی هر نقطه از نقشه کلیک کنید یا «افزودن یادداشت» را بزنید.',
      locate: 'نمایش',
      edit: 'ویرایش',
      delete: 'حذف',
      locateAria: (title) => `نمایش «${title}» روی نقشه`,
      editAria: (title) => `ویرایش «${title}»`,
      deleteAria: (title) => `حذف «${title}»`,
      syncRetryNeeded: 'نیاز به تلاش مجدد',
    },
    tracksPanel: {
      title: 'ثبت‌کننده مسیر GPS آفلاین',
      subtitle: 'GPS دستگاه بدون آنتن مخابراتی کار می‌کند. نقاط ثبت‌شده به صورت محلی ذخیره شده و پس از اتصال به اینترنت همگام می‌شوند.',
      startLiveGps: 'شروع ثبت زنده GPS',
      previewRouteLabel: 'یا پیش‌نمایش یک مسیر میدانی',
      simulate: 'شبیه‌سازی',
      simulatingTrek: 'در حال شبیه‌سازی مسیر',
      recordingLiveGps: 'در حال ثبت زنده GPS',
      fixes: (n) => `${n} نقطه`,
      distance: 'مسافت',
      elevation: 'ارتفاع',
      gainLoss: 'صعود / نزول',
      bearingAcc: 'سمت / دقت',
      min: 'کمینه',
      max: 'بیشینه',
      elevationProfile: 'پروفیل ارتفاعی',
      recordTwoFixes: 'برای نمایش پروفیل حداقل ۲ نقطه ثبت کنید',
      dropWaypointAtGps: 'ثبت یادداشت در موقعیت فعلی GPS',
      trackNameAria: 'نام مسیر',
      trackNamePlaceholder: 'نام مسیر...',
      defaultTrackName: 'پیمایش میدانی بدخشان',
      stopAndSave: 'توقف و ذخیره',
      discard: 'انصراف',
      savedTracks: 'مسیرهای ذخیره‌شده',
      noSavedTracks: 'هنوز مسیری ذخیره نشده است. ثبت GPS را شروع کنید یا یک مسیر را شبیه‌سازی نمایید.',
      points: (n) => `${n} نقطه`,
      visible: 'نمایش',
      hidden: 'پنهان',
      hideAria: (name) => `پنهان کردن «${name}»`,
      showAria: (name) => `نمایش «${name}»`,
      deleteAria: (name) => `حذف «${name}»`,
      delete: 'حذف',
      geojson: 'GeoJSON',
      km: 'کیلومتر',
      m: 'متر',
    },
    offlinePanel: {
      connectionTitle: 'اتصال و همگام‌سازی خودکار ابری',
      onlineAutoSync: 'آنلاین — همگام‌سازی خودکار فعال',
      offlineSavingLocally: 'آفلاین — ذخیره در دستگاه',
      queued: (n) => `${n} در صف`,
      simulateOfflineLabel: 'شبیه‌سازی حالت آفلاین میدانی',
      checkingSession: 'در حال بررسی وضعیت حساب کاربری...',
      signOut: 'خروج',
      syncingQueue: 'در حال همگام‌سازی صف...',
      syncNow: (n) => `همگام‌سازی اکنون (${n} در صف)`,
      signInDescription: 'یادداشت‌ها همیشه ابتدا روی دستگاه ذخیره می‌شوند. برای همگام‌سازی خودکار در دستگاه‌های مختلف پس از اتصال به اینترنت، با گوگل وارد شوید.',
      signInWithGoogle: 'ورود با گوگل برای همگام‌سازی ابری',
      offlinePacksTitle: 'بسته‌های نقشه آفلاین',
      clearCache: 'پاک کردن حافظه',
      cachedSummary: (tiles, size) => `${tiles} کاشی ذخیره‌شده · ${size} روی دستگاه`,
      packsDescription: 'پیش از ورود به دره‌های دورافتاده، کاشی‌های ماهواره‌ای یا توپوگرافی را دانلود کنید. خطوط میزان ارتفاعی حتی بدون تصاویر کش‌شده در دسترس هستند.',
      satellite: 'ماهواره‌ای',
      topo: 'توپوگرافی',
      tiles: (n) => `${n} کاشی`,
      saved: (size) => `ذخیره‌شده (${size})`,
      cachingProgress: (done, total, pct) => `در حال ذخیره ${done} از ${total} کاشی (${pct}%)`,
      refreshPack: 'به‌روزرسانی بسته آفلاین',
      downloadPack: 'دانلود بسته آفلاین',
      installTitle: 'نصب برنامه میدانی',
      installDescription: 'برنامه نقشه زمین‌شناسی بدخشان را برای استفاده تمام‌صفحه آفلاین در صفحه اصلی نصب کنید.',
      installApp: 'نصب برنامه',
      installIos: 'نصب روی آیفون / آیپد',
      iosStep1Prefix: '۱. در سافاری روی آیکون ',
      iosShare: 'اشتراک‌گذاری (Share)',
      iosStep1Suffix: ' بزنید.',
      iosStep2Prefix: '۲. گزینه ',
      iosAddHome: 'افزودن به صفحه اصلی (Add to Home Screen)',
      iosStep2Suffix: ' را انتخاب کنید.',
    },
    map: {
      ariaLabel: 'نقشه تعاملی زمین‌شناسی ولایت بدخشان',
      attribution: 'ماهواره: Esri · توپوگرافی: OpenTopoMap · زمین‌شناسی: USGS/AGS',
      dropBanner: 'برای ثبت یادداشت میدانی روی هر نقطه از نقشه کلیک کنید',
      cancelWaypointAria: 'لغو انتخاب نقطه',
      zoomIn: 'بزرگ‌نمایی',
      zoomOut: 'کوچک‌نمایی',
      fitProvince: 'نمایش کل ولایت بدخشان',
      locateGps: 'موقعیت فعلی GPS',
      dropWaypoint: 'ثبت نقطه روی نقشه',
      exitDropMode: 'خروج از حالت انتخاب نقطه',
      toggleLegend: 'نمایش/پنهان کردن راهنمای نقشه',
      legendTitle: 'راهنمای زمین‌شناسی',
      closeLegend: 'بستن راهنما',
      legendFault: 'گسل اصلی / منطقه برشی',
      legendMineral: 'کانسار / اندیس معدنی',
      legendRiver: 'رودخانه اصلی',
      legendTrack: 'مسیر GPS اکتشاف',
      insideProvince: 'بدخشان',
      outsideBorder: 'خارج از مرز',
      popupLithology: 'سنگ‌شناسی',
      popupStructure: 'ساختار',
      popupHost: 'سنگ میزبان',
      popupSavedTrack: 'مسیر ذخیره‌شده',
      popupIugs: 'رده‌بندی IUGS',
      popupRock: 'سنگ',
      popupStrike: 'امتداد (Strike)',
      popupDip: 'شیب (Dip)',
      popupOpenNote: 'باز کردن یادداشت میدانی',
      faultTypes: {
        Thrust: 'راندگی',
        'Strike-Slip': 'امتدادلغز',
        Normal: 'عادی',
        'Shear Zone': 'منطقه برشی',
      },
      depositStatuses: {
        Active: 'فعال',
        Historic: 'تاریخی',
        Prospect: 'اندیس اکتشافی',
      },
    },
    noteModal: {
      editTitle: 'ویرایش یادداشت میدانی',
      newTitle: 'یادداشت زمین‌شناسی جدید',
      closeAria: 'بستن ویرایشگر یادداشت',
      titleLabel: 'عنوان مشاهده *',
      titlePlaceholder: 'مثال: زون تماس مرمر سرسنگ',
      categoryLabel: 'دسته‌بندی',
      districtLabel: 'ولسوالی / بخش',
      districtPlaceholder: 'مثال: جرم، واخان، فیض‌آباد',
      gpsCoordsLabel: 'مختصات GPS (WGS84)',
      useGpsFix: 'دریافت از GPS',
      latitude: 'عرض جغرافیایی',
      longitude: 'طول جغرافیایی',
      elevationM: 'ارتفاع (متر)',
      insideBadakhshan: 'داخل محدوده بدخشان',
      outsideBadakhshan: 'خارج از مرز بدخشان',
      gpsUnavailableError: 'موقعیت GPS در دسترس نیست؛ مختصات را دستی وارد کنید.',
      structuralSectionTitle: 'سنگ‌شناسی و صفحه ساختاری (RHR)',
      measureStrikeDip: 'اندازه‌گیری امتداد و شیب',
      hideClinometer: 'بستن شیب‌سنج',
      fieldLithology: 'سنگ‌شناسی میدانی',
      lithologyPlaceholder: 'مثال: مرمر، گنیس',
      strikeLabel: 'امتداد (°)',
      dipLabel: 'شیب (°)',
      iugsSectionTitle: 'رده‌بندی IUGS و ترکیب کانی‌شناسی',
      clearPct: 'پاک کردن %',
      iugsClassLabel: 'رده سنگ IUGS',
      unspecified: 'نامشخص',
      iugsRockNameLabel: 'نام استاندارد سنگ (IUGS)',
      iugsNamePlaceholderSelected: 'انتخاب یا تایپ نام سنگ',
      iugsNamePlaceholderEmpty: 'مثال: گرانیت، مرمر',
      modalMineralTitle: 'ترکیب مودال کانی‌ها (درصد حجمی)',
      totalLabel: (val) => `مجموع: ${val}%`,
      exceeds100: ' (بیشتر از ۱۰۰٪)',
      qapfSuggestion: 'پیشنهاد QAPF',
      useSuggestion: 'اعمال پیشنهاد',
      qapfHintSelectClass: 'برای رسم روی نمودار مثلثی QAPF و پیشنهاد خودکار نام سنگ، رده آذرین درونی یا بیرونی را در بالا انتخاب کنید.',
      fieldNotesLabel: 'شرح و یادداشت‌های میدانی',
      fieldNotesPlaceholder: 'بافت، برگوارگی، دگرسانی، ضخامت رگه، مسیر دسترسی...',
      fieldPhotoTitle: 'عکس میدانی (ذخیره آفلاین)',
      replacePhoto: 'جایگزینی عکس',
      attachPhoto: 'افزودن عکس',
      removePhoto: 'حذف',
      photoHint: 'عکس‌ها برای صرفه‌جویی در اینترنت ماهواره‌ای فقط در حافظه محلی دستگاه (IndexedDB) ذخیره می‌شوند.',
      photoTooLarge: 'حجم عکس باید کمتر از ۲ مگابایت باشد.',
      cancel: 'انصراف',
      save: 'ذخیره یادداشت',
    },
    clinometer: {
      title: 'شیب‌سنج و قطب‌نمای دیجیتال امتداد و شیب (RHR)',
      sensorsOn: 'سنسورها فعال',
      useSensors: 'فعال‌سازی سنسورها',
      close: 'بستن',
      statusRequesting: 'در حال درخواست دسترسی به سنسور جهت‌یابی دستگاه…',
      statusDenied: 'دسترسی به سنسور حرکت/جهت رد شد. می‌توانید صفحه را به صورت دستی در پایین تنظیم کنید.',
      statusUnsupported: 'سنسور جهت‌یابی زنده در این دستگاه شناسایی نشد. از نوارهای دستی پایین استفاده کنید.',
      statusLive: (isAbs) =>
        `دستگاه را صاف روی سطح لایه یا گسل قرار دهید. ${isAbs ? 'مرجع قطب‌نما' : 'جهت نسبی'} · برای میانگین‌گیری ۱۲ نمونه روی «ثبت میانگین» بزنید.`,
      compassRef: 'مرجع قطب‌نما',
      relativeRef: 'جهت نسبی',
      statusManualPrefix: 'روی موبایل/تبلت دکمه ',
      statusManualSuffix: ' را بزنید یا صفحه قانون دست راست را دستی تنظیم کنید.',
      strikeRhr: 'امتداد (RHR)',
      dipAngle: 'زاویه شیب',
      dipDir: 'جهت شیب',
      notation: 'نمادگذاری',
      declinationLabel: 'انحراف مغن. (°شرق)',
      declinationAria: 'انحراف مغناطیسی به درجه شرق',
      strikeSlider: 'آزیموت امتداد',
      dipSlider: 'زاویه شیب',
      unlock: 'باز کردن قفل',
      sampling: (count) => `نمونه‌برداری ${count}/12…`,
      captureAvg: 'ثبت میانگین',
      holdReading: 'ثبت و قفل',
      reset: 'بازنشانی',
      applyToNote: (notation) => `اعمال ${notation} در یادداشت`,
      dialCardinalN: 'ش',
      dialCardinalE: 'ق',
      dialCardinalS: 'ج',
      dialCardinalW: 'غ',
    },
    validation: {
      titleMin: 'عنوان باید حداقل ۲ کاراکتر باشد.',
      titleMax: (max) => `عنوان نباید بیشتر از ${max} کاراکتر باشد.`,
      categoryInvalid: 'یک دسته‌بندی زمین‌شناسی معتبر انتخاب کنید.',
      iugsClassInvalid: 'یک رده سنگ IUGS معتبر انتخاب کنید.',
      iugsNameMax: (max) => `نام سنگ IUGS نباید بیشتر از ${max} کاراکتر باشد.`,
      mineralRange: (label) => `درصد ${label} باید بین ۰ تا ۱۰۰ باشد.`,
      mineralTotalExceeded: (total) => `مجموع درصد کانی‌ها ${total}% است (باید ۱۰۰٪ یا کمتر باشد).`,
      latitudeRange: 'عرض جغرافیایی باید بین ۹۰- و ۹۰ باشد.',
      longitudeRange: 'طول جغرافیایی باید بین ۱۸۰- و ۱۸۰ باشد.',
      elevationRange: 'ارتفاع باید بین ۰ تا ۹٬۰۰۰ متر باشد.',
      rockTypeMax: (max) => `نوع سنگ نباید بیشتر از ${max} کاراکتر باشد.`,
      strikeRange: 'امتداد باید بین ۰° و ۳۶۰° باشد.',
      dipRange: 'شیب باید بین ۰° و ۹۰° باشد.',
      notesMax: (max) => `یادداشت میدانی نباید بیشتر از ${max} کاراکتر باشد.`,
      districtMax: (max) => `نام ولسوالی نباید بیشتر از ${max} کاراکتر باشد.`,
    },
    toasts: {
      savedLocallySignIn: 'به صورت محلی ذخیره شد — برای همگام‌سازی ابری با گوگل وارد شوید.',
      signInPrompt: 'برای همگام‌سازی ابری یادداشت‌های در صف، در تب آفلاین وارد شوید.',
      offlineQueued: 'آفلاین — تغییرات در صف این دستگاه باقی می‌ماند.',
      syncPartial: (synced, failed) => `${synced} مورد همگام شد، ${failed} مورد ناموفق — دوباره تلاش می‌شود.`,
      syncDone: (count) => `${count} مورد از صف با ابر همگام شد.`,
      allUpToDate: (time) => `تمام سوابق میدانی به‌روز هستند (${time}).`,
      syncError: (msg) => `خطای همگام‌سازی: ${msg}`,
      cloudSyncFailed: 'همگام‌سازی ابری ناموفق بود.',
      cloudListenerIssue: (msg) => `خطای ارتباط با ابر: ${msg}`,
      savedSyncing: 'به صورت محلی ذخیره شد — در حال همگام‌سازی...',
      savedOfflineQueued: 'به صورت آفلاین ذخیره شد — پس از اتصال خودکار همگام می‌شود.',
      savedLocalSignInTab: 'به صورت محلی ذخیره شد — برای همگام‌سازی در تب آفلاین وارد شوید.',
      deletedNote: (title) => `«${title}» حذف شد.`,
      geoUnavailable: 'موقعیت‌یاب در این مرورگر در دسترس نیست. شبیه‌سازی مسیر را امتحان کنید.',
      gpsSignalError: (msg) => `خطای سیگنال GPS: ${msg}. می‌توانید از شبیه‌سازی مسیر استفاده کنید.`,
      recordTwoFixesToast: 'پیش از ذخیره مسیر حداقل ۲ نقطه GPS ثبت کنید.',
      savedTrackOffline: (name) => `مسیر «${name}» به صورت آفلاین ذخیره شد.`,
      gpsUnavailableSim: 'GPS دستگاه در دسترس نیست. از بخش مسیرها شبیه‌سازی را باز کنید.',
      gpsLockFailed: 'قفل GPS انجام نشد — از مسیرها ← شبیه‌سازی استفاده کنید.',
      reconnectForPacks: 'برای دانلود بسته‌های نقشه آفلاین به اینترنت متصل شوید.',
      cachedTiles: (count, name) => `${count} کاشی برای «${name}» ذخیره شد.`,
      sectorRegisteredOffline: (name) =>
        `«${name}» برای خطوط میزان آفلاین ثبت شد (سرور کاشی در دسترس نبود).`,
      cacheCleared: 'حافظه کاشی‌های نقشه آفلاین پاک شد.',
      signedInAs: (name) => `ورود موفق با حساب ${name}.`,
      signInCancelled: 'ورود با گوگل لغو یا مسدود شد.',
      signedOut: 'خارج شدید — یادداشت‌های آفلاین روی دستگاه باقی می‌مانند.',
      offlineModeOn: 'حالت آفلاین فعال شد — نقشه‌ها و یادداشت‌ها از حافظه محلی استفاده می‌کنند.',
      offlineModeOff: 'اتصال برقرار شد — در حال بررسی یادداشت‌های در صف.',
      defaultExpeditionTrack: 'مسیر اکتشاف',
    },
    errorBoundary: {
      title: 'مشکلی پیش آمد',
      fallbackMsg: 'خطای غیرمنتظره‌ای در برنامه رخ داد.',
      reload: 'بارگذاری مجدد برنامه',
    },
    book: {
      modalTitle: 'کتاب جامع میدانی',
      bookTitle: 'کتاب جامع زمین‌شناسی و راهنمای میدانی ولایت بدخشان',
      bookSubtitle: 'سنگ‌چینه‌شناسی، زمین‌ساخت، منابع معدنی، رده‌بندی IUGS، راهنمای امتداد و شیب و گزارش زنده عملیات میدانی',
      editionLabel: 'اطلس آفلاین میدانی',
      printPdf: 'چاپ / ذخیره PDF',
      downloadMd: 'دانلود کتاب (.md)',
      closeAria: 'بستن کتاب جامع',
      tocTitle: 'فهرست مطالب کتاب',
      statsUnits: 'واحد زمین‌شناسی',
      statsFaults: 'سامانه گسلی',
      statsDeposits: 'کانسار شاخص',
      statsNotes: 'یادداشت میدانی',
      statsTracks: 'مسیر GPS',
      chapterLabel: (n) => `فصل ${n}`,
      chapters: {
        ch1: {
          title: 'جغرافیا، پستی‌وبلندی و بخش‌های میدانی بدخشان',
          intro: 'ولایت بدخشان در منتهی‌الیه شمال‌شرقی افغانستان قرار دارد و رشته‌کوه‌های هندوکش غربی، پیچ رود پنج در درواز و دالان مرتفع واخان تا کوتل واخجیر را در بر می‌گیرد.',
          coordsLabel: 'محدوده جغرافیایی',
          utmLabel: 'زون‌های تصویر UTM',
          declinationLabel: 'انحراف مغناطیسی تقریبی',
          sectorsHeading: 'بخش‌های عملیاتی و میدانی',
          colSector: 'بخش میدانی',
          colCenter: 'مرکز (عرض، طول)',
          colElev: 'ارتفاع',
          colFocus: 'تمرکز زمین‌شناسی',
          riversHeading: 'رودخانه‌های اصلی',
          peaksHeading: 'قله‌های مرتفع',
          passesHeading: 'کوتل‌های کوهستانی',
          townsHeading: 'شهرها و پایگاه‌های اصلی',
        },
        ch2: {
          title: 'واحدهای سنگ‌چینه‌شناسی و زمین‌شناسی منطقه‌ای',
          intro: 'هفت واحد سنگ‌ساختی اصلی بدخشان را تشکیل می‌دهند؛ از پی‌سنگ گنیس بلورین آرکئن–پالئوپروتروزوئیک تا نهشته‌های یخچالی فعال پلیستوسن–هولوسن پامیر.',
          colCode: 'کد',
          colUnit: 'واحد / مجموعه',
          colAge: 'سن زمین‌شناسی',
          colLithology: 'سنگ‌شناسی غالب',
        },
        ch3: {
          title: 'زمین‌ساخت، سامانه‌های گسلی و زون‌های برشی',
          intro: 'همگرایی فعال صفحه‌های هند و اوراسیا باعث ایجاد گسل‌های امتدادلغز چپ‌گرد، راندگی‌های پوسته‌ای و زون‌های برشی شکل‌پذیر در دره‌ها و کمربندهای معدنی بدخشان شده است.',
        },
        ch4: {
          title: 'کانسارها، کمربندهای جواهر و منابع معدنی شاخص',
          intro: 'بدخشان میزبان کمربندهای معدنی مشهور جهان شامل لاجورد تاریخی سرسنگ، مرمرهای یاقوت و اسپینل‌دار، رگه‌های طلا، پگماتیت‌های لیتیوم و اسکارن‌های مس مرتفع است.',
          colName: 'کانسار / اندیس',
          colCommodity: 'ماده معدنی',
          colStatus: 'وضعیت',
          colCoords: 'مختصات / ارتفاع',
          colHost: 'سنگ میزبان',
        },
        ch5: {
          title: 'رده‌بندی استاندارد سنگ‌ها (IUGS) و ترکیب کانی‌شناسی',
          intro: 'تمام مشاهدات رخنمون‌های سنگی بر اساس رده‌های استاندارد اتحادیه بین‌المللی علوم زمین (IUGS) و درصد حجمی کانی‌ها (حداکثر مجموع ۱۰۰٪) ثبت و استانداردسازی می‌شوند.',
          classesHeading: 'رده‌های استاندارد سنگ و نام‌های مرجع',
          mineralHeading: 'فیلدهای ترکیب مودال کانی‌ها (درصد حجمی)',
          mineralRule: 'مجموع درصد حجمی کانی‌ها نباید از ۱۰۰٪ بیشتر شود. برای سنگ‌های آذرین درونی و بیرونی، مقادیر کوارتز (Q)، آلکالی فلدسپات (A) و پلاژیوکلاز (P) به‌صورت خودکار برای نمایش روی نمودار مثلثی QAPF نرمال‌سازی می‌شوند.',
          qapfHeading: 'نمودار مرجع مثلثی QAPF',
          qapfCaption: 'مثلث رده‌بندی آذرین بر اساس مقادیر نرمال‌شده Q + A + P = 100%.',
        },
        ch6: {
          title: 'زمین‌شناسی ساختاری و اندازه‌گیری امتداد و شیب (RHR)',
          intro: 'صفحات ساختاری شامل لایه‌بندی، برگوارگی، درزه‌ها، رگه‌ها و صفحات گسلی با روش استاندارد قانون دست راست (Right-Hand-Rule) ثبت می‌شوند.',
          rhrHeading: 'اصول قانون دست راست (RHR)',
          rhrPoints: [
            'امتداد (Strike ۰° تا ۳۶۰°): آزیموت افقی خط تقاطع صفحه مایل سنگی با صفحه افقی.',
            'جهت شیب (Dip Direction): همیشه ۹۰° ساعتگرد نسبت به آزیموت امتداد (وقتی در راستای امتداد می‌ایستید، شیب به سمت راست شماست).',
            'زاویه شیب (Dip Angle ۰° تا ۹۰°): بیشترین زاویه میل صفحه نسبت به افق عمود بر امتداد.',
            'نمادگذاری استاندارد: امتداد سه‌رقمی / شیب دورقمی (مثلاً 045° / 35° یعنی امتداد ۴۵° با شیب ۳۵° به سوی ۱۳۵° ج.شرق).',
          ],
          protocolHeading: 'دستورالعمل کار با شیب‌سنج دیجیتال',
          protocolSteps: [
            'در ویرایشگر هر یادداشت میدانی روی «اندازه‌گیری امتداد و شیب» بزنید.',
            'در موبایل یا تبلت دکمه «فعال‌سازی سنسورها» را بزنید و پشت دستگاه را صاف روی سطح سنگ قرار دهید.',
            'در حالت مرجع قطب‌نما، انحراف مغناطیسی منطقه‌ای بدخشان (تقریباً +4°E) را بررسی کنید.',
            'برای حذف لرزش دست روی «ثبت میانگین» بزنید تا ۱۲ نمونه بردار نرمال میانگین‌گیری شوند و سپس نتیجه را در یادداشت اعمال کنید.',
          ],
          diagramCaption: 'شماتیک قانون دست راست: خط کوتاه جهت شیب (۹۰° ساعتگرد) را نشان می‌دهد.',
          diagramStrike: 'امتداد',
          diagramDip: 'شیب',
          diagramDir: 'جهت شیب (+90°)',
        },
        ch7: {
          title: 'راهنمای عملیات میدانی، GPS آفلاین و همگام‌سازی',
          intro: 'این سامانه برای دره‌های بدون آنتن بدخشان طراحی شده است. تمام کاشی‌های نقشه، یادداشت‌ها، عکس‌ها و مسیرهای GPS روی حافظه دستگاه (IndexedDB) ذخیره و پس از اتصال خودکار همگام می‌شوند.',
          packsHeading: 'بسته‌های پیشنهادی نقشه آفلاین',
          colPack: 'بسته منطقه',
          colLayer: 'لایه',
          colZoom: 'بازه زوم',
          routesHeading: 'مسیرهای مرجع پیمایش و شبیه‌سازی',
          workflowHeading: 'مراحل انجام پیمایش میدانی',
          workflowSteps: [
            'پیش از حرکت، از تب «آفلاین» کاشی‌های ماهواره‌ای یا توپوگرافی منطقه هدف را دانلود کنید.',
            'در تب «مسیرها» ثبت GPS را شروع کنید تا نقاط مسیر، مسافت، صعود/نزول ارتفاعی و سمت ذخیره شوند.',
            'روی نقشه یا در موقعیت فعلی GPS یادداشت ثبت کنید و اطلاعات IUGS، درصد کانی‌ها، امتداد/شیب و عکس محلی را بیفزایید.',
            'هر زمان خواستید خروجی GeoJSON/CSV بگیرید یا پس از بازگشت به اینترنت با حساب گوگل همگام‌سازی کنید.',
          ],
        },
        ch8: {
          title: 'پیوست میدانی: یادداشت‌ها و مسیرهای ثبت‌شده',
          intro: 'فهرست پویا و به‌روز از تمامی یادداشت‌های میدانی و مسیرهای GPS ذخیره‌شده در این دستگاه.',
          notesHeading: 'نقاط و یادداشت‌های میدانی',
          noNotes: 'هنوز یادداشتی ثبت نشده است.',
          tracksHeading: 'مسیرهای GPS ذخیره‌شده',
          noTracks: 'هنوز مسیری ذخیره نشده است.',
          colTrack: 'نام مسیر',
          colDist: 'مسافت',
          colGainLoss: 'صعود / نزول',
          colPoints: 'نقاط',
          colDuration: 'مدت',
          colSync: 'وضعیت',
        },
      },
    },
  },
};

export interface GeoDataFa {
  geologyUnits: Record<string, { name: string; age: string; lithology: string; description: string }>;
  faultLines: Record<string, { name: string; description: string }>;
  mineralDeposits: Record<string, { name: string; commodity: string; hostRock: string; notes: string }>;
  rivers: Record<string, string>;
  peaksAndTowns: Record<string, string>;
  districtZones: Record<string, { name: string; focus: string }>;
  offlineSectors: Record<string, { name: string; description: string }>;
  simulationRoutes: Record<string, { name: string; district: string }>;
  seedPois: Record<string, { title: string; rockType: string; notes: string; district: string }>;
}

export const GEO_DATA_FA: GeoDataFa = {
  geologyUnits: {
    'badakhshan-gneiss': {
      name: 'مجموعه گنیس و میگماتیت بدخشان',
      age: 'آرکئن – پالئوپروتروزوئیک',
      lithology: 'گنیس بیوتیت-گارنت، آمفیبولیت، میگماتیت',
      description:
        'پی‌سنگ بلورین دگرگونی با درجه بالا که هسته بدخشان مرکزی و شمالی را در امتداد رشته‌کوه‌های کوکچه و شغنان تشکیل می‌دهد.',
    },
    'saresang-marble': {
      name: 'کمربند مرمر و کالک-سیلیکات سرسنگ',
      age: 'پروتروزوئیک',
      lithology: 'مرمر فورستریت، شیست فلوگوپیت، اسکارن',
      description:
        'کمربند کربناته متاسوماتیک مشهور در امتداد دره علیای کوکچه که میزبان افق‌های لاجورد سرسنگ و مرمرهای اسپینل‌دار است.',
    },
    'wakhan-metasediments': {
      name: 'ترن اسلیت و فرارسوبی واخان',
      age: 'پالئوزوئیک – مزوزوئیک پیشین',
      lithology: 'اسلیت گرافیتی، فیلیت، کوارتزیت، متاماسه‌سنگ',
      description:
        'توربیدایت‌ها و اسلیت‌های عمیق دریایی به‌شدت دگرشکل‌شده در دالان واخان میان زون‌های برشی پامیر اصلی و تریچ‌میر.',
    },
    'hindukush-granitoids': {
      name: 'توده‌های نفوذی گرانیتوئید و پگماتیت هندوکش',
      age: 'تریاس – کرتاسه',
      lithology: 'گرانیت دومیکا، گرانودیوریت، پگماتیت Li-Be',
      description:
        'باتولیت‌های آذرین درونی که سنگ‌های پروتروزوئیک و پالئوزوئیک را قطع کرده‌اند؛ میزبان اصلی تورمالین، اسپودومن و زمرد-بریل.',
    },
    'darvaz-carbonates': {
      name: 'سنگ‌آهک و کمان آتشفشانی-آواری درواز',
      age: 'پرمین – ژوراسیک',
      lithology: 'سنگ‌آهک فسیل‌دار، دولومیت، توف آندزیتی',
      description:
        'گوه تکتونیکی شمال بدخشان در پیچ رود پنج شامل پرتگاه‌های کربناته مزوزوئیک و سنگ‌های آتشفشانی-آواری.',
    },
    'kokcha-alluvium': {
      name: 'آبرفت‌های حوضه کوکچه و پنج',
      age: 'نئوژن – کواترنری',
      lithology: 'کنگلومرا، ریگ رودخانه‌ای، لس، سیلت',
      description:
        'تراس‌ها و دشت‌های سیلابی ناپیوسته در دره‌های فیض‌آباد، کشم و بهارک؛ دارای نهشته‌های طلای پلاسری حاصل از فرسایش ارتفاعات.',
    },
    'pamir-glacial': {
      name: 'نهشته‌های یخچالی و مورن پامیر مرتفع',
      age: 'پلیستوسن – هولوسن',
      lithology: 'تیل یخچالی، تخته‌سنگ‌های سرگردان، برف‌چال',
      description:
        'یخچال‌های فعال آلپی و مورن‌های جانبی پلیستوسن در دره‌های پامیر بزرگ و کوچک و توده کوه نوشاق بالای ۴٬۲۰۰ متر.',
    },
  },
  faultLines: {
    'central-badakhshan-fault': {
      name: 'گسل مرکزی بدخشان',
      description:
        'زون برشی چپ‌گرد در مقیاس پوسته‌ای با روند شمال‌شرق-جنوب‌غرب از پنجشیر تا کران و منجان، جرم و پامیر.',
    },
    'darvaz-fault': {
      name: 'سامانه گسل درواز',
      description:
        'مرز فعال فشارشی-امتدادلغز چپ‌گرد که بلوک پامیر غربی را از فروافتادگی تاجیکستان در امتداد رود پنج جدا می‌کند.',
    },
    'wakhan-shear': {
      name: 'زون برشی واخان–تریچ‌میر',
      description:
        'کمربند راندگی و برش شکل‌پذیر با روند شرقی-غربی در حاشیه شمالی محور دگرگونی هندوکش از اشکاشم تا دره واخان.',
    },
    'zebak-thrust': {
      name: 'گسل زیباک–اشکاشم',
      description:
        'گسل معکوس پرشیب که کریدور دره وردوج–زیباک و رخنمون‌های مرمر لعل‌دار مرتبط را کنترل می‌کند.',
    },
    'rushan-pshart': {
      name: 'اثر درز پامیر علیا',
      description:
        'درز تکتونیکی نشان‌دهنده هم‌جواری اسلیت‌های پالئوزوئیک واخان با ترن‌های کربناته سیمرین پامیر کوچک.',
    },
  },
  mineralDeposits: {
    'sar-e-sang': {
      name: 'معدن لاجورد سرسنگ',
      commodity: 'لاجورد (Lapis Lazuli)',
      hostRock: 'مرمر فورستریت / اسکارن پروتروزوئیک',
      notes: 'کانسار تاریخی ۷۰۰۰ ساله لازوریت-پیریت-کلسیت در دیواره‌های پرشیب دره کوکچه.',
    },
    'kuh-e-lal-ishkashim': {
      name: 'زون لعل و یاقوت اشکاشم–کوه لعل',
      commodity: 'یاقوت و اسپینل',
      hostRock: 'مرمر دولومیتی میان‌لایه در گنیس',
      notes: 'عدسی‌های دگرگونی اسپینل و کوروندوم در امتداد پیچ رود پنج.',
    },
    'raghistan-gold': {
      name: 'کمربند طلای راغستان (وکادور)',
      commodity: 'طلا (رگه‌ای و پلاسری)',
      hostRock: 'رگه‌های کوارتز-کربنات در شیست',
      notes: 'فعالیت‌های استخراج سنتی و رگه‌ای طلا در خط‌الرأس‌های شمال راغستان.',
    },
    'munjan-pegmatite': {
      name: 'میدان پگماتیت کران و منجان',
      commodity: 'لیتیوم / تورمالین',
      hostRock: 'پگماتیت‌های گرانیت دومیکای مزوزوئیک',
      notes: 'رخنمون‌های اسپودومن، لپیدولیت و تورمالین البائیت چندرنگ.',
    },
    'baharak-marble': {
      name: 'کالک-سیلیکات و تالک بهارک',
      commodity: 'مرمر و تالک',
      hostRock: 'دولومیت دگرگون‌شده',
      notes: 'ذخایر سنگ تزئینی و عدسی‌های تالک با دسترسی جاده‌ای در شرق بهارک.',
    },
    'zebak-mica': {
      name: 'مسکوویت و فلدسپات زیباک',
      commodity: 'میکا / فلدسپات',
      hostRock: 'دایک‌های پگماتیت درشت‌دانه',
      notes: 'بلورهای ورقی مسکوویت و فلدسپات پتاسیم در مجاورت جاده وردوج–زیباک.',
    },
    'wakhan-copper': {
      name: 'اسکارن مس سرحد بروغیل',
      commodity: 'مس / آهن',
      hostRock: 'اسکارن کربناته مالاکیت‌دار',
      notes: 'اندیس سولفیدی مرتفع و دورافتاده در امتداد علیای رود واخان.',
    },
    'shahr-e-buzurg-gold': {
      name: 'تراس پلاسری شهربزرگ',
      commodity: 'طلای آبرفتی',
      hostRock: 'ریگ تراس‌های شبکه‌ای کواترنری',
      notes: 'نهشته‌های طلای پلاسری در امتداد شاخه‌های ورودی به رود پنج.',
    },
    'jurm-beryl': {
      name: 'اندیس بریل جرم–یمگان',
      commodity: 'بریل / زمرد',
      hostRock: 'شیست بیوتیت-آمفیبول مجاور گرانیت',
      notes: 'رگه‌های کوارتز گرمابی با کانه‌زایی جزئی بریل سبز.',
    },
  },
  rivers: {
    'kokcha-river': 'رود کوکچه',
    'panj-river': 'رود پنج',
    'wakhan-river': 'رود واخان',
    'warduj-river': 'رود وردوج',
  },
  peaksAndTowns: {
    fayzabad: 'فیض‌آباد',
    jurm: 'جرم',
    baharak: 'بهارک',
    ishkashim: 'اشکاشم',
    zebak: 'زیباک',
    khandud: 'خاندود',
    noshaq: 'قله نوشاق',
    shakawr: 'کوه شکاوور',
    langar: 'کوه لنگر',
    wakhjir: 'کوتل واخجیر',
    anjuman: 'کوتل انجمن',
    'darvaz-town': 'قلعه‌خمب',
  },
  districtZones: {
    'full-province': {
      name: 'کل ولایت بدخشان',
      focus: 'نمای تکتونیکی سراسری ولایت',
    },
    fayzabad: {
      name: 'فیض‌آباد و کوکچه',
      focus: 'تراس‌های آبرفتی و مرکز ولایت',
    },
    'jurm-saresang': {
      name: 'جرم و سرسنگ',
      focus: 'کمربند مرمر لاجورد و بریل',
    },
    'ishkashim-zebak': {
      name: 'اشکاشم و زیباک',
      focus: 'یاقوت-اسپینل و زون راندگی وردوج',
    },
    wakhan: {
      name: 'دالان واخان',
      focus: 'درز پامیر، یخچال‌ها و اسکارن مس',
    },
    'darvaz-ragh': {
      name: 'درواز و راغستان',
      focus: 'رگه‌های طلا و پیچ گسل درواز',
    },
  },
  offlineSectors: {
    'sector-province': {
      name: 'نمای کلی بدخشان',
      description: 'نقشه پایه منطقه‌ای با بزرگ‌نمایی کم تا متوسط برای کل ولایت و واخان.',
    },
    'sector-fayzabad': {
      name: 'فیض‌آباد و حوضه کوکچه',
      description: 'کاشی‌های با جزئیات بالا برای مرکز ولایت، کشم و دره سفلای کوکچه.',
    },
    'sector-saresang': {
      name: 'کمربند لاجورد جرم و سرسنگ',
      description: 'کریدور دقیق از جرم به جنوب در امتداد دره مرمر لاجورد.',
    },
    'sector-ishkashim': {
      name: 'اشکاشم، زیباک و نوشاق',
      description: 'دروازه شرقی واخان، رخنمون‌های مرمر لعل‌دار و دره وردوج.',
    },
    'sector-wakhan': {
      name: 'واخان و پامیر کوچک',
      description: 'کریدور اکتشافی مرتفع به سوی خاندود، سرحد و کوتل واخجیر.',
    },
  },
  simulationRoutes: {
    'kokcha-lapis-trek': {
      name: 'دره کوکچه ← سرسنگ',
      district: 'جرم / کران و منجان',
    },
    'wakhan-traverse': {
      name: 'پیمایش اشکاشم ← خاندود',
      district: 'اشکاشم / واخان',
    },
  },
  seedPois: {
    'seed-saresang-01': {
      title: 'عدسی علیای لاجورد سرسنگ',
      rockType: 'مرمر فورستریت-دیوپسید',
      notes:
        'رگه لاجورد آبی سیر شاخص (عرض ۱.۴ متر) در مرمر درشت‌بلور سفید همراه با بلورهای پیریت پراکنده. تماس متاسوماتیک با گنیس بیوتیتی ۴۰ متر بالاتر قابل مشاهده است.',
      district: 'کران و منجان',
    },
    'seed-ishkashim-02': {
      title: 'رخنمون مرمر اسپینل‌دار پیچ پنج',
      rockType: 'مرمر دولومیتی و فلوگوپیت',
      notes:
        'دیواره پرشیب در شرق پیچ رودخانه. ریزبلورهای اسپینل صورتی درون عدسی‌های سیلیکاتی روشن در امتداد سطوح برگوارگی مشاهده شد.',
      district: 'اشکاشم',
    },
    'seed-cbf-03': {
      title: 'پرتگاه گسل مرکزی بدخشان',
      rockType: 'گنیس کاتاکلاستیک / گوج گسلی',
      notes:
        'زون برشی شکننده-شکل‌پذیر بارز همراه با خطوط لغزش نشان‌دهنده جابه‌جایی چپ‌گرد مورب. لکه‌های جزئی اکسید آهن روی سطوح شکستگی دیده می‌شود.',
      district: 'جرم',
    },
    'seed-fayzabad-04': {
      title: 'نمونه تراس کوکچه BDK-14',
      rockType: 'ریگ رودخانه‌ای هم‌پوشان',
      notes:
        'جمع‌آوری ۳ کیلوگرم کنسانتره کانی‌های سنگین از تراس میانی رودخانه برای بررسی منشأ طلا و گارنت.',
      district: 'فیض‌آباد',
    },
    'seed-wakhan-05': {
      title: 'کمپ پایه چشمه خاندود',
      rockType: 'تراس آبرفتی یخچالی',
      notes:
        'چشمه برف‌ذوب زلال و مطمئن مناسب برای استقرار کمپ پیش از پیمایش واخان مرتفع. سکوی مورنی هموار و محفوظ از باد بعدازظهر.',
      district: 'واخان',
    },
  },
};

export function translateRockName(name: string | null | undefined, locale: Locale): string {
  if (!name) return '';
  if (locale !== 'fa') return name;
  return TRANSLATIONS.fa.iugsRockNames[name] ?? name;
}

export function localizeSeedNote(note: PoiNote, locale: Locale): {
  title: string;
  rockType: string;
  notes: string;
  district: string;
} {
  if (locale !== 'fa') {
    return {
      title: note.title,
      rockType: note.rockType,
      notes: note.notes,
      district: note.district,
    };
  }
  const faSeed = GEO_DATA_FA.seedPois[note.id];
  if (!faSeed) {
    return {
      title: note.title,
      rockType: translateRockName(note.rockType, locale),
      notes: note.notes,
      district: note.district,
    };
  }
  return {
    title: faSeed.title,
    rockType: faSeed.rockType,
    notes: faSeed.notes,
    district: faSeed.district,
  };
}

export function formatMineralSummaryLocalized(
  comp: MineralComposition | null | undefined,
  locale: Locale
): string {
  if (!comp) return '';
  const abbr = TRANSLATIONS[locale].mineralAbbr;
  const parts: string[] = [];
  if (comp.quartzPct !== null && comp.quartzPct > 0) parts.push(`${abbr.quartzPct} ${comp.quartzPct}%`);
  if (comp.alkaliFeldsparPct !== null && comp.alkaliFeldsparPct > 0) parts.push(`${abbr.alkaliFeldsparPct} ${comp.alkaliFeldsparPct}%`);
  if (comp.plagioclasePct !== null && comp.plagioclasePct > 0) parts.push(`${abbr.plagioclasePct} ${comp.plagioclasePct}%`);
  if (comp.micaPct !== null && comp.micaPct > 0) parts.push(`${abbr.micaPct} ${comp.micaPct}%`);
  if (comp.amphibolePyroxenePct !== null && comp.amphibolePyroxenePct > 0) parts.push(`${abbr.amphibolePyroxenePct} ${comp.amphibolePyroxenePct}%`);
  if (comp.calciteCarbonatePct !== null && comp.calciteCarbonatePct > 0) parts.push(`${abbr.calciteCarbonatePct} ${comp.calciteCarbonatePct}%`);
  if (comp.otherAccessoryPct !== null && comp.otherAccessoryPct > 0) parts.push(`${abbr.otherAccessoryPct} ${comp.otherAccessoryPct}%`);
  return parts.join(' · ');
}
