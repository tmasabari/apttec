---
layout: default
title: MediRecord
permalink: /medirecord/
description: Private, offline-first medical document organizer for Android. Organize prescriptions, lab reports, and per-patient histories on your device.
---

<style>
  /* Page-scoped layout helpers built solely on Aptwork design-system tokens */
  .mr-badge-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.6rem 0.9rem;
    margin-bottom: 0.9rem;
  }

  .mr-proof {
    list-style: none;
    padding: 0;
    margin: 2rem 0 0;
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 0.9rem;
  }

  .mr-proof li {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: var(--radius-md);
    padding: 1rem 1.1rem;
    box-shadow: var(--shadow-card);
  }

  .mr-proof strong {
    display: block;
    font-size: 0.96rem;
    color: var(--ink);
    margin-bottom: 0.15rem;
  }

  .mr-proof span {
    display: block;
    font-size: 0.85rem;
    color: var(--ink-muted);
  }

  .mr-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 1.25rem;
  }

  .mr-card {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: var(--radius-lg);
    padding: 1.4rem 1.5rem;
    box-shadow: var(--shadow-card);
  }

  .mr-icon {
    width: 2.25rem;
    height: 2.25rem;
    display: grid;
    place-items: center;
    border-radius: var(--radius-sm);
    background: var(--accent-soft);
    color: var(--accent);
    border: 1px solid var(--badge-production-border);
    margin-bottom: 0.9rem;
  }

  .mr-card h3,
  .mr-step h3 {
    font-size: 1.05rem;
    margin: 0 0 0.45rem;
    color: var(--ink);
  }

  .mr-card p,
  .mr-step p {
    font-size: 0.95rem;
    color: var(--ink-secondary);
    margin: 0;
  }

  .mr-diagram-card {
    margin: 2rem 0 0;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: var(--radius-lg);
    overflow: hidden;
    box-shadow: var(--shadow-card);
  }

  .mr-diagram-card .card-media--diagram {
    border-bottom: 0;
    background: var(--surface-lab);
  }

  .mr-steps {
    counter-reset: mr-step;
    list-style: none;
    padding: 0;
    margin: 0;
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 1.25rem;
  }

  .mr-step {
    background: var(--surface);
    border: 1px solid var(--border);
    border-top: 3px solid var(--accent);
    border-radius: var(--radius-md);
    padding: 1.25rem 1.35rem;
    box-shadow: var(--shadow-card);
  }

  .mr-step::before {
    counter-increment: mr-step;
    content: "0" counter(mr-step);
    display: block;
    font-family: var(--font-mono);
    font-size: 0.78rem;
    font-weight: 700;
    letter-spacing: 0.06em;
    color: var(--accent);
    margin-bottom: 0.55rem;
  }

  .mr-notice {
    background: var(--surface);
    border: 1px solid var(--badge-planned-border);
    border-left: 3px solid var(--badge-planned-fg);
    border-radius: var(--radius-sm);
    padding: 1rem 1.2rem;
    margin-top: 1.75rem;
    font-size: 0.94rem;
    color: var(--ink-secondary);
    max-width: 74ch;
  }

  .mr-notice strong {
    color: var(--ink);
  }

  .mr-hardware-card {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: var(--radius-lg);
    padding: 1.5rem;
    box-shadow: var(--shadow-card);
    max-width: 76ch;
  }

  .mr-hardware-card p {
    margin: 0 0 1rem;
    color: var(--ink-secondary);
  }

  .mr-footer-note {
    margin: 1.5rem 0 0;
    font-size: 0.88rem;
    color: var(--ink-muted);
  }

  @media (max-width: 767px) {
    .mr-proof {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }

    .mr-grid,
    .mr-steps {
      grid-template-columns: minmax(0, 1fr);
    }
  }

  @media (max-width: 420px) {
    .mr-proof {
      grid-template-columns: minmax(0, 1fr);
    }
  }
</style>

<section class="hero" aria-labelledby="mr-hero-title">
  <div class="container">
    <nav class="back-nav" aria-label="Breadcrumb">
      <a href="{{ '/#products' | relative_url }}">← Back to Featured Products</a>
    </nav>

    <div class="hero-grid">
      <div class="hero-copy">
        <div class="mr-badge-row">
          <span class="status-badge status-badge--planned">Controlled private access</span>
          <span class="card-class">Independent AI Product</span>
        </div>
        <h1 id="mr-hero-title" class="hero-title">Your medical paperwork. Organized on your device.</h1>
        <p class="hero-lead">
          MediRecord helps turn printed prescriptions, lab reports, and discharge summaries into a searchable per-patient history — without uploading health documents to a cloud service.
        </p>
        <div class="hero-actions">
          <a class="btn btn-primary" href="{{ site.linkedin_url }}" rel="noopener noreferrer">Ask about private access <span aria-hidden="true">↗</span></a>
          <a class="btn btn-secondary" href="#how-it-works">How it works <span aria-hidden="true">↓</span></a>
        </div>
      </div>

      <aside class="hero-summary" aria-label="MediRecord at a glance">
        <p class="hero-summary-label">Product snapshot</p>
        <dl class="hero-facts">
          <div>
            <dt>Platform</dt>
            <dd>Android-first · Everyday hardware</dd>
          </div>
          <div>
            <dt>Languages</dt>
            <dd>English &amp; Tamil printed text</dd>
          </div>
          <div>
            <dt>Data Model</dt>
            <dd>On-device · Encrypted local vault</dd>
          </div>
          <div>
            <dt>Distribution</dt>
            <dd>Private access · No public APK download</dd>
          </div>
        </dl>
      </aside>
    </div>

    <ul class="mr-proof" aria-label="Key highlights">
      <li><strong>Offline-first</strong><span>Designed to run fully on-device</span></li>
      <li><strong>Android-first</strong><span>Built for everyday phones</span></li>
      <li><strong>English + Tamil</strong><span>Printed document extraction</span></li>
      <li><strong>You stay in control</strong><span>Share only when you choose</span></li>
    </ul>
  </div>
</section>

<section class="band" id="features" aria-labelledby="mr-features-title">
  <div class="container">
    <div class="section-header">
      <p class="section-kicker">01 · Core Workflow</p>
      <h2 id="mr-features-title" class="section-title">Less paperwork. More clarity.</h2>
      <p class="section-desc">
        Medical information is often scattered across paper prescriptions, test results, and discharge summaries. MediRecord brings those documents together into a personal, per-patient record that stays reviewable and findable on the device.
      </p>
    </div>

    <div class="mr-grid">
      <article class="card mr-card">
        <div class="mr-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <rect x="4" y="3" width="16" height="18" rx="2"/>
            <line x1="8" y1="8" x2="16" y2="8"/>
            <line x1="8" y1="12" x2="16" y2="12"/>
            <line x1="8" y1="16" x2="12" y2="16"/>
          </svg>
        </div>
        <h3>Capture medical documents</h3>
        <p>Photograph printed prescriptions, lab reports, and other medical documents directly from your Android phone.</p>
      </article>

      <article class="card mr-card">
        <div class="mr-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M5 8h14"/>
            <path d="M12 4v4"/>
            <path d="M8 8c0 5-2 8-4 10"/>
            <path d="M16 8c0 5 2 8 4 10"/>
            <path d="M7 15h10"/>
          </svg>
        </div>
        <h3>Read English and Tamil print</h3>
        <p>Extract printed text locally on the device. Review the extracted result and correct details before saving them.</p>
      </article>

      <article class="card mr-card">
        <div class="mr-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="11" cy="11" r="7"/>
            <line x1="20" y1="20" x2="16.2" y2="16.2"/>
          </svg>
        </div>
        <h3>Build a searchable history</h3>
        <p>Keep records organized per patient and find previous documents without digging through paper files.</p>
      </article>

      <article class="card mr-card">
        <div class="mr-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M7 17L17 7"/>
            <path d="M9 7h8v8"/>
          </svg>
        </div>
        <h3>Share on your terms</h3>
        <p>Records stay private by default. Nothing leaves the device unless you explicitly share it through the Android system share sheet.</p>
      </article>
    </div>

    <figure class="mr-diagram-card">
      <div class="card-media card-media--diagram">
        {% include diagram.html name="medirecord" %}
        <figcaption class="media-caption">Concept pipeline diagram — no real screenshots or health data published.</figcaption>
      </div>
    </figure>
  </div>
</section>

<section class="band band--subtle" id="privacy" aria-labelledby="mr-privacy-title">
  <div class="container">
    <div class="section-header">
      <p class="section-kicker">02 · Privacy Model</p>
      <h2 id="mr-privacy-title" class="section-title">Designed around privacy</h2>
      <p class="section-desc">
        Health documents are deeply personal. MediRecord is built around a straightforward principle: your records remain under your control on your own device.
      </p>
    </div>

    <div class="mr-grid">
      <article class="card mr-card">
        <h3>On-device processing</h3>
        <p>Document extraction runs locally with no network round trip. No cloud AI or server-side processing is part of the product design.</p>
      </article>

      <article class="card mr-card">
        <h3>Encrypted local vault</h3>
        <p>Health data is encrypted on the device, with key material protected by Android Keystore. The vault locks when the app moves out of active use.</p>
      </article>

      <article class="card mr-card">
        <h3>Originals are preserved</h3>
        <p>The source document is always preserved even when text extraction fails or is incomplete, so you can return to the original.</p>
      </article>

      <article class="card mr-card">
        <h3>No account or telemetry</h3>
        <p>No account is required. There is no backend, cloud synchronization, or product telemetry — and zero health data is collected on Aptwork.co.</p>
      </article>
    </div>
  </div>
</section>

<section class="band" id="how-it-works" aria-labelledby="mr-steps-title">
  <div class="container">
    <div class="section-header">
      <p class="section-kicker">03 · Step-by-Step</p>
      <h2 id="mr-steps-title" class="section-title">From paper to personal history</h2>
    </div>

    <ol class="mr-steps">
      <li class="mr-step">
        <h3>Capture</h3>
        <p>Photograph a printed medical document using your phone camera.</p>
      </li>
      <li class="mr-step">
        <h3>Review</h3>
        <p>Check the locally extracted text and correct anything that needs attention before saving.</p>
      </li>
      <li class="mr-step">
        <h3>Organize</h3>
        <p>Save it to the right person&rsquo;s history and search it later when you need it.</p>
      </li>
    </ol>

    <aside class="mr-notice" aria-label="Medical disclaimer">
      <strong>Important:</strong> MediRecord is a document organization and text extraction tool. It does not diagnose conditions, interpret results as medical advice, or recommend treatment. Always rely on a qualified healthcare professional for medical decisions.
    </aside>
  </div>
</section>

<section class="band band--lab" id="hardware" aria-labelledby="mr-hardware-title">
  <div class="container">
    <div class="section-header">
      <p class="section-kicker">04 · Runtime Profile</p>
      <h2 id="mr-hardware-title" class="section-title">Built for practical devices</h2>
      <p class="section-desc">
        MediRecord is Android-first and engineered for everyday consumer hardware — not only flagship phones.
      </p>
    </div>

    <div class="mr-hardware-card">
      <p>
        Its closed local inference path uses dedicated single-threaded CPU execution (WASM) to keep on-device document processing local, self-contained, and predictable without relying on external APIs.
      </p>
      <ul class="tag-list" aria-label="Architecture traits">
        <li>Android-first</li>
        <li>Offline-first</li>
        <li>Single-thread CPU WASM</li>
        <li>Android Keystore</li>
        <li>No backend</li>
      </ul>
    </div>
  </div>
</section>

<section class="band" id="access" aria-labelledby="mr-access-title">
  <div class="container">
    <div class="cta-band">
      <div>
        <p class="section-kicker">05 · Distribution Status</p>
        <h2 id="mr-access-title">Interested in MediRecord?</h2>
        <p>
          The initial owner-signed Android build is currently in a controlled private distribution stage for individually authorized recipients only. There is no public APK download or public release. Direct contact details are kept off this public site — please reach out via LinkedIn to inquire about preview access.
        </p>
      </div>
      <div class="cta-actions">
        <a class="btn btn-primary" href="{{ site.linkedin_url }}" rel="noopener noreferrer">Inquire on LinkedIn <span aria-hidden="true">↗</span></a>
        <a class="btn btn-secondary" href="#privacy">Review privacy design</a>
      </div>
    </div>

    <p class="mr-footer-note">
      Product status and access may change as the project progresses. MediRecord is an independent project showcased on <a href="{{ '/' | relative_url }}">Aptwork.co</a>. <a href="{{ '/' | relative_url }}">Return to the home page</a>.
    </p>
  </div>
</section>
