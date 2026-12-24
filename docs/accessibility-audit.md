# Accessibility audit (WCAG 2.2 AA), 2026-12-22

**Method:** axe-core on the built page in headless Chrome (list and editor, search, context menu, matrix editor, tutorial, options, loading screen; light and dark), scripted keyboard, focus and reflow checks, and reading the code. **Not tested:** a real screen reader, Windows high contrast, 200 % text-only zoom, the `.exe`.

## Passes

- Keyboard: every control in the top bar, panel, matrix and dialogs works with Tab, Enter, Space and Esc, in a logical order; every matrix cell is reachable; the context menu opens with Shift+F10 (2.1.1, 2.4.3).
- Dialogs keep the focus and return it; visible focus in both themes (2.4.7).
- Text contrast, names and labels, language, landmarks, status and error messages (1.4.3, 3.1.1, 3.3.2, 4.1.3).
- Reflow at 320 px without horizontal scrolling (1.4.10); target size, by spacing for checkboxes (2.5.8).
- Negative lines are dashed, not only red (1.4.1); the locate pulse respects reduced motion.
- Map lines and node rings are above 3:1. Dimmed items are faint on purpose; the list carries the same result.

## Fixed

| Criterion | Problem | Fix |
| --- | --- | --- |
| 2.1.1 (tab pattern) | Tabs ignored the arrow keys | Arrows, Home and End; one Tab stop |
| 4.1.2 | The selected character was only shown by color | `aria-current` on its name |
| 1.1.1 | The map had a bare name | Its label says where the same information is |
| 1.4.11 | Text field borders at 1.9:1 (light), 2.7:1 (dark) | New `--field-border`, at least 3:1 |
| 1.3.1 | Empty header cell in the tutorial table | Plain cell |

## Not fixed (your decision)

| Criterion | Gap | Effort |
| --- | --- | --- |
| 2.1.1, 2.5.7 | Moving a node needs dragging; no keyboard or one-click way | Medium: move the selected node with arrow keys and buttons |
| 2.1.1, 2.5.7 | Panning the relation map needs dragging ("Localizar", Enter in the search and "Ajustar" cover most cases) | Small: arrow keys and buttons |
| 1.1.1 | No text version of the drawn layout (who is near whom) | Large, little value: matrix and search give the relations |
| Usability | The matrix is one Tab stop per cell (870 with 30 characters) | Medium: arrow-key grid with one Tab stop |
| 1.3.1 | Matrix headers are not exposed as a table (each cell names both characters) | Medium, with the grid above |
| Best practice | The context menu is outside a landmark (not a WCAG failure) | None needed |

## Timeline screens, 2026-12-22

Same method on the scene bar, the scene list, the status section and dialog, "Ver cambios" (list in both themes, matrix) and the new Opciones section: axe reports no violations; scene and status actions work by keyboard and give focus back; no horizontal scroll at 320 px. Fixed after the final review: focus was invisible on a removed relation, the change ring was hard to see on red cells, and Ctrl+Z did nothing on the scene slider. Known: at 320 px the scene caption cuts off the position and the slider is short (left as is by the user's decision). Not tested: a real screen reader.

## Maps screens, 2026-12-23

Same method (axe on the maps tab and its dialogs, both themes): four accessible names that did not contain their visible text were fixed, and later every "Capas" button was given the name of its layer and the focus was kept after deleting a character, a property or a place. The arrows pan a map when nothing is selected. Left: the context menu is outside a landmark, as before. Not tested: a real screen reader, touch.

## Player view, 2026-12-23

axe on the player view, both themes: no violations after adding a heading only screen readers get. Its buttons work by keyboard and focus stays on the bar when one disables itself. Phase 4 scanned the fog bar, the character editor and the place dialog: no violations. Not tested: a real screen reader, touch.

## Missions screens, 2026-12-24

Not audited: no axe scan of the list, the form or the card. The "❗" on the map is reached only by pointer; "Misiones" opens the same cards by keyboard. Not tested: a real screen reader, touch, the light theme.
