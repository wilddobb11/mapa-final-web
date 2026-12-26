# Attributes with colored categories - design

Date: 2026-12-26. Status: approved by the user (2026-12-26). Branch: `attributes`.

## Intent

See at a glance on the maps how the cast divides: pick an attribute (nationality, sex, side) and every character takes the color of their category. It must work for someone who starts with an empty list.

This is part 1 of 4 of this round. Parts 2 (search autocomplete), 3 (fading long relation lines) and 4 (drawing interface) get their own design and plan.

## Goals

- A list has attributes; an attribute has categories; a category has a name and any color.
- A character has at most one category per attribute.
- "Colorear por" chooses between the character's own color and one attribute.
- A category can be renamed, recolored, split and reassigned in bulk.

## Non-goals

- Categories that change from scene to scene.
- Turning existing free properties into attributes.
- Assigning by dragging, or a side panel.

## Approaches

**Data.** A) A property that "has categories", reusing the texts already written. B) Attributes apart, created in their own window. The user chose **B**: one clear place for someone starting from zero.

**Own color.** A) Keep it as one more choice of the selector. B) Remove it. The user chose **A**.

**Screen.** A) A color box over the map plus a window to edit. B) A side panel like "Mapas y capas". The user chose **A**: smaller, and the meaning of the colors stays in sight.

## Behavior

### Data

- Attributes belong to the list. Categories belong to their attribute. A character's categories are the same in every scene.
- Names: not empty, unique among the attributes of a list and among the categories of an attribute, ignoring case.
- A new category gets a color from the default set; any color can be chosen.
- Deleting a category or an attribute leaves the characters without it. It asks first.
- Every edit of attributes, categories and assignments can be undone.

### "Colorear por"

- Choices: "Color propio" (default) and each attribute. Remembered per list, saved in the autosave and the `.json`. Like layer visibility, it is a view setting: not an undo step, but it marks the list unsaved.
- Deleting the chosen attribute goes back to "Color propio".
- It colors the relation map, the physical maps, the dot in the character list, the player view and the PNG.
- Dead characters stay solid gray with their symbol, whatever is chosen.
- Without a category in the chosen attribute: a faint neutral fill with a dashed outline; in the list, a dashed ring.

### Color box

Over both map tabs, top left, can be folded:

```
 Colorear por: [nacionalidad ▾]
  ● Chile Norte    3
  ● Venezolano     2
  ◌ Sin categoría  4
  [Editar atributos…]
```

With "Color propio" it shows only the selector and the button. Counts are of all the characters of the list. It is not shown in the player view nor in the PNG.

### "Atributos" window

Opened from the color box and from a new "Atributos…" item in the menu bar ("Archivo"; the plan may move it if another menu fits better).

- Create, rename and delete attributes.
- In each attribute: add, rename, recolor and delete categories.
- "Personajes…" on a category: a checklist of all characters, showing the category each has now. Checking moves the character here; unchecking leaves it without category. This is how one category is split in two.

### Character editor

A section "Atributos" with one selector per attribute ("Sin categoría" first) and a button "Editar atributos…". The own color control stays.

### Elsewhere (proposals of Claude, to confirm)

- **Search** matches attribute and category names as it matches a property, so `chileno` or `nacionalidad chileno` finds them.
- **Missions** read attributes as properties: a requirement "nacionalidad igual a Chileno" works.
- **CSV import:** a column named like an existing attribute (ignoring case) assigns categories and creates the missing ones. Other columns stay free properties.
- **CSV export:** one column per attribute with the category name.
- **Player view** uses the same coloring as the master's screen. Choosing a secret attribute shows it to the players: switch before entering.
- **Example list** unchanged; tutorial and README explain attributes.

## How (builder)

- `role.attributes`: `[{ id, name, categories: [{ id, name, color }] }]`, replaced on change, never mutated (one journal entry kind, like status definitions).
- `character.categories`: `{ attributeId: categoryId }`, replaced on change, through `updateCharacter`.
- `role.colorBy`: attribute id, or absent for the own color.
- One pure function gives a character's color or "none"; both map models and the list use it. One gives "properties plus attributes" to search and missions. A new model file, listed in the code map.
- File format 8; versions 1 to 7 still load. Loading checks every index and color. The autosave keeps its database version, as with layer opacity; lists without attributes need no migration.
- An older `.exe` cannot open a version 8 file.

## Constraints

No new dependencies; UI in Spanish; keyboard usable, both themes; test first for the model; approved behavior changes only as written here.

## Left to the builder

Exact styles and sizes, where the folded state of the box is kept, and the split into phases.
