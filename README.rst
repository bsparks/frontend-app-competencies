frontend-app-competencies
#########################

|license-badge| |status-badge| |ci-badge| |codecov-badge|

.. |license-badge| image:: https://img.shields.io/github/license/openedx/frontend-app-competencies.svg
    :target: https://github.com/openedx/frontend-app-competencies/blob/main/LICENSE
    :alt: License

.. |status-badge| image:: https://img.shields.io/badge/Status-Experimental-orange

.. |ci-badge| image:: https://github.com/openedx/frontend-app-competencies/actions/workflows/ci.yml/badge.svg
    :target: https://github.com/openedx/frontend-app-competencies/actions/workflows/ci.yml
    :alt: Continuous Integration

.. |codecov-badge| image:: https://codecov.io/github/openedx/frontend-app-competencies/coverage.svg?branch=main
    :target: https://codecov.io/github/openedx/frontend-app-competencies?branch=main
    :alt: Codecov

Purpose
=======

This is the Open edX frontend app for competency based education.
Currently, its purpose is to show learners their progress toward the
competencies a course is tagged with, starting with widgets on the Progress
tab of the Learning frontend app.

The app adds two widgets to the Learning app's Progress tab: a competency
progress panel at the top of the main column, and a competency summary at the
top of the right column, above the certificate status panel.  The main-column
panel shows the course's competency criteria, grouped by taxonomy, and renders
nothing for a course without them.  Each named subsection row shows a status
oval: "Available", "Partially Attempted", "Not Demonstrated", or
"Demonstrated" with the learner's percentage score.  A result the course hides
from the learner, or a subsection that is not released, reads "Available".
Each card heading also shows its competency's status in an oval, and each tag
row shows its tag's status after a pipe.  A hidden subsection result masks its
competency and every ancestor to "Available", except a tag demonstrated in
another course, whose card then names that course with a link.
Depending on the
``PROGRESS_PANEL_PLACEMENT`` setting (see Configuration), the panel either
replaces Learning's Course completion and Grades cards or sits above them.  The
summary is still a placeholder, and appears on every course's Progress tab.

This package is a `frontend-base`_ application: a library that plugs into
the Open edX frontend shell rather than a standalone webpack-bundled MFE.

.. _frontend-base: https://github.com/openedx/frontend-base

Getting Started
===============

Prerequisites
-------------

`Tutor`_ is the recommended platform for developing a frontend app.  See
the `relevant tutor-mfe documentation`_ to get started.

.. _Tutor: https://github.com/overhangio/tutor

.. _relevant tutor-mfe documentation: https://github.com/overhangio/tutor-mfe#mfe-development

This app needs a running Open edX LMS, which is `openedx-platform`_.  The
competency data it will display comes from `openedx-core`_, a library of
Django apps that ``openedx-platform`` installs.

.. _openedx-platform: https://github.com/openedx/openedx-platform
.. _openedx-core: https://github.com/openedx/openedx-core

Standalone Development
----------------------

The Progress tab widgets do not appear in standalone mode, because they
render only inside the Learning app.  To see them, skip this section and
follow `Developing Against the Learning App`_.

Use the version of Node specified in the ``.nvmrc`` file.

To run this app against a running Open edX backend:

.. code-block:: sh

    npm install
    npm run dev

The dev server picks up configuration from ``site.config.dev.tsx`` and
serves the app at the port and public path configured in the ``dev``
script in ``package.json``.

To develop against a local checkout of ``frontend-base`` at the same time,
bind-mount it as an npm workspace:

.. code-block:: sh

    mkdir -p packages/frontend-base
    sudo mount --bind /path/to/frontend-base packages/frontend-base
    npm install
    npm run dev:packages

Developing Against the Learning App
-----------------------------------

The widgets appear only inside the Learning app.  To see them, host this
package in a local `frontend-template-site`_ checkout, whose development
site already includes the Learning app.  You also need a running Open edX
backend.

Follow the template site's `Local Development with Workspaces`_
instructions to put this repository under its ``packages/`` directory.
`How I do frontend-base development`_ describes the same workflow in more
detail.

Then add this app to the template site's ``site.config.dev.tsx``:

.. code-block:: typescript

    import { competenciesApp } from '@openedx/frontend-app-competencies';

    const siteConfig: SiteConfig = {
      // ...
      apps: [
        // ...
        learningApp,
        competenciesApp,
      ],
    };

Start the site with ``npm run dev:packages``, from the root of the template
site.  It builds this package, rebuilds it when it changes, and serves the
site.

Log in to the LMS, then open a course's Progress tab at
``<site base URL>/learning/course/<course id>/progress``.  Both widgets
appear there.  The site's base URL is the ``baseUrl`` in the template site's
``site.config.dev.tsx``.  The course ID is the part of a course's address in
the LMS that starts with ``course-v1:``.

To see what course staff see when they view a learner's progress, log in as
a user with staff access to the course and add the learner's user ID to the
address: ``.../progress/<user id>``.  The summary then also shows a
``Learner:`` line with that ID.  This needs a version of the Learning app
that passes ``targetUserId`` to the two slots (`frontend-app-learning pull
request 2291 <https://github.com/openedx/frontend-app-learning/pull/2291>`__).
With an older version, the line does not appear, and the status ovals show the
requesting user's own statuses, not that learner's.  To find a user ID, go to
the ``/admin/auth/user/``
page of the LMS's Django admin and open the user.  The number in the address
of the user's page is the ID.

The competency panel shows nothing until the LMS serves
``/api/cbe/v1/courses/<course>/criteria/``, which
`openedx-core PR 949 <https://github.com/openedx/openedx-core/pull/949>`__
adds and which is not merged yet.

The status ovals need two more LMS requests: the competency statuses endpoint,
``/api/cbe/v1/courses/<course id>/competency-statuses/``, from
`openedx-core issue 738 <https://github.com/openedx/openedx-core/issues/738>`__,
and the Progress API, ``/api/course_home/v1/progress/<course id>``.  When
either request fails, the cards show without ovals, without any tag statuses,
and without an error message.

Whether a subsection is released is judged in the browser, from the viewer's
own course outline (on the staff route, not the learner's) and the browser's
clock.  Near a release date, a staff viewer, or a browser whose clock is
skewed, can therefore see a different oval.

.. _frontend-template-site: https://github.com/openedx/frontend-template-site
.. _Local Development with Workspaces: https://github.com/openedx/frontend-template-site#local-development-with-workspaces
.. _How I do frontend-base development: https://discuss.openedx.org/t/how-i-do-frontend-base-development/19501

Building and Testing
--------------------

To lint, test, and build locally:

.. code-block:: sh

    npm run lint
    npm test
    npm run build
    npm run build:ci

``npm run build`` compiles the library into ``dist/`` via ``tsc`` and
``tsc-alias``.  This is what gets published and consumed by sites.

``npm run build:ci`` runs ``openedx build`` against ``site.config.ci.tsx``
so webpack traverses the full app graph.  This catches issues, such as
broken lazy-loaded imports, that ``tsc`` and Jest would not surface.

Project Structure
-----------------

The layout follows the standard `frontend-base app layout`_:

- ``src/app.ts`` - the app configuration imported by ``site.config.*.tsx``
- ``src/constants.ts`` - the app's ``appId``, and the IDs of its widgets and
  of the Learning slots they go into
- ``src/data/`` - the LMS requests, the transforms that build the competency
  cards, the response and card types, and the hooks the widgets use
- ``src/index.ts`` - the package's public exports (this is a library)
- ``src/slots.tsx`` - the slot operations the app applies to the shell
- ``src/slots/`` - the slots this app offers to consumers
- ``src/widgets/`` - the widgets this app inserts into slots
- ``src/widgets/CompetencyProgress/`` - the two Progress tab widgets and their
  slot operations

.. _frontend-base app layout: https://github.com/openedx/frontend-base/blob/main/docs/how_tos/migrate-frontend-app.md#src-file-structure

Configuration
-------------

``getAppConfig`` resolves three sources, in order of increasing
precedence: the app's bundled ``defaultConfig``, the site's
``commonAppConfig``, and the app's ``config``.  The first is set in
``src/app.ts`` at build time.  The other two are the operator's, the
second applying to every app on the site and the third to this app
alone; in edx-platform they arrive as ``MFE_CONFIG`` and
``MFE_CONFIG_OVERRIDES['<app>']``.  See `ADR 0017`_.

The app reads one setting.

``PROGRESS_PANEL_PLACEMENT``
  Where the competency panel goes on the Progress tab: ``replacement``, the
  default, or ``above``.  The value is trimmed and compared without regard to
  case, and anything other than ``above`` behaves as ``replacement``.

  ``replacement``
    In a course that has competency criteria, the panel takes the place of two
    of Learning's cards, because neither accurately describes a learner's
    progress in such a course.  Learners in these courses no longer see:

    - the Course completion card, which shows how much of the course content
      the learner has completed;
    - the Grades card, which shows the current grade against the passing
      grade, the letter-grade ranges, credit eligibility, and the upgrade
      prompt for audit learners.

    In a course without criteria, or when the criteria request fails, both
    cards show as usual.  In every course, both cards stay hidden until the
    criteria request succeeds or fails, so that they never appear and then
    disappear while the criteria load.  If the course has criteria but the
    panel cannot be shown, for example because the course outline fails to
    load, the cards' place stays empty.

  ``above``
    Both cards always show.  In a course with criteria, the panel appears
    above the Course completion card.

  With either value, the Grade summary and Detailed grades sections below the
  cards, and any certificate status message between them, are unchanged.

To set it without Tutor, put it in the ``config`` of this app in the site
config's ``apps``:

.. code-block:: tsx

    apps: [
      // ...
      { ...competenciesApp, config: { PROGRESS_PANEL_PLACEMENT: 'above' } },
    ],

On a Tutor site, `openedx-core issue 828`_ plans a tutor-mfe setting that
chooses the value.  That issue is open and the setting does not exist yet.

In ``replacement``, the app replaces the layout of two Learning slots,
``org.openedx.frontend.slot.learning.progressTabCourseCompletion.v1`` and
``org.openedx.frontend.slot.learning.progressTabCourseGrade.v1``.  A slot has
one layout.  If another app also replaces the layout of either slot, the app
listed later in ``apps`` wins, which is the rule frontend-base intends for
layout replacements (see `ADR 0011`_).  A site with another app that replaces
the layout of either slot should use ``above``.

.. _openedx-core issue 828: https://github.com/openedx/openedx-core/issues/828

.. _ADR 0011: https://github.com/openedx/frontend-base/blob/main/docs/decisions/0011-no-slot-wrapping-operation.rst

.. _ADR 0017: https://github.com/openedx/frontend-base/blob/main/docs/decisions/0017-bundled-app-config-defaults.rst

Internationalization
--------------------

Please refer to the `frontend-base i18n howto`_ for documentation on
internationalization.

.. _frontend-base i18n howto: https://github.com/openedx/frontend-base/blob/main/docs/how_tos/i18n.rst

Branches and Releases
=====================

This app is published to NPM by ``semantic-release``, and its branches follow
`OEP-10 ADR 0002`_:

``main``
  Unstable.  Every merge publishes a prerelease on the ``alpha`` dist-tag.
  Breaking changes land here with no DEPR process and no warning, so it is
  not supported in production.  All changes, including bug fixes, should
  target this branch first.

``stable``
  Carries the newest stable major and owns the ``latest`` dist-tag.  Changes
  arrive here as backports from ``main``, and no breaking change lands after
  publication.

``n.x`` and ``n.m.x``
  Maintenance branches for majors and minors that ``stable`` has moved past.
  Each owns the dist-tag matching its own name, so consumers select a
  maintained line by semver range, e.g. ``"1.x"``.

Cut ``stable`` from ``main`` when the app is first ready for production use;
until then, ``main`` and its alphas are all there is.  Both ``.releaserc`` and
the ``Release CI`` workflow already know the whole layout, including the
maintenance branch patterns, so a new line starts publishing as soon as it is
pushed.

.. _OEP-10 ADR 0002: https://docs.openedx.org/projects/openedx-proposals/en/latest/processes/oep-0010/decisions/0002-frontend-stable-branches.html

Slots
=====

This app does not offer any slots yet.  When it does, each one will be
documented in the ``src/slots/`` directory.  See `the slots ADR`_ for
naming and lifecycle conventions.

.. _the slots ADR: https://github.com/openedx/frontend-base/blob/main/docs/decisions/0009-slot-naming-and-lifecycle.rst

Development Roadmap
===================

The work planned for this app is tracked as epics in the ``openedx-core``
repository, in rough descending order of priority:

- `View competency criteria for gradeable subsections`_
- `View competency status of gradeable subsections`_
- `Competency status summary sidebar`_
- `Competency status sunburst`_
- `Competency status sunburst tooltip`_
- `Recommended next action`_

.. _View competency criteria for gradeable subsections: https://github.com/openedx/openedx-core/issues/730
.. _View competency status of gradeable subsections: https://github.com/openedx/openedx-core/issues/736
.. _Competency status summary sidebar: https://github.com/openedx/openedx-core/issues/742
.. _Competency status sunburst: https://github.com/openedx/openedx-core/issues/745
.. _Competency status sunburst tooltip: https://github.com/openedx/openedx-core/issues/749
.. _Recommended next action: https://github.com/openedx/openedx-core/issues/753

Getting Help
============

If you're having trouble, we have discussion forums at
https://discuss.openedx.org where you can connect with others in the
community.

Our real-time conversations are on Slack. You can request a `Slack
invitation`_, then join our `community Slack workspace`_.  Work on
this app is discussed in the `#competency-criteria channel`_.  For general
frontend questions, the best place is the `#wg-frontend channel`_.

For anything non-trivial, the best path is to open an issue in this
repository with as many details about the issue you are facing as you
can provide.

https://github.com/openedx/frontend-app-competencies/issues

For more information about these options, see the `Getting Help`_ page.

.. _Slack invitation: https://openedx.org/slack
.. _community Slack workspace: https://openedx.slack.com/
.. _#competency-criteria channel: https://openedx.slack.com/archives/C09A1BN1CSE
.. _#wg-frontend channel: https://openedx.slack.com/archives/C04BM6YC7A6
.. _Getting Help: https://openedx.org/getting-help

License
=======

The code in this repository is licensed under the AGPLv3 unless otherwise
noted.

Please see `LICENSE <LICENSE>`_ for details.

Contributing
============

Contributions are very welcome.  Please read `How To Contribute`_ for
details.

.. _How To Contribute: https://openedx.org/r/how-to-contribute

This project is currently accepting all types of contributions, bug fixes,
security fixes, maintenance work, or new features.  However, please make
sure to have a discussion about your new feature idea with the maintainers
prior to beginning development to maximize the chances of your change
being accepted. You can start a conversation by creating a new issue on
this repo summarizing your idea.

The Open edX Code of Conduct
============================

All community members are expected to follow the `Open edX Code of
Conduct`_.

.. _Open edX Code of Conduct: https://openedx.org/code-of-conduct/

People
======

The assigned maintainers for this component and other project details
may be found in `Backstage`_. Backstage pulls this data from the
``catalog-info.yaml`` file in this repo.

.. _Backstage: https://open-edx-backstage.herokuapp.com/catalog/default/component/frontend-app-competencies

Reporting Security Issues
=========================

Please do not report security issues in public.  Email
security@openedx.org instead.
