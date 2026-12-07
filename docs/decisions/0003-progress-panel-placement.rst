3. Progress Panel Placement
---------------------------

Status
------

Proposed

Context
-------

This app adds a competency criteria panel to the top of the main column of
the Learning app's Progress tab.  In a course with competency criteria, the
Course completion card and the Grades card that Learning shows there do not
accurately describe a learner's progress.  `openedx-core issue 839`_ asks
for a site-wide choice: the panel takes the place of both cards in such
courses, or sits above them.  tutor-mfe is to expose that choice to Tutor
operators (`openedx-core issue 828`_).

Learning renders each card as the default content of its own slot,
``org.openedx.frontend.slot.learning.progressTabCourseCompletion.v1`` and
``org.openedx.frontend.slot.learning.progressTabCourseGrade.v1``.
frontend-base registers a slot's children as the widget ``defaultContent``.
Whether a course has criteria is known only once the criteria request,
which loads them from the LMS, answers.  Whether to show the cards
therefore has to follow the state of that request.

Decision
--------

**The setting.**  The placement is the app config key
``PROGRESS_PANEL_PLACEMENT``, set in this app's own ``config`` in the site
config.  Its values are ``replacement``, the default, which the app bundles
in its ``defaultConfig``, and ``above``.  The value is trimmed and compared
case-insensitively, and any other value behaves as ``replacement``.

**The behavior.**  With ``replacement``, a course with competency criteria
shows the panel in place of both cards, and a course without criteria, or
one whose criteria request fails, shows both cards.  Both cards stay hidden
until the criteria request succeeds or fails.  Once a request for the
course has failed, the cards stay shown while a later request is pending,
and give way to the panel only if a later request returns criteria.  With
``above``, both cards always show, with the panel above the Course
completion card.

**The mechanism.**  With ``replacement``, the app replaces the layout of
both slots with a layout that renders the slot's widgets without
``defaultContent`` until the course is known to have no criteria or the
criteria request has failed.  This is the pattern frontend-base `ADR 0011`_
prescribes for showing or hiding a slot's default content conditionally.
Each layout replacement carries a condition that reads the setting, so with
``above`` the app replaces no layout.  If the layout throws, an error
boundary, reset for each course, falls back to frontend-base's
``DefaultSlotLayout``, which shows the cards.

Consequences
------------

* A slot has one layout, and the last layout replacement registered wins,
  which ADR 0011 makes the intended rule.  With ``replacement``, a site
  that runs another app replacing the layout of either slot is not
  supported, and should use ``above``.  If Learning later gives either slot
  a layout of its own, this app's layout replaces it, so recheck this
  decision when Learning changes these slots.
* Under frontend-base `ADR 0018`_, which is Proposed, the key is part of
  this app's contract.  Renaming it is breaking, and so is removing or
  renaming a value, because a site config that sets it would stop working
  as it did.  Adding a value is not breaking, and a package older than a
  new value treats it as ``replacement``, like any unknown value.  Changing
  the default is not breaking under ADR 0018.
* The decision relies on the panel's widget id,
  ``org.openedx.frontend.widget.competencies.progressPanel.v1``, the two
  Learning slot ids, and ``defaultContent``.  It publishes no new widget
  id.
* With ``replacement``, the cards in every course wait for the criteria
  request.  To keep that wait short while the LMS is failing, the criteria
  request retries a server or network failure once instead of three times,
  with either value.
* No existing site changes behavior on upgrade: no release of this package
  has been published.
* Choosing the placement per course is deferred.  issue 839 leaves it out
  of scope.
* Two questions stay open for issue 828: whether tutor-mfe writes the value
  into the site config at image build or delivers it at runtime, and
  whether it always writes a value, in which case tutor-mfe's default is the
  one that takes effect on Tutor sites.  Both delivery routes work, because
  frontend-base merges runtime config before the first render.

Rejected Alternatives
---------------------

**A widget replacement of** ``defaultContent``.  A widget would replace
each card and render the slot's children again when the course has no
criteria.  That is the wrapper bolted onto a widget id that ADR 0011
rejects.  frontend-base also strips the slot's children from the props it
passes to widgets, so the widget would have to read them from the slot
context instead, and it would work only through an ``idAliases`` entry and
the order of the site's ``apps``.

**A wrapping operation.**  frontend-base has none, by ADR 0011.

**A conditional removal of** ``defaultContent``.  A slot operation's
condition receives no course, and frontend-base does not evaluate it again
when the criteria request answers.

**A function that takes the placement.**  issue 828 describes tutor-mfe
passing the value to a function the package exports.  App config is
frontend-base's standard mechanism for operator settings, and a function
would add a second one.

**Replacing the layout of the whole Progress tab.**  The app would take
over Learning's page structure to control two cards.

References
----------

* `openedx-core issue 839`_: the placement setting.
* `openedx-core issue 828`_: the tutor-mfe setting.
* frontend-base `ADR 0011`_: Slot layouts instead of a wrapping operation.
* frontend-base `ADR 0018`_: What counts as a breaking change for an app.

.. _openedx-core issue 839: https://github.com/openedx/openedx-core/issues/839
.. _openedx-core issue 828: https://github.com/openedx/openedx-core/issues/828
.. _ADR 0011: https://github.com/openedx/frontend-base/blob/main/docs/decisions/0011-no-slot-wrapping-operation.rst
.. _ADR 0018: https://github.com/openedx/frontend-base/blob/main/docs/decisions/0018-app-breaking-changes.rst
