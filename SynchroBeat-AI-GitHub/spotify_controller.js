/**
 * SynchroBeat AI - Music Controller Agent (MCRA) Multi-User Edition v1.3.0
 * Servidor Node.js Express unificado para nuvem pública e local.
 * Suporta múltiplas sessões de usuários concorrentes com isolamento de 
 * tokens, preferências, telemetrias, seek bar interativa e gerenciamento de jogos customizados.
 */

const fs = require('fs');
const path = require('path');
const express = require('express');
const axios = require('axios');

const app = express();
const PORT = process.env.PORT || 8888;

// Configurações do Spotify Developer App
let CLIENT_ID = process.env.CLIENT_ID || '0b2fb9a928a44c27aa77121f089953fa';
let CLIENT_SECRET = process.env.CLIENT_SECRET || '5495e420d3124950a60a2dca2d9ece1f';
let REDIRECT_URI = process.env.REDIRECT_URI || 'https://httpbin.org/anything';

// Chave da API do Gemini
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || 'AQ.Ab8RN6KW7-1Vhh4muUapEz0dgblvBJi0Gee2smPjzJq1XiZJig';
const GEMINI_URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${GEMINI_API_KEY}`;

// Diretório de persistência de sessões
const SESSIONS_DIR = path.join(__dirname, 'sessions');
if (!fs.existsSync(SESSIONS_DIR)) {
    fs.mkdirSync(SESSIONS_DIR);
}

// Dicionário de sessões concorrentes em memória
let sessions = {};

// Obtém ou inicializa a sessão isolada de um usuário
function getUserSession(userId) {
    if (!userId) userId = "default-user";
    if (!sessions[userId]) {
        sessions[userId] = {
            accessToken: null,
            refreshToken: null,
            tokenExpirationTime: 0,
            currentVolume: 70,
            customGames: {}, // Mapeamentos dinâmicos processName -> musicStyle
            activePlaybackState: {
                isPlaying: false,
                currentTrack: "Mock Track - Ambient Exploration",
                currentArtist: "SynchroBeat Artist",
                currentTrackUrl: "",            // URL da imagem de capa da faixa ativa
                activeBpm: 95,
                volume: 70,
                isAiEnabled: true,
                musicStyle: "awesome-mix",       // awesome-mix, cyberpunk-synthwave, electro-indie, hard-rock-metal
                creativeFreedom: 2,             // 1: Clássico, 2: Equilibrado, 3: Aventura
                transitionSensitivity: 2,       // 1: Ultra Rápido, 2: Padrão, 3: Consistente
                autoVolumeEnabled: true,        // Mixer de volume gerenciado pela IA
                isManualOverride: false,         // Se o usuário tocou faixa manual, suspende temporariamente a IA
                activeGame: "Unknown",
                windowTitle: "Unknown",
                hp: 100,
                apm: 45,
                gameState: "Exploration",
                progressMs: 0,                  // Progresso atual da faixa
                durationMs: 200000              // Duração total da faixa
            },
            // Controle de estado, debounce e histerese específico do usuário
            lastProcessedTimestamp: 0,
            lastProcessedState: null,
            lastTransitionTime: 0,
            lastEmergencyTime: 0,
            lastActiveGame: null,
            lastProposedState: null,
            proposedStateTicks: 0
        };
        // Tenta carregar dados existentes do usuário em disco
        loadUserSessionFromDisk(userId);
    }
    return sessions[userId];
}

function saveUserSessionToDisk(userId) {
    try {
        const session = sessions[userId];
        if (!session) return;
        const sessionData = {
            accessToken: session.accessToken,
            refreshToken: session.refreshToken,
            tokenExpirationTime: session.tokenExpirationTime,
            currentVolume: session.currentVolume,
            customGames: session.customGames,
            activePlaybackState: session.activePlaybackState
        };
        fs.writeFileSync(
            path.join(SESSIONS_DIR, `session_${userId}.json`),
            JSON.stringify(sessionData, null, 2),
            'utf8'
        );
        console.log(`[MCRA] Sessão persistida para o usuário: ${userId}`);
    } catch (err) {
        console.error(`[MCRA Erro] Falha ao persistir sessão para o usuário ${userId}:`, err.message);
    }
}

function loadUserSessionFromDisk(userId) {
    const sessionPath = path.join(SESSIONS_DIR, `session_${userId}.json`);
    if (fs.existsSync(sessionPath)) {
        try {
            const rawData = fs.readFileSync(sessionPath, 'utf8');
            const data = JSON.parse(rawData);
            const session = sessions[userId];
            
            if (data.accessToken !== undefined) session.accessToken = data.accessToken;
            if (data.refreshToken !== undefined) session.refreshToken = data.refreshToken;
            if (data.tokenExpirationTime !== undefined) session.tokenExpirationTime = data.tokenExpirationTime;
            if (data.currentVolume !== undefined) session.currentVolume = data.currentVolume;
            if (data.customGames !== undefined) session.customGames = data.customGames;
            if (data.activePlaybackState !== undefined) {
                session.activePlaybackState = { ...session.activePlaybackState, ...data.activePlaybackState };
            }
            console.log(`[MCRA] Sessão recuperada do disco para o usuário: ${userId}`);
        } catch (err) {
            console.error(`[MCRA Erro] Falha ao ler sessão do disco para o usuário ${userId}:`, err.message);
        }
    }
}

// Renovação automática do Token de Acesso específico do usuário
async function refreshUserAccessToken(userId) {
    const session = getUserSession(userId);
    if (!session.refreshToken) {
        console.log(`[MCRA Erro] Refresh Token ausente para ${userId}.`);
        return false;
    }

    try {
        console.log(`[MCRA ${userId}] Renovando token de acesso...`);
        const response = await axios({
            method: 'post',
            url: 'https://accounts.spotify.com/api/token',
            data: new URLSearchParams({
                grant_type: 'refresh_token',
                refresh_token: session.refreshToken
            }).toString(),
            headers: {
                'content-type': 'application/x-www-form-urlencoded',
                'Authorization': 'Basic ' + (Buffer.from(CLIENT_ID + ':' + CLIENT_SECRET).toString('base64'))
            }
        });

        session.accessToken = response.data.access_token;
        session.tokenExpirationTime = Date.now() + (response.data.expires_in * 1000);
        if (response.data.refresh_token) {
            session.refreshToken = response.data.refresh_token;
        }

        saveUserSessionToDisk(userId);
        console.log(`[MCRA ${userId}] Token renovado com sucesso!`);
        return true;
    } catch (err) {
        console.error(`[MCRA Erro ${userId}] Falha na renovação do token:`, err.message);
        return false;
    }
}

app.use(express.json());

// Permitir requisições CORS para o front-end público
app.use((req, res, next) => {
    res.header("Access-Control-Allow-Origin", "*");
    res.header("Access-Control-Allow-Headers", "Origin, X-Requested-With, Content-Type, Accept");
    next();
});

// Serve arquivos estáticos do dashboard
app.use(express.static(path.join(__dirname, 'dashboard')));

// Rota de Login para Autenticação OAuth (Usa state para persistir o userId)
app.get('/login', (req, res) => {
    const userId = req.query.userId || "default-user";
    const scopes = 'user-read-playback-state user-modify-playback-state user-read-currently-playing';
    
    const spotifyAuthUrl = 'https://accounts.spotify.com/authorize' +
        '?response_type=code' +
        '&client_id=' + CLIENT_ID +
        (scopes ? '&scope=' + encodeURIComponent(scopes) : '') +
        '&redirect_uri=' + encodeURIComponent(REDIRECT_URI) +
        '&state=' + userId;
    
    console.log(`[MCRA] Iniciando fluxo OAuth no Spotify para o usuário: ${userId}`);
    res.redirect(spotifyAuthUrl);
});

// Callback interceptado após o login do Spotify
app.get('/callback', async (req, res) => {
    const code = req.query.code || null;
    const userId = req.query.state || "default-user";
    
    if (!code) {
        return res.status(400).send('Erro: código de autorização ausente.');
    }

    try {
        const tokenResponse = await axios({
            method: 'post',
            url: 'https://accounts.spotify.com/api/token',
            data: new URLSearchParams({
                code: code,
                redirect_uri: REDIRECT_URI,
                grant_type: 'authorization_code'
            }).toString(),
            headers: {
                'content-type': 'application/x-www-form-urlencoded',
                'Authorization': 'Basic ' + (Buffer.from(CLIENT_ID + ':' + CLIENT_SECRET).toString('base64'))
            }
        });

        const session = getUserSession(userId);
        session.accessToken = tokenResponse.data.access_token;
        session.refreshToken = tokenResponse.data.refresh_token;
        session.tokenExpirationTime = Date.now() + (tokenResponse.data.expires_in * 1000);

        saveUserSessionToDisk(userId);

        console.log(`[MCRA] Usuário ${userId} autenticado com sucesso!`);
        res.send('<h1>Autenticado com Sucesso!</h1><p>Sua conta do Spotify está conectada ao painel. Você pode fechar esta aba agora.</p>');
    } catch (error) {
        console.error("[MCRA Callback Erro]", error.message);
        res.status(500).send('Erro ao autenticar no Spotify. Verifique suas credenciais de Client ID no painel do Spotify Developer.');
    }
});

// Retorna status de conexão e reprodução específico de um usuário
app.get('/status', async (req, res) => {
    const userId = req.query.userId || "default-user";
    const session = getUserSession(userId);
    
    // Auto-refresh se necessário
    if (session.refreshToken && Date.now() > (session.tokenExpirationTime - 300000)) {
        await refreshUserAccessToken(userId);
    }

    // Se estiver conectado ao Spotify, tenta sincronizar os dados reais de progresso, duração e capas do player físico!
    if (session.accessToken) {
        try {
            const response = await axios({
                method: 'get',
                url: 'https://api.spotify.com/v1/me/player/currently-playing',
                headers: { 'Authorization': `Bearer ${session.accessToken}` }
            });
            if (response.data && response.data.item) {
                const item = response.data.item;
                session.activePlaybackState.isPlaying = response.data.is_playing;
                session.activePlaybackState.progressMs = response.data.progress_ms;
                session.activePlaybackState.durationMs = item.duration_ms;
                session.activePlaybackState.currentTrack = item.name;
                session.activePlaybackState.currentArtist = item.artists[0].name;
                if (item.album && item.album.images && item.album.images[0]) {
                    session.activePlaybackState.currentTrackUrl = item.album.images[0].url;
                }
            }
        } catch (e) {
            // Silencia erro se player Spotify físico estiver offline
        }
    }

    res.json({
        spotifyConnected: !!session.accessToken,
        playback: session.activePlaybackState,
        customGames: session.customGames
    });
});

// --- ROTA DE RECEBIMENTO DE TELEMETRIA CLOUD (Cérebro IA Integrado) ---
app.post('/api/telemetry', async (req, res) => {
    const userId = req.query.userId || "default-user";
    const telemetry = req.body;
    
    if (!telemetry || telemetry.health_percentage === undefined) {
        return res.status(400).send({ error: "Dados de telemetria inválidos" });
    }

    const session = getUserSession(userId);

    // Mapeamento dinâmico e normalização baseada em Jogos Customizados registrados pelo usuário!
    let activeProcess = telemetry.active_process || "Unknown";
    if (session.customGames) {
        const customStyle = session.customGames[activeProcess.toLowerCase()];
        if (customStyle) {
            session.activePlaybackState.musicStyle = customStyle;
            console.log(`[MCRA ${userId}] Jogo customizado detectado! Chaveando estilo de IA para: "${customStyle}"`);
        }
    }

    // Salva a telemetria na sessão ativa
    session.activePlaybackState.activeGame = activeProcess;
    session.activePlaybackState.windowTitle = telemetry.active_window_title || "Unknown";
    session.activePlaybackState.hp = telemetry.health_percentage;
    session.activePlaybackState.apm = telemetry.apm;

    // Se a IA estiver desativada ou houver override manual ativo pelo usuário, ignora processamento automático
    if (!session.activePlaybackState.isAiEnabled || session.activePlaybackState.isManualOverride) {
        return res.send({ status: "skipped", reason: "AI disabled or manual override active", customGames: session.customGames });
    }

    // Identifica se há alteração significativa de gameplay para rodar o cérebro de IA
    const healthDiff = Math.abs(telemetry.health_percentage - (session.lastHealth || 100));
    const apmDiff = Math.abs(telemetry.apm - (session.lastApm || 45));
    const gameChanged = (activeProcess !== session.lastActiveGame);
    const styleChanged = session.lastDecision && session.lastDecision.user_style !== session.activePlaybackState.musicStyle;
    
    const hasSignificantChange = (healthDiff > 10 || apmDiff > 35 || gameChanged || styleChanged || !session.lastDecision);

    if (hasSignificantChange) {
        console.log(`[MCRA ${userId}] Telemetria em nuvem recebida (Game: ${activeProcess} | HP: ${telemetry.health_percentage}% | APM: ${telemetry.apm})`);
        
        session.lastHealth = telemetry.health_percentage;
        session.lastApm = telemetry.apm;
        session.lastActiveGame = activeProcess;

        let decision = null;
        if (GEMINI_API_KEY === 'SUA_GEMINI_API_KEY') {
            decision = runSuperFallbackHeuristics(telemetry, session.activePlaybackState);
        } else {
            decision = await askGeminiForMusicContext(telemetry, session.activePlaybackState);
            if (!decision) {
                console.warn(`[MCRA ${userId}] IA indisponível. Acionando heurísticas.`);
                decision = runSuperFallbackHeuristics(telemetry, session.activePlaybackState);
            }
        }

        if (decision) {
            decision.active_game = activeProcess;
            decision.health_percentage = telemetry.health_percentage;
            decision.apm = telemetry.apm;
            decision.active_window_title = telemetry.active_window_title;
            decision.user_style = session.activePlaybackState.musicStyle;

            const isRedundant = session.lastDecision && 
                               session.lastDecision.state === decision.state && 
                               session.lastDecision.search_query === decision.search_query &&
                               session.lastDecision.active_game === decision.active_game &&
                               session.lastDecision.user_style === decision.user_style;

            if (!isRedundant) {
                decision.timestamp = Date.now() / 1000;
                decision.genre = decision.search_query;
                decision.target_bpm = decision.state === 'BossFight' ? 150 : (decision.state === 'Combat' ? 125 : 95);
                
                session.lastDecision = decision;
                
                handleAutomatedDecisionTransition(userId, decision);
            }
        }
    }

    res.send({ status: "success", state: session.activePlaybackState.gameState, customGames: session.customGames });
});

// --- ROTA DE DOWNLOAD DO SENSOR CUSTOMIZADO POR USER ID ---
app.get('/api/download-sensor', (req, res) => {
    const userId = req.query.userId || "default-user";
    const protocol = req.secure || req.headers['x-forwarded-proto'] === 'https' ? "https" : "http";
    const serverUrl = `${protocol}://${req.headers.host}`;
    
    const sensorPath = path.join(__dirname, 'perception_agent.ps1');
    if (fs.existsSync(sensorPath)) {
        try {
            let scriptContent = fs.readFileSync(sensorPath, 'utf8');
            
            scriptContent = scriptContent.replace(/\$serverUrl\s*=\s*"[^"]*"/, `$serverUrl = "${serverUrl}"`);
            scriptContent = scriptContent.replace(/\$userId\s*=\s*"[^"]*"/, `$userId = "${userId}"`);
            
            res.setHeader('Content-Disposition', 'attachment; filename=perception_agent.ps1');
            res.setHeader('Content-Type', 'text/plain');
            res.send(scriptContent);
            console.log(`[MCRA] Sensor PowerShell servido para download para o usuário: ${userId}`);
        } catch (e) {
            res.status(500).send("Erro ao compilar script.");
        }
    } else {
        res.status(404).send("Arquivo base do sensor não localizado.");
    }
});

// --- API ROTAS DE CONTROLE REMOTO INTERATIVO POR SESSÃO ---

app.post('/api/play', async (req, res) => {
    const userId = req.query.userId || "default-user";
    const session = getUserSession(userId);
    
    session.activePlaybackState.isPlaying = true;
    if (!session.accessToken) return res.send({ status: "success", playing: true, mock: true });

    try {
        await axios({
            method: 'put',
            url: `https://api.spotify.com/v1/me/player/play`,
            headers: { 'Authorization': `Bearer ${session.accessToken}` }
        });
        res.send({ status: "success", playing: true });
    } catch (e) {
        res.status(500).send({ error: e.message });
    }
});

app.post('/api/pause', async (req, res) => {
    const userId = req.query.userId || "default-user";
    const session = getUserSession(userId);
    
    session.activePlaybackState.isPlaying = false;
    if (!session.accessToken) return res.send({ status: "success", playing: false, mock: true });

    try {
        await axios({
            method: 'put',
            url: `https://api.spotify.com/v1/me/player/pause`,
            headers: { 'Authorization': `Bearer ${session.accessToken}` }
        });
        res.send({ status: "success", playing: false });
    } catch (e) {
        res.status(500).send({ error: e.message });
    }
});

app.post('/api/next', async (req, res) => {
    const userId = req.query.userId || "default-user";
    const session = getUserSession(userId);
    if (!session.accessToken) return res.send({ status: "success", mock: true });

    try {
        await axios({
            method: 'post',
            url: `https://api.spotify.com/v1/me/player/next`,
            headers: { 'Authorization': `Bearer ${session.accessToken}` }
        });
        res.send({ status: "success" });
    } catch (e) {
        res.status(500).send({ error: e.message });
    }
});

app.post('/api/previous', async (req, res) => {
    const userId = req.query.userId || "default-user";
    const session = getUserSession(userId);
    if (!session.accessToken) return res.send({ status: "success", mock: true });

    try {
        await axios({
            method: 'post',
            url: `https://api.spotify.com/v1/me/player/previous`,
            headers: { 'Authorization': `Bearer ${session.accessToken}` }
        });
        res.send({ status: "success" });
    } catch (e) {
        res.status(500).send({ error: e.message });
    }
});

app.post('/api/volume', async (req, res) => {
    const userId = req.query.userId || "default-user";
    const vol = req.body.volume;
    if (vol === undefined) return res.status(400).send({ error: "Volume required" });
    
    await setVolume(userId, parseInt(vol));
    res.send({ status: "success", volume: vol });
});

app.post('/api/toggle-ai', (req, res) => {
    const userId = req.query.userId || "default-user";
    const enabled = req.body.enabled;
    if (enabled === undefined) return res.status(400).send({ error: "enabled field is required" });
    
    const session = getUserSession(userId);
    session.activePlaybackState.isAiEnabled = !!enabled;
    if (session.activePlaybackState.isAiEnabled) {
        session.activePlaybackState.isManualOverride = false;
    }
    
    saveUserSessionToDisk(userId);
    console.log(`[MCRA ${userId}] AI automatizada alterada -> LIGADA: ${session.activePlaybackState.isAiEnabled}`);
    res.send({ status: "success", isAiEnabled: session.activePlaybackState.isAiEnabled });
});

app.post('/api/settings', (req, res) => {
    const userId = req.query.userId || "default-user";
    const { musicStyle, creativeFreedom, transitionSensitivity, autoVolumeEnabled } = req.body;
    
    const session = getUserSession(userId);
    if (musicStyle !== undefined) session.activePlaybackState.musicStyle = musicStyle;
    if (creativeFreedom !== undefined) session.activePlaybackState.creativeFreedom = parseInt(creativeFreedom);
    if (transitionSensitivity !== undefined) session.activePlaybackState.transitionSensitivity = parseInt(transitionSensitivity);
    if (autoVolumeEnabled !== undefined) session.activePlaybackState.autoVolumeEnabled = !!autoVolumeEnabled;
    
    saveUserSessionToDisk(userId);
    console.log(`[MCRA ${userId} Settings] Ajustes: Estilo: ${session.activePlaybackState.musicStyle} | Liberdade: ${session.activePlaybackState.creativeFreedom} | Sensibilidade: ${session.activePlaybackState.transitionSensitivity}`);
    
    res.send({ 
        status: "success", 
        settings: session.activePlaybackState 
    });
});

app.post('/api/search-play', async (req, res) => {
    const userId = req.query.userId || "default-user";
    const { query } = req.body;
    if (!query) return res.status(400).send({ error: "Campo de pesquisa vazio" });
    
    const session = getUserSession(userId);
    console.log(`[MCRA ${userId}] Override Manual: tocando "${query}"`);
    session.activePlaybackState.isManualOverride = true; // Bypassa a IA
    
    try {
        await playTrackMatchingContext(userId, query, 120);
        res.send({ 
            status: "success", 
            track: session.activePlaybackState.currentTrack, 
            artist: session.activePlaybackState.currentArtist 
        });
    } catch (e) {
        res.status(500).send({ error: e.message });
    }
});

// --- NOVO: ENDPOINT DE SEEK BAR INTERATIVA (Fase 5) ---
app.post('/api/seek', async (req, res) => {
    const userId = req.query.userId || "default-user";
    const positionMs = req.body.positionMs;
    if (positionMs === undefined) return res.status(400).send({ error: "positionMs obrigatório" });
    
    const session = getUserSession(userId);
    session.activePlaybackState.progressMs = positionMs;
    
    if (!session.accessToken) {
        console.log(`[Spotify MOCK ${userId}] Seek de música -> ${positionMs}ms`);
        return res.send({ status: "success", mock: true, progressMs: positionMs });
    }
    
    try {
        await axios({
            method: 'put',
            url: `https://api.spotify.com/v1/me/player/seek?position_ms=${positionMs}`,
            headers: { 'Authorization': `Bearer ${session.accessToken}` }
        });
        res.send({ status: "success", progressMs: positionMs });
    } catch (e) {
        res.status(500).send({ error: e.message });
    }
});

// --- NOVO: ENDPOINT DE REGISTRO DE JOGOS CUSTOMIZADOS (Fase 5) ---
app.post('/api/custom-game', (req, res) => {
    const userId = req.query.userId || "default-user";
    const { processName, musicStyle } = req.body;
    
    if (!processName || !musicStyle) {
        return res.status(400).send({ error: "processName e musicStyle obrigatórios" });
    }
    
    const session = getUserSession(userId);
    if (!session.customGames) {
        session.customGames = {};
    }
    
    // Registra mapeamento dinâmico
    session.customGames[processName.trim().toLowerCase()] = musicStyle;
    saveUserSessionToDisk(userId);
    
    console.log(`[MCRA ${userId}] Novo mapeamento cadastrado: "${processName.trim()}" -> Estilo: "${musicStyle}"`);
    res.send({ status: "success", customGames: session.customGames });
});

// --- GESTÃO DE ESTADOS E TRANSIÇÕES DA IA ---

async function handleAutomatedDecisionTransition(userId, decision) {
    const session = getUserSession(userId);
    
    const sensitivity = session.activePlaybackState.transitionSensitivity || 2;
    let ticksRequired = (decision.state === 'BossFight') ? 3 : 6;
    let stateCooldown = 240000;
    let emergencyCooldown = 120000;
    
    if (sensitivity === 1) { // Ultra Rápido
        ticksRequired = 1;
        stateCooldown = 30000;
        emergencyCooldown = 15000;
    } else if (sensitivity === 3) { // Consistente
        ticksRequired = (decision.state === 'BossFight') ? 6 : 12;
        stateCooldown = 480000;
        emergencyCooldown = 240000;
    }

    // Debounce
    if (decision.state === session.lastProposedState) {
        session.proposedStateTicks++;
    } else {
        session.lastProposedState = decision.state;
        session.proposedStateTicks = 1;
    }
    
    const isStable = session.proposedStateTicks >= ticksRequired;
    
    if (isStable) {
        const isGameSwitch = decision.active_game && session.lastActiveGame && (decision.active_game !== session.lastActiveGame);
        const stateChanged = (decision.state !== session.lastProcessedState) || isGameSwitch;
        const isEmergency = (decision.state === 'BossFight' && session.lastProcessedState !== 'BossFight') || isGameSwitch;
        const now = Date.now();
        
        if (stateChanged) {
            let authorizeTransition = false;
            
            if (isEmergency) {
                if (isGameSwitch) {
                    console.log(`[MCRA ${userId}] Troca de jogo: "${session.lastActiveGame}" -> "${decision.active_game}".`);
                    authorizeTransition = true;
                    session.lastActiveGame = decision.active_game;
                    session.lastProcessedState = decision.state;
                } else if (now - session.lastEmergencyTime >= emergencyCooldown) {
                    console.log(`[MCRA ${userId} Boss] Entrada em BossFight confirmada.`);
                    authorizeTransition = true;
                    session.lastEmergencyTime = now;
                }
            } else {
                if (now - session.lastTransitionTime >= stateCooldown) {
                    authorizeTransition = true;
                }
            }
            
            if (authorizeTransition) {
                console.log(`[MCRA ${userId} Transição] Estado alterado: [${session.lastProcessedState}] -> [${decision.state}]`);
                session.lastProcessedState = decision.state;
                session.lastTransitionTime = now;
                session.activePlaybackState.gameState = decision.state;
                
                let targetVolume = session.currentVolume;
                if (session.activePlaybackState.autoVolumeEnabled) {
                    const STATE_VOLUMES = { 'Menu': 60, 'Exploration': 70, 'Combat': 80, 'BossFight': 90 };
                    targetVolume = STATE_VOLUMES[decision.state] || 70;
                    
                    const actualVolume = await getActualSpotifyVolume(userId);
                    if (actualVolume !== null && actualVolume > targetVolume) {
                        targetVolume = actualVolume;
                    }
                }
                
                executeCrossfade(userId, targetVolume, decision.target_bpm, decision.genre);
            }
        }
    }
}

async function executeCrossfade(userId, targetVolume, targetBpm, targetGenre) {
    const session = getUserSession(userId);
    console.log(`[MCRA ${userId} Crossfade] De ${session.currentVolume}% para ${targetVolume}% | BPM Alvo: ${targetBpm}`);
    
    // 1. Fade-Out (300ms)
    let startVolume = session.currentVolume;
    const fadeSteps = 5;
    const intervalMs = 60;
    
    for (let i = 1; i <= fadeSteps; i++) {
        let stepVolume = Math.round(startVolume - (startVolume - 10) * (i / fadeSteps));
        await setVolume(userId, stepVolume);
        await sleep(intervalMs);
    }

    // 2. Trocar de música
    session.activePlaybackState.currentTrack = `Track de IA (Gênero: ${targetGenre.split(',')[0]})`;
    session.activePlaybackState.currentArtist = `SynchroBeat AI`;
    session.activePlaybackState.activeBpm = targetBpm;
    
    await playTrackMatchingContext(userId, targetGenre, targetBpm);
    await sleep(200);

    // 3. Fade-In (400ms)
    for (let i = 1; i <= fadeSteps; i++) {
        let stepVolume = Math.round(10 + (targetVolume - 10) * (i / fadeSteps));
        await setVolume(userId, stepVolume);
        await sleep(intervalMs);
    }
    
    session.currentVolume = targetVolume;
}

async function setVolume(userId, volumeLevel) {
    const session = getUserSession(userId);
    session.activePlaybackState.volume = volumeLevel;
    
    if (!session.accessToken) {
        return;
    }
    try {
        await axios({
            method: 'put',
            url: `https://api.spotify.com/v1/me/player/volume?volume_percent=${volumeLevel}`,
            headers: { 'Authorization': `Bearer ${session.accessToken}` }
        });
    } catch (e) {
        // Silencia erro se player inativo
    }
}

async function getActualSpotifyVolume(userId) {
    const session = getUserSession(userId);
    if (!session.accessToken) return null;
    try {
        const response = await axios({
            method: 'get',
            url: 'https://api.spotify.com/v1/me/player',
            headers: { 'Authorization': `Bearer ${session.accessToken}` }
        });
        if (response.data && response.data.device) {
            return response.data.device.volume_percent;
        }
    } catch (e) {
        // Silencia erros de player
    }
    return null;
}

async function playTrackMatchingContext(userId, genre, bpm) {
    const session = getUserSession(userId);
    session.activePlaybackState.isPlaying = true;

    const isDirectQuery = (genre && genre.length > 5 && !genre.includes(','));

    if (!session.accessToken) {
        console.log(`[Spotify MOCK ${userId}] Tocando nova faixa: '${genre}' a ${bpm} BPM`);
        if (isDirectQuery) {
            const parts = genre.split(' - ');
            session.activePlaybackState.currentTrack = parts[1] || parts[0];
            session.activePlaybackState.currentArtist = parts[1] ? parts[0] : "Artista Selecionado";
        } else {
            session.activePlaybackState.currentTrack = `Mock Hit - ${genre.split(',')[0].toUpperCase()}`;
            session.activePlaybackState.currentArtist = "Awesome Artist";
        }
        
        // Mock cover images baseadas no estilo musical selecionado!
        const style = session.activePlaybackState.musicStyle || "awesome-mix";
        if (style === 'cyberpunk-synthwave') {
            session.activePlaybackState.currentTrackUrl = "https://images.unsplash.com/photo-1508700115892-45ecd05ae2ad?w=300&q=80"; // Neon city
        } else if (style === 'electro-indie') {
            session.activePlaybackState.currentTrackUrl = "https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=300&q=80"; // Concert lights
        } else if (style === 'hard-rock-metal') {
            session.activePlaybackState.currentTrackUrl = "https://images.unsplash.com/photo-1498038432885-c6f3f1b912ee?w=300&q=80"; // Rock guitar
        } else {
            session.activePlaybackState.currentTrackUrl = "https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=300&q=80"; // Retro microphone
        }
        
        session.activePlaybackState.activeBpm = bpm;
        session.activePlaybackState.durationMs = 200000;
        session.activePlaybackState.progressMs = 0;
        return;
    }

    let seedGenres = "classic-rock,pop,rock";
    let targetEnergy = 0.6;
    let minPopularity = 60;
    
    const activeGame = (session.activePlaybackState.activeGame || "Unknown").toLowerCase();
    const gameState = session.activePlaybackState.gameState || "Exploration";
    const style = session.activePlaybackState.musicStyle || "awesome-mix";
    const freedom = session.activePlaybackState.creativeFreedom || 2;
    
    if (freedom === 1) minPopularity = 75;
    else if (freedom === 3) minPopularity = 35;

    // Configura os seed genres e energia baseados no estilo de música ativo da sessão
    if (style === 'cyberpunk-synthwave') {
        if (gameState === "Menu") {
            seedGenres = "ambient,synthwave,chill";
            targetEnergy = 0.4;
        } else if (gameState === "Exploration") {
            seedGenres = "synthwave,electronic,dance";
            targetEnergy = 0.65;
        } else if (gameState === "Combat") {
            seedGenres = "electro,synthwave,electronic";
            targetEnergy = 0.85;
        } else {
            seedGenres = "electro,dance,industrial";
            targetEnergy = 0.95;
        }
    } else if (style === 'electro-indie') {
        if (gameState === "Menu") {
            seedGenres = "indie,chill,acoustic";
            targetEnergy = 0.35;
        } else if (gameState === "Exploration") {
            seedGenres = "indie,alternative,pop";
            targetEnergy = 0.65;
        } else if (gameState === "Combat") {
            seedGenres = "indie-pop,dance,alternative";
            targetEnergy = 0.8;
        } else {
            seedGenres = "dance,electronic,alternative";
            targetEnergy = 0.95;
        }
    } else if (style === 'hard-rock-metal') {
        if (gameState === "Menu") {
            seedGenres = "blues,acoustic,classic-rock";
            targetEnergy = 0.35;
        } else if (gameState === "Exploration") {
            seedGenres = "classic-rock,rock,hard-rock";
            targetEnergy = 0.65;
        } else if (gameState === "Combat") {
            seedGenres = "hard-rock,rock,metal";
            targetEnergy = 0.85;
        } else {
            seedGenres = "metal,heavy-metal,hard-rock";
            targetEnergy = 0.98;
        }
    } else {
        if (activeGame.includes("sifu")) {
            seedGenres = "electronic,synthwave,electro";
            targetEnergy = gameState === "Menu" ? 0.4 : (gameState === "Exploration" ? 0.65 : 0.85);
        } else {
            seedGenres = "classic-rock,rock,pop";
            targetEnergy = gameState === "Menu" ? 0.35 : (gameState === "Exploration" ? 0.6 : 0.8);
        }
    }

    if (!isDirectQuery) {
        try {
            console.log(`[Spotify API Recommendations ${userId}] Seeds: [${seedGenres}] | BPM: ${bpm} | Energia: ${targetEnergy}`);
            
            const recResponse = await axios({
                method: 'get',
                url: `https://api.spotify.com/v1/recommendations?seed_genres=${encodeURIComponent(seedGenres)}&target_tempo=${bpm}&target_energy=${targetEnergy}&min_popularity=${minPopularity}&limit=5`,
                headers: { 'Authorization': `Bearer ${session.accessToken}` }
            });
            
            const recTracks = recResponse.data.tracks;
            if (recTracks && recTracks.length > 0) {
                const chosenTrack = recTracks[Math.floor(Math.random() * recTracks.length)];
                console.log(`[Spotify Recommendations ${userId}] Selecionado: "${chosenTrack.name}" por ${chosenTrack.artists[0].name}.`);
                
                session.activePlaybackState.currentTrack = chosenTrack.name;
                session.activePlaybackState.currentArtist = chosenTrack.artists[0].name;
                session.activePlaybackState.durationMs = chosenTrack.duration_ms || 200000;
                session.activePlaybackState.progressMs = 0;
                
                if (chosenTrack.album && chosenTrack.album.images && chosenTrack.album.images[0]) {
                    session.activePlaybackState.currentTrackUrl = chosenTrack.album.images[0].url;
                }

                await axios({
                    method: 'put',
                    url: `https://api.spotify.com/v1/me/player/play`,
                    headers: { 'Authorization': `Bearer ${session.accessToken}` },
                    data: { uris: [chosenTrack.uri] }
                });
                return;
            }
        } catch (recErr) {
            console.log(`[Spotify Recommendations API ${userId}] Gênero não respondido. Acionando Busca Direta...`);
        }
    }

    // Fallbacks estilizados
    let searchTerms = [];
    let defaultPlaylist = "spotify:playlist:37i9dQZF1DXbTxe7OHrSrC";

    if (style === 'cyberpunk-synthwave') {
        searchTerms = [
            'kavinsky nightcall', 'daft punk around the world', 'justice genesis',
            'carpenter brut turbo killer', 'the prodigy breathe', 'le castle vania led spirals',
            'gesaffelstein pursuit', 'glitch mob fortune days', 'deadmau5 ghosts n stuff'
        ];
        defaultPlaylist = "spotify:playlist:37i9dQZF1DXdLTE75gdIaI";
    } else if (style === 'electro-indie') {
        searchTerms = [
            'mgmt kids', 'm83 midnight city', 'empire of the sun walking on a dream',
            'gorillaz dare', 'phoenix lisztomania', 'the strokes reptilia',
            'foster the people pumped up kicks', 'glass animals heat waves'
        ];
        defaultPlaylist = "spotify:playlist:37i9dQZF1DX2Nc3B708Iuu";
    } else if (style === 'hard-rock-metal') {
        searchTerms = [
            'acdc thunderstruck', 'motley crue kickstart my heart', 'metallica enter sandman',
            'guns n roses welcome to the jungle', 'twisted sister i wanna rock', 'heart barracuda',
            'alice cooper poison', 'rainbow since you been gone', 'deep purple space truckin'
        ];
        defaultPlaylist = "spotify:playlist:37i9dQZF1DX3oAx5mR2X1v";
    } else {
        searchTerms = [
            'blue swede hooked on a feeling', 'marvin gaye aint no mountain high enough',
            'redbone come and get your love', 'electric light orchestra mr blue sky',
            'norman greenbaum spirit in the sky', 'fleetwood mac the chain',
            'david bowie moonage daydream', 'cheap trick surrender'
        ];
        defaultPlaylist = "spotify:playlist:37i9dQZF1DXbTxe7OHrSrC";
    }

    const query = isDirectQuery ? genre : searchTerms[Math.floor(Math.random() * searchTerms.length)];

    try {
        console.log(`[Spotify API Search ${userId}] Termo: "${query}"`);
        
        const searchResponse = await axios({
            method: 'get',
            url: `https://api.spotify.com/v1/search?q=${encodeURIComponent(query)}&type=track&limit=10`,
            headers: { 'Authorization': `Bearer ${session.accessToken}` }
        });

        const tracks = searchResponse.data.tracks.items;
        
        if (tracks && tracks.length > 0) {
            const candidatesCount = freedom === 3 ? Math.min(tracks.length, 8) : (freedom === 1 ? 2 : 5);
            const chosenTrack = tracks[Math.floor(Math.random() * candidatesCount)];
            
            console.log(`[Spotify API Search ${userId}] Faixa Escolhida (Top ${candidatesCount}): "${chosenTrack.name}" por ${chosenTrack.artists[0].name}.`);
            
            session.activePlaybackState.currentTrack = chosenTrack.name;
            session.activePlaybackState.currentArtist = chosenTrack.artists[0].name;
            session.activePlaybackState.durationMs = chosenTrack.duration_ms || 200000;
            session.activePlaybackState.progressMs = 0;
            
            if (chosenTrack.album && chosenTrack.album.images && chosenTrack.album.images[0]) {
                session.activePlaybackState.currentTrackUrl = chosenTrack.album.images[0].url;
            }

            await axios({
                method: 'put',
                url: `https://api.spotify.com/v1/me/player/play`,
                headers: { 'Authorization': `Bearer ${session.accessToken}` },
                data: { uris: [chosenTrack.uri] }
            });
        } else {
            throw new Error("Faixa não correspondida no Spotify.");
        }
    } catch (e) {
        console.log(`[Spotify API Erro ${userId}] Busca falhou. Ativando playlist de fallback: ${defaultPlaylist}`);
        try {
            await axios({
                method: 'put',
                url: `https://api.spotify.com/v1/me/player/play`,
                headers: { 'Authorization': `Bearer ${session.accessToken}` },
                data: { context_uri: defaultPlaylist }
            });
        } catch (playErr) {
            console.log(`[Spotify API ${userId}] Sem dispositivos de reprodução ativos.`);
        }
    }
}

// Inicializa o servidor unificado
app.listen(PORT, async () => {
    console.log(`\n======================================================`);
    console.log(`[SynchroBeat AI] Servidor Multi-Usuário Ativo.`);
    console.log(`Porta de Execução: ${PORT}`);
    console.log(`======================================================\n`);
    
    // Tenta restabelecer as sessões de usuários salvas em disco na reinicialização
    if (fs.existsSync(SESSIONS_DIR)) {
        try {
            const files = fs.readdirSync(SESSIONS_DIR);
            for (const file of files) {
                if (file.startsWith('session_') && file.endsWith('.json')) {
                    const userId = file.substring(8, file.length - 5);
                    getUserSession(userId);
                }
            }
            console.log(`[MCRA] Restauradas com sucesso ${Object.keys(sessions).length} sessões de usuários concorrentes.`);
        } catch (err) {
            console.error("[MCRA] Falha ao varrer diretório de sessões persistidas:", err.message);
        }
    }
});
