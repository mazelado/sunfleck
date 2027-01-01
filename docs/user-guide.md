# Using Sunfleck

Sunfleck keeps track of your plants and tells you when they need care. Its predictions take
into account each plant's type, where it grows, its light, its pot, the season and, outdoors,
the weather, and they get better as you tell it how the soil was.

- [Getting started](#getting-started)
- [Places: homes, rooms and light](#places-homes-rooms-and-light)
- [Plants](#plants)
- [Seeds](#seeds)
- [Harvests](#harvests)
- [Care, and when it's due](#care-and-when-its-due)
- [Sensors](#sensors)
- [The Today page](#the-today-page)
- [Notifications](#notifications)
- [Your household](#your-household)
- [Plugins](#plugins)
- [Export and import](#export-and-import)

## Getting started

Until your household has a plant, **Today** shows these steps and ticks off each one that's
done. Its button opens a step-by-step setup, one question per screen ("Step 2 of 4"). In a new
household, an Admin is first asked what they grow: outdoor and edible plants turn on
[Garden](#parts-of-the-app), and a collection turns on [Collection](#parts-of-the-app);
houseplants need neither. Then: where your plants live, which room or spot the plant is in (and, indoors, whether a window lights it
and which way it faces), which plant it is, and when it was last watered. **Finish** adds the
plant with its suggested routine and opens its page. Each step is saved as you go, so you can
leave and come back where you left off. The steps below can also be done one by one, from
Places and Plants.

1. **Add your home or garden** (Places → Add a home or garden), with where it is on a map.
   That sets its time zone, seasons and, with the weather plugin, its weather.
2. **Add rooms and spots** to it (Places → Add a room or spot): rooms, shelves or garden
   beds, with their windows and grow lights.
3. **Add plants** (Plants → Add a plant): a photo, the species, and where it lives. A place,
   a room, or a window or grow light that isn't there yet can be added from the plant's
   form, without losing what you've typed.
4. **Keep its suggested routine:** once the plant has a species or a care profile, **Remind me
   with the suggested routine** is ticked in its form, and adds when to water and fertilize it.
   Untick it to choose its care yourself on the plant's page.
5. Each day, the **Today** page lists what needs care. Tap the check mark when it's done.

The main pages, **Today**, **Plants**, **Places** and the **Care guide**, are in the tab bar
at the bottom on a phone, and at the top on a wider screen. **Settings**, at the top right,
has your household and inviting people, reminders, care types and, for Admins, plugins
and export. Your profile and signing out are in the account menu, beside it.

On a phone, a page inside another one (a plant, a room, one of the settings) has a back arrow
at the top left, to the page it belongs to, and its rarer actions in the **⋯** at the top
right. Every page also has a link back above its title on a wider screen.

Without a connection to Sunfleck (no signal in the garden, or the server is down or restarting,
also behind a reverse proxy, which answers for it then), the app still
opens, with **Today**, **Plants**, **Places** and the plant pages as they were last loaded on
that phone, and says so at the top: "Offline · last updated at 10:42". What was last loaded is
saved as you go and when you leave or close the app, kept in the browser for 7 days, only while
you're signed in, and deleted when you sign out.

Care done without a connection is kept on that phone: tap **Done**, **Water all**, or log it
from a plant's page as usual, and it says "Kept on this phone", with
**Undo** until it's sent. On Today and on the plant's
page the care shows **Waiting to send** instead of its button, the plant's history lists it at
the top, and the top of the page says how many cares are waiting. They're sent by themselves, in the order they were done and with
the time they were done, as soon as Sunfleck can be reached again, also if the app was closed in
between (it's checked every minute, so a server that comes back is noticed too). Care is never
logged twice, even if it's sent again.

Signing out while care is still waiting (or not sent) asks first: "2 cares haven't been sent
yet. They'll stay on this phone until you sign in again." **Sign out anyway** keeps them on the
phone for you only: they're sent when you sign in again there, and never as anyone else who
signs in on that phone meanwhile.

Sometimes Sunfleck refuses care when it's finally sent: the plant was deleted in the meantime,
say, or your role in the household changed. That care isn't lost: the top of the page says
"Care not sent: 1 · See why", and **Not sent** lists it with the reason. **Send again** once
that's sorted out, or **Discard** it.

## Places: homes, rooms and light

- A **site** is a place with an address: home, an allotment, an office. Its position on the
  map gives its time zone, its hemisphere (so seasons are right), and its weather. It's only
  sent elsewhere by plugins an Admin turns on. (The map itself is loaded from
  OpenStreetMap, which sees the area shown while you pick the spot; you can type the
  coordinates instead.)
- **The Places tab**: with one home, it is that home's page: its rooms and spots, **Add a room
  or spot**, and its frost dates. Each room shows photos of its plants, how much light it has at
  this time of year and, when some of its plants need care today, how many. Rename it, or add
  another home or garden, from its **⋯** menu. With several, the tab lists them, each with its
  rooms and **Add a room or spot**. **Find a spot for a plant** says which rooms suit one of
  your plants.
- A **room or spot** is where plants live in a site: a room, a shelf, a bed or a balcony,
  **indoor** or **outdoor**. Indoors, say which way its window faces, and give its temperature
  range and humidity if you know them; outdoors, how much sun it gets. Its page lists its plants
  with what each needs next: **Water the 2 due** waters those that need it, and **Water all** every
  plant there.
- **Add several rooms** adds up to 12 rooms at once, each with which way its window faces
  (tap a common room, such as Kitchen, to fill in its name). That's all Sunfleck needs to
  estimate a room's light, so it's worth adding every room where a plant could go, not only
  the ones with plants: it can then compare them. A room whose light can't be estimated says
  what's missing: **No window or grow light added**, **Window or light not in use** or, outdoors,
  **Sun not set**.
- **Frost dates**: a site's typical last frost in spring and first in autumn, for sowing and
  planting out. With the weather plugin, Sunfleck estimates them from 20 years of past
  weather; or enter them on the site's page (only the day and month count).
- A **garden bed** is an outdoor spot marked as a raised bed or a bed in the ground. A
  raised bed dries out sooner, so its plants are watered a little more often. With its width
  and length, the watering amount also says how much water the whole bed needs. Garden beds
  are part of [Garden](#parts-of-the-app).
- **Light** indoors comes from **windows** (with the direction they face) and **grow
  lights** (with their brightness and when they're on). Each plant says which reach it, and
  how far it is from each window and below each grow light. Sunfleck estimates how much light
  each plant gets, which changes with the season, and uses it to predict watering.
  Not sure which way a window faces? On a phone or tablet, **Use the phone's compass** in the
  window's form: stand at the window, hold the phone flat with its top pointing out, away from
  anything metal, and tap. The direction it finds is filled in for you to check. It needs
  Sunfleck over HTTPS, and iPhones ask for permission first.
- **Finding the best spot:** in the **Light** card on a plant's page,
  **Find the best spot** compares your windows and grow lights with what its care profile
  likes, through the year: "Bedroom, south window: Good all year, about 4.5 times the light it
  gets now". Each window is taken at the same distance as the plant is from its own (or about a
  metre), and a plant outdoors is compared with spots outdoors. On the wishlist, **Where it
  would do well** does the same for a wish with a species, before you buy it. These are
  estimates. **Find a spot for a plant**, on the Places tab, asks the same for any of your
  plants. With fewer than three rooms to compare, it asks you to add the others.
- **A grow light's brightness** is measured at a distance below it: about 30 cm for the
  typical figures to choose from. If you enter its exact brightness, say where it was
  measured too, as on its box or spec sheet ("600 at 45 cm"). A plant nearer the light gets
  more, and one further away less. Without a distance, a plant is taken to be where the
  brightness was measured.
- **Is it bright enough?** A plant's **Light** card says whether it gets enough light now,
  and suggests moving it or adding a grow light when it's too dim. When its light is outside the
  range its care profile likes, you can note that you tried something, or put it aside
  ([how that works](#what-sunfleck-noticed)). Then the same steps as the
  care cards: **Why?** shows the windows and grow lights that reach it and what each gives it
  now (for a plant outdoors, that it comes from its spot's sun); **The numbers** compares the
  light at its spot with what it likes in each season, in words (dim, medium, bright, very
  bright) with the numbers beside them, and gives its care profile's range in DLI, which is for spring and
  autumn: Sunfleck expects more in summer and less in winter. A room's
  page shows each window's light through the year the same way. Light is the day's total
  (DLI, in mol/m²/day), estimated for a typical day: about 5 is dim, 10 medium, 20 bright.
  With a light sensor chosen for the plant, **Measured** (also at the end of the numbers)
  shows the light it measured, next to the estimate ([Sensors](#sensors)).

## Plants

- A plant has a **name**, a **species** (search by common, scientific or older names) and a
  **care profile**, which comes with its species. Choose another care profile if it needs
  different care, or if you don't know the species. The **Care guide** describes each profile,
  with those of your own plants first and the rest in groups, such as **Succulents and cacti**;
  **Indoor** or **Outdoor** above the list shows only those, and the search finds plants and
  profiles ("succulent"); **All kinds** marks a whole genus. Its seasons and months are for where your home is, north or south.
  A profile's page starts with how often to water this season, beside the rest of the year, and
  shows its light on a scale from shade to full sun, with the DLI range under **Exact figures**.
  It lists **your plants with this profile** (chosen for them, or from their species), and
  explains its words: tap "when the top third of the soil is dry" for how to check. Below are the
  kinds of plants it's for, each a link to its page, and the sources it was checked against.
- **The glossary,** linked above the profiles in the Care guide, explains the words Sunfleck uses for care:
  DLI and light levels, letting the soil dry, the resting season and dormancy, N-P-K, the
  watering point and the rest, each in a few sentences with where it was checked. Where
  these words are used, in **Why?**, how much water to give, and the light and sensors cards,
  they have a dotted underline: tap one to read its entry, then **Open the glossary** for the
  rest.
- **Toxic plants:** a plant's page warns when its species is known to be toxic to cats or
  dogs, or harmful to people: how serious it is if eaten (mildly, harmful, or seriously), and
  whether its sap irritates skin, with where that comes from. Both that
  page and the species' page in the Care guide also say when it isn't known, which never means
  it's safe. If you only know the genus, such as Monstera, they name its kinds that are known to
  be harmful. For food crops, only a part
  people might eat counts, such as a potato's green tubers; the note says which.
- **No care profile for its species?** If an Admin turned on an AI plugin, **Suggest with AI**
  asks which of the built-in care profiles fits it best, and why. It only suggests: check the
  profile in the Care guide, then use it or choose another.
- **What's wrong?** On the page of a plant you look after, for everyone: pick what you see
  (yellow lower leaves, brown tips, drooping, long thin stems, dropping leaves, a soft stem,
  scorched patches, sticky leaves, white fluff, webs, small flies, or not growing), and see the
  likely causes, starting with the ones the plant's own data points to: its soil answers, how
  often it's watered next to what Sunfleck suggests, its light, the air and temperature where it
  is, whether it just arrived, its feeding and the season. Each cause shows the facts behind it
  and what to do. "Most likely" is only said when one cause clearly leads; otherwise the causes
  are in the usual order, most common first. The guide and its causes were checked against
  gardening sources ([the content review](care-review-2026-12-uvularia.md)); it's a guide, not a
  diagnosis.
- **Diagnose from a photo:** under the symptom guide, if an Admin turned on an AI plugin: take
  or choose a photo that shows the problem, and add a few words if you like ("lower leaves
  turning yellow since last week"). The AI looks at it together with the plant's care, place and recent
  history, and suggests likely causes and what to do, and says when to act soon. They're
  suggestions: check them against the plant. The photo can be kept on the plant, with your
  words as its caption, to compare later.
- **Ask about this plant**: on a plant's page, if an Admin turned on an AI plugin, **Ask
  about** a plant starts a conversation with the AI, which knows the plant's species, place,
  pot, schedules and recent care. Ask follow-up questions in the same conversation. Each one
  is kept under **Questions** on the plant's page, for everyone in the household to read; the
  newest are sent with each question, so start a new one for a different topic. Answers are
  suggestions.
- **Identify it from a photo** when adding it, if an Admin turned on the Pl@ntNet plugin:
  pick one of the suggestions to set its species.
- Add its **pot** (width, and height if you like; material) and **soil**: plants in small or
  terracotta pots dry out sooner. With the pot's size, the plant's watering schedule also says
  roughly how much water to give each time. Without a height, a standard pot (about as tall as
  it is wide) is assumed. After repotting, **Change** next to the pot under **About** on the
  plant's page goes straight to its size.
- **When it was last cared for**: adding a plant asks roughly when it was last watered and
  fertilized, so its first due dates and care bars start from there. A rough answer is
  enough; it's shown in its history as "Estimated when added". For a plant added before, log
  its last watering with **Log with details** and set the date.
- **Photos**: add as many as you like; the first becomes the plant's cover, and so does one
  added with **Add a photo** on the cover. Photos are made smaller and stripped of their
  location data when uploaded. Choose **Crop** in the message after adding one, or open a
  photo and choose **Crop**, to pick the part its
  thumbnails and the plant's cover show: drag the photo under the frame and zoom with the
  slider (or pinch, or the arrow keys). The whole photo is always kept, so you can change the
  crop later, or choose **Show the whole photo**.
- **Time-lapse**: once a plant has 3 photos taken over at least 4 weeks, **Time-lapse** on its
  Photos card shows them one after another, oldest first, with each one's date. **Play** goes
  through them and stops at the newest, and the slider goes to any one. It never starts on
  its own; with "reduce motion" on in your device's settings, it shows one photo a second.
  Photos taken from the same spot, with the same crop, line up best.
- **Status**: Active, Dormant, Propagating, Given away, or Died. Only active, dormant and
  propagating plants need care. When you change it, Sunfleck remembers the day (today, or
  another day you choose under **Since**), and the plant's **About** card shows it: "Given
  away on 15 April 2026". Plants whose status changed before 2.2 have no day until you add one.
- **Propagation**: **Propagate**, in the **⋯** menu at the top of a plant's page, adds the cuttings, divisions, offsets or
  seedlings you've taken as plants of their own: with its species, care profile and (unless
  you choose another) its room and lights, named after it ("Monty (cutting 2)"). They're
  marked **Propagating**: watered as usual, but not fertilized until they've taken. Then set
  each one's status to Active (or Dormant): Sunfleck remembers that day as the day it took, and
  its **About** card says "Took on 3 May 2026". To correct it, change **Since** while it's
  still its latest change. Each one's **About** card shows the plant it was grown from,
  and the parent's lists them. Propagating is part of [Collection](#parts-of-the-app).
- **Labels**: each plant has a QR code; scanning it with a phone opens the plant's page
  (after signing in). **Print a label** in the **⋯** menu at the top of a plant's page, or **Print QR labels** in the Plants page's **⋯** menu (or
  on a room's page, for the plants there), prints a sheet of them in three sizes, with
  or without the species (not for plants that died or were given away). On Chrome for Android, **Write to an NFC tag** (in the same menu) puts the plant's
  address on a tag, so tapping it opens the page. Labels link to `SUNFLECK_PUBLIC_URL` if
  it's set, else to the address you're using: print them from an address your phone can
  reach. Labels are part of [Collection](#parts-of-the-app).
- **A plant's page**: its photo, name and room at the top, then its **Care**, with
  **What's wrong?** below it, whether it's toxic (on a computer, that's on the left; **Details and
  sources** says more), its **Light**
  (whether it gets enough now and what would help, then **Why?**: the windows and lamps that
  reach it, and **The numbers** for each season, in words: dim, medium, bright, very bright), photos
  and history. **About** comes last: its care profile, pot, soil, notes and where it was grown
  from. On a computer, the photo and About stay on the left beside the rest.
- **Finding a plant**: the Plants page shows every plant as a card that says in words what it
  needs next ("Water today", "Fertilize in 5 days"), in red when it's overdue and orange when
  it's due today, and "Low light" when its spot is too dark for it. Search by name above the
  cards. **Filter** narrows them down by room, status, or plants without a care routine;
  the filters in use show as chips under the search field, and tapping a chip removes it.
  Going back to the list from a plant keeps your search and filters, and they're part of the
  page's address, so you can bookmark a filtered list. Tapping **Plants** in the tab bar
  shows every plant again.
- **Moving plants**: on a room's page, **Move plants here** moves plants from elsewhere
  (those without a room are listed first). Then choose, on each plant's page, which of
  the new room's windows and grow lights reach it; its schedules adjust.
- **A note for a plant sitter**, under **More details** when editing a plant: what someone
  looking after your plants while you're away should know about this one ("Water from the
  bottom", "the one on the left"). A plant sitter sees it with the plant's care (see
  [Plant sitters](#plant-sitters)).

### A new plant's first weeks

A plant you add that arrived in the last four weeks (by **Acquired on**, or the day you add it)
gets a small card at the top of its page, with one tip for each week:

1. **Settling in:** a few yellow or dropped leaves are normal at first; keep it away from your
   other plants for 2 to 3 weeks, and don't fertilize it yet.
2. **When to water:** how dry its soil should get before watering, from its care profile, and
   how to check with a finger.
3. **A look for pests:** where to look, with **Log a check for pests**.
4. **What Sunfleck has learned** from your answers to "How was the soil?".

The tips were checked against gardening sources. **Close for good** hides them for that plant
(a Gardener or an Admin), with an **Undo** just after. Plants grown from another plant, sown, or imported don't get them.

### Flowering

When a plant is in flower, a Gardener or an Admin chooses **In flower** in the **⋯** menu of
its page (today, or the day it started). A **Flowering** card then says "In flower since 3 Mar
2026 (2 weeks)", with **Finished flowering** to say when it ended (today, or the day it did).
After that, the card lists the times it flowered, the latest first ("3 Mar 2026 to 20 Apr 2026 ·
7 weeks"), so you learn when to expect it. **In flower** can also record a time it flowered
before: tick **It has finished flowering** and give the day it ended.

Any plant still looked after can flower, whatever its species: Sunfleck doesn't decide what
counts as a flower, so bracts and spathes count too. A plant that has never flowered has no
card. After 12 weeks in flower, the card asks **Still in flower?**: **Yes** asks again 12 weeks
later, **Finished** asks for the day. Sunfleck never closes it for you, and never reminds you:
flowering isn't something a plant needs from you. Flowering is in exports. A plant's first
flowers, and flowering again, are [milestones](#milestones).

### Milestones

Some moments are worth noticing. A plant's page has a **Milestones** card once it has reached
one, newest first:

- **A year with it**, and each year after, counted from **Acquired on** (or the day you added
  it). Only years reached since you added it to Sunfleck: a plant you've had since 2019 and add
  today gets its next one, not seven at once.
- **It took**, for a plant grown from another: the day it went from Propagating to Active or
  Dormant. Plants that took before 2.6 don't have the day, so they don't have this one.
- **Its watering, learned together**: the first time the soil was "just right" 5 times in a
  row, after it was "too dry" or "still wet" at least once. It stays, even if a later answer is
  different.
- **Its first flowers**: the day the first time it was in [flower](#flowering) started, since
  you added it to Sunfleck.
- **It flowered again**: the first time it started flowering at least 6 months (183 days) after
  the first time it ever flowered, even before you added it. Getting an orchid or a Christmas
  cactus to flower again is a real skill. A plant that flowers twice a year has it at its third
  flowering.
- **Its first harvest**, while the household has **Garden** on (see [Harvests](#harvests)).

For a week after a milestone, **Today** has a small **Milestones this week** note, naming up to
three, each a link to its plant. **×** closes it on that device, until the next one.
[Looking back](#looking-back) lists the last 12 months' milestones.

They celebrate time and skill, never how much you do: there are no streaks, points or
notifications, and no milestone is ever shown as something still to reach. Plants that died or
were given away have none. Don't want them? Turn off **Show milestones** in your **Profile**:
it's only for you, and the rest of your household still sees them.

### When a plant dies

When you set a plant's status to **Died**, its page offers, quietly, to **see what happened**.
It's never shown unless you open it. The look back lists the facts Sunfleck has, each only when
there's data for it: how long it was with you, how often it was watered in its last six months
next to what Sunfleck suggested, your answers to "How was the soil?", its light compared with
what plants like it want, its pot, and the last care it had. It gives no verdict: plants also
die of age, pests and bad luck.

Gardeners and Admins can note **what they think happened**, from a short list that starts with
**Not sure**. It's only for you, to remember, and goes with the plant in exports. If the plant
turns out to be alive after all, changing its status back forgets it.

## Wishlist

The wishlist is part of [Collection](#parts-of-the-app).

- **Wishlist** (at the top of the Plants tab: Plants · Seeds · Wishlist) lists plants you'd like to have: a name, the species if
  you know it, where to get it (a link) and notes. On a species' page in the Care guide,
  **Add to the wishlist** adds it in one tap; once it's there, the page says **On your wishlist**.
- **Got it** opens the new plant's form with its name and species filled in; when you save
  the plant, it comes off the wishlist. Exports include the wishlist.

## Seeds

Seeds and the sowing calendar are part of [Garden](#parts-of-the-app).

**Seeds** (at the top of the Plants tab: Plants · Seeds · Wishlist) lists the seeds you have: their species, variety, how many,
and the year to sow them by. Seeds past that year are marked, since they may not come up.

The **sowing calendar** on the same page turns them into dates: when to sow (indoors or
outdoors), plant out and harvest each one, from the place's frost dates and the species'
timing in the Care guide. It lists what to do now, in the next four weeks, and later (folded:
tap **Show … later steps**); Today mentions what to sow or plant out now. When you've sown some, tap
**Sown**, on the calendar or, at any time of the year, on the packet: the seedlings are
added as a plant, of their species, so you can care for them and see when to plant them out.
Change the day if you sowed them a few days before. The calendar then says when you sowed them,
and Today stops mentioning it. The plant's page then says when and
whether indoors or outdoors they were sown, under **Grown from seed**, and how long seeds like
these usually take to come up ("Sprouts usually show in 7 to 14 days"). Tap **They're up**
when they are. If it's been longer, it asks "Nothing yet?", says if the seeds were past their
sow-by year, and offers to sow again or change the plant's status. For a crop you grew from
seed before Sunfleck knew, its page asks "Grown from seed this year?": tap **Add when it was
sown**.
Seeds need their species for the calendar, and the place needs its frost dates (see
[Places](#places-homes-rooms-and-light)).

Wishes with a crop's species are on the calendar too, marked **On your wishlist**, so you know
when you need to have bought the seeds or young plants. Below it, **What can I start now?**
lists every crop in the Care guide that can be sown at your place this month, whether or not
you have the seeds, and says when you have some or it's on your wishlist.

The daily digest (see [Notifications](#notifications)) tells you on the day each step's time
starts: time to sow your seeds, indoors or outdoors; time to buy the seeds for a crop on your
wishlist; and for seedlings sown indoors, time to start hardening them off (14 days before
planting out) and time to plant them out. Each is said once, on that day.

**Hardening off** gets seedlings sown indoors used to the sun, wind and cold before they go
out. From 14 days before their typical planting out, Today shows "Time to start hardening off",
with **Start**. Once started, Today and the plant's page give each day's step: about 2 to 3
hours outside at first, in shade and out of the wind, a little longer and with more sun each
day, up to 10 to 12 hours, then all day and night on the last day. Until nights stay at 10°C
(50°F) or warmer, bring them in at night. These steps come from university extension services'
guides.

**Light for seedlings:** seedlings by a window in late winter often grow long and pale,
reaching for light. For seedlings sown indoors, the plant's page gives the estimated light where
they are in each month until they're typically planted out ("February: about 3.8 · March: about
7.9"), compared with what they need: about 12 mol/m²/day, or 15 for tomatoes, peppers and
aubergines. When it's too weak, it names the brightest spot Sunfleck knows, and suggests a grow
light: 14 to 16 hours a day, 5 to 10 cm above the seedlings, raised as they grow. The figures
come from Purdue Extension's guides; the advice on grow lights from six sources.

**Planting out with the forecast:** from a week before the typical planting out, with a weather
plugin on, Sunfleck checks the next days: "Wait: frost likely on Thursday night", or for
crops planted out after the last frost (tomatoes, peppers, courgettes, the flowers sown indoors
and others), "Wait for warmer nights: below 10°C until Saturday", or "Good to plant out".
Without a weather plugin, it gives the typical date and asks you to check the forecast. Tap
**Planted out** when they're in, and choose the bed or spot outdoors they moved to.

A crop's page in the Care guide gives its dates at each of your places: "At Home: sow indoors
Feb 25 – Mar 11 · plant out Apr 22 – May 6 · first harvest from Jun 21". When it's too late to
sow it indoors this year, it says so, and what's left: sowing outdoors from a date, or buying
young plants and planting them out from a date. Cosmos, zinnias and French marigolds are timed
for sowing indoors, and their page also says they can be sown straight in the garden after the
last frost.

The timings, days to harvest and days to come up have been checked against university extension
services' guides for almost every crop. Chives, rocket and runner beans are still rough
estimates, like the dates on a seed packet, as are the herbs' days to harvest.

## Harvests

Harvests are part of [Garden](#parts-of-the-app). Vegetables, herbs and fruit have a **Harvests** card on their page: **Log a harvest** with the
day and, if you counted or weighed it, how much (grams, kilograms, ounces, pounds, pieces or
bunches). The card adds up the year so far in your units ("In 2026: 3.6 lb · 12 pieces") and
lists the latest harvests. Exports include them.

## Care, and when it's due

- **At a glance**: each plant's card says what it needs next, in words. A plant's page shows
  rings for water, fertilizer and light. Water and fertilizer run down until the care is
  due, and turn orange when it's due today and red when it's overdue; light is full when the
  spot gets what the plant likes at this time of year.
- **A plant's care** is one **Care** card on its page: a row for each schedule, with a ring,
  when it's due in words, how often (tap it to change the schedule) and **Why?**. The button
  at the end of a row does that care (**Water**, **Fertilize**), and the menu beside it
  (**Later** when the care is due, **⋯** otherwise) puts it off (tomorrow, in 3 days, in a
  week, or another day), changes the schedule, or logs it with details.
- **Four steps, each a tap further:** the row says what to do (step 1). **Why?** shows what
  the prediction took into account (step 2), and ends with **The numbers**: for watering, the
  care profile's days for the season and what each factor multiplies them by ("12 days for
  winter × 1.14 for the light × 0.9 for the humidity = 12: about every 12 days"); for
  fertilizing, how often and how strong, and the fertilizer you last gave with its N-P-K and
  how much to mix (step 3). That ends with **Your measurements**: what you did next to what
  was predicted, your soil answers, and what a soil sensor has learned (step 4), which
  **History** on the row also opens. Closing a step closes the ones after it.
- **When the interval changes** by 2 days or more, for watering or fertilizing that Sunfleck
  predicts, the row says so until you next do that care: "More often since Mar 2: every 7
  days, was 12. Mostly because of this: Spring: about every 7 days for its care profile."
  The reason is the factor that moved it most, as **Why?** says it; the others are in
  **Why?**. Smaller changes, and changes of the due date alone (rain putting watering off),
  aren't announced.
- **Logging care**: tap the care's button on a plant's page, **More care** under the rows for
  other care, or the check mark on Today. Its confirmation offers **Undo**, and **Add details
  or another day…** to add how much water you gave, the soil, notes, or the day it was really
  done. To log care you did earlier, you can also use **Add earlier care**.
  The **timeline** on the plant's page shows everything, with its photos.
- **Logging a repot**: choose **Repot** under **Add earlier care** or **More care**, and the
  dialog asks for the new pot: its diameter, height, material and soil, starting from the
  plant's pot now. Saving it changes the plant's pot too, so how much water to give, and how
  fast it dries, are worked out for the new one. If the plant has a soil sensor, **Start
  learning again** is ticked, for the reason below. Correcting a logged repot doesn't change
  the pot: change it on the plant instead. Under the pot, on the plant's **About** card,
  **Last repotted** says when, and **When to repot?** lists the signs it's time (roots out of
  the drainage holes, roots circling the pot, soil drying much faster, smaller new leaves),
  that it's best in spring, and to choose a pot only a little bigger. These were checked
  against gardening sources. Sunfleck doesn't remind you to repot on a date: the sources say
  to repot when a plant shows the signs.
- **Care types**: water, fertilize, repot, prune, mist, rotate, clean leaves and check for
  pests are built in. Add your own under **Care types**, e.g. "Bottom water" (which you can
  mark as a kind of watering), or with **Add a care type** while logging care or adding a
  schedule.
- **Fertilizers**: under **Settings → Fertilizers**, add the ones you use, as on their labels:
  the N-P-K (e.g. 4-1.5-8), and whether it's **liquid or soluble**, **slow-release** (granules
  or sticks) or **other** (e.g. compost). For a liquid or soluble one, add the full-strength
  dose from its label: how much, in ml, teaspoons, tablespoons or grams, in how much water,
  in litres or gallons. For a slow-release one, add about how many weeks it lasts. The page
  also explains what N, P and K are for, after the RHS's
  [advice on fertilisers](https://www.rhs.org.uk/advice/profile?pid=304). Sunfleck doesn't
  recommend a ratio for each plant: its advice is about how often to fertilize, and when to
  stop for the winter.
- **How long a bottle lasts**: for a liquid or soluble fertilizer with its dose, you can add
  how much the bottle (or box) holds, in ml or grams like its dose. Sunfleck counts what you've
  used since it was opened, from the water you mixed it with (or the plant's suggested
  watering, when you didn't say) and the strength, and shows about how much is left and, after
  two weeks, how many more months that lasts at the pace of the last 3 months. When you open a
  new one, tap **New bottle**.
- **Which fertilizer, and how strong**: when you log fertilizing with details, choose the
  fertilizer you used and, for a liquid or soluble one, its strength (full, half or quarter).
  Sunfleck says how much that is, e.g. "Half strength: 10 ml in 4.5 litres of water". Both
  start from what you used last time for that plant, and fertilizing in one tap (on the
  plant's page or on Today) uses the same. The timeline shows what was used. Without any
  fertilizers added, nothing is asked. For a liquid or soluble one you can also say how much
  water you mixed it with (optional, with the plant's suggested watering one tap away). It
  doesn't count as a watering.
- **How strong**: **Why?** for fertilizing says how strong to mix a liquid feed, where the
  sources for the plant's care profile say so (e.g. half strength for succulents and
  bromeliads, the label's dose for spring bulbs), and logging fertilizing starts from it.
  Where they don't, it gives general advice instead: many extension services suggest half the
  label's strength for plants in pots (for example the University of Minnesota's
  [spring houseplant care](https://extension.umn.edu/yard-and-garden-news/spring-houseplant-care)
  and Illinois Extension's
  [tropical houseplants](https://extension.illinois.edu/blogs/flowers-fruits-and-frass/2014-01-02-tips-caring-tropical-houseplants)).
  The sources are in the [review](care-review-2026-11-fertilizer-strength.md).
- **Slow-release fertilizers**: when the last feeding was with a slow-release fertilizer,
  the next one waits until it runs out (the weeks it lasts, from its label), and **Why?**
  says so. The usual interval and the winter pause still apply after that. If you change
  how long it lasts, the plants given it are worked out again.
- **Schedules** say when each kind of care is due:
  - **Predicted** (watering and fertilizing): Sunfleck works out the interval from the care
    profile, the season, the light, the temperature, the humidity indoors, the pot and,
    outdoors, recent and forecast rain and heat. With a soil sensor that has learned when to
    water, today's reading decides whether it's due today ([Sensors](#sensors)). **Why?** on
    the plant's page shows what it took into account.
  - **Humidity indoors**: dry air dries the soil sooner. Set a room's humidity if you
    know it. If you don't, and the weather plugin is on, Sunfleck estimates it in cold
    weather: heated winter air is dry, often 20–30%. The room's page shows the estimate. A
    humidity sensor chosen for the plant is used instead of both ([Sensors](#sensors)).
  - **Every few days**: a fixed interval, for anything else, or if you prefer it.
- **Soil feedback**: when you water, say whether the soil was **Too dry**, **Just right** or
  **Still wet**. On the plant's page, the question appears under **Water** once you've logged it.
  Sunfleck adjusts that plant's watering from your last few answers.
- **How much water you gave**: when logging a watering with details, you can also say how much
  you gave, in your units. Tap the suggested amount to fill it in. It shows in the plant's care
  history, so you can look back at it. It never changes when watering is due, but Sunfleck
  learns how much to suggest from it: when the last 3 amounts were all clearly more (or all
  clearly less) than it suggests, at least 1.25 times, it suggests what you usually give
  instead, and says so next to the schedule. To suggest more, it needs at least one soil answer
  since the first of those waterings, and none that says **Still wet**; to suggest less, none
  that says **Too dry**. It never goes beyond twice or half the amount it worked out, and starts
  again when you repot the plant or change its pot. It works for pots whose size is known, and for
  garden beds with a width and length. For a bed, log the water for the whole bed. An Admin can
  [turn this off](#how-sunfleck-learns).
- **History**: once care has been logged, **History** next to **Why?** shows each time it was
  done, next to when Sunfleck said it was due: on the day, or how many days before or after,
  with the soil feedback and the water given. A row of dots shows the same at a glance: early
  below the line, late above it, coloured by how the soil was. Care logged before its
  schedule was added, or imported from an export made before 1.2, says it was done "before
  Sunfleck predicted it".
  For watering, it starts with how often the soil was **just right** in the last 90 days: how
  well Sunfleck's watering fits that plant. With a few answers in both, it also says whether
  that's better than the 90 days before.
  Once a plant has been watered in two different months, **The last 12 months** follows: a
  chart of the typical days between waterings each month (the solid line), next to what
  Sunfleck predicted (the dashed line), with a dot for the soil answer given most often. Below
  it, in words: "Watered about every 6 days in July, and every 11 in January." That's why a
  schedule moves through the year: plants drink more in summer than in winter. If the plant
  was in [flower](#flowering) in those months, a pink row under the chart marks the months, and
  the words say when: "In flower in March and April."
  Under it, **Show how Sunfleck learns** (for a predicted schedule) says how many soil answers
  it learned from (the last 10 count), how far they stretch or shorten the interval now (they
  can take it from ×0.6 to ×1.6), how often the soil was just right month by month, and why
  the interval changed lately, with the reason that moved it most each time. No score: the
  facts, for when you want to see the workings.
- **Your routine**: if you keep watering a plant clearly more or less often than its schedule
  (three times in a row), its page offers to match the schedule to how you water, on
  [What Sunfleck noticed](#what-sunfleck-noticed). It only changes if you accept, and you can go
  back to Sunfleck's own estimate at any time, under the schedule.
- **Snooze or skip**: on Today and on a plant's page, **Later** (or ⋯) skips care this time, or
  snoozes it for a day, three days, a week, or until a day you choose. **Undo** takes it back,
  and **Don't snooze** ends a snooze later.

### What Sunfleck noticed

For Gardeners and Admins, a plant's page says what its own data shows, and one thing to try for
each: findings, most important first. Each says what it's based on; **Show the numbers** adds
the counts and the rule Sunfleck used. It's about the plant, never about who looked after it.

- **Timing can't fix this:** each soil answer moves the plant's watering a little, between
  ×0.6 and ×1.6. When it's as far as it goes and 4 of the last 5 answers still say "too dry"
  (or "still wet"), watering sooner or later won't help: something else is going on, such as
  a pot it has outgrown, soil that drains too fast or too slowly, or too little light.
- **Watered before it needed it:** most waterings came early, and the soil was still wet.
- **Your routine:** watering keeps coming at a different interval from the schedule (see
  above).
- **Keeps drying out**, **not fed lately** and **fed often**: the same facts as the [symptom guide](#plants) and
  [early warnings](#early-warnings) use, with the same rules, so they never disagree.
- **Too little light** or **too much light** is in the **Light** card instead, next to the plant's
  light. It's compared with what the plant likes at this time of year.
- **Its sensor knows when to water:** good news, once a soil sensor's readings and the soil
  answers agree on a watering point.

With fewer than 5 soil answers, Sunfleck says it needs a few more before it can say anything.

Under a finding with something to try:

- **I tried this** notes that you tried it, with a note if you like ("bigger saucer"). For the
  next 60 days the finding says when you tried it and, for one about watering, the soil answers
  since (from the moment you tapped) next to the 5 before, so you can see whether it helped.
  Once the finding no longer shows, it's listed as **No longer showing**, with the same answers,
  until the 60 days are up. If it can't be worked out any more (say its schedule was removed),
  it isn't listed: nothing says it was fixed.
- Repotting the plant counts as trying it for **Keeps drying out**, and for **Timing can't fix
  this** when the soil was too dry: you don't need to tap anything. If the soil kept being too
  dry before the repotting and isn't since, "Keeps drying out" is listed as **No longer
  showing**.
- **Put aside** hides the finding for 30 days, here and in Worth a look. If it's still true
  after that, it comes back. **Undo**, in the message that follows, brings it back at once.

What you tried and put aside goes with the plant when you export your data.

The rules are Sunfleck's own, not from gardening sources: they're how it decides a pattern is a
pattern.

## Looking back

**Looking back**, in the **⋯** menu on the Plants page and in your account menu, shows your
household's care over the last 12 months, once care has been logged for a month. Any member
can see it. It's plain facts: no streaks, scores or badges, and nothing about who did what.

- **Worth a look**, first, for Gardeners and Admins: up to 10 plants whose data suggests a
  change, the most important first, each linking to its page, where
  [What Sunfleck noticed](#what-sunfleck-noticed) or its **Light** card says what to try. It covers what can be worked
  out for every plant at once (timing that can't fix it, keeps drying out, light, not fed
  lately); the plant's page also shows the rest. It's not there when there's nothing to look at.
- **Care on time**: how much scheduled care was done on time, late or skipped, with a bar for
  each month. On time means by the day it was due, or up to a day after; two days for care
  every one or two weeks, and a fifth of the time between for care less often (6 days for
  care every 30). Skipped is care you skipped, such as watering when the soil was still wet.
  Care that wasn't logged isn't counted: the next time it's done shows as late.
- **How well Sunfleck predicts watering**, from your "How was the soil?" answers in the last
  90 days: the plants it predicts best and worst (each needs at least 4 answers), and the
  plants whose last answers keep saying "too dry" or "still wet" (3 of the last 5). Each
  links to the plant, where **Why?** and **History** help you see what to change.
- **What you use**: the water you gave each month, and each fertilizer you used in the last 12
  months. Amounts you logged are measured; for the rest, Sunfleck estimates the water from the
  amount it suggests for each plant now, and a liquid fertilizer from its label's dose and
  the strength you mixed it at, and says "about". Slow-release and other fertilizers are
  counted in feeds. A plant's **The last 12 months** ends with the same for that plant.
- **Milestones**: the [milestones](#milestones) your plants reached in the last 12 months,
  newest first, each linking to its plant. Shown even before there's a month of care.
- **Your care log**: every care logged, to download as a spreadsheet (see
  [Export and import](#export-and-import)).
- **Plants, year by year**: how many plants you added (by the day you got them, or added them
  to Sunfleck), gave away and lost each year. Plants given away or lost before 2.2 are counted
  apart, as Sunfleck didn't keep the day then; adding a day under **Since** on the plant puts
  it in its year.

## Going away

**Going away**, in your account menu and at the bottom of Today, asks for the first and last
day you're away (a week from tomorrow to start with, up to 60 days), and sorts every plant
you're looking after by when it's predicted to need water:

- **Needs someone:** it will need water while you're away, even if you water it before you go.
- **Water well before you go:** watered well on your last day at home, it lasts until you're
  back.
- **Fine:** watering it on the day you're back is still on time, as on
  [Looking back](#looking-back) (a day late for weekly watering, 6 for watering every 30 days).
- **Sunfleck can't say:** it has no watering schedule.

Other care due while you're away, such as fertilizing, is listed under the plant: it can wait
until you're back. It's an estimate: hot or cloudy weather while you're away can change when
plants need water. A few tips follow, checked against gardening sources. Admins can make a
[plant sitter](#plant-sitters) link for those days straight from the page, when a plant needs
someone. The days are in the page's address, so you can send it to someone in your
household; nothing is saved.

## Sensors

If you have plant sensors in Home Assistant (a soil moisture sensor such as a Mi Flora, or a
room's temperature, humidity or light sensor), Sunfleck can show their readings on your
plants' pages.

1. **Set up the Home Assistant plugin** (an Admin): in Home Assistant, open your profile, then
   the **Security** tab, and create a **long-lived access token**. In Sunfleck, under
   **Plugins** → **Home Assistant**, turn it on and fill in the server's address (e.g.
   `http://homeassistant.local:8123`) and the token. **Test** checks both. Its
   [setup guide](../plugins/homeassistant/README.md) has the details.
2. **Choose sensors for a plant** (a Gardener or an Admin): once the plugin is on, a plant's
   page has a **Sensors** card. **Add a sensor**, choose what it measures (soil moisture,
   light, temperature or humidity), then one of the sensors Home Assistant has for it. A plant
   has at most one sensor of each kind; one sensor can be used for several plants, e.g. a
   room's temperature. The **⋯** menu next to a sensor changes it or removes it. Both forget
   the readings Sunfleck kept from that sensor, so it asks first.

The card shows, for each sensor, its latest reading and how old it is ("42% · 10 minutes
ago", temperatures in your units), or **No reading yet** or **Unavailable**, and the sensor's
name. Below it, a small chart shows the last 30 days: each day's lowest to highest reading,
the average as a line, and a gap for days without readings. The same is written out under
the chart. Readings are collected every 15 minutes, and Sunfleck keeps a summary of each day;
Home Assistant keeps the full history.

**A soil sensor learns when to water from your answers.** Every soil sensor reads differently
in every pot and soil, so 30% can be dry for one plant and wet for the next. When you log
watering (or skip it) and answer **How was the soil?**, Sunfleck keeps the sensor's reading
from the hour before. From your last 10 answers, it finds the reading at which watering is
just right, below the readings you called "still wet" and above the ones you called "too
dry". The card shows it: "Water at about 28%: learned from 5 answers". It needs at least 3
answers, and two different ones (e.g. "just right" and "still wet"); until then it says how
many it has. If some answers contradict others, the card says it's a rough guess. While
it's learning, logging a watering says that your answer teaches it. An answer given without a
connection, and sent later, usually finds no reading from the hour before it, so it doesn't
teach the sensor.

After repotting a plant, or moving the sensor in the pot, the old answers no longer fit:
choose **Start learning again** in the **⋯** menu (a Gardener or an Admin), or leave it
ticked when you log the repot. Only answers
from then on count; the earlier ones stay in the plant's care history. Choosing a different
sensor starts learning again too.

**Once it has learned, the soil sensor decides whether watering is due today.** The schedule
still works out how often to water, from the care profile, the season, your answers and the
rest; the sensor only moves the day:

- **Still moist** when watering is due: it waits until tomorrow, and the sensor is checked
  again then. **Why?** says "The soil sensor reads 42%, still moist (water at about 28%):
  checking again tomorrow".
- **Drier than the watering point** before it's due: it's due now, or as soon as half the
  usual time has passed since the last watering. **Why?** says "drier than usual: water
  sooner".
- **Limits:** a sensor can't put watering off past twice the usual time since the last
  watering, so a sensor that's fallen out of the pot can't leave a plant dry for long. When
  that happens, **Why?** asks you to water and check the sensor. A reading more than 3 hours
  old isn't used, and **Why?** says so.

Sunfleck notices when the soil crosses the watering point, at the next reading (every 15
minutes), and moves the date then: Today shows it at once. The same goes for a sensor that goes
quiet (a flat battery, Home Assistant down): once its last reading is 3 hours old, the date is
worked out without it. Reminders are still sent once a
day, so a plant that turns dry after today's reminder is in tomorrow's.

**A light sensor measures the light the plant gets**, as the same daily total the estimates
use: "Light: dim, about 4.2 mol/m²/day on average over the last 6 full days", on the
**Sensors** card and next to the estimate under **Measured** on the **Light** card. It's the average of the
last week's days on which the sensor was read for at least 20 hours, since the dark night
hours belong in it too; it shows once there are 3 such days. A sensor that only reports when
its reading changes may never have enough: then nothing is shown. Sensors measure lux,
which Sunfleck converts as for daylight (1 lx is about 0.0185 µmol/m²/s), so under white LED
grow lights it reads up to about a third high; and a sensor in a leaf's shade reads low.

**An air temperature or humidity sensor makes an indoor plant's watering fit the room.** Its
average over the last 7 full days is used instead of the room's typical temperature and
humidity: warm or dry air dries the soil sooner. It needs 3 full days, each with at least 12
readings. Until then, and when a sensor goes quiet for some days, the room's settings are used.
The **Sensors** card says which: "Used to predict watering: 24°C on average over the last 6 full
days". **Why?** names the sensor. The average is rounded to 1 °C and 5%, so dates don't move for
small changes.

Choose the **air's** temperature: Home Assistant may also offer the soil's temperature or the dew
point, and Sunfleck can't tell them apart. Some soil sensors report their moisture as humidity;
don't choose that as the air's humidity. Outdoors, these sensors are only shown: the weather
plugin covers the air there.

**One air sensor can serve a whole room.** On an indoor room's page (under **Places**), the
**Sensors** card has **Add a sensor** for its temperature and its humidity. Every plant in the
room then uses it, also plants added or moved there later. A plant's page shows it with a link,
such as **From Living room**. If one plant's air is different, say in a cabinet, choose a sensor
on that plant's page: its own wins once it has 3 full days of readings. Plants that already had
the same sensor keep it until you remove it from them. Soil moisture and light are always
chosen for each plant: every pot dries differently, and light changes within a step of the
window. Before you make a room outdoor, remove its sensors.

Viewers see the readings, but can't choose sensors. Without a sensor plugin turned on, plants
have no **Sensors** card. Measured light is shown next to the estimate, but watering
still uses the estimate. Exports include each plant's and room's sensors, their daily
summaries, and when each started learning.

## The Today page

Today lists what's due or overdue, grouped by room (and by place too, once you have more than
one home or garden), then what's coming up this week: the first 5, and the rest under **Show all**. For watering, each row says about how much, once
the pot's size is known. The check mark marks care done; **Later**
snoozes it, or skips it this time and says when it's next due. A row you've finished fades away, so the list doesn't jump.
After you water a plant, the message at the bottom asks **How was the soil?**: one tap answers. After
watering a whole room, the same question opens a list, to answer for the plants you checked. Each
site's weather is shown at the top when the weather plugin is on, with a warning when frost is
likely tonight or on the next two nights, if you have plants outside there. If
some plants have no schedules yet, Today says so and links to them: to the plant when there's
one, or to the plant list showing only those. In the plant list, they're marked **No routine
yet**.

After a plant reaches a [milestone](#milestones), Today mentions it quietly for a week.

### Early warnings

Gardeners and Admins also see a short note on Today when a pattern in a plant's care is worth a
look. When care is due, these notes come after it, with milestones and plants without a schedule;
weather warnings stay at the top. Several plants with the same kind share one note, and **Show all**
opens each one's:

- **Keeps drying out:** the last 3 "How was the soil?" answers were all "too dry", the latest in
  the last month. Sunfleck already waters it sooner, so the note asks whether it has outgrown its
  pot, or is somewhere warmer or brighter than before, with a link to **When to repot?**.
- **Is it still with you?** Nothing has been logged for the plant in three times its watering
  interval, and at least a month. Log care for it, or change its status if it's gone, so the list
  stays true.

- **Too cold, too hot,** with the weather plugin on: for plants outside, a night (tonight or
  the next two) when the forecast low is below what their care profile takes, or a day in the
  next three when the high is above it (only for plants in pots). Each plant is checked against its own profile, so a cactus and a fern
  on the same balcony get different warnings. Plants for the same day are listed together, with
  what to do; when there are more than three, **Show all** opens the full list. These are in the morning digest too, and go once the day has passed.

**Not now** puts a warning about a pattern aside for 30 days. It comes back after that if it's still true. Which
warnings were put aside goes with each plant in exports.

## Notifications

Under **Settings**, each card opens its page, and each of those pages has a way back to
Settings. Under **Notifications**, each person chooses where theirs go and when:

- **This device**: **Get notifications on this device** sends them as notifications from
  Sunfleck itself, with no other app. Do it on each phone or computer you want them on. On
  iPhone and iPad, add Sunfleck to the Home Screen first (the page lists the steps) and turn
  them on from there. The
  device then shows in the list like the channels below, where you can test, rename or pause
  it.
- **Other ways** (folded under **Other ways: ntfy, Telegram, email…**): ntfy, Telegram, email,
  Discord, Signal and many more, as an
  [Apprise address](https://github.com/caronc/apprise/wiki). Add one, then **Send a test**.
  The easiest is [ntfy](https://ntfy.sh): install its app, subscribe to a topic name nobody
  would guess, and add `ntfy://ntfy.sh/that-topic`. If your topic needs an access token, or you
  run your own ntfy server, put the token in front of the server's name:
  `ntfys://tk_yourtoken@ntfy.example.com/that-topic` (`ntfys://` sends it over HTTPS; ntfy.sh
  always is). A token that doesn't start with `tk_` goes at the end instead:
  `ntfys://ntfy.example.com/that-topic?token=yourtoken`.
- **When**: a **daily digest** of what needs care (and frost warnings, and with
  [Garden](#parts-of-the-app) on, [what to sow](#seeds)), at the time you choose,
  in your time zone. On the first of each month, for Gardeners and Admins, it also says how
  many plants are [worth a look](#looking-back), with a link, never the findings themselves.
  Optionally, an **evening reminder** of what's still not done. Nothing
  is sent on days with nothing to do, nor until this device or another way is added above.
- **Calendar**: **Get a calendar address** to see the next two weeks of care in Google
  Calendar, Apple Calendar or another calendar app (add it there as a calendar "from URL" or
  "subscription"). The address is shown only once, and anyone who has it can see your plants'
  care, so keep it to yourself; **New address** stops the old one. Calendar apps check for
  changes every few hours (Google about once a day), so use it to plan the week, and the digest
  to be reminded.

## Your household

Everyone in a household shares its places and plants. Admins invite people from
**Household**: type their email under **Invite someone** and press **Create invitation**, with
one of three roles:

| Role | Can |
|---|---|
| **Viewer** | See everything, and set up their own notifications |
| **Gardener** | Also add and change places, plants, schedules and care |
| **Admin** | Also invite people, change roles, and manage plugins and exports |

Admins can also make a password-reset link for someone who forgot their password, and remove
people. Neither works for the account that set Sunfleck up, which can also manage the server
itself: only its owner can reset its password or remove it.

Under **Profile**, everyone sets their name, a profile picture (only their household sees it),
language, units (metric, or imperial: inches and °F), and password. After choosing a picture,
move and zoom it to frame it in the circle, then save. To frame it differently later, tap the
picture or **Adjust**. Pictures chosen before 1.1 need to be chosen again first.

### Plant sitters

While you're away, someone without an account can look after your plants from a private
link. An Admin makes one under **Household → Plant sitters**: the sitter's name, and the
first and last day it works (a week from today to start with, up to 60 days). The link is
shown once: copy it and send it by message or email, or let them scan its QR code. The list
below says which links are upcoming, open or ended; **End link** stops one at once, and
**Remove** clears one that has ended. Several can be open at once, for two sitters. Opened on their phone, the link shows what to do today and tomorrow, plant by plant:
its photo, name and room, the care, about how much water, when it was last done, and your
**note for a plant sitter**. They tap the care's button (**Watered**) when it's done, or **Skip**; for
watering, they answer how the soil was first, and "Still wet: I didn't water" skips it. **Undo**
takes it back for 10 minutes. Their care shows in the plant's history with their name.

Not sure you need one? [Going away](#going-away) shows which plants will be fine.

The link only works from its first day to its last, in your household's time zone, and only
for that care: it doesn't show your members, other notes, AI conversations, sensors or
settings. The page is in the sitter's browser's language and the units of the Admin who
made the link. In the plant's history, their care says "by Ana (plant sitter)", even after
the link has ended.

### Parts of the app

Sunfleck starts simple. Two parts of the app are for people who want more. An Admin turns
them on when the step-by-step setup asks **What do you grow?**, or at any time under
**Household**, in **Parts of the app**:

- **Garden**: [seeds](#seeds) and the sowing calendar, [harvests](#harvests), and garden beds.
- **Collection**: [propagating](#plants) plants, the [wishlist](#wishlist), and QR and NFC
  labels.

A part that's off is hidden for everyone in the household, from the pages, menus and forms.
Nothing is deleted: its data stays, is still exported, and comes back when it's turned on
again. Households from before 1.3 have both turned on.

### How Sunfleck learns

Under **Household**, an Admin can turn off **Learn from how much water you give**. It's on at
first. Turn it off if plants in your household tend to get too much water: how much to give then
comes only from each plant's pot or garden bed again. The amounts you logged are kept, and
learning from your soil answers isn't affected.

## Plugins

Admins turn plugins on under **Plugins**. They're off until then, because they send data to
outside services: each one says exactly what it sends. **Test** checks a plugin's settings
before you save them, for example that an API key is accepted. Plugins that are off are folded
away: open one with the arrow next to its name, or just turn it on.

- **Weather (Open-Meteo)**: weather on Today, frost warnings, frost dates, and outdoor watering
  that follows how much water the weather took from the soil since watering, and the rain. It sends each site's location, rounded to about
  1 km.
- **Plant identification (Pl@ntNet)**: identifying plants from photos. It needs a free API key
  from [my.plantnet.org](https://my.plantnet.org), and sends only the photos you identify.
- **AI (OpenAI-compatible)**: suggestions from an AI model, through OpenAI or a model you run
  yourself with Ollama or LM Studio (then nothing leaves your network). It's only asked when
  you ask for a suggestion, and you review every suggestion before it's used. **What's
  wrong?** needs a model that can look at photos. See its
  [setup guide](../plugins/ai-openai/README.md).
- **AI (Claude)**: the same, through Anthropic's Claude models, with your own API key from
  [console.anthropic.com](https://console.anthropic.com). Claude Sonnet by default. See its
  [setup guide](../plugins/ai-anthropic/README.md).
- **Home Assistant**: plants' soil moisture, and the light, temperature and humidity around
  them, from the sensors you have in Home Assistant. It needs the server's address and a
  long-lived access token, and sends Home Assistant only the token and which sensors to read.
  If an Admin also turns on **Share plants' watering with Home Assistant**, each plant with a
  watering schedule appears there as a binary sensor that's on when it needs water today,
  such as `binary_sensor.sunfleck_plant_7_needs_water`, for dashboards and automations. Then
  it also sends each plant's name, when it's next due and the address of its page. See its
  [setup guide](../plugins/homeassistant/README.md).

## Export and import

Admins can download everything in the household as a ZIP file under **Export and import**: a
backup, or a way to move to another server. Import it into a new household there. Passwords,
profile pictures, notification addresses and API keys aren't included, so people set those up again; the page
lists anything else that needs doing after an import. Questions to the AI are included with
their plants. Plant sitter links aren't included, like calendar addresses: their care, with
the sitter's name, is.

Any member can also download the **care log as a spreadsheet** (CSV), at the bottom of
**Looking back**: one row for every care logged, with the day and time where the plant grows,
the plant, the care, whether it was skipped or estimated, the water given (in your units), the
fertilizer and strength, the soil answer, who did it, and the notes. Headings and words are in
your language. It's for making your own graphs, not a backup: it can't be imported.
