# Instama status

Whether [Instama](https://www.instama.co) works, checked from outside our hosting every five minutes. The page is
**[status.instama.co](https://status.instama.co)**.

<!--start: status pages-->
<!--end: status pages-->

## How it works

- **The checks** run as GitHub Actions in this repository ([Upptime](https://github.com/upptime/upptime)). A check
  that changes a monitor's state is a commit here, so the history cannot be rewritten quietly.
- **An outage** opens an issue labelled `status` and the monitor's name; it is closed when the check passes again.
  The time in between is the time counted as down.
- **The page** is built from this repository by `page/build.mjs` and published with GitHub Pages. Only what members
  of the Instama organisation and the checks write reaches it.

The service levels the checks are held to are in the [trust center](https://www.instama.co/trust).

## Writing on the page (Instama staff)

- **An incident the checks cannot see**: an issue labelled `status` and the monitors it touches (`platform`,
  `sign-in`, `api`, `website`), plus `outage` when it counts as down. Its first text is the first update. Lock it
  (only members can comment then). Close it when it is over.
- **An update**: a comment that starts with its state, `Investigating:`, `Identified:`, `Monitoring:`, `Update:` or
  `Resolved:`.
- **The postmortem**: a comment that starts with `## Postmortem`, its parts under `###` headings (What happened,
  Impact, Cause, What we changed).
- **Maintenance**: an issue labelled `maintenance`, its body starting with its window (times in UTC); the checks do
  not count it as down, and the page shows it ahead:

  ```
  <!--
  start: 2026-12-23T05:00:00Z
  end: 2026-12-23T05:30:00Z
  expectedDown: platform, sign-in
  -->
  What happens, in a sentence.
  ```

This repository is written by Instama's own code; changes made here directly are replaced by the next export.
