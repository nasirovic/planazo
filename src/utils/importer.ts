import * as XLSX from 'xlsx';
import type {
  ImportFieldKey,
  ImportSummary,
  MediaItem,
  MediaStatus,
  MediaType,
  ParsedImportData,
} from '../types/media';

export const IMPORT_FIELD_OPTIONS: { value: ImportFieldKey; label: string }[] = [
  { value: 'ignore', label: 'Ignorar columna' },
  { value: 'title', label: 'Título *' },
  { value: 'type', label: 'Tipo (Película / Serie / Juego / Audiolibro)' },
  { value: 'status', label: 'Estado (Pendiente / Empezado / Terminado)' },
  { value: 'platform', label: 'Plataforma (Audible, PS5, Netflix...)' },
  { value: 'year', label: 'Año' },
  { value: 'creator', label: 'Director / Autor / Estudio' },
  { value: 'genres', label: 'Géneros' },
  { value: 'duration', label: 'Duración' },
  { value: 'progress', label: 'Progreso (T2 E04, 60%, 12h...)' },
  { value: 'personalRating', label: 'Mi valoración (1–10)' },
  { value: 'filmAffinityScore', label: 'Nota FilmAffinity' },
  { value: 'imdbScore', label: 'Nota IMDb' },
  { value: 'dateCompleted', label: 'Fecha' },
  { value: 'notes', label: 'Notas personales' },
  { value: 'description', label: 'Descripción' },
];

export function normalizeTitleKey(title: string): string {
  return title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\(\d{4}\)/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function guessFieldMapping(headers: string[]): Record<string, ImportFieldKey> {
  const mapping: Record<string, ImportFieldKey> = {};
  const used = new Set<ImportFieldKey>();

  const rules: { field: ImportFieldKey; patterns: RegExp[] }[] = [
    {
      field: 'title',
      patterns: [/^t[ií]tulo$/i, /^title$/i, /^nombre$/i, /^name$/i, /^obra$/i, /^item$/i, /^juego$/i, /^libro$/i, /^pel[ií]cula$/i, /^serie$/i, /t[ií]tulo|title/i],
    },
    {
      field: 'type',
      patterns: [/^tipo$/i, /^type$/i, /^categor[ií]a$/i, /^category$/i, /^formato$/i, /^medio$/i],
    },
    {
      field: 'status',
      patterns: [/^estado$/i, /^status$/i, /^visto$/i, /^jugado$/i, /^escuchado$/i, /^completado$/i, /^checked$/i],
    },
    {
      field: 'platform',
      patterns: [/^plataforma$/i, /^platform$/i, /^servicio$/i, /^consola$/i, /^tienda$/i, /^store$/i, /^source$/i, /^origen$/i],
    },
    {
      field: 'year',
      patterns: [/^a[ñn]o$/i, /^year$/i, /^estreno$/i, /^release/i],
    },
    {
      field: 'creator',
      patterns: [/^director/i, /^autor/i, /^author/i, /^creador/i, /^estudio/i, /^studio/i, /^developer/i],
    },
    {
      field: 'genres',
      patterns: [/^g[eé]nero/i, /^genre/i, /^etiqueta/i, /^tags?$/i],
    },
    {
      field: 'duration',
      patterns: [/^duraci[oó]n/i, /^duration/i, /^runtime/i, /^tiempo/i, /^minutos/i, /^length/i],
    },
    {
      field: 'progress',
      patterns: [/^progreso/i, /^progress/i, /^avance/i, /^episodio/i, /^temporada/i, /^horas/i, /^porcentaje/i],
    },
    {
      field: 'filmAffinityScore',
      patterns: [/filmaffinity/i, /^fa$/i, /nota.*fa/i],
    },
    {
      field: 'imdbScore',
      patterns: [/imdb/i],
    },
    {
      field: 'personalRating',
      patterns: [/^valoraci[oó]n/i, /^nota$/i, /^puntuaci[oó]n/i, /^rating$/i, /^score$/i, /^mi nota/i, /^stars?/i],
    },
    {
      field: 'dateCompleted',
      patterns: [/^fecha/i, /^date/i, /^terminado el/i, /^visto el/i, /^added/i],
    },
    {
      field: 'notes',
      patterns: [/^nota/i, /^notas/i, /^notes?$/i, /^comentario/i, /^review/i, /^rese[ñn]a/i, /^observaci/i],
    },
    {
      field: 'description',
      patterns: [/^descripci[oó]n/i, /^sinopsis/i, /^summary/i, /^description/i, /^plot/i],
    },
  ];

  for (const header of headers) {
    const clean = header.trim();
    let matched: ImportFieldKey = 'ignore';
    for (const rule of rules) {
      if (used.has(rule.field)) continue;
      if (rule.patterns.some((rx) => rx.test(clean))) {
        matched = rule.field;
        used.add(rule.field);
        break;
      }
    }
    mapping[header] = matched;
  }

  // Si ninguna columna se detectó como título, asignar la primera columna no vacía
  if (!used.has('title') && headers.length > 0) {
    mapping[headers[0]] = 'title';
  }

  return mapping;
}

function detectListTypeHeader(line: string): { type: MediaType; platform?: string } | null {
  const clean = line.trim().replace(/:+$/, '').trim().toLowerCase();
  if (/^(audiolibros?|audiobooks?|audible)$/.test(clean)) {
    return { type: 'audiobook', platform: 'Audible' };
  }
  if (/^(games?|videojuegos?|juegos?)$/.test(clean)) {
    return { type: 'game' };
  }
  if (/^(pel[ií]culas?|movies?|cine)$/.test(clean)) {
    return { type: 'movie' };
  }
  if (/^series?$/.test(clean)) {
    return { type: 'series' };
  }
  return null;
}

function detectYearSectionHeader(line: string): string | null {
  const m = line.trim().match(/^(19\d{2}|20\d{2})(?:\s*\(([^)]+)\))?\s*:?$/);
  if (!m) return null;
  return m[2] ? `${m[1]} (${m[2].trim()})` : m[1];
}

function detectPlatformSectionHeader(line: string): { platform: string; note?: string } | null {
  const trimmed = line.trim().replace(/:+$/, '').trim();
  const m = trimmed.match(
    /^(playstation(?:\s*[1-5])?|ps[1-5]|xbox(?:\s+series\s+[xs]|\s+one|\s+360)?|steam\s*deck|steam|pc|nintendo\s+switch(?:\s*2)?|switch|audible|storytel|kindle|netflix|hbo\s*max|max|filmin|prime\s+video|apple\s+tv\+?|disney\+?)(?:\s*\(([^)]+)\))?$/i
  );
  if (!m) return null;

  const raw = m[1].toLowerCase().replace(/\s+/g, ' ').trim();
  const canonicalMap: Record<string, string> = {
    playstation: 'PlayStation',
    'playstation 5': 'PS5',
    'playstation 4': 'PS4',
    ps5: 'PS5',
    ps4: 'PS4',
    ps3: 'PS3',
    'xbox series x': 'Xbox Series X',
    'xbox series s': 'Xbox Series S',
    'xbox one': 'Xbox One',
    xbox: 'Xbox',
    'steam deck': 'Steam Deck',
    steam: 'Steam',
    pc: 'PC',
    'nintendo switch': 'Nintendo Switch',
    'nintendo switch 2': 'Nintendo Switch 2',
    switch: 'Nintendo Switch',
    audible: 'Audible',
    storytel: 'Storytel',
    kindle: 'Kindle',
    netflix: 'Netflix',
    'hbo max': 'Max',
    max: 'Max',
    filmin: 'Filmin',
    'prime video': 'Prime Video',
    'apple tv': 'Apple TV+',
    'apple tv+': 'Apple TV+',
    disney: 'Disney+',
    'disney+': 'Disney+',
  };

  const platform = canonicalMap[raw] || m[1].trim();
  const extra = m[2]?.trim();
  return {
    platform,
    note: extra ? `${platform} (${extra})` : undefined,
  };
}

export function parseRawKeepOrTextList(
  text: string,
  sourceName = 'Lista pegada',
  hintType?: MediaType
): ParsedImportData {
  const trimmedAll = text.trim();

  // Soportar JSON pegado directamente (array o exportación Planazo)
  if ((trimmedAll.startsWith('{') && trimmedAll.endsWith('}')) || (trimmedAll.startsWith('[') && trimmedAll.endsWith(']'))) {
    try {
      const parsed = JSON.parse(trimmedAll);
      const list: Record<string, unknown>[] = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.items)
          ? parsed.items
          : [];
      if (list.length > 0) {
        const headerSet = new Set<string>();
        list.forEach((entry) => {
          if (entry && typeof entry === 'object') {
            Object.keys(entry).forEach((k) => {
              if (k !== 'id' && k !== 'coverImage' && k !== 'isSample' && k !== 'posterTone') {
                headerSet.add(k);
              }
            });
          }
        });
        const headers = Array.from(headerSet);
        const rows = list.map((entry) => {
          const out: Record<string, string> = {};
          headers.forEach((h) => {
            const v = entry[h];
            if (Array.isArray(v)) out[h] = v.join(', ');
            else if (v && typeof v === 'object') out[h] = formatObjectField(v as Record<string, unknown>);
            else out[h] = v === null || v === undefined ? '' : String(v);
          });
          return out;
        });
        return { sourceName, format: 'json', headers, rows };
      }
    } catch {
      // Continuar como texto plano si no es JSON válido
    }
  }

  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  // Detectar si parece CSV con delimitadores consistentes (nunca si empieza como lista numerada)
  if (lines.length >= 2) {
    const first = lines[0];
    const looksNumbered = /^[⁰¹²³⁴⁵⁶⁷⁸⁹]*\d+[.)]\s*/.test(first) || /^[-*•]\s+/.test(first);
    const sep = first.includes(';') ? ';' : first.includes('\t') ? '\t' : first.includes(',') ? ',' : null;
    if (!looksNumbered && sep && first.split(sep).length >= 2 && lines[1].split(sep).length >= 2) {
      const wb = XLSX.read(text, { type: 'string' });
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
      if (rawRows.length > 0) {
        const headers = Object.keys(rawRows[0]);
        const rows = rawRows.map((r) => {
          const out: Record<string, string> = {};
          headers.forEach((h) => {
            out[h] = String(r[h] ?? '').trim();
          });
          return out;
        });
        return { sourceName, format: 'csv', headers, rows };
      }
    }
  }

  // Modo lista de Google Keep / notas estructuradas:
  // Reconoce encabezados de lista (audiolibros:, games:), años (2023 (desde octubre), 2024...),
  // plataformas (PlayStation, Xbox Series X, Steam Deck, PC...), numeración con erratas (⁰⁰4.),
  // autores entre paréntesis, marcadores (*), etiquetas de formato ("Libro"), checkboxes y notas.
  let suggestedType: MediaType | undefined = hintType;
  let suggestedPlatform: string | undefined;
  let currentDate = '';
  let currentPlatform = '';

  const rows: Record<string, string>[] = [];
  for (const rawLine of lines) {
    const startsWithBulletOrNumber =
      /^[-*•]?\s*\[[xX✓✔\s]?\]/.test(rawLine) ||
      /^[✓✔☑☐]\s*/.test(rawLine) ||
      /^[⁰¹²³⁴⁵⁶⁷⁸⁹]*\d+[.)]\s*/.test(rawLine) ||
      /^[-*•]\s+/.test(rawLine);

    if (!startsWithBulletOrNumber) {
      const typeHeader = detectListTypeHeader(rawLine);
      if (typeHeader) {
        suggestedType = typeHeader.type;
        if (typeHeader.platform) suggestedPlatform = typeHeader.platform;
        continue;
      }

      const yearHeader = detectYearSectionHeader(rawLine);
      if (yearHeader) {
        currentDate = yearHeader;
        continue;
      }

      const platformHeader = detectPlatformSectionHeader(rawLine);
      if (platformHeader) {
        currentPlatform = platformHeader.platform;
        continue;
      }
    }

    let line = rawLine;
    let status = '';

    if (/^[-*•]?\s*\[[xX✓✔]\]\s*/.test(line) || /^[✓✔☑]\s*/.test(line)) {
      status = 'Terminado';
      line = line.replace(/^[-*•]?\s*\[[xX✓✔]\]\s*/, '').replace(/^[✓✔☑]\s*/, '');
    } else if (/^[-*•]?\s*\[\s?\]\s*/.test(line) || /^☐\s*/.test(line)) {
      status = 'Pendiente';
      line = line.replace(/^[-*•]?\s*\[\s?\]\s*/, '').replace(/^☐\s*/, '');
    } else {
      // Quitar superíndices accidentales antes del número (ej. "⁰⁰4. ") y numeración/viñetas
      line = line
        .replace(/^[⁰¹²³⁴⁵⁶⁷⁸⁹]+\s*/, '')
        .replace(/^[-*•]\s+/, '')
        .replace(/^\d+[.)]\s*/, '');
    }

    line = line.trim();
    if (!line) continue;

    let platform = currentPlatform;
    let creator = '';
    let rating = '';
    const noteParts: string[] = [];

    // Quitar superíndices finales accidentales (ej. "Biohazard¹")
    line = line.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+$/, '').trim();

    // Detectar marcador personal al final ("*" o ".*") y conservarlo en Notas
    if (/\.?\*+\s*$/.test(line)) {
      line = line.replace(/\.?\*+\s*$/, '').trim();
      noteParts.push('Marcado con *');
    }

    // Detectar formato entre comillas al final (ej. "Libro", "Kindle")
    const formatQuoteMatch = line.match(/\s+["“”'](libro|f[ií]sico|papel|kindle|ebook|digital)["“”']\s*$/i);
    if (formatQuoteMatch) {
      const rawFmt = formatQuoteMatch[1];
      const fmt = rawFmt.charAt(0).toUpperCase() + rawFmt.slice(1).toLowerCase();
      platform = fmt;
      noteParts.push(`Formato: ${fmt}`);
      line = line.replace(formatQuoteMatch[0], '').trim();
    }

    // Extraer valoración tipo "9/10" o "(8.5/10)"
    const ratingMatch = line.match(/\b(\d{1,2}(?:[.,]\d)?)\s*\/\s*10\b/);
    if (ratingMatch) {
      rating = ratingMatch[1].replace(',', '.');
      line = line.replace(ratingMatch[0], '').trim();
    }

    // Extraer plataforma común entre paréntesis o corchetes: (PS5), [Audible], (PC)
    const platMatch = line.match(
      /[([](PS5|PS4|PC|Steam\s*Deck|Steam|Switch|Xbox(?:\s+Series\s+[XS])?|Audible|Storytel|Netflix|Max|HBO|Filmin|Prime Video|Apple TV\+?|Disney\+)[)\]]/i
    );
    if (platMatch) {
      platform = platMatch[1];
      line = line.replace(platMatch[0], '').trim();
    }

    // Separar nota tras " — " o " | "
    const noteSplit = line.split(/\s+[—|]\s+/);
    if (noteSplit.length > 1) {
      line = noteSplit[0].trim();
      noteParts.push(noteSplit.slice(1).join(' · ').trim());
    }

    // Normalizar sufijos (ng+) / (dlc) para que queden consistentes
    if (/\(\s*ng\+\s*\)$/i.test(line)) {
      line = line.replace(/\(\s*ng\+\s*\)$/i, '(NG+)');
      noteParts.push('Nueva partida +');
    } else if (/\(\s*dlc\s*\)$/i.test(line)) {
      line = line.replace(/\(\s*dlc\s*\)$/i, '(DLC)');
      noteParts.push('DLC / Expansión');
    }

    // Extraer autor entre paréntesis al final: "Título (Autor)" (sobre todo en audiolibros/libros)
    const trailingParen = line.match(/\s*\(([^()]{3,80})\)\s*$/);
    if (trailingParen) {
      const inside = trailingParen[1].trim();
      const isSpecialTag =
        /^(ng\+|dlc|remake|remastered|director'?s?\s*cut|\d{4})$/i.test(inside) ||
        /\d/.test(inside);
      const looksLikeAuthor =
        !isSpecialTag &&
        (suggestedType === 'audiobook' || (inside.includes(' ') && /^[A-ZÁÉÍÓÚÑ]/.test(inside)));

      if (looksLikeAuthor && suggestedType !== 'game') {
        creator = inside;
        line = line.slice(0, trailingParen.index).trim();
      }
    }

    // Limpiar espacios sobrantes alrededor de ":" y puntuación colgante
    line = line
      .replace(/\s+:/g, ':')
      .replace(/[-–—,:;\s]+$/, '')
      .trim();
    if (!line) continue;

    rows.push({
      Título: line,
      Autor: creator,
      Plataforma: platform,
      Fecha: currentDate,
      Estado: status,
      Valoración: rating,
      Notas: noteParts.join(' · '),
    });
  }

  // Mostrar solo las columnas con datos (manteniendo siempre Título y Plataforma/Fecha si aplican)
  const candidateHeaders = ['Título', 'Autor', 'Plataforma', 'Fecha', 'Estado', 'Valoración', 'Notas'];
  const activeHeaders = candidateHeaders.filter(
    (h) => h === 'Título' || rows.some((r) => Boolean(r[h]))
  );

  return {
    sourceName,
    format: 'keep_text',
    headers: activeHeaders,
    rows,
    suggestedType,
    suggestedPlatform,
  };
}

export async function parseUploadedFile(file: File): Promise<ParsedImportData> {
  const lower = file.name.toLowerCase();

  if (lower.endsWith('.json')) {
    const text = await file.text();
    const parsed = JSON.parse(text);

    // Soporte nativo para Google Takeout -> Keep JSON ({ title, listContent: [{ text, isChecked }], textContent })
    if (parsed && !Array.isArray(parsed) && (Array.isArray(parsed.listContent) || typeof parsed.textContent === 'string')) {
      if (Array.isArray(parsed.listContent)) {
        const rows = parsed.listContent
          .filter((entry: { text?: string }) => entry && typeof entry.text === 'string' && entry.text.trim())
          .map((entry: { text: string; isChecked?: boolean }) => ({
            Título: entry.text.trim(),
            Estado: entry.isChecked ? 'Terminado' : 'Pendiente',
            Lista: String(parsed.title || file.name),
          }));
        return {
          sourceName: String(parsed.title || file.name),
          format: 'keep_json',
          headers: ['Título', 'Estado', 'Lista'],
          rows,
        };
      }
      return parseRawKeepOrTextList(String(parsed.textContent || ''), String(parsed.title || file.name));
    }

    // JSON estándar de Planazo o genérico
    const list: Record<string, unknown>[] = Array.isArray(parsed)
      ? parsed
      : Array.isArray(parsed?.items)
        ? parsed.items
        : [];

    if (list.length === 0) {
      throw new Error('El archivo JSON no contiene elementos reconocibles.');
    }

    const headerSet = new Set<string>();
    list.forEach((entry) => {
      if (entry && typeof entry === 'object') {
        Object.keys(entry).forEach((k) => {
          if (k !== 'id' && k !== 'coverImage' && k !== 'isSample' && k !== 'posterTone') {
            headerSet.add(k);
          }
        });
      }
    });
    const headers = Array.from(headerSet);
    const rows = list.map((entry) => {
      const out: Record<string, string> = {};
      headers.forEach((h) => {
        const v = entry[h];
        if (Array.isArray(v)) out[h] = v.join(', ');
        else if (v && typeof v === 'object') out[h] = formatObjectField(v as Record<string, unknown>);
        else out[h] = v === null || v === undefined ? '' : String(v);
      });
      return out;
    });
    return { sourceName: file.name, format: 'json', headers, rows };
  }

  if (lower.endsWith('.txt') || lower.endsWith('.md')) {
    const text = await file.text();
    return parseRawKeepOrTextList(text, file.name);
  }

  // CSV o Excel (.xlsx / .xls) con SheetJS
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) {
    throw new Error('No se encontró ninguna hoja en el archivo.');
  }
  const sheet = workbook.Sheets[sheetName];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });

  if (rawRows.length === 0) {
    throw new Error('El archivo no contiene filas con datos.');
  }

  const headers = Object.keys(rawRows[0]);
  const rows = rawRows.map((r) => {
    const out: Record<string, string> = {};
    headers.forEach((h) => {
      out[h] = String(r[h] ?? '').trim();
    });
    return out;
  });

  return {
    sourceName: file.name,
    format: lower.endsWith('.csv') || lower.endsWith('.tsv') ? 'csv' : 'excel',
    headers,
    rows,
  };
}

function formatObjectField(obj: Record<string, unknown>): string {
  if ('season' in obj && 'episode' in obj) {
    return `T${obj.season} E${obj.episode}`;
  }
  if ('percent' in obj) {
    return `${obj.percent}%`;
  }
  if ('listenedMinutes' in obj) {
    return `${obj.listenedMinutes} min`;
  }
  return JSON.stringify(obj);
}

function parseMediaType(raw: string, fallback: MediaType): MediaType {
  const v = raw.toLowerCase().trim();
  if (!v) return fallback;
  if (/pel[ií]cula|movie|film|cine/.test(v)) return 'movie';
  if (/serie|tv|show|miniserie/.test(v)) return 'series';
  if (/juego|game|videojuego|ps5|ps4|xbox|switch|steam/.test(v)) return 'game';
  if (/audio|libro|book|audible|storytel|podcast/.test(v)) return 'audiobook';
  return fallback;
}

function parseStatus(raw: string, fallback: MediaStatus): MediaStatus {
  const v = raw.toLowerCase().trim();
  if (!v) return fallback;
  if (/descart|no me interesa|paso|dropped|skipped|ignored|never/.test(v)) {
    return 'descartado';
  }
  if (/termin|visto|vista|jugado|escuchado|complet|done|finished|watched|played|true|sí|si|1|✓/.test(v)) {
    return 'terminado';
  }
  if (/empez|en curso|viendo|jugando|escuchando|playing|watching|in progress|paused/.test(v)) {
    return 'empezado';
  }
  if (/pendient|quiero|watchlist|to watch|backlog|por ver|por jugar|guardar|false|0/.test(v)) {
    return 'pendiente';
  }
  if (/desconoc|sin registrar|unknown/.test(v)) {
    return 'sin_registrar';
  }
  return fallback;
}

function parseNumber(raw: string): number | undefined {
  if (!raw) return undefined;
  const cleaned = raw.replace(',', '.').match(/-?\d+(?:\.\d+)?/);
  if (!cleaned) return undefined;
  const n = Number(cleaned[0]);
  return Number.isFinite(n) ? n : undefined;
}

function parseDurationMinutes(raw: string): number | undefined {
  if (!raw) return undefined;
  const lower = raw.toLowerCase().trim();
  const hm = lower.match(/(\d+)\s*h(?:oras?)?\s*(\d+)?\s*(?:m|min)?/);
  if (hm) {
    const h = Number(hm[1]);
    const m = hm[2] ? Number(hm[2]) : 0;
    return h * 60 + m;
  }
  const n = parseNumber(lower);
  if (!n) return undefined;
  if (lower.includes('h') && !lower.includes('min')) return Math.round(n * 60);
  return Math.round(n);
}

export function buildMediaItemFromRow(
  row: Record<string, string>,
  mapping: Record<string, ImportFieldKey>,
  defaults: {
    defaultType: MediaType;
    defaultStatus: MediaStatus;
    defaultPlatform: string;
  }
): MediaItem | null {
  const getVal = (field: ImportFieldKey): string => {
    for (const [col, mapped] of Object.entries(mapping)) {
      if (mapped === field) {
        const val = (row[col] || '').trim();
        if (val) return val;
      }
    }
    return '';
  };

  const title = getVal('title');
  if (!title) return null;

  const type = parseMediaType(getVal('type'), defaults.defaultType);
  const status = parseStatus(getVal('status'), defaults.defaultStatus);
  const platform = getVal('platform') || defaults.defaultPlatform || undefined;
  const yearNum = parseNumber(getVal('year'));
  const year = yearNum && yearNum >= 1900 && yearNum <= 2035 ? Math.round(yearNum) : undefined;
  const creator = getVal('creator') || undefined;
  const rawGenres = getVal('genres');
  const genres = rawGenres
    ? rawGenres
        .split(/[,;/|]/)
        .map((g) => g.trim())
        .filter(Boolean)
    : ['Sin clasificar'];

  const durationMinutes = parseDurationMinutes(getVal('duration'));
  const personalRaw = parseNumber(getVal('personalRating'));
  const personalRating =
    typeof personalRaw === 'number' && personalRaw > 0 && personalRaw <= 10
      ? Number(personalRaw.toFixed(1))
      : null;

  const faRaw = parseNumber(getVal('filmAffinityScore'));
  const filmAffinityScore =
    typeof faRaw === 'number' && faRaw > 0 && faRaw <= 10 ? Number(faRaw.toFixed(1)) : null;

  const imdbRaw = parseNumber(getVal('imdbScore'));
  const imdbScore =
    typeof imdbRaw === 'number' && imdbRaw > 0 && imdbRaw <= 10 ? Number(imdbRaw.toFixed(1)) : null;

  const dateCompleted = getVal('dateCompleted') || (status === 'terminado' ? new Date().toISOString().slice(0, 10) : undefined);
  const notes = getVal('notes') || undefined;
  const description =
    getVal('description') ||
    (creator ? `Importado a tu biblioteca personal (${creator}).` : 'Importado a tu biblioteca personal en Planazo.');

  const progressText = getVal('progress');
  const item: MediaItem = {
    id: `imp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    title,
    type,
    year,
    creator,
    genres,
    moods: type === 'audiobook' ? ['escucha_relajada'] : ['trama_profunda'],
    status,
    liked: personalRating !== null ? personalRating >= 7.5 : undefined,
    durationMinutes,
    sessionMinutes: type === 'audiobook' ? 40 : type === 'game' ? 60 : durationMinutes,
    platform,
    description,
    personalRating,
    filmAffinityScore,
    filmAffinityVerified: filmAffinityScore !== null,
    imdbScore,
    imdbVerified: imdbScore !== null,
    notes,
    dateAdded: new Date().toISOString().slice(0, 10),
    dateCompleted,
    isSample: false,
  };

  // Parseo inteligente de progreso según tipo
  if (progressText) {
    if (type === 'series') {
      const se = progressText.match(/[ts]?\s*(\d+)\s*[x·e,\-\s]+[ep]?\s*(\d+)/i);
      if (se) {
        item.seriesProgress = { season: Number(se[1]), episode: Number(se[2]) };
      }
    } else if (type === 'game') {
      const pct = progressText.match(/(\d{1,3})\s*%/);
      const hrs = progressText.match(/(\d+(?:[.,]\d+)?)\s*h/i);
      item.gameProgress = {
        percent: pct ? Math.min(100, Number(pct[1])) : status === 'terminado' ? 100 : undefined,
        hoursPlayed: hrs ? Number(hrs[1].replace(',', '.')) : undefined,
      };
    } else if (type === 'audiobook') {
      const mins = parseDurationMinutes(progressText);
      item.audiobookProgress = {
        listenedMinutes: mins,
        totalMinutes: durationMinutes,
      };
    } else if (type === 'movie') {
      const mins = parseDurationMinutes(progressText);
      if (mins) item.movieProgress = { watchedMinutes: mins };
    }
  } else if (status === 'terminado') {
    if (type === 'game') item.gameProgress = { percent: 100 };
    if (type === 'audiobook' && durationMinutes) {
      item.audiobookProgress = { listenedMinutes: durationMinutes, totalMinutes: durationMinutes };
    }
  }

  return item;
}

export interface PreviewAnalysis {
  newItems: MediaItem[];
  merges: { existing: MediaItem; incoming: MediaItem; merged: MediaItem }[];
  skippedExact: number;
  invalidRows: number;
}

export function mergeMediaItems(existing: MediaItem, incoming: MediaItem): MediaItem {
  // Conserva los datos útiles existentes y completa lo que falte (nunca duplica)
  const statusRank: Record<MediaStatus, number> = {
    sin_registrar: 0,
    pendiente: 1,
    descartado: 2,
    empezado: 3,
    terminado: 4,
  };

  const mergedStatus =
    statusRank[incoming.status] > statusRank[existing.status] ? incoming.status : existing.status;

  const combinedNotes =
    existing.notes && incoming.notes && !existing.notes.includes(incoming.notes)
      ? `${existing.notes}\n${incoming.notes}`
      : existing.notes || incoming.notes;

  const mergedGenres = Array.from(
    new Set([
      ...existing.genres.filter((g) => g !== 'Por clasificar' && g !== 'Sin clasificar'),
      ...incoming.genres.filter((g) => g !== 'Por clasificar' && g !== 'Sin clasificar'),
    ])
  );

  return {
    ...existing,
    isSample: false, // Promovido a biblioteca real al coincidir con lista del usuario
    status: mergedStatus,
    year: existing.year || incoming.year,
    creator: existing.creator || incoming.creator,
    platform: existing.platform || incoming.platform,
    durationMinutes: existing.durationMinutes || incoming.durationMinutes,
    personalRating: existing.personalRating ?? incoming.personalRating ?? null,
    liked: existing.liked ?? incoming.liked,
    filmAffinityScore: existing.filmAffinityScore ?? incoming.filmAffinityScore ?? null,
    filmAffinityVerified: existing.filmAffinityVerified || incoming.filmAffinityVerified,
    imdbScore: existing.imdbScore ?? incoming.imdbScore ?? null,
    imdbVerified: existing.imdbVerified || incoming.imdbVerified,
    dateCompleted: existing.dateCompleted || incoming.dateCompleted,
    notes: combinedNotes,
    genres: mergedGenres.length > 0 ? mergedGenres : existing.genres,
    seriesProgress: existing.seriesProgress || incoming.seriesProgress,
    gameProgress: existing.gameProgress || incoming.gameProgress,
    audiobookProgress: existing.audiobookProgress || incoming.audiobookProgress,
    movieProgress: existing.movieProgress || incoming.movieProgress,
  };
}

export function analyzeImportRows(
  rows: Record<string, string>[],
  mapping: Record<string, ImportFieldKey>,
  existingItems: MediaItem[],
  defaults: {
    defaultType: MediaType;
    defaultStatus: MediaStatus;
    defaultPlatform: string;
  }
): PreviewAnalysis {
  const existingMap = new Map<string, MediaItem>();
  existingItems.forEach((it) => {
    existingMap.set(`${it.type}::${normalizeTitleKey(it.title)}`, it);
    if (it.originalTitle) {
      existingMap.set(`${it.type}::${normalizeTitleKey(it.originalTitle)}`, it);
    }
  });

  const seenIncoming = new Map<string, MediaItem>();
  const newItems: MediaItem[] = [];
  const merges: { existing: MediaItem; incoming: MediaItem; merged: MediaItem }[] = [];
  let skippedExact = 0;
  let invalidRows = 0;

  for (const row of rows) {
    const candidate = buildMediaItemFromRow(row, mapping, defaults);
    if (!candidate) {
      invalidRows++;
      continue;
    }

    const key = `${candidate.type}::${normalizeTitleKey(candidate.title)}`;
    const prevIncoming = seenIncoming.get(key);
    if (prevIncoming) {
      // Si aparece en otra plataforma o año dentro de la misma lista, conservar el dato sin duplicar tarjeta
      const extraBits: string[] = [];
      if (candidate.platform && candidate.platform !== prevIncoming.platform) {
        extraBits.push(candidate.platform);
      }
      if (candidate.dateCompleted && candidate.dateCompleted !== prevIncoming.dateCompleted) {
        extraBits.push(candidate.dateCompleted);
      }
      if (extraBits.length > 0) {
        const extraNote = `También registrado en ${extraBits.join(' · ')}`;
        prevIncoming.notes = prevIncoming.notes
          ? prevIncoming.notes.includes(extraNote)
            ? prevIncoming.notes
            : `${prevIncoming.notes}\n${extraNote}`
          : extraNote;
      }
      skippedExact++;
      continue;
    }

    const existing = existingMap.get(key);
    if (existing) {
      const merged = mergeMediaItems(existing, candidate);
      seenIncoming.set(key, merged);
      const changed =
        merged.status !== existing.status ||
        merged.platform !== existing.platform ||
        merged.creator !== existing.creator ||
        merged.personalRating !== existing.personalRating ||
        merged.notes !== existing.notes ||
        merged.dateCompleted !== existing.dateCompleted ||
        merged.isSample !== existing.isSample;
      if (changed) {
        merges.push({ existing, incoming: candidate, merged });
      } else {
        skippedExact++;
      }
    } else {
      seenIncoming.set(key, candidate);
      newItems.push(candidate);
    }
  }

  return { newItems, merges, skippedExact, invalidRows };
}

export function commitImportAnalysis(
  existingItems: MediaItem[],
  analysis: PreviewAnalysis
): { updatedItems: MediaItem[]; summary: ImportSummary } {
  const mergeById = new Map<string, MediaItem>();
  analysis.merges.forEach((m) => mergeById.set(m.existing.id, m.merged));

  const updated = existingItems.map((it) => mergeById.get(it.id) || it);
  const updatedItems = [...analysis.newItems, ...updated];

  return {
    updatedItems,
    summary: {
      added: analysis.newItems.length,
      merged: analysis.merges.length,
      skippedExact: analysis.skippedExact,
    },
  };
}

// =========================================================================
// EXPORTACIÓN (JSON, CSV, Excel .xlsx)
// =========================================================================

function toExportRow(item: MediaItem) {
  let progress = '';
  if (item.type === 'series' && item.seriesProgress) {
    progress = `T${item.seriesProgress.season} E${item.seriesProgress.episode}`;
  } else if (item.type === 'game' && item.gameProgress) {
    progress =
      typeof item.gameProgress.percent === 'number'
        ? `${item.gameProgress.percent}%`
        : item.gameProgress.hoursPlayed
          ? `${item.gameProgress.hoursPlayed} h`
          : '';
  } else if (item.type === 'audiobook' && item.audiobookProgress?.listenedMinutes) {
    progress = `${item.audiobookProgress.listenedMinutes} min`;
  } else if (item.type === 'movie' && item.movieProgress?.watchedMinutes) {
    progress = `${item.movieProgress.watchedMinutes} min`;
  }

  return {
    Título: item.title,
    'Título original': item.originalTitle || '',
    Tipo: item.type,
    Estado: item.status,
    Año: item.year || '',
    'Director / Autor / Estudio': item.creator || '',
    Géneros: item.genres.join(', '),
    Plataforma: item.platform || '',
    'Duración (min)': item.durationMinutes || '',
    Progreso: progress,
    'Mi valoración': item.personalRating ?? '',
    'Nota FilmAffinity': item.filmAffinityVerified && item.filmAffinityScore ? item.filmAffinityScore : '',
    'Nota IMDb': item.imdbVerified && item.imdbScore ? item.imdbScore : '',
    Fecha: item.dateCompleted || item.dateAdded,
    Notas: item.notes || '',
    Ejemplo: item.isSample ? 'Sí' : 'No',
  };
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportLibraryAsJson(items: MediaItem[], filename = 'planazo-biblioteca.json') {
  const payload = {
    app: 'Planazo',
    exportedAt: new Date().toISOString(),
    count: items.length,
    items,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
  triggerDownload(blob, filename);
}

export function exportLibraryAsCsv(items: MediaItem[], filename = 'planazo-biblioteca.csv') {
  const rows = items.map(toExportRow);
  const sheet = XLSX.utils.json_to_sheet(rows);
  const csv = '\uFEFF' + XLSX.utils.sheet_to_csv(sheet);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  triggerDownload(blob, filename);
}

export function exportLibraryAsExcel(items: MediaItem[], filename = 'planazo-biblioteca.xlsx') {
  const wb = XLSX.utils.book_new();
  const byType: { key: MediaType; name: string }[] = [
    { key: 'movie', name: 'Películas' },
    { key: 'series', name: 'Series' },
    { key: 'game', name: 'Videojuegos' },
    { key: 'audiobook', name: 'Audiolibros' },
  ];

  // Hoja general
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(items.map(toExportRow)), 'Todo');

  // Hojas separadas por biblioteca
  byType.forEach(({ key, name }) => {
    const subset = items.filter((i) => i.type === key);
    if (subset.length > 0) {
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(subset.map(toExportRow)), name);
    }
  });

  const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  const blob = new Blob([out], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  triggerDownload(blob, filename);
}
