import type { State } from '../shared/types'
import { normalize, categories } from '../shared/words'
import type { BacFrame } from '../shared/words'
import { el, format, button, escapeText, icon } from './ui'
import { tone } from './preferences'

export class BacView {
  state: State
  me: string
  current?: BacFrame
  send: (data: unknown) => void
  last = ''
  constructor(s: State, me: string, send: (data: unknown) => void) {
    this.state = s
    this.me = me
    this.send = send
    el('game').innerHTML =
      `<div class="paper"><div class="matchbar"><span>Petit Bac</span><div id="board"></div>
 <div class="row">${button('rules', 'BookOpen', 'Règles')}${button('settings', 'Settings', 'Paramètres')}${button('leave', 'LogOut', 'Quitter')}</div></div>
 <div class="panel"><div class="row"><h2 id="letter"></h2><span id="round"></span></div>
 <p id="subtitle"></p><div id="sheets"></div><div class="row barEnd"><span id="progress"></span><button class="cta" id="done"></button></div></div></div>`
    el('sheets').oninput = (e) => {
      const input = e.target as HTMLInputElement
      input.classList.toggle(
        'wrong',
        !!input.value.trim() && !normalize(input.value).startsWith(this.current!.letter),
      )
      this.submit()
    }
    el('sheets').onclick = (e) => {
      const b = (e.target as HTMLElement).closest('button')
      if (!b || !this.current) return
      this.send({
        stage: 'vote',
        round: this.current.round,
        target: b.dataset.id,
        category: Number(b.dataset.i),
        value: b.classList.contains('voted') ? 0 : Number(b.dataset.v),
      })
    }
    el('done').onclick = () => this.submit(true)
  }
  submit(done = false) {
    if (!this.current) return
    const { stage, round } = this.current
    this.send({
      done,
      stage,
      round,
      answers: Array.from(
        document.querySelectorAll<HTMLInputElement>('.answers input'),
        (el) => el.value,
      ),
    })
  }
  dispose() {
    el('game').replaceChildren()
  }
  frame(f: BacFrame) {
    const me = f.rows.find((v) => v.id === this.me)
    if (!me) return
    const fresh = this.current?.round !== f.round || this.current?.stage !== f.stage
    this.current = f
    const writing = f.stage === 'write',
      vote = f.stage === 'vote'
    el('board').textContent = format(f.remaining)
    el('progress').textContent = f.rows.filter((r) => r.done).length + ' / ' + f.rows.length + ' prêts'
    const done = el<HTMLButtonElement>('done')
    done.disabled = me.done
    done.textContent = me.done
      ? 'En attente…'
      : writing
        ? 'J’ai terminé'
        : vote
          ? 'Valider mes votes'
          : 'Continuer'
    const info = (id: string) => escapeText(this.state.people.find((v) => v.id === id)?.name || '')
    if (fresh) {
      tone(370, 0.19, 770)
      el('game').scrollTop = 0
      el('letter').textContent = 'Lettre ' + f.letter
      el('round').textContent = 'Manche ' + f.round + ' / ' + this.state.settings.rounds
      el('subtitle').textContent = writing
        ? 'Un mot par catégorie. Les réponses sont cachées jusqu’au vote.'
        : vote
          ? 'Valide ou conteste les réponses des autres. Une mauvaise initiale vaut toujours zéro.'
          : 'Classement provisoire · Les points sont cumulés à chaque manche.'
    }
    const box = el('sheets')
    if (writing) {
      if (fresh)
        box.innerHTML =
          '<div class="answers">' +
          categories
            .map(
              (cat, i) =>
                `<label>${cat}<input maxlength="48" autocomplete="off" placeholder="${f.letter}…" value="${escapeText(me.answers![i])}"></label>`,
            )
            .join('') +
          '</div>'
      for (const i of box.querySelectorAll('input')) i.disabled = me.done
      return
    }
    const snapshot = JSON.stringify(f.rows)
    if (!fresh && snapshot === this.last) return
    this.last = snapshot
    const rows = [...f.rows].sort((a, b) => (vote ? 0 : b.total - a.total))
    const scroll = box.scrollLeft,
      vertical = box.scrollTop
    box.innerHTML = `<table><thead><tr><th>Catégorie</th>${rows.map((r) => `<th>${info(r.id)}${vote ? '' : ' · ' + r.total + ' pts'}</th>`).join('')}</tr></thead>
 <tbody>${categories
   .map(
     (cat, i) =>
       `<tr><th>${cat}</th>${rows
         .map((r) => {
           const word = r.answers![i]
           const valid = normalize(word).startsWith(f.letter)
           const controls = (v: number) =>
             `<button data-id="${r.id}" data-v="${v}" data-i="${i}" aria-label="${v === 1 ? 'Valider' : 'Contester'}" class="${r.votes?.[i] === v ? 'voted' : ''} ${v === 1 ? 'mint' : 'coral'}">${icon(v === 1 ? 'Check' : 'X', 16)}</button>`
           return `<td class="${valid ? '' : 'coral'}">${escapeText(word) || '—'}${!vote ? '<b class="gold"> +' + r.points![i] + '</b>' : valid && !me.done && r !== me ? '<div>' + controls(1) + controls(-1) + '</div>' : ''}</td>`
         })
         .join('')}</tr>`,
   )
   .join('')}</tbody></table>`
    box.scrollLeft = scroll
    box.scrollTop = vertical
  }
}
