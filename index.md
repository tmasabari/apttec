---
layout: home
title: ""
description: "Enterprise AI & Cloud Architect with 21+ years in IT. Explore independent AI products, production-proven .NET and cloud engineering, and local inference research."
---

<section class="hero" aria-labelledby="hero-title">
  <div class="container hero-grid">
    <div class="hero-copy">
      <p class="hero-kicker">Sabarinathan Arthanari · Aptwork.co</p>
      <h1 id="hero-title" class="hero-title">Enterprise AI &amp; Cloud Architect</h1>
      <p class="hero-lead">
        Building practical AI products and engineering reliable enterprise systems. Over 21&nbsp;years in IT across cloud architecture, .NET modernization, agentic AI workflows, and constrained local inference.
      </p>
      <div class="hero-actions">
        <a class="btn btn-primary" href="#products">Explore products <span aria-hidden="true">→</span></a>
        <a class="btn btn-secondary" href="{{ '/profile/' | relative_url }}">Profile &amp; résumé</a>
      </div>
      <div class="hero-quick-links">
        <span>Direct launch:</span>
        <a href="{{ '/SpokenEnglish/' | relative_url }}">Spoken English Beta</a>
        <a href="https://github.com/{{ site.github_username }}" rel="noopener noreferrer">GitHub</a>
        <a href="{{ site.linkedin_url }}" rel="noopener noreferrer">LinkedIn</a>
      </div>
    </div>

    <aside class="hero-summary" aria-label="At a glance">
      <p class="hero-summary-label">From architecture to working products</p>
      <dl class="hero-facts">
        <div>
          <dt>Experience</dt>
          <dd>21+ years · Enterprise IT &amp; architecture</dd>
        </div>
        <div>
          <dt>AI Credentials</dt>
          <dd>Claude Certified Architect – Foundations</dd>
        </div>
        <div>
          <dt>Focus Areas</dt>
          <dd>Agentic AI · .NET &amp; Azure · Edge inference</dd>
        </div>
        <div>
          <dt>Public Beta</dt>
          <dd><a href="{{ '/SpokenEnglish/' | relative_url }}">Spoken English Micro-Trainer →</a></dd>
        </div>
      </dl>
    </aside>
  </div>
</section>

<section class="band" id="products" aria-labelledby="products-heading">
  <div class="container">
    <div class="section-header">
      <p class="section-kicker">01 · Featured Products</p>
      <h2 id="products-heading" class="section-title">Independent AI products</h2>
      <p class="section-desc">
        Practical, privacy-conscious software built from architecture through working release. Each card states its exact current maturity—public beta, private release, or private repository pending review.
      </p>
    </div>

    <div class="grid-products">
      {% assign products = site.data.projects | where: "group", "product" %}
      {% for project in products %}
        {% if forloop.first %}
          {% include project-card.html project=project variant="feature" eager=true %}
        {% else %}
          {% include project-card.html project=project variant="feature" %}
        {% endif %}
      {% endfor %}
    </div>
  </div>
</section>

<section class="band band--subtle" id="engineering" aria-labelledby="engineering-heading">
  <div class="container">
    <div class="section-header">
      <p class="section-kicker">02 · Production-Proven Engineering</p>
      <h2 id="engineering-heading" class="section-title">Reusable enterprise innovations</h2>
      <p class="section-desc">
        Open-source libraries and developer tools shaped by real-world .NET, Azure, and multi-tenant web modernization constraints.
      </p>
    </div>

    {% assign prod_items = site.data.projects | where: "group", "production" %}
    <div class="grid-production">
      {% for project in prod_items %}
        {% if project.featured %}
          {% include project-card.html project=project variant="production" %}
        {% endif %}
      {% endfor %}
    </div>

    <div class="grid-production-secondary">
      {% for project in prod_items %}
        {% unless project.featured %}
          {% include project-card.html project=project variant="compact" %}
        {% endunless %}
      {% endfor %}
    </div>
  </div>
</section>

<section class="band band--lab" id="lab" aria-labelledby="lab-heading">
  <div class="container">
    <div class="section-header">
      <p class="section-kicker">03 · AI Engineering Lab</p>
      <h2 id="lab-heading" class="section-title">Resource-constrained inference research</h2>
      <p class="section-desc">
        Local and edge LLM engineering focused on quantization, native Vulkan/ROCm performance, speculative decoding, deterministic routing, and host observability.
      </p>
    </div>

    <p class="lab-notice">
      <strong>Maturity boundary:</strong> Shipped products and production libraries appear above. Projects in this lab are active benchmarks, upstream patch series, design baselines, and incubating experiments.
    </p>

    {% assign lab_items = site.data.projects | where: "group", "lab" %}
    <div class="lab-feature">
      {% for project in lab_items %}
        {% if project.featured %}
          {% include project-card.html project=project variant="production" %}
        {% endif %}
      {% endfor %}
    </div>

    <div class="grid-lab">
      {% for project in lab_items %}
        {% unless project.featured %}
          {% include project-card.html project=project variant="compact" %}
        {% endunless %}
      {% endfor %}
    </div>
  </div>
</section>

<section class="band" id="profile" aria-labelledby="profile-heading">
  <div class="container">
    <div class="section-header">
      <p class="section-kicker">04 · Professional Profile</p>
      <h2 id="profile-heading" class="section-title">Architecture depth with hands-on delivery</h2>
      <p class="section-desc">
        Over 21&nbsp;years designing, modernizing, and shipping enterprise software—now focused on dependable AI systems, cloud platforms, and developer productivity.
      </p>
    </div>

    <div class="profile-grid">
      <div>
        <p>
          I work across the full arc from system architecture to working software: translating complex business and regulatory constraints into maintainable cloud services, .NET platforms, and practical AI workflows. Based in Tamil Nadu, India, I lead architecture and engineering modernization while building independent open-source and local-first AI tools.
        </p>

        <div class="capabilities-grid">
          <div class="capability-card">
            <h3>Enterprise &amp; Cloud Architecture</h3>
            <p>Distributed systems, Microsoft Azure, storage and reporting modernization, multi-tenant web platforms, integration patterns.</p>
          </div>
          <div class="capability-card">
            <h3>.NET &amp; Platform Engineering</h3>
            <p>C#, .NET Core / .NET Standard, SQL Server, legacy-to-cloud adapters, API design, maintainability and automated testing.</p>
          </div>
          <div class="capability-card">
            <h3>Agentic AI &amp; Context Systems</h3>
            <p>Agent-neutral engineering skills, scoped retrieval, policy guardrails, structured verification, and evaluation workflows.</p>
          </div>
          <div class="capability-card">
            <h3>Edge &amp; Local Inference</h3>
            <p>Consumer GPU quantization, Vulkan/ROCm benchmarking, speculative decoding, deterministic routing, loopback observability.</p>
          </div>
        </div>
      </div>

      <div class="profile-aside">
        <div class="panel-card">
          <h3>Key AI credentials</h3>
          <ul class="credential-list">
            <li>
              <span class="credential-title">Claude Certified Architect – Foundations</span>
              <span class="credential-note">AI systems &amp; architecture credential</span>
            </li>
            <li>
              <span class="credential-title">Gemini Enterprise Agent Development</span>
              <span class="credential-note">Enterprise agent engineering credential</span>
            </li>
          </ul>
        </div>

        <div class="panel-card">
          <h3>Résumé &amp; background</h3>
          <div class="resume-callout">
            <strong>Public ATS résumé pending owner approval.</strong> No unredacted résumé or confidential client history is published on this public repository.
          </div>
          <div class="profile-cta-row">
            <a class="btn btn-primary btn-sm" href="{{ '/profile/' | relative_url }}">Full profile page <span aria-hidden="true">→</span></a>
            <a class="btn btn-secondary btn-sm" href="{{ site.linkedin_url }}" rel="noopener noreferrer">LinkedIn <span aria-hidden="true">↗</span></a>
          </div>
        </div>
      </div>
    </div>
  </div>
</section>

<section class="band band--subtle" id="writing" aria-labelledby="writing-heading">
  <div class="container">
    <div class="section-header">
      <p class="section-kicker">05 · Writing &amp; Archive</p>
      <h2 id="writing-heading" class="section-title">Technical articles &amp; reference notes</h2>
      <p class="section-desc">
        Existing blog posts and curated references remain available at their original URLs.
      </p>
    </div>

    <ul class="writing-list">
      {% assign writing_posts = site.posts | sort: "date" | reverse %}
      {% for post in writing_posts %}
        {% unless post.journal or post.path contains "2016-09-01-contact" %}
          <li class="writing-item">
            {% if post.title and post.title != "" %}
              <time class="writing-date" datetime="{{ post.date | date_to_xmlschema }}">{{ post.date | date: "%Y-%m-%d" }}</time>
            {% elsif post.path contains "2018-04-09" %}
              <time class="writing-date" datetime="2018-04-09">2018-04-09</time>
            {% else %}
              <time class="writing-date" datetime="{{ post.date | date_to_xmlschema }}">{{ post.date | date: "%Y-%m-%d" }}</time>
            {% endif %}
            <div>
              <a class="writing-title" href="{{ post.url | relative_url }}">
                {% if post.title and post.title != "" %}
                  {{ post.title | escape }}
                {% else %}
                  Application launcher: Freeware (archived note)
                {% endif %}
              </a>
              {% if post.categories and post.categories.size > 0 %}
                <span class="writing-cats">{{ post.categories | join: " · " }}</span>
              {% endif %}
            </div>
          </li>
        {% endunless %}
      {% endfor %}
    </ul>
  </div>
</section>

<section class="band" id="contact" aria-label="Contact">
  <div class="container">
    <div class="cta-band">
      <div>
        <h2>Let’s discuss architecture or AI products</h2>
        <p>
          Open to enterprise AI architecture roles, advisory conversations, and open-source collaboration. Connect via LinkedIn or explore public code on GitHub.
        </p>
      </div>
      <div class="cta-actions">
        <a class="btn btn-primary" href="{{ site.linkedin_url }}" rel="noopener noreferrer">Connect on LinkedIn <span aria-hidden="true">↗</span></a>
        <a class="btn btn-secondary" href="https://github.com/{{ site.github_username }}" rel="noopener noreferrer">GitHub Profile <span aria-hidden="true">↗</span></a>
      </div>
    </div>
  </div>
</section>
