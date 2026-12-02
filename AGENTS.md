# Instruções para agentes — RIFT Capture Arena

Estas instruções se aplicam a todo o repositório. Respeite as solicitações atuais do usuário e preserve alterações existentes. Consulte o `README.md` para operação e confirme os valores no código antes de modificar regras do jogo.

## Memória do projeto

- Antes de iniciar uma tarefa, consulte `MEMORY.md` para conhecer decisões anteriores, limitações conhecidas e histórico útil da aplicação. Use essa memória como contexto; confirme no código os comportamentos e valores atuais.
- `AGENTS.md` define como trabalhar neste repositório; `MEMORY.md` registra contexto duradouro do projeto; `README.md` documenta operação e uso. Em caso de divergência, siga a solicitação atual do usuário e o comportamento confirmado no código.
- Quando uma tarefa alterar uma decisão relevante, uma mecânica, uma limitação conhecida ou um fluxo de operação, atualize a seção correspondente em `MEMORY.md`. Substitua informação obsoleta em vez de manter versões contraditórias.
- Mantenha a memória concisa e baseada em fatos confirmados. Não registre segredos, credenciais, PIDs, IPs ou URLs temporárias. Mudanças só de documentação não exigem build nem reinício.

## Projeto e arquitetura

- Jogo 3D isométrico de captura de bandeira, com partidas 1×1 e 2×2, humanos e bots. Interface e comunicação com o usuário em português do Brasil.
- TypeScript com módulos ES, Three.js, Vite, Express e Socket.IO. WebGPU com fallback para WebGL2.
- O servidor é autoritativo: dano, movimento, colisões, inventário, recargas, kills e captura são decididos no servidor. O cliente envia comandos e renderiza snapshots.
- `src/shared/config.ts`: parâmetros de combate, mapas, obstáculos e funções compartilhadas de geometria.
- `src/shared/types.ts`, `commands.ts` e `avatars.ts`: protocolo, validação das entradas e catálogo de avatares.
- `src/server/game.ts`: simulação, combate, navegação, bots e bandeiras. `pickups.ts`: posições acessíveis para itens.
- `src/server/index.ts`: servidor HTTP, salas, eventos Socket.IO e snapshots. `online.ts` e `ngrok-credentials.ts`: acesso público e credenciais.
- `src/client/main.ts`: telas, HUD, controles e rede. `scene.ts`: cena 3D. `avatars.ts`, `maps.ts`, `pickups.ts` e `status.ts`: recursos visuais.
- `src/client/mobile.css`: adaptações mobile. `help.ts`, `html.ts` e `clipboard.ts`: utilitários compartilhados; reutilize-os para evitar duplicação.
- `assets/`: fontes originais fornecidas pelo usuário e pacotes de assets. `public/assets/`: modelos, imagens e licenças servidos ao navegador.
- `scripts/prepare_robot.py`: preparação de robôs com Blender. `tests/`: testes automatizados e simulações reproduzíveis.
- `.runtime/`: arquivos intermediários e estado local ignorados pelo Git. `dist/`: saída gerada; faça alterações em `src/`, não nos bundles.

## Ambiente e comandos

Trabalhe a partir da raiz do projeto. O ambiente habitual é Windows com PowerShell. Use Node.js 22.12 ou superior e npm; mantenha o `package-lock.json` consistente ao alterar dependências.

```powershell
npm install
npm run dev
npm run build
npm start
npm test
```

- Desenvolvimento: Vite em `0.0.0.0:7755`; backend em `3001`, com proxies para Socket.IO e `/api/online`.
- Produção: `node dist/server/index.js`, normalmente em `0.0.0.0:7755`. `PORT` altera a porta; `NGROK_FORWARD_PORT` define o destino do túnel quando necessário.
- `npm run build` verifica o TypeScript, gera `dist/client` e empacota o servidor em `dist/server/index.js`.
- Para verificações direcionadas: `npx tsx --test tests/avatars.test.ts tests/network.test.ts`. Use os arquivos pertinentes à alteração.

## Como fazer alterações

- Confira `git status --short` e os arquivos relacionados antes de editar. Não descarte trabalho do usuário nem reformate arquivos inteiros para uma mudança pequena.
- Escreva arquivos em UTF-8 e preserve os acentos. Evite alterações em massa por substituição de texto sem conferir o resultado.
- Centralize regras e valores compartilhados em `src/shared`; não replique números de combate no cliente, no servidor e na ajuda.
- Trate todas as mensagens da rede como dados não confiáveis. Valide tipos antes de converter valores ou consultar propriedades; reutilize `isCommand` e `roomCode`.
- Não envie objetos completos de jogadores nos eventos de combate. Preserve a filtragem de jogadores invisíveis e a separação entre estatísticas públicas e posições ocultas.
- Ao sair, desconectar ou iniciar outra partida, reutilize a limpeza centralizada de estado e cena. Libere geometrias, materiais, esqueletos e efeitos pertencentes à instância sem destruir recursos compartilhados do cache.
- Mantenha a interface mobile compacta. Na horizontal, direcional à esquerda e habilidades/disparo à direita, respeitando as áreas seguras da tela.
- Preserve o comportamento do link público de abrir na mesma aba e o fallback de cópia para HTTP na rede local.
- Atualize o `README.md` quando mudar comandos, configuração, controles ou fluxo de preparação de assets.

## Regras de jogo a preservar

Altere estas regras somente quando fizer parte do pedido. Confira os parâmetros atuais em `src/shared/config.ts`.

- A simulação roda a 30 Hz, com snapshots a 15 Hz e velocidade global de 1,25×. Durações são expressas em tempo de simulação.
- Cinco capturas vencem. Kills e mortes são contabilizadas por jogador; o placar abre com Tab. Kills não substituem capturas.
- Jogadores não podem se sobrepor. Bots precisam contornar aliados parados sem atravessá-los.
- O escudo coletável tem quatro barreiras e não expira por tempo. O escudo da habilidade Q é independente e dura três segundos.
- Blink tem alcance de nove unidades e respeita obstáculos e jogadores. Stun usa mira e seleção de alvo dentro de seis unidades.
- Lança-granadas: alcance inicial de seis unidades, explosão com 60% do dano-base e três fragmentos com alcance de três unidades e 30% do dano-base cada.
- Lança-chamas: cone de 30 graus, alcance de nove unidades e efeito visual de fumaça laranja.
- Habilidades não devem descartar armas ou itens coletados. Preserve a regra de invisibilidade para ações ofensivas e não ofensivas.
- O Complexo Industrial tem 20 obstáculos. Ao alterar mapas, mantenha a simetria, os acessos às bases e a correspondência entre cenário, colisão, navegação, projéteis e minimapa.
- Não reintroduza o bastão padrão ao lado dos avatares sem uma solicitação específica.

## Inclusão de avatares e robôs

1. Confira o nome real do GLB em `assets/` e inspecione malhas, proporções, texturas e animações. Preserve o original. Resolva ambiguidades entre arquivos antes de escolher a fonte.
2. Gere a versão de jogo em `public/assets/avatars/<id>.glb` e a miniatura em `<id>.png`. Renderize a miniatura a partir do modelo real.
3. Cadastre o ID e o nome em `src/shared/avatars.ts`. Não crie listas paralelas de avatares no cliente ou servidor.
4. Os robôs devem ter clips `idle`, `walk` e `run`, com animações independentes por jogador. Reutilize `instantiateAvatar`, que clona o esqueleto e os materiais corretamente.
5. O pipeline atual usa cerca de 32 mil triângulos, texturas de até 1024 px e esqueletos de 16 ossos. Mantenha os robôs abaixo do limite de 4 MiB verificado pelos testes, salvo mudança deliberada de requisito.
6. Confira miniatura e poses de caminhada/corrida, incluindo mãos, pés, enquadramento e possíveis peças soltas. Faça uma limpeza específica quando necessária; não aplique cortes de um modelo indiscriminadamente aos demais.
7. Valide catálogo, carregamento do GLB, clips, animação independente, respawn e seleção no multiplayer. Preserve a distinção entre assets fornecidos pelo usuário e os cobertos pelas licenças Kenney.

Exemplo no ambiente Windows com Blender 4.5:

```powershell
& 'C:\Program Files\Blender Foundation\Blender 4.5\blender.exe' --background --python scripts/prepare_robot.py -- --source ROBO_GREEN.glb --avatar-id robot-green
```

O amarelo requer `--trim-side-artifacts 0.4` para remover duas peças laterais. Os intermediários ficam em `.runtime/<avatar-id>/`. Confirme o caminho do Blender na máquina antes de executar.

## Segurança e ngrok

- Credenciais pertencem ao servidor. Nunca imprima, publique, comite ou envie ao cliente o conteúdo de `.env`, tokens ou chaves da conta.
- `.env.example` contém apenas placeholders. `.env` e `.runtime/` devem permanecer ignorados pelo Git e fora da pasta pública.
- O jogador comum não informa tokens. Preserve a descoberta/reutilização da credencial e a geração automática do authtoken quando houver uma API key configurada pelo administrador.
- Mantenha a validação de gerenciamento em `/api/online`: acesso direto do próprio computador servidor, verificação de Host/Origin e rejeição de cabeçalhos de proxy. Não libere esses controles aos visitantes do túnel.
- Não registre IPs locais, PIDs ou URLs temporárias como configuração permanente. Consulte o endereço atual no servidor.
- Não amplie regras de firewall nem exponha outros serviços como efeito colateral de uma alteração do jogo.

## Verificação e publicação

- Para alterações de execução, rode os testes relacionados e o build. Acrescente regressões para bugs reais; não use testes que apenas repitam a implementação.
- Mudanças em combate, mapas ou colisões exigem os testes dessas regras; amplie para `npm test` quando afetar a simulação compartilhada. Preserve sementes reproduzíveis nas partidas autônomas.
- Mudanças de avatares exigem `tests/avatars.test.ts` e `tests/network.test.ts`. Mudanças no acesso online exigem os testes de ngrok e de credenciais.
- Em alterações apenas de documentação, confira conteúdo, caminhos e `git diff --check`; não faça build ou reinicie o jogo sem necessidade.
- Antes de um deploy autorizado, identifique o processo exato do projeto e a porta em uso. Não encerre todos os processos Node da máquina.
- Avise antes de reiniciar: as salas vivem em memória, as partidas são encerradas e o link ngrok pode mudar. Respeite autorizações já concedidas na conversa.
- Ao iniciar um processo em segundo plano no Windows, use `Start-Process` com diretório de trabalho explícito e `-WindowStyle Hidden`.
- Se o acesso online estava ativo e o deploy inclui mantê-lo, reabra o túnel após o reinício e confirme o novo endereço. Não gere novas credenciais quando a existente puder ser reutilizada.
- Verifique `/health`, a versão dos arquivos servidos e, quando aplicável, a conexão Socket.IO e os assets pelo endereço público. Não anuncie publicação ou funcionalidade sem confirmar o resultado.
- Informe ao usuário o que mudou, as verificações realizadas e qualquer limitação relevante. Diferencie testes automatizados, renders de assets e testes reais em navegador ou dispositivo.
