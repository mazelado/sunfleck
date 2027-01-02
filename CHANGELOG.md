# Changelog

What's changed in each release of Sunfleck. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow
[Semantic Versioning](https://semver.org/): new features raise the minor version, fixes the
patch version. Each minor version has a plant name, in alphabetical order (see the
[roadmap](docs/roadmap.md)). Before upgrading, read the notes of every version since yours, and
make a backup ([how to upgrade](docs/install.md#upgrading)).

## [Unreleased]

### Added

- **Sunfleck learns how much water you give:** when the last 3 amounts you logged for a plant were
  all clearly more or less than suggested, and your soil answers agree, it suggests what you
  usually give instead, and says so. **This is on after you update,** so some suggested amounts
  may change; when watering is due doesn't. If plants in your household tend to get too much
  water, an Admin can turn off **Learn from how much water you give** under **Household** (#543).
- **A new plant comes with its reminders:** the plant form has a ticked box, **Remind me with the
  suggested routine**, once the plant has a species or a care profile. Before, you had to open the
  plant's page and add its routine there. Untick it to choose the plant's care yourself (#545).

### Fixed

- **Waterings are no longer logged as skipped by mistake:** a double tap on **Use the suggested**
  amount, or on **Add details or another day…** on a small phone, could tick the box for skipping
  the care, and the amount was lost. Details you add right after marking care as done no longer
  have that box (use **Undo** if you didn't do it), and elsewhere it stays in its place and says
  more clearly what it does. If one of your waterings says **Skipped** but you did water, choose
  **Edit** in its menu in the plant's history, untick the box and enter the amount again (#540).

## [2.12.0] - 2026-12-25

**Calathea.** Sensors for the air. With a temperature or humidity sensor, an indoor plant's watering
now follows what was measured around it, and one sensor can serve a whole room. Pages are quicker too, after 2.11
had slowed some of them down. Nothing breaks: the API, the plugin interface and the export only gain
fields and endpoints, and older exports still import. The database is updated by itself when Sunfleck
starts. Make a backup first, as before any update.

### Added

- **Temperature and humidity sensors now help predict watering, indoors:** an indoor plant with an
  air sensor uses its average over the last week, instead of the room's typical temperature and
  humidity. **Why?** names the sensor, and the **Sensors** card says whether it's used. Watering
  dates may move by a few days for plants that already have one. **Please check which sensor you
  chose:** it should measure the air's temperature, not the soil's or the dew point (#533).
- **One air sensor for a whole room:** choose a temperature or humidity sensor on an indoor room's
  page, and every plant there uses it, also plants you add or move there later. A plant's own
  sensor still wins. Soil moisture and light stay with each plant (#533).

### Changed

- **The header and tab bar are solid,** no longer slightly see-through: blurring what's under them
  doubled the work of drawing each frame while you scroll (#534).

### Fixed

- **Places opens faster:** it no longer loads all your plants for **Find a spot for a plant** until
  you use it, or asks for what's in each room twice (#534).
- **The Care guide no longer jumps while it loads:** your own plants' profiles appear together with
  the others (#534).
- **Care you log is confirmed as soon as it's saved,** rather than after the lists have loaded
  again (#534).
- **Today opens faster after you log care for many plants,** if the weather plugin is on: the
  weather is looked up once for each site, rather than again for every plant (#535).

## [2.11.0] - 2026-12-24

**Begonia.** Clearer pages, all through the app. The main pages were reviewed one by one, and much of
what was found is better now. The Care guide has drawings and starts with your own plants, Places
shows the plants in each room and finds a spot for one, and Today and a plant's page put care first. Two fixes to know about: saving a plant while its rooms couldn't be loaded took
it out of its room, and frost warnings named the wrong night, a day too late. Nothing breaks: the API
only gains fields and endpoints, the export and the plugin interface are unchanged, there are no
database changes, and the care advice in the dataset is the same.

### Added

- **Places shows the plants in each room:** their photos, how many there are, and how many need
  care today, only when some do. Rooms with plants come first, and each says how much light it has
  now, such as "medium light now" (#509).
- **Find a spot for a plant, from Places:** choose one of your plants, and see which rooms have the
  light it likes. It gives the same answer as **Find the best spot** on the plant's page (#512).
- **With the keyboard, you can skip the menu:** the first press of Tab on any page shows **Skip to
  the content** (#510).

### Changed

- **Fields, tick boxes and switches are easier to see:** their edges are darker in light mode and
  lighter in dark mode (#511).
- **The Care guide has pictures:** every care profile has a drawing of its kind of plant, and names
  plants you may know, such as "Tomato, pepper, cucumber", instead of "9 genera". The profiles are
  in groups, such as **Succulents and cacti**, rather than one long list from A to Z (#502).
- **The Care guide starts with your own plants:** the profiles they use come first, with your
  photos (#502).
- **A care profile's page starts with water:** how often this season, in large text, and the four
  seasons side by side with this one marked. A season without a number now says why: the plant is at
  rest, or needs water only in dry spells (#503).
- **Light is shown on a scale** from shade to full sun, also on species and plant pages. The numbers
  (DLI) are under **Exact figures** (#503).
- **Plants in the Care guide link to each other:** a care profile lists its kinds by their common
  names, each a link to its page, and a genus such as Hosta lists its species (#505).
- **A care profile's sources are links,** folded under **4 sources**, so they no longer take more
  room than the care (#505).
- **The glossary starts with all its words,** each a link to its entry (#504).
- **The plant form keeps up with you:** choosing another species changes the name it filled in, a
  photo you took away can be chosen again, and a pair of coordinates copied from a map fills in both
  fields (#514).
- **Seeds:** **Sown** is on every packet, at any time of the year; the calendar folds what's months
  away, so your packets are easier to reach; and both cards at the top follow the place you choose.
  A step of hardening off started by mistake can be taken back, seedlings that are ready early can
  be planted out, and you can see all of a plant's harvests (#516).
- **Plants that died or were given away come last** in the plant list, after the ones you look after
  (#517).
- **A room says what's missing to know its light,** such as **No window or grow light added** or
  **Sun not set**, instead of "No light estimate". Windows are listed by the way they face,
  whatever they're called (#507).
- **A room's page says what each plant there needs next,** and **Water the 2 due** waters only the
  plants that need it, beside **Water all** (#508).
- **A window's light starts with now,** then the four seasons side by side. The numbers are under
  **Exact figures** (#508).
- **A new room asks which way its window faces,** so its light is known from the start (#508).

### Fixed

- **What's on the page stays when it can't be loaded again,** such as with no signal: a schedule's
  history, a sensor's chart and the About page were replaced by an error (#531).
- **A spot outdoors asks for its sun on its page:** the list of rooms said its light wasn't known,
  but its page didn't say how to set it (#508).
- **Find the best spot shows its answer first,** such as "Good all year", which was cut off on a
  phone (#508).
- **Windows without a name can be told apart:** they're called "South window" and "East window",
  not all "Window" (#508).
- **Add several rooms** no longer loses what you typed when you press Escape, no longer offers rooms
  you have, and says when they're added (#508).
- **Edit and Delete beside a window are further apart,** so a tap on Edit can't open
  Delete (#508).
- **After closing a dialog on a room's page,** the keyboard goes back to where it was (#508).
- **A window that isn't in use** no longer looks like it lights its room, in the list of
  rooms (#507).
- **Places can try again** after a loading error, and a link to a deleted room or place opens a page
  with a title and a way back (#507).
- **With several homes, a room can be added from the Places tab,** and screen readers can jump from
  home to home (#507).
- **Frost dates no longer blame a weather plugin that's on** while they're not known yet (#507).
- **Page titles no longer break in the middle of a word** on a phone: a button with a long label
  goes below the title instead of squeezing it (#506).
- **Adding a plant no longer slides sideways** on a phone: the long **More details** button takes a
  second line (#506).
- **What the keyboard focuses stays in view,** instead of hiding behind the top bar or the tab
  bar (#506).
- **Text fields and lists are easier to tap** on a touch screen, and what's wrong with a field is in
  a red that's easier to read (#506).
- **Back returns to your search in the Care guide:** it forgot what you searched for, and whether
  you chose Indoor or Outdoor (#504).
- **Open the glossary shows the word you tapped:** its name was hidden under the top bar (#504).
- **The Care guide says when it's loading, and can try again:** it was blank while it loaded, and
  after an error the only way on was to reload the page (#504).
- **Two "Peace lily" results can be told apart:** the one for the whole genus says **All
  kinds** (#504).
- **A species already on your wishlist says so,** instead of being added a second time (#505).
- **Grey labels such as Indoor have a visible shape** in light mode (#505).
- **Search fields and words with a dotted underline are easier to tap** on a touch screen (#504).
- **Air plants no longer say "when the soil is dry":** they have no soil, so their care profile now
  says to soak them once they're completely dry (#503).
- **A care profile that can't be loaded has a title and a way back,** not only an error (#503).
- **Care profiles fit a phone's screen:** a long web address among a profile's sources made most
  of these pages slide sideways. Now it breaks onto the next line (#482).
- **Text no longer shows through the header and tab bar:** they were meant to blur the page
  scrolling under them, but the released app had lost the blur in Chrome and similar browsers (#482).
- **Hints in empty fields are easier to read:** "optional" and examples such as "e.g. Monstera"
  were very faint, in light and dark mode (#482).
- **A new plant isn't asked about soil nobody saw:** after saying it was watered "about a week
  ago", its page asked how the soil was that day, and Sunfleck learned from the answer. Now it
  asks from the first watering you log (#482).
- **A cold night no longer pushes care off Today:** a warning about many plants outside named each
  on its own line, with **Needs care** more than a screen below. Now it names the first three, and
  **Show all** opens the rest (#482).
- **What's wrong? shows its answer:** on a phone, the likely causes appeared below the screen, so
  tapping a symptom seemed to do nothing. Now the page moves to them (#482).
- **Delete is no longer right under Save** while you edit a plant, place or room on a phone: it's
  at the end of the form, which leaves more room for the form itself (#482).
- **A plant's care comes first on its page:** on a phone, a tall photo and the toxicity notice
  pushed the care that was due, and its button, below the screen. Now Care comes right after the
  plant's name, under a shorter photo (#484).
- **A plant's page says when its toxicity isn't known:** it said nothing, which could look like
  "safe". For a plant without a species, it offers to choose one (#484).
- **Care done without a connection no longer shows as due on the plant's page:** its row says
  **Waiting to send**, as on Today, so it isn't done twice (#484).
- **"How was the soil?" is asked where you water:** right under **Water** after you log it, not
  only far below in the history. Sunfleck learns when to water from the answers (#484).
- **One Light card on a plant's page:** the same advice came in three cards. Now whether it gets
  enough light, **I tried this**, **Put aside** and **Find the best spot** are together (#487).
- **Light advice no longer contradicts itself:** in winter, a plant could have "enough light" in
  one card and "too little light" in another, which used a fixed limit all year. Now both compare
  its light with what it likes in that season, and so do **What's wrong?** and **Worth a look**:
  some plants will leave that list in winter, and some may join it in summer (#487).
- **Less motion for people who ask for it:** with reduced motion turned on in your phone's or
  computer's settings, menus, dialogs, messages, folding sections and the care rings now change
  at once. Before, only pages and finished tasks did (#486).
- **Snoozing and skipping work the same everywhere:** a plant's page now has **Skip this time** and
  **Don't snooze**, says "Snooze" as Today does, and every snooze can be undone (#488).
- **Deleting care from a plant's history asks first**, since it can't be undone (#488).
- **Put aside and Close for good can be undone:** on a plant's page, both now say what happened,
  with **Undo**, instead of the note just disappearing (#489).
- **A plant's page is easier to use with a screen reader, a keyboard or a thumb:** each **Why?**
  and **Options** says what it's for, **I tried this** keeps the focus, small links are easier to
  tap, and red menu items and "Change" beside the pot are easier to see (#490).
- **Messages such as "Watered: Monty" no longer cover the tab bar** on a phone (#490).
- **A plant's page is shorter:** the toxicity notice keeps what matters most, with the rest under
  **Details and sources**; the history starts with the latest 5; a plant without a photo has only a
  small band; and its only photo isn't shown again below. **What's wrong?** moved into the Care
  card, and "What its data shows" is now **What Sunfleck noticed** (#491).
- **On a computer, a plant's About stays in reach** however long the rest of its page is (#491).
- **Headings inside cards are the same size everywhere** (#491).
- **A plant that isn't there says so at once,** with a way back to your plants. It took several
  seconds before (#492).
- **"How was the soil?" isn't asked about a watering from more than 3 days ago,** which few people
  remember (#492).
- **Add earlier care starts with yesterday,** not now (#492).
- **Small things on a plant's page:** care that isn't due shows its own icon instead of a tick, "still
  wet" has one colour everywhere, care kept without a connection is named, a name that's the same as
  the scientific one shows once, and when no spot has enough light, it suggests a grow light (#492).
- **Frost and cold warnings name the right night:** the coldest hour is usually just before dawn,
  so a low forecast for Friday is Thursday night's. Sunfleck said Friday night, a day too late to
  bring plants in. It's right now on Today, in the morning digest and before planting out (#493).
- **Frost warnings only show for places with plants outside,** not for every empty balcony (#493).
- **A double tap on Today no longer marks the next plant too:** when a plant was done, the next
  one's button moved under your thumb, so a quick second tap logged care for it as well (#494).
- **Undo says when it didn't work,** and stays there to try again. The care was still logged, with
  no message (#494).
- **Long plant names fit on narrow phones:** on Today they pushed the buttons off the screen (#494).
- **"How was the soil?" is asked on Today too:** in the message after watering, with one tap to
  answer. After watering a whole room, it opens a list of its plants. Sunfleck learns when to water
  from the answers, and before, Today never asked (#495).
- **Messages take less room on Today:** when you water one plant after another, the earlier message
  shrinks to one line, still with **Undo** (#495).
- **Today's care comes before notes that can wait:** plants that keep drying out, "still with you?",
  milestones and plants without a schedule are now below what's due, and several plants with the same
  warning share one note. With many of them, care started two screens down. Warnings about the
  weather stay at the top (#496).
- **Today says how much water to give:** "Water: about 150 ml", as plant sitters already saw (#497).
- **Later is clearer:** snoozing comes first, and **Skip this time** says when the care is next due.
  "Snooze until a day…" counts from the plant's own day. "Add details or another day…" is in the
  message after you mark care done, and on the plant's page (#497).
- **Care kept without a connection can be undone:** **Undo** takes it back before it's sent. On Today
  it no longer says "Due today" or counts as still to do (#498).
- **Today keeps up while care is being saved:** the number to do goes down at once, and a room's card
  folds away when its last care is done, instead of staying empty (#498).
- **Fewer messages over the list:** at most two about care show at a time, and after **Undo**, the
  message says what was undone (#498).
- **Today is easier with a keyboard or a screen reader:** after care is done or put off, focus moves to
  the next plant, and rooms are read as lists. Every page now has its own name in the browser's
  tab (#499).
- **Easier to tap on a phone:** a plant's photo on Today opens the plant, the links in its notes and
  the account button have bigger tap areas, and links inside sentences are underlined (#499).
- **"Start" for hardening off shows its name** on a narrow phone, not only its icon (#499).
- **Today is shorter:** the weather at all your homes is in one card, what's coming up is in another
  with the first 5 shown, and frost isn't mentioned twice for a night when a note already names the
  plants (#500).
- **Today is clearer when something's different:** it has **Try again** when it can't be loaded, tells
  Viewers who marks care done, doesn't say "All caught up" under a weather warning, and shows the
  date at home when you're in another time zone (#500).
- **A group of plants says which of its kinds are toxic:** Monstera's page said "Toxicity to pets:
  not known", though both kinds of Monstera in the Care guide are known to be toxic. Now pages for
  a whole genus name those kinds, for pets and for people, as does the page of a plant whose species
  is only a genus (#501).
- **The Care guide's months fit the southern hemisphere:** they were always the northern ones, so
  it said not to fertilize in the growing season. A plant's own page was already right (#501).
- **Searching the Care guide finds care profiles too:** "succulent" and "herbs" found nothing. Screen
  readers now hear how many matches there are (#501).
- **The keyboard's place shows on cards that are links,** such as care profiles and plants (#501).
- **Saving a plant while its rooms couldn't be loaded no longer takes it out of its room.** The form
  says what's wrong and lets you try again, instead of opening without your rooms and lights (#513).
- **When a form can't be saved, you see why:** the message is right above **Save**, and what's too
  long, too large or not valid is marked at its field. A page that can't be loaded keeps its title,
  a way back and **Try again**, and says at once when you aren't allowed to see it (#513).
- **What's wrong with a plant:** choosing another symptom no longer shows the causes of the one
  before, when several causes fit equally well it says so, and long symptoms no longer push the page
  sideways on a small phone (#514).
- **Questions to the AI aren't lost:** leaving with one you haven't sent asks first, and a suggested
  question no longer replaces yours. A photo for a diagnosis can come from your phone's photos too,
  not only its camera (#514).
- **Words on buttons are never cut off:** a long label takes a second line instead. **Delete** in a
  dialog is a darker red, so its words are easy to read (#515).
- **Dialogs give the keyboard its place back when they close,** and a tap beside a form no longer
  loses what you typed (#515).
- **Seeds you've sown aren't told to be sown again:** the sowing calendar shows when you sowed them,
  and Today's note and the morning digest leave them out. Plants grown from a packet no longer say
  that the plant they came from was deleted (#516).
- **The plant list tells the truth when it can't load**, instead of "No plants yet"; its filter
  works with the keyboard; and "No plants match" can clear the search and the filters. Plant names
  are no longer cut short to make room for **Dormant** or **Given away** (#517).
- **QR labels leave out plants that died or were given away**, and one label no longer prints a
  blank second page (#517).
- **A plant sitter's page keeps up:** it shows the new day when it's opened again, keeps what's been
  done after a reload, says when it's Sunfleck that can't be reached rather than the link, and its
  button says **Watered** instead of **Water**, so it's clear it tells what was done (#518).
- **Going away:** changing the days no longer throws away a sitter link you just made, and the days
  are asked once. A page that breaks now says so in plain words, with a way to reload it (#518).
- **Care that wasn't sent** says when it was skipped rather than done, asks before discarding it,
  and explains itself in your language. **Undo** right after it was refused now works (#519).
- **The first steps after setting up** no longer make a second place when you go back, keep the
  room's window if you leave and come back, and let you go back to change the room. The map no
  longer covers the buttons, and **Use my location** is offered only where browsers allow it (https)
  (#520).
- **Forgot your password?** says so when the server doesn't send email, and who can help, instead of
  promising a link that never comes. A used-up reset link is refused before you make up a new
  password; an invitation that couldn't be loaded can be tried again; new passwords come with a
  hint; and a wrong address keeps the menu (#521).
- **Your household and profile**: on phones, members' names have room beside their role; changing a
  role says so, with Undo; revoking an invitation and removing your picture ask first; a link that
  no longer works disappears; a profile can't be saved without a name; and settings pages are no
  wider than reads well (#522).
- **Plugins, notifications and care types**: a plugin's changes that aren't saved say so and aren't
  lost without asking; one you turn on is tested as it's saved; numbers out of range are no longer
  changed for you; **New bottle** asks first; and a list that couldn't be loaded says so, instead of
  "none yet" (#523).
- **Spanish** is complete again: what Sunfleck noticed about a plant, and how it learns, were still
  in English. On phones, the whole row of a tick box now ticks it (#524).
- **Plants that couldn't be loaded aren't asked for again without end** on the page for QR labels:
  it says so, and waits for **Try again** (#526).

## [2.10.0] - 2026-12-23

**Agave.** A calmer look, and a more dependable Sunfleck. Today has a patch of warm sunlight in
the logo's colours, names are written the way you typed them, and a plant's warnings share one
alert. Care for outdoor plants is worked out faster. Diagnosis from a photo with Claude, frost
dates, grow lights, first-time setup and notifications each have fixes, most of them found in a
review of the whole code. After Zinnia, the release names start the alphabet again. Nothing
breaks: the API, the export and the care dataset are unchanged, there are no database changes,
and the plugin interface only gains `remembered`.

### Changed

- **A calmer look, with a sunfleck.** Today's count of plants to care for is now a patch of
  warm sunlight in the logo's colours, rather than a dark tile. Labels and badges are written
  as they are, no longer in capitals, so a room keeps the name you gave it. A plant's warnings
  for pets and people share one alert, so its care is nearer the top. Cards no longer rise into
  place on every page, and the sun beside "Low light" on a plant's card is now easy to see.
  Why: [design review](docs/design-review-2026-12.md) (#469).
- **Outdoor plants' care is worked out faster:** with the weather plugin on, a place's forecast
  is read once for all its plants, rather than once for each. Plugin authors can do the same
  with the new `remembered` ([docs](docs/plugins.md)) (#477).

### Fixed

- **A page opened just before you close the app is there offline too:** the app saved what it
  last loaded at most once a second, so a plant page opened in that last second was missing
  when the app was opened again without a connection, and it showed "Loading…" instead. Now it
  also saves at once when the app is hidden or closed, or loses its connection (#470).
- **A plant tapped right after searching for it opens:** a tap within a quarter of a second of
  typing in the plant list's search could be lost, leaving you on the list. Now the plant opens,
  and Back returns to your search (#474).
- **Diagnosis from a photo works with Claude:** the Anthropic plugin asked for the answer in a
  way Claude's API refuses, so every diagnosis failed. Limits the API doesn't take are now sent
  as hints, and Sunfleck still checks the answer against them (#475).
- **One broken device no longer repeats your digest:** when a device's push subscription was
  damaged, the daily digest and reminder were sent again every 15 minutes to your other channels.
  Now each gets it once, and the broken one shows an error under Notifications (#475).
- **Changing a grow light keeps your plants' distances from it:** saving any change to a grow
  light, even its name, used to clear them. They're now cleared only when it becomes a window, or
  a window becomes a grow light (#475).
- **A place that has moved gets its new weather at once,** rather than the old location's for up
  to three hours, or a day if the weather service couldn't be reached (#475).
- **Frost dates stay as you entered them:** opening the form again after saving showed the dates
  from before, and saving it put those back (#475).
- **Frost dates are estimated for every place:** on a server with many households, places whose
  household has the weather plugin off could keep the others from ever getting an estimate
  (#475).
- **Setting up a first room never adds it twice:** if adding its window failed, trying again made
  a second room. The room and its window are now added together or not at all (#475).
- **Seeds can be sown "today" wherever the room is:** with places in several time zones, today's
  date could be refused as in the future (#475).
- **Logging care with the time cleared says it's needed,** where **Save** used to do nothing
  (#475).
- **A plant with an arrival year far in the future** (such as 9999) no longer breaks the
  milestones on Today and Looking back (#475).
- **Notifications on an iPad say to add the app to the Home Screen first,** as on an iPhone,
  where they used to say the browser doesn't support them (#475).

## [2.9.0] - 2026-12-14

**Zinnia.** Feedback you can act on: Sunfleck now shows its work. A plant's page says what its
own data shows, with one thing to try for each and the numbers behind it one tap away; Looking
back starts with the plants worth a look; a plant's year shows how Sunfleck learns from your
soil answers; and **I tried this** follows up for 60 days on whether it helped. About the
plants, never the people. Also fixed: care done while Sunfleck restarts behind a reverse proxy,
the time zone of plants without a place, and a first start on exFAT drives. Nothing breaks: the
API only gains four endpoints, the plugin interface and the care dataset are unchanged
(2026.12.7), and the export gains what was tried for each plant (older exports still import).

### Added

- **What its data shows,** on a plant's page, for Gardeners and Admins: what the plant's own
  data shows and one thing to try for each, most important first, with **Show the numbers** for
  the counts and the rule behind it. New: when the soil answers have moved its watering as far
  as they can and still say the same, so timing can't fix it, and when early waterings keep
  finding the soil still wet. The offer to match watering to your routine is here too (#450).
- **Worth a look,** first on Looking back, for Gardeners and Admins: the plants whose data
  suggests a change, the most important first, each linking to its page (#451).
- **Show how Sunfleck learns,** under a plant's last 12 months: the soil answers it learned
  from, how far they move the interval now and can, "just right" month by month, and why the
  interval changed lately (#452).
- **I tried this** and **Put aside,** under what a plant's data shows: note what you tried, and
  for 60 days see the soil answers since next to the ones before, and whether the finding has
  gone. Repotting counts as trying it for soil that keeps drying out. Put aside hides a finding
  for 30 days. Both go with the plant in exports (#453).
- **Worth a look in the digest,** once a month: on the first, the daily digest tells Gardeners
  and Admins how many plants are worth a look, with a link to Looking back (#455).

### Fixed

- **Sunfleck starts on a USB drive formatted exFAT or FAT32 without a `SECRET_KEY`.** Making
  its own key on the first start needed a drive that supports links, and failed on those (#461).
- **I tried this reads right:** a repotting that fixed soil that kept drying out is now shown as
  **No longer showing**, with the answers before and since, as when you tap **I tried this**. A
  finding that can't be worked out any more (its schedule removed) is no longer shown as gone. And
  "since" starts when you tapped, so an answer from earlier that day counts as before (#459).
- **A plant without a place uses its own household's time zone,** its first place's, for what
  "today" is. With more than one household on a server, it used the first place on the server,
  which could be another household's, so its care could be due a day early or late (#458).
- **Care done while Sunfleck restarts behind a reverse proxy is kept,** and sent once it's back,
  as when there's no connection at all. The proxy (such as Caddy) answers for Sunfleck while it
  restarts; the app took that as Sunfleck answering, said "Something went wrong", and listed care
  kept from earlier as Not sent (#457).

## [2.8.1] - 2026-12-06

**Yucca.** One fix: on phones, moving to another page no longer shows the old and the new page
on top of each other. Nothing else changes: the API, the plugin interface, the care dataset
(2026.12.7) and the export are the same as in 2.8.0.

### Fixed

- **Pages fade in, instead of flashing both pages at once:** on phones, the fade between pages
  added in 2.8.0 showed the old and the new page on top of each other for a moment. Now the old
  page goes at once and the new one fades in, still in a fifth of a second (#443).

## [2.8.0] - 2026-12-06

**Yucca.** Care without a connection: with no signal in the garden, or the server down, the app
now opens with what it last loaded, and care done there is kept on the phone and sent once
Sunfleck can be reached again: once, and with the time it was done. Care Sunfleck refuses then
is listed with the reason, never dropped, and signing out asks first. Alongside, pages open
faster, fade into each other, and work better with screen readers. Nothing breaks: the API and
the plugin interface only gain an optional `client_id` on care, the care dataset is unchanged
(2026.12.7), and the export gains that one optional field (older exports still import).

### Added

- **Signing out asks first when care hasn't been sent yet,** and **Sign out anyway** keeps it
  on the phone for you: it's sent when you sign in again there, never as someone else. In
  English and Spanish (#436).
- **Care that couldn't be sent isn't lost:** if Sunfleck refuses care kept on the phone when
  it's finally sent (say, the plant was deleted meanwhile), the top of the page says so, and a
  **Not sent** page shows why, to send it again or discard it. In English and Spanish (#435).
- **Logging care without a connection:** care done with no signal in the garden, or the server
  down, is kept on the phone ("Kept on this phone"), shown as **Waiting to send**, and counted at
  the top of the page. It's sent by itself, in order and with the time it was done, once Sunfleck
  can be reached again, even if the app was closed in between. In English and Spanish (#434).
- **Care sent twice is logged once:** each care the app logs now carries an id, so if it's
  sent again (say, the connection dropped before the answer came), Sunfleck returns the care
  it already logged instead of adding a second watering. For apps and scripts using the API,
  this is a new optional `client_id` when logging care, on one plant or several; it's in
  exports too (#433).
- **The app opens without a connection:** with no signal in the garden, or the server down,
  Sunfleck now opens with Today, Plants, Places and the plant pages as they were last loaded on
  that phone, instead of "Sunfleck can't be reached", and says so at the top ("Offline · last
  updated at 10:42"). What was last loaded is kept in the browser for 7 days, only while you're
  signed in, and deleted when you sign out. In English and
  Spanish (#432).

### Changed

- **Adding several photos shows how far it has got:** while the photos you chose upload, the
  button says "Adding photo 2 of 5" instead of only spinning. Adding one photo looks the same as
  before. In English and Spanish (#423, #430).
- **The app keeps answering while a photo is prepared:** a photo you add is now shrunk in the
  background, so the page no longer freezes for a moment after you choose it (about a quarter
  of a second on a slower phone). Browsers that can't do this shrink it as before (#422).
- **Today opens a little faster with many tasks:** each task's **Later** menu is now prepared
  when you first open it, not with the page, so a long Today list appears sooner (with 48
  tasks on a slow phone, about a tenth sooner). The menu looks and works as before (#431).
- **Photos upload about twice as fast:** a photo you add is now shrunk to WebP instead of JPEG
  before it's sent, about half the size (a 12-megapixel phone photo: 280 KB instead of
  567 KB), with no visible difference: Sunfleck stores photos as WebP anyway. Browsers that
  can't make WebP still send a JPEG (#421).
- **Pages fade into each other:** moving to another page is a short cross-fade (under a fifth
  of a second) instead of a jump, while the header and tab bar stay put. Changing a list's
  filters doesn't fade. With "reduce motion" turned on in your device's settings, pages change
  without any animation, as before. Browsers without view transitions also change pages as
  before (#419).
- **Screen readers say which page has opened:** when you move to another page, focus moves to
  its title, so a screen reader reads it and reading starts there. Before, focus was often lost
  when the link you used disappeared with the old page. With a keyboard, the title shows a
  focus ring; after a tap, nothing changes on screen (#418).
- **Screen readers no longer call empty fields wrong too early:** in Firefox and Safari, a
  required field that hadn't been filled in yet was announced as "invalid" as soon as the page
  opened. Required fields are still announced as required, and marked with an asterisk
  (#417).
- **Every form points to what's wrong:** when a form can't be saved, in a dialog, on a page or in
  settings, the cursor moves to the first field to fix, so a screen reader reads what's wrong
  with it. This was already true of the sign-in and account forms (#416).
- **Sign-in and account forms work better with screen readers and password managers:** when
  a form can't be sent, the cursor moves to the first field to fix, so a screen reader reads
  what's wrong; password fields are now announced as invalid when they show an error; and
  password managers recognise the email and password fields, including the email on an
  invitation (#415).
- **Plant photos show sooner:** the first two photos of the plant list are fetched as soon as the
  list arrives, instead of after the page has been drawn. On a slow phone, they show about a
  quarter sooner (#412).
- **The plant list shows 24 plants at a time,** instead of 48, so it appears sooner on a slow
  phone; **Show more** adds 24 more. Printing labels and moving plants still load them all
  (#413).

- **The app downloads faster:** its code is now sent compressed (gzip), about 2.2 MB down to
  0.8 MB. The first visit on a phone, and the first visit after each update, is about twice as
  fast on a slow connection (#410).
- **The plant list opens faster:** the app now asks who is signed in and for the plants as soon
  as you open the list, instead of one request after another. On a slow phone and connection,
  the first photos show about a fifth sooner (#409).
- **Today opens faster:** everything Today shows, including the milestones and garden cards, is
  now asked for at once, instead of the cards waiting for the care list. On a slow phone and
  connection, Today is complete in about 0.7 seconds instead of 1.2 (#411).

### Fixed

- **Care logged without a connection keeps its time:** care tapped while your phone had no
  network was sent once the network was back, but recorded at that moment instead of when you
  tapped it. It now keeps the time you tapped it (#427).
- **Back returns to the plant list as you left it:** your search and filters (room, status,
  plants without a routine) are now kept in the page's address. When you open a plant and go
  back, the list is the same, instead of every plant again. A filtered list can also be
  bookmarked or shared as a link. Tapping Plants in the tab bar starts afresh (#425).
- **"Sunfleck can't be reached" goes away by itself:** opened without a connection, the app
  says Sunfleck can't be reached. It now tries again as soon as your phone's network is back,
  instead of waiting for you to tap **Try again** (#428).
- **Pages open at the top, and Back takes you back to where you were:** a page used to open as
  far down as the last one had been scrolled, so a plant opened from far down the plant list
  showed its history instead of its photo. Now each new page opens at its top. Back and
  Forward return to where you were, also further down a list after "Show more". Choosing a
  filter keeps your place (#424).
- **"Sunfleck can't be reached" instead of "Something went wrong":** when your phone has no
  network, or the server is down, what you tried now says Sunfleck can't be reached, and to
  check your connection (#429).

## [2.7.0] - 2026-12-05

**Xerochrysum.** Flowers and first fruits: Sunfleck now records when a plant is in flower and
for how long, shows it in the plant's year, and adds first flowers, flowering again and a first
harvest to the milestones, still about the plant and never about how often care is logged. The
sowing calendar is now checked against sources for every crop, with five more crops, and a
window's direction can come from the phone's compass. Nothing breaks: the API only gains
additions (the flowering endpoints, new fields, and new values for a milestone's `kind`), the
plugin interface is unchanged, the care dataset is corrected and extended (2026.12.7), and the
export gains one optional list, a plant's times in flower (older exports still import).

### Added

- **Flowering in a plant's year:** **The last 12 months**, in a watering schedule's history,
  marks the months the plant was in flower with a pink row under the chart, and says them in
  words ([flowering](docs/user-guide.md#flowering)) (#405).
- **Three more milestones:** a plant's **first flowers**, **flowered again** (at least 6 months
  after it first flowered: an orchid or a Christmas cactus that flowers again is a real skill)
  and its **first harvest**, while Garden is on. Each once per plant, on its page, on Today and
  in Looking back ([milestones](docs/user-guide.md#milestones)) (#404).
- **When a plant flowers.** **In flower**, in the **⋯** menu of a plant's page, records the day
  it started flowering, and **Finished flowering** the day it ended. A **Flowering** card lists
  the times it flowered and how long each lasted, so you learn when to expect it. After 12 weeks,
  the card asks "Still in flower?"; Sunfleck never closes it for you. Any plant still looked
  after can flower, and flowering is in exports ([flowering](docs/user-guide.md#flowering)) (#403).
- **A window's direction from the phone's compass.** On a phone or tablet, the window form has
  **Use the phone's compass**: hold the phone flat at the window, its top pointing out, and the
  direction is filled in, to check before saving. Only over HTTPS, and only where the browser
  gives compass readings; iPhones ask first
  ([light](docs/user-guide.md#places-homes-rooms-and-light)) (#394).
- **Five more crops on the sowing calendar:** sweet corn, winter squash and pumpkin,
  watermelon, turnip and parsnip, with when to sow them, days to harvest and days to come up,
  checked against university extension services' guides. Parsnip's sap is marked as harmful to
  skin: it burns in sunlight ([seeds](docs/user-guide.md#seeds)) (#398).

### Changed

- **Cosmos, zinnias and French marigolds can be sown in the garden too:** they're still timed
  for sowing indoors, and their page in the Care guide now also says they can be sown straight
  in the garden after the last frost ([seeds](docs/user-guide.md#seeds)) (#400).
- **Tomato, pepper and aubergine seedlings need more light:** their light check now compares
  the light where they are with 15 mol/m²/day, not the 12 other seedlings need, as two
  extension sources say. A spot that was just bright enough may now suggest a grow light
  ([seeds](docs/user-guide.md#seeds)) (#399).
- **Sowing dates for crops sown outdoors checked against sources**: carrots, lettuce, radishes
  and the others sown straight in the garden, potatoes, onion sets, garlic and the herbs were
  checked against university extension services' guides, with days to harvest and days to come
  up for every crop. **Garlic** is now planted 1 to 2 weeks _after_ the first autumn frost,
  not before it. Lettuce, radishes and carrots are no longer suggested for sowing in midsummer,
  onion sets are ready a little sooner, and **Nothing yet?** waits longer for slow crops such as
  carrots ([seeds](docs/user-guide.md#seeds)) (#397).

## [2.6.0] - 2026-12-04

**Wisteria.** Gentle milestones: Sunfleck now notices a year with a plant, a cutting that took,
and a plant's watering learned together, quietly, on the plant's page, on Today for a week and
in Looking back. They celebrate time and skill, never activity: no streaks, points or
leaderboards, and never a notification. Each member can turn them off in their profile. Nothing
breaks: the API and the plugin interface only gain additions, the care dataset is unchanged,
and the export gains one optional field, the day a cutting took (older exports still import).

### Added

- **Milestones on a plant's page.** A year with a plant, and each year after, and its watering
  learned together: the first time the soil was "just right" 5 times in a row after it wasn't.
  Quiet, and never streaks or points
  ([milestones](docs/user-guide.md#milestones), [the plan](docs/wisteria-plan-2026-12.md))
  (#389).
- **The day a cutting took.** When a plant grown from another goes from Propagating to Active
  or Dormant, Sunfleck remembers the day: its About card says "Took on 3 May 2026", and it
  becomes one of its milestones. It goes with the plant in exports
  ([propagation](docs/user-guide.md#plants)) (#390).
- **This week's milestones on Today,** in a small note that names up to three, each linking to
  its plant, and closes for good on that device. Never a notification. Don't want them? Turn
  off **Show milestones** in your profile; it's only for you
  ([milestones](docs/user-guide.md#milestones)) (#391).
- **Milestones in Looking back:** the last 12 months', newest first, each linking to its plant
  ([looking back](docs/user-guide.md#looking-back)) (#392).

## [2.5.0] - 2026-12-03

**Verbena.** Easy to start: download one file, write your address once, and
`docker compose up -d`. Sunfleck now makes its own secret key, needs your address only once,
takes its time zone from your first place, and can get an HTTPS certificate for your domain by
itself, so it works on your phone without a reverse proxy of your own. Nothing breaks: an
install that already works keeps working without any change to its `.env`, and the API, the
plugin interface, the care dataset and the export format are unchanged. Not in 2.5: apps in the
App Store or Google Play (the web app stays the app), and a Home Assistant add-on.

### Added

- **HTTPS included.** With a domain of your own, a second Compose file, `compose.https.yaml`,
  puts [Caddy](https://caddyserver.com/) in front of Sunfleck, which gets and renews the
  certificate by itself: download it, add two lines to `.env`, and start again. Without a
  domain, the install guide now walks through Tailscale, for your own devices only
  ([reach it from your phone](docs/install.md#reach-it-from-your-phone-https),
  [the plan](docs/verbena-plan-2026-12.md#4-https)) (#385).

### Changed

- **Every setting in the example settings.** `env.example`, which becomes your `.env`, now
  lists every setting, grouped and explained, with only your address in use: the rest are
  commented out, ready to turn on. Already installed? Your `.env` isn't changed; the
  [new example](docker/env.example) is worth a look for the settings it didn't have before
  (HTTPS included, logs, the web server) (#386).
- **No keys to make when installing.** `SECRET_KEY` is now optional: without it, Sunfleck makes
  one on its first start and keeps it in the data volume, and the install guide no longer asks
  for an encryption key. A backup of the volume then holds the key too; the install guide
  says how to keep it apart ([keeping the keys out of
  backups](docs/install.md#keeping-the-keys-out-of-backups)). Nothing changes where
  `SECRET_KEY` is already set ([the plan](docs/verbena-plan-2026-12.md#1-the-secret-key)) (#382).
- **Your address once, not three times.** `SUNFLECK_PUBLIC_URL` is now enough: Sunfleck accepts
  that address and lets you sign in through it, without it also in `ALLOWED_HOSTS` and
  `CSRF_TRUSTED_ORIGINS`. Those two still add more addresses, such as one used only at home.
  Nothing changes for an install that sets all three
  ([the plan](docs/verbena-plan-2026-12.md#2-the-address)) (#383).
- **No time zone to choose when installing.** Each place already has its own, from the browser
  that made it. Now a plant without a place uses the first place's time zone too, instead of
  the server's (UTC unless `TIME_ZONE` was set), so its "today" is right in the evening.
  `TIME_ZONE` is optional, and still wins when it's set. Installs made from the example
  settings have `TIME_ZONE=UTC` in `.env`: remove that line for the first place's
  ([the plan](docs/verbena-plan-2026-12.md#3-the-time-zone)) (#384).

## [2.4.1] - 2026-12-03

**Uvularia.** Fixes from the second security and code review of 2.4: a household with years
of care can export again on SQLite, the plant list stays quick, and four changes for security.
If you use SQLite (the default) and an export failed for you, it works after upgrading.

### Security

- **A Home Assistant access token goes only to the server it was saved with.** With sharing
  plants' watering on, after the Home Assistant address was changed, a plant that had left the
  list could be marked unavailable on the old address with the new server's token. Now the old
  server is left as it is
  ([security review](docs/security-review-2.4.md#t1-after-the-home-assistant-address-changes-the-new-token-can-go-to-the-old-address-2)) (#365).
- **A plant sitter link needs the sitter's name.** The app already asked for it, but the API
  took a name of only spaces, and a link without a name could take back care logged in the last
  ten minutes by a member who had since been removed. Now the API refuses such a name, and a
  link without a name, made before, can't take back anyone's care
  ([security review](docs/security-review-2.4.md#t2-a-sitter-link-with-a-blank-name-can-take-back-care-it-didnt-log-1)) (#366).
- **Plant sitter and calendar addresses in your logs.** The install guide now says that these
  addresses, which work without signing in, end up in your proxy's access log and in Sunfleck's
  own when `SUNFLECK_ACCESS_LOG` is on, and what to do about it
  ([links that work without signing in](docs/install.md#reach-it-from-your-phone-https)) (#367).
- **At most 5 downloads of the whole household a minute, per member.** The export and the care
  log spreadsheet are the heaviest things Sunfleck does, and they weren't limited like asking
  the AI is: a script signed in as any member could keep the server busy with them. Now each
  member can download them 5 times a minute, together
  ([second review](docs/review-2.4-second-pass.md#v4-exports-and-the-care-log-download-have-no-limit-per-member-1)) (#379).

### Fixed

- **A soil sensor that goes quiet stops deciding watering within the hour.** A reading more
  than 3 hours old isn't used, but when a sensor sent nothing at all (a flat battery, Home
  Assistant down), its last reading kept a plant's watering put off, or brought forward, until
  the next day. Now the date is worked out without it as soon as the reading is too old
  ([code review](docs/code-review-2.4.md#r1-a-soil-sensor-that-goes-quiet-keeps-deciding-watering-until-the-next-day-2)) (#370).
- **A plant grown from another one starts on the day where it grows.** A cutting, division or
  other plant added from its parent without a start date was given the server's day, which far
  from UTC could be the day before or after
  ([code review](docs/code-review-2.4.md#r2-a-cuttings-start-date-is-the-servers-day-not-the-plants-1)) (#371).
- **A household with years of care can export again.** On SQLite, the default database, an
  export failed with an error once a household had logged more than 32,766 care events (about
  five years of weekly watering for 100 plants). Now it works however much care there is
  ([second review](docs/review-2.4-second-pass.md#v1-the-export-fails-on-sqlite-after-32766-care-events-3)) (#376).
- **Claude gives up on a service that stopped answering in under four minutes.** When the
  service hung, the Claude plugin waited two minutes and tried twice more, so a question could
  leave someone waiting over six minutes before it said why. Each try now waits up to 110
  seconds and a failed one is tried again once
  ([second review](docs/review-2.4-second-pass.md#v3-a-hung-ai-service-keeps-people-waiting-over-six-minutes-1)) (#378).
- **The plant list stays quick, however long you've used Sunfleck.** Working out when each
  plant was last watered went through every care ever logged in the household, so the list got
  slower every year: about half a second for 300 plants with three years of care on a fast
  computer, and more on a Raspberry Pi. Now it takes a few milliseconds
  ([second review](docs/review-2.4-second-pass.md#v2-the-plant-list-gets-slower-with-every-care-event-ever-logged-2)) (#377).

## [2.4.0] - 2026-12-02

**Uvularia.** When things go wrong: a symptom guide for everyone, without AI, that ranks the
likely causes of what you see by the plant's own data; early warnings on Today (a plant that
keeps drying out, one nothing was logged for in a long while, and days too cold or too hot for
plants outside, each against its own care profile); and a gentle look back when a plant dies,
offered, never shown unasked, with facts and no verdict. Everything it teaches was checked
against at least two gardening sources ([the content review](docs/care-review-2026-12-uvularia.md)).

**It breaks nothing:** the API is still `/api/v1` and only gains fields and endpoints, and the
plugin interface is still version 1 (the `Plant` it passes gains `loss_cause`). The weather
warnings use the forecast weather plugins already give, so no plugin needs to change. Upgrade
from 2.3 as before, with a backup ([how to upgrade](docs/install.md#upgrading)); the database is
updated, and the care dataset (now 2026.12.3, with `symptoms.yaml`) reloaded, when Sunfleck
starts.

**Not in 2.4:** diagnosing from a photo without AI, the pests and diseases of outdoor crops, and
a cause of death suggested by Sunfleck (see [the plan](docs/uvularia-plan-2026-12.md)).

### Added

- **Early warnings on Today,** for Gardeners and Admins: a plant whose soil was too dry the last 3
  times ("it may have outgrown its pot"), and a plant with nothing logged for a long while ("Is
  Fern still with you?"). **Not now** puts one aside for 30 days; it goes with the plant in
  exports (#357).
- **Too cold or too hot for plants outside,** with the weather plugin on: on Today and in the
  morning digest, the plants outside that a day in the next three will be too cold for, or (in
  pots) too hot for, each against its own care profile's temperatures, with what to do (#358).
- **A gentle look back when a plant dies:** a plant marked **Died** offers to show what happened,
  never unasked: how long it was with you, how often it was watered next to what Sunfleck
  suggested, the soil answers, its light, its pot and its last care, with no verdict. You can note
  what you think happened, for yourself, from a short list starting with "Not sure"; it goes with
  the plant in exports (#359, #360).
- **What's wrong? A symptom guide, without AI,** on every plant you look after: pick what you
  see from 12 common symptoms, and get the likely causes ranked by the plant's own data (soil
  answers, watering, light, air, temperature, a new arrival, feeding, the season), each with the
  facts behind it and what to do, checked against gardening sources. The care dataset gains
  `symptoms.yaml` (#361, #362).

### Changed

- **Diagnosing from a photo with AI** is now under the symptom guide, as **Diagnose from a
  photo**, so a plant's page has one **What's wrong?** for everyone (#362).

## [2.3.0] - 2026-12-02

**Tulip.** The next step: going away (which plants will be fine, which to water well before you
go, and which need someone), a new plant's first weeks with one tip a week, and help with
repotting (when to do it, and logging it updates the plant's pot). Every tip was checked
against at least two gardening sources ([the content review](docs/care-review-2026-12-tulip.md)).

**It breaks nothing:** the API is still `/api/v1` and only gains fields and endpoints, and the
plugin interface is still version 1 (the `Plant` it passes gains `first_weeks_tips`). Upgrade
from 2.2 as before, with a backup ([how to upgrade](docs/install.md#upgrading)); the database is
updated when Sunfleck starts. Plants from before 2.3, and imported plants, don't get the
first-weeks tips.

**Not in 2.3:** a pause in fertilizing after a repot, which the roadmap planned "if the sources
agree on how long". They don't, so it waits (see
[the plan](docs/tulip-plan-2026-12.md#5-a-pause-in-fertilizing-after-a-repot-c5)).

### Added

- **Going away:** a new page, in the account menu and at the bottom of Today. Enter the days
  you're away, and see which plants will be fine, which to water well before you go, and which
  need someone, from when each is predicted to need water, with a few tips. Admins can make a
  plant sitter link for those days from there (#349).
- **Logging a repot asks for the new pot:** its size, material and soil, starting from the
  plant's pot now. Saving it changes the plant's pot, so watering is worked out for the new
  one, and a soil sensor can start learning again in the same step (#350).
- **When to repot:** next to a plant's pot, when it was last repotted, and the signs it's time,
  checked against gardening sources, with **Log a repot** (#351).
- **A new plant's first weeks:** a plant you add that just arrived gets one tip a week for four
  weeks at the top of its page, from settling in to what Sunfleck has learned from your soil
  answers, checked against gardening sources. It can be closed for good, and goes with the
  plant in exports (#352, #353).

## [2.2.0] - 2026-12-02

**Sunflower.** Looking back, once there's care to show: a plant's year next to what Sunfleck
predicted, a household report of plain facts (care on time, the plants it predicts best and
worst, what you use, plants by year), the care log as a spreadsheet, how long a fertilizer
bottle lasts, and a growth time-lapse from a plant's photos. No streaks, scores or badges.

**It breaks nothing:** the API is still `/api/v1` and only gains fields and endpoints, and the
plugin interface is still version 1 (the `Plant` it passes gains `status_since`). Upgrade from
2.1 as before, with a backup ([how to upgrade](docs/install.md#upgrading)); the database is
updated when Sunfleck starts, including a new index on past predictions, which can take a
moment on a large household. Plants given away or lost before 2.2 have no day for it, until
one is added on the plant.

### Added

- **Looking back:** a new page, in the **⋯** menu on the Plants page and in the account menu,
  with the household's last 12 months as plain facts: how much care was on time, late or
  skipped, month by month; the plants whose watering Sunfleck predicts best and worst; the
  plants that keep getting "too dry" or "still wet"; and the plants added, given away and
  lost each year. No streaks, scores or badges (#338, #339).
- **What you use:** water given and fertilizer used in the last 12 months, month by month on
  **Looking back** and for each plant under its year. Amounts you didn't log are estimated
  from what Sunfleck suggests and the fertilizer's label, and shown as "about" (#341).
- **The care log as a spreadsheet:** any member can download every care logged as a CSV file,
  in their language and units, from **Looking back**, to make their own graphs (#342).
- **A plant's year:** under a watering schedule's **History**, the last 12 months as a chart:
  the typical days between waterings each month, next to what Sunfleck predicted, with the
  soil answers, and the same in words ("Watered about every 6 days in July, and every 11 in
  January"). Shown once the plant has been watered in two different months (#336).
- **How long a fertilizer bottle lasts:** a liquid or soluble fertilizer can have its bottle
  size, and **Settings → Fertilizers** shows about how much is left and how many more months
  it lasts, with **New bottle** to start again. In exports (#343).
- **How much water a fertilizer was mixed with:** logging fertilizing with a liquid or soluble
  fertilizer can say how much water it was mixed with, as watering can (#340).
- **When a plant's status changed:** changing a plant to given away, died or any other status
  remembers the day, today or one you choose, and its **About** card shows it ("Given away
  on..."). It's in exports. Plants whose status changed before 2.2 have no day until one is
  added (#337).
- **A growth time-lapse:** once a plant has 3 photos taken over at least 4 weeks,
  **Time-lapse** on its Photos card plays them oldest first, with each one's date and a slider
  (#344).

## [2.1.0] - 2026-12-01

**Rose.** The right place and the right time, in time for the 2027 sowing season: what to sow,
and when, before you have the seeds; reminders to sow and plant out; how long seeds take to come
up; hardening off a step a day; planting out with the forecast; a bright enough spot for
seedlings; every room in the app, and the best spot for each plant. The first release of the
"confidence" theme, Sunfleck helping people get better at caring for plants.

**It breaks nothing:** the API is still `/api/v1`, and the plugin interface is still version 1
(it only gains `DayForecast` and `SiteConditions.days`). Upgrade from 2.0 as before, with a
backup ([how to upgrade](docs/install.md#upgrading)); the database is updated when Sunfleck
starts. Seedlings sown before 2.1 aren't known to be sowings: their page offers to add when
they were sown.

### Added

- **When a plant was sown:** seeds marked **Sown** on the sowing calendar now remember when,
  and whether indoors or outdoors, and the day can be changed if they were sown a few days
  before. It shows on the plant's page, as "Grown from seed". For a crop grown from seed before
  this, its page offers **Add when it was sown**. This is what the next steps of 2.1 build on:
  how long seeds take to come up, hardening off and planting out. Sowings are in exports
  (#322).
- **What to start, and when, before you have the seeds:** a crop's page in the Care guide gives
  its dates at each of your places ("At Home: sow indoors Feb 25 – Mar 11 · plant out Apr 22 –
  May 6 · first harvest from Jun 21"), and when it's too late to sow indoors this year, what's
  left: sowing outdoors, or young plants to plant out from a date. Wishes with a crop's species
  are on the sowing calendar, marked **On your wishlist**. And **What can I start now?** on the
  Seeds page lists every crop that can be sown at your place this month, with or without the
  seeds (#323).
- **Reminders to sow and plant out,** in the morning digest and push notifications, once, on
  the day each step's time starts: "Time to sow Pepper indoors, until March 11 (2 packets)", time
  to buy the seeds for a crop on your wishlist, and for seedlings sown indoors, when to start
  hardening them off (14 days before planting out) and when to plant them out. A day with only
  these is worth a digest, titled "In the garden today" (#324).
- **How long seeds take to come up:** a plant grown from seed says "Sprouts usually show in 7
  to 14 days, by Feb 28", from its crop (or 7 to 14 days for crops without their own), until
  you tap **They're up**. When it's been longer, "Nothing yet?" says what's usual, whether the
  seeds were past their sow-by year, and offers to sow again or change the plant's status
  (#325).
- **Hardening off:** from 14 days before seedlings sown indoors are typically planted out,
  Today says it's time to start hardening them off, with **Start**. Then Today and the plant's
  page give each day's step: about how many hours outside, how much sun, and to bring them in
  at night until nights stay at 10°C (50°F) or warmer (#326).
- **For plugin authors:** `SiteConditions` can carry the days ahead (`days`, each a new
  `DayForecast` with its lowest and highest temperature), for planting seedlings out with the
  forecast. It's optional, and the plugin interface is still version 1. The Open-Meteo weather
  plugin fills it in (#327).
- **Planting out with the forecast:** from a week before seedlings are typically planted out,
  with the weather plugin on, Sunfleck checks the days ahead: "Wait: frost likely on Thursday
  night", "Wait for warmer nights: below 10°C until Saturday" for crops planted out after the
  last frost, or "Good to plant out". Without it, the date is shown as typical. **Planted out**
  records the day and moves the plant to a bed or spot outdoors (#328).
- **Several rooms at once:** **Add several rooms** on a place's page adds up to 12 rooms in one
  go, each with which way its window faces, with common rooms to tap. Rooms whose light can't
  be estimated are marked **No light estimate** on the Places page (#329).
- **Finding the best spot:** "Would it do better somewhere else?" on a plant's page lists your
  windows and grow lights that suit it best, by estimated light through the year: "Bedroom,
  south window: about 4.5 times the light it gets now · Good all year". On the wishlist,
  "Where it would do well" does the same before buying. With too few rooms to compare, it asks
  for the others (#330).
- **A bright enough spot for seedlings:** for seedlings sown indoors, the plant's page gives
  the estimated light where they are in each month until planting out, compared with the
  about 12 mol/m²/day they need. When it's too weak, it names the brightest spot Sunfleck
  knows, and suggests a grow light: 14 to 16 hours a day, 5 to 10 cm above them (#331).

## [2.0.0] - 2026-12-01

**Quince.** Depth when you want it, complete: the same steps on every care card, from what to
do to why, the numbers and your own measurements; a glossary a tap away wherever a word needs
explaining; why a schedule changed; care profiles as readable guides; and a link for a plant
sitter, who needs no account.

2.0 marks the end of the "depth when you want it" theme, as 1.0 marked "mature and
beautiful". **It breaks nothing:** the API is still `/api/v1`, and the plugin interface is
still version 1 (it only gains two fields, a care event's `sitter_name` and a plant's
`sitter_note`). Upgrade from any 1.x as before, with a backup
([how to upgrade](docs/install.md#upgrading)); the database is updated when Sunfleck starts.
There's no need to upgrade to 1.6 first, as a new major version
[may ask](docs/stability.md#upgrading): 2.0 removes none of 1.x's database changes.

### Added

- **A glossary** in the Care guide: what DLI, "letting the soil dry", dormancy, N-P-K, the
  watering point and 12 other words mean, in a few sentences each, with the source each was
  checked against. In English and Spanish. The words are a tap away where they're used: in
  **Why?**, how much water to give, and the light and sensors cards, a dotted underline opens
  the word's entry (#306, #307).
- **Why a schedule changed**: when the watering or fertilizing interval moves by 2 days or
  more, its row on the plant's page says so, once, until you next do that care: "More often
  since Mar 2: every 7 days, was 12", and the main reason, such as the season (#308).
- **Your plants on a care profile's page**, each linked, and the profile's words with their
  glossary terms: what "bright indirect light", DLI or "the top third of the soil is dry"
  mean, a tap away (#309).
- **The numbers behind watering and fertilizing**: after **Why?**, a plant's care row shows
  how its interval is worked out ("12 days for winter × 1.14 for the light × 0.9 for the
  humidity = 12"), or for fertilizing how often, how strong and how much of your fertilizer
  to mix. Then **your measurements**: the history, your soil answers and what a soil sensor
  has learned. Fertilizing's history now says which fertilizer was given (#310).
- **The light card in the same steps**: the answer first, then **Why?** (the windows and
  grow lights that reach the plant), **the numbers** (each season in mol/m²/day, which was
  "Through the year", now with the care profile's DLI range), and what a light sensor
  **measured** (#311).
- **A link for a plant sitter**: while you're away, someone without an account can do your
  plants' care from a private link. Admins make one under **Household → Plant sitters**, for a
  sitter's name and up to 60 days, shown once to copy or scan, and can end it at any time.
  On their phone, in their browser's language, the sitter sees what to do today and
  tomorrow, plant by plant, with its photo, room, about how much water, when it was last
  done and your **note for a plant sitter** (under **More details** on each plant). They tap
  **Done** or **Skip**, answer how the soil was before watering, and can **Undo** for 10
  minutes. Their care shows as "by Ana (plant sitter)" in the plant's history, and in
  exports. Nothing else of the household is shown to them (#315, #316, #317, #318).

### Changed

- **Sowing dates checked against sources**: the timings for crops usually started indoors were
  checked against university extension services' guides. Tomatoes, peppers, aubergines,
  petunias, marigolds, zinnias, cosmos and busy Lizzies are now started 1 to 2 weeks later than
  before, and peppers and aubergines are planted out a week sooner after the last frost. If you
  use the sowing calendar, its dates for these move. Each crop's sources are in the care
  dataset, which also now says how long seeds usually take to come up (#305).

## [1.6.0] - 2026-11-30

**Peony.** Sensors that inform: a soil sensor learns from your answers when to water and
decides whether watering is due today, plants' "needs water" in Home Assistant, and measured
light next to the estimate.

### Added

- **A soil sensor learns when to water from your answers.** From the "How was the soil?"
  answers given when watering, the plant's **Sensors** card shows the reading at which
  watering is just right: "Water at about 28%: learned from 5 answers". It needs 3 answers of
  two kinds, and says when the answers don't agree. **Start learning again**, in the sensor's
  menu, is for after repotting. This was tested with made-up readings only, not a real plant
  sensor (#294).
- **A soil sensor decides whether watering is due today**, once it has learned when to water.
  Soil still moist when watering is due waits until tomorrow; soil drier than the watering
  point makes it due sooner. **Why?** says which, with the reading, and a sensor can't put
  watering off past twice the usual time. Sunfleck notices within 15 minutes, and Today
  follows. Logging a watering says when your answer teaches a sensor that's still learning.
  Tested with made-up readings only (#295).
- **"Needs water" in Home Assistant**, for dashboards and automations: with **Share plants'
  watering with Home Assistant** turned on in the Home Assistant plugin (off by default),
  each plant with a watering schedule appears there as
  `binary_sensor.sunfleck_plant_<id>_needs_water`, on when it needs water today, with when
  it's next due. It's updated within 5 minutes. Home Assistant forgets these after it
  restarts, so Sunfleck sends them again every hour. Plugins can share this too, with the new
  `care_status` hook (#296).
- **Measured light**, from a plant's light sensor: the day's total light (mol/m²/day), on
  average over the last week's full days, on the **Sensors** card and next to the estimate on
  the **Light** card. It's shown, not used for watering. Lux is converted as for daylight, so
  under white LED grow lights it reads up to a third high, which the card says (#297).

### Fixed

- **A plant's care buttons stay in one place on a phone.** On wider phones, the Water button
  moved below the text on the day watering fell due, because its **Later** button is wider
  than **⋯**. Now every row puts its buttons on a line of their own on a phone, and "About
  every 42 days" no longer breaks into two centred lines (#292).

## [1.5.0] - 2026-11-28

**Orchid.** Fertilizer: the fertilizers you use, how strong to mix them, and slow-release
feeds that push back the next feeding.

### Added

- **Your fertilizers**, under **Settings → Fertilizers**: each one with its N-P-K, its form
  (liquid or soluble, slow-release, or other), and the dose from its label, such as "5 ml in
  1 litre" or "1 tsp per gallon", or how long a slow-release one lasts. The page explains what
  N, P and K are for. Fertilizers are in exports (#290).
- **Which fertilizer was used, and how strong**, when fertilizing is logged: full, half or
  quarter strength, with how much that is ("Half strength: 10 ml in 4.5 litres of water").
  Both start from what was used last time for the plant, also when fertilizing in one tap,
  and the timeline and exports show them (#290).
- **Slow-release fertilizers push back the next feeding** until they run out, from the
  weeks they last. **Why?** shows it, e.g. "Slow-release fertilizer given on Apr 15, 2026: it
  feeds for about 12 weeks, until Jul 8, 2026". The winter pause still applies afterwards (#290).
- **How strong to fertilize**, in **Why?** and the care guide: half strength, or the label's
  dose, for the 9 care profiles whose sources say so (care dataset 2026.11.10, from a
  [review](docs/care-review-2026-11-fertilizer-strength.md)), and general advice from
  extension services for the others. Logging fertilizing starts from the profile's strength
  when none was used before. **Why?** also says the winter pause is when a plant grows least (#290).

### Security

- **Sunfleck's containers run without special rights**: the Compose file drops all of the
  Linux capabilities Docker gives a container by default, and stops anything inside from
  gaining new ones (e.g. through a setuid program). Sunfleck needs none of them. Download the
  new `compose.yaml` to get this. The command that gives the data back to Sunfleck, when
  something in it belongs to root, now adds back the two capabilities it needs; the error
  message and the [troubleshooting](docs/install.md#troubleshooting) show it (#287).

### Fixed

- **The background worker no longer always shows as "unhealthy"** in `docker compose ps`.
  Its health check asked for the web server, which runs in the other container. Now it's
  healthy when it has finished a job in the last 30 minutes, so "unhealthy" means reminders
  and other background jobs have stopped. No need to download a new `compose.yaml`: the
  check is in the image (#288).
- **The admin's sensor pages are in Spanish too**: their labels were missing or wrong (e.g.
  "plantas" for a plant sensor) (#289).

## [1.4.0] - 2026-11-27

**Nasturtium.** Sensors, to look at: a plant's soil moisture, light, temperature and humidity
from Home Assistant, on its page.

### Added

- **Sensors on a plant's page**: with the new **Home Assistant** plugin turned on (an Admin
  sets the server's address and a long-lived access token under **Plugins**), a Gardener or
  an Admin chooses a plant's sensors on its page: soil moisture, light, temperature and
  humidity, one of each. Its **Sensors** card shows each one's latest reading and how old it
  is ("42% · 10 minutes ago"), and the last 30 days as a small chart, also written out in
  words. Sunfleck reads the sensors every 15 minutes, keeps a summary of each day, and keeps
  the soil moisture with each "How was the soil?" answer; all of it is in exports. Readings
  don't change the care predictions yet (that's 1.6 Peony). Soil moisture has only been
  tested against a fake Home Assistant server so far, not a real plant sensor
  (#279, #280, #281, #282, #283, #284). Plugins can offer sensors with the new
  `sensor_choices` and `read_sensors` hooks.

## [1.3.0] - 2026-11-27

**Monstera.** Simple by default: Garden and Collection turned on only when a household wants
them, Sunfleck in Spanish, and toxicity to people next to toxicity to pets.

### Added

- **Garden and Collection, turned on when you want them**: an Admin turns two parts of the app
  on or off under **Settings → Household → Parts of the app**. **Garden** is seeds and the
  sowing calendar, harvests and garden beds; **Collection** is propagating, the wishlist and QR
  and NFC labels. A part that's off is hidden for everyone in the household; nothing is
  deleted, and it comes back when it's turned on again. Households from before 1.3 keep both
  on; new ones start with both off (#257, #258).
- **"What do you grow?"**: in a new household, the step-by-step setup first asks an Admin
  whether they grow outdoor and edible plants, or a collection, and turns on Garden or
  Collection to match. Houseplants need neither (#259).
- **Sunfleck in Spanish**: choose **Español** under **Profile → Language**. Before signing
  in, a browser set to Spanish gets it too. The whole app is translated, with numbers written
  the Spanish way ("3,6"), and so are the emails and notifications: the daily digest, frost
  warnings, invitations and the calendar. The care guide has Spanish names for 109 plants
  (_costilla de Adán_, _aguacate_ or _palta_), from Wikidata, and shows the others by their
  scientific names rather than in English; the care profiles are still in English
  (#260, #261, #262, #263, #264, #266).
- **Toxicity to people**: a plant's page, and its species' page in the Care guide, now say
  when it's known to be harmful to people, as they already did for pets: how serious it is if
  eaten, and whether touching it irritates skin, for 101 plants, from NC State's Plant Toolbox
  and the RHS. Food crops count only a part people might eat, such as a potato's green tubers.
  It's never "safe": a plant without it says it isn't known (#268, #269, #270).

### Changed

- **Searching for a plant ignores accents**: "arandano" finds _arándano azul_, and "pina"
  finds _piña_, in the care guide, a plant's species and the Plants page's search by species
  (#267).

### Fixed

- **Typing on an iPhone**: while the keyboard is open, the tab bar and a form's **Save** no
  longer float above it with the page showing below. The tab bar hides, and **Save** stays at
  the end of the form, until the keyboard closes (#273).
- **About names the release again**: it showed no plant name after 1.0 Jasmine. It now says
  1.3.0 (Monstera), and a test checks that every new version has its name (#276).

## [1.2.0] - 2026-11-26

**Lavender.** Trust: every care profile checked against published sources, toxicity to pets
for many more plants, a plant's care history next to what was predicted, and fixes from a
second usability test, on phones.

### Added

- **Add details right after one tap**: when care is logged with its button or Today's check
  mark, the confirmation now offers **Add details or another day…**, next to **Undo**, to add
  how much water was given, how the soil was, or the day it was really done. In the usability
  test, people logged yesterday's watering as today, or left out the amount (#250).
- **Change the pot from where it's shown**: under **About** on a plant's page, the pot has a
  **Change** link (or **Add**, without one) that opens the plant's form at the pot size. In the
  usability test, everyone looked there or in the care guide before finding **Edit** (#251).
- **A plant's care history, next to what Sunfleck predicted**: **History**, next to **Why?** on
  each care schedule, shows when the care was done, how many days before or after it was due,
  the soil feedback and the water given, with a row of dots to see it at a glance.
- **How well watering fits each plant**: a watering schedule's **History** starts with how often
  the soil was just right in the last 90 days, from your "How was the soil?" answers, and
  whether that's better than the 90 days before.
- **Exports keep past predictions**, so a restored household's history can still be compared
  with them. Exports from earlier versions still import; their care is shown
  as done "before Sunfleck predicted it".
- **Toxicity to pets, for many more plants**: 63 plants and genera now say they're known to
  be toxic to cats or dogs, up from 29. Among them are garden and kitchen plants such as
  tulips, daffodils, daylilies (to cats), onions and garlic, tomatoes, citrus, mint, lavender
  and hydrangeas, and houseplants such as the ZZ plant, croton and string of pearls. Catnip,
  pencil cactus and two _Cordyline_ species are new to the dataset. Where the ASPCA's list has
  no entry, the NC State Extension Plant Toolbox or Pet Poison Helpline is the source. Each
  flag cites its source, and a plant without one still says "not known", never "safe"; see
  the [review](docs/toxicity-review-2026-11.md) (#238).

### Changed

- **Putting off care is in plain sight on a plant's page**: when care is due, the **⋯** next to
  its button is now a **Later** button, as on Today. In the usability test, it was looked for
  under **Add a schedule** first (#254).
- **Adding a photo is easier to spot**: over a plant's cover photo, the round camera button is
  now labelled **Add a photo**, and **Crop**, offered after adding one, stands out and stays
  longer. In the usability test, the camera button was missed, and **Edit** taken for it
  (#253).
- **Settings says its name**: the gear at the top is now labelled **Settings**. In the usability
  test, people looked for it in their profile, Today, the care guide and Plants first (#252).
- **Notifications say when nothing will be sent**: until this device or another way is added,
  the times say that nothing is sent yet, and so does saving them. On an iPhone or iPad, **This
  device** lists the steps to add Sunfleck to the Home Screen. In the usability test, everyone
  took the times for the whole setup (#241).
- **Inviting someone is harder to miss**: the household name's **Save** stays off until the
  name changes, and leaving with an email typed but nobody invited asks first. In the usability
  test, people pressed that **Save** instead of **Create invitation** (#241).
- **Every care profile checked against published sources**: the last 22, from cacti and ferns
  to vegetables and garden shrubs, now cite extension services and the RHS, like the first
  eight. Some values changed: ferns, begonias and Christmas cacti are told they need a little
  more light; air plants are watered every 3–4 days; citrus, ferns and hoyas are watered when
  the soil is less dry; border perennials are no longer reminded to be fed, as most don't need
  it. Days between waterings are still starting estimates. A plant given a care profile by hand
  keeps it; see the [review](docs/care-review-2026-11-part-2.md).
- **Busy Lizzies have their own care profile**, for shade: they were treated as sun-loving
  bedding, so a shady bed looked too dark for them.

## [1.1.0] - 2026-11-20

**Kalanchoe.** Care details: record how much water you gave, frame your profile picture again
after saving it, and eight care profiles checked against published sources.

### Added

- **How much water was given**: when logging a watering, say how much you gave, in ml or litres,
  or fl oz, cups or gallons for imperial units. One tap fills in the amount Sunfleck suggests.
  The amount shows in the plant's care history, and it's in exports and the API (`amount_ml`)
  (#222).
- **Frame your profile picture again**: tap it, or **Adjust**, to move and zoom it later without
  choosing the photo again, or go back to the middle of the photo. This works for pictures
  chosen from 1.1 on, as Sunfleck now keeps the photo they're cut from. To adjust an older
  picture, choose it again once (#221).

### Changed

- **Eight care profiles checked against published sources**: tropical aroids, indoor trees,
  succulents, epiphytic orchids, bromeliads and Mediterranean herbs, and two new ones,
  **Dracaena** (corn plants and dragon trees, which need less light than other indoor trees)
  and **Rosemary**. Each now cites extension services, the RHS and the American Orchid Society,
  and some values changed: aroids are watered when the top half of the soil is dry, so they
  get a little more water each time. Days between waterings are still starting estimates. A plant
  given a care profile by hand keeps it; see the [review](docs/care-review-2026-11.md).
- **Plants, Seeds and Wishlist share one header**, so the switch between them stays in the same
  place, also while Seeds and Wishlist load (#213).

## [1.0.3] - 2026-11-16

**Jasmine.** Fixes from using 1.0.2: switches fill their width on phones again.

### Fixed

- **Switches on phones**: the choices in a switch such as Metric / Imperial on the Profile page,
  or the Plants views, fill the switch again on a touch screen. They were pushed to the left,
  and the highlight around the chosen one was only as wide as its word (#220).

## [1.0.2] - 2026-11-15

**Jasmine.** Fixes from using 1.0.1: the app shows its new icon beside its name too.

### Fixed

- **One icon everywhere**: the top of the app and the sign-in pages now show the new app icon,
  the leaf on a sun disc, as the browser tab and the home screen do. They showed a plain leaf
  and a potted plant.

## [1.0.1] - 2026-11-15

**Jasmine.** Fixes from using 1.0: a photo added from the top of a plant's page becomes its
cover, the Plants views no longer jump, and a new app icon.

### Changed

- **A new app icon**: a curved leaf on a warm sun disc. It's simpler, so it still reads as a
  browser tab icon, and there's now a `favicon.ico` for browsers and tools that ask for one.

### Fixed

- **A photo added from the top of a plant's page becomes its cover**: the camera button on the
  cover used to add the photo to its history only, leaving the old cover in place. Photos added
  from the gallery leave the cover as it is.
- **Plants, Seeds and Wishlist no longer jump**: the switch between them sat higher on Plants
  than on the other two.

## [1.0.0] - 2026-11-14

**Jasmine.** Sunfleck grows up: a new look across the whole app, in light and dark, built
around what people stumbled on in a usability test; step-by-step setup for a new household;
photo cropping; and a security review and a code quality review, with every finding fixed.
From 1.0 on, the API, the plugin interface, the settings and your data stay compatible
within a major version ([what's promised](docs/stability.md)).

**Before upgrading**, read [how to upgrade](docs/install.md#upgrading), make a backup, and
check these, which can change how your Sunfleck behaves:

- **Port 8000 is only reachable from the server itself.** If phones or computers on your
  network open `http://<server>:8000` directly, set `SUNFLECK_LISTEN_ADDRESS=0.0.0.0` in
  `.env`, and download the new `compose.yaml`.
- **Behind an HTTPS proxy, browsers are told to use only HTTPS for a year** (HSTS). Only set
  `SUNFLECK_BEHIND_PROXY=true` with HTTPS you'll keep.
- **Without `EMAIL_URL`, emails are no longer written to the log.** Admins copy invitation and
  password-reset links in the app.
- **API clients:** `/api/v1/wishlist`, `/api/v1/seeds` and a plant's `/conversations` answer
  `{"items": [...], "count": n}` instead of a plain list.

### Added

- **Step-by-step setup** (UI plan, part 12): a new household's **Getting started** button opens
  a short flow, one question per screen: where your plants live, the room or spot (with its
  window, on the same screen), which plant it is, and when it was last watered. Finishing adds
  the plant with its suggested routine and opens its page. Each step is saved as you go, and
  coming back starts at the first step not done. It takes 2 page changes, where adding a room
  with a window and then a plant took 7. Adding plants and places the usual way is unchanged.

- **Cropping photos** (#67): frame a new profile picture in a circle before saving it. Open
  a plant photo and choose **Crop** to pick the part its thumbnails and the plant's cover
  show. The whole photo is kept, so the crop can be changed later. Exports include crops,
  and older exports still import.

- **Stability guarantees** ([docs/stability.md](docs/stability.md)): from 1.0, the API under
  `/api/v1/`, the plugin interface, settings, the Docker image and your data stay compatible
  within a major version, and anything removed is deprecated first. Upgrades work from any
  earlier release in one step. Tests check that the API and the plugin interface keep
  everything they had.

### Changed

- **Plugins are listed by name** in Settings, so the two AI plugins sit together. Before,
  the order depended on how the plugins happened to be installed.
- **Easier to tap and to find your way** (UI plan, part 1): on phones and tablets, every
  button, menu item and choice is at least 44×44 pixels, as the style guide asks. Every page
  has the same header: a way back to the page it belongs to (Settings' pages now have one
  too), the title, its main action, and rarer actions in a "⋯" menu. Headings between cards
  are no longer small capitals, so they stand out from the labels inside the cards. Care
  that's overdue is red and care due today orange everywhere, rings included.
- **The Plants page** (UI plan, part 2) starts with the plants: the search field and one
  **Filter** button (room, status, without a care routine) in place of four rows of
  filters, with the filters in use shown as chips that remove them. Each card has a larger
  photo and says in words what the plant needs next ("Water today", "Fertilize in 5 days"),
  in place of three unlabelled rings, plus "Low light" when its spot is too dark. Print QR
  labels is in the page's "⋯" menu.
- **A plant's care in one card** (UI plan, part 3): the rings, the care buttons and the care
  schedule were three places saying when to water; now one **Care** card has a row per
  schedule with its ring, when it's due in words, how often (tap to change it) and a button
  named for the care. Its **⋯** menu puts care off in one tap (tomorrow, in 3 days, in a
  week), so putting care off from a plant's page takes 3 taps instead of 5. Other care,
  earlier care and a new schedule are under the rows.
- **A plant's page is shorter and calmer** (UI plan, part 4): light is one **Light** card
  (whether it gets enough now and what would help, then the windows and lamps that reach it,
  then each season under **Through the year**, in words such as "Bright" with the
  mol/m²/day dimmed beside them, also on a room's page). The care profile, pot, soil and
  notes are one **About** card, which also shows where a plant was grown from. Propagate,
  Print a label and Write to an NFC tag moved to the **⋯** menu at the top, so the
  Propagation and Label cards are gone. On wide screens the page has two columns, and the
  photo is shown at 4:3 instead of cropped to a strip.
- **A way back that stays in reach on phones** (UI plan, part 5): on a page inside another
  (a plant, a room, a setting), the top bar shows a back arrow to that page and the page's
  "⋯" menu, and the page's name once you've scrolled past it, as in a native app. The back
  arrow goes to the page it belongs to, also when a plant was opened from a QR label.
  Today, Plants, Places, the Care guide and Settings keep the logo bar.
- **Today** (UI plan, part 6): the done button and **Later** are 44 pixels, easy to hit; on a
  wide screen the list is narrower, so a plant's name and its buttons sit together; groups
  are named by room alone when you have one place ("Kitchen", not "Home · Kitchen"); and a
  finished row fades and folds away instead of the list jumping under your thumb (not when
  your system asks for less motion).
- **Forms** (UI plan, part 7): in the plant, room and place forms, **Save** and **Cancel**
  stay at the bottom of the screen (above the tab bar on phones) while you fill them in, so
  it's clear the form goes on. A plant's photo is a large "Add a photo" tile that shows the
  photo once chosen, and "When was it last watered?" is a row of one-tap choices. Forms are
  narrower on wide screens.
- **Places** (UI plan, part 8): with one home, the Places tab is that home's page, with its
  rooms and **Add a room or spot** right there, so adding a room with a window takes 7 taps
  over 3 pages instead of 8 over 4. Rooms and plants are listed as full-width rows that say
  what they are ("Indoor · South window", "No light source yet") with an arrow, and a room's
  **Edit** and **Print QR labels** are at the top.
- **Seeds and the wishlist are views of the Plants tab** (UI plan, part 9): "Plants · Seeds ·
  Wishlist" at the top of each, and the Plants tab stays lit on all three. Seeds moved to
  `/plants/seeds`; the old `/seeds` address still works.
- **The Care guide** (UI plan, part 10) lists care profiles as compact cards, two side by side
  on wider screens, each with its description in two lines, and **All · Indoor · Outdoor**
  above them in place of headings far apart.
- **Settings** (UI plan, part 11): each Settings card is one link with an arrow, to the page
  it describes. **Notifications** starts with **This device**, the whole answer for most
  people; ntfy, Telegram, email and the rest are folded under **Other ways**, and the page no
  longer opens by explaining Apprise. A plugin's switch says **Off** when it's off (it said
  **On** either way), and its version moved into its details.
- **Loading looks like the page** (UI plan, part 13): Today, Plants and a plant's page show
  their shape while they load, instead of a spinner. The sign-in and setup pages show
  Sunfleck's mark larger, with a line saying what it is. The README's screenshots are new.
- **A new look**: a cleaner, more modern design across the whole app, in light and dark mode.
  It uses the Plus Jakarta Sans typeface, which is bundled with Sunfleck, so no font service
  is contacted. Pages are soft grey-green with white cards, and headings are clearer. The
  green is brighter, and every text colour still meets WCAG AA contrast in both modes.
- **Today and plant pages**:
  - Today shows how many plants need care, beside its title.
  - Care that's due has a filled done button, and "Due today" stands out in orange.
  - A plant's page shows water, fertilizer and light as rings, still described in words.
- **Empty pages** have a small illustration: no plants or places yet, nothing on the wishlist,
  no seeds, no search results, and nothing to do today.
- **Deleting a window, grow light or harvest asks first**, as deleting a plant or a room does.
  Deleting a light also takes it away from the plants it reaches, with their distance from it.
- **Easier to read**: plugin and care profile names are no longer in capitals, and a place's
  page no longer shows its coordinates (only its time zone, when it isn't your device's).
- **Gentle motion**: cards rise into place as a page opens, and done buttons give a little
  when tapped. None of it shows if your device is set to reduce motion.
- **Plant cards show care as small rings**, like a plant's page, instead of thin bars.
- **Add a photo from the top of a plant's page**: a camera button on the cover photo, or
  **Add a photo** over the placeholder of a plant without one. The Photos card keeps its
  button too.

- **Easier everyday care**, from the 1.0 usability test:
  - **Put off care** from a plant's page: under **More care**, or with the alarm button
    beside a schedule. Pick tomorrow, 3 days, a week, or any day. On Today, the ⋯ button
    is now **Later**, with **Snooze until a day…**.
  - **Add earlier care**, beside a plant's care buttons, logs care for another day.
    The question after a watering now says which one it's about ("How was the soil when
    you watered yesterday?").
  - **Water all** names its room on Today ("Water all 2 in Living room"), and a room's
    page can water all its plants at once.
- **Easier setting up**, from the 1.0 usability test:
  - Rooms, shelves, beds and balconies are called **rooms and spots**, not "locations",
    and places are added with **Add a home or garden**.
  - **Adding a plant** asks for its room right after its name, uses its species' care
    profile without asking (choose another later, under **Edit**), and folds pot material,
    soil and notes under **More details**.
  - Leaving a plant, room or place form with unsaved changes asks first.
- **Settings** have their own page, behind the gear at the top, saying what each is for,
  with a shortcut to **Invite someone**. The account menu keeps your profile and signing
  out. On the household page, inviting someone comes first, in its own card.
- **Cropping is easier to find**: tap a plant's cover photo to open it, and **Crop** is
  offered right after adding a photo.
- **The light check says first** whether a plant gets enough light now, and what to do
  about it, before the numbers.

- **API: four lists can be paged** before the API is frozen in 1.0: `GET /api/v1/wishlist`,
  `/api/v1/seeds` and `/api/v1/plants/{id}/conversations` now answer
  `{"items": [...], "count": n}` instead of a plain list, and `/api/v1/plants/{id}/harvests`
  gains `count`. All four take `limit` (at most 500, the default) and `offset`. Clients that
  read these lists must read `items`; the app does.

- **Port 8000 is only reachable from the computer Sunfleck runs on**, in the Compose file: a
  reverse proxy on the same computer is then the only way in. **If you open
  `http://<server>:8000` from other devices**, set `SUNFLECK_LISTEN_ADDRESS=0.0.0.0` in `.env`
  and download the new `compose.yaml`.

- **Installing a plugin with Docker is documented**: a short `Dockerfile` that builds on
  Sunfleck's image ([plugins.md](docs/plugins.md#5-installing)).

### Fixed

- **On Today, a care row's ⋯ menu was hidden behind the rows below it**, so only its first
  item could be tapped. This came with the new look's card animation.
- **A digest or evening reminder set between 23:46 and 23:59 was never sent**: the worker
  checks every 15 minutes, and the next check was already the next day. It's now sent then,
  just after midnight.
- The message when your browser can't tell where you are (choosing a place) had too little
  contrast.
- **Searching for "bromeliad" found nothing** when adding a plant: each bromeliad genus
  (_Guzmania_, _Vriesea_, _Aechmea_ and others) now has "bromeliad" as a common name, so it's
  found and gets the Bromeliad care profile.
- **Snoozed care came back early** whenever its due date moved: after editing the plant
  (its pot, light or room), or with every new forecast from the weather plugin. A snooze now
  lasts until the day it was put off to, or until the care is logged.
- **Setting `SUNFLECK_ENCRYPTION_KEY` on a Sunfleck that ran without it** made every stored
  secret unreadable: notification addresses, plugins' API keys, and the Web Push key, which
  broke every device's notifications. Secrets stored before the key was set now stay
  readable, and the new `manage.py reencrypt_secrets` moves them all to the first key, so an
  old key can be removed ([how to replace a key](docs/install.md#replacing-the-encryption-key)).
- **The day's first look at Today was slow**: every schedule was worked out again inside that
  request, about 15 database queries per plant (332 for 25 plants, where it's otherwise 7).
  The worker did it once a night at 02:23 UTC, which for sites far from UTC was the evening
  before or the late morning. It now runs every hour and recalculates the schedules of each
  site whose day has begun, so Today finds them done. When it hasn't (the worker is down),
  Today now reads what the plants share once instead of for each plant: 61 queries for those
  25 plants instead of 332, nearly all of them saving the new due dates.
- **A household that used a care type of its own couldn't be deleted** in the admin site. It
  now can; a care type that's in use still can't be deleted on its own.
- **Two care types with the same name** can no longer be made by two people at the same
  moment. Upgrading numbers any that already exist ("Bottom water (2)").
- **Two imports started at the same moment** can no longer both fill a household.
- **Exporting is quicker for large households**: a handful of database queries in all, rather
  than five for each plant, and photos are copied into the file without being held in memory
  whole.
- **The Claude plugin works with models released after it**: it used to ask only the models on
  its own list to think briefly and to retry declined questions on Anthropic's fallback
  model, so a newer model (such as Claude Fable 5.2) was slower, dearer and less reliable.
  It now asks every model, and asks again without an option a model doesn't take. It also
  leaves room for the thinking that the newest models always do, which could cut off the
  answer to a photo diagnosis.
- **When the AI plugin fails, the app says so**, instead of saying that no AI plugin is turned
  on. A diagnosis is shown even if its photo can't be kept.
- **The AI is told on which day care was given in the place's own time zone**: in Sydney, a
  plant watered on Monday morning was described as watered on Sunday.
- **Mistakes that ended in "Unexpected response (500)"** now say what's wrong: care dated
  before the year 2000, the same schedule added twice at the same moment, and an import with
  an overlong household name. An unexpected error says that something went wrong, in your
  language.

### Security

- **The Django admin site** (`/admin/`) no longer has a sign-in form of its own, which wasn't
  covered by the limits on failed sign-ins: you sign in to Sunfleck, then open it.
- **Behind an HTTPS proxy** (`SUNFLECK_BEHIND_PROXY=true`), cookies are only sent over HTTPS,
  and the limits on failed sign-ins count each person rather than everyone behind the proxy
  together.
- **A Content-Security-Policy** on every page allows only Sunfleck's own scripts, as a
  safeguard against injected ones.
- **oauthlib** 4.0.1 (used by Apprise for some notification services), for CVE-2026-49272.
- `SECURITY.md` describes how Sunfleck is protected, and what the people running it should know.
- **The first account**, which can open the Django admin site and so every household on the
  server, can no longer be given a password-reset link or removed by another Admin: that let
  an Admin of one household take it over. Only its owner can do either; they reset a
  forgotten password by email, or with `manage.py changepassword` on the server.
- **One household per person** is now enforced in the admin site, which refuses to add
  someone to a second household. Should someone already have two, they always get the
  older one, instead of whichever the database returned first.
- **Web Push devices** can only use the push services browsers use (Google's, Mozilla's,
  Apple's and Microsoft's; `SUNFLECK_PUSH_HOSTS` adds more), and a failed push shows only the
  push service's status, not its answer. Before, any member could add a "device" at an
  address on the server's network and read the start of its answer in the error message.
  Devices already added at another address stop receiving pushes, with a message saying why.
- **Plugins' API endpoints** need a signed-in member, and a CSRF token for changes, unless the
  plugin makes an endpoint public with `auth=None`. Before, they were open to anyone unless the
  plugin checked, and had no CSRF protection even when it did. No built-in plugin has
  endpoints, so nothing was exposed; it's fixed before the plugin interface is frozen in 1.0.
- **The limits on failed sign-ins hold**: they're counted in the database (or Redis), so the
  web workers share them and a restart doesn't reset them; before, each worker counted on its
  own. Port 8000 is no longer open to the network by default, so nobody can bypass the proxy
  and claim another address, and the Nginx example now sets `X-Forwarded-For`, without which
  the proxy passed on whatever address a visitor claimed.
- **With two AI plugins on, each question went to both**, with the plant's history and photos,
  and both services billed for it, though only one answer was used. Now only the first AI
  plugin that answers is asked; the next is asked only if it fails. The same holds for plant
  identification and frost dates.
- **Without email set up, invitation and password-reset links no longer go to the log**,
  where anyone who can read the logs could use them; anyone could ask for a reset email. The
  log only notes that an email wasn't sent. Admins copy the links in the app, as before; if
  you're the only Admin and locked out, use `manage.py changepassword`.
- **Only the sign-in endpoints the app uses are reachable** under `/_allauth/`; the others
  (sign-up, email addresses, phone numbers) answer 404. Adding an email address there ended
  in a server error and left a stray row behind.
- **First-run setup can't be completed twice at once on PostgreSQL**: two requests in the
  same moment could both make an account with the admin site.
- **The Docker image's base images are pinned by digest**, so a release can be rebuilt
  exactly; Dependabot keeps them up to date.
- **A stored API key is only sent to the server it was saved for**: in the OpenAI-compatible
  plugin, changing the server address asks for the key again, also for **Test**. Before, an
  Admin could have another Admin's key sent to an address of their choice. Plugins can bind
  a secret to their own settings the same way (`bound_to`).
- **The OpenAI-compatible plugin only accepts `http://` and `https://` addresses**, and no
  longer writes what a failing server answered to the log, which could repeat parts of a
  question (or of a local file, with a `file:` address).
- **A few slow requests no longer stop the app for everyone**: each of the 2 web server
  processes now answers 4 requests at once (`WEB_THREADS`), so two questions to a slow AI
  model, or two tests of a notification server that doesn't answer, leave room for everyone
  else.
- **Limits on how much work one request or member can cause**: requests over 25 MB are refused
  before they're read (they used to be read whole, without signing in, before any check), and
  so are photos over 50 megapixels, which took hundreds of MB of memory to decode. Each member
  may ask the AI 10 times a minute, identify a plant 10 times, and test a notification
  channel 5 times; each of these is slow, and may cost money. The Caddy example now limits
  request sizes too.
- **Behind an HTTPS proxy, browsers are told to use only HTTPS for a year** (HSTS), so a
  first visit over `http://` can't be intercepted. **Only turn on `SUNFLECK_BEHIND_PROXY`
  with HTTPS that you'll keep**: browsers that visited won't open the site over `http://`
  for a year.
- **The health check no longer tells strangers the exact version**, which says which known
  problems apply. Members, and the server itself, still see it.
- **Photos in an imported export** are stored as uploads are: as WebP files without their
  metadata (such as where a phone photo was taken), named by Sunfleck. Before, they were
  stored as they came, with the archive's file names, and a photo with too many pixels ended
  the import with an error instead of saying what was wrong. Sunfleck's own exports still
  import byte for byte.

## [0.9.0] - 2026-11-06

**Iris.** Help from an AI model, only when someone asks for it: Claude joins the AI plugins,
a photo of a struggling plant gets likely causes and what to do, and questions about a plant
are answered from its care and history, in conversations the household can read.

### Added

- **AI (Claude)**: a plugin for Anthropic's Claude models, with your own API key, next to the
  OpenAI-compatible one. Claude Sonnet by default; the model is a setting. It reaches
  `api.anthropic.com`, only when someone asks for a suggestion.
- **What's wrong?**: on a plant's page, take or choose a photo of a struggling plant, add a few
  words if you like, and the household's AI plugin suggests likely causes and what to do,
  from the photo together with the plant's care, place and recent history. It says when to
  act soon, and when the photo isn't clear enough. The photo can be kept on the plant. With
  the OpenAI-compatible plugin, it needs a model that can look at photos.
- **Ask about this plant**: a conversation with the household's AI plugin about one plant,
  which knows its species, place, pot, schedules and recent care. Follow-up questions continue
  it. Conversations are kept under **Questions** on the plant's page for the whole household
  to read (Gardeners and Admins can ask and delete), and are included in exports.

## [0.8.0] - 2026-11-06

**Hibiscus.** For collectors: grow new plants from the ones you have and keep track of where
each came from, print QR labels or write NFC tags that open a plant's page, and keep a
wishlist. Grow lights now take each plant's distance into account, and three dead ends found
by the click counts are gone.

### Added

- **Add a place and a location from the plant form** (#120): with no places yet, the plant
  form adds your home and its first room in a dialog, instead of a link away from the form.
  With places already, **Add a location** adds a room or bed to one of them. The new location
  is chosen for the plant, and nothing typed is lost.
- **Propagation and lineage**: **Propagate** on a plant's page adds cuttings, divisions,
  offsets or seedlings as plants of their own, with its species, care profile, location and
  lights. They're marked with the new **Propagating** status, watered but not fertilized
  until they've taken. Each plant shows the one it was grown from, and the plants grown from
  it. Exports include this, and older exports still import.
- **QR and NFC labels**: each plant's page shows a QR code that opens it. **Print QR labels**
  prints a sheet of them, for all plants, one location's or chosen ones, in three sizes. On
  Chrome for Android, **Write to an NFC tag** writes the plant's address to a tag. Labels use
  `SUNFLECK_PUBLIC_URL` when it's set.
- **A wishlist** of plants you'd like to have, with where to get them and notes; add one from
  the Plants page or a species' page in the Care guide. **Got it** opens the plant form filled
  in, and saving the plant takes it off the list. Exports include it.
- **Add a care type while logging care or adding a schedule** (#121): **Add a care type**
  under the care type opens the same dialog as Settings → Care types, and the new type is
  chosen, without losing what you've typed.

### Changed

- **Grow lights take each plant's distance into account** (#144), as windows already did: the
  plant form asks how far below the light each plant is, and a grow light can say where its
  brightness was measured ("600 at 45 cm"). Plants nearer the light get more light, and
  ones further away less. Plants without a distance get the same light as before.
- **Today shows a new household how to get started** (#122): until there's a plant, a
  checklist (a place, a location in it, a first plant) replaces the empty lists of care, ticks
  off each step that's done, and has a button for the next. It replaces the two cards that
  linked to the Places and Plants pages.

### Fixed

- **Screen readers announce the loading spinners** ("Loading…", "Loading map…").
- **A seeds card's Edit button** isn't cut off by long notes on a phone.

## [0.7.0] - 2026-11-06

**Gardenia.** Growing food outside: garden beds with their size, frost dates for each place, a
sowing calendar for the seeds you have, and a harvest log. Adding a light no longer means
leaving the plant form.

### Added

- **Add a window or grow light from the plant form** (#98): when a plant's room has no lights
  yet, or is missing one, add it without leaving the form. The new light is chosen for the
  plant, and nothing typed is lost.
- **In the care dataset:** the Madagascar dragon tree (_Dracaena marginata_), known to be toxic
  to cats and dogs (ASPCA), and the avocado (_Persea americana_), as an indoor tree.
- **Garden beds**: an outdoor location can be a raised bed or a bed in the ground, with its
  width and length. Raised beds dry out sooner, so their plants are watered a little more
  often, and a bed's size gives how much water the whole bed needs ("about 20 mm: 60 L for the
  whole bed"). Exports include beds, and older exports still import.
- **Seeds**: a list of the seeds you have (from the Plants page), with their species, variety,
  how many, and the year to sow them by. Exports include them.
- **A harvest log**: log what you pick from vegetables, herbs and fruit, weighed or counted, and
  see the year's total on the plant's page. Exports include harvests.
- **A sowing calendar** for your seeds: when to sow, plant out and harvest each, from the
  place's frost dates, sorted into now, the next four weeks and later. Today mentions what to
  sow or plant out now, and **Sown** adds the seedlings as a plant.
- **Crop timing** in the care dataset: when to sow, plant out and harvest 32 vegetables, herbs
  and annual flowers, in weeks from the frost dates. The Care guide shows it ("Sow indoors: 8
  to 6 weeks before the last frost"). It's a draft, written like the timings on seed packets.
- **Frost dates** for each site: the typical last spring frost and first autumn frost, for
  sowing and planting out. The weather plugin estimates them once from 20 years of Open-Meteo's
  past weather (a new host, `archive-api.open-meteo.com`); or enter them on the site's page.
  Plugins can give them with the new `frost_dates` hook.

### Changed

- **How much to water plants in the ground follows the soil water balance** (with the weather
  plugin): a watering puts back what the soil holds, 10 to 20 mm depending on the plant,
  instead of 25 mm a week spread over the interval. Plugins can give the amount with
  `Adjustment.amount_mm`.

### Fixed

- **Screen readers name the close button of dialogs and notifications** ("Close"), instead of
  only "button".
- **The water and fertilizer bars update as soon as care is logged** (#136): on a plant's page
  and in the list, they kept the old due date until the page was opened again. The same went
  for moving a plant, or changing its pot or light.

## [0.6.1] - 2026-11-01

**Fuchsia.** Fixes from using 0.6: the background worker now runs its jobs on Docker
installs, and the logs are quieter.

### Changed

- **Quieter logs**: the web server no longer logs every request, most of which are health
  checks and app files. Warnings and errors are still logged. Set `SUNFLECK_ACCESS_LOG=true`
  to log every request again.

### Fixed

- **The worker couldn't run its jobs** on Docker installs: the image came with an empty job
  queue owned by root, which each new volume copied, so the worker failed quietly and
  reminders, weather updates and nightly recalculations didn't run. The image no longer has it,
  and Sunfleck removes the old one when it starts.
- **Data files Sunfleck can't write to** now stop it at startup, with the command that fixes
  them, instead of making the worker fail quietly.

## [0.6.0] - 2026-11-01

**Fuchsia.** Care where you are: notifications from the app itself, care in your calendar,
and outdoor watering that follows the weather. Plugins can be tested before saving, and their
page is tidier.

### Added

- **Test a plugin before saving it**: plugins that can be checked have a **Test** button on
  the Plugins page, which tries the settings in the form without saving them, and says what's
  wrong if they don't work (#93). The AI plugin asks the model a tiny question, the Pl@ntNet
  plugin checks the API key with a blank image, and the weather plugin checks that Open-Meteo
  can be reached. Plugins add a test with the new `check_settings` hook.
- **Notifications from the app itself (Web Push)**: under Notifications, **Get notifications
  on this device** sends the digest and reminders to that phone or computer, without ntfy or
  another app. Each device then shows as a channel to test, rename or pause. It needs Sunfleck
  over HTTPS; on iPhone and iPad, the app added to the Home Screen.
- **Care in your calendar**: under Notifications, **Get a calendar address** gives you a
  private iCal feed of the next two weeks of care, for Google Calendar, Apple Calendar and
  others. The address is shown once (only a hash of it is kept), and a new one stops the old.
- **Outdoor watering that follows the weather**: with the weather plugin on, outdoor plants are
  due when a soil water balance says the soil is dry again: the water the weather took since
  watering (Open-Meteo's evapotranspiration), the rain, and what the soil holds. **Why?** shows
  the numbers; the plugin's README has the formula. Plugins can give a due date of their own
  (`Adjustment.due_on`) and know when a plant was last watered.
- **Tidier Plugins page**: each plugin's card folds away, still showing its name, whether it's
  on, and badges for an error, for sending data and for unsaved changes (#95). Plugins that are
  off start folded; turning one on opens it, so **Save** and what it sends are in sight. Your
  choice is remembered in the browser.

### Changed

- **ntfy with an access token**: the help under a notification address, and the user guide,
  now show where the token goes (`ntfys://tk_token@your-server/your-topic`).

### Fixed

- **AI suggestions from a slow model**, such as an Ollama model that has to load first, could
  fail after 30 seconds: the web server stopped any request that took longer. It now allows
  250 seconds (`WEB_TIMEOUT`), longer than the AI plugin waits for an answer. Identifying a
  plant with Pl@ntNet, which waits up to 30 seconds, is no longer cut off either.

## [0.5.1] - 2026-10-31

**Echinacea.** Fixes from using 0.5: no more error page when the app was open during an update,
and a clear message when `SECRET_KEY` isn't set.

### Fixed

- **A missing `SECRET_KEY` is now explained**: starting Sunfleck with `SECRET_KEY` empty in
  `.env` only said "dependency failed to start: container … is unhealthy". `docker compose up`
  now stops straight away and says to set `SECRET_KEY`, and the troubleshooting section covers
  an unhealthy container.
- **An error after an update**: an app that was open during an update could show "Unexpected
  Application Error! 'text/html' is not a valid JavaScript MIME type" when opening a page.
  The app now reloads itself once to get the new version, and a file that no longer exists is
  reported as not found (#89).

## [0.5.0] - 2026-10-31

**Echinacea.** AI suggestions and toxicity to pets: an optional AI plugin (OpenAI, or your own
model with Ollama) that suggests a care profile for unusual plants, flags for houseplants known
to be toxic to cats and dogs, and asking when a new plant was last cared for.

### Added

- **Toxicity to pets**: 28 houseplant genera and species now carry a "known to be toxic to
  cats / dogs" flag, each linking to the specific ASPCA Animal Poison Control entry it comes
  from (#84). Everything else stays "unknown" rather than guessed as safe.
- **Suggest a care profile with AI**, for plants whose species has no care profile: with an AI
  plugin on, **Suggest with AI** on the plant form asks which built-in profile fits best, and
  why ("Hoyas grow on trees and like to dry out a little"). The AI can only choose one of the
  built-in profiles, so the care itself always comes from the reviewed dataset, and nothing
  changes until you use the suggestion.
- **AI plugin (OpenAI-compatible)**, off until an Admin turns it on: suggestions from an AI
  model through OpenAI, or a model you run yourself with Ollama or LM Studio. It's only asked
  when you ask for a suggestion, and every answer is checked before it's used. Plugins can
  offer other AI services through the new `complete_json` hook.
- **When was it last cared for?** Adding a plant asks roughly when it was last watered and
  fertilized (today, a few days ago, about a week ago, or don't know), so its first due dates
  and care bars start from there instead of from the day it was added (#76). The answer is
  kept in its history, marked "Estimated when added".

## [0.4.1] - 2026-10-30

**Dahlia.** Fixes from using 0.4: sensible water amounts for bigger pots, and what to add
when a plant's light isn't known.

### Changed

- **When a plant's light isn't known**, its page now says what to add (the windows or grow
  lights that reach it, or a location's sun exposure) instead of leaving the light check out.

### Fixed

- **Water amounts for bigger pots** were far too high: they were a share of the whole pot's
  volume, which grows with the cube of its width (2.8 gallons for a 15-inch pot). They're now
  the water to wet again the soil that dried since the last watering, at most the top 10 cm
  (4 in) or so: about 2 litres (half a gallon) for that pot. Small pots change little. Every
  plant's amount is updated when Sunfleck starts.

## [0.4.0] - 2026-10-30

**Dahlia.** Smarter care: humidity in the predictions, care at a glance, light through the
year, and schedules that learn from how you water. Also an About page.

### Added

- **About Sunfleck**, in the account menu: which version is running, with its release notes,
  the version of the care data, the licences and the source code, and credits.
- **Humidity in watering predictions**: indoors, dry air means watering sooner and damp air
  later. A location's own humidity setting is used; without one, and with the weather plugin
  on, it's estimated in cold weather from the outdoor dew point and the room's temperature
  (heated winter air is dry). The location's page shows the estimate, and **Why?** mentions
  when the air is dry for a plant that likes humid air.
- **Care at a glance**: slim water, fertilizer and light bars on each plant's card and page.
  Water and fertilizer run down until the care is due (red when it's due or overdue, grey
  while it rests); light shows how the plant's spot compares with what it likes at this time
  of year. Each bar is also said in words ("Water in 2 days", "Light: a bit low for this
  plant"), on the page and for screen readers.
- **Is this spot bright enough?** A plant's page compares the light at its spot with what it
  likes, season by season, with a tip when it's too dim or too bright, and says how much
  light each window or grow light gives it now. A location's page shows each window's light
  through the year (at 1 m from the glass) and each grow light's.
- **Learning from how you water**: when your last few waterings were all clearly further apart
  (or closer together) than a plant's schedule, its page offers to match the schedule to your
  routine, e.g. "You've been watering about every 9 days, but the schedule says every 6".
  Nothing changes unless you accept; **Why?** then says so, and you can go back to Sunfleck's
  own estimate. No suggestion when your soil feedback disagrees (e.g. watering less often, but
  the soil was too dry). "Not now" hides it for a month.

### Fixed

- On iPhones, the tab bar sat higher than needed: the space for the home indicator was counted
  twice.

## [0.3.0] - 2026-10-30

**Camellia.** Easier everyday use: the main pages one tap away, profile pictures, moving
plants between locations, and finding plants without a care routine.

### Added

- **Plants without a care routine** are marked "No routine yet" in the plant list, which can
  show only them. Today's notice links straight to the plant when there's one, or to that
  list.
- **Move plants here** on a location's page: move plants from elsewhere, those without a
  location first. Their schedules adjust to the new location.
- **Profile pictures:** choose one under Profile. It's shown in the header, the household's
  member list and the care history, only to your household. Not included in exports.

### Changed

- **Navigation:** the main pages (Today, Plants, Places, Care guide) are one tap away, in a tab
  bar at the bottom on phones and at the top on wider screens. The account menu keeps your
  settings, your household and signing out.

### Fixed

- After signing out, signing in again starts on Today. It sometimes returned to the page you
  signed out from instead.

## [0.2.0] - 2026-10-30

**Bougainvillea.** How much water to give, and the first fixes from using 0.1.

### Added

- **How much water to give**: each predicted watering says roughly how much, in your units:
  from the pot's size for plants in pots, or as a depth of water (like rain) in the ground.
- **Pot height** (optional), for a better estimate of how much soil a pot holds. It also
  refines when to water: shallow pots dry out sooner.

### Changed

- **Plant identification:** after you pick a suggestion with **Use**, the suggestions give way
  to what it set ("Species set to …"), with a link to see them again.

### Fixed

- On iPhones, the page no longer zooms in (and stays zoomed) when you tap into a field: text
  in fields is at least 16 px on touch screens.

## [0.1.0] - 2026-10-28

**Azalea.** The first release.

### Added

- **Places**: sites on a map, with their time zone and hemisphere; indoor and outdoor
  locations; windows and grow lights, and an estimate of the light each plant gets through
  the seasons.
- **Plants**: species search by common, scientific and older names; care profiles; pots and
  soil; photos, made smaller and stripped of their location data on upload; statuses.
- **Care**: one-tap logging, logging with details, a timeline per plant, built-in care types
  and a household's own.
- **Predicted care**: watering and fertilizing intervals worked out from the care profile,
  light, temperature, pot, season and weather, with an explanation, and adjusted from
  feedback on the soil. Fixed intervals for anything else. A suggested routine for new plants.
- **Today**: due and overdue care by location, snooze and skip, and the week ahead.
- **A care guide** with care profiles for over 300 genera and species.
- **Notifications** through Apprise (ntfy, Telegram, email, Discord, Signal and about 100
  more): a daily digest, an evening reminder and frost warnings, in each person's time zone.
- **Households**: invitations, and the Admin, Gardener and Viewer roles. Each person sets their
  language, units (metric or imperial) and notifications.
- **Plugins** (off until an Admin turns them on), with encrypted API keys:
  - Weather (Open-Meteo): weather on Today, frost warnings, and outdoor watering that follows
    rain and heat.
  - Plant identification (Pl@ntNet): identify a plant from a photo when adding it.
- **Export and import** of a household as a ZIP file, to back up or move to another server.
- **An installable app** (PWA) for phones and computers.
- **Translations**: set up for the app and the server, ready for contributions.
- **Docker image** for `linux/amd64` and `linux/arm64`, with SQLite by default, PostgreSQL and
  Redis optional, and a background worker.

[Unreleased]: https://github.com/mazelado/sunfleck/compare/v2.12.0...HEAD
[2.12.0]: https://github.com/mazelado/sunfleck/compare/v2.11.0...v2.12.0
[2.11.0]: https://github.com/mazelado/sunfleck/compare/v2.10.0...v2.11.0
[2.10.0]: https://github.com/mazelado/sunfleck/compare/v2.9.0...v2.10.0
[2.9.0]: https://github.com/mazelado/sunfleck/compare/v2.8.1...v2.9.0
[2.8.1]: https://github.com/mazelado/sunfleck/compare/v2.8.0...v2.8.1
[2.8.0]: https://github.com/mazelado/sunfleck/compare/v2.7.0...v2.8.0
[2.7.0]: https://github.com/mazelado/sunfleck/compare/v2.6.0...v2.7.0
[2.6.0]: https://github.com/mazelado/sunfleck/compare/v2.5.0...v2.6.0
[2.5.0]: https://github.com/mazelado/sunfleck/compare/v2.4.1...v2.5.0
[2.4.1]: https://github.com/mazelado/sunfleck/compare/v2.4.0...v2.4.1
[2.4.0]: https://github.com/mazelado/sunfleck/compare/v2.3.0...v2.4.0
[2.3.0]: https://github.com/mazelado/sunfleck/compare/v2.2.0...v2.3.0
[2.2.0]: https://github.com/mazelado/sunfleck/compare/v2.1.0...v2.2.0
[2.1.0]: https://github.com/mazelado/sunfleck/compare/v2.0.0...v2.1.0
[2.0.0]: https://github.com/mazelado/sunfleck/compare/v1.6.0...v2.0.0
[1.6.0]: https://github.com/mazelado/sunfleck/compare/v1.5.0...v1.6.0
[1.5.0]: https://github.com/mazelado/sunfleck/compare/v1.4.0...v1.5.0
[1.4.0]: https://github.com/mazelado/sunfleck/compare/v1.3.0...v1.4.0
[1.3.0]: https://github.com/mazelado/sunfleck/compare/v1.2.0...v1.3.0
[1.2.0]: https://github.com/mazelado/sunfleck/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/mazelado/sunfleck/compare/v1.0.3...v1.1.0
[1.0.3]: https://github.com/mazelado/sunfleck/compare/v1.0.2...v1.0.3
[1.0.2]: https://github.com/mazelado/sunfleck/compare/v1.0.1...v1.0.2
[1.0.1]: https://github.com/mazelado/sunfleck/compare/v1.0.0...v1.0.1
[1.0.0]: https://github.com/mazelado/sunfleck/compare/v0.9.0...v1.0.0
[0.9.0]: https://github.com/mazelado/sunfleck/compare/v0.8.0...v0.9.0
[0.8.0]: https://github.com/mazelado/sunfleck/compare/v0.7.0...v0.8.0
[0.7.0]: https://github.com/mazelado/sunfleck/compare/v0.6.1...v0.7.0
[0.6.1]: https://github.com/mazelado/sunfleck/compare/v0.6.0...v0.6.1
[0.6.0]: https://github.com/mazelado/sunfleck/compare/v0.5.1...v0.6.0
[0.5.1]: https://github.com/mazelado/sunfleck/compare/v0.5.0...v0.5.1
[0.5.0]: https://github.com/mazelado/sunfleck/compare/v0.4.1...v0.5.0
[0.4.1]: https://github.com/mazelado/sunfleck/compare/v0.4.0...v0.4.1
[0.4.0]: https://github.com/mazelado/sunfleck/compare/v0.3.0...v0.4.0
[0.3.0]: https://github.com/mazelado/sunfleck/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/mazelado/sunfleck/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/mazelado/sunfleck/releases/tag/v0.1.0
