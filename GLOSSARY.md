# Plant Health Tracker

A personal record of one person's indoor plants: what each one is, how and when to water it, and how its health changes over time.

## Plants

**Plant**:
One individual specimen the owner keeps, with a nickname that defaults to its species' common name. Two pothos are two Plants.
_Avoid_: Item, entry, specimen

**Archived Plant**:
A Plant the owner no longer keeps (died, given away). It leaves all schedules and reminders; its history remains viewable.
_Avoid_: Deleted plant, dead plant

**Species**:
The botanical identity of a Plant, with scientific and common name. Many Plants can share one Species.
_Avoid_: Type, kind, variety

**Growing Conditions**:
The optional facts about where and how a Plant lives, such as light level, pot material, pot size, and drainage.
_Avoid_: Environment, setup, placement

## Health

**Check-in**:
A dated photo of a Plant submitted to record its current state. A Plant's Check-ins form its history.
_Avoid_: Update, snapshot, upload

**Health Assessment**:
The judgment attached to a Check-in: overall status and issues observed, compared against the previous Check-in. It produces Recommendations and may revise the Care Plan.
_Avoid_: Diagnosis, report, analysis

**Check-in Reminder**:
A monthly prompt to take a new Check-in for a Plant, delivered alongside a Watering Day.
_Avoid_: Photo reminder

## Care

**Care Plan**:
A Plant's current watering interval and tolerance window. Revisions from a Health Assessment take effect immediately.
_Avoid_: Schedule, care guide

**Recommendation**:
A single improvement action suggested for a Plant (repot, fertilize, move away from the vent). It stays open until the owner marks it done or dismisses it.
_Avoid_: Task, suggestion, tip

**Care Note**:
A dated, free-text entry the owner writes on a Plant to record what they did or noticed.
_Avoid_: Comment, journal entry, log

**Watering**:
A logged occurrence of the owner watering a Plant on a given date. The Plant's next due date counts from its most recent Watering.
_Avoid_: Watering event, log entry

**Watering Day**:
A date on one of the owner's chosen weekdays when all Plants due are watered together. Plants are snapped onto the nearest Watering Day their tolerance window allows.
_Avoid_: Schedule day, care day
