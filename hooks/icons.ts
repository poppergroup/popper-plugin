// The skills' icons, from the Popper research agent's catalog (popper-web,
// Catalog/CatalogThumb.js and CatalogDataIcons.js), redrawn as SVG documents
// for the pane's `Svg` element. A routine's is an abstract schematic on a wide
// tile (a method); a data guide's is a colour pictogram of the source on a
// square tile (material Popper holds), so the two kinds read apart before
// their names are read.
//
// A skill the server publishes later with no icon here gets its kind's
// default. The terminal draws no Svg: it gets the icon's colour as a dot.

const RED = '#f6646a'
const GREEN = '#3ddc8a'
const LIGHT = '#b9b9bf'
const DIM = '#85858b'
const RULE = '#606064'

// The tiles: a routine's wide and flat, a data guide's square and raised.
const ROUTINE_TILE = { width: 40, height: 26 }
const DATA_TILE = { width: 40, height: 40 }
const TILE_CUT = '#1d1e22' // a data tile's colour: outlines a pictogram's overlapping shapes
const CUT = `stroke="${TILE_CUT}" stroke-width="1.3" paint-order="stroke"`

// A routine's schematic, on a 28×16 grid.
const SCHEMATICS: Record<string, string> = {
  // the players on a matter: scattered dots, some for, some against
  dots:
    `<circle cx="6" cy="5" r="1.6" fill="${LIGHT}"/><circle cx="13" cy="4" r="1.6" fill="${GREEN}"/>` +
    `<circle cx="21" cy="6" r="1.6" fill="${GREEN}"/><circle cx="8" cy="12" r="1.6" fill="${LIGHT}"/>` +
    `<circle cx="16" cy="11" r="1.6" fill="${RED}"/><circle cx="23" cy="12" r="1.6" fill="${LIGHT}"/>`,
  // each company's stance on a line
  stance:
    `<path d="M4 4h20M4 8h20M4 12h20" fill="none" stroke="${RULE}" stroke-width="1"/>` +
    `<circle cx="19" cy="4" r="1.8" fill="${GREEN}"/><circle cx="9" cy="8" r="1.8" fill="${RED}"/>` +
    `<circle cx="15" cy="12" r="1.8" fill="${GREEN}"/>`,
  // one person, and the rows of what they did
  rows:
    `<circle cx="6" cy="8" r="3" fill="${LIGHT}"/><rect x="12" y="4" width="12" height="2" rx=".8" fill="${LIGHT}"/>` +
    `<rect x="12" y="7.5" width="9" height="2" rx=".8" fill="${GREEN}"/>` +
    `<rect x="12" y="11" width="6" height="2" rx=".8" fill="${DIM}"/>`,
}

// A data guide's pictogram, on a 24×24 grid.
const PICTOGRAMS: Record<string, string> = {
  // social media: a photo post with a chat bubble over it
  social:
    '<defs><linearGradient id="p" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#fbb040"/>' +
    '<stop offset=".5" stop-color="#e1306c"/><stop offset="1" stop-color="#8a3ab9"/></linearGradient></defs>' +
    '<rect x="2" y="2.5" width="14" height="12" rx="3" fill="url(#p)"/>' +
    '<circle cx="12.2" cy="6.3" r="1.4" fill="#fff" opacity=".92"/>' +
    '<path d="M4.2 12.6l3.4-3.9 2.4 2.6 1.6-1.7 2.7 3z" fill="#fff" opacity=".92"/>' +
    `<path d="M13.6 11.4h5.8a2.6 2.6 0 0 1 2.6 2.6v3a2.6 2.6 0 0 1-2.6 2.6h-3.1L13.6 22v-2.4a2.6 2.6 0 0 1-2.6-2.6v-3a2.6 2.6 0 0 1 2.6-2.6z" fill="#3d7ff2" ${CUT}/>` +
    '<circle cx="14.2" cy="15.5" r=".95" fill="#fff"/><circle cx="16.5" cy="15.5" r=".95" fill="#fff"/>' +
    '<circle cx="18.8" cy="15.5" r=".95" fill="#fff"/>',
  // speeches and hearings: a microphone on its stand, sound on both sides
  speeches:
    '<defs><linearGradient id="m" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#f3f5f8"/>' +
    '<stop offset="1" stop-color="#aeb5bf"/></linearGradient></defs>' +
    '<path d="M5.3 6.4q-1.5 2.9 0 5.8M2.6 4.6q-2.4 4.7 0 9.4M18.7 6.4q1.5 2.9 0 5.8M21.4 4.6q2.4 4.7 0 9.4" fill="none" stroke="#34c77b" stroke-width="1.5" stroke-linecap="round"/>' +
    '<path d="M7 10.6a5 5 0 0 0 10 0" fill="none" stroke="#c4cad2" stroke-width="1.4" stroke-linecap="round"/>' +
    '<path d="M12 15.8v4M8.8 20.8h6.4" fill="none" stroke="#c4cad2" stroke-width="1.5" stroke-linecap="round"/>' +
    '<rect x="9" y="2" width="6" height="11" rx="3" fill="url(#m)"/>' +
    '<path d="M9.7 5.4h4.6M9.7 7.4h4.6M9.7 9.4h4.6" stroke="#7d848f" stroke-width=".7"/>',
  // news: a folded newspaper, masthead, picture and columns
  news:
    '<rect x="16.5" y="6.5" width="5.5" height="14" rx="1.6" fill="#8fa3bf"/>' +
    '<rect x="2" y="3.5" width="17" height="17" rx="2" fill="#e4e9f0"/>' +
    '<rect x="4" y="5.6" width="13" height="2.4" rx=".6" fill="#28313c"/>' +
    '<rect x="4" y="9.6" width="5.8" height="4.8" rx=".7" fill="#3d7ff2"/>' +
    '<path d="M11.3 10.2h5.7M11.3 12.2h5.7M11.3 14.2h4M4 16.4h13M4 18.3h9" stroke="#7f8b9c" stroke-width="1"/>',
  // a record: a bill with an amber ribbon and one marked clause
  record:
    '<path d="M5.5 2.5h9.6l4.4 4.4v13.1a1.6 1.6 0 0 1-1.6 1.6H5.5a1.6 1.6 0 0 1-1.6-1.6V4.1a1.6 1.6 0 0 1 1.6-1.6z" fill="#e6eaf0"/>' +
    '<path d="M15.1 2.5v3.2a1.2 1.2 0 0 0 1.2 1.2h3.2z" fill="#b3bdca"/>' +
    '<path d="M6.6 10.2h9.8M6.6 12.7h9.8M6.6 17.7h8" stroke="#7f8b9c" stroke-width="1.1"/>' +
    '<rect x="6.2" y="14.4" width="7.6" height="1.9" rx=".5" fill="#f5a524"/>' +
    `<path d="M7 1.5h3.4v6.4L8.7 6.6 7 7.9z" fill="#f5a524" ${CUT}/>`,
  // officials' meetings: three people, one in front
  meetings:
    '<circle cx="6.3" cy="8.2" r="2.5" fill="#8577d6"/><path d="M1.8 17.6a4.5 4.5 0 0 1 9 0v.9h-9z" fill="#8577d6"/>' +
    '<circle cx="17.7" cy="8.2" r="2.5" fill="#35b3a2"/><path d="M13.2 17.6a4.5 4.5 0 0 1 9 0v.9h-9z" fill="#35b3a2"/>' +
    `<circle cx="12" cy="9.6" r="3" fill="#f2c26b" ${CUT}/>` +
    `<path d="M6.4 20.6a5.6 5.6 0 0 1 11.2 0v1H6.4z" fill="#f2c26b" ${CUT}/>`,
  // company data: office buildings
  company:
    '<rect x="9.8" y="2.2" width="10.4" height="19.3" rx="1" fill="#3d7ff2"/>' +
    '<path d="M12.2 5h2M16 5h2M12.2 8h2M16 8h2M12.2 11h2M16 11h2M12.2 14h2M16 14h2M12.2 17h2M16 17h2" stroke="#cfe0ff" stroke-width="1.5"/>' +
    `<rect x="3.6" y="9.8" width="7.6" height="11.7" rx="1" fill="#8fb6ff" ${CUT}/>` +
    '<path d="M5.3 12.6h1.7M8 12.6h1.7M5.3 15.4h1.7M8 15.4h1.7M5.3 18.2h1.7M8 18.2h1.7" stroke="#2c5fb8" stroke-width="1.4"/>' +
    '<rect x="2.4" y="21.3" width="19.2" height="1.1" rx=".55" fill="#6b7787"/>',
}

// Each skill's drawing, and the colour the terminal shows for it.
const BY_SKILL: Record<string, { drawing: string; color: string }> = {
  'stakeholder-map': { drawing: 'dots', color: GREEN },
  'company-positions': { drawing: 'stance', color: GREEN },
  'pivotal-actor-dossier': { drawing: 'rows', color: LIGHT },
  'company-data': { drawing: 'company', color: '#3d7ff2' },
  news: { drawing: 'news', color: '#8fa3bf' },
  'officials-meetings': { drawing: 'meetings', color: '#f2c26b' },
  'social-media': { drawing: 'social', color: '#e1306c' },
  'speeches-and-hearings': { drawing: 'speeches', color: '#34c77b' },
}
const DEFAULTS = {
  routine: { drawing: 'dots', color: GREEN },
  data: { drawing: 'record', color: '#f5a524' },
}

export type Icon = {
  /** The SVG document, tile included. */
  source: string
  width: number
  height: number
  /** The icon's main colour, for a surface that draws no SVG. */
  color: string
}

function tile(kind: 'routine' | 'data', inner: string, bright: boolean): string {
  if (kind === 'routine') {
    const { width, height } = ROUTINE_TILE
    const fill = bright ? '#1b2331' : '#161618'
    const stroke = bright ? '#7096cf' : '#2e2e33'
    return (
      `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">` +
      `<rect x=".5" y=".5" width="${width - 1}" height="${height - 1}" rx="5" fill="${fill}" stroke="${stroke}"/>` +
      `<g transform="translate(6 5)">${inner}</g></svg>`
    )
  }
  const { width, height } = DATA_TILE
  const stroke = bright ? '#7096cf' : '#34353b'
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">` +
    '<defs><linearGradient id="t" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#232429"/>' +
    `<stop offset="1" stop-color="${TILE_CUT}"/></linearGradient></defs>` +
    `<rect x=".5" y=".5" width="${width - 1}" height="${height - 1}" rx="9" fill="url(#t)" stroke="${stroke}"/>` +
    `<g transform="translate(7 7) scale(1.08)">${inner}</g></svg>`
  )
}

/** A skill's icon on its tile; `bright` rims the tile in Popper's blue, for a picked skill. */
export function iconFor(skill: { name: string; kind: 'routine' | 'data' }, bright = false): Icon {
  const known = BY_SKILL[skill.name]
  const { drawing, color } = known ?? DEFAULTS[skill.kind]
  // A known skill keeps its drawing whatever kind it is filed under; else its kind's default.
  const isRoutine = drawing in SCHEMATICS
  const kind = isRoutine ? 'routine' : 'data'
  const inner = (isRoutine ? SCHEMATICS[drawing] : PICTOGRAMS[drawing]) ?? ''
  const { width, height } = isRoutine ? ROUTINE_TILE : DATA_TILE
  return { source: tile(kind, inner, bright), width, height, color }
}
