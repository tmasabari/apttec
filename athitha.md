---
layout: page
title: Athitha
permalink: /athitha/
---

Welcome to **Athitha's** personal portfolio and learning journal.

> This page is a starting template. Publish only information that Athitha is comfortable sharing publicly.

## Resume

### About me

A short personal introduction will appear here.

### Education

Add an overview of academic interests, subjects, and learning milestones, without private school or contact details.

### Skills and interests

- Add interests, creative skills, and areas of learning.
- Add technologies, languages, or hobbies as appropriate.

### Projects and achievements

Add selected projects, competitions, certificates, and achievements with dates and descriptions.

## Journal

A space to record learning, projects, ideas, and milestones.

{% assign entries = site.posts | where: "journal", "athitha" | sort: "date" | reverse %}
{% if entries.size > 0 %}
<ul>
{% for entry in entries %}
  <li><a href="{{ entry.url | relative_url }}">{{ entry.title | escape }}</a> — {{ entry.date | date: "%d %B %Y" }}</li>
{% endfor %}
</ul>
{% else %}
_No public journal entries yet._
{% endif %}

### Writing a journal entry

Create a file named `YYYY-MM-DD-your-title.md` in `_posts/` with:

```yaml
---
layout: post
title: "My learning update"
date: 2026-12-26
journal: athitha
---
Write your public journal entry here.
```

[Return to the home page]({{ '/' | relative_url }}) · [Atheraa's page]({{ '/atheraa/' | relative_url }})
