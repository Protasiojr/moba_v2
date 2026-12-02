# Memória do projeto — RIFT Capture Arena

Atualizado em: **2026-12-02**.

Este arquivo registra o contexto acumulado, as decisões do usuário e os cuidados descobertos durante o desenvolvimento. `AGENTS.md` contém as instruções de trabalho; `README.md` documenta execução e uso. Os arquivos de `src/` são a referência para o comportamento atual. Atualize esta memória quando uma decisão relevante mudar.

## Estado da aplicação

- Jogo 3D isométrico de captura de bandeira, com partidas 1×1 ou 2×2, jogadores humanos e bots.
- Stack: TypeScript, Three.js, Vite, Express e Socket.IO. O servidor é autoritativo; o cliente renderiza a simulação recebida.
- Interface em português do Brasil, controles para computador e dispositivos móveis, WebGPU e fallback WebGL2.
- A porta definida pelo usuário é **7755**, com acesso pela rede local. Em desenvolvimento, Vite usa essa porta e encaminha as requisições ao backend em `3001`.
- O ritmo global é 1,25×, com simulação a 30 Hz e snapshots a 15 Hz. Durações são medidas em tempo de simulação.
- Cinco capturas vencem a partida. Kills e mortes são estatísticas individuais e não substituem pontos de captura.

## Decisões de interface e controles

- O usuário priorizou a visualização do campo no mobile: HUD compacto, com habilidades e disparo reduzidos, e painéis informativos recolhidos durante a partida.
- Em paisagem, o direcional touch fica à esquerda e habilidades/ataque à direita. Há quatro direções e um botão de parada; a orientação acompanha a câmera de cada equipe.
- Os controles devem parar quando o toque é solto, a janela perde foco, a página fica oculta ou o jogador morre. A revisão corrigiu casos de movimento residual.
- As barras sobre os avatares usam vida verde, mana azul e escudo cinza segmentado. Houve uma correção anterior porque as barras ficaram pretas.
- Tab abre/fecha o modal de estatísticas, com placar das equipes, kills e mortes. As estatísticas incluem jogadores ocultos sem divulgar suas posições.
- O bastão padrão ao lado dos avatares foi removido a pedido do usuário. Armas coletadas continuam tendo representação visual própria.
- O link do servidor público deve abrir **na mesma aba**. A cópia de links e códigos tem fallback para o acesso HTTP na rede local.

## Mecânicas ajustadas

| Recurso | Decisão implementada |
| --- | --- |
| Lança-granadas | Projétil inicial percorre 6 unidades e explode com 60% do dano-base; gera 3 fragmentos, cada um com alcance de 3 unidades e 30% do dano-base. |
| Lança-chamas | Cone de 30 graus e alcance de 9 unidades; efeito de fumaça laranja para representar as chamas. Obstáculos bloqueiam o dano. |
| Stun | Ativa uma mira; o jogador seleciona um inimigo dentro de 6 unidades para atordoá-lo. |
| Blink | Mira de destino com alcance de 9 unidades; respeita obstáculos e outros jogadores. |
| Escudo coletável | Quatro barreiras; não expira por tempo, termina quando todas são consumidas. |
| Escudo Q | Proteção separada do coletável, com duração de 3 segundos. |
| Colisão | Jogadores não podem se sobrepor; bots precisam contornar aliados que bloqueiem o caminho. |
| Itens e habilidades | Usar uma habilidade não deve cancelar o equipamento coletado nem interromper indevidamente o caminho até um item. |

Valores e fórmulas estão centralizados em `src/shared/config.ts`. Mudanças anteriores em alcance e dano substituíram requisitos mais antigos; não restaure os valores antigos a partir de mensagens históricas.

## Mapas

- Mapas disponíveis: **Complexo Industrial** (`factory`) e **Estação Orbital** (`space`).
- O Industrial recebeu maior variedade de caixas, esteiras, engrenagens e depósitos do kit existente. Depois da expansão, o usuário pediu redução para **20 obstáculos**.
- Os layouts mantêm posições espelhadas e rotas para as bases. A geometria visual usa as mesmas áreas de colisão compartilhadas pelo servidor e pelo minimapa.
- A posição de itens é sorteada em áreas acessíveis, afastada das bases e de outros itens; os reaparecimentos também consideram jogadores vivos.

## Avatares e assets de robôs

O catálogo atual tem **30 avatares**: 24 animais Kenney Cube Pets e os seis robôs abaixo. O catálogo válido está em `src/shared/avatars.ts`; a escolha acompanha lobby, partida, respawn e revanche.

| Avatar | ID | Arquivo original em `assets/` |
| --- | --- | --- |
| Robô V1 | `robot-v1` | `ROBO_V1.glb` |
| Robô Azul V2 | `robot-blue-v2` | `ROBO_BLUE_V2.glb` |
| Robô Preto | `robot-black` | `ROBO_BLACK.glb` |
| Robô Vermelho | `robot-red` | `ROBO_RED.glb` |
| Robô Amarelo | `robot-yellow` | `ROBO_YELLOW.glb` |
| Robô Verde | `robot-green` | `ROBO_GREEN.glb` |

- O pedido do verde citava `ROBO_GREEN_V2.glb`, mas o arquivo encontrado e utilizado foi `ROBO_GREEN.glb`. Não existe uma variante V2 confirmada no catálogo atual.
- Os originais tinham aproximadamente 43–54 MB, uma malha única e nenhuma animação. Eles foram preservados; a aplicação usa versões preparadas de aproximadamente 2,5–2,6 MB.
- O pipeline `scripts/prepare_robot.py`, executado com Blender 4.5, reduz para cerca de 32 mil triângulos, limita texturas a 1024 px e cria esqueletos de 16 ossos.
- Cada robô possui os clips `idle`, `walk` e `run`. A corrida é usada com o efeito de velocidade.
- Os arquivos finais seguem `public/assets/avatars/<id>.glb` e `<id>.png`. As miniaturas foram renderizadas do modelo real na pose de repouso.
- O amarelo tinha duas peças soltas externas às mãos. Elas foram removidas na versão de jogo usando `--trim-side-artifacts 0.4`; esse corte é específico para esse modelo.
- Intermediários e renders de inspeção ficam em `.runtime/<avatar-id>/`, fora do Git.
- A implementação usa `instantiateAvatar` e clonagem de esqueletos para evitar que a animação de um jogador altere a de outro. Materiais e esqueletos são independentes; geometrias/texturas do cache têm propriedade compartilhada.
- A licença Kenney dos animais não deve ser atribuída automaticamente aos robôs fornecidos pelo usuário.

## Acesso online e ngrok

- O usuário pediu um botão para disponibilizar o jogo na internet. O fluxo atual usa **Criar servidor online**, no topo do formulário inicial, e um modal com status, link, cópia e encerramento.
- Uma versão anterior escondia o botão quando o jogo era aberto pelo IP local. Isso foi corrigido: o botão aparece na interface, mas o gerenciamento é autorizado apenas no próprio computador servidor.
- Jogadores comuns não precisam conhecer ngrok, criar conta ou informar token.
- A credencial da conta é configurada uma vez pelo administrador. O servidor pode reutilizar um authtoken existente ou gerar um automaticamente com `NGROK_API_KEY`.
- Ordem de busca: authtoken do ambiente, token salvo em `.runtime/ngrok-auth.json`, configuração local do ngrok; uma API key disponível permite gerar o token quando necessário.
- Houve um caso em que a chave foi preenchida em `.env.example`, e o servidor não a carregou. A configuração foi transferida para `.env`, e o modelo foi limpo. Nunca coloque credenciais reais no arquivo de exemplo.
- A API de gerenciamento é `/api/online`. Host, Origin, endereço de origem e cabeçalhos de proxy são verificados para impedir administração pelo túnel público.
- A criação do túnel e a conexão Socket.IO já foram confirmadas por endereços públicos reais. Isso é um registro histórico, não uma garantia de que o processo ainda está ativo.
- Links ngrok são temporários e podem mudar após reinício. Consulte o estado atual; não guarde URLs públicas temporárias, IPs da máquina, PIDs ou credenciais nesta memória.
- Ngrok fornece acesso por link e código de sala; não implementa busca automática de partidas.

## Correções importantes da revisão técnica

- Entradas de rede malformadas podiam causar exceções ao converter códigos de sala ou consultar habilidades. A validação passou a exigir tipos adequados antes de operar sobre os valores.
- Reentrar na própria sala podia remover a sala do registro ou duplicar o jogador. O fluxo passou a reconhecer a sala atual.
- Eventos de combate copiavam o jogador inteiro. Agora levam apenas coordenadas e os dados próprios do evento, evitando envio de inventário, mana e caminhos internos.
- Estado, alvos, efeitos e objetos 3D antigos podiam sobreviver à saída/desconexão. A limpeza foi centralizada em `resetClientMatch` e `Arena.resetMatch`.
- Projéteis podiam viajar além da duração restante em um tick longo. O tempo de deslocamento passou a ser limitado à vida restante.
- Uma regra antiga fazia os fragmentos da granada percorrerem o mesmo alcance da carga inicial. Eles passaram a respeitar as 3 unidades definidas para fragmentos.
- Bots podiam ficar presos atrás de aliados. Foi incluído desvio lateral, preservando a separação entre jogadores.
- Alguns seletores mobile procuravam placar e avisos dentro do HUD, embora esses elementos fossem irmãos dele. Os seletores foram corrigidos.
- Textos de ajuda, ícones/escape HTML e cópia de texto foram centralizados para reduzir duplicações e informações desatualizadas.
- A recuperação do ngrok foi ajustada para permitir nova tentativa após falha e impedir que callbacks de um túnel antigo alterem o estado do novo.

## Validação e continuidade

- Na revisão técnica ampla, a execução final registrada passou em **67 testes**, após reproduzir e corrigir o bloqueio de bots. Esse número pertence àquele momento, antes das inclusões seguintes de avatares.
- Na última inclusão de avatar, a validação direcionada passou em **10 testes** de avatares/multiplayer, e o build foi concluído. Modelos e miniaturas também responderam pelo acesso público, e o novo avatar foi aceito em uma sala.
- Os renders de repouso, caminhada e corrida foram inspecionados. Testes em Node validam GLB, esqueleto e animações; não equivalem a uma sessão visual em um celular real.
- A auditoria de dependências feita durante a revisão não encontrou vulnerabilidades conhecidas. Reavalie após mudanças nas dependências; não trate o resultado histórico como permanente.
- O build pode emitir aviso de chunk acima de 500 kB por causa do bundle 3D. Nas verificações registradas, isso foi um aviso, sem impedir a geração.
- `tests/avatars.test.ts` encontra automaticamente IDs `robot-*` e verifica animações independentes, recursos e o limite de tamanho. `tests/network.test.ts` verifica seleção no protocolo multiplayer.
- Não há banco de dados, recuperação de sessão, ranking nem matchmaking automático. Salas e partidas vivem em memória; reiniciar encerra as partidas, e desconectar substitui o jogador por bot.
- A criação de `AGENTS.md` e desta memória é uma alteração de documentação. Ela não implica novo build, deploy, reinício ou nova verificação do servidor em execução.

## Como manter esta memória

- Registre decisões aprovadas e fatos confirmados; identifique claramente hipóteses ou limitações.
- Ao mudar uma regra, atualize o resumo vigente em vez de acumular versões contraditórias.
- Mantenha dados voláteis e segredos fora deste arquivo. Registre onde consultar o estado, não uma cópia de credenciais ou URLs temporárias.
- Prefira referências aos arquivos existentes. Não transforme esta memória em uma segunda implementação das regras ou em uma lista de tarefas que o usuário não solicitou.
