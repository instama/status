// Times are written in Amsterdam's time (CET/CEST). Where the visitor's own zone differs, each is shown in theirs,
// with Amsterdam's kept in its title.
;(function () {
  var zone = Intl.DateTimeFormat().resolvedOptions().timeZone
  if (!zone || zone === 'Europe/Amsterdam') return
  var opts = {
    datetime: { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZoneName: 'short' },
    time: { hour: '2-digit', minute: '2-digit', timeZoneName: 'short' },
    hm: { hour: '2-digit', minute: '2-digit' },
    date: { day: 'numeric', month: 'long', year: 'numeric' },
  }
  var nodes = document.querySelectorAll('time[data-f]')
  for (var i = 0; i < nodes.length; i++) {
    var node = nodes[i]
    var o = opts[node.getAttribute('data-f')]
    if (!o) continue
    var date = new Date(node.getAttribute('datetime'))
    if (isNaN(date.getTime())) continue
    node.title = node.textContent + ' (Amsterdam)'
    node.textContent = new Intl.DateTimeFormat(undefined, o).format(date)
  }
})()
