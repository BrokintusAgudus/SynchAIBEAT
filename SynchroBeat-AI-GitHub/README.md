# SynchroBeat AI v1.3.0 - Diretor Musical Dinâmico Multi-Usuário de Alta Fidelidade

O **SynchroBeat AI** é uma solução inovadora que une inteligência artificial generativa, visão computacional leve e sensoriamento de teclado/mouse para atuar como um Diretor Musical Dinâmico. Ele monitora a gameplay do usuário em tempo real (analisando status de tela, ações por minuto - APM, e picos de áudio do sistema) e controla a reprodução do Spotify para sincronizar a trilha sonora perfeitamente com a intensidade dramática do jogo.

Esta versão unifica o ecossistema de agentes em uma **arquitetura pública multi-usuário de alta fidelidade**, permitindo que qualquer pessoa acesse o painel online, conecte sua conta do Spotify via OAuth2, gerencie seus jogos preferidos e controle a faixa dinamicamente com feedback visual em tempo real.

---

## 1. Recursos Premium de Alta Fidelidade (v1.3.0)

O painel oferece controle absoluto e feedback cinematográfico ao jogador por meio de novos módulos interativos:

*   **Capas de Álbuns ao Vivo no Vinil**: 
    *   *Modo Online*: O servidor consulta a API do Spotify e extrai a imagem real do álbum (`album.images[0].url`) em reprodução, exibindo-a no centro do vinil rotativo.
    *   *Modo Simulado*: Exibe capas cyberpunk deslumbrantes geradas dinamicamente de acordo com o estilo musical selecionado.
*   **Barra de Seek Interativa**: 
    *   A barra de progresso da música agora é um controle deslizante de alta fidelidade. O jogador pode arrastar ou clicar em qualquer ponto da barra para enviar um comando de posicionamento (`POST /api/seek`) que avança ou retrocede a faixa instantaneamente no aplicativo físico do Spotify!
*   **Gerenciador de Jogos Customizados**: 
    *   Cadastre qualquer jogo executável (ex: `doom`, `cyberpunk2077`, `fifa`, `leagueoflegends`) e associe-o a um dos estilos de IA diretamente no painel. O sensor e o servidor mapearão o jogo e alterarão o clima da trilha musical imediatamente ao focar o executável cadastrado, persistindo no arquivo de sessão.
*   **Terminal de Logs com Abas**: 
    *   Abas brilhantes e interativas (`Todos`, `GPA`, `MCA`, `MCRA`, `Sistema`) no topo do console para filtrar mensagens em tempo real.
*   **Interruptor Geral da IA**: 
    *   Desative a curadoria automática da IA a qualquer momento para assumir 100% de controle manual sobre faixas e volumes, esmaecendo e congelando os agentes de classificação.

---

## 2. Arquitetura de Nuvem Multi-Usuário

A arquitetura do SynchroBeat AI foi projetada para alta escalabilidade e baixo consumo de recursos, rodando em um único processo na nuvem:

```
┌─────────────────────────────────┐
│     Windows PC do Jogador       │
│  [Jogo] ──► [Sensor Local .ps1] │
└─────────────────────────────────┘
                 │
                 │ (HTTP POST Telemetry)
                 ▼
┌─────────────────────────────────┐
│     Nuvem Pública (Render)      │
│  [Servidor Express Multi-User]  │ ◄──► [Gemini API (Cérebro MCA)]
└─────────────────────────────────┘
                 │
                 │ (Spotify Web API)
                 ▼
 ┌───────────────────────────────┐
 │   [Música Sincronizada]       │
 └───────────────────────────────┘
```

1.  **Isolamento por Sessões (`sessions`)**: O servidor isola os tokens do Spotify, telemetrias, preferências de IA e lista de jogos customizados de cada usuário sob um `userId` exclusivo.
2.  **Persistência em Disco**: As sessões são salvas individualmente em arquivos JSON (`sessions/session_[userId].json`). Reinicializações do servidor não desconectam os usuários ativos.
3.  **Cérebro de IA Integrado (MCA Pro)**: A inteligência generativa da API do Gemini foi fundida diretamente no servidor, rodando sob demanda conforme novas telemetrias HTTP chegam, eliminando a necessidade de rodar processos separados.
4.  **Distribuição Automatizada do Sensor**: O servidor gera e serve dinamicamente o script de sensoriamento `perception_agent.ps1` já embutido com a URL de nuvem e o ID do usuário conectado.

---

## 3. Instruções de Execução Local

Você pode rodar todo o ecossistema na sua rede local para testes offline/simulados ou pareado com sua conta do Spotify.

### Passo 1: Configuração do Spotify Developer
1.  Acesse o [Spotify Developer Dashboard](https://developer.spotify.com/dashboard).
2.  Crie um aplicativo com o nome `SynchroBeat AI`.
3.  Cadastre a seguinte **Redirect URI**:
    `http://localhost:8888/callback`
4.  Copie o **Client ID** e o **Client Secret** obtidos.
5.  *(Apenas para uso com amigos)*: Adicione os e-mails das contas Spotify deles na aba **User Management** (Gerenciamento de Usuários) para liberar o OAuth.

### Passo 2: Executar o Servidor Node.js
1.  Certifique-se de ter o [Node.js](https://nodejs.org/) instalado.
2.  Configure as variáveis no seu terminal ou edite as chaves correspondentes no topo do arquivo `spotify_controller.js` (ou use variáveis de ambiente):
    ```bash
    $env:GEMINI_API_KEY="SuaChaveDoGemini"
    $env:CLIENT_ID="SeuClientIDSpotify"
    $env:CLIENT_SECRET="SeuClientSecretSpotify"
    $env:REDIRECT_URI="http://localhost:8888/callback"
    ```
3.  Instale as dependências:
    ```bash
    npm install
    ```
4.  Inicie o servidor:
    ```bash
    node spotify_controller.js
    ```

### Passo 3: Abrir o Painel e Rodar o Sensor
1.  Abra o arquivo `dashboard/index.html` em seu navegador. Ele gerará seu `userId` de sessão automaticamente.
2.  Clique em **🔑 Conectar Conta Spotify** e autentique-se.
3.  Clique em **📥 Baixar Sensor Local (.ps1)** para obter seu script do sensor configurado automaticamente.
4.  Abra um terminal PowerShell como administrador na pasta onde o script foi baixado e execute:
    ```powershell
    Set-ExecutionPolicy Bypass -Scope Process -Force
    .\perception_agent.ps1
    ```
5.  Inicie o seu jogo (**SIFU** ou **No Man's Sky**) e comece a jogar. Os picos de APM e as cores do HUD (detecção de HP estável) sincronizarão a música em tempo real!

---

## 4. Manual de Hospedagem na Nuvem (Deploy Grátis)

O SynchroBeat AI está pronto para ser hospedado gratuitamente na nuvem:

### Deploy no Render (Servidor Node.js)
1.  Crie uma conta gratuita em [Render.com](https://render.com/).
2.  Crie um **New Web Service** e conecte seu repositório do GitHub contendo esta pasta (remova a pasta `node_modules` antes do envio).
3.  Configure os campos:
    *   **Build Command**: `npm install`
    *   **Start Command**: `node spotify_controller.js`
4.  Na aba **Environment**, adicione as variáveis de ambiente:
    *   `GEMINI_API_KEY`: Sua chave secreta do Gemini.
    *   `CLIENT_ID`: Seu Spotify Client ID.
    *   `CLIENT_SECRET`: Seu Spotify Client Secret.
    *   `REDIRECT_URI`: A URL de callback pública gerada pelo Render (ex: `https://synchrobeat-ai.onrender.com/callback`).
    *   `PORT`: `8888`
5.  Clique em **Deploy Web Service**. O Render gerará a URL HTTPS pública. O painel estará disponível na web, permitindo que seus amigos conectem suas contas e cliquem no botão para baixar o sensor local com conexão cloud direta para a sua URL!
