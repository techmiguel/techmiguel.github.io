# Voice guide — how Miguel writes

Taken from the published posts (`_posts/`) and the project pages. Read it before every draft.

## Who is talking

An embedded engineer telling another engineer what happened on the bench. First person, plain, a bit dry. No hype, no "in this article we will explore".

## The shape of a post

- **Title:** a concrete sentence, often with a number or a small confession. *"I paid for a board before I could hold it"*, *"The board came back, and a 200 W motor asked for 1.2 kW"*. Not "How to…", not "Top 5…".
- **Opening (2–3 sentences):** the situation and the stake. Straight in. No warm-up paragraph.
- **Body:** 4–6 short `##` sections whose headings say something (*"The number I will not forget"*, *"What is still untested"*), not labels like "Introduction".
- **Length:** 500–800 words. If it needs more, it is two posts.
- **End:** one paragraph with the point, then `---` and a link to the related post / project / lab page.

## Habits worth keeping

- **Numbers with units, always.** 1.2 kW, 4.35 mm, 195–260 mA, 50 starts. A claim without a number is suspicious.
- **Say what failed.** Every post has a mistake, a wrong assumption or something a stranger caught. That is the human part.
- **Separate measured from assumed.** "Measured", "estimated", "not tested yet" — explicitly. An honest "what is still untested" list is a signature move.
- **Short sentences that land.** *"Encouraging and worthless."* *"The loop was not unstable — it was saturated."* One per section, not one per line.
- **Explain the physics in one line** when it matters (no back-EMF → the winding looks like a short), then move on.
- **Credit the comments.** When LinkedIn or a reviewer caught something, quote it in italics and say it was right.
- **Bold** only the one number or claim a skimmer must not miss.

## Avoid

- Marketing words: *revolutionary, seamless, leverage, unlock, game-changer, cutting-edge*.
- Generic AI phrasing: *"In today's fast-paced world"*, *"Let's dive in"*, *"In conclusion"*, *"It's worth noting that"*.
- Emojis, exclamation marks, rhetorical questions in a row.
- Invented numbers. If the repo or the user does not give it, it does not go in the post — or it goes under "not measured yet".

## Language

Posts are in **English** (the site is `lang: en`). Conversation with Miguel about topics is in **Spanish**.

## SEO, without breaking the voice

- `title` ≤ 60 characters if possible; it keeps the human sentence but contains the main term (e.g. *MOSFET*, *ESP32*, *KiCad*, *wake word*).
- `description` 140–160 characters: what happened + the result, with the main keyword in the first half.
- Always wrap `title` and `description` in double quotes: a ": " inside an unquoted value breaks the YAML and Jekyll silently skips the post.
- One primary keyword + 2–3 secondary ones; they appear naturally in the opening paragraph and in at least one `##` heading. Never stuffed.
- `tags`: 3–5, reuse existing ones (`SmartRele, KiCad, Mains, Testing, Motors, Verification…`) before inventing new.
- Slug (file name) short and descriptive: `YYYY-MM-DD-keyword-phrase.md`.
- Internal links: at least one to `/projects/…` or `/lab/…`, and one to a previous post when there is a real thread.
- Images, if any: in `assets/img/posts/`, with real `alt` text.
- `jekyll-seo-tag` and `jekyll-sitemap` already generate meta tags and the sitemap: front matter is enough.

## Sources and charts

- Anything that does not come from Miguel's own bench (a news item, a study, a datasheet, a vendor
  claim, someone else's numbers) gets a citation right after it: `[[1]](#src-1)`. The list goes in
  front matter as `sources:` (title, publisher, date, url) and the post layout prints it as
  **Sources** at the end. A post about a news item always cites that news item as source 1.
- Only real URLs that were actually read. No source, no number.
- When 2–8 numbers with the same unit carry the argument, show them as one bar chart:
  `{% include chart.html id="…" %}` in the text, data in front matter `charts:`
  (id, title, unit, source = number in `sources` or `source_text`, note, bars of label/value).
  Values copied from the text, never derived for the chart. Every chart says where its data came
  from; Miguel's own data says "own measurement" or links the repo.
- No chart for the sake of a chart: one comparison, one chart.
