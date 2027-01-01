---
layout: page
title: Professional Profile
kicker: Sabarinathan Arthanari · Tamil Nadu, India
subtitle: Enterprise AI & Cloud Architect — 21+ years designing, modernizing, and shipping reliable software systems.
permalink: /profile/
description: "Professional profile, credentials, expertise, and selected engineering work for Sabarinathan Arthanari — Enterprise AI & Cloud Architect."
---

## Summary

I am an **Enterprise AI & Cloud Architect** with over **21&nbsp;years of experience in IT**, focused on turning architecture decisions into dependable, maintainable products and platforms. My work bridges hands-on engineering (.NET, C#, SQL Server, Azure, modern web systems) with applied AI engineering—agentic workflows, verification discipline, and resource-constrained local inference.

> **Aptwork.co** is my personal engineering portfolio and independent product showcase—not an agency or commercial company claim.

## Public ATS résumé status

An owner-approved, redacted public ATS résumé PDF is **pending final review** before being published in this repository. For confidentiality and privacy reasons, this public page intentionally omits private phone numbers, personal email addresses, employer-confidential details, and non-public benchmarks.

- **LinkedIn profile:** [linkedin.com/in/sabarinathana]({{ site.linkedin_url }}){: rel="noopener noreferrer"}
- **GitHub profile:** [github.com/{{ site.github_username }}](https://github.com/{{ site.github_username }}){: rel="noopener noreferrer"}
- **Stack Overflow:** [stackoverflow.com/users/5201128]({{ site.stackoverflow_url }}){: rel="noopener noreferrer"}

## Key AI credentials

- **Claude Certified Architect – Foundations**
- **Gemini Enterprise Agent Development**

## Core expertise

| Domain | Focus areas |
|---|---|
| Enterprise &amp; Cloud Architecture | Distributed systems, Microsoft Azure, storage &amp; reporting modernization, multi-tenant web platforms, integration patterns |
| Software &amp; Platform Engineering | .NET / C#, .NET Standard, SQL Server, legacy-to-cloud adapters, API design, maintainability, automated testing |
| Agentic AI &amp; Context Engineering | Agent-neutral engineering skills, scoped context retrieval, policy guardrails, independent verification gates |
| Local &amp; Edge Inference | Quantization, AMD RDNA4 Vulkan/ROCm tuning, speculative decoding, deterministic routing, loopback observability |

## Selected portfolio highlights

This list reads directly from the shared project catalog (`_data/projects.yml`) so statuses remain consistent with the homepage.

{% assign featured_all = site.data.projects | where: "featured", true %}
<ul>
{% for p in featured_all %}
  <li>
    <strong>{% if p.primary_cta_url and p.primary_cta_url != "" %}<a href="{% if p.primary_external %}{{ p.primary_cta_url }}{% else %}{{ p.primary_cta_url | relative_url }}{% endif %}"{% if p.primary_external %} rel="noopener noreferrer"{% endif %}>{{ p.title }}</a>{% else %}{{ p.title }}{% endif %}</strong>
    — <em>{{ p.status }}</em>. {{ p.tagline }}
  </li>
{% endfor %}
</ul>

## Career arc (high-level public overview)

- **21+ years in enterprise IT:** Progressed through hands-on .NET software engineering, technical leadership, and solution/enterprise architecture for production business platforms.
- **Reusable modernization engineering:** Authored open-source utilities and adapters—including [AzureBlobAdapter](https://github.com/tmasabari/AzureBlobAdapter){: rel="noopener noreferrer"} and [AptTecReports](https://github.com/tmasabari/AptTecReports){: rel="noopener noreferrer"}—to reduce cloud migration friction and reporting infrastructure overhead.
- **Independent AI products &amp; local inference (current):** Shipping the [Spoken English Micro-Trainer]({{ '/SpokenEnglish/' | relative_url }}) public beta, incubating privacy-first on-device tooling, and benchmarking local LLM inference on consumer hardware.

_Detailed role timeline, employer names, and quantified enterprise delivery impact are pending owner review before publication on this public site._

## Contact

Please connect via [LinkedIn]({{ site.linkedin_url }}){: rel="noopener noreferrer"} for professional inquiries, architecture roles, or speaking/collaboration requests. A direct public contact method will be added here once approved.

[← Return to Aptwork home]({{ '/' | relative_url }})
