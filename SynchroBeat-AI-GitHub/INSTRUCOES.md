# Guia Passo a Passo: Como Sincronizar o seu Jogo com o Spotify

Bem-vindo ao **SynchroBeat AI**! Este guia rápido foi feito para que você, jogador, consiga configurar e rodar o aplicativo no seu computador em menos de 2 minutos. Siga o passo a passo abaixo para que a trilha sonora do seu jogo reaja em tempo real à sua gameplay!

---

## 🚀 Como Iniciar e Usar (Apenas 3 Passos!)

### Passo 1: Conectar a sua conta do Spotify
1. Abra a página do painel web do **SynchroBeat AI** no seu navegador.
2. No card **"Central de Integração Spotify"** (canto inferior direito), clique no botão:
   `🔑 Conectar Conta Spotify`
3. Você será redirecionado para a página oficial do Spotify. Faça login e autorize a conexão.
4. Após o login bem-sucedido, uma mensagem de confirmação aparecerá. Você pode fechar aquela aba e retornar ao painel, que agora exibirá o status brilhante de **"Spotify Conectado Live!"**.

---

### Passo 2: Baixar o Sensor do Jogo Personalizado
1. De volta ao painel web do SynchroBeat AI, no mesmo card de conexão, clique no botão:
   `📥 Baixar Sensor Local (.ps1)`
2. O navegador baixará imediatamente um arquivo PowerShell chamado `perception_agent.ps1`.
3. *Por que é personalizado?* O arquivo baixado já vem embutido com a sua chave de sessão exclusiva (`userId`) e o endereço de sincronização da nuvem. Você não precisa alterar ou editar nenhuma linha de código!

---

### Passo 3: Executar o Sensor no seu Computador
O sensor é um script leve em PowerShell nativo do Windows que analisa os picos de teclas pressionadas (APM) e as variações de cores do seu HUD para ler seus pontos de vida (HP) sem causar nenhuma perda de FPS ou lag na sua gameplay.

1. Abra a pasta no seu computador onde o arquivo `perception_agent.ps1` foi baixado (normalmente a pasta de *Downloads*).
2. Clique no menu **Iniciar** do Windows, digite **PowerShell**, clique com o botão direito nele e selecione **"Executar como Administrador"**.
3. No terminal do PowerShell, navegue até a pasta de Downloads digitando (ou copie e cole o caminho):
   ```powershell
   cd ~/Downloads
   ```
4. Libere a permissão de execução local do Windows digitando o comando de segurança abaixo e apertando Enter (selecione `Sim para todos` se o Windows perguntar):
   ```powershell
   Set-ExecutionPolicy Bypass -Scope Process -Force
   ```
5. Agora, inicie o sensor rodando o script:
   ```powershell
   .\perception_agent.ps1
   ```
6. Pronto! O sensor exibirá a mensagem **"Sincronização Cloud Ativa"** e começará a enviar a atividade visual e física para o painel em tempo real. Mantenha essa tela do PowerShell aberta enquanto joga.

---

## 🎮 Sincronizando e Jogando!

1. Abra o seu jogo favorito (como **SIFU** ou **No Man's Sky**).
2. À medida que você joga:
   * **Entrar em Combate**: Ao apertar teclas de movimento (W, A, S, D), espaço ou cliques rápidos do mouse, as Ações por Minuto (APM) sobem, e a música mudará automaticamente para batidas eletrizantes de alta energia.
   * **Batalha de Chefe ou Vida Baixa**: Se a sua barra de vida no HUD esvaziar, o sensor detecta o perigo e chaveia a música na hora para um rock/metal ou batidas industriais frenéticas de adrenalina máxima.
   * **Menu ou Loading**: Ao pausar o jogo ou entrar em telas de loading, o APM zera e a música suaviza instantaneamente para lo-fi ou rocks calmos.

---

## ⚙️ Dicas de Ouro e Personalização no Painel

Você tem autonomia absoluta sobre a trilha sonora diretamente pelo painel web:

*   **Desligar a IA (Controle Manual)**: Desmarque a caixa **"Automação IA"** no topo do painel de agentes. A IA congelará e você poderá trocar faixas e ajustar o volume manualmente pelo player sem qualquer interferência automática.
*   **Cadastrar Novos Jogos**: No card **"Painel de Autonomia"**, você pode cadastrar qualquer novo jogo. Digite o nome do processo executável do jogo (ex: `cyberpunk2077`, `fifa`, `leagueoflegends`), escolha o estilo musical ideal para ele e clique em **Salvar**. A IA reconhecerá o jogo imediatamente quando você abri-lo!
*   **Ajustar a Reatividade (Sensibilidade)**: Use o slider de Sensibilidade no painel. O nível **Rápido** muda a música em 1 segundo. O nível **Estável** mantém a mesma música por mais tempo para evitar pulos indesejados.
*   **Arraste para Buscar (Seek Bar)**: Você pode arrastar o cursor da barra de progresso no painel web para avançar ou retroceder a música diretamente no aplicativo físico do seu Spotify.
*   **Abas de Filtro de Logs**: Use as abas no topo do console de logs para verificar isoladamente a atividade do sensor local (`GPA`), as decisões da IA (`MCA`) ou os pings enviados ao Spotify (`MCRA`).
