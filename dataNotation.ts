/*
Test URL's
https://docs.google.com/document/d/e/2PACX-1vTMOmshQe8YvaRXi6gEPKKlsC6UpFJSMAk4mQjLm_u1gmHdVVTaeh7nBNFBRlui0sTZ-snGwZM4DBCT/pub
https://docs.google.com/document/d/e/2PACX-1vSvM5gDlNvt7npYHhp_XfsJvuntUhq184By5xO_pA4b_gCWeXb6dM6ZxwN8rE6S4ghUsCj2VKR21oEP/pub
*/

import fetch from "node-fetch";

type Cell = { x: number; y: number; char: string };

// 1. Fetch the Google Doc and extract visible text
async function fetchDocLines(url: string): Promise<string[]> {
  const response = await fetch(url);
  const html = await response.text();
  const truncatedHtml = truncateToSecondTrThroughLastTr(html);

  // Replace tags with newlines so visible text becomes newline-separated
  const text = truncatedHtml.replace(/<[^>]+>/g, "\n");

  // Split into lines and remove empty entries (no trim)
  const tokens = text
    .split("\n")
    .filter(line => line.length > 0);

  // Group tokens into triplets "x char y" so each element matches /^(\d+)\s+(\S)\s+(\d+)$/
  const grouped: string[] = [];
  for (let i = 0; i + 2 < tokens.length; i += 3) {
    grouped.push(`${tokens[i]} ${tokens[i + 1]} ${tokens[i + 2]}`);
  }

  return grouped;
}

function truncateToSecondTrThroughLastTr(html: string): string {
  const openRe = /<tr\b[^>]*>/ig;
  let match: RegExpExecArray | null;
  let secondIndex = -1;
  let count = 0;
  while ((match = openRe.exec(html)) !== null) {
    count++;
    if (count === 2) {
      secondIndex = match.index;
      break;
    }
  }

  const tbodyRe = /<\/tbody\s*>/i;
  const tbodyMatch = tbodyRe.exec(html);
  const tbodyEnd = tbodyMatch ? tbodyMatch.index + tbodyMatch[0].length : -1;

  const closeRe = /<\/tr\s*>/ig;
  let lastCloseIndex = -1;
  while ((match = closeRe.exec(html)) !== null) {
    if (tbodyEnd !== -1 && match.index >= tbodyEnd) break;
    lastCloseIndex = match.index + match[0].length;
  }
  if (lastCloseIndex === -1 && tbodyEnd !== -1) lastCloseIndex = tbodyEnd;

  if (secondIndex !== -1 && lastCloseIndex !== -1 && secondIndex < lastCloseIndex) {
    return html.slice(secondIndex, lastCloseIndex);
  }

  return html;
}

// 2. Parse lines that match:  number  character  number
function parseCells(lines: string[]): Cell[] {
  const cells: Cell[] = [];

  for (const line of lines) {
    // Example match: "2 █ 1"
    const match = line.match(/^(\d+)\s+(\S)\s+(\d+)$/);
    if (!match) continue;

    const xStr = match[1]!;
    const char = match[2]!;
    const yStr = match[3]!;

    cells.push({
      x: parseInt(xStr, 10),
      y: parseInt(yStr, 10),
      char
    });
  }

  return cells;
}

// 3. Build the grid using bottom-left origin (y increases upward)
function buildGrid(cells: Cell[]): string[][] {
  // Guard empty input so Math.max doesn't receive an empty array and so no indexing occurs.
  if (cells.length === 0) return [];

  const maxX = Math.max(...cells.map(c => c.x));
  const maxY = Math.max(...cells.map(c => c.y));

  const grid = Array.from({ length: maxY + 1 }, () =>
    Array(maxX + 1).fill(" ")
  );

  for (const { x, y, char } of cells) {
    // With noUncheckedIndexedAccess, grid[y] can be undefined if y is out of bounds.
    // This guard ensures we only index into existing rows.
    const row = grid[y];
    if (!row) continue;
    // x can also be out of bounds for the row, so skip invalid columns.
    if (x < 0 || x >= row.length) continue;
    row[x] = char;
  }

  return grid;
}

// 4. Print from highest y → lowest y (so the image is upright)
function printGrid(grid: string[][]): void {
  // Empty grid means nothing to print.
  if (grid.length === 0) return;
  for (let y = grid.length - 1; y >= 0; y--) {
    const row = grid[y];
    if (!row) continue;
    console.log(row.join(""));
  }
}

const url = 'https://docs.google.com/document/d/e/2PACX-1vSvM5gDlNvt7npYHhp_XfsJvuntUhq184By5xO_pA4b_gCWeXb6dM6ZxwN8rE6S4ghUsCj2VKR21oEP/pub';

// 5. Main function
export async function decodeMessage(url: string): Promise<void> {
  const lines = await fetchDocLines(url);
  const cells = parseCells(lines);
  const grid = buildGrid(cells);
  printGrid(grid);
}

decodeMessage(url);
