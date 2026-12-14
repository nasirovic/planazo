import { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardPaste,
  Download,
  FileSpreadsheet,
  FileText,
  Gamepad2,
  Headphones,
  Upload,
  X,
} from 'lucide-react';
import type {
  ImportFieldKey,
  ImportSummary,
  MediaItem,
  MediaStatus,
  MediaType,
  ParsedImportData,
} from '../types/media';
import {
  IMPORT_FIELD_OPTIONS,
  analyzeImportRows,
  commitImportAnalysis,
  exportLibraryAsCsv,
  exportLibraryAsExcel,
  exportLibraryAsJson,
  guessFieldMapping,
  parseRawKeepOrTextList,
  parseUploadedFile,
} from '../utils/importer';

interface ImportExportModalProps {
  isOpen: boolean;
  items: MediaItem[];
  defaultType: MediaType;
  onClose: () => void;
  onCommitImport: (updatedItems: MediaItem[], summary: ImportSummary, removedSamples: number) => void;
}

type ModalTab = 'file' | 'keep' | 'export';

export function ImportExportModal({
  isOpen,
  items,
  defaultType,
  onClose,
  onCommitImport,
}: ImportExportModalProps) {
  const [tab, setTab] = useState<ModalTab>('file');
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [parsed, setParsed] = useState<ParsedImportData | null>(null);
  const [mapping, setMapping] = useState<Record<string, ImportFieldKey>>({});
  const [importDefaultType, setImportDefaultType] = useState<MediaType>(defaultType);
  const [importDefaultStatus, setImportDefaultStatus] = useState<MediaStatus>('terminado');
  const [importDefaultPlatform, setImportDefaultPlatform] = useState('');
  const [keepPresetHint, setKeepPresetHint] = useState<MediaType | undefined>(undefined);
  const [removeSamplesOnImport, setRemoveSamplesOnImport] = useState(false);
  const [replaceLibraryOnImport, setReplaceLibraryOnImport] = useState(false);
  const [pastedText, setPastedText] = useState('');
  const [exportScope, setExportScope] = useState<MediaType | 'all'>('all');
  const [exportExcludeSamples, setExportExcludeSamples] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const effectiveBaseItems = useMemo(() => {
    if (!parsed) return items;
    if (replaceLibraryOnImport) {
      return items.filter((it) => it.type !== importDefaultType);
    }
    if (removeSamplesOnImport) {
      return items.filter((it) => !(it.isSample && it.type === importDefaultType));
    }
    return items;
  }, [parsed, items, replaceLibraryOnImport, removeSamplesOnImport, importDefaultType]);

  const analysis = useMemo(() => {
    if (!parsed) return null;
    return analyzeImportRows(parsed.rows, mapping, effectiveBaseItems, {
      defaultType: importDefaultType,
      defaultStatus: importDefaultStatus,
      defaultPlatform: importDefaultPlatform,
    });
  }, [parsed, mapping, effectiveBaseItems, importDefaultType, importDefaultStatus, importDefaultPlatform]);

  if (!isOpen) return null;

  const resetReview = () => {
    setParsed(null);
    setMapping({});
    setError(null);
    setReplaceLibraryOnImport(false);
    setKeepPresetHint(undefined);
  };

  const handleFile = async (file: File) => {
    setError(null);
    try {
      const data = await parseUploadedFile(file);
      setParsed(data);
      setMapping(guessFieldMapping(data.headers));
      const lower = file.name.toLowerCase();
      if (/audio|audible|libro/.test(lower)) {
        setImportDefaultType('audiobook');
        setImportDefaultPlatform('Audible');
        setImportDefaultStatus('terminado');
      } else if (/game|juego|steam|ps5/.test(lower)) {
        setImportDefaultType('game');
        setImportDefaultStatus('terminado');
      } else if (/serie|tv/.test(lower)) {
        setImportDefaultType('series');
      } else if (/peli|movie|film/.test(lower)) {
        setImportDefaultType('movie');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo leer el archivo seleccionado.');
    }
  };

  const handleParsePaste = () => {
    setError(null);
    if (!pastedText.trim()) {
      setError('Pega primero tu lista de títulos (una línea por título o texto copiado de Keep).');
      return;
    }
    const data = parseRawKeepOrTextList(pastedText, 'Lista pegada desde Keep / texto', keepPresetHint);
    if (data.rows.length === 0) {
      setError('No se detectaron títulos válidos en el texto pegado.');
      return;
    }
    if (data.suggestedType) {
      setImportDefaultType(data.suggestedType);
      setImportDefaultStatus('terminado');
      if (data.suggestedPlatform !== undefined) {
        setImportDefaultPlatform(data.suggestedPlatform);
      } else if (data.suggestedType === 'game') {
        setImportDefaultPlatform('');
      }
    }
    setParsed(data);
    setMapping(guessFieldMapping(data.headers));
  };

  const applyKeepPreset = (preset: 'games' | 'audiobooks') => {
    if (preset === 'games') {
      setKeepPresetHint('game');
      setImportDefaultType('game');
      setImportDefaultStatus('terminado');
      setImportDefaultPlatform('');
    } else {
      setKeepPresetHint('audiobook');
      setImportDefaultType('audiobook');
      setImportDefaultStatus('terminado');
      setImportDefaultPlatform('Audible');
    }
  };

  const handleConfirmImport = () => {
    if (!analysis) return;
    let baseItems = effectiveBaseItems;
    let removedSamples = 0;

    if (!replaceLibraryOnImport && removeSamplesOnImport) {
      const importedTypes = new Set([
        ...analysis.newItems.map((i) => i.type),
        ...analysis.merges.map((m) => m.merged.type),
      ]);
      const before = items.length;
      baseItems = items.filter((it) => !(it.isSample && importedTypes.has(it.type)));
      removedSamples = before - baseItems.length;
    } else if (replaceLibraryOnImport) {
      removedSamples = items.filter((it) => it.isSample && it.type === importDefaultType).length;
    }

    const { updatedItems, summary } = commitImportAnalysis(baseItems, analysis);
    onCommitImport(updatedItems, summary, removedSamples);
    resetReview();
    setPastedText('');
    onClose();
  };

  const exportItems = items.filter((it) => {
    if (exportExcludeSamples && it.isSample) return false;
    if (exportScope !== 'all' && it.type !== exportScope) return false;
    return true;
  });

  const hasTitleMapped = Object.values(mapping).includes('title');

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-modal-title"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="modal-panel">
        <div className="modal-header">
          <h2 id="import-modal-title" className="modal-title">
            Importar y exportar bibliotecas
          </h2>
          <button
            type="button"
            id="import-modal-close"
            className="btn btn-icon btn-ghost"
            onClick={onClose}
            aria-label="Cerrar"
          >
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          <div className="import-tabs">
            <button
              type="button"
              id="import-tab-file"
              className={`chip ${tab === 'file' ? 'active' : ''}`}
              onClick={() => {
                setTab('file');
                setError(null);
              }}
            >
              <Upload size={14} />
              <span>Archivo (CSV, Excel, JSON)</span>
            </button>
            <button
              type="button"
              id="import-tab-keep"
              className={`chip ${tab === 'keep' ? 'active' : ''}`}
              onClick={() => {
                setTab('keep');
                setError(null);
              }}
            >
              <ClipboardPaste size={14} />
              <span>Pegar desde Google Keep / texto</span>
            </button>
            <button
              type="button"
              id="import-tab-export"
              className={`chip ${tab === 'export' ? 'active' : ''}`}
              onClick={() => {
                setTab('export');
                setError(null);
              }}
            >
              <Download size={14} />
              <span>Exportar bibliotecas</span>
            </button>
          </div>

          {error && (
            <div
              className="summary-bar"
              style={{
                borderColor: 'rgba(217,30,42,0.45)',
                background: 'rgba(217,30,42,0.12)',
                color: '#ffb4b9',
                marginBottom: 16,
              }}
            >
              <AlertCircle size={16} />
              <span>{error}</span>
            </div>
          )}

          {/* PASO DE REVISIÓN DE COLUMNAS Y DUPLICADOS */}
          {parsed && analysis && tab !== 'export' ? (
            <div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 12,
                  flexWrap: 'wrap',
                  marginBottom: 14,
                }}
              >
                <div>
                  <p className="detail-label" style={{ margin: 0 }}>
                    Paso 2 · Revisión antes de incorporar
                  </p>
                  <strong style={{ fontSize: '1.05rem' }}>
                    {parsed.sourceName} ({parsed.rows.length} filas detectadas)
                  </strong>
                </div>
                <button type="button" className="btn btn-ghost btn-sm" onClick={resetReview}>
                  Cambiar origen
                </button>
              </div>

              {/* Valores por defecto si el archivo no tiene esas columnas */}
              <div className="form-grid" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', marginBottom: 16 }}>
                <div className="form-field">
                  <label htmlFor="imp-default-type">Biblioteca si falta columna Tipo</label>
                  <select
                    id="imp-default-type"
                    className="select-input"
                    value={importDefaultType}
                    onChange={(e) => setImportDefaultType(e.target.value as MediaType)}
                  >
                    <option value="movie">Películas</option>
                    <option value="series">Series</option>
                    <option value="game">Videojuegos</option>
                    <option value="audiobook">Audiolibros</option>
                  </select>
                </div>

                <div className="form-field">
                  <label htmlFor="imp-default-status">Estado si falta columna Estado</label>
                  <select
                    id="imp-default-status"
                    className="select-input"
                    value={importDefaultStatus}
                    onChange={(e) => setImportDefaultStatus(e.target.value as MediaStatus)}
                  >
                    <option value="terminado">Terminado (ya visto / jugado / escuchado)</option>
                    <option value="pendiente">Pendiente</option>
                    <option value="empezado">Empezado</option>
                  </select>
                </div>

                <div className="form-field">
                  <label htmlFor="imp-default-platform">Plataforma por defecto (opcional)</label>
                  <input
                    id="imp-default-platform"
                    className="text-input"
                    placeholder="Ej. Audible, PS5, PC..."
                    value={importDefaultPlatform}
                    onChange={(e) => setImportDefaultPlatform(e.target.value)}
                  />
                </div>
              </div>

              {/* Mapeo interactivo de columnas */}
              <p className="detail-label">Revisa el destino de cada columna</p>
              <div className="mapping-grid">
                {parsed.headers.map((header) => (
                  <div key={header} className="mapping-card">
                    <span className="mapping-col-name" title={header}>
                      Columna: {header}
                    </span>
                    <select
                      className="select-input"
                      aria-label={`Asignar columna ${header}`}
                      value={mapping[header] || 'ignore'}
                      onChange={(e) =>
                        setMapping((prev) => ({
                          ...prev,
                          [header]: e.target.value as ImportFieldKey,
                        }))
                      }
                    >
                      {IMPORT_FIELD_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>

              {!hasTitleMapped && (
                <div
                  className="summary-bar"
                  style={{ borderColor: 'rgba(217,30,42,0.5)', color: '#ffb4b9', marginBottom: 14 }}
                >
                  <AlertCircle size={16} />
                  <span>Asigna al menos una columna al campo «Título *» para poder importar.</span>
                </div>
              )}

              {/* Vista previa de las primeras filas */}
              <p className="detail-label">Vista previa (primeras {Math.min(10, parsed.rows.length)} filas)</p>
              <div className="preview-table-wrap" style={{ marginBottom: 16 }}>
                <table className="preview-table">
                  <thead>
                    <tr>
                      {parsed.headers.map((h) => (
                        <th key={h}>
                          {h}
                          <div style={{ color: 'var(--crimson-hover)', marginTop: 2, fontSize: '0.64rem' }}>
                            → {IMPORT_FIELD_OPTIONS.find((o) => o.value === mapping[h])?.label || 'Ignorar'}
                          </div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {parsed.rows.slice(0, 10).map((row, idx) => (
                      <tr key={idx}>
                        {parsed.headers.map((h) => (
                          <td key={h}>{row[h] || '—'}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Resumen de deduplicación */}
              <div className="summary-bar" style={{ marginBottom: 14 }}>
                <CheckCircle2 size={16} style={{ color: 'var(--success)' }} />
                <span>
                  <strong style={{ color: 'var(--text-primary)' }}>{analysis.newItems.length} nuevos</strong>
                  {' · '}
                  <strong style={{ color: 'var(--gold)' }}>{analysis.merges.length} existentes</strong> (se
                  fusionarán datos útiles sin duplicar)
                  {' · '}
                  <span>{analysis.skippedExact} duplicados exactos omitidos</span>
                </span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 18 }}>
                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    fontSize: '0.84rem',
                    color: 'var(--text-secondary)',
                    cursor: 'pointer',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={removeSamplesOnImport || replaceLibraryOnImport}
                    disabled={replaceLibraryOnImport}
                    onChange={(e) => setRemoveSamplesOnImport(e.target.checked)}
                  />
                  <span>Quitar automáticamente los títulos de ejemplo de la biblioteca que voy a importar</span>
                </label>

                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    fontSize: '0.84rem',
                    color: 'var(--text-secondary)',
                    cursor: 'pointer',
                  }}
                >
                  <input
                    type="checkbox"
                    id="replace-library-checkbox"
                    checked={replaceLibraryOnImport}
                    onChange={(e) => setReplaceLibraryOnImport(e.target.checked)}
                  />
                  <span>
                    Reemplazar todos los títulos actuales de esta biblioteca antes de importar (útil para limpiar una
                    importación previa)
                  </span>
                </label>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-ghost" onClick={resetReview}>
                  Volver
                </button>
                <button
                  type="button"
                  id="confirm-import-btn"
                  className="btn btn-primary"
                  disabled={!hasTitleMapped || analysis.newItems.length + analysis.merges.length === 0}
                  onClick={handleConfirmImport}
                >
                  Confirmar importación ({analysis.newItems.length + analysis.merges.length})
                </button>
              </div>
            </div>
          ) : tab === 'file' ? (
            <div>
              <div
                className={`dropzone ${dragOver ? 'dragover' : ''}`}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOver(false);
                  const file = e.dataTransfer.files?.[0];
                  if (file) void handleFile(file);
                }}
              >
                <FileSpreadsheet size={34} style={{ color: 'var(--crimson-hover)', marginBottom: 10 }} />
                <h3 style={{ fontFamily: 'var(--font-display)', fontSize: '1.5rem', margin: '0 0 8px' }}>
                  Suelta tu archivo CSV, Excel (.xlsx / .xls) o JSON
                </h3>
                <p style={{ color: 'var(--text-muted)', maxWidth: '52ch', margin: '0 auto 18px', fontSize: '0.88rem' }}>
                  También reconoce archivos JSON exportados desde <strong>Google Takeout (Keep)</strong>. Antes de
                  añadir nada podrás revisar y ajustar cada columna, y Planazo evitará duplicados conservando tus
                  datos útiles.
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,.tsv,.xlsx,.xls,.json,.txt"
                  style={{ display: 'none' }}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleFile(f);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  id="choose-import-file-btn"
                  className="btn btn-primary"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload size={15} />
                  <span>Elegir archivo del equipo</span>
                </button>
              </div>

              <div
                style={{
                  marginTop: 18,
                  padding: '14px 16px',
                  borderRadius: 'var(--radius-sm)',
                  background: 'rgba(255,255,255,0.03)',
                  border: '1px solid var(--border-hairline)',
                  fontSize: '0.83rem',
                  color: 'var(--text-secondary)',
                }}
              >
                <strong style={{ color: 'var(--text-primary)' }}>Columnas que Planazo reconoce automáticamente:</strong>{' '}
                Título, Tipo, Estado, Plataforma, Año, Director/Autor/Estudio, Géneros, Duración, Progreso,
                Valoración, Nota FilmAffinity, Nota IMDb, Fecha y Notas.
              </div>
            </div>
          ) : tab === 'keep' ? (
            <div>
              <p style={{ marginTop: 0, fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
                Planazo funciona completamente en tu navegador sin cuentas ni acceso directo a Google Keep. Para
                traer tus listas <strong>«Games»</strong> y <strong>«audiolibros»</strong> en segundos, copia el
                contenido de tu nota en Keep y pégalo aquí (una línea por título, con o sin casillas, plataforma
                entre paréntesis o nota tipo <code>9/10</code>).
              </p>

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
                <button
                  type="button"
                  id="preset-keep-games"
                  className={`chip ${importDefaultType === 'game' ? 'active' : ''}`}
                  onClick={() => applyKeepPreset('games')}
                >
                  <Gamepad2 size={14} />
                  <span>Preset Keep: Lista «Games» (jugados)</span>
                </button>
                <button
                  type="button"
                  id="preset-keep-audiobooks"
                  className={`chip ${importDefaultType === 'audiobook' ? 'active' : ''}`}
                  onClick={() => applyKeepPreset('audiobooks')}
                >
                  <Headphones size={14} />
                  <span>Preset Keep: Lista «audiolibros» (Audible)</span>
                </button>
              </div>

              <textarea
                id="keep-paste-textarea"
                className="textarea-input"
                rows={8}
                placeholder={`Ejemplo (puedes pegar directamente desde Google Keep):\n[x] The Last of Us Parte II (PS5) 9.5/10\n[x] Elden Ring (PC) — 110 horas\n[x] Hollow Knight (Switch)\n[ ] Alan Wake 2 (PS5)`}
                value={pastedText}
                onChange={(e) => setPastedText(e.target.value)}
              />

              <div style={{ marginTop: 14, display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button
                  type="button"
                  id="parse-keep-list-btn"
                  className="btn btn-primary"
                  onClick={handleParsePaste}
                >
                  Revisar columnas y duplicados
                </button>
              </div>
            </div>
          ) : (
            <div>
              <p style={{ marginTop: 0, color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                Guarda una copia de seguridad de todas tus bibliotecas o de una colección concreta en el formato
                que prefieras.
              </p>

              <div className="form-grid" style={{ marginBottom: 16 }}>
                <div className="form-field">
                  <label htmlFor="export-scope">Qué exportar</label>
                  <select
                    id="export-scope"
                    className="select-input"
                    value={exportScope}
                    onChange={(e) => setExportScope(e.target.value as MediaType | 'all')}
                  >
                    <option value="all">Todas las bibliotecas ({items.length})</option>
                    <option value="movie">Solo Películas</option>
                    <option value="series">Solo Series</option>
                    <option value="game">Solo Videojuegos</option>
                    <option value="audiobook">Solo Audiolibros</option>
                  </select>
                </div>

                <div className="form-field" style={{ justifyContent: 'flex-end' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', paddingBottom: 8 }}>
                    <input
                      type="checkbox"
                      checked={exportExcludeSamples}
                      onChange={(e) => setExportExcludeSamples(e.target.checked)}
                    />
                    <span>Excluir títulos de ejemplo</span>
                  </label>
                </div>
              </div>

              <div className="summary-bar" style={{ marginBottom: 18 }}>
                <span>
                  Se exportarán <strong style={{ color: 'var(--text-primary)' }}>{exportItems.length}</strong>{' '}
                  {exportItems.length === 1 ? 'título' : 'títulos'}.
                </span>
              </div>

              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  id="export-json-btn"
                  className="btn btn-primary"
                  disabled={exportItems.length === 0}
                  onClick={() => exportLibraryAsJson(exportItems, `planazo-${exportScope}.json`)}
                >
                  <FileText size={15} />
                  <span>Descargar JSON (copia completa)</span>
                </button>

                <button
                  type="button"
                  id="export-csv-btn"
                  className="btn"
                  disabled={exportItems.length === 0}
                  onClick={() => exportLibraryAsCsv(exportItems, `planazo-${exportScope}.csv`)}
                >
                  <Download size={15} />
                  <span>Descargar CSV</span>
                </button>

                <button
                  type="button"
                  id="export-xlsx-btn"
                  className="btn"
                  disabled={exportItems.length === 0}
                  onClick={() => exportLibraryAsExcel(exportItems, `planazo-${exportScope}.xlsx`)}
                >
                  <FileSpreadsheet size={15} />
                  <span>Descargar Excel (.xlsx)</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
