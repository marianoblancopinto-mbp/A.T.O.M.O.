import React, { useState, useEffect } from 'react';
import { useMultiplayerContext } from '../context/GameContext';
import { MENU_SECTIONS } from '../data/loreData';
import { RulesModal } from './shared/modals/RulesModal';
import { HistoryModal } from './shared/modals/HistoryModal';
import { MissionModal } from './shared/modals/MissionModal';
import { SecondaryMissionsModal } from './shared/modals/SecondaryMissionsModal';
import { GameSettingsModal } from './shared/modals/GameSettingsModal';
import { Button, Option, Section } from '../ui/components';
import { useAccount, type AccountGame } from '../hooks/useAccount';
import type { GamePace } from '../hooks/useTransport';

const TURN_OPTIONS = [
    { value: 10, label: '10 minutos (prueba)' },
    { value: 60, label: '1 hora' },
    { value: 12 * 60, label: '12 horas' },
    { value: 24 * 60, label: '24 horas' },
    { value: 48 * 60, label: '48 horas' },
];

interface LobbyProps {
    onGameStart?: () => void;
    muted?: boolean;
    onMuteToggle?: () => void;
}

export const Lobby: React.FC<LobbyProps> = ({ onGameStart, muted, onMuteToggle }) => {
    const {
        gameId,
        playerId,
        isHost,
        connectionStatus,
        error,
        lobbyPlayers,
        gameSettings,
        createGame,
        joinGame,
        startGame,
        updateSettings,
        pace,
        personalLink,
        cancelGame,
        leaveGame,
    } = useMultiplayerContext();
    const [confirmCancel, setConfirmCancel] = useState(false);
    const account = useAccount();
    const [authMode, setAuthMode] = useState<'login' | 'create'>('login');
    const [aliasInput, setAliasInput] = useState('');
    const [pin, setPin] = useState('');
    const [newPace, setNewPace] = useState<GamePace>('live');
    const [bots, setBots] = useState(0);
    const [copied, setCopied] = useState(false);



    const playerName = account.alias ?? '';
    const [joinGameId, setJoinGameId] = useState('');
    const [showRules, setShowRules] = useState(false);
    const [showHistory, setShowHistory] = useState(false);
    const [showMission, setShowMission] = useState(false);
    const [showSecondaryMissions, setShowSecondaryMissions] = useState(false);
    const [showSettings, setShowSettings] = useState(false);

    // Auto-fill from URL if present
    useEffect(() => {
        const urlParams = new URLSearchParams(window.location.search);
        const room = urlParams.get('room');
        if (room) {
            setJoinGameId(room);
        }
    }, []);

    // Handle Create Game
    const handleCreate = async () => {
        if (!playerName) return;
        const vsBots = account.isDev ? bots : 0;
        // Contra IAs, plazo largo: las IAs responden al instante y la persona juega a su ritmo.
        await createGame(playerName, newPace, vsBots ? { turnMinutes: 48 * 60 } : undefined, account.token, vsBots);
    };

    // Handle Join Game
    const handleJoin = async () => {
        if (!playerName) return;
        if (!joinGameId) return alert('Ingresá el código de la partida');

        let targetId = joinGameId.trim();
        
        // If the user pasted a full URL, extract the ?room= value
        if (targetId.includes('http') || targetId.includes('?')) {
            try {
                // Prepend http fake base if it starts with query param
                const urlString = targetId.startsWith('http') ? targetId : `http://localhost/${targetId}`;
                const url = new URL(urlString);
                const roomParam = url.searchParams.get('room');
                if (roomParam) {
                    targetId = roomParam;
                    setJoinGameId(roomParam); // correct the input visually
                }
            } catch (e) {
                // Ignore parsing errors
            }
        }

        await joinGame(targetId, playerName, account.token);
    };

    // React to Game Start
    useEffect(() => {
        if (connectionStatus === 'PLAYING') {
            onGameStart?.();
        }
    }, [connectionStatus, onGameStart]);

    // --- Content Handlers ---
    const handleMenuClick = (phase: string) => {
        if (phase === 'rules_intro') {
            setShowRules(true);
            return;
        }
        if (phase === 'history') {
            setShowHistory(true);
            return;
        }
        if (phase === 'mission') {
            setShowMission(true);
            return;
        }
        if (phase === 'secondary_intro') {
            setShowSecondaryMissions(true);
            return;
        }
        if (phase === 'settings') {
            setShowSettings(true);
            return;
        }
    };

    const errorBox = error ? <p className="ui-note" data-tone="danger" role="alert">⚠ {error}</p> : null;
    const muteButton = (
        <Button size="sm" variant="ghost" onClick={onMuteToggle} title={muted ? 'Activar música' : 'Silenciar música'} aria-label={muted ? 'Activar música' : 'Silenciar música'}>
            {muted ? '🔇' : '🔊'}
        </Button>
    );

    if ((connectionStatus === 'CONNECTED' || connectionStatus === 'PLAYING') && gameId) {
        const proxyCountry = gameSettings?.proxyWarCountry || 'País Desconocido';
        const canStart = lobbyPlayers.length >= 2;
        return (
            <div className="lobby" data-tone="default">
                <div className="lobby__room">
                    <section className="lobby__card" style={{ maxWidth: 'none' }}>
                        <div className="ui-row" style={{ justifyContent: 'space-between' }}>
                            <div className="ui-kicker">Sala de operaciones</div>
                            {muteButton}
                        </div>
                        <p className="ui-text" style={{ margin: '8px 0 18px' }}>ID DE MISIÓN: <span className="lobby__code">{gameId}</span></p>
                        <Section title={`Personal autorizado · ${lobbyPlayers.length}`}>
                            {lobbyPlayers.map((p, idx) => (
                                <div key={p.playerId} className="ui-kv">
                                    <span><span className="ui-muted">{String(idx + 1).padStart(2, '0')}</span> {p.name}{String(p.playerId) === String(playerId) ? ' (vos)' : ''}</span>
                                    {p.isHost && <span className="ui-badge" style={{ color: 'var(--yellow)' }}>Anfitrión</span>}
                                </div>
                            ))}
                        </Section>
                        <p className="ui-muted" style={{ fontSize: '0.85rem' }}>Compartí el ID para que se unan otros comandantes (2 a 8).</p>
                        {pace === 'async' && (
                            <Section title="Partida por correspondencia">
                                <p className="ui-text" style={{ fontSize: '0.9rem' }}>
                                    Cada comandante juega cuando puede. Si alguien no actúa antes del plazo, el sistema actúa por él.
                                </p>
                                <label className="ui-muted" style={{ fontSize: '0.8rem' }} htmlFor="turn-minutes">Plazo para cada jugada</label>
                                <select id="turn-minutes" className="ui-select" disabled={!isHost}
                                    value={gameSettings?.turnMinutes ?? 1440}
                                    onChange={e => updateSettings({ turnMinutes: Number(e.target.value) })}>
                                    {TURN_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                                </select>
                                <div className="ui-row" style={{ marginTop: 12 }}>
                                    <Button size="sm" onClick={async () => {
                                        const link = personalLink();
                                        if (link) { await navigator.clipboard?.writeText(link).catch(() => {}); setCopied(true); }
                                    }}>{copied ? 'Enlace copiado' : 'Copiar mi enlace personal'}</Button>
                                </div>
                                <p className="ui-muted" style={{ fontSize: '0.78rem', marginTop: 6 }}>
                                    Para volver desde otro dispositivo, iniciá sesión con tu alias y tu PIN: la partida aparece en «Tus partidas». El enlace personal también sirve. No lo compartas: es tu asiento.
                                </p>
                            </Section>
                        )}
                    </section>

                    <section className="lobby__card" style={{ maxWidth: 'none' }}>
                        <Section title="Archivos clasificados">
                            <div className="ui-stack">
                                {MENU_SECTIONS.map(section => (
                                    <Option key={section.phase} label={section.label} onSelect={() => handleMenuClick(section.phase)} />
                                ))}
                            </div>
                        </Section>
                        {errorBox}
                        {isHost ? (
                            <Button variant="primary" size="lg" block disabled={!canStart} onClick={startGame}>
                                {canStart ? 'Iniciar operación' : 'Esperando comandantes…'}
                            </Button>
                        ) : (
                            <p className="ui-note">Esperando que el anfitrión inicie la operación…</p>
                        )}
                        <div className="ui-row" style={{ marginTop: 12, justifyContent: 'space-between' }}>
                            <Button size="sm" variant="ghost" onClick={() => { leaveGame(); window.location.assign(window.location.pathname + window.location.search); }}>Volver al menú</Button>
                            {isHost && cancelGame && (confirmCancel ? (
                                <span className="ui-row">
                                    <Button size="sm" variant="danger" onClick={() => { cancelGame(); setConfirmCancel(false); }}>Sí, cancelarla para todos</Button>
                                    <Button size="sm" variant="ghost" onClick={() => setConfirmCancel(false)}>No</Button>
                                </span>
                            ) : (
                                <Button size="sm" variant="ghost" tone="danger" onClick={() => setConfirmCancel(true)}>Cancelar partida</Button>
                            ))}
                        </div>
                    </section>
                </div>

                <HistoryModal isOpen={showHistory} onClose={() => setShowHistory(false)} proxyWarCountry={proxyCountry} />
                <MissionModal isOpen={showMission} onClose={() => setShowMission(false)} />
                <SecondaryMissionsModal isOpen={showSecondaryMissions} onClose={() => setShowSecondaryMissions(false)} proxyWarCountry={proxyCountry} />
                <RulesModal isOpen={showRules} onClose={() => setShowRules(false)} />
                <GameSettingsModal isOpen={showSettings} onClose={() => setShowSettings(false)} onUpdate={updateSettings} isHost={isHost} currentSettings={gameSettings} />
            </div>
        );
    }

    const connecting = connectionStatus === 'CONNECTING';

    // Sin sesión: crear cuenta o iniciar sesión. Sólo alias y PIN (D11).
    if (!account.alias) {
        const creating = authMode === 'create';
        const submit = async () => {
            const ok = creating ? await account.createAccount(aliasInput, pin) : await account.login(aliasInput, pin);
            if (ok) setPin('');
        };
        return (
            <div className="lobby" data-tone="default">
                <div style={{ width: '100%', maxWidth: 460 }}>
                    <h1 className="lobby__brand">A.T.O.M.O.</h1>
                    <section className="lobby__card">
                        <form className="ui-stack" style={{ gap: 14 }} onSubmit={e => { e.preventDefault(); void submit(); }}>
                            <div className="ui-grid" style={{ gridTemplateColumns: '1fr 1fr' }} role="radiogroup" aria-label="Entrar">
                                <Option label="Iniciar sesión" selected={!creating} onSelect={() => { setAuthMode('login'); account.clearError(); }} />
                                <Option label="Crear cuenta" selected={creating} onSelect={() => { setAuthMode('create'); account.clearError(); }} />
                            </div>
                            <input className="ui-input" type="text" placeholder="ALIAS" maxLength={24} autoComplete="username"
                                value={aliasInput} onChange={e => setAliasInput(e.target.value)} aria-label="Alias" />
                            <input className="ui-input" type="password" inputMode="numeric" placeholder="PIN (4 A 6 NÚMEROS)" maxLength={6}
                                autoComplete={creating ? 'new-password' : 'current-password'}
                                value={pin} onChange={e => setPin(e.target.value.replace(/\D/g, ''))} aria-label="PIN" />
                            {account.error && <p className="ui-note" role="alert" data-tone="danger">{account.error}</p>}
                            <Button variant="primary" size="lg" block type="submit" disabled={account.busy}>
                                {account.busy ? 'Conectando…' : creating ? 'Crear cuenta' : 'Entrar'}
                            </Button>
                            <p className="ui-muted" style={{ fontSize: '0.78rem' }}>
                                No uses tu nombre real ni datos personales.
                            </p>
                        </form>
                    </section>
                    <div style={{ textAlign: 'center', marginTop: 12 }}>{muteButton}</div>
                </div>
            </div>
        );
    }

    const gameMeta = (g: AccountGame) => {
        const state = g.phase === 'lobby' ? 'En espera' : g.phase === 'finished' ? 'Terminada' : g.yourTurn ? 'Tu turno' : 'En curso';
        return `${state} · ${g.players.join(', ')} · código ${g.gameId}`;
    };

    return (
        <div className="lobby" data-tone="default">
            <div style={{ width: '100%', maxWidth: 460 }}>
                <h1 className="lobby__brand">A.T.O.M.O.</h1>
                <section className="lobby__card">
                    <div className="ui-stack" style={{ gap: 14 }}>
                        <div className="ui-row" style={{ justifyContent: 'space-between' }}>
                            <div>
                                <div className="ui-kicker">Comandante</div>
                                <div style={{ fontSize: '1.2rem', fontWeight: 'bold' }}>{account.alias}</div>
                            </div>
                            <Button size="sm" variant="ghost" onClick={account.logout}>Cerrar sesión</Button>
                        </div>
                        {account.isDev && (
                            <select className="ui-select" aria-label="IAs" value={bots} onChange={e => setBots(Number(e.target.value))}>
                                {[0, 1, 2, 3, 4, 5, 6, 7].map(n => <option key={n} value={n}>{n === 0 ? 'Sin IAs' : n === 1 ? '1 IA' : `${n} IAs`}</option>)}
                            </select>
                        )}
                        {!(account.isDev && bots > 0) && (
                            <div className="ui-grid" style={{ gridTemplateColumns: '1fr 1fr' }} role="radiogroup" aria-label="Tipo de partida">
                                <Option label="En vivo" selected={newPace === 'live'} onSelect={() => setNewPace('live')} />
                                <Option label="Correspondencia" selected={newPace === 'async'} onSelect={() => setNewPace('async')} />
                            </div>
                        )}
                        <Button variant="primary" size="lg" block onClick={handleCreate} disabled={connecting}>
                            {connecting ? 'Conectando…' : 'Crear nueva partida'}
                        </Button>
                        <div className="ui-row" style={{ flexWrap: 'nowrap' }}>
                            <input className="ui-input" type="text" placeholder="CÓDIGO DE PARTIDA"
                                value={joinGameId} onChange={e => setJoinGameId(e.target.value)} aria-label="Código de partida" />
                            <Button onClick={handleJoin} disabled={connecting}>{connecting ? '…' : 'Unirse'}</Button>
                        </div>
                        {errorBox}
                    </div>
                </section>
                {account.games.length > 0 && (
                    <section className="lobby__card" style={{ marginTop: 16 }}>
                        <Section title="Tus partidas por correspondencia">
                            <div className="ui-stack">
                                {account.games.map(g => (
                                    <Option key={g.gameId} label={g.isHost ? 'Tu partida' : 'Partida'} meta={gameMeta(g)}
                                        onSelect={() => void joinGame(g.gameId, playerName, account.token)} />
                                ))}
                            </div>
                        </Section>
                    </section>
                )}
                <div style={{ textAlign: 'center', marginTop: 12 }}>{muteButton}</div>
            </div>
        </div>
    );
};
