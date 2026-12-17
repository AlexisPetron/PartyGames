import { teams, kits, sizes } from '../shared/football'
import type { Mode } from '../shared/types'
import { button, icon, avatar, escapeText } from './ui'
import { modes, capacity, colors, hats, roles, options } from '../shared/types'
import type { State, Settings, Participant } from '../shared/types'
import { profile, prefs } from './preferences'

const meta = `<div class="meta"><span>${icon('UsersRound', 18)} 3 – 12 joueurs</span><span>${icon('Clock3', 18)} 3 – 6 min</span></div>`
export const gameTitle = {
  hotel: 'Hôtel Mystère',
  football: 'Foot Fantôme',
  golf: 'Golf Lunaire',
  bac: 'Petit Bac',
  sketch: 'Croquis Magique',
}
const modesInfo: Record<
  Mode,
  { category: string; min: number; duration: string; opts: (keyof Settings)[]; description: string }
> = {
  hotel: {
    category: 'Déduction sociale · 3D',
    min: 3,
    duration: '3 – 6 min',
    opts: ['minutes', 'rounds', 'shadows', 'clues', 'speed'],
    description: '',
  },
  football: {
    category: 'Football · 2D',
    min: 2,
    duration: '3 – 6 min',
    opts: ['minutes'],
    description:
      'Choisis ton équipe en cliquant sur sa couleur. Les Menthe attaquent à droite et les Framboise à gauche.',
  },
  sketch: {
    category: 'Dessin et devinettes',
    min: 2,
    duration: '1 – 2 min / tour',
    opts: ['rounds', 'seconds'],
    description:
      'Une manche donne un tour de dessin à chaque joueur. Plus vite tu devines, plus tu gagnes de points.',
  },
  bac: {
    category: 'Jeu de mots',
    min: 2,
    duration: '2 – 15 min',
    opts: ['rounds', 'seconds'],
    description: 'Une lettre, huit catégories. Comparez vos réponses et votez à chaque manche.',
  },
  golf: {
    category: 'Mini-golf · 2D',
    min: 2,
    duration: '3 – 5 min',
    opts: ['limit', 'contacts'],
    description:
      'Trois parcours à jouer en simultané. Active les collisions pour que les balles puissent se pousser.',
  },
}
export function library(selected: Mode, choose: boolean) {
  return `<h2>Les jeux</h2><p>${choose ? 'Sélectionne un jeu pour ton salon.' : 'L’hôte choisit le jeu. Clique sur une affiche pour lire ses règles.'}</p>
 <div class="catalog">${modes.map((m) => `<button data-game="${m}" class="${selected === m ? 'current' : ''}"><img width="80" height="70" alt="" src="./${m}.png"><span><b>${gameTitle[m]}</b>${modesInfo[m].min} – 12 joueurs · ${modesInfo[m].category}</span>${icon(selected === m ? 'Check' : 'ChevronRight')}</button>`).join('')}</div>`
}
const carousel = `<div class="carousel">${button('previousGame', 'ChevronLeft', 'Jeu précédent')}${button('nextGame', 'ChevronRight', 'Jeu suivant')}</div>`
const metadata = (mode: Mode) =>
  meta.replace('3 – 12', modesInfo[mode].min + ' – 12').replace('3 – 6 min', modesInfo[mode].duration)
export function home(code: string, mode: Mode) {
  const [title, subtitle] = gameTitle[mode].split(' ')
  return `<div class="home enter">
 <article class="feature">
 <img src="./${mode}.png" class="poster" fetchpriority="high" alt="${gameTitle[mode]}">
 <div class="featured">${icon('Star', 16)} ${mode === 'hotel' ? 'À la une' : 'Jeu ' + (mode === 'football' ? '02' : mode === 'golf' ? '03' : mode === 'bac' ? '04' : '05')}</div>${carousel}
 <div class="featureText">
 <div class="type">${modesInfo[mode].category}</div>
 <h1>${title} <em>${subtitle}</em></h1>
 <div class="featureRow">${metadata(mode)}<button class="rules" data-do="rules">${icon('BookOpen', 18)} Règles</button></div>
 </div>
 </article>
 <section class="panel connect">
 <h2>${code.length === 6 ? 'Tu es invité !' : 'À toi de jouer !'}</h2>
 <div class="picker">
 ${button('prev', 'ChevronLeft', 'Couleur précédente')}
 <button class="portrait" data-do="avatar" title="Personnaliser mon fantôme" aria-label="Personnaliser mon fantôme">
 <span id="avatar">${avatar(profile, 112)}</span><span class="pencil">${icon('Pencil', 16)}</span></button>
 ${button('next', 'ChevronRight', 'Couleur suivante')}
 </div>
 <label for="name">Ton pseudo</label>
 <div class="input">${icon('UserRound')}<input id="name" maxlength="16" placeholder="Entre ton pseudo" autocomplete="nickname" value="${escapeText(profile.name)}">${button('dice', 'Dices', 'Pseudo aléatoire')}</div>
 <button data-do="create" class="cta large">${icon('CirclePlus', 23)} Créer un salon</button>
 <div class="divider">ou</div>
 <div class="join"><div class="input">${icon('KeyRound', 19)}<input id="code" placeholder="Code salon" aria-label="Code du salon" autocomplete="off" spellcheck="false" maxlength="6" value="${escapeText(code)}"></div>
 <button data-do="join" class="cta purple">Rejoindre ${icon('ArrowRight')}</button></div>
 </section></div>`
}
const labels: Record<keyof Settings, string> = {
  minutes: 'Durée',
  rounds: 'Manches',
  shadows: 'Meurtriers',
  clues: 'Cristaux',
  speed: 'Vitesse',
  limit: 'Coups par trou',
  contacts: 'Collisions',
  seconds: 'Temps de réponse',
}
const optionText = (key: keyof Settings, v: number) =>
  key === 'seconds'
    ? v + ' s'
    : key === 'contacts'
      ? v
        ? 'Activées'
        : 'Désactivées'
      : key === 'clues'
        ? v
          ? 'Activés'
          : 'Désactivés'
        : key === 'minutes'
          ? v + ' min'
          : key === 'speed'
            ? v === 4
              ? 'Normale'
              : 'Rapide'
            : String(v)

function member(p: Participant, s: State, id: string) {
  const host = p.id === s.host
  return `<div class="person">${avatar(p, 44)}<b style="color:${s.mode === 'football' ? kits[p.side] : 'inherit'}">${escapeText(p.name)}${p.id === id ? ' <small>(toi)</small>' : ''}</b>
 <span class="${host ? 'gold' : p.ready ? 'mint' : ''}">${!p.online ? 'Hors ligne' : host ? icon('Crown', 16) + ' Hôte' : p.ready ? icon('Check', 16) + ' Prêt' : 'En attente'}</span>
 ${!host && id === s.host ? `<div data-target="${p.id}">${button('transfer', 'Crown', 'Nommer hôte', 'flat')}${button('kick', 'UserRoundMinus', 'Exclure', 'flat')}</div>` : ''}</div>`
}
export function lobby(s: State, id: string) {
  const host = s.host === id,
    me = s.people.find((p) => p.id === id)!
  const ready = s.people.every((p) => p.online && (p.ready || p.id === s.host))
  const ball = s.mode === 'football'
  const missing = modesInfo[s.mode].min - s.people.length
  const incomplete = ball && s.people.every((p) => p.side === s.people[0].side)
  const club = (side: 0 | 1) =>
    `<button class="rules ${me.side === side ? 'chosen' : ''}" style="color:${kits[side]}" data-do="side${side}">${teams[side]} · ${s.people.filter((p) => p.side === side).length}</button>`
  return `<div class="lobby">
 <div class="panel roster">
 <div class="row"><h2>Salon privé</h2><button class="link" data-do="leave">${icon('LogOut', 17)} Quitter</button></div>
 <div class="invite"><div><small>Code du salon</small><button class="code" data-do="copy">${s.code} ${icon('Copy')}</button></div>
 <button class="rules" data-do="invite">${icon('Link2')} Copier le lien</button></div>
 <div class="row"><strong>${icon('UsersRound')} Joueurs · ${s.people.length}/${capacity}</strong>
 <button class="link gold" data-do="ranking">${icon('Trophy', 18)} Classement</button></div>
 ${ball ? `<div class="sides">${club(0)}${club(1)}${host ? button('shuffle', 'Dices', 'Équipes aléatoires') : ''}</div>` : ''}<div class="people">${s.people.map((p) => member(p, s, id)).join('')}</div>
 ${missing > 0 ? '<p class="hint">Il manque ' + missing + ' joueur' + (missing > 1 ? 's' : '') + ' pour lancer la partie.</p>' : ''}</div>
 <section class="panel setup">
 <div class="thumbnail ${s.mode}">${host ? carousel + `<button class="switch" data-do="library">${icon('Gamepad2', 17)} Changer de jeu</button>` : ''}<h2>${gameTitle[s.mode]}</h2>${metadata(s.mode)}</div>
 <div class="row"><strong>${icon('SlidersHorizontal')} Partie</strong><button class="link" data-do="rules">${icon('BookOpen', 17)} Règles</button></div>
 ${ball ? `<label class="row">Terrain<select aria-label="Terrain" data-size ${host ? '' : 'disabled'}>${sizes.map((size, i) => `<option value="${i}" ${s.size === i ? 'selected' : ''}>${size}</option>`).join('')}</select></label>` : ''}
 ${modesInfo[s.mode].description ? '<p>' + modesInfo[s.mode].description + '</p>' : ''}
 ${modesInfo[s.mode].opts.map((k) => `<label class="row">${labels[k]}<select aria-label="${labels[k]}" data-option="${k}" ${host ? '' : 'disabled'}>${options[k].map((v) => `<option value="${v}" ${v === s.settings[k] ? 'selected' : ''} ${k === 'shadows' && v === 2 && s.people.length < 7 ? 'disabled' : ''}>${optionText(k, v)}${k === 'shadows' && v === 2 && s.people.length < 7 ? ' (7 joueurs)' : ''}</option>`).join('')}</select></label>`).join('')}
 ${host ? `<button data-do="start" class="cta large" ${missing > 0 || !ready || incomplete ? 'disabled' : ''}>${icon('Play')} ${incomplete ? 'Deux équipes nécessaires' : !ready ? 'En attente des joueurs' : 'Lancer la partie'}</button>` : `<button data-do="ready" class="cta large ${me.ready ? 'purple' : ''}">${icon('Check')} ${me.ready ? 'Prêt · Annuler' : 'Je suis prêt'}</button>`}
 </section></div>`
}
export function ranking(s: State, id: string) {
  return `<h2>Classement</h2><div class="scoreTable"><div class="score head"><span>Joueur</span><span>Parties</span><span>Victoires</span><span>Pts</span></div>${s.people
    .slice()
    .sort((a, b) => b.points - a.points || b.wins - a.wins)
    .map(
      (p, i) =>
        `<div class="score"><span>${i + 1} ${avatar(p, 32)} ${escapeText(p.name)}</span><span>${p.games}</span><span>${p.wins}</span><b class="mint">${p.points}</b></div>`,
    )
    .join('')}</div>
 ${id === s.host && s.phase === 'lobby' ? '<button class="link" data-do="reset">' + icon('RotateCcw', 16) + ' Réinitialiser le classement</button>' : ''}`
}
export function results(s: State, id: string) {
  const r = s.result!
  return `<section class="panel results enter">
 <div class="type">${s.mode !== 'hotel' ? gameTitle[s.mode] : 'Manche ' + s.round + ' / ' + s.settings.rounds}</div>
 <h2>${s.mode !== 'hotel' ? 'Partie terminée !' : r.winner === 'guests' ? 'Les innocents gagnent !' : r.rows.filter((p) => p.role === 'shadow').length === 1 ? 'Le meurtrier gagne !' : 'Les meurtriers gagnent !'}</h2><p>${r.reason}</p>
 ${r.rows
   .sort((a, b) => b.earned - a.earned)
   .map(
     (p) =>
       `<div class="person">${avatar(p, 40)}<b>${escapeText(p.name)}${id === p.id ? ' (toi)' : ''}</b><span>${p.won ? icon('Trophy', 15) : ''}${p.label || roles[p.role]}</span><strong class="mint">+${p.earned} pts</strong></div>`,
   )
   .join('')}
 <p>${s.mode === 'hotel' && s.round < s.settings.rounds && s.people.length >= 3 && s.people.every((p) => p.online) ? 'Prochaine manche' : 'Retour au salon'} dans <b id="count"></b> s</p>
 <div class="row"><button class="link gold" data-do="ranking">${icon('Trophy')} Classement</button>${s.host === id ? '<button class="cta" data-do="return">Retour au salon</button>' : ''}</div>
 </section>`
}
export const sketchRules = `<h2>Croquis Magique</h2>${metadata('sketch')}<p>Chaque joueur dessine une fois par manche. L’artiste a 10 secondes pour choisir l’un des trois mots, sinon le premier est choisi. Fais-le deviner sans écrire de lettres !</p><p>Les autres proposent leurs réponses dans la zone de saisie. Deux lettres se dévoilent progressivement. Le tour finit lorsque tout le monde a trouvé ou que le temps est écoulé.</p><h3>Points par tour</h3><p>Une bonne réponse vaut de 11 à 20 points selon la rapidité. L’artiste gagne 5 points par personne qui devine. Le total est ajouté au classement du salon.</p>`
export const bacRules = `<h2>Petit Bac</h2>${metadata('bac')}<p>Trouve un mot par catégorie qui commence par la lettre imposée. Clique sur « J’ai terminé » pour bloquer ta copie. Les réponses restent secrètes jusqu’à la fin du temps ou jusqu’à ce que tout le monde ait fini.</p><h3>Corrections</h3><p>La coche valide une réponse et la croix la conteste. Un deuxième clic retire ton vote. Les réponses avec plus de contestations que de validations sont refusées. Tu ne peux pas voter pour toi.</p><h3>Points par réponse</h3><p>10 points pour une réponse unique, 5 pour une réponse partagée, 0 si le mot est absent, refusé ou commence par une autre lettre. Les accents et les majuscules ne comptent pas.</p>`
export const golfRules = `<h2>Golf Lunaire</h2>${metadata('golf')}
 <p>Les trois pistes se jouent en même temps que tes amis. Ta balle est cerclée de blanc. Quand elle est à l’arrêt, appuie n’importe où sur le terrain et glisse vers la cible. Plus tu glisses loin, plus le coup est puissant. Relâche pour tirer.</p>
 <p>Ralentis pour entrer dans le trou. Tu as 90 secondes par piste. Si les collisions sont activées, un adversaire peut déplacer ta balle.</p>
 <h3>Classement</h3><p>Un trou manqué vaut la limite de coups plus un. Le plus petit total sur les trois parcours gagne 30 points. Les autres reçoivent 5 points.</p>`
export const footRules = `<h2>Foot Fantôme</h2>${metadata('football')}
 <p>Choisis ton équipe dans le salon. Les Menthe marquent à droite, les Framboise à gauche. Les équipes peuvent être de tailles différentes.</p>
 <h3>Commandes</h3>
 <p>Déplace-toi avec ZQSD, WASD ou les flèches. Approche-toi du ballon pour le pousser. Appuie sur <b>Espace</b> pour tirer dans le sens du déplacement ou utilise le <b>clic gauche</b> pour viser avec la souris. <b>E</b> passe au coéquipier le plus proche.</p>
 <p>Le ballon rebondit sur les bords. Après un but, les équipes retournent au départ. Un départ qui vide une équipe donne la victoire à l’autre.</p>
 <h3>Points par match</h3><p>Victoire +30 · Nul +15 · Défaite +5 · But +3.</p>`
export const rules = `<h2>Hôtel Mystère</h2>${meta}<p>À minuit, chacun reçoit un rôle secret. Les innocents et le détective gagnent en neutralisant tous les meurtriers ou en survivant jusqu’à l’aube.</p>
<div class="rule"><b class="coral">${icon('Ghost')} Meurtrier</b>Élimine les témoins à courte portée avec ton orbe. Cache-le pour passer inaperçu. À partir de 7 joueurs, l’hôte peut choisir deux meurtriers. Ils ne peuvent pas s’éliminer entre eux.</div>
<div class="rule"><b class="gold">${icon('WandSparkles')} Détective</b>Vise le meurtrier avec ton sceptre. Si tu touches un innocent, c’est toi qui disparais et ton sceptre tombe.</div>
<div class="rule"><b class="mint">${icon('Gem')} Innocent</b>Survis, observe et récupère un sceptre au sol ou collecte 3 cristaux pour en obtenir un. Les éliminés deviennent spectateurs.</div>
<h3>Commandes sur ordinateur</h3>
<p>ZQSD ou WASD pour bouger, souris pour regarder, Maj pour courir, Espace pour sauter et C pour s’accroupir derrière un meuble. M ouvre ou ferme le plan. <b>F</b> pour sortir ou cacher ton objet, <b>clic gauche</b> pour l’utiliser et <b>E</b> pour ramasser. Échap libère la souris. Si elle reste libre, glisse avec le bouton droit.</p>
<h3>Points par manche</h3><p>Victoire +30 · Survie +5 · Cristal +2 · Témoin éliminé +5 · Meurtrier neutralisé +12.</p>`
export const help = `<h2>Comment jouer ?</h2>
<h3>1. Choisis ton fantôme</h3><p>Donne-lui un pseudo. Clique sur son portrait pour choisir sa couleur et son accessoire.</p>
<h3>2. Invite tes amis</h3><p>Crée un salon et partage le lien ou le code à six caractères. Si tu as déjà un code, saisis-le et clique sur Rejoindre.</p>
<h3>3. Mène l’enquête</h3><p>Il faut au moins trois joueurs pour Hôtel Mystère et deux pour les autres jeux. Quand les invités se disent prêts, l’hôte peut lancer la partie. Utilise un ordinateur avec clavier et souris pour jouer en 3D.</p>
<h3>Changer de jeu</h3><p>Utilise les flèches sur l’affiche ou ouvre « Les jeux ». Dans le salon, seul l’hôte peut changer de jeu.</p>
<button class="cta purple" data-do="rules">${icon('BookOpen')} Règles du jeu</button>`
export function customize() {
  return `<h2>Ton fantôme</h2><div class="preview">${avatar(profile, 126)}</div>
 <h3>Couleur</h3><div class="swatches">${colors.map((c, i) => `<button aria-label="Couleur ${i + 1}" class="swatch" style="background:${c}" data-color="${i}">${profile.color === i ? icon('Check') : ''}</button>`).join('')}</div>
 <h3>Accessoire</h3><div class="hats">${hats.map((h, i) => `<button class="${profile.hat === i ? 'selected' : ''}" data-hat="${i}">${avatar({ ...profile, hat: i }, 54)}${h}</button>`).join('')}</div><button class="cta large" data-do="close">Valider</button>`
}
export function settings() {
  return `<h2>Paramètres</h2>
 <label class="row">Son<input type="checkbox" id="audio" ${prefs.mute ? '' : 'checked'}></label>
 <label class="row">Volume<input type="range" min="0" max="100" value="${prefs.volume}" id="volume"></label>
 <label class="row">Sensibilité<input type="range" min="5" max="100" value="${prefs.sensitivity}" id="sensitivity"></label>
 <label class="row">Graphismes<select id="quality">${['Économiques', 'Équilibrés', 'Élevés'].map((v, i) => `<option value="${i}" ${prefs.quality === i ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
 <button data-do="full" class="rules">${document.fullscreenElement ? icon('Minimize2') + ' Quitter le plein écran' : icon('Maximize2') + ' Plein écran'}</button>
 <button data-do="close" class="cta large">Terminé</button>`
}
