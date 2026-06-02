/**
 * SynchroBeat AI - Engine do Dashboard de Simulação e Telemetria Live Multi-Usuário v1.3.0
 * Gerencia a simulação offline, os controles remotos interativos ao vivo (Live Remote Controls)
 * com a Spotify API, seek bar interativa, capas reais ao vivo no vinil, customizador de jogos e filtros de log.
 */

document.addEventListener('DOMContentLoaded', () => {

    // --- Identificação de Sessão Multi-Usuário ---
    let userId = localStorage.getItem('synchrobeat_user_id');
    if (!userId) {
        userId = 'user_' + Math.random().toString(36).substring(2, 11);
        localStorage.setItem('synchrobeat_user_id', userId);
    }
    console.log("[SynchroBeat] Sessão ativa ID:", userId);

    // --- DOM Elements ---
    const hpSlider = document.getElementById('hp-slider');
    const hpFill = document.getElementById('hp-fill');
    const hpValue = document.getElementById('hp-value');

    const apmSlider = document.getElementById('apm-slider');
    const apmFill = document.getElementById('apm-fill');
    const apmValue = document.getElementById('apm-value');

    const audioSlider = document.getElementById('audio-slider');
    const audioFill = document.getElementById('audio-fill');
    const audioValue = document.getElementById('audio-value');

    // Preset Buttons
    const btnCombat = document.getElementById('btn-combat');
    const btnBoss = document.getElementById('btn-boss');
    const btnMenu = document.getElementById('btn-menu');
    const btnClearLogs = document.getElementById('btn-clear-logs');

    // Header Widgets
    const syncBadge = document.getElementById('sync-badge');
    const gameStatusLed = document.getElementById('game-status-led');
    const headerActiveGame = document.getElementById('header-active-game');

    // Agent Metrics UI
    const mcaIntensityText = document.getElementById('mca-intensity');
    const mcaStateBadge = document.getElementById('mca-state');
    const mcraActionText = document.getElementById('mcra-action');
    const terminalLogs = document.getElementById('terminal-logs');
    const agentStatusCard = document.querySelector('.agent-status-card');

    // Spotify Player UI
    const vinylElement = document.getElementById('vinyl-element');
    const vinylCenterArt = document.getElementById('vinyl-center-art');
    const trackNameText = document.getElementById('track-name');
    const artistNameText = document.getElementById('artist-name');
    const currentTimeText = document.getElementById('current-time');
    const totalTimeText = document.getElementById('total-time');
    const badgeBpm = document.getElementById('badge-bpm');
    const badgeVolume = document.getElementById('badge-volume');
    const visualizerBars = document.getElementById('visualizer-bars');

    // Botoes de Controle Remoto do Player
    const ctrlPrev = document.getElementById('ctrl-prev');
    const ctrlToggle = document.getElementById('ctrl-toggle');
    const ctrlNext = document.getElementById('ctrl-next');
    const remoteVolumeSlider = document.getElementById('remote-volume-slider');
    const remoteVolFill = document.getElementById('remote-vol-fill');

    // DOM Elementos de Autonomia e Conexão
    const aiToggleCheckbox = document.getElementById('ai-toggle-checkbox');
    const aiStatusLabel = document.getElementById('ai-status-label');
    const musicStyleSelect = document.getElementById('music-style-select');
    
    const freedomSlider = document.getElementById('freedom-slider');
    const freedomFill = document.getElementById('freedom-fill');
    const freedomLabel = document.getElementById('freedom-label');
    
    const sensitivitySlider = document.getElementById('sensitivity-slider');
    const sensitivityFill = document.getElementById('sensitivity-fill');
    const sensitivityLabel = document.getElementById('sensitivity-label');
    
    const autoVolumeCheckbox = document.getElementById('auto-volume-checkbox');
    const manualSearchInput = document.getElementById('manual-search-input');
    const btnManualPlay = document.getElementById('btn-manual-play');

    const connPulse = document.getElementById('conn-pulse');
    const connTitle = document.getElementById('conn-title');
    const connDesc = document.getElementById('conn-desc');
    const btnConnectSpotify = document.getElementById('btn-connect-spotify');
    const btnWakePlayer = document.getElementById('btn-wake-player');
    const btnDownloadSensor = document.getElementById('btn-download-sensor');

    // --- NOVO: DOM Elementos da v1.3.0 ---
    const trackSeekSlider = document.getElementById('track-seek-slider');
    const trackSeekFill = document.getElementById('track-seek-fill');
    
    const customGameName = document.getElementById('custom-game-name');
    const customGameStyle = document.getElementById('custom-game-style');
    const btnSaveCustomGame = document.getElementById('btn-save-custom-game');
    const customGamesList = document.getElementById('custom-games-list');
    
    const terminalFilterTabs = document.getElementById('terminal-filter-tabs');

    // Configura o link de autenticação com o UserId da sessão atual
    btnConnectSpotify.href = `${window.location.origin}/login?userId=${userId}`;

    // --- Internal State ---
    let gameplayData = {
        hp: 100,
        apm: 45,
        audioDb: -35
    };

    let isLiveSync = false;
    let isPlayingState = true;
    let currentAgentState = "Exploration";
    let isUserSeeking = false;          // Trava para evitar pulo no progresso enquanto arrasta a Seek bar
    let lastLivePlaybackData = null;    // Cache do último status retornado
    let currentActiveFilter = "all";    // Filtro ativo de Logs do terminal
    
    let activeTrack = {
        name: "Starlight Wanderer",
        artist: "SynchroBeat AI - Exploring",
        bpm: 95,
        volume: 70,
        state: "Exploration",
        progressMs: 0,
        durationMs: 200000
    };

    // Tracks Repository para modo Offline/Simulado conforme estilo de música ativo
    const trackLibrary = {
        "awesome-mix": {
            "Menu": { name: "Hooked on a Feeling", artist: "Blue Swede", bpm: 75, volume: 60, url: "https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=300&q=80" },
            "Exploration": { name: "Mr. Blue Sky", artist: "Electric Light Orchestra", bpm: 95, volume: 70, url: "https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=300&q=80" },
            "Combat": { name: "Cherry Bomb", artist: "The Runaways", bpm: 125, volume: 80, url: "https://images.unsplash.com/photo-1498038432885-c6f3f1b912ee?w=300&q=80" },
            "BossFight": { name: "Kickstart My Heart", artist: "Mötley Crüe", bpm: 150, volume: 90, url: "https://images.unsplash.com/photo-1487180142328-054b783fc471?w=300&q=80" }
        },
        "cyberpunk-synthwave": {
            "Menu": { name: "Odd Look (Lofi)", artist: "Kavinsky", bpm: 80, volume: 60, url: "https://images.unsplash.com/photo-1508700115892-45ecd05ae2ad?w=300&q=80" },
            "Exploration": { name: "Nightcall", artist: "Kavinsky", bpm: 95, volume: 70, url: "https://images.unsplash.com/photo-1509198397868-475647b2a1e5?w=300&q=80" },
            "Combat": { name: "Turbo Killer", artist: "Carpenter Brut", bpm: 130, volume: 80, url: "https://images.unsplash.com/photo-1518609878373-06d740f60d8b?w=300&q=80" },
            "BossFight": { name: "Roller Mobster", artist: "Carpenter Brut", bpm: 155, volume: 95, url: "https://images.unsplash.com/photo-1504280390367-361c6d9f38f4?w=300&q=80" }
        },
        "electro-indie": {
            "Menu": { name: "Electric Feel", artist: "MGMT", bpm: 85, volume: 60, url: "https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=300&q=80" },
            "Exploration": { name: "Midnight City", artist: "M83", bpm: 105, volume: 70, url: "https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=300&q=80" },
            "Combat": { name: "Reptilia", artist: "The Strokes", bpm: 120, volume: 80, url: "https://images.unsplash.com/photo-1498038432885-c6f3f1b912ee?w=300&q=80" },
            "BossFight": { name: "Supermassive Black Hole", artist: "Muse", bpm: 145, volume: 90, url: "https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=300&q=80" }
        },
        "hard-rock-metal": {
            "Menu": { name: "Wish You Were Here", artist: "Pink Floyd", bpm: 70, volume: 60, url: "https://images.unsplash.com/photo-1459749411175-04bf5292ceea?w=300&q=80" },
            "Exploration": { name: "The Chain", artist: "Fleetwood Mac", bpm: 90, volume: 70, url: "https://images.unsplash.com/photo-1498038432885-c6f3f1b912ee?w=300&q=80" },
            "Combat": { name: "You Shook Me All Night Long", artist: "AC/DC", bpm: 120, volume: 80, url: "https://images.unsplash.com/photo-1511192336575-5a79af67a629?w=300&q=80" },
            "BossFight": { name: "Thunderstruck", artist: "AC/DC", bpm: 150, volume: 95, url: "https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=300&q=80" }
        }
    };

    let progressInterval = null;

    // --- Helper Functions ---
    
    function formatTime(ms) {
        const secTotal = Math.floor(ms / 1000);
        const min = Math.floor(secTotal / 60);
        const sec = String(secTotal % 60).padStart(2, '0');
        return `${min}:${sec}`;
    }

    function updateSliderVisuals() {
        // HP
        hpValue.innerText = `${gameplayData.hp}%`;
        hpFill.style.width = `${gameplayData.hp}%`;
        if (gameplayData.hp < 35) {
            hpFill.style.background = 'var(--danger)';
            hpValue.style.color = 'var(--danger)';
        } else {
            hpFill.style.background = 'linear-gradient(90deg, var(--primary), var(--secondary))';
            hpValue.style.color = 'var(--secondary)';
        }

        // APM
        apmValue.innerText = `${gameplayData.apm} APM`;
        const apmPercent = Math.min(100, (gameplayData.apm / 300) * 100);
        apmFill.style.width = `${apmPercent}%`;

        // Audio
        audioValue.innerText = `${gameplayData.audioDb} dB`;
        const audioPercent = ((gameplayData.audioDb + 60) / 60) * 100;
        audioFill.style.width = `${audioPercent}%`;
    }

    function appendTerminalLog(agent, message) {
        const line = document.createElement('div');
        const agentClass = agent.toLowerCase();
        line.className = `log-line ${agentClass}`;
        line.setAttribute('data-agent', agentClass);
        
        const timestamp = new Date().toLocaleTimeString();
        line.innerText = `[${timestamp}] [${agent.toUpperCase()}] ${message}`;
        
        // Aplica filtro visual na linha de log se necessário
        if (currentActiveFilter !== "all" && agentClass !== currentActiveFilter) {
            line.style.display = "none";
        }
        
        terminalLogs.appendChild(line);
        terminalLogs.scrollTop = terminalLogs.scrollHeight;
    }

    // --- Live Sync Polling Engine ---
    async function checkLiveServerStatus() {
        try {
            const response = await fetch(`${window.location.origin}/status?userId=${userId}`, { method: 'GET' });
            if (response.ok) {
                const data = await response.json();
                lastLivePlaybackData = data.playback || {};
                
                if (!isLiveSync) {
                    isLiveSync = true;
                    syncBadge.innerText = "LIVE SYNC ACTIVE";
                    syncBadge.classList.remove('offline');
                    syncBadge.classList.add('online');
                    gameStatusLed.classList.remove('offline');
                    gameStatusLed.classList.add('online');
                    appendTerminalLog("SYSTEM", `Live Sync conectado à nuvem. (UserId: ${userId})`);
                    
                    hpSlider.disabled = true;
                    apmSlider.disabled = true;
                    audioSlider.disabled = true;
                }
                
                updateLiveUI(data);
            }
        } catch (e) {
            if (isLiveSync) {
                isLiveSync = false;
                syncBadge.innerText = "Demo Offline";
                syncBadge.classList.remove('online');
                syncBadge.classList.add('offline');
                gameStatusLed.classList.remove('online');
                gameStatusLed.classList.add('offline');
                headerActiveGame.innerText = "Nenhum";
                document.body.className = "default-theme";
                appendTerminalLog("SYSTEM", "Conexão suspensa. Retornando ao simulador local.");
                
                hpSlider.disabled = false;
                apmSlider.disabled = false;
                audioSlider.disabled = false;
                
                connPulse.className = "conn-pulse offline";
                connTitle.innerText = "Modo Demonstrativo";
                connDesc.innerText = "Aguardando login real para autenticação OAuth2.";
            }
        }
    }

    // Sincroniza dados e atualiza a UI
    function updateLiveUI(data) {
        const playback = data.playback || {};
        
        // 1. Conexão real do Spotify OAuth2
        if (data.spotifyConnected) {
            connPulse.className = "conn-pulse online";
            connTitle.innerText = "Spotify Conectado Live!";
            connDesc.innerText = "Autenticado via OAuth2. Controle em tempo real ativo.";
            document.getElementById('mcra-conn').innerText = "Spotify Ativo (Live)";
            document.getElementById('mcra-conn').className = "val success";
        } else {
            connPulse.className = "conn-pulse offline";
            connTitle.innerText = "Modo Demonstrativo";
            connDesc.innerText = "Aguardando login real para autenticação OAuth2.";
            document.getElementById('mcra-conn').innerText = "Simulado (OAuth Pendente)";
            document.getElementById('mcra-conn').className = "val warning";
        }

        // 2. IA Toggle local do Servidor
        const isAiOn = playback.isAiEnabled !== false;
        aiToggleCheckbox.checked = isAiOn;
        if (isAiOn) {
            aiStatusLabel.innerText = "IA Ativa";
            aiStatusLabel.style.color = "var(--success)";
            agentStatusCard.classList.remove('ai-off');
            document.getElementById('gpa-status-indicator').className = "agent-status-indicator active";
            document.getElementById('mca-status-indicator').className = "agent-status-indicator active";
            document.getElementById('mcra-status-indicator').className = "agent-status-indicator active";
        } else {
            aiStatusLabel.innerText = "IA Desativada";
            aiStatusLabel.style.color = "var(--color-text-muted)";
            agentStatusCard.classList.add('ai-off');
            document.getElementById('gpa-status-indicator').className = "agent-status-indicator";
            document.getElementById('mca-status-indicator').className = "agent-status-indicator";
            document.getElementById('mcra-status-indicator').className = "agent-status-indicator";
        }

        // 3. Verifica override manual
        if (playback.isManualOverride) {
            mcraActionText.innerText = "Override Manual";
            mcraActionText.className = "val warning";
        } else {
            mcraActionText.innerText = "Sincronizado";
            mcraActionText.className = "val success";
        }

        // 4. Configurações salvas no servidor (Sincroniza os Sliders e Select)
        if (playback.musicStyle !== undefined && musicStyleSelect.value !== playback.musicStyle) {
            musicStyleSelect.value = playback.musicStyle;
        }
        if (playback.creativeFreedom !== undefined && parseInt(freedomSlider.value) !== playback.creativeFreedom) {
            freedomSlider.value = playback.creativeFreedom;
            updateFreedomVisuals(playback.creativeFreedom);
        }
        if (playback.transitionSensitivity !== undefined && parseInt(sensitivitySlider.value) !== playback.transitionSensitivity) {
            sensitivitySlider.value = playback.transitionSensitivity;
            updateSensitivityVisuals(playback.transitionSensitivity);
        }
        if (playback.autoVolumeEnabled !== undefined) {
            autoVolumeCheckbox.checked = playback.autoVolumeEnabled;
        }

        // 5. Tema Cromático e Jogo Ativo
        const activeGame = playback.activeGame || "Unknown";
        headerActiveGame.innerText = activeGame;
        
        if (activeGame.toLowerCase().includes("sifu")) {
            if (document.body.className !== "sifu-theme") document.body.className = "sifu-theme";
        } else if (activeGame.toLowerCase().includes("nms") || activeGame.toLowerCase().includes("no man")) {
            if (document.body.className !== "nms-theme") document.body.className = "nms-theme";
        } else {
            if (document.body.className !== "default-theme") document.body.className = "default-theme";
        }

        // 6. Telemetria
        if (playback.hp !== undefined) gameplayData.hp = playback.hp;
        if (playback.apm !== undefined) gameplayData.apm = playback.apm;
        
        if (playback.apm > 120) gameplayData.audioDb = -10;
        else if (playback.apm > 40) gameplayData.audioDb = -25;
        else gameplayData.audioDb = -48;
        
        updateSliderVisuals();
        
        hpSlider.value = gameplayData.hp;
        apmSlider.value = gameplayData.apm;
        audioSlider.value = gameplayData.audioDb;

        // 7. Status do Agente MCA
        const activeState = playback.gameState || "Exploration";
        mcaStateBadge.innerText = activeState === "BossFight" ? "Chefe Crítico" : activeState;
        mcaStateBadge.className = 'val badge-state';
        if (activeState === "BossFight") mcaStateBadge.classList.add('status-danger');
        else if (activeState === "Combat") mcaStateBadge.classList.add('status-combat');
        else if (activeState === "Exploration") mcaStateBadge.classList.add('status-exploring');
        else mcaStateBadge.classList.add('status-menu');

        const apmScore = Math.min(100, (gameplayData.apm / 250) * 100);
        const hpScore = 100 - gameplayData.hp;
        mcaIntensityText.innerText = `${Math.round((apmScore * 0.5) + (hpScore * 0.5))}%`;

        // 8. Spotify Track Info & Album Art ao Vivo!
        const realTrack = playback.currentTrack || "Nenhuma faixa ativa";
        const realArtist = playback.currentArtist || "Spotify Player";
        
        if (trackNameText.innerText !== realTrack) {
            trackNameText.innerText = realTrack;
            artistNameText.innerText = realArtist;
            appendTerminalLog("MCRA", `Spotify executando faixa: "${realTrack}"`);
        }

        const realBpm = playback.activeBpm || 95;
        badgeBpm.innerText = `${realBpm} BPM`;
        
        const realVol = playback.volume || 70;
        badgeVolume.innerText = `Volume: ${realVol}%`;
        
        remoteVolumeSlider.value = realVol;
        remoteVolFill.style.width = `${realVol}%`;

        // Sincroniza a imagem de capa do vinil ao vivo!
        if (playback.currentTrackUrl) {
            vinylCenterArt.style.backgroundImage = `url("${playback.currentTrackUrl}")`;
        } else {
            vinylCenterArt.style.backgroundImage = "none";
        }

        // Sincroniza a seek bar dinâmica (se o usuário não estiver segurando o cursor!)
        if (!isUserSeeking) {
            const prog = playback.progressMs || 0;
            const dur = playback.durationMs || 200000;
            const pct = (prog / dur) * 100;
            trackSeekSlider.value = Math.round(pct);
            trackSeekFill.style.width = `${pct}%`;
            currentTimeText.innerText = formatTime(prog);
            totalTimeText.innerText = formatTime(dur);
        }

        // Renderiza lista de jogos customizados
        renderCustomGamesList(data.customGames);

        isPlayingState = playback.isPlaying !== false;
        if (isPlayingState) {
            vinylElement.classList.add('playing');
            const spinSpeed = Math.max(2, 8 - (realBpm / 30));
            vinylElement.style.animationDuration = `${spinSpeed}s`;
            ctrlToggle.innerText = "⏸️";
            visualizerBars.classList.add('active');
        } else {
            vinylElement.classList.remove('playing');
            ctrlToggle.innerText = "▶️";
            visualizerBars.classList.remove('active');
        }
    }

    // --- API Central de Requisições POST ---
    async function sendRemoteCommand(endpoint, body = null) {
        if (!isLiveSync) {
            return null;
        }
        try {
            const config = {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' }
            };
            if (body) config.body = JSON.stringify(body);
            
            const response = await fetch(`${window.location.origin}/api/${endpoint}?userId=${userId}`, config);
            return await response.json();
        } catch (e) {
            console.error(`Falha no comando remoto ${endpoint}:`, e.message);
        }
        return null;
    }

    // Despacha as configurações alteradas para o servidor
    function dispatchSettings() {
        const style = musicStyleSelect.value;
        const freedom = parseInt(freedomSlider.value);
        const sensitivity = parseInt(sensitivitySlider.value);
        const autoVol = autoVolumeCheckbox.checked;

        if (isLiveSync) {
            sendRemoteCommand('settings', {
                musicStyle: style,
                creativeFreedom: freedom,
                transitionSensitivity: sensitivity,
                autoVolumeEnabled: autoVol
            });
        } else {
            appendTerminalLog("SYSTEM", `Configurações Salvas (Simulado) -> Estilo: ${style} | Liberdade: ${freedom} | Sensibilidade: ${sensitivity}`);
        }
    }

    // --- Visual Sliders Label Updaters ---
    function updateFreedomVisuals(val) {
        const percent = ((val - 1) / 2) * 100;
        freedomFill.style.width = `${percent}%`;
        if (val === 1) {
            freedomLabel.innerText = "Clássico (Focado)";
            freedomLabel.style.color = "var(--secondary)";
        } else if (val === 2) {
            freedomLabel.innerText = "Equilibrado";
            freedomLabel.style.color = "var(--primary)";
        } else {
            freedomLabel.innerText = "Aventura (IA Livre)";
            freedomLabel.style.color = "var(--warning)";
        }
    }

    function updateSensitivityVisuals(val) {
        const percent = ((val - 1) / 2) * 100;
        sensitivityFill.style.width = `${percent}%`;
        if (val === 1) {
            sensitivityLabel.innerText = "Rápido (1s)";
            sensitivityLabel.style.color = "var(--danger)";
        } else if (val === 2) {
            sensitivityLabel.innerText = "Padrão (6s)";
            sensitivityLabel.style.color = "var(--secondary)";
        } else {
            sensitivityLabel.innerText = "Estável (12s)";
            sensitivityLabel.style.color = "var(--success)";
        }
    }

    // --- Renderizador do Customizador de Jogos ---
    function renderCustomGamesList(customGames) {
        customGamesList.innerHTML = "";
        
        // Se estiver offline ou nulo
        if (!customGames || Object.keys(customGames).length === 0) {
            // Se localstorage tiver dados
            const localGames = JSON.parse(localStorage.getItem('synchrobeat_custom_games') || '{}');
            if (Object.keys(localGames).length > 0) {
                renderListItems(localGames);
            } else {
                customGamesList.innerHTML = `<li class="input-note" style="text-align:center; padding: 0.35rem 0;">Nenhum jogo cadastrado.</li>`;
            }
            return;
        }

        renderListItems(customGames);
    }

    function renderListItems(games) {
        const styleNames = {
            'awesome-mix': 'Retro Awesome',
            'cyberpunk-synthwave': 'Synthwave',
            'electro-indie': 'Electro-Indie',
            'hard-rock-metal': 'Hard-Rock & Metal'
        };

        for (const [proc, style] of Object.entries(games)) {
            const li = document.createElement('li');
            li.className = "custom-game-item";
            li.innerHTML = `
                <span>🎮 <strong>${proc}</strong></span>
                <span class="style-badge">${styleNames[style] || style}</span>
            `;
            customGamesList.appendChild(li);
        }
    }

    // --- Agent Simulation (Loop de Simulação Offline) ---
    function runSimulatedAgents() {
        if (isLiveSync) return;

        if (!aiToggleCheckbox.checked) {
            return;
        }

        appendTerminalLog("GPA", `Amostra HUD. HP=${gameplayData.hp}%, APM=${gameplayData.apm}, Ruído=${gameplayData.audioDb}dB`);
        
        const apmScore = Math.min(100, (gameplayData.apm / 250) * 100);
        const audioNorm = Math.max(0, ((gameplayData.audioDb + 60) / 55) * 100);
        const hpScore = 100 - gameplayData.hp;

        let intensity = Math.round((apmScore * 0.4) + (audioNorm * 0.3) + (hpScore * 0.3));
        mcaIntensityText.innerText = `${intensity}%`;

        let proposedState = "Exploration";
        if (gameplayData.hp < 35) {
            proposedState = "BossFight";
        } else if (intensity > 60) {
            proposedState = "Combat";
        } else if (intensity > 15) {
            proposedState = "Exploration";
        } else {
            proposedState = "Menu";
        }

        if (proposedState !== currentAgentState) {
            appendTerminalLog("MCA", `Histerese iniciada. Estado sugerido: [${proposedState}].`);
            executeStateTransition(proposedState);
        } else {
            // Emulação de progresso de música no simulador offline
            if (isPlayingState && activeTrack) {
                activeTrack.progressMs += 3500;
                if (activeTrack.progressMs >= activeTrack.durationMs) {
                    activeTrack.progressMs = 0;
                }
                const pct = (activeTrack.progressMs / activeTrack.durationMs) * 100;
                if (!isUserSeeking) {
                    trackSeekSlider.value = Math.round(pct);
                    trackSeekFill.style.width = `${pct}%`;
                    currentTimeText.innerText = formatTime(activeTrack.progressMs);
                }
            }
        }
    }

    function executeStateTransition(newState) {
        currentAgentState = newState;
        
        mcaStateBadge.innerText = newState === "BossFight" ? "Chefe Crítico" : newState;
        mcaStateBadge.className = 'val badge-state';
        
        if (newState === "BossFight") mcaStateBadge.classList.add('status-danger');
        else if (newState === "Combat") mcaStateBadge.classList.add('status-combat');
        else if (newState === "Exploration") mcaStateBadge.classList.add('status-exploring');
        else mcaStateBadge.classList.add('status-menu');

        const activeStyle = musicStyleSelect.value;
        const styleCollection = trackLibrary[activeStyle] || trackLibrary["awesome-mix"];
        const selectedTrack = styleCollection[newState];

        appendTerminalLog("MCA", `Histerese estável! Enviando nova trilha do estilo [${activeStyle}]`);
        runSpotifyControllerAgent(selectedTrack, newState);
    }

    async function runSpotifyControllerAgent(targetTrack, state) {
        mcraActionText.innerText = "Executando Crossfade...";
        appendTerminalLog("MCRA", `Crossfade: volume reduzindo para 10%.`);

        visualizerBars.classList.remove('active');
        badgeVolume.innerText = `Volume: Fade...`;
        
        await sleep(300);
        appendTerminalLog("MCRA", `Carregando faixa: [${targetTrack.name}] - ${targetTrack.artist}`);
        
        trackNameText.innerText = targetTrack.name;
        artistNameText.innerText = targetTrack.artist;
        badgeBpm.innerText = `${targetTrack.bpm} BPM`;
        
        // Define imagem de capa do vinil!
        if (targetTrack.url) {
            vinylCenterArt.style.backgroundImage = `url("${targetTrack.url}")`;
        }

        vinylElement.className = 'vinyl-disc playing';
        const spinSpeed = Math.max(2, 8 - (targetTrack.bpm / 30));
        vinylElement.style.animationDuration = `${spinSpeed}s`;
        
        trackSeekSlider.value = 0;
        trackSeekFill.style.width = "0%";
        currentTimeText.innerText = "0:00";
        totalTimeText.innerText = formatTime(200000);

        await sleep(300);
        
        let finalVol = targetTrack.volume;
        if (!autoVolumeCheckbox.checked) {
            finalVol = parseInt(remoteVolumeSlider.value);
        }

        appendTerminalLog("MCRA", `Crossfade completo. Volume restaurado para ${finalVol}%`);
        
        activeTrack = {
            ...targetTrack,
            volume: finalVol,
            state: state,
            progressMs: 0,
            durationMs: 200000
        };
        badgeVolume.innerText = `Volume: ${activeTrack.volume}%`;
        mcraActionText.innerText = "Sincronizado";
        
        visualizerBars.classList.add('active');
    }

    const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

    // --- Audio Playback Progress Bar Simulation (Fallback local) ---
    function startTrackProgressTracker() {
        if (progressInterval) clearInterval(progressInterval);
        
        progressInterval = setInterval(() => {
            if (activeTrack && !isLiveSync && isPlayingState && !isUserSeeking) {
                activeTrack.progressMs += 1000;
                if (activeTrack.progressMs >= activeTrack.durationMs) {
                    activeTrack.progressMs = 0;
                }
                const pct = (activeTrack.progressMs / activeTrack.durationMs) * 100;
                trackSeekSlider.value = Math.round(pct);
                trackSeekFill.style.width = `${pct}%`;
                currentTimeText.innerText = formatTime(activeTrack.progressMs);
                totalTimeText.innerText = formatTime(activeTrack.durationMs);
            }
        }, 1000);
    }

    // --- Interactivity: Sliders Listeners ---
    hpSlider.addEventListener('input', (e) => {
        if (isLiveSync) return;
        gameplayData.hp = parseInt(e.target.value);
        updateSliderVisuals();
    });

    apmSlider.addEventListener('input', (e) => {
        if (isLiveSync) return;
        gameplayData.apm = parseInt(e.target.value);
        updateSliderVisuals();
    });

    audioSlider.addEventListener('input', (e) => {
        if (isLiveSync) return;
        gameplayData.audioDb = parseInt(e.target.value);
        updateSliderVisuals();
    });

    // Preset Action Button Listeners
    btnCombat.addEventListener('click', () => {
        if (isLiveSync) return;
        hpSlider.value = 85;
        apmSlider.value = 180;
        audioSlider.value = -8;
        
        gameplayData = { hp: 85, apm: 180, audioDb: -8 };
        updateSliderVisuals();
        appendTerminalLog("SYSTEM", "Preset: Combate Rápido simulado.");
        runSimulatedAgents();
    });

    btnBoss.addEventListener('click', () => {
        if (isLiveSync) return;
        hpSlider.value = 25;
        apmSlider.value = 240;
        audioSlider.value = -3;
        
        gameplayData = { hp: 25, apm: 240, audioDb: -3 };
        updateSliderVisuals();
        appendTerminalLog("SYSTEM", "Preset: Chefe Crítico simulado.");
        runSimulatedAgents();
    });

    btnMenu.addEventListener('click', () => {
        if (isLiveSync) return;
        hpSlider.value = 100;
        apmSlider.value = 5;
        audioSlider.value = -48;
        
        gameplayData = { hp: 100, apm: 5, audioDb: -48 };
        updateSliderVisuals();
        appendTerminalLog("SYSTEM", "Preset: Menu/Loading simulado.");
        runSimulatedAgents();
    });

    btnClearLogs.addEventListener('click', () => {
        terminalLogs.innerHTML = `<div class="log-line system" data-agent="system">[SYSTEM] Console de logs limpo.</div>`;
    });

    // --- Botoes de Controle Remoto ---
    ctrlPrev.addEventListener('click', () => {
        appendTerminalLog("MCRA", "Faixa Anterior acionada.");
        if (isLiveSync) {
            sendRemoteCommand('previous');
        }
    });

    ctrlNext.addEventListener('click', () => {
        appendTerminalLog("MCRA", "Próxima Faixa acionada.");
        if (isLiveSync) {
            sendRemoteCommand('next');
        }
    });

    ctrlToggle.addEventListener('click', () => {
        if (isLiveSync) {
            if (isPlayingState) {
                appendTerminalLog("MCRA", "Comando enviado: Pause.");
                sendRemoteCommand('pause');
            } else {
                appendTerminalLog("MCRA", "Comando enviado: Play.");
                sendRemoteCommand('play');
            }
        } else {
            isPlayingState = !isPlayingState;
            if (isPlayingState) {
                vinylElement.classList.add('playing');
                visualizerBars.classList.add('active');
                ctrlToggle.innerText = "⏸️";
                appendTerminalLog("SYSTEM", "Player local Retomado.");
            } else {
                vinylElement.classList.remove('playing');
                visualizerBars.classList.remove('active');
                ctrlToggle.innerText = "▶️";
                appendTerminalLog("SYSTEM", "Player local Pausado.");
            }
        }
    });

    remoteVolumeSlider.addEventListener('input', (e) => {
        const vol = parseInt(e.target.value);
        remoteVolFill.style.width = `${vol}%`;
        badgeVolume.innerText = `Volume: ${vol}%`;
    });

    remoteVolumeSlider.addEventListener('change', (e) => {
        const vol = parseInt(e.target.value);
        appendTerminalLog("MCRA", `Volume do player ajustado para: ${vol}%`);
        if (isLiveSync) {
            sendRemoteCommand('volume', { volume: vol });
        }
    });

    // --- AJUSTES AVANÇADOS, LIGA/DESLIGA IA, MANUAIS ---
    
    // Liga/Desliga IA
    aiToggleCheckbox.addEventListener('change', (e) => {
        const checked = e.target.checked;
        if (isLiveSync) {
            sendRemoteCommand('toggle-ai', { enabled: checked });
        } else {
            if (checked) {
                aiStatusLabel.innerText = "IA Ativa";
                aiStatusLabel.style.color = "var(--success)";
                agentStatusCard.classList.remove('ai-off');
                appendTerminalLog("SYSTEM", "Automação IA LIGADA no Simulador.");
                runSimulatedAgents();
            } else {
                aiStatusLabel.innerText = "IA Desativada";
                aiStatusLabel.style.color = "var(--color-text-muted)";
                agentStatusCard.classList.add('ai-off');
                appendTerminalLog("SYSTEM", "Automação IA DESLIGADA.");
            }
        }
    });

    // Ajustes de Estilo, Liberdade, Sensibilidade e Volume
    musicStyleSelect.addEventListener('change', () => {
        dispatchSettings();
        if (!isLiveSync) {
            runSimulatedAgents();
        }
    });

    freedomSlider.addEventListener('input', (e) => {
        updateFreedomVisuals(parseInt(e.target.value));
    });
    freedomSlider.addEventListener('change', () => {
        dispatchSettings();
    });

    sensitivitySlider.addEventListener('input', (e) => {
        updateSensitivityVisuals(parseInt(e.target.value));
    });
    sensitivitySlider.addEventListener('change', () => {
        dispatchSettings();
    });

    autoVolumeCheckbox.addEventListener('change', () => {
        dispatchSettings();
    });

    // Busca e Reprodução Manual
    btnManualPlay.addEventListener('click', async () => {
        const query = manualSearchInput.value.trim();
        if (!query) {
            appendTerminalLog("SYSTEM", "Erro: O campo de busca está vazio.");
            return;
        }

        appendTerminalLog("SYSTEM", `Buscando e forçando reprodução de: "${query}"`);
        
        if (isLiveSync) {
            const resp = await sendRemoteCommand('search-play', { query: query });
            if (resp && resp.status === "success") {
                appendTerminalLog("MCRA", `Override Manual ativo. Reproduzindo: "${resp.track}" por ${resp.artist}`);
                manualSearchInput.value = "";
            } else {
                appendTerminalLog("SYSTEM", "Falha ao enviar comando de busca. Tente novamente.");
            }
        } else {
            const trackParts = query.split(' - ');
            const mockTrack = {
                name: trackParts[1] || trackParts[0],
                artist: trackParts[1] ? trackParts[0] : "Artista Selecionado",
                bpm: 110,
                volume: parseInt(remoteVolumeSlider.value),
                url: "https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=300&q=80"
            };
            appendTerminalLog("SYSTEM", `Bypass de IA ativado. Tocando música no Mock Player.`);
            runSpotifyControllerAgent(mockTrack, currentAgentState);
            manualSearchInput.value = "";
        }
    });

    manualSearchInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            btnManualPlay.click();
        }
    });

    // Wake player (Pinga e acorda player Spotify)
    btnWakePlayer.addEventListener('click', async () => {
        appendTerminalLog("SYSTEM", "Enviando ping de inicialização silencioso para acordar o player Spotify...");
        if (isLiveSync) {
            await sendRemoteCommand('play');
            await sleep(200);
            await sendRemoteCommand('pause');
            appendTerminalLog("MCRA", "Ping finalizado. Tente tocar uma música agora.");
        } else {
            appendTerminalLog("SYSTEM", "Ping ignorado (Modo simulado ativo).");
        }
    });

    // Baixa o script PowerShell customizado
    btnDownloadSensor.addEventListener('click', () => {
        window.location.href = `${window.location.origin}/api/download-sensor?userId=${userId}`;
        appendTerminalLog("SYSTEM", "Download do script de sensor personalizado iniciado.");
    });

    // --- INTERATIVIDADE V1.3.0: SEEK INTERATIVO, CADASTRO JOGO, FILTROS LOGS ---

    // 1. Seek interativo na barra de progresso
    trackSeekSlider.addEventListener('input', (e) => {
        isUserSeeking = true;
        const pct = parseInt(e.target.value);
        trackSeekFill.style.width = `${pct}%`;
        
        // Mostra estimativa de tempo
        const dur = (isLiveSync && lastLivePlaybackData) ? (lastLivePlaybackData.durationMs || 200000) : (activeTrack ? activeTrack.durationMs : 200000);
        const estMs = (pct / 100) * dur;
        currentTimeText.innerText = formatTime(estMs);
    });

    trackSeekSlider.addEventListener('change', async (e) => {
        const pct = parseInt(e.target.value);
        const dur = (isLiveSync && lastLivePlaybackData) ? (lastLivePlaybackData.durationMs || 200000) : (activeTrack ? activeTrack.durationMs : 200000);
        const targetMs = Math.round((pct / 100) * dur);
        
        appendTerminalLog("MCRA", `Seek de música para: ${formatTime(targetMs)}`);
        
        if (isLiveSync) {
            await sendRemoteCommand('seek', { positionMs: targetMs });
        } else if (activeTrack) {
            activeTrack.progressMs = targetMs;
        }
        isUserSeeking = false;
    });

    // 2. Cadastro de Jogo Customizado
    btnSaveCustomGame.addEventListener('click', async () => {
        const procName = customGameName.value.trim();
        const style = customGameStyle.value;

        if (!procName) {
            appendTerminalLog("SYSTEM", "Erro: Digite o nome do processo executável.");
            return;
        }

        appendTerminalLog("SYSTEM", `Cadastrando mapeamento: "${procName}" -> Estilo: ${style}`);
        
        if (isLiveSync) {
            const resp = await sendRemoteCommand('custom-game', { processName: procName, musicStyle: style });
            if (resp && resp.status === "success") {
                appendTerminalLog("SYSTEM", `Jogo "${procName}" cadastrado com sucesso na nuvem!`);
                renderCustomGamesList(resp.customGames);
                customGameName.value = "";
            } else {
                appendTerminalLog("SYSTEM", "Falha ao salvar jogo customizado na nuvem.");
            }
        } else {
            // Emulação no simulador offline via localStorage
            const localGames = JSON.parse(localStorage.getItem('synchrobeat_custom_games') || '{}');
            localGames[procName.toLowerCase()] = style;
            localStorage.setItem('synchrobeat_custom_games', JSON.stringify(localGames));
            appendTerminalLog("SYSTEM", `Jogo "${procName}" cadastrado com sucesso localmente!`);
            renderCustomGamesList(localGames);
            customGameName.value = "";
        }
    });

    customGameName.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            btnSaveCustomGame.click();
        }
    });

    // 3. Filtros do Terminal de Logs
    terminalFilterTabs.addEventListener('click', (e) => {
        const tab = e.target.closest('.filter-tab');
        if (!tab) return;

        // Limpa estado ativo de todas as abas
        const tabs = terminalFilterTabs.querySelectorAll('.filter-tab');
        tabs.forEach(t => t.classList.remove('active'));
        
        // Ativa a aba clicada
        tab.classList.add('active');
        const filter = tab.getAttribute('data-filter');
        currentActiveFilter = filter;

        // Loop sobre todas as linhas e filtra
        const lines = terminalLogs.querySelectorAll('.log-line');
        lines.forEach(line => {
            const agent = line.getAttribute('data-agent');
            if (filter === "all") {
                line.style.display = "block";
            } else {
                if (agent === filter) {
                    line.style.display = "block";
                } else {
                    line.style.display = "none";
                }
            }
        });

        // Rolagem para o final
        terminalLogs.scrollTop = terminalLogs.scrollHeight;
    });

    // --- Initialization ---
    function init() {
        document.body.className = "default-theme";
        
        updateFreedomVisuals(2);
        updateSensitivityVisuals(2);
        updateSliderVisuals();
        
        vinylElement.classList.add('playing');
        visualizerBars.classList.add('active');
        
        // Imagem cyberpunk mock default
        vinylCenterArt.style.backgroundImage = "url('https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=300&q=80')";
        
        startTrackProgressTracker();
        
        // Render inicial de jogos customizados offline
        renderCustomGamesList(null);

        appendTerminalLog("SYSTEM", `SynchroBeat Dashboard Premium v1.3.0 ativo! (ID: ${userId})`);
        appendTerminalLog("SYSTEM", "Carregando conectores cloud de alta fidelidade...");
        
        setInterval(runSimulatedAgents, 3500);
        setInterval(checkLiveServerStatus, 1000);
    }

    init();
});
