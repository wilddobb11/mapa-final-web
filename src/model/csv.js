// CSV import and export of the characters of a role.

import { addCharacter, normalizeColor } from './role.js';
import { addCategory, assign } from './attributes.js';

export class CsvError extends Error {
  constructor(message) {
    super(message);
    this.name = 'CsvError';
  }
}

// Comma or semicolon, whichever appears more in the first line, quoted text aside.
function detectSeparator(text) {
  let commas = 0;
  let semicolons = 0;
  let inQuotes = false;
  for (const ch of text) {
    if (ch === '"') inQuotes = !inQuotes;
    else if (!inQuotes) {
      if (ch === '\n' || ch === '\r') break;
      if (ch === ',') commas++;
      else if (ch === ';') semicolons++;
    }
  }
  return semicolons > commas ? ';' : ',';
}

// Rows of cells; handles quoted fields, doubled quotes and a BOM.
export function parseCsv(text) {
  const source = text.replace(/^﻿/, '');
  const sep = detectSeparator(source);
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  const endField = () => {
    row.push(field);
    field = '';
  };
  const endRow = () => {
    endField();
    if (!(row.length === 1 && row[0] === '')) rows.push(row);
    row = [];
  };

  for (let i = 0; i < source.length; i++) {
    const ch = source[i];
    if (inQuotes) {
      if (ch === '"') {
        if (source[i + 1] === '"') {
          field += '"';
          i++;
        } else inQuotes = false;
      } else field += ch;
    } else if (ch === '"' && field.trim() === '') inQuotes = true; // elsewhere a quote is plain text
    else if (ch === sep) endField();
    else if (ch === '\n') endRow();
    else if (ch === '\r') {
      if (source[i + 1] === '\n') i++;
      endRow();
    } else field += ch;
  }
  // Otherwise every following row would end up inside one cell.
  if (inQuotes) throw new CsvError('El archivo CSV tiene unas comillas sin cerrar.');
  if (field !== '' || row.length > 0) endRow();
  return rows;
}

// What an import would add and skip, without changing the role.
function planImport(role, text) {
  const rows = parseCsv(text);
  if (rows.length === 0) throw new CsvError('El archivo CSV está vacío.');

  const header = rows[0].map((h) => plain(h.trim()));
  const nameIndex = header.findIndex((h) => h.toLowerCase() === 'nombre');
  if (nameIndex === -1) throw new CsvError('El archivo CSV debe tener una columna "nombre".');
  const colorIndex = header.findIndex((h) => h.toLowerCase() === 'color');

  // The first column named like an attribute gives its category; later ones stay free properties.
  const attributes = new Map(); // column -> attribute id
  for (const { id, name } of role.attributes) {
    const index = header.findIndex((h, i) => i !== nameIndex && i !== colorIndex && h.toLowerCase() === name.toLowerCase());
    if (index !== -1) attributes.set(index, id);
  }

  const seen = new Set(role.characters.map((c) => c.name.toLowerCase()));
  const planned = [];
  const skipped = [];

  for (const row of rows.slice(1)) {
    if (row.every((cell) => cell.trim() === '')) continue;
    const name = plain((row[nameIndex] ?? '').trim());
    if (!name) {
      skipped.push({ name: '', reason: 'Nombre vacío.' });
      continue;
    }
    const key = name.toLowerCase();
    if (seen.has(key)) {
      const inRole = role.characters.some((c) => c.name.toLowerCase() === key);
      skipped.push({ name, reason: inRole ? 'Ya existe en el rol.' : 'Repetido en el archivo.' });
      continue;
    }
    seen.add(key);

    const rawColor = colorIndex === -1 ? '' : (row[colorIndex] ?? '').trim();
    const properties = [];
    const categories = []; // [attribute id, category name]
    header.forEach((h, i) => {
      if (!h || i === nameIndex || i === colorIndex) return;
      const value = plain((row[i] ?? '').trim());
      if (!value) return;
      if (attributes.has(i)) categories.push([attributes.get(i), value]);
      else properties.push({ key: h, value });
    });
    planned.push({ name, color: normalizeColor(rawColor) ?? undefined, properties, categories });
  }

  return { planned, skipped };
}

// Adds the characters of the file, with the categories of its attribute columns; those that do not exist
// are created. Returns { added, skipped }.
export function importCharactersFromCsv(role, text) {
  const { planned, skipped } = planImport(role, text);
  const members = new Map(); // attribute id -> category name in lower case -> { name, ids }
  for (const { categories, ...entry } of planned) {
    const { id } = addCharacter(role, entry);
    for (const [attributeId, name] of categories) {
      if (!members.has(attributeId)) members.set(attributeId, new Map());
      const names = members.get(attributeId);
      const key = name.toLowerCase();
      if (!names.has(key)) names.set(key, { name, ids: [] });
      names.get(key).ids.push(id);
    }
  }
  for (const [attributeId, names] of members) {
    const known = new Map(role.attributes.find((a) => a.id === attributeId).categories.map((c) => [c.name.toLowerCase(), c.id]));
    for (const [key, { name, ids }] of names) assign(role, ids, attributeId, known.get(key) ?? addCategory(role, attributeId, name).id);
  }
  return { added: planned.length, skipped };
}

// The summary importCharactersFromCsv would return, without changing the role.
export function previewCsvImport(role, text) {
  const { planned, skipped } = planImport(role, text);
  return { added: planned.length, skipped };
}

const MAX_LISTED = 20; // longer lists do not fit in an alert

// Excel and Notepad on Spanish Windows often write Windows-1252 instead of UTF-8.
export function decodeCsv(bytes) {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
}

// The message shown after an import (in Spanish).
export function formatImportSummary({ added, skipped }) {
  const lines = [`Personajes añadidos: ${added}.`];
  if (skipped.length > 0) {
    lines.push(`Filas omitidas: ${skipped.length}.`);
    for (const { name, reason } of skipped.slice(0, MAX_LISTED)) lines.push(`- ${name || '(sin nombre)'}: ${reason}`);
    if (skipped.length > MAX_LISTED) lines.push(`… y ${skipped.length - MAX_LISTED} más.`);
  }
  return lines.join('\n');
}

// A cell that starts with one of these is read as a formula by Excel and similar programs.
// A cell that already looks escaped gets one apostrophe more, so that import gives it back as it was.
const FORMULA_START = /^'*[=+\-@\t\r]/;
const plain = (text) => (text.startsWith("'") && FORMULA_START.test(text) ? text.slice(1) : text);

function csvCell(value) {
  let text = String(value);
  if (FORMULA_START.test(text)) text = `'${text}`;
  return /[;,"\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

// The role's characters as CSV text, in the format importCharactersFromCsv reads: columns
// nombre, color, one per attribute (even with nobody in it, so that a property of the same name is not taken
// for it) and one per property key, repeated as many times as a character repeats it. Semicolons:
// Excel on Spanish Windows splits on them.
export function exportCharactersToCsv(role) {
  const valuesOf = (c) => {
    const values = new Map();
    for (const { key, value } of c.properties) values.set(key, [...(values.get(key) ?? []), value]);
    return values;
  };
  const characters = role.characters.map((c) => ({ c, values: valuesOf(c) }));
  const columns = new Map(); // key -> how many columns it needs
  for (const { values } of characters) for (const [key, list] of values) columns.set(key, Math.max(columns.get(key) ?? 0, list.length));
  const header = [...columns].flatMap(([key, count]) => Array(count).fill(key));
  const rows = [['nombre', 'color', ...role.attributes.map((a) => a.name), ...header]];
  for (const { c, values } of characters) {
    const cells = [...columns].flatMap(([key, count]) => Array.from({ length: count }, (_, i) => values.get(key)?.[i] ?? ''));
    const categories = role.attributes.map((a) => a.categories.find((x) => x.id === c.categories?.[a.id])?.name ?? '');
    rows.push([c.name, c.color ?? '', ...categories, ...cells]);
  }
  return rows.map((row) => row.map(csvCell).join(';')).join('\r\n') + '\r\n';
}
