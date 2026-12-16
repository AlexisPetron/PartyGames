import { randomInt } from 'node:crypto'
import { normalize } from '../shared/words.ts'
import type { Participant, Settings } from '../shared/types.ts'
import type { Activity, Outcome } from './activity.ts'
import { awards } from './activity.ts'
import { inks, thickness } from '../shared/sketch.ts'
import type { SketchFrame, Stroke } from '../shared/sketch.ts'

const bank =
  `caméléon|montgolfière|fusée|coccinelle|toboggan|brosse à dents|saxophone|montagne|valise|luciole|hamburger|baguette|cactus|boulanger|patinoire|locomotive|hérisson|guitare|île déserte|sorcière|épouvantail|tente|caravane|piscine|pêcheur|cachalot|papillon|pyramide|feu de camp|crevette|ballon|bateau pirate|arc-en-ciel|tournesol|trampoline|harpe|fantôme|château|cafétéria|plongeoir|manège|cheminée|feu tricolore|parapluie|pinceau|violon|tortue|balançoire|ananas|canapé|piano|phare|bonhomme de neige|dauphin|croissant|jardinier|orage|plage|sirène|requin|crocodile|boîte aux lettres|robot|bouteille|brouette|cartable|lampe|cuisine|poire|escargot|cerf-volant|tasse|dragon|téléphone|basket|raquette|boussole|cascade|nuage|grenouille|volcan|chouette|cinéma|enveloppe|échelle|dentiste|igloo|hibou|bambou|étoile filante|pomme de terre|magicien|panda|fourmi|licorne|fromage|soleil|moustache|cloche|moulin|radio|hibiscus|pâtissier|sablier|jongleur|sous-marin|avion|hibernation|plume|lune|banane|coquillage|escaliers|bicyclette|entonnoir|marmite|flocon|poussin|gâteau|cheval|fontaine|muguet|médaille|pompier|pélican|patins|plante|presse-citron|hibernation|arbre|singe|clavier|éponge|ancre|bouée|puzzle|glace|yaourt|zèbre|orange|souris|chaussette|pelle|cerise|poulpe|chaise|théière|baleine|pingouin|épée en mousse|pastèque|radiateur|chameau|pirate|canard|horloge|poule|champignon|hôtel|chocolat|jumelles|mouton|hibou des neiges|pêche|crabe|cœur|méduse|abricot|ciseaux|pantalon|tableau|cerf|flamant rose|marteau|miel|maïs|miroir|éventail|fenêtre|banc|vampire|bonnet|bottes|chat|râteau|dinosaure|coffre|clown|grelot|photographe|éclair|dentifrice|citrouille|carotte|pizza|salade|volant|visage|pomme|pain|abeille|cadenas`.split(
    '|',
  )

export class Sketch implements Activity {
  settings: Settings
  people: Participant[]
  pool = [...new Set(bank)]
  choices: string[] = []
  scores: SketchFrame['scores']
  guesses: SketchFrame['guesses'] = []
  stage: SketchFrame['stage'] = 'choose'
  remainingDrawers: string[] = []
  round = 0
  turn = 0
  drawer = ''
  word = ''
  until = 0
  strokes: Stroke[] = []
  cursors = new Map<string, { n: number; stamp: number; version: number }>()
  version = 0
  attempts = new Map<string, number>()
  constructor(people: Participant[], settings: Settings) {
    this.people = people
    this.settings = settings
    this.scores = people.map((p) => ({ id: p.id, total: 0, found: false }))
    this.next()
  }
  next() {
    if (!this.remainingDrawers.length) {
      this.round++
      this.remainingDrawers = this.people.map((p) => p.id)
    }
    this.turn++
    this.drawer = this.remainingDrawers.shift()!
    this.stage = 'choose'
    this.word = ''
    this.strokes = []
    this.guesses = []
    this.cursors.clear()
    this.attempts.clear()
    this.choices = Array.from({ length: 3 }, () => this.pool.splice(randomInt(this.pool.length), 1)[0])
    this.until = Date.now() + 10000
    for (const s of this.scores) s.found = false
  }
  choose(i: number) {
    this.word = this.choices[i]
    this.stage = 'paint'
    this.until = Date.now() + this.settings.seconds * 1000
    this.version++
  }
  remove(id: string) {
    this.people = this.people.filter((p) => p.id !== id)
    this.scores = this.scores.filter((p) => p.id !== id)
    this.remainingDrawers = this.remainingDrawers.filter((v) => v !== id)
    if (id === this.drawer) {
      this.stage = 'recap'
      this.until = 0
    }
  }
  input(id: string, data: any) {
    const now = Date.now()
    if (data?.turn !== this.turn || now >= this.until) return
    if (id === this.drawer) {
      if (this.stage === 'choose' && Number.isInteger(data.choice) && this.choices[data.choice]) {
        this.choose(data.choice)
        return
      }
      if (this.stage !== 'paint') return
      if (data.action === 'clear') {
        this.strokes = []
        this.cursors.clear()
        return
      }
      if (data.action === 'undo') {
        while (this.strokes.length && !this.strokes.pop()!.begin) {}
        this.cursors.clear()
        return
      }
      const { ink, width, points, begin } = data
      if (
        !Number.isInteger(ink) ||
        !inks[ink] ||
        !thickness.includes(width) ||
        !Array.isArray(points) ||
        points.length < 2 ||
        points.length > 80 ||
        points.length % 2 ||
        points.some(
          (v: number, i: number) => !Number.isInteger(v) || v < 0 || v > (i % 2 ? 480 : 800),
        ) ||
        this.strokes.length >= 3500
      )
        return
      this.strokes.push({ ink, width, points, begin: !!begin || !this.strokes.length })
      return
    }
    const score = this.scores.find((s) => s.id === id)
    if (
      this.stage !== 'paint' ||
      !score ||
      score.found ||
      typeof data.guess !== 'string' ||
      data.guess.length > 48 ||
      !data.guess.trim() ||
      now - (this.attempts.get(id) || 0) < 350
    )
      return
    this.attempts.set(id, now)
    let text = data.guess.trim()
    if (normalize(text) === normalize(this.word)) {
      score.found = true
      const gain = 10 + Math.ceil((this.until - now) / this.settings.seconds / 100)
      score.total += gain
      this.scores.find((s) => s.id === this.drawer)!.total += 5
      text = 'A trouvé ! +' + gain
    }
    this.guesses.push({ id, text })
    if (this.guesses.length > 15) this.guesses.shift()
    this.version++
  }
  step(now: number): Outcome | undefined {
    if (this.stage === 'paint' && this.scores.every((s) => s.id === this.drawer || s.found))
      this.until = 0
    if (this.until > now) return
    if (this.stage === 'choose') this.choose(0)
    else if (this.stage === 'paint') {
      this.stage = 'recap'
      this.until = now + 4300
      this.version++
    } else if (!this.remainingDrawers.length && this.round >= this.settings.rounds) {
      const result = awards(this.people, (id) => this.scores.find((s) => s.id === id)!.total)
      for (const a of result) {
        a.earned = Number(a.label)
        a.label += ' pts'
      }
      return { awards: result, reason: 'Tous les artistes ont dessiné.' }
    } else this.next()
  }
  frame(id: string, full: boolean): SketchFrame | undefined {
    const now = Date.now(),
      prev = this.cursors.get(id)
    if (
      !full &&
      prev &&
      prev.n === this.strokes.length &&
      prev.version === this.version &&
      now - prev.stamp < 400
    )
      return
    const reset = full || !prev
    const strokes = this.strokes.slice(reset ? 0 : prev.n)
    this.cursors.set(id, { n: this.strokes.length, version: this.version, stamp: now })
    const active = this.stage === 'paint',
      artist = id === this.drawer
    const remaining = Math.max(0, this.until - now)
    const progress = 1 - remaining / (this.settings.seconds * 1000)
    const hint = active
      ? Array.from(this.word)
          .map((ch, i) =>
            ch === ' ' ||
            ch === '-' ||
            (i === 0 && progress > 0.4) ||
            (i === Math.floor(this.word.length / 2) && progress > 0.73)
              ? ch
              : '_',
          )
          .join(' ')
      : ''
    return {
      stage: this.stage,
      turn: this.turn,
      round: this.round,
      drawer: this.drawer,
      remaining,
      choices: artist && this.stage === 'choose' ? this.choices : undefined,
      word: artist || this.stage === 'recap' ? this.word : undefined,
      hint,
      guesses: this.guesses,
      scores: this.scores,
      reset,
      strokes,
    }
  }
}
