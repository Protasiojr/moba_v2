# RIFT — Capture Arena

Jogo 3D isométrico com captura de bandeira, partidas 1×1 / 2×2, humanos e até três bots. Interface em português, áudio procedural e servidor autoritativo.

O ritmo global é 1,25×: movimento, projéteis, regeneração, efeitos e recargas avançam 25% mais rápido. Os tempos descritos abaixo são segundos da simulação; por exemplo, uma recarga de 5 s leva 4 s reais. O multiplicador fica em `C.gameSpeed` na configuração compartilhada.

## Executar

Requer Node.js 22.12+ e npm.

```powershell
npm install
npm run dev
```

Abra http://localhost:7755. Crie uma sala, adicione bots às vagas vazias e clique em **Iniciar partida**. Para humanos, compartilhe o código da sala e o endereço do servidor. Cada jogador abre uma aba ou navegador separado.

Produção local:

```powershell
npm run build
npm start
```

Abra http://localhost:7755. O servidor escuta em todas as interfaces de rede; em outro dispositivo conectado à mesma rede, abra `http://IP-DO-COMPUTADOR:7755` (por exemplo, consulte o IPv4 com `ipconfig`). No Windows, libere a porta TCP 7755 apenas para a sub-rede local com PowerShell como administrador:

```powershell
New-NetFirewallRule -DisplayName 'RIFT Capture Arena TCP 7755 LAN' -Direction Inbound -Action Allow -Protocol TCP -LocalPort 7755 -RemoteAddress LocalSubnet -Profile Any
```

`PORT` altera a porta do servidor.

## Acesso online com ngrok

No menu inicial, clique em **Criar servidor online**, acima do campo do nome do jogador. O jogo prepara o acesso automaticamente e exibe o link para compartilhar com o código da sala. Não há campo de token nem exigência de conta para os jogadores. O gerenciamento é feito no computador servidor por **http://localhost:7755** ou pelo IP local desse computador.

O administrador precisa vincular a conta ngrok uma única vez: copie `.env.example` para `.env` e preencha `NGROK_API_KEY` com uma chave da conta que permita criar credenciais. Reinicie o game. Ao criar o primeiro servidor online, a aplicação usa `POST https://api.ngrok.com/credentials` para gerar o authtoken e o salva em `.runtime/ngrok-auth.json`, fora do Git e da pasta pública. As criações seguintes e os reinícios reutilizam esse token. Nenhuma chave é enviada ao navegador.

Também é possível usar `NGROK_AUTHTOKEN` no `.env` ou aproveitar um authtoken já instalado no `ngrok.yml` do computador (formatos v2 e v3). A prioridade é: authtoken do ambiente, token salvo, configuração local; na falta de authtoken, uma API key do ambiente ou do `ngrok.yml` permite gerá-lo. `NGROK_DOMAIN` permite usar um domínio reservado e restringe a credencial gerada a ele. Sem credencial da conta, o jogo informa que o responsável precisa ativar o acesso; o ngrok não permite gerar um token válido anonimamente.

**Encerrar acesso online** fecha o túnel e desconecta os visitantes externos; a rede local continua disponível. O computador e o game precisam permanecer ligados. O gerenciamento só aceita acesso direto do próprio computador servidor, sem cabeçalhos de proxy. O botão também aparece em outros dispositivos e orienta a configuração pelo computador servidor. Visitantes do endereço público não recebem acesso a esses controles. O ngrok disponibiliza o endereço público; os jogadores entram usando o link e o código da sala, sem busca automática de partidas. Os limites de tráfego e conexões dependem da conta ngrok.

Em desenvolvimento, o túnel aponta para o Vite na porta 7755, incluindo o proxy Socket.IO; em produção, aponta para o servidor do jogo.

WebGPU é prioritário; sem suporte ou contexto seguro, Three.js usa WebGL2. `?webgl=1` força o fallback para comparação. A tela informa o backend. Nenhum dos dois disponível exige habilitar aceleração gráfica ou usar navegador compatível. Bootstrap, ícones e fontes usam CDN e precisam de internet; a lógica e o áudio são locais.

## Jogar

Antes de criar ou entrar em uma sala, escolha um dos 30 personagens: 24 animais do Kenney Cube Pets, o **Robô V1**, o **Robô Azul V2**, o **Robô Preto**, o **Robô Vermelho**, o **Robô Amarelo** e o **Robô Verde**. O botão **Escolher** no menu permite rever a escolha antes de entrar na sala. O avatar aparece no lobby, no HUD e como personagem 3D, com animações de descanso, caminhada e corrida. A escolha acompanha o jogador ao renascer e na revanche; os bots recebem avatares automaticamente. Modelos e miniaturas ficam em `public/assets/avatars/`; a licença Kenney nessa pasta se refere aos animais do Cube Pets.

Os robôs foram preparados a partir dos arquivos `ROBO_V1.glb`, `ROBO_BLUE_V2.glb`, `ROBO_BLACK.glb`, `ROBO_RED.glb`, `ROBO_YELLOW.glb` e `ROBO_GREEN.glb` da pasta `assets/`, fornecidos pelo usuário. As versões do jogo têm cerca de 2,5 a 2,6 MB, 32 mil triângulos, texturas de até 1024 px e esqueletos de 16 ossos com clips `idle`, `walk` e `run`. A corrida é usada com o efeito de velocidade. Os esqueletos e materiais são independentes para cada jogador. Cada modelo tem uma miniatura PNG renderizada a partir da versão animada. Na versão amarela foram removidas as duas peças soltas externas às mãos.

Para reproduzir usando Blender 4.5: `blender --background --python scripts/prepare_robot.py`. Para outras cores, use os argumentos `-- --source NOME.glb --avatar-id robot-cor`, com os IDs `robot-blue-v2`, `robot-black`, `robot-red`, `robot-yellow` e `robot-green`. No amarelo, inclua `--trim-side-artifacts 0.4` para remover as peças laterais. Os originais são preservados; arquivos intermediários ficam em `.runtime/<avatar-id>/`.

As quatro armas usam modelos do Kenney Blaster Kit no chão e na mão do personagem. O nome flutuante e a imagem no HUD identificam a arma coletada: Bazuca, Lança-granadas, Lança-chamas ou Escopeta. Os modelos, previews e licença ficam em `public/assets/weapons/`.

O Lança-granadas percorre 6 unidades e detona causando 60% do dano-base. A explosão se divide em três fragmentos; cada um percorre mais 3 unidades e detona causando 30% do dano-base.

O Lança-chamas exibe a chama e atinge inimigos a até 9 unidades dentro de um cone com abertura total de 30° (±15° da direção da mira).

Os outros coletáveis têm símbolos próprios: **Vida** é um + verde, **Mana** é uma esfera azul, **Escudo** é um escudo cinza (bloqueia quatro impactos) e **Velocidade** é uma bota vermelha. Invisibilidade mantém um símbolo de olho violeta.

Ao criar uma sala, o anfitrião escolhe **Complexo industrial** (Factory Kit) ou **Estação orbital** (Modular Space Kit) pelos cartões com miniaturas. O cenário ao fundo acompanha a seleção. Quem entra pelo código usa o mapa escolhido pela sala; a revanche mantém essa escolha.

Os mapas têm obstáculos e rotas próprios, usados também por bots, colisões, projéteis e minimapa. Os modelos GLB e suas texturas são servidos localmente em `public/assets/maps/`; as licenças Kenney acompanham cada kit. Se um modelo falhar ao carregar, um obstáculo simples mantém a área de colisão visível e a partida continua.

| Controle | Ação |
| --- | --- |
| Botão direito / toque no campo | Mover / perseguir inimigo |
| Clique esquerdo / toque em inimigo | Selecionar inimigo |
| Q | Escudo: 3 s, recarga 7 s, mana 20 |
| W | Blink: até 9 unidades, recarga 5 s, mana 35 |
| E | Adaga: dano 35, recarga 7 s, mana 50 |
| R | Ativa a mira; clique/toque em um inimigo a até 6 unidades para atordoar por 3 s (recarga 7 s, mana 50). R, Esc ou botão direito cancela. |
| A | Corpo a corpo: dano 20, recarga 1 s |
| Espaço | Disparar arma equipada |
| S | Parar |
| Tab | Abrir ou fechar o placar com kills e mortes de todos os jogadores |
| Roda do mouse / pinça | Zoom |

No computador, habilidades direcionais usam a posição do mouse; ataque e stun usam o inimigo selecionado ou sob o cursor. Em celulares, toque no campo para mover e em um inimigo para persegui-lo; toque nas habilidades e no disparo do HUD. Na horizontal, mantenha o direcional pressionado para mover e solte para parar; ele fica à esquerda, com as habilidades e o disparo à direita. Toque em Blink e depois no destino para saltar. Use dois dedos para ajustar o zoom. O áudio inicia após interação e tem volume/mudo.

Leve a bandeira inimiga à sua base com sua bandeira presente. Cinco capturas vencem; kills não pontuam. Morrer derruba a bandeira, renasce após 5 s e perde equipamento. Bandeira caída retorna por toque aliado ou após 15 s.

Botas dobram velocidade por 10 s; mana restaura 50; vida restaura 100; invisibilidade dura 8 s e acaba ao agir ofensivamente ou receber dano; colete bloqueia quatro impactos. Escudo bloqueia dano e stun antes do colete. Um projétil ou pulso de chamas consome um segmento. Armas substituem a anterior; possuem munição finita. Itens reaparecem em 15 s e armas em 20 s. Sem fogo amigo ou dano próprio.

## Organização e validação

- `src/client`: arena Three.js, controles, HUD, áudio e rede.
- `src/server`: salas Socket.IO, simulação a 30 Hz e bots com A*.
- `src/shared`: tipos e configuração; snapshots a 15 Hz, interpolados pelo cliente.
- `public/assets`: modelos, texturas, miniaturas e licenças dos avatares, mapas e armas. O áudio é procedural.
- `tests`: regras de combate/captura, navegação, partida autônoma e integração com quatro clientes.

```powershell
npm test
npm run build
```

Salas vivem na memória. Desconexão durante partida substitui jogador por bot; não há recuperação de sessão. O anfitrião é transferido ao próximo humano; salas sem humanos são removidas. Revanche retorna ao lobby. O jogo aceita mouse e teclado ou controles por toque em celulares; não há contas, ranking ou persistência.

A bazuca dispara um projétil teleguiado contra o inimigo vivo e visível mais próximo em até 14 unidades. O projétil acompanha o alvo em movimento; se perder o alvo, procura outro dentro do alcance restante. Sem alvo, segue a mira. Obstáculos continuam bloqueando o tiro, que causa explosão sem fogo amigo.

Blink: pressione W ou clique na habilidade para mostrar o circulo de alcance (raio 9). Clique esquerdo confirma o destino; Esc, botao direito ou W novamente cancela. Obstaculos continuam limitando o salto.

Itens e armas sao sorteados pelo servidor em locais acessiveis por todo o mapa. Ao reaparecerem, recebem uma nova posicao, afastada de outros itens, jogadores e bases.
