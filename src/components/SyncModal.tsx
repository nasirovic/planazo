import { useState } from 'react';
import {
  AlertCircle,
  Check,
  Cloud,
  CloudOff,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Unlink,
  X,
} from 'lucide-react';
import type { MediaType, SyncConfig, SyncStatus } from '../types/media';
import { GITHUB_TOKEN_CREATE_URL, encodePairingCode } from '../utils/cloudSync';

interface SyncModalProps {
  isOpen: boolean;
  config: SyncConfig | null;
  status: SyncStatus;
  errorMessage: string | null;
  counts: Record<MediaType, number>;
  onClose: () => void;
  onConnectToken: (token: string) => Promise<void>;
  onConnectPairingCode: (code: string) => Promise<void>;
  onSyncNow: () => Promise<void>;
  onToggleAutoSync: (enabled: boolean) => void;
  onDisconnect: () => void;
}

function formatSyncTime(iso?: string): string {
  if (!iso) return 'Pendiente';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Reciente';
  return d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export function SyncModal({
  isOpen,
  config,
  status,
  errorMessage,
  counts,
  onClose,
  onConnectToken,
  onConnectPairingCode,
  onSyncNow,
  onToggleAutoSync,
  onDisconnect,
}: SyncModalProps) {
  const [setupMode, setSetupMode] = useState<'first' | 'pair'>('first');
  const [tokenInput, setTokenInput] = useState('');
  const [showToken, setShowToken] = useState(false);
  const [pairingInput, setPairingInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [showPairingText, setShowPairingText] = useState(false);
  const [confirmDisconnect, setConfirmDisconnect] = useState(false);

  if (!isOpen) return null;

  const totalItems = counts.movie + counts.series + counts.game + counts.audiobook;
  const activeError = localError || errorMessage;

  const handleFirstConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    if (!tokenInput.trim()) {
      setLocalError('Pega tu token de GitHub (empieza por ghp_...) antes de conectar.');
      return;
    }
    setBusy(true);
    try {
      await onConnectToken(tokenInput.trim());
      setTokenInput('');
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'No se pudo conectar con GitHub.');
    } finally {
      setBusy(false);
    }
  };

  const handlePairConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    if (!pairingInput.trim()) {
      setLocalError('Pega el código de conexión copiado desde tu otro dispositivo.');
      return;
    }
    setBusy(true);
    try {
      await onConnectPairingCode(pairingInput.trim());
      setPairingInput('');
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'No se pudo conectar con ese código.');
    } finally {
      setBusy(false);
    }
  };

  const handleCopyPairingCode = async () => {
    if (!config) return;
    const code = encodePairingCode(config);
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 4000);
    } catch {
      setShowPairingText(true);
    }
  };

  const handleManualSync = async () => {
    setLocalError(null);
    setBusy(true);
    try {
      await onSyncNow();
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'No se pudo sincronizar ahora.');
    } finally {
      setBusy(false);
    }
  };

  const pairingCodeValue = config ? encodePairingCode(config) : '';

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sync-modal-title"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="modal-panel narrow">
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <h2 id="sync-modal-title" className="modal-title" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <Cloud size={20} style={{ color: 'var(--crimson-hover)' }} />
              <span>Sincronización en la nube</span>
            </h2>
          </div>
          <button
            type="button"
            id="sync-modal-close"
            className="btn btn-icon btn-ghost"
            onClick={onClose}
            aria-label="Cerrar"
          >
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          {activeError && (
            <div
              className="summary-bar"
              style={{
                borderColor: 'rgba(217,30,42,0.5)',
                background: 'rgba(217,30,42,0.12)',
                color: '#ffb4b9',
                marginBottom: 16,
              }}
            >
              <AlertCircle size={16} style={{ flexShrink: 0 }} />
              <span>{activeError}</span>
            </div>
          )}

          {config ? (
            /* ESTADO CONECTADO */
            <div>
              <div
                className="summary-bar"
                style={{
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 10,
                  borderColor:
                    status === 'error'
                      ? 'rgba(217,30,42,0.45)'
                      : 'rgba(54, 194, 128, 0.32)',
                  background:
                    status === 'error'
                      ? 'rgba(217,30,42,0.08)'
                      : 'rgba(54, 194, 128, 0.08)',
                  marginBottom: 18,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span className={`sync-dot ${status}`} aria-hidden="true" />
                  <div>
                    <strong style={{ color: 'var(--text-primary)', display: 'block', fontSize: '0.92rem' }}>
                      {status === 'syncing'
                        ? 'Sincronizando con tu nube privada...'
                        : status === 'pending'
                          ? 'Cambios pendientes de subir...'
                          : status === 'error'
                            ? 'Error de sincronización'
                            : `Conectado y sincronizado${config.username ? ` · @${config.username}` : ''}`}
                    </strong>
                    <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      Última sincronización: {formatSyncTime(config.lastSyncedAt)} · {totalItems} títulos (
                      {counts.movie} pelis, {counts.series} series, {counts.game} juegos, {counts.audiobook}{' '}
                      audiolibros)
                    </span>
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', marginBottom: 16 }}>
                <button
                  type="button"
                  id="sync-now-btn"
                  className="btn btn-primary btn-sm"
                  disabled={busy || status === 'syncing'}
                  onClick={handleManualSync}
                >
                  <RefreshCw size={14} className={busy || status === 'syncing' ? 'spin-icon' : ''} />
                  <span>{busy || status === 'syncing' ? 'Sincronizando...' : 'Sincronizar ahora'}</span>
                </button>

                <label
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 8,
                    fontSize: '0.84rem',
                    color: 'var(--text-secondary)',
                    cursor: 'pointer',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={config.autoSync}
                    onChange={(e) => onToggleAutoSync(e.target.checked)}
                  />
                  <span>Sincronizar automáticamente al hacer cambios</span>
                </label>
              </div>

              {/* Emparejar móvil y tablet en 1 clic */}
              <div
                className="detail-section"
                style={{
                  padding: '16px',
                  borderRadius: 'var(--radius-md)',
                  background: 'rgba(255,255,255,0.03)',
                  border: '1px solid var(--border-subtle)',
                  marginTop: 18,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                  <Smartphone size={16} style={{ color: 'var(--crimson-hover)' }} />
                  <strong style={{ fontSize: '0.94rem' }}>Conectar tu móvil y tu tablet</strong>
                </div>
                <p style={{ margin: '0 0 12px', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                  Copia este código privado, envíatelo (por WhatsApp, Keep o correo), abre{' '}
                  <strong>Planazo → Sincronizar → Conectar móvil o tablet</strong> y pégalo ahí. Los tres
                  dispositivos quedarán sincronizados automáticamente.
                </p>

                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                  <button
                    type="button"
                    id="copy-pairing-code-btn"
                    className="btn btn-sm"
                    onClick={handleCopyPairingCode}
                  >
                    {copiedCode ? <Check size={14} style={{ color: 'var(--success)' }} /> : <Copy size={14} />}
                    <span>{copiedCode ? '¡Código copiado!' : 'Copiar código de conexión'}</span>
                  </button>

                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setShowPairingText((v) => !v)}
                  >
                    {showPairingText ? <EyeOff size={14} /> : <Eye size={14} />}
                    <span>{showPairingText ? 'Ocultar código' : 'Ver código'}</span>
                  </button>
                </div>

                {showPairingText && (
                  <textarea
                    readOnly
                    rows={3}
                    className="textarea-input"
                    style={{
                      marginTop: 10,
                      fontFamily: 'var(--font-mono)',
                      fontSize: '0.72rem',
                      wordBreak: 'break-all',
                    }}
                    value={pairingCodeValue}
                    onFocus={(e) => e.currentTarget.select()}
                  />
                )}
              </div>

              <div
                style={{
                  marginTop: 18,
                  paddingTop: 14,
                  borderTop: '1px solid var(--border-hairline)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 10,
                  flexWrap: 'wrap',
                }}
              >
                <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                  Gist privado ID: <code style={{ color: 'var(--text-secondary)' }}>{config.gistId.slice(0, 10)}…</code>
                </span>

                {!confirmDisconnect ? (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setConfirmDisconnect(true)}
                  >
                    <Unlink size={14} />
                    <span>Desconectar este dispositivo</span>
                  </button>
                ) : (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontSize: '0.78rem', color: '#ffb4b9' }}>¿Desconectar?</span>
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      onClick={() => {
                        onDisconnect();
                        setConfirmDisconnect(false);
                      }}
                    >
                      Sí, desconectar
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => setConfirmDisconnect(false)}
                    >
                      Cancelar
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* ESTADO NO CONECTADO */
            <div>
              <p style={{ marginTop: 0, color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                Sincroniza automáticamente tus películas, series, videojuegos, audiolibros y gustos entre tu{' '}
                <strong>ordenador, móvil y tablet</strong> usando un <strong>Gist privado de tu cuenta de GitHub</strong>{' '}
                (100 % gratis y privado).
              </p>

              <div className="import-tabs" style={{ marginBottom: 18 }}>
                <button
                  type="button"
                  id="sync-tab-first"
                  className={`chip ${setupMode === 'first' ? 'active' : ''}`}
                  onClick={() => {
                    setSetupMode('first');
                    setLocalError(null);
                  }}
                >
                  <KeyRound size={14} />
                  <span>1.er dispositivo (Ordenador)</span>
                </button>
                <button
                  type="button"
                  id="sync-tab-pair"
                  className={`chip ${setupMode === 'pair' ? 'active' : ''}`}
                  onClick={() => {
                    setSetupMode('pair');
                    setLocalError(null);
                  }}
                >
                  <Smartphone size={14} />
                  <span>Móvil o tablet (pegar código)</span>
                </button>
              </div>

              {setupMode === 'first' ? (
                <form onSubmit={handleFirstConnect}>
                  <div
                    style={{
                      padding: '14px 16px',
                      borderRadius: 'var(--radius-sm)',
                      background: 'rgba(255,255,255,0.03)',
                      border: '1px solid var(--border-hairline)',
                      marginBottom: 16,
                    }}
                  >
                    <p className="detail-label" style={{ marginTop: 0 }}>
                      Paso 1 · Crear permiso privado en GitHub (15 segundos)
                    </p>
                    <p style={{ margin: '0 0 12px', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                      Pulsa el botón para abrir GitHub con la única casilla necesaria (<code>gist</code>) ya
                      marcada. En <em>Expiration</em> te recomiendo <strong>No expiration</strong> (o 1 año), baja
                      al final, pulsa <strong>Generate token</strong> y copia el código <code>ghp_...</code>.
                    </p>
                    <a
                      href={GITHUB_TOKEN_CREATE_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-sm"
                    >
                      <ExternalLink size={14} />
                      <span>Abrir GitHub (permiso solo «gist»)</span>
                    </a>
                  </div>

                  <div className="form-field" style={{ marginBottom: 16 }}>
                    <label htmlFor="sync-token-input">Paso 2 · Pega aquí tu token de GitHub</label>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <input
                        id="sync-token-input"
                        type={showToken ? 'text' : 'password'}
                        className="text-input"
                        placeholder="ghp_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
                        autoComplete="off"
                        value={tokenInput}
                        onChange={(e) => setTokenInput(e.target.value)}
                      />
                      <button
                        type="button"
                        className="btn btn-icon"
                        onClick={() => setShowToken((v) => !v)}
                        aria-label={showToken ? 'Ocultar token' : 'Mostrar token'}
                      >
                        {showToken ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                    </div>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                    <button type="button" className="btn btn-ghost" onClick={onClose}>
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      id="sync-connect-token-btn"
                      className="btn btn-primary"
                      disabled={busy}
                    >
                      <Cloud size={15} />
                      <span>{busy ? 'Conectando...' : 'Conectar y sincronizar'}</span>
                    </button>
                  </div>
                </form>
              ) : (
                <form onSubmit={handlePairConnect}>
                  <p style={{ marginTop: 0, fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                    En tu ordenador (ya conectado), abre <strong>Sincronizar → Copiar código de conexión</strong>,
                    pásatelo a este móvil o tablet y pégalo abajo. Descargará tus bibliotecas al instante.
                  </p>

                  <div className="form-field" style={{ marginBottom: 16 }}>
                    <label htmlFor="sync-pairing-input">Código de conexión de Planazo</label>
                    <textarea
                      id="sync-pairing-input"
                      className="textarea-input"
                      rows={3}
                      placeholder="PLANAZO-SYNC-..."
                      value={pairingInput}
                      onChange={(e) => setPairingInput(e.target.value)}
                      style={{ fontFamily: 'var(--font-mono)', fontSize: '0.78rem' }}
                    />
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                    <button type="button" className="btn btn-ghost" onClick={onClose}>
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      id="sync-connect-pair-btn"
                      className="btn btn-primary"
                      disabled={busy}
                    >
                      <Smartphone size={15} />
                      <span>{busy ? 'Descargando listas...' : 'Conectar este dispositivo'}</span>
                    </button>
                  </div>
                </form>
              )}

              <div
                style={{
                  marginTop: 18,
                  padding: '12px 14px',
                  borderRadius: 'var(--radius-sm)',
                  background: 'rgba(54, 194, 128, 0.06)',
                  border: '1px solid rgba(54, 194, 128, 0.2)',
                  display: 'flex',
                  gap: 10,
                  alignItems: 'flex-start',
                  fontSize: '0.8rem',
                  color: 'var(--text-secondary)',
                }}
              >
                <ShieldCheck size={16} style={{ color: 'var(--success)', flexShrink: 0, marginTop: 2 }} />
                <span>
                  <strong>Privacidad total:</strong> el archivo se guarda en un <strong>Gist privado</strong> que
                  solo tu cuenta puede leer. El token nunca se sube al repositorio público de Planazo y permanece
                  guardado únicamente en el navegador de cada uno de tus dispositivos.
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export { CloudOff };
