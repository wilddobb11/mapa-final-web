import { MAX_CHARACTERS, addCharacter } from './role.js';

export class CsvError extends Error {
  constructor(message) {
    super(message);
    this.name = 'CsvError';
  }
}

const HEX_COLOR = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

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
    } else if (ch === '"') inQuotes = true;
    else if (ch === sep) endField();
    else if (ch === '\n') endRow();
    else if (ch === '\r') {
      if (source[i + 1] === '\n') i++;
      endRow();
    } else field += ch;
  }
  if (field !== '' || row.length > 0) endRow();
  return rows;
}

export function importCharactersFromCsv(role, text) {
  const rows = parseCsv(text);
  if (rows.length === 0) throw new CsvError('El archivo CSV está vacío.');

  const header = rows[0].map((h) => h.trim());
  const nameIndex = header.findIndex((h) => h.toLowerCase() === 'nombre');
  if (nameIndex === -1) throw new CsvError('El archivo CSV debe tener una columna "nombre".');
  const colorIndex = header.findIndex((h) => h.toLowerCase() === 'color');

  const seen = new Set(role.characters.map((c) => c.name.toLowerCase()));
  const planned = [];
  const skipped = [];

  for (const row of rows.slice(1)) {
    if (row.every((cell) => cell.trim() === '')) continue;
    const name = (row[nameIndex] ?? '').trim();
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
    header.forEach((h, i) => {
      if (!h || i === nameIndex || i === colorIndex) return;
      const value = (row[i] ?? '').trim();
      if (value) properties.push({ key: h, value });
    });
    planned.push({ name, color: HEX_COLOR.test(rawColor) ? rawColor : undefined, properties });
  }

  if (role.characters.length + planned.length > MAX_CHARACTERS) {
    throw new CsvError(
      `La importación superaría el máximo de ${MAX_CHARACTERS} personajes. No se añadió ninguno.`,
    );
  }
  for (const entry of planned) addCharacter(role, entry);
  return { added: planned.length, skipped };
}
