# Weekly post routine

One post a week on https://techmiguel.github.io/blog/. Short, direct, human, in Miguel's voice (`STYLE.md`).

## Monday — propose (Claude)

1. Read `STYLE.md`, the last posts in `_posts/`, `BACKLOG.md`, `_projects/`, `_drafts/` and `lab/`.
2. Propose **3–5 topics** in Spanish, in a file `tools/weekly-post/proposals/YYYY-Www.md`. For each one:
   - working title (English, as it would be published),
   - the hook in one line: the mistake, the number or the surprise,
   - the source material (file / repo / measurement it relies on),
   - primary SEO keyword,
   - effort: **ready** (material exists) or **needs Miguel** (a photo, a measurement, an opinion).
3. Mark one as the recommendation, and say why in one sentence.
4. Do not repeat a topic published in the last 8 weeks; prefer the ones with real data.
5. Email Miguel (Gmail `send_message`, to his own address, `htmlBody` from
   `python3 email/make_email.py proposals/YYYY-Www.md <his address>`) with subject
   `Blog semanal YYYY-Www: elige el tema de esta semana`. Each topic has an
   **Aceptar** button: a mailto that opens a reply with subject
   `[Blog semanal YYYY-Www] Acepto tema N`; he only presses Send.

## After the pick — draft (Claude)

A pickup task runs every weekday evening. It searches Gmail for
`subject:"Blog semanal" ("Acepto tema" OR "Tema propio" OR "Publica" OR "Cambios") -label:blog-procesado newer_than:10d`,
handles each message, and labels it `blog-procesado` so it is never handled twice.
The topic details come from the Monday email of the same week (its proposals are also
in the email body), so the pickup does not depend on any branch.

1. Write the post in `_drafts/<slug>.md` with full front matter (`title`, `description`, `tags`; `date` is added on publish).
2. 500–800 words, structure and habits from `STYLE.md`. Only numbers that exist in the sources.
3. Run the checklist below.
4. Commit and push; email Miguel the draft (rendered HTML, in the thread of the Monday
   email) with the branch name, and two buttons: **Publicar** (mailto, subject
   `[Blog semanal YYYY-Www] Publica`) and **Pedir cambios** (subject `... Cambios`, body
   for his notes).

## Draft done — repo link check (Claude)

Only **after** the draft exists: check if one of Miguel's repos is a natural reference (the board, the firmware, the script, the log the post talks about).
- Link it if the post talks about that code or hardware directly; one link, in context, not a "check out my repo" line.
- If the connection is weak, **do not link**. Say so in the summary ("sin enlace a repo: no aplica").
- List the repos with `list_repos`, attach the candidate read-only with `add_repo` and verify the file or path exists before linking to it. A `_drafts/` project page is not published yet: never link to it.

## Publish (Miguel approves)

1. Miguel reads the draft and says "publica" (button or chat), or asks for changes.
2. Move it to `_posts/YYYY-MM-DD-<slug>.md`, add `date: YYYY-MM-DD HH:MM:SS -0400`.
3. Add the "Next / Before this" link in the previous post if there is a real thread.
4. Commit, push to the working branch and open a PR; merging it to `main` publishes on GitHub Pages.
   Email Miguel the PR link: his merge is the final click.
5. Log the post in `BACKLOG.md` under *Published*.

## Checklist before showing a draft

- [ ] Title says something concrete, ≤ 60 chars if possible, contains the keyword.
- [ ] Description 140–160 chars.
- [ ] Opening goes straight to the situation.
- [ ] At least one real number with units; nothing invented.
- [ ] Says what failed or what is still untested.
- [ ] Measured vs assumed is explicit.
- [ ] Internal links point to pages that exist (`_posts`, `_projects`, `lab`), not to `_drafts`; repo link only if it is natural.
- [ ] No words from the "Avoid" list in `STYLE.md`.
- [ ] Reads aloud in under 5 minutes.

## Review page

https://claude.ai/artifact/F4G1hZmiTnsSQYpz5scVwE — source in `review/index.html`.

- Shows each week's topics, the draft rendered, SEO meters (title, description, words) and a history.
- **Aceptar**, **Publicar** and **Pedir cambios** fire the pickup scheduled task right away
  (`fire_trigger`, with the request as extra text) and record the decision in the page's db.
- Data: db document `weeks/<YYYY-Www>` (`topics`, `recommended`, `recommendedWhy`, `choice`,
  `status`, `draft{title,description,tags,markdown,branch,path,repoNote,pr}`, `log[]`).
  The Monday task creates it; the pickup task updates it after every step.
- The email buttons keep working as a fallback.

### Lite page (iPhone app)

https://claude.ai/artifact/8R8ot4fkrSfvzDpNK53k3W — `review/lite.html`, built by `review/build_lite.py`
from `review/weeks/*.json`. No capabilities, so it opens on app versions that cannot run the db
page (iOS 26.1). Its buttons prepare the reply email (open in Mail, or copy). The tasks rebuild and
republish it after every change.

## Review page v3 (current)

Black and white, one column, three tabs: **Ideas · Noticias · Posts**, and **+** to write freely.
Every entry carries a geometric glyph; every post gets its own cover (one idea, 1–5 shapes, no text).

- Tap an idea or a news item → full reader (news: summary, reflection, link to the source).
  One button: **Escribir post**. Claude writes it in the page (`sample`), streams it, draws the
  cover and saves it to `posts/<id>`. No waiting on a scheduled task.
- **Otras ideas** regenerates the ideas in the page from `corpus/main` (voice guide + repo
  material + published posts, built by `build_corpus.py`).
- **+** → write in any language → **Convertir en post**: translated to English, Miguel's ideas
  kept, no facts added, SEO title/description/tags/slug.
- A post: **Cambiar** (notes → rewrite in the page) or **Publicar** → fires the pickup task,
  which writes `_posts/`, turns the SVG cover into `assets/img/posts/<slug>.png`, merges, checks
  the URL and marks the post `published`.
- **Noticias** has a search box: Miguel types keywords, the page saves `searches/<id>` and fires
  `Blog semanal: buscar noticias` (trig_01CQT7uCpcZk5nQZRvpGTuah), a task that starts a fresh
  session, searches the web and writes up to 5 results back. His searches and Claude's picks are
  shown in separate sections. **Buscar nuevas** (Claude's picks) uses the same task.

- Posts that use outside data carry inline citations, a **Sources** list and, when numbers are
  compared, one bar chart with its source (`_includes/chart.html`, rules in STYLE.md). The page
  previews both; publishing writes `sources:` and `charts:` into the front matter.

db: `weeks/<YYYY-Www>` (topics, news with `summary`, log), `posts/<id>` (incl. `sources`, `charts`), `corpus/main`.
