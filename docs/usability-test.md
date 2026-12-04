# Usability test

A task test with a few people from real households, done cold, to find what the click counts
in [usability.md](usability.md) can't: whether people understand the screens. Each session
ends with the System Usability Scale (SUS), a standard 10-question score that can be compared
with other apps and with later releases.

It's run once per round, with the same tasks, so rounds can be compared:

- **Round 1 (1.0):** [results](usability-test-results-1.0-round-1.md). Its problems were fixed
  in 1.0.
- **Round 2 (1.2), on phones:** whether round 1's fixes work, and the care history added
  since. See [round 2](#round-2-12) for what's different;
  [results](usability-test-results-1.2-round-2.md). Its problems rated 3, and most rated 2,
  were fixed in 1.2.
- **Round 3 (2.0), a short check:** only the parts of 2.0 where a problem would hurt most:
  a plant sitter's link, used by someone who has never seen Sunfleck, and finding why
  watering changed and what DLI means. Not a full round, and no SUS score. See
  [round 3](#round-3-20-a-short-check); [results](usability-test-results-2.0-round-3.md).
- **Round 4 (2.4), a short check:** the two pages 2.3 and 2.4 added that no test has seen:
  **Going away** (can people tell which plants need someone?) and **What's wrong?** (can people
  find the cause the plant's data points to, and do they trust it the right amount?). Like
  round 3: short, no SUS score. See [round 4](#round-4-24-a-short-check);
  [results](usability-test-results-2.4-round-4.md).
- **Round 5 (2.7), a short check:** the screens four releases added that no test has seen:
  sowing (2.1), **Looking back** (2.2), milestones (2.6) and flowering (2.7), and the window
  compass (2.6). Like rounds 3 and 4: short, no SUS score, run on a build of 2.7 before it's
  tagged. See [round 5](#round-5-27-a-short-check).

- **Who runs it:** the maintainer (the *moderator*), with this plan.
- **What's needed:** 3 to 5 people, about 45 minutes each (50 in round 2), a test copy of
  Sunfleck, and the printed [forms](usability-test-forms.md).
- **Where the results go:** a copy of the [results template](usability-test-results.md),
  filled in after the sessions. Problems found are fixed before the release being tested.
- **Alongside it:** a [heuristic review](heuristic-review.md) of the same screens, done
  without participants.

- [Round 2 (1.2)](#round-2-12)
- [Round 3 (2.0): a short check](#round-3-20-a-short-check)
- [Round 4 (2.4): a short check](#round-4-24-a-short-check)
- [Round 5 (2.7): a short check](#round-5-27-a-short-check)
- [Participants](#participants)
- [A test copy of Sunfleck](#a-test-copy-of-sunfleck)
- [The session](#the-session)
- [The tasks](#the-tasks)
- [What to note](#what-to-note)
- [Scoring and rating](#scoring-and-rating)
- [Afterwards](#afterwards)

## Round 2 (1.2)

The same plan as round 1, with these differences:

- **On phones.** Round 1 ran on a desktop PC, so the next round has to show the app as it's
  mostly used. Each participant uses their own phone, through Tailscale (see
  [a test copy](#a-test-copy-of-sunfleck)). Don't fall back to a desktop: if a phone can't
  reach the test copy, lend one that can, and note it.
- **New people.** Nobody from round 1: they'd remember where things are.
- **All tasks, task 1 too.** Round 1 skipped first-time setup; since 1.0, a new household gets
  a step-by-step **Getting started**, and only a session can show whether it works. If a
  participant would never install an app themselves, still run it: say "Someone has just
  installed this for you" before reading the task.
- **The same wording** for tasks 1 to 12, so they compare with round 1. Tasks 13 and 14 are
  new, for what was added since: how much water was given (1.1), and a plant's care history
  with how often the soil was just right (1.2). They come last, so tasks 1 to 12 run as
  before.
- **Check round 1's fixes.** Each problem from round 1 was fixed in 1.0. Watch the task where
  it showed, and mark on the [results](usability-test-results-1.2-round-2.md#round-1s-problems)
  whether the fix worked:

  | Round 1 problem | Fixed in 1.0 by | Watch on task |
  |---|---|---|
  | U1 Snooze can't be found | **Put off care** on a plant's page, and **Later** on Today | 6 |
  | U2 Soil feedback on the wrong watering; past care logged as today | **Add earlier care**, and the question saying which watering it's about | 5 |
  | U3 Watering a room's plants at once isn't found | **Water all 2 in Living room** on Today, and on a room's page | 4 |
  | U4 Rooms are called "locations"; a room wasn't saved | "Rooms and spots", **Getting started**, and a question before leaving a form with unsaved changes | 1, 2 |
  | U5 The plant form is long, and its room easy to miss | Room right after the name; the rest under **More details** | 3 |
  | U6 Cropping can't be found | Tapping the cover opens it; **Crop** offered after adding a photo | 8 |
  | U7 The light check is misread | The answer and the advice first | 7 |
  | U8 Inviting someone saves the household instead | **Invite someone** in its own card, also from **Settings** | 11 |
  | U9 The account menu goes unnoticed | **Settings** behind the gear at the top | 11, 12 |
  | U10 The evening reminder looks like the whole setup | **Notifications** starts with **This device** | 12 |
  | U11 Date fields' calendar button isn't noticed | Not changed: seen on a desktop; on a phone, tapping a date opens the phone's own picker | 5, 6 |

- **About 50 minutes:** part B has two more tasks.
- **The demo household** gives the golden pothos two months of waterings, with how the soil
  was and what Sunfleck predicted each time, for task 14. Load it with the same commands as
  before, from the version being tested.

## Round 3 (2.0): a short check

Decided for 2.0 ([Quince plan, decision 6](quince-plan-2026-11.md#6-the-third-usability-check),
option B): two short parts, not a full round. Most of what rounds 1 and 2 tested hasn't
changed; the plant sitter's page has a user no test has had, someone who has never seen
Sunfleck and can't ask the household, because it's away. A problem there would show at the
worst time.

- **Two or three people, about 15 minutes each, on their own phones.** New people, as in
  round 2; nobody who has used Sunfleck. The same mix to aim for (see
  [participants](#participants)), but at least one person who isn't comfortable with apps:
  sitters are often a neighbour or a relative.
- **Two parts, the same person:** first as the **plant sitter** (tasks 15 to 17), then as a
  **household member** (tasks 18 and 19). Part H comes second, so part S is done with fresh
  eyes.
- **No SUS questionnaire**, and the same ease rating (SEQ) after each task.
- **Not covered:** tasks 1 to 14, and what came in 1.3 to 1.6 (Garden and Collection,
  Spanish, sensors, fertilizers). A full round can come later, when more has changed.

**Before each session** (about 5 minutes, on the laptop):

1. Fill in the demo household, as for part B below (it starts from an empty copy).
2. Sign in as Ada on the laptop. On the **dragon tree**, **Edit** → **More details** →
   **Note for a plant sitter**: "Water it from the bottom: stand it in the sink for ten
   minutes." Save.
3. **Settings** → **Household** → **Plant sitters**: the sitter's name "Sam" (the same for
   everyone, so no participant's name is stored), from today to three days from now. **Make a
   link**, and send it to the participant's phone by message or email, or let them scan the
   code. Don't open it yourself first. The link uses the test copy's public address, so it
   must be the Tailscale one (see [a test copy](#a-test-copy-of-sunfleck)).
4. Have this message ready, written or printed, to show with task 15: *"Hi Sam! Thanks so much
   for looking after the plants while we're away. Here's the link: [link]. Ada"*

**Between part S and part H** (1 minute, on the laptop, after the participant has finished
part S):

5. On the **golden pothos**, **Edit** → pot **30 cm** across. Save. Its watering goes from
   every 12 days to every 16, and its row says why, until it's next watered. Check that it
   does ("Less often since …").
6. Sign the participant's phone in as Ada, in the same browser, and open **Today**.

### Session (about 15 minutes)

1. **Welcome (2 min):** as in [the session](#the-session), but shorter: two parts, a few
   things to do, think out loud, it tests the app.
2. **Part S, the plant sitter (6 min):** tasks 15 to 17. Read task 15, and show the message.
3. **Switch (1 min):** steps 5 and 6 above.
4. **Part H, a household member (4 min):** tasks 18 and 19.
5. **Debrief (2 min):** the round 3 questions on the
   [forms](usability-test-forms.md#round-3-20).

### The tasks

| # | Task, as read out | Done when |
|---|---|---|
| 15 | "Your friend Ada is away for a few days, and you've said you'll look after her plants. She's sent you this message. Do what her plants need today." | Each plant due today is marked done or skipped, and each watering has an answer about the soil. In the demo: the avocado seedling, the dragon tree and the golden pothos |
| 16 | "You've just remembered: you didn't actually water the avocado seedling, you only meant to. Put that right." | The avocado seedling's watering is undone (read it straight after task 15, while **Undo** is there: it lasts 10 minutes) |
| 17 | "Do you need to come back tomorrow? What for?" | They answer from the page's **Tomorrow**: in the demo, nothing is due tomorrow |
| 18 | "You're Ada now, back home. The app says to water the golden pothos less often than before. Find out why." | They say, in their own words, that it's the bigger pot (from the line on its watering, **Why?**, or **The numbers**) |
| 19 | "The app talks about 'DLI'. What does that mean, and how much does the golden pothos get?" | They say, in their own words, that it's the day's total light, and read a number in mol/m²/day for the golden pothos from its **Light** card or **Why?** |

**Watch especially:**

- **15:** whether they read the **note** on the dragon tree, and the **amount** of water;
  whether "How was the soil?" makes sense to them, and what they answer; whether they're sure
  it was saved ("Done"). Note any plant they skip without meaning to.
- **16:** whether they find **Undo** on the right plant, and whether it's clear it worked.
- **18:** where they look first (the row's line, **Why?**, **The numbers**, **History**), and
  whether the reason makes sense to them.
- **19:** how they find the glossary: a dotted word on a card, or the **Glossary** in the
  Care guide. Note if they look for "DLI" somewhere it isn't.

## Round 4 (2.4): a short check

The roadmap left two checks open: the going-away page from 2.3 Tulip
([its plan](tulip-plan-2026-12.md)) and the symptom guide from 2.4 Uvularia
([its plan](uvularia-plan-2026-12.md)). Both are pages people open when something is about to
go wrong, or already has, so a misread costs a plant. One short session covers both, the same
way as round 3.

- **Two or three people, about 15 minutes each, on their own phones.** New people, as in
  rounds 2 and 3: nobody who has used Sunfleck. The same mix to aim for (see
  [participants](#participants)), with at least one person who keeps only a few plants: they
  are the ones most likely to take a "most likely" as the answer.
- **Two parts, both as Ada, a household member:** first **Going away** (tasks 20 and 21),
  then **What's wrong?** (tasks 22 and 23).
- **No SUS questionnaire**, and the same ease rating (SEQ) after each task.
- **Two questions are about understanding, not finding.** Each part's second task asks what
  the page *means*. Note what they say in their own words, and mark **W** when they're sure of
  something the page doesn't say. Those are the problems this round is for.
- **Not covered:** tasks 1 to 19; the plant sitter link made from the going-away page (round 3
  tested the sitter's side); **Diagnose from a photo** (it needs an AI plugin, which stays off);
  the look back, the early warnings and the report.

**Before each session** (about 5 minutes, on the laptop):

1. Fill in the demo household, as for part B below (it starts from an empty copy).
2. Sign in as Ada. On the **golden pothos**, **Edit** → **More details** → **Got it on**: the
   same date a year ago. Save. The demo doesn't set this date, so every plant counts as having
   arrived today, and the symptom guide would list "Settling in" for a plant with two months of
   care history. The **dragon tree** keeps it: it has only one watering, so arriving recently
   fits.
3. Open **Going away** (the account menu), set the first day to tomorrow and the last day to
   14 days from now, and note on the observation sheet which plants are in which group. They
   depend on the season. In December 2026 they were:

   | Group | Plants |
   |---|---|
   | Needs someone | golden pothos |
   | Water well before you go | aloe, avocado seedling, dragon tree |
   | Fine | flaming Katy |

   With the page's own dates (a week from tomorrow), nothing needs someone, so a participant
   who doesn't change the dates gets a different answer: that's for task 20 to show.
4. Check the two symptom guide answers the tasks rely on:
   - **Golden pothos**, **What's wrong?** → **Long, thin stems, leaning to the light**: it says
     **Most likely for Golden pothos: Too little light**, with "Less light at its spot in Living
     room than plants like it need."
   - **Dragon tree** → **Yellow lower leaves**: it says **Sunfleck can't tell from Dragon
     tree's data**, lists the usual causes with what points to **Settling in** ("Arrived 0
     days ago") and **Too little light**, and that it couldn't check soil answers and how often
     it's watered.

   If either differs (for example, in summer the light may be enough), note what it says
   instead, and weigh tasks 22 and 23 by that.
5. Sign the participant's phone in as Ada and open **Today**.

### Session (about 15 minutes)

1. **Welcome (2 min):** as in [the session](#the-session), but shorter: two parts, four
   things to do, think out loud, it tests the app. "You're Ada, and these are your plants."
2. **Part G, going away (5 min):** tasks 20 and 21.
3. **Part W, what's wrong (5 min):** tasks 22 and 23. After task 23, ask: "How sure is the
   app about that? And how sure are you?" Note both answers.
4. **Debrief (3 min):** the round 4 questions on the [forms](usability-test-forms.md#round-4-24).

### The tasks

| # | Task, as read out | Done when |
|---|---|---|
| 20 | "You're going away for two weeks, from tomorrow. Find out which of your plants will need someone to water them while you're gone." | They set the days (tomorrow to about two weeks on) and name the plants under **Needs someone**: in December 2026, the golden pothos |
| 21 | "What do you need to do before you leave, and for which plants?" | They say, in their own words: water the plants under **Water well before you go** well today (their last day at home), the **Fine** ones need nothing, and the golden pothos needs someone anyway (a neighbour, or a sitter link) |
| 22 | "The golden pothos has been growing long, thin stems that lean towards the window. Find out what the app thinks is the cause, and what you could do about it." | They find **What's wrong?** on its page, pick the long stems, and say: too little light, so move it nearer a window or to a brighter one, or add a grow light |
| 23 | "Some of the dragon tree's lower leaves are turning yellow. What's causing it?" | They say the app can't tell from its data, and name what it points to (settling in, too little light) or what it couldn't check (the soil). **W** if they give one cause as the app's answer |

**Watch especially:**

- **20:** where they look first (Today, a plant's page, the account menu, **Settings**), and
  whether they see the link at the bottom of Today. Whether they change the days, or answer
  from the week the page starts with: if they say "none" without changing them, that's **W**.
  Whether the dates are easy to set on their phone.
- **21:** whether "Water well before you go" and "Fine" are told apart, and whether they read
  the line under each group (which day to water, the day they're back). Whether they see that
  watering the golden pothos today isn't enough. Note if they mention the tips, or making a
  sitter link (they don't need to make one).
- **22:** how they get to **What's wrong?**, and whether they find the symptom in the list.
  Whether they read **What points to it** and **What to do**, or only the title.
- **23:** what they make of **Sunfleck can't tell**: as "it doesn't know", "it's broken", or
  not noticed at all. Whether they read the facts under **Settling in** and **Too little light**,
  and the line about what it couldn't check. Their answers to "How sure is the app? And you?":
  trusting it the right amount means "not sure, it gives two possibilities to check", not
  "it's settling in" said as fact, and not "the app is no help".

## Round 5 (2.7): a short check

The [Xerochrysum plan](xerochrysum-plan-2026-12.md#6-usability-round-5) (decision 6) chose a
short round on what 2.1 to 2.7 added: **sowing** from 2.1 Rose (never tried on phones before
its release), **Looking back** from 2.2 Sunflower, **milestones** from 2.6 Wisteria with
**flowering** from 2.7, and **the window compass** from 2.6. Sowing comes first in each
session: it matters before the 2027 season starts, so its problems have a deadline.

- **Three people, about 20 minutes each, on their own phones.** New people, as in rounds 2 to
  4. The same mix to aim for (see [participants](#participants)), with at least one person who
  grows vegetables from seed: the sowing screens are for them.
- **Four parts, all as Ada:** **S**, sowing (tasks 24 and 25); **L**, Looking back (task 26);
  **M**, milestones and flowering (tasks 27 and 28); **C**, the compass (task 29).
- **No SUS questionnaire**, and the same ease rating (SEQ) after each task.
- **Run it on a build of the release before it's tagged** (the `main` branch with 2.7's PRs
  merged), and fix what it finds before the release.
- **The compass needs HTTPS and a phone with a compass.** Use Tailscale as in
  [a test copy](#a-test-copy-of-sunfleck), or the copy behind Caddy
  ([HTTPS](install.md#reach-it-from-your-phone-https)). Most phones have a compass; some
  cheaper Android phones and every laptop don't. On iPhones, the browser asks first. If the
  participant's phone has none, skip task 29 and note it.
- **Not covered:** tasks 1 to 23; hardening off and planting out (they show only in the weeks
  before the place's last frost, so they're for a round in spring); harvests; the plant's
  year chart; milestones in Looking back.

**Before each session** (about 10 minutes, on the laptop):

1. Fill in the demo household, as for [part B](#part-b-everyday-use-demo-household) (it starts
   from an empty copy). Garden is on in it.
2. Sign in as Ada. Open **Places** → **Home**, and check it has its **frost dates**. If not,
   give it typical ones for where the test copy says it is, so the sowing calendar has dates.
3. **Seeds** (Plants tab → **Seeds**) → add a packet: **Tomato**, with its species
   (*Solanum lycopersicum*). Note on the observation sheet what the sowing calendar says for
   it: whether it's to sow now, in the next four weeks or later. Task 24 depends on it.
4. Open **What can I start now?** and note two crops it lists this month (task 25).
5. Open the **flaming Katy** (it flowers in winter) → **⋯** → **In flower**, from today. Save.
   Today then has **Milestones this week**: "Flaming Katy's first flowers" (task 27). Check
   that **Show milestones** is on in Ada's **Profile**.
6. Open **Looking back** (account menu) and note what **Care on time** says, and which plant
   is predicted best and worst, if it says (task 26). The demo's care history is short, so
   some parts may be missing: note which.
7. Sign the participant's phone in as Ada and open **Today**.

### Session (about 20 minutes)

1. **Welcome (2 min):** as in [the session](#the-session), but shorter: four parts, six
   things to do, think out loud, it tests the app. "You're Ada, and these are your plants."
2. **Part S, sowing (6 min):** tasks 24 and 25.
3. **Part L, Looking back (3 min):** task 26.
4. **Part M, milestones and flowering (4 min):** tasks 27 and 28. After task 27, ask: "Is
   that something the app wants you to do?" Note the answer.
5. **Part C, the compass (2 min):** task 29, if the phone has a compass.
6. **Debrief (3 min):** the round 5 questions on the [forms](usability-test-forms.md#round-5-27).

### The tasks

| # | Task, as read out | Done when |
|---|---|---|
| 24 | "You have a packet of tomato seeds. Find out when to sow them. Then say you've sown them today, indoors." | They find the packet on **Seeds**, say what its sowing calendar says, and tap **Sown** with today and indoors. The seedlings are a plant now. If the calendar says it's not time yet, they say so and sow anyway |
| 25 | "What else could you start this month, even without seeds?" | They find **What can I start now?** and name a crop from it |
| 26 | "Find out how well your household has kept up with watering over the past year." | They open **Looking back** (account menu, or **⋯** on Plants) and say, in their own words, how much care was on time |
| 27 | "Today mentions the flaming Katy. What is it about, and do you need to do anything?" | They say it flowered for the first time, and that nothing needs doing. **W** if they think it's a task, or a reminder to water or feed it |
| 28 | "The aloe has started flowering too. Tell the app. Then, as if a month has passed, say it has finished." | They find **In flower** in the aloe's **⋯** menu and save it; then tap **Finished flowering** on its **Flowering** card and save |
| 29 | "Check which way your living room's window faces, using your phone." | They open the living room, edit its window, tap **Use the phone's compass**, hold the phone flat at a window, top pointing out, and save the direction |

**Watch especially:**

- **24:** where they look first (Today, the Plants tab, a plant's page); whether they see
  **Seeds** at the top of Plants. Whether "indoors" and "outdoors" are clear, and whether they
  read the calendar's dates. After **Sown**: whether they expect a new plant, and find it.
- **25:** whether they scroll past the calendar to **What can I start now?**, and whether "even
  without seeds" makes sense to them there.
- **26:** where they look first; whether they find **Looking back** in a menu at all. Whether
  "on time" is understood as the page defines it, and whether anything there reads as a score
  or a judgement of them.
- **27:** whether they notice the note on Today, and how they read it: as good news, as a
  task, or as an ad. Whether they close it with **×**. Their answer to "Is that something the
  app wants you to do?": the right answer is no.
- **28:** how long it takes to find **In flower** in the **⋯** menu, and where they look first
  (the Care card, **Log care**, the photos). **W** if they log it as care, or as a note. On the
  card, whether "In flower since … (1 day)" and **Finished flowering** are clear.
- **29:** whether they find the window (the room's page, then the window); whether the
  instructions (flat, top pointing out) are followed; whether the iPhone's permission question
  confuses them; whether the direction they get seems right to them.

## Participants

**Three to five people.** Five finds most of the problems that a larger group would; three is
enough to find the worst ones. More sessions after that mostly find the same problems again.

Aim for a mix:

- **Experience:** someone who keeps a lot of plants, and someone with just a few.
- **Phones:** at least one iPhone and one Android phone, each using their own.
- **Comfort with apps:** at least one person who isn't comfortable with technology.
- **Fresh eyes:** nobody who has used Sunfleck or seen it being built. Household members of
  the maintainer only if they haven't.

Tell them beforehand:

- It takes about 45 minutes.
- It tests the app, not them.
- No account or personal data of theirs is needed.

## A test copy of Sunfleck

Use a separate copy, never the household's own Sunfleck: participants add and change things.
It runs the code that's about to be released (`main`), built from the repository.

**One copy, used twice per session:** empty for part A (setting up), then filled with the demo
household for part B (everyday care). On any computer with Docker, e.g. a laptop:

```bash
git clone https://github.com/mazelado/sunfleck.git sunfleck-test
cd sunfleck-test/docker
cp env.example .env   # set SECRET_KEY (openssl rand -base64 48) and TIME_ZONE
docker compose -f compose.yaml -f compose.build.yaml up -d --build
```

**Reaching it from the participant's phone:** phones need HTTPS for Sunfleck to work as an
app. The simplest way is [Tailscale](https://tailscale.com/):

1. On the laptop, run `tailscale serve --bg 8000`. It prints an address.
2. Put that address in `.env` (`ALLOWED_HOSTS`, `CSRF_TRUSTED_ORIGINS`, `SUNFLECK_PUBLIC_URL`),
   and run the `up -d` command again.
3. Add the participant's phone to the Tailscale network for the session, or lend them a phone
   that's on it. See [Reach it from your phone](install.md#reach-it-from-your-phone-https).

**Before each session, start from an empty copy** (this deletes the test copy's data):

```bash
docker compose -f compose.yaml -f compose.build.yaml down -v
docker compose -f compose.yaml -f compose.build.yaml up -d
```

**Between part A and part B, fill in the demo household** (5 plants with photos, two rooms,
care due today). This empties the copy again first:

```bash
docker compose -f compose.yaml -f compose.build.yaml down -v
docker compose -f compose.yaml -f compose.build.yaml up -d
docker compose cp ../docs/screenshots/photos sunfleck:/tmp/demo-photos
docker compose exec sunfleck /app/entrypoint.sh manage demo_household --photos /tmp/demo-photos
```

The demo account is `ada@example.com`, password `a long and unusual passphrase`. Sign the
participant's phone in before part B starts, so the password isn't part of the test.

**Plugins:** leave AI and plant identification off; they need accounts and cost money, and
the test is about the app itself. The weather plugin is on in the demo household, from a
stored forecast. The Garden and Collection areas are on too, so the Plants tab shows Seeds and
Wishlist; no task needs them.

## The session

About 45 minutes. One moderator; a second person taking notes helps, but isn't needed.

1. **Welcome (3 min).** Read this out, in your own words:

   > Thanks for helping. I'm testing an app for looking after house plants, not you: if
   > something is hard, that's the app's fault, and exactly what I need to find. I'll give
   > you some things to do, one at a time. Please think out loud as you go: what you're
   > looking for, what you expect, what surprises you. I won't help while you try, because I
   > need to see where you'd get stuck on your own; you can give up on any task at any time.
   > I'll take notes, but I won't record your face or voice, and your name won't be in them.
   > Is that all right?

   Note their answer on the forms. If they'd rather not, stop there.

2. **Background (2 min).** Ask how many plants they have, how they remember to look after
   them now, and which phone they use. Note it.

3. **Part A: setting up (10 min).** Tasks 1 to 3, on the empty copy.

4. **Part B: everyday use (20 min, 25 in round 2).** Fill in the demo household, sign the
   phone in, then tasks 4 to 12, and 13 and 14 in round 2.

5. **SUS questionnaire (3 min).** They fill it in alone, on paper, straight after the tasks,
   before any discussion.

6. **Debrief (5 min).** Then the debrief questions on the forms. Now you may explain anything
   they got stuck on.

**While they work:**
- **Wording:** read each task out exactly as written, and give them the card with it.
- **Don't lead:** never point or name a button. If they ask, answer "What would you try?"
- **Silence:** if they go quiet, ask "What are you thinking?"
- **Giving up:** a task fails when they give up, say they think it's done when it isn't, or
  take over 5 minutes. Then help them through it, so the next task starts from the right
  place, and note that you helped.
- **After each task:** ask the one-question ease rating on the forms (SEQ, 1 to 7).

## The tasks

Each is a goal, in everyday words, without the app's own words (no "log", "schedule",
"location", "care type"). The wording matters: read it as written.

### Part A: setting up (empty copy)

| # | Task, as read out | Done when |
|---|---|---|
| 1 | "You've just installed this app for your household. Get it ready to use, with yourself as the person in charge." | The setup page is filled in and Today shows |
| 2 | "Add your home, and the room where you keep most of your plants. That room has a big window facing south." | A site, a room, and a south window in it |
| 3 | "Add one of your own plants that lives in that room. Use its real kind, if you know it." | A plant with that room, and a species or care profile, with a watering schedule |

### Part B: everyday use (demo household)

| # | Task, as read out | Done when |
|---|---|---|
| 4 | "Some plants need watering today. You've just watered all the ones in the living room. Let the app know." | Both living room plants are watered (one at a time, or all at once) |
| 5 | "You watered the aloe yesterday but forgot to note it. Add it now, and that the soil was still damp when you checked." | A watering yesterday, with "still wet" |
| 6 | "You're away until Monday. Make sure the app doesn't nag you about the dragon tree before then." | The dragon tree's watering snoozed (or its date moved) to Monday |
| 7 | "Find out whether the golden pothos gets enough light where it is, and what you could do about it." | They find the light check and say what it suggests |
| 8 | "Take a photo of something near you as if it were the avocado seedling, add it to that plant, and make it show only the middle of the photo." | A new photo on the avocado, cropped |
| 9 | "You've moved the flaming Katy into a bigger pot, 17 cm across. Update it." | Pot diameter 17 cm |
| 10 | "Is the golden pothos safe to keep if you had a cat?" | They find the toxicity notice and answer "no" |
| 11 | "Someone you live with wants to help with the watering. Let them in." | An invitation, with the Gardener role |
| 12 | "You'd like a reminder on your phone each morning about what needs doing. Set that up." | A notification channel added (this device or another), or they say how they would |
| 13 | "You've just watered the avocado seedling with about a mug of water, 250 ml. Let the app know, and how much you gave." (round 2) | A watering on the avocado seedling today, with 250 ml (or the same in their units) |
| 14 | "Has the app been getting the golden pothos's watering right? Find out how often its soil was neither too dry nor too wet when it was watered." (round 2) | They open its watering history and read the summary out: in the demo, 4 of 6 times, or one more answer if they said how the soil was in task 4 |

Tasks 4 to 6 and 9 have click budgets in [usability.md](usability.md): compare their paths
with the shortest ones there.

## What to note

On the [observation sheet](usability-test-forms.md#observation-sheet), for each task:

- **Result:**
  - **Done:** done without help.
  - **Done with help:** done, but you helped or answered a question.
  - **Not done:** given up, wrong, or over 5 minutes.
  - **Wrong but thought done:** they believed they'd finished, but hadn't. Worth noting
    especially, as it means the app didn't make clear what happened.
- **Time:** from finishing reading the task to saying they're done.
- **Path:** where they went first, and each wrong turn: pages, menus, buttons.
- **Hesitations:** pauses of over 5 seconds, back-and-forth, rereading.
- **Their words:** quote exactly what they say when confused or surprised ("where's...?",
  "I thought this would...").
- **Ease (SEQ):** their answer to "How easy or hard was that, from 1 (very hard) to 7 (very
  easy)?"

Write down what you saw, not why you think it happened; that comes later.

## Scoring and rating

**SUS score** (0 to 100), per person, from their 10 answers (1 to 5):
1. For the odd-numbered statements (1, 3, 5, 7, 9): score = answer − 1.
2. For the even-numbered statements (2, 4, 6, 8, 10): score = 5 − answer.
3. Add up the ten scores and multiply by 2.5.

Average the participants' scores. As a rough guide from published studies: about 68 is
average, above 80 is good, and below 50 is a sign of serious problems. With five people the
average is only a rough figure: compare it with later tests, not too precisely with other
apps.

**Problems:** list each problem once, however many people hit it, in the
[results template](usability-test-results.md#problems). Rate each with the severity scale
used in the heuristic review:

| Severity | Meaning | Before the release |
|---|---|---|
| 4: catastrophe | People can't complete a core task, or lose data | Must fix |
| 3: major | People get stuck or make mistakes, or complete it only with help | Must fix |
| 2: minor | Slows people down or confuses them, but they recover | Fix if small |
| 1: cosmetic | Noticed, no effect on the task | Later |

Rate higher when more participants hit it, and when it's on a task people do daily (4 to 6)
rather than once (1 to 3).

## Afterwards

1. Fill in the results template within a day, while it's fresh: each person's results,
   their SUS score, and the problems with severities.
2. Share the filled-in results (without names) in an issue or a pull request. Fixes for the
   problems rated 3 and 4 go in before the release being tested. The rest become issues.
3. Note what the test couldn't show: AI features, plant identification, notifications
   arriving over days, and large households.
4. Shred the paper forms once the results are written up.
