// The website's header on this page: the bar lifts off the top once the page scrolls, Platform and Company open
// their panels (under the pointer, on a click or a tap, with the keyboard), and a phone has the menu as a page of
// its own under the bar.
;(function () {
  var bar = document.querySelector('[data-bar]')
  var phone = document.getElementById('mobile-menu')
  if (!bar || !phone) return
  var nav = bar.querySelector('[data-menu]')
  var toggle = bar.querySelector('[data-toggle]')
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches

  // --- the bar floats once the page has scrolled (not over the phone's menu, which is its page) ---------------
  var scrolled = false
  function paint() {
    bar.toggleAttribute('data-floating', scrolled && phone.hidden)
  }
  function onScroll() {
    scrolled = window.scrollY > 24
    paint()
  }
  onScroll()
  window.addEventListener('scroll', onScroll, { passive: true })

  // --- the panels ----------------------------------------------------------------------------------------------
  var triggers = [].slice.call(nav.querySelectorAll('.nm-trigger[aria-controls]'))
  var open = null // the trigger whose panel is open
  var timer = 0
  var pointer = 'mouse' // what pressed last
  function popOf(trigger) {
    return document.getElementById(trigger.getAttribute('aria-controls'))
  }
  function hide(trigger, atOnce) {
    var pop = popOf(trigger)
    trigger.setAttribute('aria-expanded', 'false')
    if (atOnce || reduced) pop.removeAttribute('data-open')
    else pop.setAttribute('data-open', 'out') // fades out, then goes (animationend below)
    if (open === trigger) open = null
  }
  function show(trigger) {
    clearTimeout(timer)
    if (open === trigger) return
    // from one menu to the next the frame keeps standing and takes the next panel's size
    var from = open ? popOf(open).firstElementChild.getBoundingClientRect() : null
    if (open) hide(open, true)
    var pop = popOf(trigger)
    var panel = pop.firstElementChild
    open = trigger
    trigger.setAttribute('aria-expanded', 'true')
    pop.setAttribute('data-open', from ? 'swap' : 'in')
    if (from && !reduced && panel.animate) {
      var size = panel.getBoundingClientRect()
      panel.animate(
        [
          { width: from.width + 'px', height: from.height + 'px' },
          { width: size.width + 'px', height: size.height + 'px' },
        ],
        { duration: 260, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' },
      )
    }
  }
  triggers.forEach(function (trigger) {
    var item = trigger.parentNode // the trigger and its panel: the pointer may cross from one to the other
    var pop = popOf(trigger)
    var panel = pop.firstElementChild
    panel.addEventListener('animationend', function (e) {
      if (e.target === panel && pop.getAttribute('data-open') === 'out') pop.removeAttribute('data-open')
    })
    item.addEventListener('pointerenter', function (e) {
      if (e.pointerType !== 'mouse') return
      clearTimeout(timer)
      // a moment after the pointer arrives; at once when another menu is open already
      timer = setTimeout(function () {
        show(trigger)
      }, open ? 0 : 60)
    })
    item.addEventListener('pointerleave', function (e) {
      if (e.pointerType !== 'mouse') return
      clearTimeout(timer)
      timer = setTimeout(function () {
        if (open === trigger) hide(trigger)
      }, 150)
    })
    trigger.addEventListener('pointerdown', function (e) {
      pointer = e.pointerType
    })
    trigger.addEventListener('click', function (e) {
      clearTimeout(timer)
      if (open !== trigger) return show(trigger)
      // the pointer opened it by arriving: a mouse click keeps it open. A tap and the keyboard (detail 0) close it.
      if (e.detail > 0 && pointer === 'mouse') return
      hide(trigger)
    })
    trigger.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowDown') return
      e.preventDefault()
      show(trigger)
      var first = pop.querySelector('a')
      if (first) first.focus()
    })
  })
  // focus that moves on to another part of the menu, or a press anywhere else, closes the open panel
  nav.addEventListener('focusin', function (e) {
    if (open && !open.parentNode.contains(e.target)) hide(open, true)
  })
  document.addEventListener('pointerdown', function (e) {
    if (open && !nav.contains(e.target)) hide(open)
  })

  // --- the menu on a phone -------------------------------------------------------------------------------------
  function setPhone(on) {
    phone.hidden = !on
    toggle.setAttribute('aria-expanded', String(on))
    document.documentElement.style.overflow = on ? 'hidden' : '' // the page behind it holds still
    paint()
  }
  toggle.addEventListener('click', function () {
    setPhone(phone.hidden)
  })
  phone.addEventListener('click', function (e) {
    if (e.target.closest('a')) setPhone(false)
  })
  // grown to a desktop, the bar's own menu takes over
  window.matchMedia('(min-width: 1024px)').addEventListener('change', function (e) {
    if (e.matches) setPhone(false)
  })

  window.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return
    if (!phone.hidden) {
      setPhone(false)
      toggle.focus()
    } else if (open) {
      var trigger = open
      hide(trigger)
      trigger.focus()
    }
  })
  // back from a page of the website: nothing stands open
  window.addEventListener('pageshow', function (e) {
    if (!e.persisted) return
    if (open) hide(open, true)
    setPhone(false)
  })
})()
