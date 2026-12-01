import {EFFECTS,ITEMS,SKILLS,WEAPONS,type Item} from '../shared/config';
import {WEAPON_MODELS} from './pickups';
import {icon} from './html';

export function renderHelp(){
 const descriptions:Record<Item,string>={
  boots:`Velocidade ×2 · ${EFFECTS.bootsDuration} s`,mana:'+50 de mana',health:'+100 de vida',
  invisible:`Invisível · ${EFFECTS.invisibleDuration} s`,armor:`Até ${EFFECTS.armorHits} impactos; não expira por tempo`,
  bazooka:`Teleguiada · alcance ${WEAPONS.bazooka.range} · ${WEAPONS.bazooka.ammo} tiros`,
  grenade:`Alcance ${WEAPONS.grenade.range} · ${WEAPONS.grenade.initialDamageFactor*100}% + 3×${WEAPONS.grenade.fragmentDamageFactor*100}%`,
  flame:`Cone 30° · alcance ${WEAPONS.flame.range} · ${WEAPONS.flame.ammo*WEAPONS.flame.cd} s de fogo`,
  shotgun:`Dispersão · ${WEAPONS.shotgun.ammo} tiros`
 };
 return `<div id="help" class="modal-layer hidden"><div class="help-card"><button id="closeHelp" class="icon-btn close" aria-label="Fechar">${icon('x-lg')}</button><div class="eyebrow">MANUAL DA ARENA</div><h2>Conheça seu arsenal</h2><p>Botão direito: mover / perseguir · Clique esquerdo: selecionar inimigo<br>Q / W / E / R: habilidades · R ativa a mira; clique ou toque em um inimigo até ${SKILLS.stun.range} unidades para atordoar<br>W ativa Blink: selecione um destino até ${SKILLS.blink.range} unidades<br>A: corpo a corpo · Espaço: disparar · S: parar · Tab: placar<br>Role o mouse para ajustar o zoom. Esc fecha este painel ou cancela a mira.</p><p>Leve a bandeira inimiga até sua base, com sua bandeira presente. Eliminações não dão pontos. O escudo coletável bloqueia até ${EFFECTS.armorHits} impactos e só acaba quando todas as barreiras são consumidas; o escudo Q bloqueia dano e stun por ${SKILLS.shield.duration} s.</p><p class="touch-hint">No celular, toque no campo para mover e nos inimigos para persegui-los. Na horizontal, mantenha os botões direcionais pressionados para mover e solte para parar. Use dois dedos para ajustar o zoom.</p><div class="item-grid">${Object.entries(ITEMS).map(([key,item])=>`<div>${Object.hasOwn(WEAPON_MODELS,key)?`<img class="item-preview" src="/assets/weapons/${WEAPON_MODELS[key as keyof typeof WEAPON_MODELS]}.png" alt="">`:icon(item.icon)}<strong>${item.label}</strong><small>${descriptions[key as Item]}</small></div>`).join('')}</div></div></div>`;
}
