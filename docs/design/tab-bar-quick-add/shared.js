// Comportamiento de los mocks: íconos lucide inline, la barra inferior de cinco
// posiciones y el abanico del «+». No-autoritativo: solo para ver cómo se siente.

const ICONS = {
  house: '<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  list: '<path d="M3 12h.01"/><path d="M3 18h.01"/><path d="M3 6h.01"/><path d="M8 12h13"/><path d="M8 18h13"/><path d="M8 6h13"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  menu: '<line x1="4" x2="20" y1="6" y2="6"/><line x1="4" x2="20" y1="12" y2="12"/><line x1="4" x2="20" y1="18" y2="18"/>',
  plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
  pencil: '<path d="M12 20h9"/><path d="M16.376 3.622a1 1 0 0 1 3.002 3.002L7.368 18.635a2 2 0 0 1-.855.506l-2.872.838a.5.5 0 0 1-.62-.62l.838-2.872a2 2 0 0 1 .506-.854z"/><path d="m15 5 3 3"/>',
  mic: '<path d="M12 19v3"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><rect x="9" y="2" width="6" height="13" rx="3"/>',
  camera: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>',
}

const icon = (name) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`

const TABS = [
  { key: 'dashboard', icon: 'house', label: 'Inicio' },
  { key: 'activity', icon: 'list', label: 'Actividad' },
  { key: 'plus' },
  { key: 'home', icon: 'users', label: 'Hogar' },
  { key: 'menu', icon: 'menu', label: 'Menú' },
]

function tabbarHtml(active) {
  return TABS.map((t) => {
    if (t.key === 'plus') {
      return `
        <div class="plus-slot">
          <div class="fan" role="menu" aria-label="Registrar movimiento">
            <div class="fan-item left off" role="menuitem" aria-disabled="true">
              <button class="fan-btn" type="button" tabindex="-1" aria-label="Dictar" disabled>${icon('mic')}</button>
              <span class="fan-lbl">Dictar</span>
            </div>
            <div class="fan-item center" role="menuitem">
              <button class="fan-btn" type="button" data-action="write" aria-label="Escribir">${icon('pencil')}</button>
              <span class="fan-lbl">Escribir</span>
            </div>
            <div class="fan-item right" role="menuitem">
              <button class="fan-btn" type="button" data-action="photo" aria-label="Foto">${icon('camera')}</button>
              <span class="fan-lbl">Foto</span>
            </div>
          </div>
          <button class="plus" type="button" aria-label="Registrar movimiento" aria-expanded="false">
            <span class="glyph">${icon('plus')}</span>
          </button>
          <span class="lbl">Nuevo</span>
        </div>`
    }
    const on = t.key === active ? ' on' : ''
    return `
      <button class="tab${on}" type="button"${on ? ' aria-current="page"' : ''}>
        <span class="ind"></span>${icon(t.icon)}<span class="lbl">${t.label}</span>
      </button>`
  }).join('')
}

// Contenido de relleno: el mismo en web a ancho de teléfono y en nativo, a
// propósito — el chrome de las dos superficies móviles es uno solo.
const SCREENS = {
  dashboard: `
    <div class="hdr">
      <h3>Hola, Ana</h3>
      <div class="sub">Martes 16 de diciembre ▾</div>
    </div>
    <div class="content">
      <div class="card">
        <div class="k">Saldo disponible total</div>
        <div class="ars">$ 1.284.350</div>
        <div class="usd">US$ 2.400</div>
        <div class="skel w80"></div><div class="skel w60"></div>
      </div>
      <div class="card">
        <div class="k">Cuánto gastaste</div>
        <div class="ars" style="font-size:22px">$ 612.900</div>
        <div class="skel w80"></div><div class="skel w40"></div>
      </div>
      <div class="card">
        <div class="k">Compromisos del próximo mes</div>
        <div class="skel w80"></div><div class="skel w60"></div><div class="skel w40"></div>
      </div>
    </div>`,
  account: `
    <div class="hdr">
      <div class="back">← Cuentas</div>
      <h3>Cuenta sueldo</h3>
      <div class="sub">Banco · ARS y USD</div>
    </div>
    <div class="content">
      <div class="card">
        <div class="k">Saldo</div>
        <div class="ars">$ 845.120</div>
        <div class="usd">US$ 1.100</div>
      </div>
      <div class="card">
        <div class="list-head">
          <h4>Movimientos</h4>
        </div>
        <div class="mv"><div>Supermercado<small>Hoy · Comida</small></div><span class="neg">− $ 48.300</span></div>
        <div class="mv"><div>Sueldo diciembre<small>Ayer · Ingreso</small></div><span class="pos">+ $ 1.150.000</span></div>
        <div class="mv"><div>Farmacia<small>12 dic · Salud</small></div><span class="neg">− $ 21.740</span></div>
        <div class="mv"><div>Expensas<small>10 dic · Hogar</small></div><span class="neg">− $ 186.000</span></div>
      </div>
    </div>`,
}

function mount() {
  document.querySelectorAll('[data-screen]').forEach((el) => {
    el.innerHTML = SCREENS[el.dataset.screen]
  })

  document.querySelectorAll('[data-icon]').forEach((el) => {
    el.insertAdjacentHTML('afterbegin', icon(el.dataset.icon))
  })

  document.querySelectorAll('[data-tabbar]').forEach((bar) => {
    bar.classList.add('tabbar')
    bar.innerHTML = tabbarHtml(bar.dataset.tabbar)
    const host = bar.closest('.device') || bar.closest('.barhost')
    if (!host.querySelector('.scrim')) host.insertAdjacentHTML('beforeend', '<div class="scrim"></div>')

    const plus = bar.querySelector('.plus')
    const setOpen = (open) => {
      host.classList.toggle('open', open)
      plus.setAttribute('aria-expanded', String(open))
      plus.setAttribute('aria-label', open ? 'Cerrar' : 'Registrar movimiento')
    }
    if (host.dataset.open === 'true') setOpen(true)
    if (host.dataset.static === 'true') return

    plus.addEventListener('click', () => setOpen(!host.classList.contains('open')))
    host.querySelector('.scrim').addEventListener('click', () => setOpen(false))
    bar.querySelectorAll('[data-action]').forEach((b) =>
      b.addEventListener('click', () => {
        setOpen(false)
        const note = host.parentElement.querySelector('.anno .last-action')
        if (note) note.textContent = b.dataset.action === 'write'
          ? '→ Abriría el formulario de movimiento, en blanco.'
          : '→ Abriría el formulario en Gasto, con el escaneo de ticket ya lanzado.'
      }),
    )
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setOpen(false) })
  })
}

document.addEventListener('DOMContentLoaded', mount)
