import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { BOOKS, CHAPTER_VERSE_COUNTS } from "../dist/books.js";

const directory = process.argv[2];
if (!directory) throw new Error("Pass the directory containing eBible eng-kjv2006 USFM files");

const seen = new Set();
let chapters = 0;

for (const file of readdirSync(directory).filter((name) => name.endsWith(".usfm"))) {
  const text = readFileSync(join(directory, file), "utf8");
  const code = /^\\id\s+(\S+)/m.exec(text)?.[1];
  const book = BOOKS.find((entry) => entry.usfm === code);
  if (!book || seen.has(code)) throw new Error(`Unknown or duplicate book: ${code}`);
  seen.add(code);
  const verses = new Map();
  let chapter = 0;

  for (const match of text.matchAll(/^\\([cv])\s+(\S+)/gm)) {
    const number = Number(match[2]);
    if (!Number.isSafeInteger(number) || number < 1) throw new Error(`Invalid marker ${match[0]}`);

    if (match[1] === "c") {
      chapter = number;
      if (verses.has(chapter)) throw new Error(`Duplicate chapter ${code}.${chapter}`);
      verses.set(chapter, new Set());
    } else {
      const chapterVerses = verses.get(chapter);
      if (!chapterVerses || chapterVerses.has(number))
        throw new Error(`Invalid verse ${code}.${chapter}.${number}`);
      chapterVerses.add(number);
    }
  }

  if (verses.size !== book.chapters) throw new Error(`Unexpected chapter count for ${code}`);

  for (let index = 1; index <= book.chapters; index++) {
    const numbers = verses.get(index);
    const expected = CHAPTER_VERSE_COUNTS[book.osis]?.[index - 1];

    if (!numbers || numbers.size !== expected || [...numbers].some((n) => n > expected)) {
      throw new Error(`Verse count differs for ${code}.${index}`);
    }

    chapters++;
  }
}

if (seen.size !== BOOKS.length)
  throw new Error(`Expected ${BOOKS.length} books, found ${seen.size}`);
console.log(`Verified ${seen.size} books and ${chapters} chapters against eBible KJV USFM.`);
