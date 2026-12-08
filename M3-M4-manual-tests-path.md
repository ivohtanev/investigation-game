# M3–M4 manual test path

Walk this path in the real app to verify Discovery (M3) and Deduction (M4).

## Start

```bash
npm run dev
```

Open `http://localhost:5173/` → **Стартирай** → **Нов случай**. Advance or skip the intro overlay; it ends on the desk.

## Complete the investigation

1. **Desk → Папка**
   - `Служебна бележка` → **Закачи на дъската** (`ev-door`); it appears on the board immediately.
   - `Доклад от местопроизшествието` → the same `ev-door` is already pinned; the redacted note stays hidden.
   - `Входната врата след изстрелите` → add `ev-photo-door`.
   - `Полето между сградите` → photo and figure only.

2. **Desk → Телефон → Имейл**
   - `Перфектната съседка — материали за преглед` → link to the Herald article.
   - `4Б: уточнения по журнала на обажданията` → attachment `Журнал на обажданията`.
   - `Показанията на Марш — бележки на записващия` → attachment `Показания на съседката`.

3. **Телефон → Файлове**
   - `Журнал на обажданията` → audio player (see below) + add `ev-call-gap`.
   - `Показания на съседката` → add `ev-statement-time`.

4. **Телефон → Браузър**
   - The start screen shows two bookmarked main sites with short addresses: `records.bellcounty.example` and `bellcounty-herald.example`.
   - Open the Herald article from the briefing email; the browser bookmarks the discovered page.
   - Open `https://records.bellcounty.example/incident/2023-0602-4b` (or just `records.bellcounty.example`) → public report; the archivist note says the internal transcript is missing.
   - Open `https://records.bellcounty.example/incident/2023-0602-4b/admin` (or `records.bellcounty.example/admin`) → gate.
   - Username `wade`, password `2054-4b` (first call 20:54 + apartment 4b). Wrong data gives a neutral error.
   - Success reveals the hidden document, adds `ev-chain`, and unlocks the redacted paragraph.
   - Return to the browser start screen: every page/link discovered above is bookmarked, while undiscovered addresses are not listed.

5. **Desk → Папка**
   - Read `Скрита бележка на диспечера (21:01)`.
   - `Доклад от местопроизшествието` now shows the previously redacted note.

6. **Desk → Дъска**
   - All added evidence is already pinned. Drag cards from any point, select two cards to connect, and remove a connection with its inline X.
   - The board never marks connections as correct or wrong.

7. **Desk → Папка → Заключение**
   - `Кой е стрелял?` → **Вивиан Марш**
   - `Кое твърдение от показанията се опровергава от вътрешния запис?` → **Че не е отваряла вратата**
   - `Кой документ съдържа вътрешния стенографски запис?` → **Скрита бележка на диспечера (21:01)**
   - Submit → `Заключението е прието.` → outro overlay → finish.

Reload resets everything: M5 persistence is not implemented yet.

## Audio player and subtitles

Path: **Телефон → Файлове → Журнал на обажданията** (also reachable from the Wade email attachment).

Controls: `Пусни` / `Пауза`, scrubber, time, and `Субтитри` (off by default).

Files:

- Clip metadata: `cases/perfect-neighbor/audio/audio-dispatch-2101.json`
- Audio: `cases/perfect-neighbor/media/dispatch-2101.ogg`
- Captions: `cases/perfect-neighbor/media/dispatch-2101.vtt`
- Directive: `cases/perfect-neighbor/documents/doc-phone-log.md` (`:::audio{id="audio-dispatch-2101"}`)

`npm run case:pack` copies `cases/perfect-neighbor` to `public/cases/perfect-neighbor`.

The current `.ogg` is a synthetic 5.83 s placeholder, not recorded speech. To replace it, put the real recording in `cases/perfect-neighbor/media/`, update `durationSec` if needed, keep the VTT cues in sync, and run `npm run case:pack`. Use MP3 and update `src` if the browser does not support OGG.

If the audio file is missing, `case:validate` reports `missing asset`; at runtime the browser cannot play it. If the clip ID is missing, the player shows `Аудио записът не е наличен.` All referenced images already exist.

## Not bugs / out of scope

- Desk `Снимки` hotspot is disabled.
- `Настройки` is a placeholder app.
- Menu `Продължи` is disabled until M5.
- The browser bookmarks only main sites and already discovered links; it never lists undiscovered addresses.
- No toasts, objectives, unread badges or completion counters.
